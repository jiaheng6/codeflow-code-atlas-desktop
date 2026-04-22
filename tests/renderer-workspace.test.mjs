import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('App routes workspace rendering through GraphWorkspace', () => {
  const source = fs.readFileSync('renderer/App.jsx', 'utf8');
  assert.match(source, /GraphWorkspace/);
  assert.match(source, /activeDimension/);
  assert.match(source, /activeView/);
});

test('business graph view renders module hull and unresolved styling hooks', () => {
  const source = fs.readFileSync('renderer/components/graph/BusinessGraphView.jsx', 'utf8');
  assert.match(source, /module-hull/);
  assert.match(source, /matches-endpoint|unresolved-call/);
});

test('workspace references file treemap, matrix, cluster, and bundle views', () => {
  const source = fs.readFileSync('renderer/components/GraphWorkspace.jsx', 'utf8');
  assert.match(source, /fileTreemap/);
  assert.match(source, /fileMatrix/);
  assert.match(source, /fileCluster/);
  assert.match(source, /fileBundle/);
});
