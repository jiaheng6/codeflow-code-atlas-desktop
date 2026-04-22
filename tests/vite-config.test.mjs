import test from 'node:test';
import assert from 'node:assert/strict';

import viteConfig from '../vite.config.js';

test('vite production build uses relative asset base for file protocol', () => {
  assert.equal(viteConfig.base, './');
});
