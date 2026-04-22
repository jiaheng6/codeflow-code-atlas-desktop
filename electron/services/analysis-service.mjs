import fs from 'node:fs/promises';
import path from 'node:path';
import { Worker } from 'node:worker_threads';

import { detectProjectStructure } from '../../src/shared/analysis/project-detection.mjs';
import { relativeTo } from '../../src/shared/analysis/path-helpers.mjs';

export function createAnalysisService({ store, sendProgress }) {
  async function runWorker(projectId, rootPath) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('../worker/analyze-project.mjs', import.meta.url), {
        type: 'module'
      });

      worker.on('message', (message) => {
        if (message.type === 'progress') {
          sendProgress?.({
            projectId,
            ...message.payload
          });
          return;
        }

        if (message.type === 'result') {
          worker.terminate();
          resolve(message.payload);
          return;
        }

        if (message.type === 'error') {
          worker.terminate();
          reject(new Error(message.payload.message));
        }
      });

      worker.on('error', reject);
      worker.postMessage({
        type: 'run-analysis',
        payload: {
          projectId,
          rootPath
        }
      });
    });
  }

  return {
    async importProject(rootPath) {
      const detected = await detectProjectStructure(rootPath);
      const project = await store.upsertProject({
        name: detected.name,
        rootPath,
        detectedStacks: detected.detectedStacks,
        moduleCount: detected.modules.length,
        status: 'ready'
      });

      await store.replaceModules(project.id, detected.modules.map((module) => ({
        ...module,
        projectId: project.id
      })));

      return {
        project,
        modules: detected.modules
      };
    },

    async runAnalysis(projectId) {
      const opened = await store.openProject(projectId);
      if (!opened) {
        throw new Error('Project not found');
      }

      sendProgress?.({
        projectId,
        stage: 'analysis',
        message: 'Analyzing project...'
      });

      const analysis = await runWorker(projectId, opened.project.rootPath);
      const snapshotId = await store.saveSnapshot({
        projectId,
        analyzerVersion: '0.1.0',
        summaryStats: analysis.summary,
        graphPayload: analysis.graph,
        issuesPayload: analysis.issues,
        chainPayload: analysis.chains,
        unresolvedPayload: analysis.unresolved,
        securityPayload: analysis.securityIssues,
        patternsPayload: analysis.patterns,
        suggestionsPayload: analysis.suggestions
      });

      const latest = await store.getLatestSnapshot(projectId);
      return {
        project: opened.project,
        modules: opened.modules,
        snapshotId,
        analysis,
        latestSnapshot: latest
      };
    },

    async getLatest(projectId) {
      return store.getLatestSnapshot(projectId);
    },

    async readProjectFile(projectId, relativePath) {
      const opened = await store.openProject(projectId);
      if (!opened) {
        throw new Error('Project not found');
      }

      const absolutePath = path.resolve(opened.project.rootPath, relativePath);
      const root = path.resolve(opened.project.rootPath);
      if (!absolutePath.startsWith(root)) {
        throw new Error('Refusing to read outside project root');
      }

      const content = await fs.readFile(absolutePath, 'utf8');
      return {
        path: relativeTo(root, absolutePath),
        content
      };
    }
  };
}
