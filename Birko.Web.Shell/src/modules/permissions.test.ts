// Birko TASK-052: moved from the Playground's backport-smoke (CR-M266), unchanged in meaning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../../../Birko.Web.Core/src/state/index.js';
import { getVisibleOptions, hasPermission } from './permissions.js';

const modWild = { id: 'a', label: 'A', icon: '', order: 0, permissions: ['*'],
  options: [{ id: 'o1', label: 'O1', route: '/a/o1' }, { id: 'o2', label: 'O2', route: '/a/o2', permission: 'a.secret' }] };

test('CR-M266 getVisibleOptions: a wildcard module shows every option', () => assert.equal(getVisibleOptions(modWild).length, 2));
test('CR-M266 getVisibleOptions: an option the module may not use is filtered out', () =>
  assert.equal(getVisibleOptions({ ...modWild, permissions: ['a.read'] }).length, 1));
test('CR-M266 hasPermission: a wildcard grants anything', () =>
  assert.equal(hasPermission(new Store({ modules: [modWild], activeModuleId: 'a', activeOptionId: null }), 'anything'), true));
