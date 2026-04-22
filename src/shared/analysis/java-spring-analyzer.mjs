import path from 'node:path';

import { readTextIfExists, walkFiles } from './file-walker.mjs';
import { joinHttpPaths, relativeTo } from './path-helpers.mjs';
import { normalizeHttpPath } from './url-matcher.mjs';

function extractImports(content) {
  const imports = new Map();
  const importRegex = /import\s+([\w.]+)\.([A-Z][\w$]*)\s*;/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    imports.set(match[2], match[1] + '.' + match[2]);
  }
  return imports;
}

function resolveTypeName(typeName, knownClasses) {
  const cleanType = String(typeName || '').replace(/[<>\[\],? ]/g, '');
  if (!cleanType) {
    return null;
  }

  return knownClasses.get(cleanType) || cleanType;
}

function extractClassAnnotations(content) {
  const classIndex = content.search(/\bclass\s+[A-Z]\w*/);
  if (classIndex < 0) {
    return [];
  }

  const header = content.slice(0, classIndex);
  const matches = header.match(/@[A-Za-z_][\w.]*(?:\([^)]*\))?/g);
  return matches || [];
}

function parseRequestMapping(annotations) {
  const values = [];
  let methods = [];

  for (const annotation of annotations) {
    if (!/@(?:RequestMapping|GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping)/.test(annotation)) {
      continue;
    }

    if (annotation.startsWith('@GetMapping')) methods = ['GET'];
    if (annotation.startsWith('@PostMapping')) methods = ['POST'];
    if (annotation.startsWith('@PutMapping')) methods = ['PUT'];
    if (annotation.startsWith('@DeleteMapping')) methods = ['DELETE'];
    if (annotation.startsWith('@PatchMapping')) methods = ['PATCH'];

    const explicitMethod = annotation.match(/RequestMethod\.(GET|POST|PUT|DELETE|PATCH)/);
    if (explicitMethod) {
      methods = [explicitMethod[1]];
    }

    const pathMatch = annotation.match(/value\s*=\s*"([^"]+)"|path\s*=\s*"([^"]+)"|\("([^"]+)"\)/);
    if (pathMatch) {
      values.push(pathMatch[1] || pathMatch[2] || pathMatch[3]);
    }
  }

  return {
    methods: methods.length ? methods : ['GET'],
    paths: values.length ? values : ['']
  };
}

function extractFields(content) {
  const fields = [];
  const fieldRegex = /(?:private|protected|public)\s+(?:final\s+)?([A-Z][A-Za-z0-9_<>]*)\s+([a-zA-Z_][A-Za-z0-9_]*)\s*;/g;
  let match;
  while ((match = fieldRegex.exec(content)) !== null) {
    fields.push({ typeName: match[1], variableName: match[2] });
  }
  return fields;
}

function extractConstructors(content, className) {
  const constructors = [];
  const constructorRegex = new RegExp(`${className}\\s*\\(([^)]*)\\)`, 'g');
  let match;
  while ((match = constructorRegex.exec(content)) !== null) {
    constructors.push(match[1]);
  }
  return constructors;
}

function parseParameters(parameterText) {
  return String(parameterText || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/([A-Z][A-Za-z0-9_<>]*)\s+([a-zA-Z_][A-Za-z0-9_]*)$/);
      if (!match) {
        return null;
      }
      return { typeName: match[1], variableName: match[2] };
    })
    .filter(Boolean);
}

function extractMethodBlocks(content, className) {
  const methods = [];
  const methodRegex = /((?:@[A-Za-z_][\w.]*(?:\([^)]*\))?\s*)*)(?:public|private|protected)\s+(?:static\s+)?(?:final\s+)?(?:[\w<>\[\], ?]+\s+)?([a-zA-Z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/g;
  let match;

  while ((match = methodRegex.exec(content)) !== null) {
    const methodName = match[2];
    const signatureStart = match.index;
    const openingBraceIndex = signatureStart + match[0].lastIndexOf('{');
    let depth = 0;
    let cursor = openingBraceIndex;

    for (; cursor < content.length; cursor += 1) {
      const char = content[cursor];
      if (char === '{') {
        depth += 1;
      } else if (char === '}') {
        depth -= 1;
        if (depth === 0) {
          break;
        }
      }
    }

    const body = content.slice(openingBraceIndex + 1, cursor);
    if (methodName === className) {
      continue;
    }

    const line = content.slice(0, signatureStart).split(/\r?\n/).length;
    methods.push({
      name: methodName,
      line,
      parameters: parseParameters(match[3]),
      annotations: (match[1].match(/@[A-Za-z_][\w.]*(?:\([^)]*\))?/g) || []),
      body
    });
  }

  return methods;
}

function extractCallSites(methodBody, dependencyMap) {
  const calls = [];
  const callRegex = /([a-zA-Z_][A-Za-z0-9_]*)\.([a-zA-Z_][A-Za-z0-9_]*)\s*\(/g;
  let match;

  while ((match = callRegex.exec(methodBody)) !== null) {
    const variableName = match[1];
    const targetClass = dependencyMap.get(variableName);
    if (!targetClass) {
      continue;
    }

    calls.push({
      variableName,
      targetClass,
      methodName: match[2]
    });
  }

  return calls;
}

function detectRole(annotations) {
  if (annotations.some((annotation) => annotation.startsWith('@RestController') || annotation.startsWith('@Controller'))) {
    return 'controller';
  }
  if (annotations.some((annotation) => annotation.startsWith('@Service'))) {
    return 'service';
  }
  if (annotations.some((annotation) => annotation.startsWith('@Repository'))) {
    return 'repository';
  }
  if (annotations.some((annotation) => annotation.startsWith('@Mapper'))) {
    return 'mapper';
  }
  if (annotations.some((annotation) => annotation.startsWith('@Entity'))) {
    return 'entity';
  }
  return 'class';
}

function buildDependencyMap(parsedClass, knownClasses) {
  const dependencyMap = new Map();

  for (const field of parsedClass.fields) {
    dependencyMap.set(field.variableName, resolveTypeName(field.typeName, knownClasses));
  }

  for (const constructor of parsedClass.constructors) {
    for (const parameter of parseParameters(constructor)) {
      dependencyMap.set(parameter.variableName, resolveTypeName(parameter.typeName, knownClasses));
    }
  }

  return dependencyMap;
}

function collectEntityReferences(parsedClass, entityNames) {
  const references = new Set();
  for (const entityName of entityNames) {
    if (new RegExp(`\\b${entityName}\\b`).test(parsedClass.content)) {
      references.add(entityName);
    }
  }
  return [...references];
}

function traceServiceChain({ parsedByClass, className, methodName, visited = new Set(), collected = { services: new Set(), repositories: new Set(), entities: new Set(), chainEdges: [] } }) {
  const key = `${className}#${methodName}`;
  if (visited.has(key)) {
    return collected;
  }
  visited.add(key);

  const parsedClass = parsedByClass.get(className);
  if (!parsedClass) {
    return collected;
  }

  if (parsedClass.role === 'service') {
    collected.services.add(className);
  }
  if (parsedClass.role === 'repository' || parsedClass.role === 'mapper') {
    collected.repositories.add(className);
  }
  for (const entityName of parsedClass.entitiesReferenced) {
    collected.entities.add(entityName);
  }

  const method = parsedClass.methods.find((entry) => entry.name === methodName);
  if (!method) {
    return collected;
  }

  for (const call of method.calls) {
    collected.chainEdges.push({
      source: className,
      target: call.targetClass,
      label: call.methodName
    });
    traceServiceChain({
      parsedByClass,
      className: call.targetClass,
      methodName: call.methodName,
      visited,
      collected
    });
  }

  return collected;
}

export async function analyzeSpringModule(moduleInfo, rootPath) {
  const javaRoot = path.join(moduleInfo.rootPath, 'src', 'main', 'java');
  const javaFiles = await walkFiles(javaRoot, {
    maxDepth: 10,
    include: (filePath) => filePath.endsWith('.java')
  });

  const parsedClasses = [];
  for (const filePath of javaFiles) {
    const content = await readTextIfExists(filePath);
    if (!content) {
      continue;
    }

    const classNameMatch = content.match(/\bclass\s+([A-Z][A-Za-z0-9_]*)/);
    if (!classNameMatch) {
      continue;
    }

    const className = classNameMatch[1];
    const annotations = extractClassAnnotations(content);
    const role = detectRole(annotations);

    parsedClasses.push({
      className,
      filePath,
      relativePath: relativeTo(rootPath, filePath),
      role,
      annotations,
      imports: extractImports(content),
      fields: extractFields(content),
      constructors: extractConstructors(content, className),
      methods: extractMethodBlocks(content, className),
      content
    });
  }

  const knownClasses = new Map(parsedClasses.map((parsedClass) => [parsedClass.className, parsedClass.className]));
  const entityNames = parsedClasses.filter((parsedClass) => parsedClass.role === 'entity').map((parsedClass) => parsedClass.className);
  const parsedByClass = new Map();

  for (const parsedClass of parsedClasses) {
    const dependencyMap = buildDependencyMap(parsedClass, knownClasses);
    const methods = parsedClass.methods.map((method) => ({
      ...method,
      calls: extractCallSites(method.body, dependencyMap)
    }));

    const normalized = {
      ...parsedClass,
      dependencyMap,
      methods,
      entitiesReferenced: collectEntityReferences(parsedClass, entityNames)
    };

    parsedByClass.set(parsedClass.className, normalized);
  }

  const controllers = [];
  const services = [];
  const repositories = [];
  const entities = [];
  const endpoints = [];
  const graphNodes = [];
  const graphEdges = [];
  const fileDependencies = [];

  for (const parsedClass of parsedByClass.values()) {
    graphNodes.push({
      id: parsedClass.className,
      label: parsedClass.className,
      kind: parsedClass.role,
      path: parsedClass.relativePath,
      module: moduleInfo.displayName
    });

    if (parsedClass.role === 'controller') controllers.push(parsedClass);
    if (parsedClass.role === 'service') services.push(parsedClass);
    if (parsedClass.role === 'repository' || parsedClass.role === 'mapper') repositories.push(parsedClass);
    if (parsedClass.role === 'entity') entities.push(parsedClass);

    for (const dependency of parsedClass.dependencyMap.values()) {
      if (parsedByClass.has(dependency)) {
        graphEdges.push({
          source: parsedClass.className,
          target: dependency,
          label: 'injects'
        });
        fileDependencies.push({
          source: parsedClass.filePath,
          target: parsedByClass.get(dependency).filePath,
          kind: 'imports'
        });
      }
    }

    for (const method of parsedClass.methods) {
      for (const call of method.calls) {
        if (!parsedByClass.has(call.targetClass)) {
          continue;
        }
        fileDependencies.push({
          source: parsedClass.filePath,
          target: parsedByClass.get(call.targetClass).filePath,
          kind: 'calls'
        });
      }
    }
  }

  for (const controller of controllers) {
    const classMapping = parseRequestMapping(controller.annotations);
    const basePath = classMapping.paths[0] || '';

    for (const method of controller.methods) {
      const methodMapping = parseRequestMapping(method.annotations);
      const methodPath = methodMapping.paths[0] || '';
      const httpMethod = (methodMapping.methods[0] || 'GET').toUpperCase();
      const fullPath = normalizeHttpPath(joinHttpPaths(basePath, methodPath));
      const controllerId = `${controller.className}#${method.name}`;

      endpoints.push({
        method: httpMethod,
        path: fullPath,
        controller: controllerId,
        className: controller.className,
        methodName: method.name,
        relativePath: controller.relativePath
      });

      graphNodes.push({
        id: controllerId,
        label: `${httpMethod} ${fullPath}`,
        kind: 'endpoint',
        path: controller.relativePath,
        module: moduleInfo.displayName
      });

      graphEdges.push({
        source: controller.className,
        target: controllerId,
        label: httpMethod
      });

      for (const call of method.calls) {
        graphEdges.push({
          source: controllerId,
          target: call.targetClass,
          label: call.methodName
        });
      }
    }
  }

  return {
    module: moduleInfo,
    controllers,
    services,
    repositories,
    entities,
    endpoints,
    parsedByClass,
    fileDependencies,
    graphNodes,
    graphEdges,
    traceFromController(endpoint) {
      const traced = traceServiceChain({
        parsedByClass,
        className: endpoint.className,
        methodName: endpoint.methodName
      });

      return {
        servicePath: [...traced.services],
        repositoryOrMapper: [...traced.repositories],
        entity: [...traced.entities],
        edges: traced.chainEdges
      };
    }
  };
}
