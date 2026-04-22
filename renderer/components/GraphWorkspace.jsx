import GraphModeTabs from './GraphModeTabs.jsx';
import BusinessClusterView from './graph/BusinessClusterView.jsx';
import BusinessFlowView from './graph/BusinessFlowView.jsx';
import BusinessGraphView from './graph/BusinessGraphView.jsx';
import BusinessTreeView from './graph/BusinessTreeView.jsx';
import FileBundleView from './graph/FileBundleView.jsx';
import FileClusterView from './graph/FileClusterView.jsx';
import FileGraphView from './graph/FileGraphView.jsx';
import FileMatrixView from './graph/FileMatrixView.jsx';
import FileTreemapView from './graph/FileTreemapView.jsx';
import {
  normalizeGraph,
  projectGraph,
  VIEW_META
} from './graph/sharedGraphUtils.js';

const VIEW_COMPONENTS = {
  businessGraph: BusinessGraphView,
  businessFlow: BusinessFlowView,
  businessTree: BusinessTreeView,
  businessCluster: BusinessClusterView,
  fileGraph: FileGraphView,
  fileTreemap: FileTreemapView,
  fileMatrix: FileMatrixView,
  fileCluster: FileClusterView,
  fileBundle: FileBundleView
};

export default function GraphWorkspace({
  graph,
  activeDimension,
  activeView,
  onChangeDimension,
  onChangeView,
  selectedId,
  onSelectNode
}) {
  const safeGraph = normalizeGraph(graph);
  const viewGraph = projectGraph(safeGraph, activeView);
  const meta = VIEW_META[activeView] || VIEW_META.businessGraph;
  const ViewComponent = VIEW_COMPONENTS[activeView] || BusinessGraphView;

  return (
    <section className="graph-workspace">
      <GraphModeTabs
        activeDimension={activeDimension}
        activeView={activeView}
        onChangeDimension={onChangeDimension}
        onChangeView={onChangeView}
      />

      <div className="graph-summary">
        <div className="graph-summary-card">
          <span className="graph-summary-value">{viewGraph.nodes.length}</span>
          <span className="graph-summary-label">nodes</span>
        </div>
        <div className="graph-summary-card">
          <span className="graph-summary-value">{viewGraph.edges.length}</span>
          <span className="graph-summary-label">edges</span>
        </div>
        <div className="graph-summary-card">
          <span className="graph-summary-value">{viewGraph.groups.length}</span>
          <span className="graph-summary-label">modules</span>
        </div>
        <div className="graph-summary-copy">
          <strong>{meta.label}</strong>
          <p className="muted">{meta.description}</p>
        </div>
      </div>

      <div className="graph-surface">
        <ViewComponent
          graph={safeGraph}
          selectedId={selectedId}
          onSelectNode={onSelectNode}
        />
      </div>
    </section>
  );
}
