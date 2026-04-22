import { useMemo } from 'react';

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  computeBundleLayout,
  edgeColor,
  edgeDasharray,
  groupFill,
  groupStroke,
  nodeColor,
  projectGraph
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function FileBundleView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'fileBundle'), [graph]);
  const layout = useMemo(() => computeBundleLayout(viewGraph, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT
  }), [viewGraph]);

  if (!layout.leaves.length) {
    return <div className="graph-empty">No file dependency bundle is available for this snapshot.</div>;
  }

  return (
    <ZoomableSvg width={CANVAS_WIDTH} height={CANVAS_HEIGHT}>
      <g>
        {layout.moduleRings.map((group) => (
          <circle
            key={group.id}
            className="module-hull"
            cx={group.x}
            cy={group.y}
            r={group.r}
            fill={groupFill(group.colorToken)}
            stroke={groupStroke(group.colorToken)}
            strokeWidth="1.1"
            opacity="0.75"
          />
        ))}
      </g>

      <g>
        {layout.dependencyEdges.map((edge) => (
          <path
            key={edge.id}
            className={`graph-edge ${edge.kind}`}
            d={edge.d}
            fill="none"
            stroke={edgeColor(edge.kind)}
            strokeWidth={edge.moduleCrossing ? 2.3 : 1.4}
            strokeDasharray={edgeDasharray(edge.kind)}
            opacity={edge.moduleCrossing ? 0.74 : 0.42}
          />
        ))}
      </g>

      <g>
        {layout.leaves.map((leaf) => {
          const isSelected = selectedId === leaf.id;
          const showLabel = layout.leaves.length <= 36;
          return (
            <g
              key={leaf.id}
              className={`graph-node ${isSelected ? 'selected' : ''}`}
              transform={`translate(${leaf.x}, ${leaf.y})`}
              onClick={() => onSelectNode?.(leaf)}
            >
              <circle
                r="6.5"
                fill={nodeColor(leaf.kind)}
                stroke={isSelected ? '#f8fafc' : '#0f172a'}
                strokeWidth={isSelected ? 2.8 : 1.1}
              />
              {showLabel && (
                <text
                  className="bundle-label"
                  x={leaf.angle > 180 ? -10 : 10}
                  y="4"
                  textAnchor={leaf.anchor}
                  transform={leaf.angle > 180 ? 'rotate(180)' : undefined}
                >
                  {compactPathLabel(leaf.path || leaf.label)}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </ZoomableSvg>
  );
}
