import path from 'node:path';

import { readTextIfExists, walkFiles } from './file-walker.mjs';
import { detectProjectStructure } from './project-detection.mjs';
import { analyzeSpringModule } from './java-spring-analyzer.mjs';
import { analyzeVueModule } from './vue-analyzer.mjs';
import { buildFileGraph } from './file-graph-builder.mjs';
import { buildGraphProjections } from './graph-projections.mjs';
import { buildIssues, buildSuggestions, detectPatterns, detectSecurityIssues } from './general-insights.mjs';
import { relativeTo } from './path-helpers.mjs';
import { buildSemanticGraph } from './semantic-graph-builder.mjs';
import { resolveEndpointMatch } from './url-matcher.mjs';

function buildFileInventory(files, rootPath, moduleInfo) {
  return Promise.all(files.map(async (filePath) => {
    const content = await readTextIfExists(filePath);
    return {
      path: filePath,
      relativePath: relativeTo(rootPath, filePath),
      lineCount: content ? content.split(/\r?\n/).length : 0,
      content: content || '',
      module: moduleInfo.displayName
    };
  }));
}

function mergeFrontendBackend(frontendAnalysis, springAnalysis) {
  const chains = frontendAnalysis.chains.map((chain) => {
    const match = resolveEndpointMatch(
      { method: chain.apiMethod, path: chain.apiPath },
      springAnalysis.endpoints
    );

    if (!match) {
      return chain;
    }

    const endpoint = springAnalysis.endpoints.find((candidate) => candidate.controller === match.controller);
    const traced = springAnalysis.traceFromController(endpoint);

    return {
      ...chain,
      apiPath: match.normalizedPath,
      controller: match.controller,
      servicePath: traced.servicePath,
      repositoryOrMapper: traced.repositoryOrMapper,
      entity: traced.entity,
      status: traced.repositoryOrMapper.length ? 'resolved' : 'partial'
    };
  });

  const extraEdges = [];
  for (const chain of chains.filter((item) => item.controller)) {
    extraEdges.push({
      source: chain.componentPath,
      target: chain.controller,
      label: `${chain.apiMethod} ${chain.apiPath}`
    });

    for (const serviceName of chain.servicePath) {
      extraEdges.push({
        source: chain.controller,
        target: serviceName,
        label: 'uses'
      });
    }

    for (const repositoryName of chain.repositoryOrMapper) {
      const source = chain.servicePath[chain.servicePath.length - 1] || chain.controller;
      extraEdges.push({
        source,
        target: repositoryName,
        label: 'queries'
      });
    }
  }

  return { chains, extraEdges };
}

function uniqueNodes(nodes) {
  const seen = new Set();
  return nodes.filter((node) => {
    if (seen.has(node.id)) {
      return false;
    }
    seen.add(node.id);
    return true;
  });
}

function uniqueEdges(edges) {
  const seen = new Set();
  return edges.filter((edge) => {
    const key = `${edge.source}|${edge.target}|${edge.label}|${edge.kind || ''}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function uniqueGroups(groups) {
  const seen = new Set();
  return groups.filter((group) => {
    if (seen.has(group.id)) {
      return false;
    }
    seen.add(group.id);
    return true;
  });
}

export async function analyzeProjectRoot(rootPath, options = {}) {
  const detected = await detectProjectStructure(rootPath);
  const springModule = detected.modules.find((module) => module.framework === 'springboot');
  const vueModule = detected.modules.find((module) => module.framework === 'vue');

  const springAnalysis = springModule
    ? await analyzeSpringModule(springModule, rootPath)
    : { controllers: [], services: [], repositories: [], entities: [], endpoints: [], graphNodes: [], graphEdges: [], traceFromController: () => ({ servicePath: [], repositoryOrMapper: [], entity: [] }) };
  const vueAnalysis = vueModule
    ? await analyzeVueModule(vueModule, rootPath)
    : { routes: [], chains: [], graphNodes: [], graphEdges: [] };

  const filePaths = [];
  if (springModule) {
    filePaths.push(...await walkFiles(springModule.rootPath, {
      maxDepth: 10,
      include: (filePath) => /\.(java|xml|properties|yml|yaml)$/.test(filePath)
    }));
  }
  if (vueModule) {
    filePaths.push(...await walkFiles(vueModule.rootPath, {
      maxDepth: 10,
      include: (filePath) => /\.(vue|js|ts|json|css|scss)$/.test(filePath)
    }));
  }

  const fileInventory = [
    ...(springModule ? await buildFileInventory(filePaths.filter((item) => item.startsWith(springModule.rootPath)), rootPath, springModule) : []),
    ...(vueModule ? await buildFileInventory(filePaths.filter((item) => item.startsWith(vueModule.rootPath)), rootPath, vueModule) : [])
  ];

  const merged = mergeFrontendBackend(vueAnalysis, springAnalysis);
  const securityIssues = detectSecurityIssues(fileInventory);
  const combinedAnalysis = {
    spring: springAnalysis,
    vue: vueAnalysis
  };
  const patterns = detectPatterns(combinedAnalysis);
  const issues = buildIssues({
    files: fileInventory,
    spring: springAnalysis,
    vue: vueAnalysis,
    chains: merged.chains
  });
  const suggestions = buildSuggestions({
    chains: merged.chains,
    securityIssues
  });

  const semanticGraph = buildSemanticGraph({
    detected,
    spring: springAnalysis,
    vue: vueAnalysis,
    rootPath
  });
  const fileGraph = buildFileGraph({
    detected,
    spring: springAnalysis,
    vue: vueAnalysis,
    rootPath
  });

  const graphNodes = uniqueNodes([
    ...semanticGraph.nodes,
    ...fileGraph.nodes
  ]);
  const graphEdges = uniqueEdges([
    ...semanticGraph.edges,
    ...fileGraph.edges
  ]);
  const graphGroups = uniqueGroups([
    ...semanticGraph.groups,
    ...fileGraph.groups
  ]);
  const graphViews = buildGraphProjections({
    nodes: graphNodes,
    edges: graphEdges,
    groups: graphGroups
  });

  return {
    project: {
      id: options.projectId || null,
      name: detected.name,
      rootPath,
      detectedStacks: detected.detectedStacks,
      modules: detected.modules
    },
    modules: detected.modules,
    summary: {
      totalFiles: fileInventory.length,
      totalModules: detected.modules.length,
      totalControllers: springAnalysis.controllers.length,
      totalServices: springAnalysis.services.length,
      totalRepositories: springAnalysis.repositories.length,
      totalRoutes: vueAnalysis.routes.length,
      totalChains: merged.chains.length,
      resolvedChains: merged.chains.filter((chain) => chain.status === 'resolved').length,
      securityIssues: securityIssues.length
    },
    files: fileInventory.map((file) => ({
      relativePath: file.relativePath,
      lineCount: file.lineCount,
      module: file.module
    })),
    graph: {
      nodes: graphNodes,
      edges: graphEdges,
      groups: graphGroups,
      views: graphViews
    },
    chains: merged.chains,
    issues,
    patterns,
    securityIssues,
    suggestions,
    unresolved: merged.chains.filter((chain) => chain.status !== 'resolved')
  };
}
