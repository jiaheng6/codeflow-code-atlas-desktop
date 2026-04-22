function stableSnapshot(snapshot) {
  return {
    summary: snapshot.summaryStats || {},
    graph: snapshot.graphPayload || { nodes: [], edges: [], groups: [], views: {} },
    chains: snapshot.chainPayload || [],
    unresolved: snapshot.unresolvedPayload || [],
    issues: snapshot.issuesPayload || [],
    security: snapshot.securityPayload || [],
    patterns: snapshot.patternsPayload || [],
    suggestions: snapshot.suggestionsPayload || []
  };
}

function graphSectionLines(graph) {
  const safeGraph = graph || { nodes: [], edges: [], groups: [], views: {} };
  return [
    '## Graph',
    '',
    `- nodes: ${safeGraph.nodes.length}`,
    `- edges: ${safeGraph.edges.length}`,
    `- groups: ${(safeGraph.groups || []).length}`,
    `- views: ${Object.keys(safeGraph.views || {}).join(', ') || 'none'}`,
    ''
  ];
}

export function buildJsonReport(project, modules, snapshot) {
  return JSON.stringify({
    project,
    modules,
    snapshot: stableSnapshot(snapshot)
  }, null, 2);
}

export function buildMarkdownReport(project, modules, snapshot) {
  const data = stableSnapshot(snapshot);
  const lines = [
    `# Code Atlas Report`,
    '',
    `- Project: \`${project.name}\``,
    `- Root Path: \`${project.rootPath}\``,
    `- Detected Stacks: ${project.detectedStacks.join(', ') || 'none'}`,
    '',
    `## Modules`,
    ''
  ];

  modules.forEach((module) => {
    lines.push(`- ${module.displayName} (${module.framework}, ${module.kind})`);
  });

  lines.push('', '## Summary', '');
  Object.entries(data.summary).forEach(([key, value]) => {
    lines.push(`- ${key}: ${value}`);
  });

  lines.push('', ...graphSectionLines(data.graph));

  lines.push('', `## Business Chains (${data.chains.length})`, '');
  data.chains.forEach((chain) => {
    lines.push(`### ${chain.routeOrView}`);
    lines.push(`- Component: \`${chain.componentPath}\``);
    lines.push(`- Endpoint: \`${chain.apiMethod} ${chain.apiPath}\``);
    lines.push(`- Controller: ${chain.controller || 'unmatched'}`);
    lines.push(`- Services: ${chain.servicePath.join(', ') || 'none'}`);
    lines.push(`- Repositories: ${chain.repositoryOrMapper.join(', ') || 'none'}`);
    lines.push(`- Entities: ${chain.entity.join(', ') || 'none'}`);
    lines.push(`- Status: ${chain.status}`);
    lines.push('');
  });

  lines.push(`## Issues (${data.issues.length})`, '');
  data.issues.forEach((issue) => {
    lines.push(`- ${issue.title}: ${issue.description}`);
  });

  lines.push('', `## Security (${data.security.length})`, '');
  data.security.forEach((issue) => {
    lines.push(`- [${issue.severity}] ${issue.title} - \`${issue.path}\``);
  });

  return lines.join('\n');
}

export function buildTextReport(project, modules, snapshot) {
  const data = stableSnapshot(snapshot);
  const parts = [
    'CODE ATLAS REPORT',
    `Project: ${project.name}`,
    `Root: ${project.rootPath}`,
    `Stacks: ${project.detectedStacks.join(', ') || 'none'}`,
    '',
    'MODULES'
  ];

  modules.forEach((module) => {
    parts.push(`- ${module.displayName} (${module.framework}/${module.kind})`);
  });

  parts.push('', 'SUMMARY');
  for (const [key, value] of Object.entries(data.summary)) {
    parts.push(`- ${key}: ${value}`);
  }

  parts.push('', 'GRAPH');
  parts.push(`- nodes: ${data.graph.nodes.length}`);
  parts.push(`- edges: ${data.graph.edges.length}`);
  parts.push(`- groups: ${(data.graph.groups || []).length}`);
  parts.push(`- views: ${Object.keys(data.graph.views || {}).join(', ') || 'none'}`);

  parts.push('', 'BUSINESS CHAINS');
  data.chains.forEach((chain) => {
    parts.push(`- ${chain.routeOrView} -> ${chain.apiMethod} ${chain.apiPath} -> ${chain.controller || 'unmatched'} [${chain.status}]`);
  });

  parts.push('', 'ISSUES');
  data.issues.forEach((issue) => {
    parts.push(`- ${issue.title}: ${issue.description}`);
  });

  return parts.join('\n');
}
