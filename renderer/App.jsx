import { useEffect, useMemo, useState } from 'react';

import GraphWorkspace from './components/GraphWorkspace.jsx';
import SelectionDetails from './components/SelectionDetails.jsx';
import {
  buildJsonReport,
  buildMarkdownReport,
  buildTextReport
} from '../src/shared/exporters/report-exporters.mjs';

const DEFAULT_VIEW_BY_DIMENSION = {
  business: 'businessGraph',
  file: 'fileGraph'
};

function toProjectRelativePath(project, value) {
  if (!project?.rootPath || !value) {
    return null;
  }

  const normalizedRoot = String(project.rootPath).replace(/\\/g, '/').replace(/\/+$/, '');
  const normalizedValue = String(value).replace(/\\/g, '/');

  if (normalizedValue.startsWith(normalizedRoot)) {
    return normalizedValue.slice(normalizedRoot.length).replace(/^\/+/, '');
  }

  if (!/\.[a-z0-9]+$/i.test(normalizedValue)) {
    return null;
  }

  return normalizedValue.replace(/^\/+/, '');
}

function toSnapshotBundle(opened) {
  if (!opened) {
    return null;
  }

  const snapshot = opened.snapshot || null;
  return {
    project: opened.project,
    modules: opened.modules || [],
    snapshot: snapshot
      ? {
          summaryStats: snapshot.summaryStats,
          graphPayload: snapshot.graphPayload,
          chainPayload: snapshot.chainPayload,
          unresolvedPayload: snapshot.unresolvedPayload,
          issuesPayload: snapshot.issuesPayload,
          securityPayload: snapshot.securityPayload,
          patternsPayload: snapshot.patternsPayload,
          suggestionsPayload: snapshot.suggestionsPayload
        }
      : null
  };
}

function toAnalysisBundle(result) {
  if (!result) {
    return null;
  }

  return {
    project: result.project,
    modules: result.modules || [],
    snapshot: {
      summaryStats: result.analysis.summary,
      graphPayload: result.analysis.graph,
      chainPayload: result.analysis.chains,
      unresolvedPayload: result.analysis.unresolved,
      issuesPayload: result.analysis.issues,
      securityPayload: result.analysis.securityIssues,
      patternsPayload: result.analysis.patterns,
      suggestionsPayload: result.analysis.suggestions
    }
  };
}

async function saveReport(project, modules, snapshot, format) {
  const nameBase = `${project.name}-${format}`;
  const content =
    format === 'json'
      ? buildJsonReport(project, modules, snapshot)
      : format === 'md'
        ? buildMarkdownReport(project, modules, snapshot)
        : buildTextReport(project, modules, snapshot);

  const extension = format === 'json' ? 'json' : format === 'md' ? 'md' : 'txt';
  await window.codeflow.system.saveFile({
    defaultPath: `${nameBase}.${extension}`,
    content
  });
}

function chainMatchesNode(chain, node) {
  if (!chain || !node) {
    return false;
  }

  const routeName = node.metadata?.routeName || node.label;
  const apiLabel = `${chain.apiMethod} ${chain.apiPath}`;

  return chain.componentPath === node.path ||
    chain.routeOrView === routeName ||
    chain.controller === node.label ||
    chain.servicePath.includes(node.label) ||
    chain.repositoryOrMapper.includes(node.label) ||
    chain.entity.includes(node.label) ||
    apiLabel === node.label;
}

export default function App() {
  const [projects, setProjects] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [activeTab, setActiveTab] = useState('chains');
  const [activeDimension, setActiveDimension] = useState('business');
  const [activeView, setActiveView] = useState(DEFAULT_VIEW_BY_DIMENSION.business);

  async function refreshProjects() {
    const listed = await window.codeflow.projects.list();
    setProjects(listed);
  }

  function resetWorkspaceState() {
    setSelectedNode(null);
    setFilePreview(null);
    setActiveTab('chains');
    setActiveDimension('business');
    setActiveView(DEFAULT_VIEW_BY_DIMENSION.business);
  }

  useEffect(() => {
    refreshProjects().catch((reason) => setError(reason.message));
    const unsubscribe = window.codeflow.analysis.onProgress((payload) => setProgress(payload));
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    if (activeView.startsWith(activeDimension)) {
      return;
    }
    setActiveView(DEFAULT_VIEW_BY_DIMENSION[activeDimension]);
  }, [activeDimension, activeView]);

  async function handleImport() {
    try {
      setError(null);
      setLoading(true);
      const rootPath = await window.codeflow.system.pickDirectory();
      if (!rootPath) {
        return;
      }
      const imported = await window.codeflow.projects.import(rootPath);
      await refreshProjects();
      const opened = await window.codeflow.projects.open(imported.project.id);
      resetWorkspaceState();
      setWorkspace(toSnapshotBundle(opened));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleOpen(projectId) {
    try {
      setError(null);
      setLoading(true);
      const opened = await window.codeflow.projects.open(projectId);
      resetWorkspaceState();
      setWorkspace(toSnapshotBundle(opened));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAnalyze(projectId) {
    try {
      setError(null);
      setLoading(true);
      const result = await window.codeflow.analysis.run(projectId);
      resetWorkspaceState();
      setWorkspace(toAnalysisBundle(result));
      await refreshProjects();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(projectId) {
    try {
      setError(null);
      await window.codeflow.projects.remove(projectId);
      if (workspace?.project?.id === projectId) {
        setWorkspace(null);
        resetWorkspaceState();
      }
      await refreshProjects();
    } catch (reason) {
      setError(reason.message);
    }
  }

  async function handleOpenFile(pathValue = selectedNode?.path) {
    const relativePath = toProjectRelativePath(workspace?.project, pathValue);
    if (!workspace?.project?.id || !relativePath) {
      return;
    }

    try {
      const payload = await window.codeflow.files.read(workspace.project.id, relativePath);
      setFilePreview(payload);
    } catch (reason) {
      setError(reason.message);
    }
  }

  function handleSelectNode(node) {
    setSelectedNode(node);
    setActiveTab('selection');
  }

  const summary = workspace?.snapshot?.summaryStats || {};
  const chains = workspace?.snapshot?.chainPayload || [];
  const issues = workspace?.snapshot?.issuesPayload || [];
  const security = workspace?.snapshot?.securityPayload || [];
  const patterns = workspace?.snapshot?.patternsPayload || [];
  const suggestions = workspace?.snapshot?.suggestionsPayload || [];
  const unresolved = workspace?.snapshot?.unresolvedPayload || [];
  const graph = workspace?.snapshot?.graphPayload || {
    nodes: [],
    edges: [],
    groups: [],
    views: {}
  };

  const selectedFilePath = useMemo(() => {
    return toProjectRelativePath(workspace?.project, selectedNode?.path);
  }, [selectedNode, workspace]);

  const selectedChains = useMemo(() => {
    if (!selectedNode) {
      return [];
    }

    return chains.filter((chain) => chainMatchesNode(chain, selectedNode));
  }, [chains, selectedNode]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <div className="brand">Code Atlas</div>
          <div className="subtitle">A local-first architecture workbench inspired by CodeFlow</div>
        </div>
        <div className="toolbar">
          <button className="primary" onClick={handleImport} disabled={loading}>Import Project</button>
          {workspace?.project && (
            <>
              <button onClick={() => handleAnalyze(workspace.project.id)} disabled={loading}>Run Analysis</button>
              <button onClick={() => saveReport(workspace.project, workspace.modules, workspace.snapshot, 'json')} disabled={!workspace.snapshot}>Export JSON</button>
              <button onClick={() => saveReport(workspace.project, workspace.modules, workspace.snapshot, 'md')} disabled={!workspace.snapshot}>Export Markdown</button>
              <button onClick={() => saveReport(workspace.project, workspace.modules, workspace.snapshot, 'txt')} disabled={!workspace.snapshot}>Export Text</button>
              <button onClick={() => {
                setWorkspace(null);
                resetWorkspaceState();
              }}
              >
                Back to Library
              </button>
            </>
          )}
        </div>
      </header>

      {error && <div className="banner error">{error}</div>}
      {progress && <div className="banner info">{progress.message}</div>}

      {!workspace && (
        <main className="library-page">
          <section className="library-sidebar">
            <h2>Project Library</h2>
            <p className="muted">Import one local root directory. Code Atlas detects SpringBoot and Vue modules, persists the latest snapshot, and reopens it instantly.</p>
          </section>
          <section className="project-grid">
            {projects.length === 0 && (
              <div className="empty-card">
                <h3>No projects yet</h3>
                <p>Use "Import Project" to add a local repository or monorepo root.</p>
              </div>
            )}
            {projects.map((project) => (
              <article key={project.id} className="project-card">
                <div className="project-card-header">
                  <div>
                    <h3>{project.name}</h3>
                    <p>{project.rootPath}</p>
                  </div>
                  <span className="pill">{project.detectedStacks.join(' + ') || 'unknown'}</span>
                </div>
                <div className="project-card-meta">
                  <span>Modules: {project.moduleCount}</span>
                  <span>Last Opened: {project.lastOpenedAt || 'never'}</span>
                  <span>Last Analyzed: {project.lastAnalyzedAt || 'never'}</span>
                </div>
                <div className="project-card-actions">
                  <button className="primary" onClick={() => handleOpen(project.id)}>Open</button>
                  <button onClick={() => handleAnalyze(project.id)}>Analyze</button>
                  <button className="danger" onClick={() => handleDelete(project.id)}>Remove</button>
                </div>
              </article>
            ))}
          </section>
        </main>
      )}

      {workspace && (
        <main className="workspace">
          <aside className="workspace-sidebar">
            <h2>{workspace.project.name}</h2>
            <p className="muted">{workspace.project.rootPath}</p>
            <div className="stack-list">
              {workspace.modules.map((module) => (
                <div key={`${module.framework}-${module.rootPath}`} className="module-chip">
                  <strong>{module.displayName}</strong>
                  <span>{module.framework}</span>
                </div>
              ))}
            </div>
            <div className="stats-grid">
              {Object.entries(summary).map(([key, value]) => (
                <div key={key} className="stat-card">
                  <div className="stat-value">{value}</div>
                  <div className="stat-label">{key}</div>
                </div>
              ))}
            </div>
          </aside>

          <section className="workspace-main">
            <div className="panel-header">
              <div>
                <h3>Analysis Workspace</h3>
                <p className="muted">Switch between semantic business graphs and source file relationship views.</p>
              </div>
              {selectedFilePath && (
                <button onClick={() => handleOpenFile(selectedFilePath)}>Open Selected File</button>
              )}
            </div>

            <GraphWorkspace
              graph={graph}
              activeDimension={activeDimension}
              activeView={activeView}
              onChangeDimension={setActiveDimension}
              onChangeView={setActiveView}
              selectedId={selectedNode?.id}
              onSelectNode={handleSelectNode}
            />
          </section>

          <aside className="workspace-right">
            <div className="tabs">
              {['chains', 'issues', 'security', 'patterns', 'suggestions', 'selection'].map((tab) => (
                <button
                  key={tab}
                  className={activeTab === tab ? 'active' : ''}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="tab-panel">
              {activeTab === 'chains' && (
                <div className="list-panel">
                  {chains.length === 0 && <div className="empty-card">No frontend to backend chains have been derived yet.</div>}
                  {chains.map((chain, index) => (
                    <button key={`${chain.routeOrView}-${index}`} className="detail-card" onClick={() => handleOpenFile(chain.componentPath)}>
                      <div className="detail-title">{chain.routeOrView}</div>
                      <div className="detail-subtitle">{chain.apiMethod} {chain.apiPath}</div>
                      <div className="detail-line">Controller: {chain.controller || 'unmatched'}</div>
                      <div className="detail-line">Services: {chain.servicePath.join(', ') || 'none'}</div>
                      <div className="detail-line">Repositories: {chain.repositoryOrMapper.join(', ') || 'none'}</div>
                      <div className={`status ${chain.status}`}>{chain.status}</div>
                    </button>
                  ))}
                  {unresolved.length > 0 && (
                    <div className="detail-card callout danger">
                      <div className="detail-title">Unresolved endpoints</div>
                      <div className="detail-line">{unresolved.length} chain(s) could not be matched to a Spring controller.</div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'issues' && (
                <div className="list-panel">
                  {issues.length === 0 && <div className="empty-card">No architecture issues were emitted for this snapshot.</div>}
                  {issues.map((issue, index) => (
                    <div key={`${issue.title}-${index}`} className="detail-card">
                      <div className="detail-title">{issue.title}</div>
                      <div className="detail-subtitle">{issue.description}</div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'security' && (
                <div className="list-panel">
                  {security.length === 0 && <div className="empty-card">No security findings were emitted for this snapshot.</div>}
                  {security.map((issue, index) => (
                    <button key={`${issue.title}-${index}`} className="detail-card" onClick={() => handleOpenFile(issue.path)}>
                      <div className="detail-title">{issue.title}</div>
                      <div className="detail-subtitle">{issue.path}</div>
                      <div className={`status ${issue.severity}`}>{issue.severity}</div>
                    </button>
                  ))}
                </div>
              )}

              {activeTab === 'patterns' && (
                <div className="list-panel">
                  {patterns.length === 0 && <div className="empty-card">No code patterns were derived for this snapshot.</div>}
                  {patterns.map((pattern, index) => (
                    <div key={`${pattern.name}-${index}`} className="detail-card">
                      <div className="detail-title">{pattern.icon} {pattern.name}</div>
                      <div className="detail-subtitle">{pattern.description}</div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'suggestions' && (
                <div className="list-panel">
                  {suggestions.length === 0 && <div className="empty-card">No action suggestions were emitted for this snapshot.</div>}
                  {suggestions.map((item, index) => (
                    <div key={`${item.title}-${index}`} className="detail-card">
                      <div className="detail-title">{item.title}</div>
                      <div className="detail-subtitle">{item.action}</div>
                      <div className="detail-line">{item.impact}</div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'selection' && (
                <SelectionDetails
                  selectedNode={selectedNode}
                  graph={graph}
                  chains={selectedChains}
                  onOpenFile={() => handleOpenFile(selectedNode?.path)}
                />
              )}
            </div>
          </aside>
        </main>
      )}

      {filePreview && (
        <div className="modal-backdrop" onClick={() => setFilePreview(null)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{filePreview.path}</h3>
                <p className="muted">Local source preview</p>
              </div>
              <button onClick={() => setFilePreview(null)}>Close</button>
            </div>
            <pre className="file-preview">{filePreview.content}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
