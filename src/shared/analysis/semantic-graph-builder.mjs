import path from 'node:path';

import { relativeTo } from './path-helpers.mjs';
import { toGraphId, toGroupId } from './graph-node-id.mjs';
import { resolveEndpointMatch } from './url-matcher.mjs';

function moduleLabel(moduleInfo, rootPath) {
  const relativePath = relativeTo(rootPath, moduleInfo.rootPath);
  if (moduleInfo.framework === 'vue') {
    return 'frontend';
  }
  if (moduleInfo.framework === 'springboot') {
    return 'backend';
  }
  return relativePath || moduleInfo.displayName;
}

function uniqueById(items) {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

function pushMember(groupsById, groupId, ...memberNodeIds) {
  const group = groupsById.get(groupId);
  if (!group) {
    return;
  }

  group.memberNodeIds.push(...memberNodeIds);
}

export function buildSemanticGraph({ detected, spring, vue, rootPath }) {
  const nodes = [];
  const edges = [];
  const groups = [];
  const moduleRefs = new Map();
  const groupsById = new Map();

  for (const moduleInfo of detected.modules) {
    const moduleId = toGraphId('module', moduleInfo.rootPath);
    const groupId = toGroupId('module', moduleInfo.rootPath);
    const label = moduleLabel(moduleInfo, rootPath);

    nodes.push({
      id: moduleId,
      kind: 'module',
      label,
      moduleId,
      path: relativeTo(rootPath, moduleInfo.rootPath),
      framework: moduleInfo.framework
    });

    const group = {
      id: groupId,
      kind: 'module',
      label,
      memberNodeIds: [moduleId],
      colorToken: moduleInfo.framework
    };

    groups.push(group);
    groupsById.set(groupId, group);
    moduleRefs.set(moduleInfo.framework, { moduleId, groupId });
  }

  const frontendModule = moduleRefs.get('vue');
  const backendModule = moduleRefs.get('springboot');

  for (const route of vue.routes || []) {
    if (!frontendModule) {
      continue;
    }

    const routeId = toGraphId('route', route.path);
    const pageId = toGraphId('page', route.componentPath);

    nodes.push({
      id: routeId,
      kind: 'route',
      label: route.path,
      moduleId: frontendModule.moduleId,
      path: route.componentPath,
      framework: 'vue',
      metadata: { routeName: route.name }
    });
    nodes.push({
      id: pageId,
      kind: 'page',
      label: path.basename(route.componentPath),
      moduleId: frontendModule.moduleId,
      path: relativeTo(rootPath, route.componentPath),
      framework: 'vue'
    });
    edges.push({
      id: `${routeId}->${pageId}:declares-route`,
      source: routeId,
      target: pageId,
      kind: 'declares-route',
      label: route.name
    });

    pushMember(groupsById, frontendModule.groupId, routeId, pageId);
  }

  for (const component of vue.components || []) {
    if (!frontendModule) {
      continue;
    }

    const pageId = toGraphId('page', component.filePath);
    const componentId = toGraphId('component', component.filePath);
    nodes.push({
      id: componentId,
      kind: 'component',
      label: path.basename(component.filePath),
      moduleId: frontendModule.moduleId,
      path: component.relativePath,
      framework: 'vue'
    });
    edges.push({
      id: `${pageId}->${componentId}:renders`,
      source: pageId,
      target: componentId,
      kind: 'renders'
    });
    pushMember(groupsById, frontendModule.groupId, componentId);
  }

  for (const endpoint of spring.endpoints || []) {
    if (!backendModule) {
      continue;
    }

    const endpointId = toGraphId('endpoint', `${endpoint.method} ${endpoint.path}`);
    const controllerId = toGraphId('controller', endpoint.className);
    nodes.push({
      id: endpointId,
      kind: 'endpoint',
      label: `${endpoint.method} ${endpoint.path}`,
      moduleId: backendModule.moduleId,
      path: endpoint.relativePath,
      framework: 'springboot'
    });
    nodes.push({
      id: controllerId,
      kind: 'controller',
      label: endpoint.className,
      moduleId: backendModule.moduleId,
      path: endpoint.relativePath,
      framework: 'springboot'
    });
    edges.push({
      id: `${endpointId}->${controllerId}:handles`,
      source: endpointId,
      target: controllerId,
      kind: 'handles',
      label: endpoint.method
    });

    const traced = spring.traceFromController(endpoint);
    let previousId = controllerId;
    for (const serviceName of traced.servicePath) {
      const serviceId = toGraphId('service', serviceName);
      nodes.push({
        id: serviceId,
        kind: 'service',
        label: serviceName,
        moduleId: backendModule.moduleId,
        framework: 'springboot'
      });
      edges.push({
        id: `${previousId}->${serviceId}:invokes-service`,
        source: previousId,
        target: serviceId,
        kind: 'invokes-service'
      });
      previousId = serviceId;
      pushMember(groupsById, backendModule.groupId, serviceId);
    }

    for (const repositoryName of traced.repositoryOrMapper) {
      const kind = repositoryName.endsWith('Mapper') ? 'mapper' : 'repository';
      const repositoryId = toGraphId(kind, repositoryName);
      nodes.push({
        id: repositoryId,
        kind,
        label: repositoryName,
        moduleId: backendModule.moduleId,
        framework: 'springboot'
      });
      edges.push({
        id: `${previousId}->${repositoryId}:queries-repository`,
        source: previousId,
        target: repositoryId,
        kind: 'queries-repository'
      });
      previousId = repositoryId;
      pushMember(groupsById, backendModule.groupId, repositoryId);
    }

    for (const entityName of traced.entity) {
      const entityId = toGraphId('entity', entityName);
      nodes.push({
        id: entityId,
        kind: 'entity',
        label: entityName,
        moduleId: backendModule.moduleId,
        framework: 'springboot'
      });
      edges.push({
        id: `${previousId}->${entityId}:maps-entity`,
        source: previousId,
        target: entityId,
        kind: 'maps-entity'
      });
      pushMember(groupsById, backendModule.groupId, entityId);
    }

    pushMember(groupsById, backendModule.groupId, endpointId, controllerId);
  }

  for (const chain of vue.chains || []) {
    if (!frontendModule) {
      continue;
    }

    const pageId = toGraphId('page', path.resolve(rootPath, chain.componentPath));
    const apiId = toGraphId('api', `${chain.apiMethod} ${chain.apiPath}`);

    nodes.push({
      id: apiId,
      kind: 'api',
      label: `${chain.apiMethod} ${chain.apiPath}`,
      moduleId: frontendModule.moduleId,
      path: chain.componentPath,
      framework: 'vue'
    });
    edges.push({
      id: `${pageId}->${apiId}:requests-api`,
      source: pageId,
      target: apiId,
      kind: 'requests-api',
      label: chain.apiMethod
    });

    const match = resolveEndpointMatch(
      { method: chain.apiMethod, path: chain.apiPath },
      spring.endpoints || []
    );

    if (!match) {
      const unresolvedId = toGraphId('unresolved', `${chain.apiMethod} ${chain.apiPath}`);
      nodes.push({
        id: unresolvedId,
        kind: 'unresolved',
        label: `${chain.apiMethod} ${chain.apiPath}`,
        moduleId: frontendModule.moduleId,
        path: chain.componentPath,
        framework: 'vue'
      });
      edges.push({
        id: `${apiId}->${unresolvedId}:unresolved-call`,
        source: apiId,
        target: unresolvedId,
        kind: 'unresolved-call'
      });
      pushMember(groupsById, frontendModule.groupId, unresolvedId);
      continue;
    }

    const controllerClassName = String(match.controller).split('#')[0];
    const controllerId = toGraphId('controller', controllerClassName);
    edges.push({
      id: `${apiId}->${controllerId}:matches-endpoint`,
      source: apiId,
      target: controllerId,
      kind: 'matches-endpoint',
      moduleCrossing: true,
      label: match.normalizedPath
    });
    pushMember(groupsById, frontendModule.groupId, apiId);
  }

  return {
    nodes: uniqueById(nodes),
    edges: uniqueById(edges),
    groups: groups.map((group) => ({
      ...group,
      memberNodeIds: Array.from(new Set(group.memberNodeIds))
    }))
  };
}
