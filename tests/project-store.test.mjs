import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createProjectStore } from '../electron/services/project-store.mjs';

const fixtureRoot = path.resolve('tests/fixtures/fullstack-project');

test('project store persists project metadata and latest snapshot without touching source files', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'code-atlas-store-'));
  const dbPath = path.join(tempDir, 'code-atlas.sqlite');
  const store = await createProjectStore({ dbPath });

  const project = await store.upsertProject({
    name: 'Fixture Project',
    rootPath: fixtureRoot,
    detectedStacks: ['springboot', 'vue'],
    moduleCount: 2,
    status: 'ready'
  });

  await store.replaceModules(project.id, [
    {
      projectId: project.id,
      framework: 'springboot',
      kind: 'backend',
      rootPath: path.join(fixtureRoot, 'backend'),
      displayName: 'backend',
      entryHints: ['src/main/java']
    }
  ]);

  await store.saveSnapshot({
    projectId: project.id,
    analyzerVersion: 'test',
    summaryStats: { totalFiles: 3 },
    graphPayload: {
      nodes: [],
      edges: [],
      groups: [
        {
          id: 'group:module:backend',
          kind: 'module',
          label: 'backend',
          memberNodeIds: [],
          colorToken: 'springboot'
        }
      ],
      views: {
        businessGraph: {
          nodeIds: [],
          edgeIds: [],
          groupIds: ['group:module:backend'],
          layoutHint: 'force'
        }
      }
    },
    issuesPayload: [],
    chainPayload: [],
    unresolvedPayload: []
  });

  const listed = await store.listProjects();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].name, 'Fixture Project');
  assert.ok(listed[0].latestSnapshotId);

  const reopened = await store.openProject(project.id);
  assert.equal(reopened.project.rootPath, fixtureRoot);
  assert.equal(reopened.modules.length, 1);
  assert.deepEqual(reopened.snapshot.summaryStats, { totalFiles: 3 });
  assert.equal(reopened.snapshot.graphPayload.groups.length, 1);
  assert.ok(reopened.snapshot.graphPayload.views.businessGraph);

  await store.removeProject(project.id);
  const afterDelete = await store.listProjects();
  assert.equal(afterDelete.length, 0);

  const backendPom = await fs.readFile(path.join(fixtureRoot, 'backend', 'pom.xml'), 'utf8');
  assert.match(backendPom, /spring-boot-starter-web/);
});
