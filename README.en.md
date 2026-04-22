# Code Atlas

[中文说明](./README.md)

<p align="center">
  <img src="docs/assets/code-atlas-icon.png" width="140" alt="Code Atlas Icon" />
</p>

Code Atlas is a local-first `Electron` desktop workbench inspired by [CodeFlow](https://github.com/braedonsaunders/codeflow), built for importing and analyzing local `SpringBoot + Vue` projects with semantic business-chain discovery, multi-view graph visualization, project management, and SQLite-backed local snapshots.

This repository is a desktop-focused product with a narrower and more practical boundary:

- local project import only
- local static analysis only
- no GitHub PAT, GitHub App, or PR-analysis workflow
- local SQLite persistence for project library, detected modules, and latest snapshots
- deeper `route/page -> API -> Controller -> Service -> Repository/Mapper -> Entity` tracing

| Item | Value |
| --- | --- |
| Product name | `Code Atlas` |
| Suggested repository id | `codeflow-code-atlas-desktop` |
| Upstream inspiration | [CodeFlow](https://github.com/braedonsaunders/codeflow) |
| Platform | Windows-first Electron desktop |
| Local storage | SQLite, default file `code-atlas.sqlite` |

## Relationship to CodeFlow

Code Atlas borrows product inspiration from CodeFlow's architecture-visualization direction, but it is intentionally redesigned for local desktop workflows and local source-code analysis:

- it keeps the core value of fast code understanding and visual exploration
- it adds framework-aware SpringBoot and Vue analyzers
- it adds project library management, recent-open behavior, local snapshots, and exports
- it explicitly targets `local import / local analysis / local persistence`

If you want to review the original web product and upstream repository, start here:

- Upstream repository: [https://github.com/braedonsaunders/codeflow](https://github.com/braedonsaunders/codeflow)

## Core Capabilities

### 1. Local Project Import

- import one local root directory
- detect frontend and backend modules from the same root
- removing a project deletes only local records and cache, never the user's source tree

### 2. Automatic SpringBoot + Vue Detection

- SpringBoot detection covers `pom.xml`, `build.gradle(.kts)`, `src/main/java`, `@SpringBootApplication`, and common Spring annotations
- Vue detection covers `package.json`, `vite.config.*`, `vue.config.js`, `src/router`, `.vue` SFCs, stores, and axios/fetch calls
- when frontend and backend coexist under one root, they are grouped as modules of one project instead of two separate projects

### 3. Deep Business-Chain Analysis

The analyzer is designed to build chains like:

`route/page -> component/store/composable -> api -> controller -> service -> repository/mapper -> entity`

This includes:

- Vue router to page/component mapping
- composable, store, and API-client detection
- Spring mapping normalization from `@RequestMapping`, `@GetMapping`, `@PostMapping`, and related annotations
- `controller -> service -> repository/mapper -> entity` tracing
- frontend/backend URL template matching such as `/users/:id` to `/users/{id}`
- explicit `unresolved endpoint` reporting when matching fails

### 4. Source File Dependency Analysis

Beyond semantic chains, the desktop app also provides structural dependency analysis:

- `module -> directory -> file` hierarchy
- Vue-side relative imports
- Spring-side static file dependencies
- module hulls, directory clustering, matrix views, and bundle views

### 5. Multiple Graph Views

The current desktop version supports two analysis domains and nine graph views:

- `Business`
  - `Graph`
  - `Flow`
  - `Tree`
  - `Cluster`
- `Source Files`
  - `Graph`
  - `Treemap`
  - `Matrix`
  - `Cluster`
  - `Bundle`

### 6. Shared Canvas Interaction

All graph views share the same interaction model:

- mouse-wheel zoom
- drag-to-pan
- `+ / - / Reset View` controls
- node selection and detail highlighting
- linked module hulls, edges, and side-panel inspection

### 7. Project Management and Export

- project library
- recent-open behavior
- last analysis timestamp
- manual re-analysis
- JSON / Markdown / Text export
- file preview

## Screenshots

### Project Library

![Code Atlas Project Library](docs/assets/code-atlas-desktop-library.png)

### Business Dependency Graph

![Code Atlas Business Graph](docs/assets/2026-04-22_183417.png)

### Business Flow View

![Code Atlas Business Flow](docs/assets/2026-04-22_183523.png)

### Source File Dependency Graph

![Code Atlas Source File Graph](docs/assets/2026-04-22_183626.png)

### Source File Cluster View

![Code Atlas Source File Cluster](docs/assets/2026-04-22_183722.png)

More graph screenshots are available in [`docs/assets`](./docs/assets).

## Technical Design and Implementation Principles

### Desktop Architecture

Code Atlas uses a three-layer desktop architecture:

- `electron/main.mjs`
  - creates windows
  - handles directory selection
  - manages SQLite
  - schedules analysis work
- `preload`
  - exposes controlled IPC methods
  - prevents renderer access to raw filesystem/database APIs
- `renderer`
  - uses React to render the library, workspace, charts, detail panels, and export UI

```mermaid
flowchart LR
  User["User"] --> Renderer["Renderer<br/>React + D3"]
  Renderer --> Preload["Preload IPC Bridge"]
  Preload --> Main["Electron Main"]
  Main --> DB["SQLite<br/>projects / modules / snapshots"]
  Main --> Worker["Analyzer Worker"]
  Worker --> Detect["Project Detection"]
  Worker --> Vue["Vue Analyzer"]
  Worker --> Spring["SpringBoot Analyzer"]
  Worker --> Match["Chain Matching / Issue Generation"]
  Match --> Snapshot["Graph + Issues + Chains Snapshot"]
  Snapshot --> DB
```

### Analysis Pipeline

One full analysis run follows these stages:

1. scan the local root and detect project/module boundaries
2. build SpringBoot indices for controllers, services, repositories, mappers, and entities
3. build Vue indices for routes, pages, components, stores, and API clients
4. normalize frontend/backend URLs and HTTP methods to create business chains
5. construct business graphs, source-file graphs, issue lists, and unresolved endpoint lists
6. persist the result as the latest snapshot in SQLite

### Graph Data Model

The desktop app does not just dump isolated files as nodes. It builds two primary graph families from the same snapshot:

- semantic business graphs
  - node kinds include route, component, api, controller, service, repository, entity, and module
  - edges capture render, call, maps-to, depends-on, and resolves-to relationships
- source file graphs
  - node kinds include module, directory, and file
  - edges capture contains, imports, and depends-on relationships

Because all layouts consume the same structured snapshot, `Graph / Flow / Tree / Cluster / Treemap / Matrix / Bundle` render different analytical perspectives instead of repeating the same picture.

### Local Persistence

SQLite lives in the Electron `userData` directory. On Windows it is typically:

- `%APPDATA%/Code Atlas/code-atlas.sqlite`

The current data model includes:

- `projects`
- `project_modules`
- `analysis_snapshots`

Version 1 keeps only the latest successful snapshot for each project to keep loading predictable and reopen times fast.

## Current Scope

- Windows-first, with structure prepared for cross-platform work later
- static analysis only, with no `mvn`, `gradle`, or `npm install` execution required
- manual refresh instead of automatic file watching
- latest-snapshot persistence only, without historical diffing

## Quick Start

### Run in Development

```bash
npm install
npm run dev:electron
```

### Build Renderer Assets

```bash
npm run build
```

### Package a Windows Installer

```bash
npm run pack
```

Example outputs:

- `dist/Code Atlas Setup 0.1.0.exe`
- `dist/win-unpacked/Code Atlas.exe`

## How to Use

1. open the desktop app
2. click `Import Project`
3. choose a local project root
4. let the app detect `SpringBoot` and `Vue` modules automatically
5. click `Run Analysis`
6. switch between `Business` and `Source Files` graph views in the workspace
7. inspect chains, issues, security items, and suggestions in the side panel
8. export JSON / Markdown / Text reports when needed

## Good Fit For

- onboarding into a new `SpringBoot + Vue` repository
- analyzing source code locally without uploading it to a remote service
- keeping a desktop project library with fast reopen behavior
- combining file-level dependency exploration with semantic business-chain tracing

## Acknowledgements

- Product inspiration and upstream reference: [CodeFlow](https://github.com/braedonsaunders/codeflow)
- This repository is a local-first desktop implementation, not an official upstream desktop release
