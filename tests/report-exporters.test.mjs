import test from 'node:test';
import assert from 'node:assert/strict';

import { buildMarkdownReport } from '../src/shared/exporters/report-exporters.mjs';

test('report exporters include graph group and view metadata when present', () => {
  const report = buildMarkdownReport(
    {
      name: 'demo',
      rootPath: 'E:/demo',
      detectedStacks: ['springboot', 'vue']
    },
    [],
    {
      graphPayload: {
        nodes: [{ id: 'module:frontend', kind: 'module', label: 'frontend' }],
        edges: [],
        groups: [{
          id: 'group:module:frontend',
          kind: 'module',
          label: 'frontend',
          memberNodeIds: ['module:frontend'],
          colorToken: 'vue'
        }],
        views: {
          businessGraph: {
            nodeIds: ['module:frontend'],
            edgeIds: [],
            groupIds: ['group:module:frontend'],
            layoutHint: 'force'
          }
        }
      },
      summaryStats: {}
    }
  );

  assert.match(report, /## Graph/);
  assert.match(report, /groups: 1/);
  assert.match(report, /businessGraph/);
});
