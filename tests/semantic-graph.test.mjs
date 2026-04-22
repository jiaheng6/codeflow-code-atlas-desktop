import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

import { detectProjectStructure } from '../src/shared/analysis/project-detection.mjs';
import { analyzeSpringModule } from '../src/shared/analysis/java-spring-analyzer.mjs';
import { analyzeVueModule } from '../src/shared/analysis/vue-analyzer.mjs';
import { buildSemanticGraph } from '../src/shared/analysis/semantic-graph-builder.mjs';

const fixtureRoot = path.resolve('tests/fixtures/fullstack-project');

test('buildSemanticGraph emits module groups and connected business edges', async () => {
  const detected = await detectProjectStructure(fixtureRoot);
  const springModule = detected.modules.find((item) => item.framework === 'springboot');
  const vueModule = detected.modules.find((item) => item.framework === 'vue');

  const spring = await analyzeSpringModule(springModule, fixtureRoot);
  const vue = await analyzeVueModule(vueModule, fixtureRoot);
  const graph = buildSemanticGraph({ detected, spring, vue, rootPath: fixtureRoot });

  const groupLabels = graph.groups.map((group) => group.label);
  assert.ok(groupLabels.includes('backend'));
  assert.ok(groupLabels.includes('frontend'));

  const routeNode = graph.nodes.find((node) => node.kind === 'route' && node.label.includes('/users/:id'));
  const controllerNode = graph.nodes.find((node) => node.kind === 'controller' && node.label === 'UserController');
  const serviceNode = graph.nodes.find((node) => node.kind === 'service' && node.label === 'UserService');

  assert.ok(routeNode);
  assert.ok(controllerNode);
  assert.ok(serviceNode);
  assert.ok(graph.edges.some((edge) => edge.kind === 'matches-endpoint' && edge.target === controllerNode.id));
  assert.ok(graph.edges.some((edge) => edge.kind === 'invokes-service' && edge.target === serviceNode.id));
});
