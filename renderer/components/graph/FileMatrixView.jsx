import { useMemo } from 'react';

import {
  compactPathLabel,
  computeMatrixData,
  matrixCellColor,
  projectGraph
} from './sharedGraphUtils.js';
import ZoomableSvg from './ZoomableSvg.jsx';

export default function FileMatrixView({ graph, selectedId, onSelectNode }) {
  const viewGraph = useMemo(() => projectGraph(graph, 'fileMatrix'), [graph]);
  const matrix = useMemo(() => computeMatrixData(viewGraph), [viewGraph]);
  const indexById = useMemo(() => new Map(matrix.nodes.map((node, index) => [node.id, index])), [matrix.nodes]);

  if (!matrix.nodes.length) {
    return <div className="graph-empty">No file-to-file dependency matrix is available for this snapshot.</div>;
  }

  return (
    <ZoomableSvg width={matrix.width} height={matrix.height}>
      <g transform="translate(180, 110)">
        {matrix.nodes.map((node, index) => {
          const position = index * matrix.cellSize;
          const isSelected = selectedId === node.id;
          const label = compactPathLabel(node.path || node.label);

          return (
            <g key={node.id}>
              <text
                className={`matrix-label ${isSelected ? 'selected' : ''}`}
                x={position + matrix.cellSize / 2}
                y={-12}
                transform={`rotate(-45 ${position + matrix.cellSize / 2} -12)`}
                onClick={() => onSelectNode?.(node)}
              >
                {label}
              </text>
              <text
                className={`matrix-label ${isSelected ? 'selected' : ''}`}
                x={-10}
                y={position + matrix.cellSize * 0.72}
                textAnchor="end"
                onClick={() => onSelectNode?.(node)}
              >
                {label}
              </text>
            </g>
          );
        })}

        {matrix.nodes.map((sourceNode, rowIndex) => (
          <g key={sourceNode.id}>
            {matrix.nodes.map((targetNode, columnIndex) => (
              <rect
                key={`${sourceNode.id}:${targetNode.id}:bg`}
                x={columnIndex * matrix.cellSize}
                y={rowIndex * matrix.cellSize}
                width={matrix.cellSize}
                height={matrix.cellSize}
                fill="rgba(15, 23, 42, 0.55)"
                stroke="rgba(148, 163, 184, 0.08)"
                strokeWidth="1"
              />
            ))}
          </g>
        ))}

        {matrix.cells.map((cell) => {
          const x = (indexById.get(cell.target) || 0) * matrix.cellSize;
          const y = (indexById.get(cell.source) || 0) * matrix.cellSize;
          return (
            <rect
              key={`${cell.source}:${cell.target}`}
              x={x}
              y={y}
              width={matrix.cellSize}
              height={matrix.cellSize}
              fill={matrixCellColor(cell.kind, cell.value)}
              stroke="rgba(15, 23, 42, 0.3)"
              strokeWidth="1"
            />
          );
        })}
      </g>
    </ZoomableSvg>
  );
}
