import { useMemo } from 'react';

import {
  buildGroupBoxes,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  edgeColor,
  edgeDasharray,
  forceLayout,
  groupFill,
  groupStroke,
  nodeColor,
  nodeRadius,
  projectGraph
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function FileGraphView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'fileGraph'), [graph]);
  const layout = useMemo(() => forceLayout(viewGraph, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    clusterByModule: true
  }), [viewGraph]);
  const nodesById = useMemo(() => new Map(layout.nodes.map((node) => [node.id, node])), [layout.nodes]);
  const hulls = useMemo(() => buildGroupBoxes(viewGraph.groups, layout.nodes), [layout.nodes, viewGraph.groups]);

  if (!layout.nodes.length) {
    return <div className="graph-empty">No file dependency nodes are available for this snapshot.</div>;
  }

  return (
    <ZoomableSvg width={CANVAS_WIDTH} height={CANVAS_HEIGHT}>
      <g>
        {hulls.map((group) => (
          <g key={group.id}>
            <rect
              className="module-hull"
              x={group.x}
              y={group.y}
              width={group.width}
              height={group.height}
              rx="36"
              fill={groupFill(group.colorToken)}
              stroke={groupStroke(group.colorToken)}
              strokeWidth="1.8"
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
            <line
              key={edge.id}
              className={`graph-edge ${edge.kind}`}
              x1={source.x}
              y1={source.y}
              x2={target.x}
              y2={target.y}
              stroke={edgeColor(edge.kind)}
              strokeWidth={edge.kind === 'contains' ? 1.1 : edge.moduleCrossing ? 2.3 : 1.8}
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
              strokeWidth={selectedId === node.id ? 3.2 : 1.4}
            />
            <text className="graph-node-label" textAnchor="middle" dy={node.kind === 'module' ? 42 : 28}>
              {compactPathLabel(node.path || node.label)}
            </text>
          </g>
        ))}
      </g>
    </ZoomableSvg>
  );
}
