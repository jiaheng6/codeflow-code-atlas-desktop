import { parentPort } from 'node:worker_threads';

import { analyzeProjectRoot } from '../../src/shared/analysis/analyze-project-root.mjs';

if (!parentPort) {
  throw new Error('analyze-project worker must run inside a worker thread');
}

parentPort.on('message', async (message) => {
  if (message.type !== 'run-analysis') {
    return;
  }

  try {
    parentPort.postMessage({
      type: 'progress',
      payload: {
        stage: 'detect-modules',
        message: 'Detecting modules...'
      }
    });

    parentPort.postMessage({
      type: 'progress',
      payload: {
        stage: 'semantic-graph',
        message: 'Building semantic graph...'
      }
    });

    parentPort.postMessage({
      type: 'progress',
      payload: {
        stage: 'file-graph',
        message: 'Building file graph...'
      }
    });

    parentPort.postMessage({
      type: 'progress',
      payload: {
        stage: 'projection-assembly',
        message: 'Assembling graph views...'
      }
    });

    const analysis = await analyzeProjectRoot(message.payload.rootPath, {
      projectId: message.payload.projectId
    });

    parentPort.postMessage({
      type: 'result',
      payload: analysis
    });
  } catch (error) {
    parentPort.postMessage({
      type: 'error',
      payload: {
        message: error instanceof Error ? error.message : String(error)
      }
    });
  }
});
