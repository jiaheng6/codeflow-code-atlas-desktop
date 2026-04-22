# CodeFlow Desktop Graph Redesign Design

## Summary

This redesign replaces the current desktop app's single force graph of loosely related file nodes with a unified, typed graph model that supports two analysis dimensions:

- `Business`: semantic full-stack chains such as `route/page -> API -> Controller -> Service -> Repository/Entity`
- `Files`: structural dependency analysis such as `module -> directory -> file` plus `import/call/reference` edges

The desktop workbench will default to `Business > Graph`, while exposing `Files` as a first-class secondary dimension with multiple visual projections. Module boundaries are promoted to explicit graph groups produced by the analyzer, not guessed by the renderer.

## Problem Statement

The current Electron desktop app is functionally below the original browser version in two ways:

1. The graph renderer only exposes a single force-layout visualization.
2. The underlying analysis payload often degrades into disconnected file nodes with little or no semantic meaning.

That creates the exact failure mode the user reported:

- modules are not visibly grouped
- files are not visibly connected
- the graph does not explain how the application works

Recreating the browser version's chart buttons on top of the current payload would not solve the problem. It would only render the same weak data in more shapes. The redesign therefore starts with the graph model, then adds view-specific projections.

## Goals

- Make the default desktop graph immediately useful for imported SpringBoot + Vue projects.
- Show explicit module boundaries in both semantic and file views.
- Render real edges in the default graph instead of isolated file dots.
- Support both business-chain analysis and file-dependency analysis from one project snapshot.
- Restore the most valuable multi-visualization capability from the original CodeFlow UI without blindly cloning every legacy chart.
- Preserve the desktop product direction: local analysis, SQLite persistence, manual refresh, no GitHub/PR workflows.

## Non-Goals

- Reintroducing GitHub URLs, PAT flows, GitHub App auth, PR analysis, or any remote-source workflow.
- Reproducing every legacy browser chart regardless of usefulness.
- Solving runtime analysis or build execution; v1 remains static source analysis only.
- Adding automatic file watching, diff history, multi-snapshot comparison, or collaboration workflows.

## Product Decisions

### 1. Primary Navigation

The project workbench gets a two-level graph navigation model:

- Level 1: analysis dimension
  - `Business`
  - `Files`
- Level 2: visualization mode within the selected dimension

Default entry after opening a project:

- `Business > Graph`

Reasoning:

- the desktop product is specifically for local SpringBoot + Vue understanding
- the first question should be "how does the app flow end-to-end?", not "what files exist?"
- file structure remains important, but is secondary to chain readability

### 2. View Matrix

The graph modes are split by meaning, not by legacy parity:

#### Business views

- `Graph`
- `Flow`
- `Tree`
- `Cluster`

#### File views

- `Graph`
- `Treemap`
- `Matrix`
- `Cluster`
- `Bundle`

This avoids nonsensical pairings such as using treemaps for business chains or Sankey-style views for raw file import density when a matrix is more useful.

## Unified Graph Model

The analyzer must emit a single graph snapshot with stable typed nodes, typed edges, explicit groups, and per-view projections.

### Node model

Each node must have a stable identifier and a declared type. The minimum shape is:

```ts
type GraphNode = {
  id: string;
  kind:
    | 'module'
    | 'directory'
    | 'file'
    | 'route'
    | 'page'
    | 'component'
    | 'store'
    | 'composable'
    | 'api'
    | 'endpoint'
    | 'controller'
    | 'service'
    | 'repository'
    | 'mapper'
    | 'entity'
    | 'unresolved';
  label: string;
  moduleId: string | null;
  path?: string;
  framework?: 'springboot' | 'vue';
  metrics?: Record<string, number>;
  metadata?: Record<string, unknown>;
};
```

Rules:

- node ids must be stable across repeated analysis runs for unchanged sources
- nodes must not use display labels as identity
- all nodes shown in graph views must carry `moduleId`, except synthetic project-level helpers such as root-only fallback nodes

### Edge model

Edges must be typed and directional:

```ts
type GraphEdge = {
  id: string;
  source: string;
  target: string;
  kind:
    | 'contains'
    | 'imports'
    | 'calls'
    | 'declares-route'
    | 'renders'
    | 'uses-store'
    | 'uses-composable'
    | 'requests-api'
    | 'matches-endpoint'
    | 'handles'
    | 'invokes-service'
    | 'queries-repository'
    | 'maps-entity'
    | 'unresolved-call';
  label?: string;
  weight?: number;
  moduleCrossing?: boolean;
};
```

Rules:

- business edges must only connect semantic nodes
- file edges must only connect directory/file containment and file dependency nodes
- unresolved frontend calls must not disappear; they become explicit `unresolved-call` edges to an `unresolved` node

### Group model

Module hulls are first-class data:

```ts
type GraphGroup = {
  id: string;
  kind: 'module' | 'directory-cluster';
  label: string;
  memberNodeIds: string[];
  colorToken: string;
  parentGroupId?: string;
};
```

Rules:

- groups are emitted by analysis, not inferred in the renderer
- every imported module becomes a `module` group
- file views may emit nested `directory-cluster` groups for drill-down or cluster modes

### View projection model

Each snapshot exposes named projections:

```ts
type GraphProjection = {
  nodeIds: string[];
  edgeIds: string[];
  groupIds: string[];
  layoutHint:
    | 'force'
    | 'flow'
    | 'tree'
    | 'cluster'
    | 'treemap'
    | 'matrix'
    | 'bundle';
};
```

Stored under:

```ts
type SnapshotViews = {
  businessGraph: GraphProjection;
  businessFlow: GraphProjection;
  businessTree: GraphProjection;
  businessCluster: GraphProjection;
  fileGraph: GraphProjection;
  fileTreemap: GraphProjection;
  fileMatrix: GraphProjection;
  fileCluster: GraphProjection;
  fileBundle: GraphProjection;
};
```

## Business Graph Semantics

The default graph must be semantic, not file-based.

### Included node types

- `module`
- `route`
- `page`
- `component`
- `store`
- `composable`
- `api`
- `endpoint`
- `controller`
- `service`
- `repository`
- `mapper`
- `entity`
- `unresolved`

### Required business edges

Frontend:

- `route -> page` via `declares-route`
- `page -> component` via `renders`
- `page/component -> store` via `uses-store`
- `page/component -> composable` via `uses-composable`
- `page/component/store/composable -> api` via `requests-api`

Frontend/backend bridge:

- `api -> endpoint` via `matches-endpoint`
- or `api -> unresolved` via `unresolved-call`

Backend:

- `endpoint -> controller` via `handles`
- `controller -> service` via `invokes-service`
- `service -> repository|mapper` via `queries-repository`
- `repository|mapper -> entity` via `maps-entity`

### Required visual outcomes

- imported SpringBoot + Vue roots show at least a frontend module hull and backend module hull when both are detected
- chains are visible as connected paths, not isolated semantic points
- unmatched frontend API calls appear as visible breakpoints with distinct styling

## File Graph Semantics

The file dimension exists to restore structural analysis power from the original CodeFlow product.

### Included node types

- `module`
- `directory`
- `file`

### Required file edges

- `module -> directory` via `contains`
- `directory -> file` via `contains`
- `file -> file` via `imports`
- `file -> file` via `calls` where static call chains can be inferred

### Required visual outcomes

- module hulls remain visible in file graph mode
- users can see cross-directory and cross-module dependencies
- the graph supports secondary projections such as treemap and matrix without needing a second storage model

## Analyzer Pipeline Changes

The analysis engine is split into two coordinated builders that share file inventory and module detection.

### Stage 1: module detection

Existing detection stays, but its output becomes a hard dependency for graph grouping:

- detect SpringBoot modules
- detect Vue modules
- detect shared or ambiguous directories where needed

Output:

- `ProjectModule[]`
- top-level group descriptors

### Stage 2: semantic graph builder

Build semantic nodes and edges from framework-aware analyzers:

Vue side:

- routes
- pages/views
- child component usage where relevant to route-level tracing
- store usage
- composable usage
- API client calls

Spring side:

- endpoints
- controllers
- services
- repositories/mappers
- entities

Cross-stack:

- match API calls to Spring endpoints using normalized method + path matching
- emit unresolved breakpoint nodes when matching fails

### Stage 3: file dependency builder

Build structural file graphs:

Vue side:

- import/export relationships
- SFC script imports
- router references
- store/composable file usage

Spring side:

- Java imports
- inferred inter-class call edges
- repository/entity relation files

### Stage 4: projection assembly

Assemble named projections for:

- business graph
- business flow
- business tree
- business cluster
- file graph
- file treemap
- file matrix
- file cluster
- file bundle

### Stage 5: snapshot persistence

Persist the unified graph payload plus projections into the latest snapshot row in SQLite.

## SQLite Snapshot Changes

The `analysis_snapshots` payload remains JSON-first, but the JSON shape changes.

Current snapshot payloads are too narrow because they only assume a single graph.

The new snapshot must store:

- `graphPayload`
  - `nodes`
  - `edges`
  - `groups`
  - `views`
- `summaryStats`
- `issuesPayload`
- `chainPayload`
- `unresolvedPayload`
- `securityPayload`
- `patternsPayload`
- `suggestionsPayload`

The existing `projects` and `project_modules` tables remain valid and do not require redesign.

## Renderer Architecture

The renderer must stop treating all graph nodes as equivalent circles in one force layout.

### Graph workspace structure

The workbench graph area becomes:

- top-level dimension tabs: `Business`, `Files`
- mode tabs inside each dimension
- shared graph canvas shell
- right-side detail panel that changes by active dimension and selection

### Shared canvas responsibilities

The canvas shell owns:

- active projection selection
- zoom/pan/reset
- selection state
- hover/highlight state
- module hull rendering
- local label density rules

### Projection-specific renderers

The renderer layer should be broken into focused components:

- `BusinessGraphView`
- `BusinessFlowView`
- `BusinessTreeView`
- `BusinessClusterView`
- `FileGraphView`
- `FileTreemapView`
- `FileMatrixView`
- `FileClusterView`
- `FileBundleView`

These renderers all consume the same graph store and projection slices instead of receiving custom ad hoc data structures.

## Interaction Rules

### Selection

- single click selects a node or group
- selected node highlights directly connected edges and immediate neighbors
- right panel switches to node-specific details

### Drill-down

- double click on a business node narrows to its local chain neighborhood
- double click on a module or directory in file views drills into that subgraph

### Cross-view identity

Selections must survive dimension switches when identity exists:

- selecting `UserController` in business mode and switching to file mode should highlight the corresponding Java file
- selecting a file in file mode and switching to business mode should focus the semantic nodes derived from that file where possible

### Right panel behavior

Business mode prioritizes:

- end-to-end chain details
- unresolved endpoints
- module crossing edges
- controller/service/repository trace

File mode prioritizes:

- imports and callers
- blast radius
- directory ownership and density
- structural issues

## Empty, Partial, and Error States

The graph canvas must never degrade into a blank box without explanation.

### Empty/partial states

- no frontend module detected: show backend-only semantic graph plus a clear note
- no backend module detected: show frontend-only semantic graph plus a clear note
- no matched endpoints: show unresolved breakpoint graph rather than an empty bridge
- no file edges: show grouped file inventory with explanatory text instead of isolated unlabeled points

### Loading states

Progress should move through named phases:

- `Detecting modules`
- `Building semantic graph`
- `Building file graph`
- `Matching frontend and backend endpoints`
- `Assembling projections`
- `Saving snapshot`

### Large-graph rules

- disable global labels by default above a node count threshold
- render only higher-value edges first in dense file graphs
- keep module hulls stable even when internal node layout changes

## Testing Strategy

Three new test categories are required.

### 1. Semantic graph tests

File:

- `tests/semantic-graph.test.mjs`

Coverage:

- module groups are emitted
- route/page/API/controller/service/repository/entity chains are connected
- unmatched API calls emit unresolved nodes and edges
- business projections exclude irrelevant file-only nodes

### 2. File graph tests

File:

- `tests/file-graph.test.mjs`

Coverage:

- module and directory containment edges are emitted
- Vue import relationships create file edges
- Spring imports or call relations create file edges
- file projections preserve cross-module dependencies

### 3. Projection tests

File:

- `tests/view-projection.test.mjs`

Coverage:

- `businessGraph` includes semantic nodes and business edges only
- `fileGraph` includes file nodes and dependency edges only
- `fileMatrix`, `fileTreemap`, and `fileBundle` reuse the same underlying node/edge identity

### Renderer tests

The renderer should also receive focused tests around:

- module hull rendering with grouped nodes
- dimension switching
- projection switching
- selection persistence across views

## Acceptance Criteria

The redesign is complete when all of the following are true:

1. Importing a SpringBoot + Vue project root yields visible frontend and backend module boundaries in the default business graph.
2. The default graph contains at least one real semantic chain instead of isolated file points.
3. Switching to file mode shows real file relationships with visible connecting edges.
4. Unmatched API calls appear as explicit unresolved breakpoints, not silent omissions.
5. The desktop app supports multiple visualization modes under both `Business` and `Files` without duplicating the underlying graph storage model.

## Recommended Implementation Order

This is a design document, not the implementation plan, but the dependency order is fixed:

1. redefine unified graph snapshot shape
2. build semantic graph builder
3. build file graph builder
4. build projection assembler
5. update SQLite snapshot persistence
6. refactor renderer into dimension tabs plus projection renderers
7. restore advanced file visualizations
8. add renderer-side hulls, selection persistence, and empty-state handling

## Risks and Mitigations

### Risk: semantic coverage remains incomplete

Mitigation:

- keep unresolved nodes explicit
- make partial chains first-class instead of hiding them

### Risk: large projects become unreadable

Mitigation:

- use dimension-specific projections
- prune low-value labels and dense edges by default
- preserve drill-down behavior and group hulls

### Risk: two graph dimensions drift apart over time

Mitigation:

- one unified graph model
- one stable node identity model
- one shared snapshot structure

## Open Questions

No blocking design questions remain for the next step. The remaining work is implementation planning and execution.
