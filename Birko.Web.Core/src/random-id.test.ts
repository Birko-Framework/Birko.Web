// Birko TASK-1120: randomId() works where crypto.randomUUID does not exist (a page over plain HTTP).
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomId } from './random-id.js';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const real = crypto.randomUUID;
const withoutRandomUUID = () =>
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, writable: true, value: undefined });
afterEach(() => Object.defineProperty(crypto, 'randomUUID', { configurable: true, writable: true, value: real }));

test('TASK-1120 uses crypto.randomUUID where it exists', () => {
  let called = 0;
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, writable: true, value: () => { called += 1; return real.call(crypto); } });
  assert.match(randomId(), V4);
  assert.equal(called, 1);
});

test('TASK-1120 without crypto.randomUUID (an insecure context) it still returns a version-4 UUID', () => {
  withoutRandomUUID();
  assert.equal(typeof crypto.randomUUID, 'undefined', 'precondition: the secure-context API is gone');
  for (let i = 0; i < 200; i += 1) assert.match(randomId(), V4);
});

test('TASK-1120 the fallback ids are distinct', () => {
  withoutRandomUUID();
  const ids = new Set(Array.from({ length: 1000 }, randomId));
  assert.equal(ids.size, 1000);
});
