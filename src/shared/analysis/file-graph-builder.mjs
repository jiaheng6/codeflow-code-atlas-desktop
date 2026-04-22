import path from 'node:path';

import { relativeTo } from './path-helpers.mjs';
import { toGraphId, toGroupId } from './graph-node-id.mjs';

function uniqueById(items) {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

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

function addDirectoryAncestors(filePath, moduleRoot, rootPath, moduleId, nodes, edges, seenDirs) {
  const relativeInModule = relativeTo(moduleRoot, filePath);
  const segments = relativeInModule.split('/').slice(0, -1);
  let current = '';
  let parentId = moduleId;

  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment;
    const directoryPath = path.join(moduleRoot, current);
    const directoryId = toGraphId('directory', relativeTo(rootPath, directoryPath));
    if (!seenDirs.has(directoryId)) {
      seenDirs.add(directoryId);
      nodes.push({
        id: directoryId,
        kind: 'directory',
        label: segment,
        moduleId,
        path: relativeTo(rootPath, directoryPath)
      });
      edges.push({
        id: `${parentId}->${directoryId}:contains`,
        source: parentId,
        target: directoryId,
        kind: 'contains'
      });
    }
    parentId = directoryId;
  }

  return parentId;
}

export function buildFileGraph({ detected, spring, vue, rootPath }) {
  const nodes = [];
  const edges = [];
  const groups = [];
  const seenDirs = new Set();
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
  }

  const dependencies = [
    ...(vue.fileDependencies || []),
    ...(spring.fileDependencies || [])
  ];

  for (const dependency of dependencies) {
    const sourceModule = detected.modules.find((moduleInfo) => dependency.source.startsWith(moduleInfo.rootPath));
    const targetModule = detected.modules.find((moduleInfo) => dependency.target.startsWith(moduleInfo.rootPath));
    if (!sourceModule || !targetModule) {
      continue;
    }

    const sourceModuleId = toGraphId('module', sourceModule.rootPath);
    const targetModuleId = toGraphId('module', targetModule.rootPath);
    const sourceFileId = toGraphId('file', relativeTo(rootPath, dependency.source));
    const targetFileId = toGraphId('file', relativeTo(rootPath, dependency.target));

    const sourceContainerId = addDirectoryAncestors(dependency.source, sourceModule.rootPath, rootPath, sourceModuleId, nodes, edges, seenDirs);
    const targetContainerId = addDirectoryAncestors(dependency.target, targetModule.rootPath, rootPath, targetModuleId, nodes, edges, seenDirs);

    nodes.push({
      id: sourceFileId,
      kind: 'file',
      label: path.basename(dependency.source),
      moduleId: sourceModuleId,
      path: relativeTo(rootPath, dependency.source),
      framework: sourceModule.framework
    });
    nodes.push({
      id: targetFileId,
      kind: 'file',
      label: path.basename(dependency.target),
      moduleId: targetModuleId,
      path: relativeTo(rootPath, dependency.target),
      framework: targetModule.framework
    });

    edges.push({
      id: `${sourceContainerId}->${sourceFileId}:contains`,
      source: sourceContainerId,
      target: sourceFileId,
      kind: 'contains'
    });
    edges.push({
      id: `${targetContainerId}->${targetFileId}:contains`,
      source: targetContainerId,
      target: targetFileId,
      kind: 'contains'
    });
    edges.push({
      id: `${sourceFileId}->${targetFileId}:${dependency.kind}`,
      source: sourceFileId,
      target: targetFileId,
      kind: dependency.kind,
      moduleCrossing: sourceModuleId !== targetModuleId
    });

    groupsById.get(toGroupId('module', sourceModule.rootPath))?.memberNodeIds.push(sourceFileId);
    groupsById.get(toGroupId('module', targetModule.rootPath))?.memberNodeIds.push(targetFileId);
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
