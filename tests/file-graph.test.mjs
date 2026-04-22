import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

import { detectProjectStructure } from '../src/shared/analysis/project-detection.mjs';
import { analyzeSpringModule } from '../src/shared/analysis/java-spring-analyzer.mjs';
import { analyzeVueModule } from '../src/shared/analysis/vue-analyzer.mjs';
import { buildFileGraph } from '../src/shared/analysis/file-graph-builder.mjs';

const fixtureRoot = path.resolve('tests/fixtures/fullstack-project');

test('buildFileGraph emits module containment and file dependency edges', async () => {
  const detected = await detectProjectStructure(fixtureRoot);
  const springModule = detected.modules.find((item) => item.framework === 'springboot');
  const vueModule = detected.modules.find((item) => item.framework === 'vue');

  const spring = await analyzeSpringModule(springModule, fixtureRoot);
  const vue = await analyzeVueModule(vueModule, fixtureRoot);
  const graph = buildFileGraph({ detected, spring, vue, rootPath: fixtureRoot });

  const fileNodes = graph.nodes.filter((node) => node.kind === 'file');
  assert.ok(fileNodes.some((node) => node.label === 'apiClient.js'));
  assert.ok(fileNodes.some((node) => node.label === 'UserController.java'));
  assert.ok(graph.edges.some((edge) => edge.kind === 'contains'));
  assert.ok(graph.edges.some((edge) => edge.kind === 'imports'));
});
