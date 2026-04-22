import { useMemo } from 'react';

import {
  buildGroupBoxes,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  displayLabel,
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

export default function BusinessGraphView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'businessGraph'), [graph]);
  const layout = useMemo(() => {
    return forceLayout(viewGraph, {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      clusterByModule: true
    });
  }, [viewGraph]);
  const nodesById = useMemo(() => new Map(layout.nodes.map((node) => [node.id, node])), [layout.nodes]);
  const hulls = useMemo(() => buildGroupBoxes(viewGraph.groups, layout.nodes), [layout.nodes, viewGraph.groups]);

  if (!layout.nodes.length) {
    return <div className="graph-empty">No business nodes are available for this snapshot.</div>;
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
            <g key={edge.id}>
              <line
                className={`graph-edge ${edge.kind} ${
                  edge.kind === 'matches-endpoint'
                    ? 'matches-endpoint'
                    : edge.kind === 'unresolved-call'
                      ? 'unresolved-call'
                      : ''
                }`}
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                stroke={edgeColor(edge.kind)}
                strokeWidth={edge.moduleCrossing ? 2.4 : 1.8}
                strokeDasharray={edgeDasharray(edge.kind)}
                opacity={edge.kind === 'contains' ? 0.55 : 0.9}
              />
              {edge.kind !== 'contains' && (
                <text
                  className="graph-edge-label"
                  x={(source.x + target.x) / 2}
                  y={(source.y + target.y) / 2 - 6}
                >
                  {displayLabel(edge.label || edge.kind, 18)}
                </text>
              )}
            </g>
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
            <text className="graph-node-label" textAnchor="middle" dy={node.kind === 'module' ? 42 : 30}>
              {displayLabel(node.kind === 'file' ? compactPathLabel(node.path) : node.label, 22)}
            </text>
          </g>
        ))}
      </g>
    </ZoomableSvg>
  );
}
