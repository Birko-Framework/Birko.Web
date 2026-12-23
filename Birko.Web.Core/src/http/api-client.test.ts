// Birko TASK-052: moved from the Playground's backport-smoke (CR-L395, TASK-493, TASK-508), unchanged in meaning.
// Node has fetch, Response, Headers, Request, FormData, File and DOMException, so these run without a browser; only
// `navigator.onLine` is missing (undefined, which ApiClient would read as offline), so the file sets it to true, as a
// browser on a network reports, and restores it afterwards.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, DEFAULT_REQUEST_TIMEOUT_MS } from './api-client.js';

const realFetch = globalThis.fetch;
const realSetTimeout = globalThis.setTimeout;
const setOnline = (value: boolean) =>
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
before(() => setOnline(true));
after(() => { delete (navigator as unknown as { onLine?: boolean }).onLine; });
afterEach(() => {
  globalThis.fetch = realFetch;
  globalThis.setTimeout = realSetTimeout;
  setOnline(true);
});

const okJson = (body = '{}') => new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
const PENDING = Symbol('pending');
/** Every await is bounded: some checks are about a request that must NOT settle yet. */
const settleWithin = async <R>(p: Promise<R>, ms: number): Promise<R | typeof PENDING> =>
  Promise.race([p, new Promise<typeof PENDING>((r) => realSetTimeout(() => r(PENDING), ms))]);

// ── CR-L395: onUnauthorized fires only on an explicit 401, not when the post-refresh retry hits a network error ──

test('CR-L395 a network error on the retry after a refresh does not log out', async () => {
  let unauthorized = false;
  let call = 0;
  globalThis.fetch = (async () => {
    call += 1;
    if (call === 1) return new Response('', { status: 401 });
    throw new TypeError('network down');
  }) as typeof fetch;
  const client = new ApiClient({
    baseUrl: 'https://smoke.test', getToken: () => 'stale', onRefreshToken: async () => 'fresh',
    onUnauthorized: () => { unauthorized = true; },
  });
  const r = await client.get('items');
  assert.equal(unauthorized, false);
  assert.equal(r.status, 0);
});

test('CR-L395 an explicit 401 after the refresh logs out', async () => {
  let unauthorized = false;
  globalThis.fetch = (async () => new Response('', { status: 401 })) as typeof fetch;
  const client = new ApiClient({
    baseUrl: 'https://smoke.test', getToken: () => 'stale', onRefreshToken: async () => 'fresh',
    onUnauthorized: () => { unauthorized = true; },
  });
  await client.get('items');
  assert.equal(unauthorized, true);
});

// ── TASK-493: getHeaders (a same-origin BFF's X-CSRF-TOKEN) and patch() ──

type Seen = { method: string; headers: Headers; body: string | null };
const recordFetch = (seen: Seen[], make: () => Response) => {
  globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
    seen.push({ method: init?.method ?? 'GET', headers: new Headers(init?.headers), body: (init?.body as string | undefined) ?? null });
    return make();
  }) as typeof fetch;
};

test('TASK-493 getHeaders: a custom header is sent on a GET', async () => {
  const seen: Seen[] = [];
  recordFetch(seen, okJson);
  await new ApiClient({ baseUrl: 'https://smoke.test', getHeaders: () => ({ 'X-CSRF-TOKEN': 'abc' }) }).get('items');
  assert.equal(seen[0]?.headers.get('X-CSRF-TOKEN'), 'abc');
});

test('TASK-493 getHeaders: sent on the first attempt and on the retry after a token refresh', async () => {
  const seen: Seen[] = [];
  let call = 0;
  globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
    seen.push({ method: init?.method ?? 'GET', headers: new Headers(init?.headers), body: null });
    call += 1;
    return call === 1 ? new Response('', { status: 401 }) : okJson();
  }) as typeof fetch;
  await new ApiClient({
    baseUrl: 'https://smoke.test', getToken: () => 'stale', onRefreshToken: async () => 'fresh',
    getHeaders: () => ({ 'X-CSRF-TOKEN': 'retry-abc' }),
  }).get('items');
  assert.equal(seen[0]?.headers.get('X-CSRF-TOKEN'), 'retry-abc', 'first attempt');
  assert.equal(seen[1]?.headers.get('X-CSRF-TOKEN'), 'retry-abc', 'retry');
});

test('TASK-493 getHeaders: an async hook is awaited before the fetch', async () => {
  const seen: Seen[] = [];
  recordFetch(seen, okJson);
  await new ApiClient({ baseUrl: 'https://smoke.test', getHeaders: async () => ({ 'X-CSRF-TOKEN': 'lazy' }) }).get('items');
  assert.equal(seen[0]?.headers.get('X-CSRF-TOKEN'), 'lazy');
});

test('TASK-493 getHeaders: cannot override Authorization or X-Tenant-Id', async () => {
  const seen: Seen[] = [];
  recordFetch(seen, okJson);
  await new ApiClient({
    baseUrl: 'https://smoke.test', getToken: () => 'real', getTenant: () => 'tenant-1',
    getHeaders: () => ({ Authorization: 'Bearer bogus', 'X-Tenant-Id': 'evil' }),
  }).get('items');
  assert.equal(seen[0]?.headers.get('Authorization'), 'Bearer real');
  assert.equal(seen[0]?.headers.get('X-Tenant-Id'), 'tenant-1');
});

test('TASK-493 patch(): issues a PATCH with the JSON body and Content-Type', async () => {
  const seen: Seen[] = [];
  recordFetch(seen, okJson);
  await new ApiClient({ baseUrl: 'https://smoke.test' }).patch('items/7', { name: 'x' });
  assert.equal(seen[0]?.method, 'PATCH');
  assert.equal(seen[0]?.headers.get('Content-Type'), 'application/json');
  assert.equal(seen[0]?.body, '{"name":"x"}');
});

test('TASK-493 patch(): a PATCH that fails on the network is queued for retry, not lost', async () => {
  let fetched = 0;
  let queuedMethod = '';
  globalThis.fetch = (async () => { fetched += 1; throw new TypeError('offline'); }) as typeof fetch;
  const client = new ApiClient({
    baseUrl: 'https://smoke.test',
    onQueueAction: async (method) => { queuedMethod = method; return 'q1'; },
  });
  const r = await client.patch('items/7', { name: 'x' }, { moduleId: 'm', description: 'd' });
  assert.equal(fetched, 1, 'online, so the request was tried first');
  assert.equal(r.queued, true);
  assert.equal(queuedMethod, 'PATCH');
});

// ── TASK-508: postForm, the multipart upload. On ApiClient for the shared refresh: refresh tokens rotate, so a second,
// independent refresh flow redeems a token the first already spent and onUnauthorized logs the user out. ──

type Sent = { url: string; method: string; headers: Headers; body: unknown };
const record = (sent: Sent[], answer: (auth: string | null) => Response) => {
  globalThis.fetch = (async (u: unknown, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    sent.push({ url: String(u), method: init?.method ?? 'GET', headers, body: init?.body });
    return answer(headers.get('Authorization'));
  }) as typeof fetch;
};
const makeForm = () => {
  const f = new FormData();
  f.append('file', new File(['png-bytes'], 'photo.png', { type: 'image/png' }));
  f.append('altText', 'Front view');
  return f;
};
const abortError = () => new DOMException('The operation was aborted.', 'AbortError');
const neverAnswers = ((_u: unknown, init?: RequestInit) => new Promise((_res, rej) => {
  const signal = init?.signal;
  if (!signal) return;
  if (signal.aborted) rej(abortError());
  else signal.addEventListener('abort', () => rej(abortError()));
})) as typeof fetch;

test('TASK-508 postForm: the FormData is the body, with no Content-Type and every framework header', async () => {
  const sent: Sent[] = [];
  record(sent, () => okJson('{"id":1}'));
  const client = new ApiClient({
    baseUrl: 'https://smoke.test', getToken: () => 'tok', getTenant: () => 'tenant-1',
    getHeaders: () => ({ 'Accept-Language': 'sk' }),
  });
  const form = makeForm();
  const r = await settleWithin(client.postForm<{ id: number }>('products/9/images/upload', form), 1500);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].method, 'POST');
  assert.equal(sent[0].body, form);
  assert.equal(sent[0].url, 'https://smoke.test/products/9/images/upload');
  assert.equal(sent[0].headers.has('Content-Type'), false, 'no Content-Type, so the runtime adds the boundary');
  // What then goes on the wire: a Request built from the same init is what fetch builds.
  const wire = new Request('https://smoke.test/x', { method: 'POST', body: form, headers: sent[0].headers });
  assert.match(wire.headers.get('Content-Type') ?? '', /^multipart\/form-data; boundary=/);
  assert.equal(sent[0].headers.get('Authorization'), 'Bearer tok');
  assert.equal(sent[0].headers.get('X-Tenant-Id'), 'tenant-1');
  assert.equal(sent[0].headers.get('Accept-Language'), 'sk');
  assert.ok(r !== PENDING && r.ok && r.data?.id === 1 && r.queued === undefined, 'parses the JSON response');
});

test('TASK-508 postForm: a 401 refreshes once and resends the same FormData with the new token', async () => {
  const sent: Sent[] = [];
  let refreshes = 0;
  let loggedOut = false;
  record(sent, (auth) => (auth === 'Bearer fresh' ? okJson('{"id":1}') : new Response('', { status: 401 })));
  const client = new ApiClient({
    baseUrl: 'https://smoke.test', getToken: () => 'stale',
    onRefreshToken: async () => { refreshes += 1; return 'fresh'; },
    onUnauthorized: () => { loggedOut = true; },
  });
  const form = makeForm();
  const r = await settleWithin(client.postForm('products/9/images/upload', form), 1500);
  assert.equal(refreshes, 1);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].body, form);
  assert.equal(sent[1].headers.get('Authorization'), 'Bearer fresh');
  assert.equal(sent[1].headers.has('Content-Type'), false);
  assert.ok(r !== PENDING && r.ok && !loggedOut, 'succeeds without logging out');
});

test('TASK-508 postForm: a concurrent 401 on an upload and a GET share ONE refresh, and nobody is logged out', async () => {
  const sent: Sent[] = [];
  let refreshes = 0;
  let spent = false;
  let loggedOut = false;
  record(sent, (auth) => (auth === 'Bearer fresh' ? okJson('{"id":1}') : new Response('', { status: 401 })));
  const client = new ApiClient({
    baseUrl: 'https://smoke.test', getToken: () => 'stale',
    // Rotation: the first redemption succeeds, any later one is refused. Held open so both 401s arrive in flight.
    onRefreshToken: async () => {
      refreshes += 1;
      await new Promise((r) => realSetTimeout(r, 40));
      if (spent) return null;
      spent = true;
      return 'fresh';
    },
    onUnauthorized: () => { loggedOut = true; },
  });
  const both = await settleWithin(Promise.all([client.postForm('products/9/images/upload', makeForm()), client.get('products/9/images')]), 1500);
  assert.equal(refreshes, 1);
  assert.ok(both !== PENDING && both[0].ok && both[1].ok && !loggedOut);
});

test('TASK-508 postForm: the per-call timeout wins over the client timeout in both directions', async () => {
  globalThis.fetch = neverAnswers;
  const defaultClient = new ApiClient({ baseUrl: 'https://smoke.test' });
  const rShort = await settleWithin(defaultClient.postForm('up', makeForm(), { timeoutMs: 60 }), 1500);
  assert.ok(rShort !== PENDING && rShort.ok === false && rShort.status === 0, 'a shorter one aborts into { ok: false, status: 0 }');
  const shortClient = new ApiClient({ baseUrl: 'https://smoke.test', timeoutMs: 60 });
  assert.equal(await settleWithin(shortClient.postForm('up', makeForm(), { timeoutMs: 5_000 }), 400), PENDING, 'a longer one outlives the client timeout');
  const rClient = await settleWithin(shortClient.postForm('up', makeForm()), 1500);
  assert.ok(rClient !== PENDING && rClient.status === 0, 'without opts the client timeout applies');
  const rGet = await settleWithin(shortClient.get('items'), 1500);
  assert.ok(rGet !== PENDING && rGet.status === 0, 'other calls keep the client timeout');
  assert.equal(await settleWithin(shortClient.postForm('up', makeForm(), { timeoutMs: 0 }), 300), PENDING, 'timeoutMs 0 disables the timer');
});

test('TASK-508 postForm: the default timer is DEFAULT_REQUEST_TIMEOUT_MS, and opts.timeoutMs replaces it', async () => {
  const delays: number[] = [];
  globalThis.setTimeout = ((fn: (...a: unknown[]) => void, ms?: number, ...rest: unknown[]) => {
    delays.push(ms ?? 0);
    return realSetTimeout(fn, ms, ...rest);
  }) as typeof setTimeout;
  record([], () => okJson('{"id":1}'));
  const client = new ApiClient({ baseUrl: 'https://smoke.test' });
  await settleWithin(client.postForm('up', makeForm()), 1500);
  assert.ok(delays.includes(DEFAULT_REQUEST_TIMEOUT_MS), 'the default is armed');
  delays.length = 0;
  await settleWithin(client.postForm('up', makeForm(), { timeoutMs: 120_000 }), 1500);
  assert.ok(delays.includes(120_000) && !delays.includes(DEFAULT_REQUEST_TIMEOUT_MS), 'opts.timeoutMs replaces it');
});

test('TASK-508 postForm: never queued, online or offline; a failed upload is the plain status-0 envelope', async () => {
  let queueCalls = 0;
  const client = new ApiClient({ baseUrl: 'https://smoke.test', onQueueAction: async () => { queueCalls += 1; return 'q'; } });
  globalThis.fetch = (async () => { throw new TypeError('network down'); }) as typeof fetch;
  const rNet = await settleWithin(client.postForm('up', makeForm()), 1500);
  setOnline(false);
  const rOffline = await settleWithin(client.postForm('up', makeForm()), 1500);
  assert.equal(queueCalls, 0);
  const plainFailure = (r: typeof rNet) => r !== PENDING && r.ok === false && r.status === 0 && !r.queued;
  assert.ok(plainFailure(rNet), 'on a network error');
  assert.ok(plainFailure(rOffline), 'offline');
});

// ── TASK-1120: a queue that cannot store the write answers like an unsent write, never with an exception ──

test('TASK-1120 a queue hook that throws gives { ok: false, status: 0 }, not an exception', async () => {
  globalThis.fetch = (async () => { throw new TypeError('network down'); }) as typeof fetch;
  const client = new ApiClient({
    baseUrl: 'https://smoke.test',
    onQueueAction: async () => { throw new TypeError('crypto.randomUUID is not a function'); },
  });
  const r = await client.post('items', { id: 'a' }, { moduleId: 'm', description: 'd' });
  assert.equal(r.ok, false);
  assert.equal(r.status, 0);
  assert.equal(r.queued, undefined, 'not reported as queued');
});

test('TASK-1120 the same offline, where the write goes straight to the queue', async () => {
  setOnline(false);
  const client = new ApiClient({
    baseUrl: 'https://smoke.test',
    onQueueAction: async () => { throw new Error('quota exceeded'); },
  });
  const r = await client.delete('items/7', { moduleId: 'm', description: 'd' });
  assert.equal(r.ok, false);
  assert.equal(r.status, 0);
  assert.equal(r.queued, undefined);
});
