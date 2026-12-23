// Birko TASK-052: moved from the Playground's backport-smoke (CR-M266, TASK-140), unchanged in meaning.
// TASK-140: resolveModuleFromHash reads the DECLARED option routes in store.modules. It used to split the hash by
// position and write parts[0] unconditionally, so /settings set activeModuleId='settings' (no such module). The first
// two tests are back-compat (pass either way); the rest fail on the positional resolver.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../../../Birko.Web.Core/src/state/index.js';
import { resolveModuleFromHash } from './route-builder.js';

const opt = (id: string, route: string) => ({ id, label: id, route });
const routes = () => new Store({
  modules: [
    { id: 'inventory', label: 'Inventory', icon: '', order: 0, permissions: ['*'],
      options: [opt('stock', '/inventory/stock'), opt('archive', '/inventory/stock/archive')] },
    { id: 'crm', label: 'CRM', icon: '', order: 1, permissions: ['*'], options: [opt('leads', '/sales/leads')] },
  ],
  activeModuleId: null as string | null, activeOptionId: null as string | null,
});

test('CR-M266 module/option/entity are parsed and written to the store (back-compat)', () => {
  const store = routes();
  const r = resolveModuleFromHash(store, '/inventory/stock/42');
  assert.deepEqual([r.moduleId, r.optionId, r.entityId], ['inventory', 'stock', '42']);
  assert.equal(store.get('activeModuleId'), 'inventory');
  assert.equal(store.get('activeOptionId'), 'stock');
});

test('TASK-140 an unmatched /settings is unresolved and clears the store', () => {
  const store = routes();
  resolveModuleFromHash(store, '/inventory/stock');
  const r = resolveModuleFromHash(store, '/settings');
  assert.equal(r.resolved, false);
  assert.equal(r.moduleId, '');
  assert.equal(store.get('activeModuleId'), null);
  assert.equal(store.get('activeOptionId'), null);
});

test('TASK-140 a non-conventional declared route resolves to its module', () => {
  const store = routes();
  const r = resolveModuleFromHash(store, '/sales/leads/7');
  assert.deepEqual([r.moduleId, r.optionId, r.entityId], ['crm', 'leads', '7']);
  assert.equal(store.get('activeModuleId'), 'crm');
});

test('TASK-140 the longest declared route wins', () => {
  const r = resolveModuleFromHash(routes(), '/inventory/stock/archive');
  assert.equal(r.optionId, 'archive');
  assert.equal(r.entityId, undefined);
});

test('TASK-140 the query string is not part of the option', () =>
  assert.equal(resolveModuleFromHash(routes(), '/inventory/stock?tab=2').optionId, 'stock'));

test('TASK-140 a bare module id resolves the module with no option (back-compat)', () => {
  const store = routes();
  const r = resolveModuleFromHash(store, '/inventory');
  assert.equal(r.moduleId, 'inventory');
  assert.equal(store.get('activeOptionId'), null);
});

test('TASK-140 with nothing loaded yet nothing resolves and the stale id is cleared', () => {
  const store = new Store({ modules: [], activeModuleId: 'stale' as string | null, activeOptionId: null as string | null });
  assert.equal(resolveModuleFromHash(store, '/inventory/stock').resolved, false);
  assert.equal(store.get('activeModuleId'), null);
});
