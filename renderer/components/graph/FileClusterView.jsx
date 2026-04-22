import { useMemo } from 'react';

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  computeFileClusterLayout,
  displayLabel,
  groupFill,
  groupStroke,
  nodeColor,
  projectGraph
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function FileClusterView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'fileCluster'), [graph]);
  const layout = useMemo(() => computeFileClusterLayout(viewGraph, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT
  }), [viewGraph]);

  if (!layout.nodes.length) {
    return <div className="graph-empty">No file hierarchy is available for this snapshot.</div>;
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
              strokeWidth="1.6"
            />
            <text className="module-hull-label" x={group.x} y={group.y - group.r + 24} textAnchor="middle">
              {group.label}
            </text>
          </g>
        ))}
      </g>

      <g>
        {layout.nodes.map((node) => {
          const isSelected = selectedId === node.id;
          const label = node.kind === 'file' || node.kind === 'directory'
            ? compactPathLabel(node.path || node.label)
            : displayLabel(node.label, 18);

          return (
            <g
              key={node.id}
              className={`graph-node ${isSelected ? 'selected' : ''}`}
              transform={`translate(${node.x}, ${node.y})`}
              onClick={() => onSelectNode?.(node)}
            >
              <circle
                r={Math.max(5, node.r)}
                fill={nodeColor(node.kind)}
                fillOpacity={node.kind === 'module' ? 0.26 : node.kind === 'directory' ? 0.2 : 0.16}
                stroke={isSelected ? '#f8fafc' : 'rgba(15, 23, 42, 0.85)'}
                strokeWidth={isSelected ? 2.8 : 1}
              />
              {node.r > 16 && (
                <text className="pack-node-label" textAnchor="middle" dy="4">
                  {label}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </ZoomableSvg>
  );
}
