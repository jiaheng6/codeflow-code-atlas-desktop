import * as d3 from 'd3';

export const CANVAS_WIDTH = 1360;
export const CANVAS_HEIGHT = 820;

export const DEFAULT_VIEW_BY_DIMENSION = {
  business: 'businessGraph',
  file: 'fileGraph'
};

export const DIMENSION_META = {
  business: {
    label: 'Business'
  },
  file: {
    label: 'Source Files'
  }
};

export const VIEW_META = {
  businessGraph: {
    key: 'businessGraph',
    dimension: 'business',
    label: 'Business Dependency Graph',
    shortLabel: 'Graph',
    description: 'Force-directed semantic graph for routes, API calls, controllers, services, repositories, and entities.'
  },
  businessFlow: {
    key: 'businessFlow',
    dimension: 'business',
    label: 'Business Flow',
    shortLabel: 'Flow',
    description: 'Left-to-right business chain view that emphasizes frontend-to-backend progression.'
  },
  businessTree: {
    key: 'businessTree',
    dimension: 'business',
    label: 'Business Tree',
    shortLabel: 'Tree',
    description: 'Hierarchy-first view that folds the semantic graph into module-rooted trees.'
  },
  businessCluster: {
    key: 'businessCluster',
    dimension: 'business',
    label: 'Business Cluster Map',
    shortLabel: 'Cluster',
    description: 'Packed semantic clusters grouped by frontend and backend modules.'
  },
  fileGraph: {
    key: 'fileGraph',
    dimension: 'file',
    label: 'File Dependency Graph',
    shortLabel: 'Graph',
    description: 'Force-directed file and directory dependency graph with module hulls and import edges.'
  },
  fileTreemap: {
    key: 'fileTreemap',
    dimension: 'file',
    label: 'File Treemap',
    shortLabel: 'Treemap',
    description: 'Space-filling module and directory treemap built from contains edges.'
  },
  fileMatrix: {
    key: 'fileMatrix',
    dimension: 'file',
    label: 'File Dependency Matrix',
    shortLabel: 'Matrix',
    description: 'Adjacency matrix for file-to-file dependencies.'
  },
  fileCluster: {
    key: 'fileCluster',
    dimension: 'file',
    label: 'File Cluster Map',
    shortLabel: 'Cluster',
    description: 'Packed hierarchy view for modules, directories, and files.'
  },
  fileBundle: {
    key: 'fileBundle',
    dimension: 'file',
    label: 'Dependency Bundle',
    shortLabel: 'Bundle',
    description: 'Circular bundle view for file dependencies across the module tree.'
  }
};

const VIEW_ORDER_BY_DIMENSION = {
  business: ['businessGraph', 'businessFlow', 'businessTree', 'businessCluster'],
  file: ['fileGraph', 'fileTreemap', 'fileMatrix', 'fileCluster', 'fileBundle']
};

export function getViewsForDimension(dimension) {
  return (VIEW_ORDER_BY_DIMENSION[dimension] || []).map((key) => VIEW_META[key]);
}

export function normalizeGraph(graph) {
  return {
    nodes: graph?.nodes || [],
    edges: graph?.edges || [],
    groups: graph?.groups || [],
    views: graph?.views || {}
  };
}

export function projectGraph(graph, viewKey) {
  const safeGraph = normalizeGraph(graph);
  const projection = safeGraph.views?.[viewKey];

  if (!projection) {
    return safeGraph;
  }

  const nodeSet = new Set(projection.nodeIds || safeGraph.nodes.map((node) => node.id));
  const edgeSet = new Set(projection.edgeIds || safeGraph.edges.map((edge) => edge.id));
  const groupSet = new Set(projection.groupIds || safeGraph.groups.map((group) => group.id));

  return {
    ...safeGraph,
    nodes: safeGraph.nodes.filter((node) => nodeSet.has(node.id)),
    edges: safeGraph.edges.filter((edge) => edgeSet.has(edge.id)),
    groups: safeGraph.groups.filter((group) => groupSet.has(group.id))
  };
}

export function displayLabel(value, maxLength = 24) {
  if (!value) {
    return '';
  }

  return value.length > maxLength ? `${value.slice(0, maxLength - 3)}...` : value;
}

export function compactPathLabel(value) {
  if (!value) {
    return '';
  }

  const segments = String(value).split('/').filter(Boolean);
  const compact = segments.slice(-2).join('/');
  return displayLabel(compact || String(value), 24);
}

export function nodeRadius(kind) {
  switch (kind) {
    case 'module':
      return 24;
    case 'route':
      return 15;
    case 'page':
      return 16;
    case 'component':
      return 13;
    case 'store':
    case 'composable':
      return 12;
    case 'api':
    case 'endpoint':
      return 12;
    case 'controller':
      return 14;
    case 'service':
      return 13;
    case 'repository':
    case 'mapper':
      return 12;
    case 'entity':
      return 11;
    case 'directory':
      return 10;
    case 'file':
      return 9;
    case 'unresolved':
      return 12;
    default:
      return 10;
  }
}

export function nodeColor(kind) {
  switch (kind) {
    case 'module':
      return '#e2e8f0';
    case 'route':
      return '#34d399';
    case 'page':
      return '#10b981';
    case 'component':
      return '#14b8a6';
    case 'store':
    case 'composable':
      return '#22d3ee';
    case 'api':
      return '#38bdf8';
    case 'endpoint':
      return '#60a5fa';
    case 'controller':
      return '#fb923c';
    case 'service':
      return '#c084fc';
    case 'repository':
    case 'mapper':
      return '#f59e0b';
    case 'entity':
      return '#fde047';
    case 'directory':
      return '#94a3b8';
    case 'file':
      return '#cbd5e1';
    case 'unresolved':
      return '#fb7185';
    default:
      return '#94a3b8';
  }
}

export function edgeColor(kind) {
  switch (kind) {
    case 'declares-route':
      return '#34d399';
    case 'renders':
      return '#14b8a6';
    case 'requests-api':
      return '#38bdf8';
    case 'matches-endpoint':
      return '#22d3ee';
    case 'unresolved-call':
      return '#fb7185';
    case 'handles':
      return '#60a5fa';
    case 'invokes-service':
      return '#c084fc';
    case 'queries-repository':
      return '#f59e0b';
    case 'maps-entity':
      return '#fde047';
    case 'imports':
      return '#818cf8';
    case 'injects':
    case 'calls':
      return '#7dd3fc';
    case 'contains':
      return 'rgba(148, 163, 184, 0.35)';
    default:
      return '#64748b';
  }
}

export function edgeDasharray(kind) {
  if (kind === 'unresolved-call') {
    return '8 6';
  }
  if (kind === 'contains') {
    return '4 7';
  }
  return undefined;
}

export function groupFill(colorToken) {
  switch (colorToken) {
    case 'vue':
      return 'rgba(20, 184, 166, 0.12)';
    case 'springboot':
      return 'rgba(59, 130, 246, 0.12)';
    default:
      return 'rgba(148, 163, 184, 0.08)';
  }
}

export function groupStroke(colorToken) {
  switch (colorToken) {
    case 'vue':
      return 'rgba(20, 184, 166, 0.55)';
    case 'springboot':
      return 'rgba(59, 130, 246, 0.55)';
    default:
      return 'rgba(148, 163, 184, 0.35)';
  }
}

export function getKindRank(kind) {
  switch (kind) {
    case 'module':
      return 0;
    case 'route':
      return 1;
    case 'page':
    case 'component':
      return 2;
    case 'store':
    case 'composable':
      return 3;
    case 'api':
      return 4;
    case 'endpoint':
    case 'controller':
      return 5;
    case 'service':
      return 6;
    case 'repository':
    case 'mapper':
      return 7;
    case 'entity':
      return 8;
    case 'directory':
      return 1;
    case 'file':
      return 2;
    case 'unresolved':
      return 9;
    default:
      return 5;
  }
}

function withAlpha(colorValue, opacity) {
  const color = d3.color(colorValue);
  if (!color) {
    return colorValue;
  }
  color.opacity = opacity;
  return color.formatRgb();
}

function buildNodeToGroup(groups) {
  const map = new Map();
  groups.forEach((group, index) => {
    group.memberNodeIds.forEach((nodeId) => {
      map.set(nodeId, { group, index });
    });
  });
  return map;
}

export function forceLayout(graph, options = {}) {
  const { width = CANVAS_WIDTH, height = CANVAS_HEIGHT, clusterByModule = true } = options;
  const safeGraph = normalizeGraph(graph);
  const nodeToGroup = buildNodeToGroup(safeGraph.groups);
  const groupCount = Math.max(1, safeGraph.groups.length);

  const nodes = safeGraph.nodes.map((node, index) => {
    const entry = nodeToGroup.get(node.id);
    const groupIndex = entry?.index ?? index % groupCount;
    return {
      ...node,
      x: ((groupIndex + 1) / (groupCount + 1)) * width + (index % 5) * 18,
      y: node.kind === 'module' ? height * 0.22 : height * 0.45 + (Math.floor(index / 5) % 5) * 18
    };
  });

  const edges = safeGraph.edges.map((edge) => ({ ...edge }));

  const simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(edges).id((node) => node.id).distance((edge) => {
      if (edge.kind === 'contains') {
        return 78;
      }
      return edge.moduleCrossing ? 210 : 142;
    }).strength((edge) => (edge.kind === 'contains' ? 0.9 : 0.45)))
    .force('charge', d3.forceManyBody().strength((node) => (node.kind === 'module' ? -1500 : -540)))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide().radius((node) => nodeRadius(node.kind) + 16))
    .force('x', d3.forceX((node) => {
      const entry = nodeToGroup.get(node.id);
      if (!clusterByModule || !entry) {
        return width / 2;
      }
      return ((entry.index + 1) / (groupCount + 1)) * width;
    }).strength(clusterByModule ? 0.18 : 0.04))
    .force('y', d3.forceY((node) => {
      if (node.kind === 'module') {
        return height * 0.2;
      }
      if (node.kind === 'route' || node.kind === 'page') {
        return height * 0.32;
      }
      if (node.kind === 'api' || node.kind === 'endpoint' || node.kind === 'controller') {
        return height * 0.48;
      }
      return height * 0.64;
    }).strength(clusterByModule ? 0.12 : 0.06));

  for (let index = 0; index < 240; index += 1) {
    simulation.tick();
  }
  simulation.stop();

  return {
    nodes,
    edges: edges.map((edge) => ({
      ...edge,
      source: typeof edge.source === 'object' ? edge.source.id : edge.source,
      target: typeof edge.target === 'object' ? edge.target.id : edge.target
    }))
  };
}

export function buildGroupBoxes(groups, positionedNodes, padding = 42) {
  const nodesById = new Map(positionedNodes.map((node) => [node.id, node]));

  return groups
    .map((group) => {
      const members = group.memberNodeIds
        .map((id) => nodesById.get(id))
        .filter(Boolean);

      if (!members.length) {
        return null;
      }

      const xs = members.map((node) => node.x);
      const ys = members.map((node) => node.y);
      const minX = Math.min(...xs) - padding;
      const maxX = Math.max(...xs) + padding;
      const minY = Math.min(...ys) - padding;
      const maxY = Math.max(...ys) + padding;

      return {
        ...group,
        x: minX,
        y: minY,
        width: Math.max(160, maxX - minX),
        height: Math.max(120, maxY - minY)
      };
    })
    .filter(Boolean);
}

export function flowLayout(graph, options = {}) {
  const { width = CANVAS_WIDTH, height = CANVAS_HEIGHT } = options;
  const safeGraph = normalizeGraph(graph);
  const buckets = new Map();

  for (const node of safeGraph.nodes) {
    const rank = getKindRank(node.kind);
    if (!buckets.has(rank)) {
      buckets.set(rank, []);
    }
    buckets.get(rank).push(node);
  }

  const orderedRanks = [...buckets.keys()].sort((left, right) => left - right);
  const positionedNodes = [];

  orderedRanks.forEach((rank, rankIndex) => {
    const bucket = buckets.get(rank)
      .slice()
      .sort((left, right) => {
        const leftKey = `${left.moduleId || ''}:${left.label || left.id}`;
        const rightKey = `${right.moduleId || ''}:${right.label || right.id}`;
        return leftKey.localeCompare(rightKey);
      });

    const x = 120 + (rankIndex * (width - 240)) / Math.max(1, orderedRanks.length - 1);

    bucket.forEach((node, nodeIndex) => {
      const y = 90 + ((nodeIndex + 1) * (height - 180)) / (bucket.length + 1);
      positionedNodes.push({
        ...node,
        x,
        y
      });
    });
  });

  return {
    nodes: positionedNodes,
    edges: safeGraph.edges,
    groups: safeGraph.groups
  };
}

function chooseTreeParent(node, edges, nodesById, moduleIds) {
  if (node.kind === 'module') {
    return null;
  }

  const candidates = edges
    .filter((edge) => edge.target === node.id)
    .map((edge) => ({
      sourceId: edge.source,
      sourceNode: nodesById.get(edge.source)
    }))
    .filter((item) => item.sourceNode)
    .sort((left, right) => {
      return getKindRank(left.sourceNode.kind) - getKindRank(right.sourceNode.kind);
    });

  const lowerRankCandidate = candidates.find((item) => getKindRank(item.sourceNode.kind) <= getKindRank(node.kind));
  if (lowerRankCandidate) {
    return lowerRankCandidate.sourceId;
  }

  return node.moduleId || moduleIds[0] || null;
}

export function treeLayout(graph, options = {}) {
  const { width = CANVAS_WIDTH, height = CANVAS_HEIGHT } = options;
  const safeGraph = normalizeGraph(graph);
  const nodesById = new Map(safeGraph.nodes.map((node) => [node.id, node]));
  const treeNodesById = new Map(safeGraph.nodes.map((node) => [node.id, { ...node, children: [] }]));
  const moduleIds = safeGraph.nodes.filter((node) => node.kind === 'module').map((node) => node.id);
  const root = { id: '__root__', kind: 'root', label: 'workspace', children: [] };

  for (const moduleId of moduleIds) {
    const treeNode = treeNodesById.get(moduleId);
    if (treeNode) {
      root.children.push(treeNode);
    }
  }

  for (const node of safeGraph.nodes) {
    if (node.kind === 'module') {
      continue;
    }

    const parentId = chooseTreeParent(node, safeGraph.edges, nodesById, moduleIds);
    const parent = parentId ? treeNodesById.get(parentId) : null;

    if (parent && parent.id !== node.id) {
      parent.children.push(treeNodesById.get(node.id));
    } else {
      root.children.push(treeNodesById.get(node.id));
    }
  }

  const hierarchy = d3.hierarchy(root, (node) => node.children);
  d3.tree().nodeSize([56, 190])(hierarchy);

  const descendants = hierarchy.descendants().filter((node) => node.data.id !== '__root__');
  const minX = Math.min(...descendants.map((node) => node.x));
  const positionedNodes = descendants.map((node) => ({
    ...node.data,
    x: node.y + 100,
    y: node.x - minX + 70
  }));

  const treeEdges = hierarchy.links()
    .filter((link) => link.source.data.id !== '__root__' && link.target.data.id !== '__root__')
    .map((link) => ({
      id: `${link.source.data.id}->${link.target.data.id}:tree`,
      source: link.source.data.id,
      target: link.target.data.id,
      kind: 'tree'
    }));

  return {
    nodes: positionedNodes,
    treeEdges,
    overlayEdges: safeGraph.edges,
    groups: safeGraph.groups
  };
}

export function computeSemanticClusterLayout(graph, options = {}) {
  const { width = CANVAS_WIDTH, height = CANVAS_HEIGHT } = options;
  const safeGraph = normalizeGraph(graph);
  const nodesById = new Map(safeGraph.nodes.map((node) => [node.id, node]));
  const groups = safeGraph.groups.length
    ? safeGraph.groups
    : [{
        id: 'group:default',
        label: 'project',
        colorToken: 'shared',
        memberNodeIds: safeGraph.nodes.map((node) => node.id)
      }];

  const root = {
    id: '__semantic_cluster__',
    label: 'semantic',
    children: groups.map((group) => {
      const members = group.memberNodeIds
        .map((id) => nodesById.get(id))
        .filter(Boolean);
      const kinds = d3.group(members, (member) => member.kind);

      return {
        id: group.id,
        label: group.label,
        colorToken: group.colorToken,
        children: [...kinds.entries()].map(([kind, kindMembers]) => ({
          id: `${group.id}:${kind}`,
          label: kind,
          children: kindMembers.map((node) => ({
            id: node.id,
            node
          }))
        }))
      };
    })
  };

  const hierarchy = d3.hierarchy(root, (node) => node.children)
    .sum((node) => (node.node ? Math.max(18, nodeRadius(node.node.kind) * 2) : 0))
    .sort((left, right) => (right.value || 0) - (left.value || 0));

  d3.pack().size([width, height]).padding(16)(hierarchy);

  return {
    moduleCircles: hierarchy.descendants()
      .filter((node) => node.depth === 1)
      .map((node) => ({
        id: node.data.id,
        label: node.data.label,
        colorToken: node.data.colorToken,
        x: node.x,
        y: node.y,
        r: node.r
      })),
    nodes: hierarchy.leaves().map((node) => ({
      ...node.data.node,
      x: node.x,
      y: node.y,
      r: node.r
    }))
  };
}

export function buildContainsTree(graph) {
  const safeGraph = normalizeGraph(graph);
  const treeNodesById = new Map(safeGraph.nodes.map((node) => [node.id, { ...node, children: [] }]));
  const containsEdges = safeGraph.edges.filter((edge) => edge.kind === 'contains');
  const parentById = new Map();

  containsEdges.forEach((edge) => {
    if (treeNodesById.has(edge.source) && treeNodesById.has(edge.target)) {
      parentById.set(edge.target, edge.source);
    }
  });

  const root = { id: '__workspace__', kind: 'root', label: 'workspace', children: [] };
  const attached = new Set();

  safeGraph.nodes.forEach((node) => {
    const parentId = parentById.get(node.id) || (node.kind !== 'module' ? node.moduleId : null);
    const parent = parentId ? treeNodesById.get(parentId) : null;

    if (parent && parent.id !== node.id) {
      parent.children.push(treeNodesById.get(node.id));
      attached.add(node.id);
    }
  });

  safeGraph.nodes.forEach((node) => {
    if (!attached.has(node.id)) {
      root.children.push(treeNodesById.get(node.id));
    }
  });

  return root;
}

export function computeTreemapLayout(graph, options = {}) {
  const { width = CANVAS_WIDTH, height = CANVAS_HEIGHT } = options;
  const tree = buildContainsTree(graph);
  const hierarchy = d3.hierarchy(tree, (node) => node.children)
    .sum((node) => {
      if (node.kind === 'file') {
        return 6;
      }
      if (node.kind === 'directory') {
        return 2;
      }
      return 1;
    })
    .sort((left, right) => (right.value || 0) - (left.value || 0));

  d3.treemap()
    .size([width, height])
    .paddingOuter(12)
    .paddingInner(4)(hierarchy);

  return hierarchy.descendants().filter((node) => node.depth > 0);
}

export function computeMatrixData(graph, limit = 32) {
  const safeGraph = normalizeGraph(graph);
  const dependencyEdges = safeGraph.edges.filter((edge) => edge.kind !== 'contains');
  const scoreById = new Map();

  dependencyEdges.forEach((edge) => {
    scoreById.set(edge.source, (scoreById.get(edge.source) || 0) + 1);
    scoreById.set(edge.target, (scoreById.get(edge.target) || 0) + 1);
  });

  let nodes = safeGraph.nodes.filter((node) => {
    if (node.kind !== 'file') {
      return false;
    }
    if (!dependencyEdges.length) {
      return true;
    }
    return scoreById.has(node.id);
  });

  nodes = nodes
    .sort((left, right) => {
      const leftScore = scoreById.get(left.id) || 0;
      const rightScore = scoreById.get(right.id) || 0;
      if (rightScore !== leftScore) {
        return rightScore - leftScore;
      }
      const leftKey = `${left.moduleId || ''}:${left.path || left.label}`;
      const rightKey = `${right.moduleId || ''}:${right.path || right.label}`;
      return leftKey.localeCompare(rightKey);
    })
    .slice(0, limit)
    .sort((left, right) => {
      const leftKey = `${left.moduleId || ''}:${left.path || left.label}`;
      const rightKey = `${right.moduleId || ''}:${right.path || right.label}`;
      return leftKey.localeCompare(rightKey);
    });

  const ids = new Set(nodes.map((node) => node.id));
  const cellsByKey = new Map();

  dependencyEdges
    .filter((edge) => ids.has(edge.source) && ids.has(edge.target))
    .forEach((edge) => {
      const key = `${edge.source}|${edge.target}`;
      const existing = cellsByKey.get(key) || {
        source: edge.source,
        target: edge.target,
        kind: edge.kind,
        value: 0
      };
      existing.value += 1;
      cellsByKey.set(key, existing);
    });

  const cellSize = Math.max(16, Math.min(28, Math.floor((CANVAS_WIDTH - 260) / Math.max(1, nodes.length))));
  const width = Math.max(CANVAS_WIDTH, 220 + cellSize * nodes.length);
  const height = Math.max(CANVAS_HEIGHT, 160 + cellSize * nodes.length);

  return {
    nodes,
    cells: [...cellsByKey.values()],
    cellSize,
    width,
    height
  };
}

export function matrixCellColor(kind, weight) {
  return withAlpha(edgeColor(kind), Math.min(0.25 + weight * 0.18, 0.92));
}

export function computeFileClusterLayout(graph, options = {}) {
  const { width = CANVAS_WIDTH, height = CANVAS_HEIGHT } = options;
  const hierarchy = d3.hierarchy(buildContainsTree(graph), (node) => node.children)
    .sum((node) => {
      if (node.kind === 'file') {
        return 6;
      }
      if (node.kind === 'directory') {
        return 2;
      }
      return 1;
    })
    .sort((left, right) => (right.value || 0) - (left.value || 0));

  d3.pack().size([width, height]).padding(10)(hierarchy);

  return {
    moduleCircles: hierarchy.descendants()
      .filter((node) => node.depth === 1)
      .map((node) => ({
        id: node.data.id,
        label: node.data.label,
        colorToken: node.data.framework || node.data.colorToken,
        x: node.x,
        y: node.y,
        r: node.r
      })),
    nodes: hierarchy.descendants()
      .filter((node) => node.depth > 0 && node.data.id !== '__workspace__')
      .map((node) => ({
        ...node.data,
        x: node.x,
        y: node.y,
        r: node.r,
        depth: node.depth
      }))
  };
}

function toCartesian(centerX, centerY, radius, angleDegrees) {
  const angle = ((angleDegrees - 90) * Math.PI) / 180;
  return {
    x: centerX + Math.cos(angle) * radius,
    y: centerY + Math.sin(angle) * radius
  };
}

export function computeBundleLayout(graph, options = {}) {
  const { width = CANVAS_WIDTH, height = CANVAS_HEIGHT } = options;
  const safeGraph = normalizeGraph(graph);
  const hierarchy = d3.hierarchy(buildContainsTree(safeGraph), (node) => node.children);
  const radius = Math.min(width, height) / 2 - 96;
  d3.cluster().size([360, radius])(hierarchy);

  const centerX = width / 2;
  const centerY = height / 2;
  const positioned = hierarchy.descendants().map((node) => ({
    raw: node,
    point: toCartesian(centerX, centerY, node.y, node.x)
  }));

  const leaves = positioned
    .filter((entry) => !entry.raw.children?.length && entry.raw.data.id !== '__workspace__')
    .map((entry) => ({
      ...entry.raw.data,
      x: entry.point.x,
      y: entry.point.y,
      angle: entry.raw.x,
      anchor: entry.raw.x > 180 ? 'end' : 'start'
    }));

  const leavesById = new Map(leaves.map((leaf) => [leaf.id, leaf]));
  const moduleRings = safeGraph.groups
    .map((group) => {
      const members = group.memberNodeIds.map((id) => leavesById.get(id)).filter(Boolean);
      if (!members.length) {
        return null;
      }

      const center = {
        x: d3.mean(members, (member) => member.x),
        y: d3.mean(members, (member) => member.y)
      };
      const radiusValue = d3.max(members, (member) => Math.hypot(member.x - center.x, member.y - center.y)) + 28;

      return {
        ...group,
        x: center.x,
        y: center.y,
        r: radiusValue
      };
    })
    .filter(Boolean);

  const ringByModuleId = new Map();
  moduleRings.forEach((ring) => {
    ring.memberNodeIds?.forEach((nodeId) => {
      const member = leavesById.get(nodeId);
      if (member?.moduleId) {
        ringByModuleId.set(member.moduleId, ring);
      }
    });
  });

  const dependencyEdges = safeGraph.edges
    .filter((edge) => edge.kind !== 'contains' && leavesById.has(edge.source) && leavesById.has(edge.target))
    .map((edge) => {
      const source = leavesById.get(edge.source);
      const target = leavesById.get(edge.target);
      const sharedModuleRing = source.moduleId === target.moduleId ? ringByModuleId.get(source.moduleId) : null;
      const control = sharedModuleRing
        ? { x: sharedModuleRing.x, y: sharedModuleRing.y }
        : { x: centerX, y: centerY };

      return {
        ...edge,
        d: `M ${source.x} ${source.y} Q ${control.x} ${control.y} ${target.x} ${target.y}`
      };
    });

  return {
    leaves,
    dependencyEdges,
    moduleRings,
    centerX,
    centerY
  };
}

export function horizontalCurve(source, target) {
  const midX = (source.x + target.x) / 2;
  return `M ${source.x} ${source.y} C ${midX} ${source.y}, ${midX} ${target.y}, ${target.x} ${target.y}`;
}

export function verticalCurve(source, target) {
  const midY = (source.y + target.y) / 2;
  return `M ${source.x} ${source.y} C ${source.x} ${midY}, ${target.x} ${midY}, ${target.x} ${target.y}`;
}

export function collectNodeNeighborhood(graph, nodeId, limit = 8) {
  const safeGraph = normalizeGraph(graph);
  const nodesById = new Map(safeGraph.nodes.map((node) => [node.id, node]));

  const outbound = safeGraph.edges
    .filter((edge) => edge.source === nodeId)
    .slice(0, limit)
    .map((edge) => ({
      edge,
      node: nodesById.get(edge.target)
    }));

  const inbound = safeGraph.edges
    .filter((edge) => edge.target === nodeId)
    .slice(0, limit)
    .map((edge) => ({
      edge,
      node: nodesById.get(edge.source)
    }));

  return {
    outbound,
    inbound,
    totalOutbound: safeGraph.edges.filter((edge) => edge.source === nodeId).length,
    totalInbound: safeGraph.edges.filter((edge) => edge.target === nodeId).length
  };
}
