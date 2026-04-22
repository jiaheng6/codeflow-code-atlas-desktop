import path from 'node:path';

import { readTextIfExists, walkFiles } from './file-walker.mjs';
import { relativeTo, toPosixPath } from './path-helpers.mjs';
import { normalizeHttpPath } from './url-matcher.mjs';

function extractScriptBlock(content) {
  const match = content.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
  return match ? match[1] : content;
}

function extractImports(content, currentFilePath) {
  const imports = new Map();
  const importRegex = /import\s+(.+?)\s+from\s+['"](.+?)['"]/g;
  let match;

  while ((match = importRegex.exec(content)) !== null) {
    const importPath = match[2];
    if (!importPath.startsWith('.')) {
      continue;
    }

    const resolvedPath = path.resolve(path.dirname(currentFilePath), importPath);
    const specifier = match[1].trim();

    if (specifier.startsWith('{')) {
      const names = specifier
        .replace(/[{}]/g, '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
      for (const entry of names) {
        const [importedName, alias] = entry.split(/\s+as\s+/);
        imports.set((alias || importedName).trim(), resolvedPath);
      }
      continue;
    }

    imports.set(specifier, resolvedPath);
  }

  return imports;
}

function resolveImportedModule(baseResolvedPath) {
  if (/\.(vue|js|ts|jsx|tsx)$/.test(baseResolvedPath)) {
    return baseResolvedPath;
  }

  return `${baseResolvedPath}.js`;
}

function extractStringConstants(content) {
  const constants = new Map();
  const regex = /const\s+([A-Z_][A-Z0-9_]*)\s*=\s*['"]([^'"]+)['"]/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    constants.set(match[1], match[2]);
  }

  return constants;
}

function normalizeTemplateExpression(expression, constants) {
  let value = expression.trim();

  if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
    return normalizeHttpPath(value.slice(1, -1));
  }

  if (value.startsWith('`') && value.endsWith('`')) {
    value = value.slice(1, -1);
    value = value.replace(/\$\{([A-Z_][A-Z0-9_]*)\}/g, (_, key) => constants.get(key) || '');
    value = value.replace(/\$\{[^}]*?([A-Za-z_][A-Za-z0-9_]*)\}/g, ':$1');
    value = value.replace(/\$\{[^}]+\}/g, ':param');
    return normalizeHttpPath(value);
  }

  value = value.replace(/\b([A-Z_][A-Z0-9_]*)\b/g, (_, key) => constants.get(key) || key);
  value = value.replace(/\+\s*['"]([^'"]*)['"]/g, '/$1');
  value = value.replace(/['"]/g, '');
  value = value.replace(/\b[a-z_][a-zA-Z0-9_.]*\b/g, (segment) => {
    if (segment.startsWith('/')) {
      return segment;
    }
    if (segment.includes('api') || segment.includes('users') || segment.includes('reports')) {
      return segment;
    }
    return ':param';
  });
  value = value.replace(/\/+/g, '/');
  return normalizeHttpPath(value);
}

function extractFetchCalls(content, currentFilePath, inheritedConstants = null) {
  const constants = inheritedConstants || extractStringConstants(content);
  const calls = [];
  const fetchRegex = /fetch\s*\(\s*(`[^`]+`|'[^']+'|"[^"]+")\s*(?:,\s*({[\s\S]*?}))?\s*\)/g;
  let match;

  while ((match = fetchRegex.exec(content)) !== null) {
    const options = match[2] || '';
    const methodMatch = options.match(/method\s*:\s*['"]([A-Z]+)['"]/i);
    calls.push({
      method: (methodMatch ? methodMatch[1] : 'GET').toUpperCase(),
      path: normalizeTemplateExpression(match[1], constants),
      sourceFile: currentFilePath
    });
  }

  return calls;
}

function extractExportedFunctions(content) {
  const functions = [];
  const regex = /export\s+(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\([^)]*\)\s*\{/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    const name = match[1];
    const signatureIndex = match.index;
    const openBraceIndex = signatureIndex + match[0].lastIndexOf('{');
    let depth = 0;
    let cursor = openBraceIndex;

    for (; cursor < content.length; cursor += 1) {
      const char = content[cursor];
      if (char === '{') depth += 1;
      if (char === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }

    functions.push({
      name,
      body: content.slice(openBraceIndex + 1, cursor)
    });
  }

  return functions;
}

function extractInvokedImports(content, imports) {
  const invocations = [];
  for (const [symbol, resolvedPath] of imports.entries()) {
    const regex = new RegExp(`\\b${symbol}\\s*\\(`);
    if (regex.test(content)) {
      invocations.push({ symbol, resolvedPath });
    }
  }
  return invocations;
}

function parseRoutes(routerContent, routerFilePath) {
  const imports = extractImports(routerContent, routerFilePath);
  const routes = [];
  const routeRegex = /{\s*path\s*:\s*['"]([^'"]+)['"][\s\S]*?name\s*:\s*['"]([^'"]+)['"][\s\S]*?component\s*:\s*([A-Za-z_$][A-Za-z0-9_$]*)[\s\S]*?}/g;
  let match;

  while ((match = routeRegex.exec(routerContent)) !== null) {
    const componentPath = imports.get(match[3]);
    if (!componentPath) {
      continue;
    }

    routes.push({
      path: normalizeHttpPath(match[1]),
      name: match[2],
      componentName: match[3],
      componentPath
    });
  }

  return routes;
}

export async function analyzeVueModule(moduleInfo, rootPath) {
  const srcRoot = path.join(moduleInfo.rootPath, 'src');
  const sourceFiles = await walkFiles(srcRoot, {
    maxDepth: 8,
    include: (filePath) => /\.(vue|js|ts|jsx|tsx)$/.test(filePath)
  });

  const apiFunctions = new Map();
  const routes = [];
  const components = new Map();
  const graphNodes = [];
  const graphEdges = [];
  const fileDependencies = [];

  for (const filePath of sourceFiles) {
    const rawContent = await readTextIfExists(filePath);
    if (!rawContent) {
      continue;
    }

    const content = filePath.endsWith('.vue') ? extractScriptBlock(rawContent) : rawContent;
    const fileConstants = extractStringConstants(content);
    const imports = extractImports(content, filePath);
    const fetchCalls = extractFetchCalls(content, filePath, fileConstants);
    const relativePath = relativeTo(rootPath, filePath);

    graphNodes.push({
      id: relativePath,
      label: path.basename(filePath),
      kind: filePath.endsWith('.vue') ? 'component' : 'frontend-file',
      path: relativePath,
      module: moduleInfo.displayName
    });

    if (/\/router\//.test(toPosixPath(filePath))) {
      routes.push(...parseRoutes(content, filePath));
    }

    for (const resolvedPath of imports.values()) {
      const targetPath = resolveImportedModule(resolvedPath);
      if (/(\.vue|\.js|\.ts|\.jsx|\.tsx)$/.test(targetPath)) {
        fileDependencies.push({
          source: filePath,
          target: targetPath,
          kind: 'imports'
        });
      }
    }

    const exportedFunctions = extractExportedFunctions(content);
    for (const fn of exportedFunctions) {
      apiFunctions.set(`${filePath}:${fn.name}`, {
        name: fn.name,
        filePath,
        relativePath,
        fetchCalls: extractFetchCalls(fn.body, filePath, fileConstants)
      });
    }

    if (filePath.endsWith('.vue')) {
      components.set(filePath, {
        filePath,
        relativePath,
        directCalls: fetchCalls,
        invokedImports: extractInvokedImports(content, imports),
        imports
      });
    }
  }

  const chains = [];
  for (const route of routes) {
    const component = components.get(route.componentPath);
    if (!component) {
      continue;
    }

    const routeNodeId = `route:${route.name}`;
    graphNodes.push({
      id: routeNodeId,
      label: route.name,
      kind: 'route',
      path: route.path,
      module: moduleInfo.displayName
    });
    graphEdges.push({
      source: routeNodeId,
      target: component.relativePath,
      label: route.path
    });

    const endpointCalls = [...component.directCalls];
    for (const invocation of component.invokedImports) {
      for (const apiFunction of apiFunctions.values()) {
        if (apiFunction.filePath === resolveImportedModule(invocation.resolvedPath) || apiFunction.filePath === invocation.resolvedPath) {
          if (apiFunction.name === invocation.symbol) {
            endpointCalls.push(...apiFunction.fetchCalls.map((call) => ({
              ...call,
              through: apiFunction.relativePath
            })));
          }
        }
      }
    }

    if (!endpointCalls.length) {
      chains.push({
        routeOrView: route.name,
        componentPath: component.relativePath,
        apiMethod: 'GET',
        apiPath: route.path,
        controller: null,
        servicePath: [],
        repositoryOrMapper: [],
        entity: [],
        status: 'partial'
      });
      continue;
    }

    for (const endpointCall of endpointCalls) {
      graphNodes.push({
        id: `${component.relativePath}:${endpointCall.method}:${endpointCall.path}`,
        label: `${endpointCall.method} ${endpointCall.path}`,
        kind: 'api-call',
        path: component.relativePath,
        module: moduleInfo.displayName
      });
      graphEdges.push({
        source: component.relativePath,
        target: `${component.relativePath}:${endpointCall.method}:${endpointCall.path}`,
        label: endpointCall.through ? `via ${endpointCall.through}` : endpointCall.method
      });

      chains.push({
        routeOrView: route.name,
        componentPath: component.relativePath,
        apiMethod: endpointCall.method,
        apiPath: endpointCall.path,
        controller: null,
        servicePath: [],
        repositoryOrMapper: [],
        entity: [],
        status: 'unmatched'
      });
    }
  }

  return {
    module: moduleInfo,
    routes,
    chains,
    components: [...components.values()],
    fileDependencies,
    graphNodes,
    graphEdges
  };
}
