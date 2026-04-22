import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeHttpPath,
  pathsMatch,
  resolveEndpointMatch,
} from '../src/shared/analysis/url-matcher.mjs';

test('normalizeHttpPath standardizes slashes and dynamic parameters', () => {
  assert.equal(normalizeHttpPath('users/{id}'), '/users/:id');
  assert.equal(normalizeHttpPath('/api//users/:id/'), '/api/users/:id');
  assert.equal(normalizeHttpPath('http://localhost:8080/api/orders/{orderId}'), '/api/orders/:orderId');
});

test('pathsMatch supports Spring and Vue parameter templates', () => {
  assert.equal(pathsMatch('/users/:id', '/users/{id}'), true);
  assert.equal(pathsMatch('/users/:id/orders/:orderId', '/users/{userId}/orders/{id}'), true);
  assert.equal(pathsMatch('/users/:id', '/orders/:id'), false);
});

test('resolveEndpointMatch requires method match and returns normalized path', () => {
  const match = resolveEndpointMatch(
    { method: 'GET', path: '/api/users/:id' },
    [
      { method: 'POST', path: '/api/users/{id}', controller: 'UserController#getUser' },
      { method: 'GET', path: '/api/users/{id}', controller: 'UserController#getUser' }
    ]
  );

  assert.deepEqual(match, {
    method: 'GET',
    normalizedPath: '/api/users/:id',
    controller: 'UserController#getUser',
    sourcePath: '/api/users/{id}'
  });
});
