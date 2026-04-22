import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';

function serialize(value) {
  return JSON.stringify(value ?? null);
}

function deserialize(value, fallback) {
  if (!value) {
    return fallback;
  }
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function loadSqlEngine() {
  const wasmPath = new URL('../../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url);
  return initSqlJs({
    locateFile: () => fileURLToPath(wasmPath)
  });
}

async function loadDatabase(dbPath) {
  const SQL = await loadSqlEngine();
  try {
    const bytes = await fs.readFile(dbPath);
    return new SQL.Database(bytes);
  } catch {
    return new SQL.Database();
  }
}

function mapProjectRow(row) {
  return {
    id: row.id,
    name: row.name,
    rootPath: row.root_path,
    detectedStacks: deserialize(row.detected_stacks, []),
    moduleCount: row.module_count,
    lastOpenedAt: row.last_opened_at,
    lastAnalyzedAt: row.last_analyzed_at,
    status: row.status,
    latestSnapshotId: row.latest_snapshot_id
  };
}

function firstRow(result) {
  if (!result.length || !result[0].values.length) {
    return null;
  }

  const [statement] = result;
  const values = statement.values[0];
  return statement.columns.reduce((accumulator, column, index) => {
    accumulator[column] = values[index];
    return accumulator;
  }, {});
}

function mapRows(result) {
  if (!result.length) {
    return [];
  }

  const [statement] = result;
  return statement.values.map((row) => {
    return statement.columns.reduce((accumulator, column, index) => {
      accumulator[column] = row[index];
      return accumulator;
    }, {});
  });
}

export async function createProjectStore({ dbPath }) {
  const database = await loadDatabase(dbPath);
  await fs.mkdir(path.dirname(dbPath), { recursive: true });

  database.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      root_path TEXT NOT NULL UNIQUE,
      detected_stacks TEXT NOT NULL,
      module_count INTEGER NOT NULL DEFAULT 0,
      last_opened_at TEXT,
      last_analyzed_at TEXT,
      status TEXT NOT NULL DEFAULT 'ready',
      latest_snapshot_id INTEGER
    );

    CREATE TABLE IF NOT EXISTS project_modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      framework TEXT NOT NULL,
      kind TEXT NOT NULL,
      root_path TEXT NOT NULL,
      display_name TEXT NOT NULL,
      entry_hints TEXT NOT NULL,
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS analysis_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      analyzer_version TEXT NOT NULL,
      created_at TEXT NOT NULL,
      summary_stats TEXT NOT NULL,
      graph_payload TEXT NOT NULL,
      issues_payload TEXT NOT NULL,
      chain_payload TEXT NOT NULL,
      unresolved_payload TEXT NOT NULL,
      security_payload TEXT NOT NULL DEFAULT '[]',
      patterns_payload TEXT NOT NULL DEFAULT '[]',
      suggestions_payload TEXT NOT NULL DEFAULT '[]',
      FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
    );
  `);

  async function persist() {
    const bytes = database.export();
    await fs.writeFile(dbPath, Buffer.from(bytes));
  }

  return {
    async upsertProject(projectInput) {
      const existing = firstRow(database.exec(
        'SELECT * FROM projects WHERE root_path = ?;',
        [projectInput.rootPath]
      ));
      const timestamp = new Date().toISOString();

      if (existing) {
        database.run(`
          UPDATE projects
          SET name = ?, detected_stacks = ?, module_count = ?, status = ?, last_opened_at = ?
          WHERE id = ?;
        `, [
          projectInput.name,
          serialize(projectInput.detectedStacks),
          projectInput.moduleCount,
          projectInput.status || 'ready',
          timestamp,
          existing.id
        ]);
        await persist();
        return mapProjectRow({ ...existing, ...{
          name: projectInput.name,
          root_path: projectInput.rootPath,
          detected_stacks: serialize(projectInput.detectedStacks),
          module_count: projectInput.moduleCount,
          status: projectInput.status || 'ready',
          last_opened_at: timestamp
        } });
      }

      database.run(`
        INSERT INTO projects (name, root_path, detected_stacks, module_count, last_opened_at, status)
        VALUES (?, ?, ?, ?, ?, ?);
      `, [
        projectInput.name,
        projectInput.rootPath,
        serialize(projectInput.detectedStacks),
        projectInput.moduleCount,
        timestamp,
        projectInput.status || 'ready'
      ]);

      const created = firstRow(database.exec(
        'SELECT * FROM projects WHERE root_path = ?;',
        [projectInput.rootPath]
      ));
      await persist();
      return mapProjectRow(created);
    },

    async replaceModules(projectId, modules) {
      database.run('DELETE FROM project_modules WHERE project_id = ?;', [projectId]);
      for (const module of modules) {
        database.run(`
          INSERT INTO project_modules (project_id, framework, kind, root_path, display_name, entry_hints)
          VALUES (?, ?, ?, ?, ?, ?);
        `, [
          projectId,
          module.framework,
          module.kind,
          module.rootPath,
          module.displayName,
          serialize(module.entryHints)
        ]);
      }

      database.run('UPDATE projects SET module_count = ? WHERE id = ?;', [modules.length, projectId]);
      await persist();
    },

    async saveSnapshot(snapshot) {
      database.run('DELETE FROM analysis_snapshots WHERE project_id = ?;', [snapshot.projectId]);
      const createdAt = new Date().toISOString();
      database.run(`
        INSERT INTO analysis_snapshots (
          project_id,
          analyzer_version,
          created_at,
          summary_stats,
          graph_payload,
          issues_payload,
          chain_payload,
          unresolved_payload,
          security_payload,
          patterns_payload,
          suggestions_payload
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `, [
        snapshot.projectId,
        snapshot.analyzerVersion,
        createdAt,
        serialize(snapshot.summaryStats),
        serialize(snapshot.graphPayload),
        serialize(snapshot.issuesPayload),
        serialize(snapshot.chainPayload),
        serialize(snapshot.unresolvedPayload),
        serialize(snapshot.securityPayload),
        serialize(snapshot.patternsPayload),
        serialize(snapshot.suggestionsPayload)
      ]);

      const row = firstRow(database.exec(
        'SELECT id FROM analysis_snapshots WHERE project_id = ? ORDER BY id DESC LIMIT 1;',
        [snapshot.projectId]
      ));
      database.run(`
        UPDATE projects
        SET latest_snapshot_id = ?, last_analyzed_at = ?, status = 'ready'
        WHERE id = ?;
      `, [row.id, createdAt, snapshot.projectId]);

      await persist();
      return row.id;
    },

    async listProjects() {
      const rows = mapRows(database.exec(`
        SELECT *
        FROM projects
        ORDER BY COALESCE(last_opened_at, last_analyzed_at, '') DESC, name ASC;
      `));
      return rows.map(mapProjectRow);
    },

    async openProject(projectId) {
      const projectRow = firstRow(database.exec('SELECT * FROM projects WHERE id = ?;', [projectId]));
      if (!projectRow) {
        return null;
      }

      const openedAt = new Date().toISOString();
      database.run('UPDATE projects SET last_opened_at = ? WHERE id = ?;', [openedAt, projectId]);

      const modules = mapRows(database.exec(
        'SELECT * FROM project_modules WHERE project_id = ? ORDER BY framework, display_name;',
        [projectId]
      )).map((row) => ({
        id: row.id,
        projectId: row.project_id,
        framework: row.framework,
        kind: row.kind,
        rootPath: row.root_path,
        displayName: row.display_name,
        entryHints: deserialize(row.entry_hints, [])
      }));

      const snapshotRow = firstRow(database.exec(
        'SELECT * FROM analysis_snapshots WHERE project_id = ? ORDER BY id DESC LIMIT 1;',
        [projectId]
      ));

      await persist();

      return {
        project: mapProjectRow({ ...projectRow, last_opened_at: openedAt }),
        modules,
        snapshot: snapshotRow ? {
          id: snapshotRow.id,
          analyzerVersion: snapshotRow.analyzer_version,
          createdAt: snapshotRow.created_at,
          summaryStats: deserialize(snapshotRow.summary_stats, {}),
          graphPayload: deserialize(snapshotRow.graph_payload, { nodes: [], edges: [], groups: [], views: {} }),
          issuesPayload: deserialize(snapshotRow.issues_payload, []),
          chainPayload: deserialize(snapshotRow.chain_payload, []),
          unresolvedPayload: deserialize(snapshotRow.unresolved_payload, []),
          securityPayload: deserialize(snapshotRow.security_payload, []),
          patternsPayload: deserialize(snapshotRow.patterns_payload, []),
          suggestionsPayload: deserialize(snapshotRow.suggestions_payload, [])
        } : null
      };
    },

    async getLatestSnapshot(projectId) {
      const snapshotRow = firstRow(database.exec(
        'SELECT * FROM analysis_snapshots WHERE project_id = ? ORDER BY id DESC LIMIT 1;',
        [projectId]
      ));
      if (!snapshotRow) {
        return null;
      }

      return {
        id: snapshotRow.id,
        analyzerVersion: snapshotRow.analyzer_version,
        createdAt: snapshotRow.created_at,
        summaryStats: deserialize(snapshotRow.summary_stats, {}),
        graphPayload: deserialize(snapshotRow.graph_payload, { nodes: [], edges: [], groups: [], views: {} }),
        issuesPayload: deserialize(snapshotRow.issues_payload, []),
        chainPayload: deserialize(snapshotRow.chain_payload, []),
        unresolvedPayload: deserialize(snapshotRow.unresolved_payload, []),
        securityPayload: deserialize(snapshotRow.security_payload, []),
        patternsPayload: deserialize(snapshotRow.patterns_payload, []),
        suggestionsPayload: deserialize(snapshotRow.suggestions_payload, [])
      };
    },

    async removeProject(projectId) {
      database.run('DELETE FROM project_modules WHERE project_id = ?;', [projectId]);
      database.run('DELETE FROM analysis_snapshots WHERE project_id = ?;', [projectId]);
      database.run('DELETE FROM projects WHERE id = ?;', [projectId]);
      await persist();
    }
  };
}
