const BUSINESS_KINDS = new Set([
  'module',
  'route',
  'page',
  'component',
  'store',
  'composable',
  'api',
  'endpoint',
  'controller',
  'service',
  'repository',
  'mapper',
  'entity',
  'unresolved'
]);

const FILE_KINDS = new Set(['module', 'directory', 'file']);

function collect(nodes, edges, groups, allowedKinds, layoutHint) {
  const nodeIds = nodes.filter((node) => allowedKinds.has(node.kind)).map((node) => node.id);
  const nodeSet = new Set(nodeIds);

  return {
    nodeIds,
    edgeIds: edges
      .filter((edge) => nodeSet.has(edge.source) && nodeSet.has(edge.target))
      .map((edge) => edge.id),
    groupIds: groups
      .filter((group) => group.memberNodeIds.some((id) => nodeSet.has(id)))
      .map((group) => group.id),
    layoutHint
  };
}

export function buildGraphProjections(graph) {
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];
  const groups = graph.groups || [];

  return {
    businessGraph: collect(nodes, edges, groups, BUSINESS_KINDS, 'force'),
    businessFlow: collect(nodes, edges, groups, BUSINESS_KINDS, 'flow'),
    businessTree: collect(nodes, edges, groups, BUSINESS_KINDS, 'tree'),
    businessCluster: collect(nodes, edges, groups, BUSINESS_KINDS, 'cluster'),
    fileGraph: collect(nodes, edges, groups, FILE_KINDS, 'force'),
    fileTreemap: collect(nodes, edges, groups, FILE_KINDS, 'treemap'),
    fileMatrix: collect(nodes, edges, groups, FILE_KINDS, 'matrix'),
    fileCluster: collect(nodes, edges, groups, FILE_KINDS, 'cluster'),
    fileBundle: collect(nodes, edges, groups, FILE_KINDS, 'bundle')
  };
}
