import { useMemo } from 'react';

import {
  buildGroupBoxes,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  compactPathLabel,
  displayLabel,
  edgeColor,
  edgeDasharray,
  groupFill,
  groupStroke,
  horizontalCurve,
  nodeColor,
  nodeRadius,
  projectGraph,
  treeLayout
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function BusinessTreeView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'businessTree'), [graph]);
  const layout = useMemo(() => treeLayout(viewGraph, {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT
  }), [viewGraph]);
  const nodesById = useMemo(() => new Map(layout.nodes.map((node) => [node.id, node])), [layout.nodes]);
  const hulls = useMemo(() => buildGroupBoxes(layout.groups, layout.nodes, 32), [layout.groups, layout.nodes]);
  const treePairs = useMemo(() => new Set(layout.treeEdges.map((edge) => `${edge.source}|${edge.target}`)), [layout.treeEdges]);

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
              strokeWidth="1.3"
            />
            <text className="module-hull-label" x={group.x + 18} y={group.y + 28}>
              {group.label}
            </text>
          </g>
        ))}
      </g>

      <g>
        {layout.overlayEdges
          .filter((edge) => !treePairs.has(`${edge.source}|${edge.target}`))
          .map((edge) => {
            const source = nodesById.get(edge.source);
            const target = nodesById.get(edge.target);
            if (!source || !target) {
              return null;
            }

            return (
              <path
                key={edge.id}
                d={horizontalCurve(source, target)}
                fill="none"
                stroke={edgeColor(edge.kind)}
                strokeWidth="1.2"
                strokeDasharray="4 8"
                opacity="0.28"
              />
            );
          })}
      </g>

      <g>
        {layout.treeEdges.map((edge) => {
          const source = nodesById.get(edge.source);
          const target = nodesById.get(edge.target);
          if (!source || !target) {
            return null;
          }

          return (
            <path
              key={edge.id}
              d={horizontalCurve(source, target)}
              fill="none"
              stroke="#94a3b8"
              strokeWidth="1.9"
              strokeDasharray={edgeDasharray(edge.kind)}
              opacity="0.82"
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
              {displayLabel(node.kind === 'file' ? compactPathLabel(node.path) : node.label, 22)}
            </text>
          </g>
        ))}
      </g>
    </ZoomableSvg>
  );
}
