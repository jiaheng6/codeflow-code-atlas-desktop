import { useMemo } from 'react';

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  computeSemanticClusterLayout,
  displayLabel,
  groupFill,
  groupStroke,
  nodeColor,
  nodeRadius,
  projectGraph
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function BusinessClusterView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'businessCluster'), [graph]);
  const layout = useMemo(() => computeSemanticClusterLayout(viewGraph, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT
  }), [viewGraph]);

  if (!layout.nodes.length) {
    return <div className="graph-empty">No business nodes are available for this snapshot.</div>;
  }

  return (
    <ZoomableSvg width={CANVAS_WIDTH} height={CANVAS_HEIGHT}>
      <g>
        {layout.moduleCircles.map((group) => (
          <g key={group.id}>
            <circle
              className="module-hull"
              cx={group.x}
              cy={group.y}
              r={group.r}
              fill={groupFill(group.colorToken)}
              stroke={groupStroke(group.colorToken)}
              strokeWidth="1.8"
            />
            <text className="module-hull-label" x={group.x} y={group.y - group.r + 24} textAnchor="middle">
              {group.label}
            </text>
          </g>
        ))}
      </g>

      <g>
        {layout.nodes.map((node) => (
          <g
            key={node.id}
            className={`graph-node ${selectedId === node.id ? 'selected' : ''}`}
            transform={`translate(${node.x}, ${node.y})`}
            onClick={() => onSelectNode?.(node)}
          >
            <circle
              r={Math.max(nodeRadius(node.kind), node.r || 8)}
              fill={nodeColor(node.kind)}
              stroke={selectedId === node.id ? '#f8fafc' : '#0f172a'}
              strokeWidth={selectedId === node.id ? 3 : 1.2}
            />
            <text className="graph-node-label" textAnchor="middle" dy={Math.max(nodeRadius(node.kind), node.r || 8) + 16}>
              {displayLabel(node.kind === 'file' ? compactPathLabel(node.path) : node.label, 18)}
            </text>
          </g>
        ))}
      </g>
    </ZoomableSvg>
  );
}
