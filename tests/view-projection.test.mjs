import test from 'node:test';
import assert from 'node:assert/strict';

import { buildGraphProjections } from '../src/shared/analysis/graph-projections.mjs';

test('buildGraphProjections returns named business and file projections', () => {
  const graph = {
    nodes: [
      { id: 'module:frontend', kind: 'module', moduleId: 'module:frontend', label: 'frontend' },
      { id: 'route:/users/:id', kind: 'route', moduleId: 'module:frontend', label: '/users/:id' },
      { id: 'file:frontend/src/router/index.js', kind: 'file', moduleId: 'module:frontend', label: 'router/index.js' }
    ],
    edges: [
      { id: 'edge:1', source: 'route:/users/:id', target: 'module:frontend', kind: 'contains' }
    ],
    groups: [
      {
        id: 'group:frontend',
        kind: 'module',
        label: 'frontend',
        memberNodeIds: ['route:/users/:id', 'file:frontend/src/router/index.js'],
        colorToken: 'frontend'
      }
    ]
  };

  const views = buildGraphProjections(graph);

  assert.deepEqual(Object.keys(views).sort(), [
    'businessCluster',
    'businessFlow',
    'businessGraph',
    'businessTree',
    'fileBundle',
    'fileCluster',
    'fileGraph',
    'fileMatrix',
    'fileTreemap'
  ]);
  assert.ok(views.businessGraph.nodeIds.includes('route:/users/:id'));
  assert.ok(!views.businessGraph.nodeIds.includes('file:frontend/src/router/index.js'));
  assert.ok(views.fileGraph.nodeIds.includes('file:frontend/src/router/index.js'));
});
