// Birko TASK-052: moved from the Playground's backport-smoke (CR-M263), unchanged in meaning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unwrapList, apiErrorMessage } from './http-utils.js';

const resp = <D>(data: D) => ({ ok: true, status: 200, data }) as Parameters<typeof unwrapList>[0];

test('CR-M263 unwrapList: a raw array', () => assert.equal(unwrapList(resp([1, 2, 3])).length, 3));
test('CR-M263 unwrapList: a paged envelope', () =>
  assert.equal(unwrapList(resp({ items: [1, 2], totalCount: 2, page: 1, pageSize: 10 })).length, 2));
test('CR-M263 unwrapList: a keyed override', () => assert.equal(unwrapList(resp({ results: [1] }), 'results').length, 1));
test('CR-M263 unwrapList: null is []', () => assert.equal(unwrapList(resp(null)).length, 0));

test('CR-M263 apiErrorMessage: ProblemDetails detail wins over title', () =>
  assert.equal(apiErrorMessage({ title: 'T', detail: 'D' }), 'D'));
test('CR-M263 apiErrorMessage: error.message', () => assert.equal(apiErrorMessage({ error: { message: 'boom' } }), 'boom'));
test('CR-M263 apiErrorMessage: a plain string', () => assert.equal(apiErrorMessage('oops'), 'oops'));
test('CR-M263 apiErrorMessage: the fallback', () => assert.equal(apiErrorMessage(null, 'fb'), 'fb'));
