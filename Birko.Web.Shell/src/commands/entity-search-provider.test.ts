// Birko TASK-052: moved from the Playground's backport-smoke (CR-L398), unchanged in meaning.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient } from '../../../Birko.Web.Core/src/http/api-client.js';
import { createEntitySearchProvider } from './entity-search-provider.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

test('CR-L398 an ok response with a null body returns [] instead of throwing', async () => {
  globalThis.fetch = (async () => new Response('null', { status: 200, headers: { 'Content-Type': 'application/json' } })) as typeof fetch;
  const provider = createEntitySearchProvider({
    moduleId: 'widgets', moduleLabel: 'Widgets', icon: '', apiClient: new ApiClient({ baseUrl: 'https://smoke.test' }),
  });
  assert.deepEqual(await provider.search('ab'), []);
});
