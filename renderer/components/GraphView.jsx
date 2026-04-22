import { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';

function nodeColor(kind) {
  switch (kind) {
    case 'route':
      return '#22c55e';
    case 'api-call':
    case 'endpoint':
      return '#38bdf8';
    case 'controller':
      return '#f97316';
    case 'service':
      return '#a855f7';
    case 'repository':
    case 'mapper':
      return '#ef4444';
    case 'entity':
      return '#facc15';
    default:
      return '#94a3b8';
  }
}

export default function GraphView({ graph, onSelectNode, selectedId }) {
  const svgRef = useRef(null);
  const graphData = useMemo(() => {
    return {
      nodes: (graph?.nodes || []).map((node) => ({ ...node })),
      edges: (graph?.edges || []).map((edge) => ({ ...edge }))
    };
  }, [graph]);

  useEffect(() => {
    if (!svgRef.current) {
      return undefined;
    }

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();
    const width = svgRef.current.clientWidth || 900;
    const height = svgRef.current.clientHeight || 640;

    const root = svg.append('g');
    const zoom = d3.zoom().scaleExtent([0.3, 3]).on('zoom', (event) => {
      root.attr('transform', event.transform);
    });
    svg.call(zoom);

    const simulation = d3.forceSimulation(graphData.nodes)
      .force('link', d3.forceLink(graphData.edges).id((node) => node.id).distance(110))
      .force('charge', d3.forceManyBody().strength(-260))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    const link = root.append('g')
      .selectAll('line')
      .data(graphData.edges)
      .join('line')
      .attr('stroke', '#334155')
      .attr('stroke-width', 1.4)
      .attr('stroke-opacity', 0.8);

    const label = root.append('g')
      .selectAll('text.edge-label')
      .data(graphData.edges)
      .join('text')
      .attr('class', 'edge-label')
      .attr('font-size', 10)
      .attr('fill', '#94a3b8')
      .text((edge) => edge.label || '');

    const node = root.append('g')
      .selectAll('g.node')
      .data(graphData.nodes)
      .join('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .call(
        d3.drag()
          .on('start', (event) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            event.subject.fx = event.subject.x;
            event.subject.fy = event.subject.y;
          })
          .on('drag', (event) => {
            event.subject.fx = event.x;
            event.subject.fy = event.y;
          })
          .on('end', (event) => {
            if (!event.active) simulation.alphaTarget(0);
            event.subject.fx = null;
            event.subject.fy = null;
          })
      )
      .on('click', (_, nodeDatum) => onSelectNode?.(nodeDatum));

    node.append('circle')
      .attr('r', 14)
      .attr('fill', (nodeDatum) => nodeColor(nodeDatum.kind))
      .attr('stroke', (nodeDatum) => nodeDatum.id === selectedId ? '#f8fafc' : '#0f172a')
      .attr('stroke-width', (nodeDatum) => nodeDatum.id === selectedId ? 3 : 1.5);

    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', 30)
      .attr('fill', '#e2e8f0')
      .attr('font-size', 11)
      .text((nodeDatum) => {
        const labelText = nodeDatum.label || nodeDatum.id;
        return labelText.length > 20 ? `${labelText.slice(0, 18)}…` : labelText;
      });

    simulation.on('tick', () => {
      link
        .attr('x1', (edge) => edge.source.x)
        .attr('y1', (edge) => edge.source.y)
        .attr('x2', (edge) => edge.target.x)
        .attr('y2', (edge) => edge.target.y);

      label
        .attr('x', (edge) => (edge.source.x + edge.target.x) / 2)
        .attr('y', (edge) => (edge.source.y + edge.target.y) / 2);

      node.attr('transform', (nodeDatum) => `translate(${nodeDatum.x},${nodeDatum.y})`);
    });

    return () => simulation.stop();
  }, [graphData, onSelectNode, selectedId]);

  return <svg ref={svgRef} className="graph-canvas" />;
}
