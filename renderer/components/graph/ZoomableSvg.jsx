import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

export default function ZoomableSvg({
  width,
  height,
  children,
  minScale = 0.35,
  maxScale = 4.5
}) {
  const svgRef = useRef(null);
  const viewportRef = useRef(null);
  const zoomRef = useRef(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!svgRef.current || !viewportRef.current) {
      return undefined;
    }

    const svg = d3.select(svgRef.current);
    const viewport = d3.select(viewportRef.current);

    const zoomBehavior = d3.zoom()
      .scaleExtent([minScale, maxScale])
      .on('start', (event) => {
        if (event.sourceEvent?.type === 'mousedown' || event.sourceEvent?.type === 'touchstart') {
          setIsDragging(true);
        }
      })
      .on('zoom', (event) => {
        viewport.attr('transform', event.transform);
      })
      .on('end', (event) => {
        setIsDragging(false);
        setZoomLevel(event.transform.k);
      });

    zoomRef.current = zoomBehavior;

    svg.call(zoomBehavior);
    svg.on('dblclick.zoom', null);
    svg.call(zoomBehavior.transform, d3.zoomIdentity);

    return () => {
      svg.on('.zoom', null);
    };
  }, [height, maxScale, minScale, width]);

  function scaleBy(factor) {
    if (!svgRef.current || !zoomRef.current) {
      return;
    }

    d3.select(svgRef.current)
      .transition()
      .duration(160)
      .call(zoomRef.current.scaleBy, factor);
  }

  function resetView() {
    if (!svgRef.current || !zoomRef.current) {
      return;
    }

    d3.select(svgRef.current)
      .transition()
      .duration(180)
      .call(zoomRef.current.transform, d3.zoomIdentity);
  }

  return (
    <div className={`zoomable-canvas-shell ${isDragging ? 'dragging' : ''}`}>
      <div className="graph-viewport-toolbar">
        <span className="graph-viewport-hint">Wheel zoom · drag pan</span>
        <div className="graph-viewport-toolbar-actions">
          <button type="button" onClick={() => scaleBy(1.2)}>+</button>
          <button type="button" onClick={() => scaleBy(1 / 1.2)}>-</button>
          <button type="button" onClick={resetView}>Reset View</button>
          <span className="graph-viewport-badge">{Math.round(zoomLevel * 100)}%</span>
        </div>
      </div>

      <svg
        ref={svgRef}
        className="graph-canvas"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <g ref={viewportRef}>
          {children}
        </g>
      </svg>
    </div>
  );
}
