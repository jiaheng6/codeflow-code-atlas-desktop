import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { detectProjectStructure } from '../src/shared/analysis/project-detection.mjs';

const fixtureRoot = path.resolve('tests/fixtures/fullstack-project');

test('detectProjectStructure finds SpringBoot and Vue modules from one root', async () => {
  const detected = await detectProjectStructure(fixtureRoot);

  assert.equal(detected.detectedStacks.includes('springboot'), true);
  assert.equal(detected.detectedStacks.includes('vue'), true);
  assert.equal(detected.modules.length, 2);

  const backend = detected.modules.find((module) => module.framework === 'springboot');
  const frontend = detected.modules.find((module) => module.framework === 'vue');

  assert.ok(backend);
  assert.ok(frontend);
  assert.equal(backend.kind, 'backend');
  assert.equal(frontend.kind, 'frontend');
});
