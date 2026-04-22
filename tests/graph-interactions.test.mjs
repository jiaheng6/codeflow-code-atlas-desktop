import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('ZoomableSvg provides wheel zoom, drag pan, and reset controls', () => {
  const source = fs.readFileSync('renderer/components/graph/ZoomableSvg.jsx', 'utf8');
  assert.match(source, /d3\.zoom/);
  assert.match(source, /scaleExtent/);
  assert.match(source, /graph-viewport-toolbar/);
  assert.match(source, /Reset View/);
});

test('all graph views route through ZoomableSvg', () => {
  const graphViews = [
    'renderer/components/graph/BusinessGraphView.jsx',
    'renderer/components/graph/BusinessFlowView.jsx',
    'renderer/components/graph/BusinessTreeView.jsx',
    'renderer/components/graph/BusinessClusterView.jsx',
    'renderer/components/graph/FileGraphView.jsx',
    'renderer/components/graph/FileTreemapView.jsx',
    'renderer/components/graph/FileMatrixView.jsx',
    'renderer/components/graph/FileClusterView.jsx',
    'renderer/components/graph/FileBundleView.jsx'
  ];

  for (const filePath of graphViews) {
    const source = fs.readFileSync(filePath, 'utf8');
    assert.match(source, /ZoomableSvg/, filePath);
  }
});
