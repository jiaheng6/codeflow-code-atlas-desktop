import { useMemo } from 'react';

import {
  buildGroupBoxes,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  displayLabel,
  edgeColor,
  edgeDasharray,
  flowLayout,
  groupFill,
  groupStroke,
  horizontalCurve,
  nodeColor,
  nodeRadius,
  projectGraph
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function BusinessFlowView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'businessFlow'), [graph]);
  const layout = useMemo(() => flowLayout(viewGraph, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT
  }), [viewGraph]);
  const nodesById = useMemo(() => new Map(layout.nodes.map((node) => [node.id, node])), [layout.nodes]);
  const hulls = useMemo(() => buildGroupBoxes(layout.groups, layout.nodes), [layout.groups, layout.nodes]);

  if (!layout.nodes.length) {
    return <div className="graph-empty">No business nodes are available for this snapshot.</div>;
  }

  return (
    <ZoomableSvg width={CANVAS_WIDTH} height={CANVAS_HEIGHT}>
      <g>
        {hulls.map((group) => (
          <g key={group.id}>
            <rect
              x={group.x}
              y={group.y}
              width={group.width}
              height={group.height}
              rx="28"
              fill={groupFill(group.colorToken)}
              stroke={groupStroke(group.colorToken)}
              strokeWidth="1.5"
            />
            <text className="module-hull-label" x={group.x + 18} y={group.y + 28}>
              {group.label}
            </text>
          </g>
        ))}
      </g>

      <g>
        {layout.edges.map((edge) => {
          const source = nodesById.get(edge.source);
          const target = nodesById.get(edge.target);
          if (!source || !target) {
            return null;
          }

          return (
            <path
              key={edge.id}
              className={`graph-edge ${edge.kind}`}
              d={horizontalCurve(source, target)}
              fill="none"
              stroke={edgeColor(edge.kind)}
              strokeWidth={edge.moduleCrossing ? 2.4 : 1.8}
              strokeDasharray={edgeDasharray(edge.kind)}
              opacity={edge.kind === 'contains' ? 0.45 : 0.88}
            />
          );
        })}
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
              r={nodeRadius(node.kind)}
              fill={nodeColor(node.kind)}
              stroke={selectedId === node.id ? '#f8fafc' : '#0f172a'}
              strokeWidth={selectedId === node.id ? 3 : 1.4}
            />
            <text className="graph-node-label" textAnchor="middle" dy={node.kind === 'module' ? 42 : 28}>
              {displayLabel(node.kind === 'file' ? compactPathLabel(node.path) : node.label, 20)}
            </text>
          </g>
        ))}
      </g>
    </ZoomableSvg>
  );
}
