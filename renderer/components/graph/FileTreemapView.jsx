import { useMemo } from 'react';

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  computeTreemapLayout,
  groupStroke,
  nodeColor,
  projectGraph
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function FileTreemapView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'fileTreemap'), [graph]);
  const nodes = useMemo(() => computeTreemapLayout(viewGraph, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT
  }), [viewGraph]);

  if (!nodes.length) {
    return <div className="graph-empty">No file hierarchy is available for this snapshot.</div>;
  }

  return (
    <ZoomableSvg width={CANVAS_WIDTH} height={CANVAS_HEIGHT}>
      {nodes.map((node) => {
        const width = Math.max(0, node.x1 - node.x0);
        const height = Math.max(0, node.y1 - node.y0);
        const isSelected = selectedId === node.data.id;
        const label = compactPathLabel(node.data.path || node.data.label);

        return (
          <g
            key={node.data.id}
            className={`treemap-node ${isSelected ? 'selected' : ''}`}
            onClick={() => onSelectNode?.(node.data)}
          >
            <rect
              x={node.x0}
              y={node.y0}
              width={width}
              height={height}
              fill={nodeColor(node.data.kind)}
              fillOpacity={node.data.kind === 'module' ? 0.28 : node.data.kind === 'directory' ? 0.22 : 0.18}
              stroke={isSelected ? '#f8fafc' : groupStroke(node.data.framework || node.data.colorToken)}
              strokeWidth={isSelected ? 2.6 : 1.1}
              rx="10"
            />
            {width > 88 && height > 34 && (
              <text className="treemap-label" x={node.x0 + 10} y={node.y0 + 20}>
                {label}
              </text>
            )}
          </g>
          );
        })}
    </ZoomableSvg>
  );
}
