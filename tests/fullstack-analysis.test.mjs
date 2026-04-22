import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { analyzeProjectRoot } from '../src/shared/analysis/analyze-project-root.mjs';

const fixtureRoot = path.resolve('tests/fixtures/fullstack-project');

test('analyzeProjectRoot builds at least one resolved frontend-to-backend chain', async () => {
  const analysis = await analyzeProjectRoot(fixtureRoot, { projectId: 'fixture-project' });

  assert.equal(analysis.project.detectedStacks.includes('springboot'), true);
  assert.equal(analysis.project.detectedStacks.includes('vue'), true);
  assert.ok(analysis.summary.totalFiles > 0);
  assert.ok(analysis.graph.nodes.length > 0);
  assert.ok(analysis.graph.edges.length > 0);
  assert.ok(analysis.graph.groups.length >= 2);
  assert.ok(analysis.graph.views.businessGraph);
  assert.ok(analysis.graph.views.fileGraph);
  assert.ok(analysis.graph.views.fileTreemap);

  const resolvedChain = analysis.chains.find((chain) => chain.status === 'resolved');
  assert.ok(resolvedChain, 'expected at least one resolved business chain');
  assert.equal(resolvedChain.apiMethod, 'GET');
  assert.equal(resolvedChain.apiPath, '/api/users/:id');
  assert.equal(resolvedChain.controller.includes('UserController'), true);
  assert.equal(resolvedChain.servicePath.some((name) => name.includes('UserService')), true);
  assert.equal(resolvedChain.repositoryOrMapper.some((name) => name.includes('UserRepository')), true);
});

test('analyzeProjectRoot keeps unmatched endpoints visible', async () => {
  const analysis = await analyzeProjectRoot(fixtureRoot, { projectId: 'fixture-project' });

  const unmatched = analysis.chains.find((chain) => chain.status === 'unmatched');
  assert.ok(unmatched, 'expected unmatched frontend endpoint to remain visible');
  assert.equal(unmatched.apiPath, '/api/reports/:id');
  assert.ok(analysis.graph.edges.some((edge) => edge.kind === 'unresolved-call'));
});
