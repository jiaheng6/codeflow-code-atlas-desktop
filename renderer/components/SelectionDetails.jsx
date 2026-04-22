import { useMemo } from 'react';

import {
  collectNodeNeighborhood,
  displayLabel
} from './graph/sharedGraphUtils.js';

export default function SelectionDetails({
  selectedNode,
  graph,
  chains,
  onOpenFile
}) {
  const neighborhood = useMemo(() => {
    if (!selectedNode) {
      return null;
    }
    return collectNodeNeighborhood(graph, selectedNode.id);
  }, [graph, selectedNode]);

  if (!selectedNode) {
    return (
      <div className="empty-card">
        Select a node from the graph to inspect inbound and outbound relations.
      </div>
    );
  }

  return (
    <div className="list-panel">
      <div className="detail-card">
        <div className="detail-title">{selectedNode.label}</div>
        <div className="detail-subtitle">{selectedNode.kind}</div>
        <div className="detail-line">{selectedNode.path || 'No file path available'}</div>
        {selectedNode.path && (
          <button className="inline-action" onClick={onOpenFile}>Open source file</button>
        )}
      </div>

      <div className="detail-card">
        <div className="detail-title">Relation summary</div>
        <div className="detail-line">Outbound: {neighborhood?.totalOutbound || 0}</div>
        <div className="detail-line">Inbound: {neighborhood?.totalInbound || 0}</div>
        <div className="detail-line">Related chains: {chains.length}</div>
      </div>

      <div className="detail-card">
        <div className="detail-title">Outbound links</div>
        <div className="selection-list">
          {(neighborhood?.outbound || []).length === 0 && <span className="muted">No outgoing edges.</span>}
          {(neighborhood?.outbound || []).map(({ edge, node }) => (
            <div key={`${edge.id}-out`} className="selection-row">
              <span className="selection-pill">{edge.kind}</span>
              <span>{displayLabel(node?.label || edge.target, 48)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="detail-card">
        <div className="detail-title">Inbound links</div>
        <div className="selection-list">
          {(neighborhood?.inbound || []).length === 0 && <span className="muted">No incoming edges.</span>}
          {(neighborhood?.inbound || []).map(({ edge, node }) => (
            <div key={`${edge.id}-in`} className="selection-row">
              <span className="selection-pill">{edge.kind}</span>
              <span>{displayLabel(node?.label || edge.source, 48)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="detail-card">
        <div className="detail-title">Matched chains</div>
        <div className="selection-list">
          {chains.length === 0 && <span className="muted">No chain records are attached to this node.</span>}
          {chains.map((chain, index) => (
            <div key={`${chain.routeOrView}-${index}`} className="selection-row">
              <span className={`selection-pill ${chain.status}`}>{chain.status}</span>
              <span>{displayLabel(`${chain.routeOrView} -> ${chain.apiMethod} ${chain.apiPath}`, 56)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
