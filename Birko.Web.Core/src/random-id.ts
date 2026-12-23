/**
 * A random version-4 UUID, as `crypto.randomUUID()` returns, on any page.
 *
 * `crypto.randomUUID` exists only in a **secure context** (HTTPS or `localhost`); a page served over plain HTTP, such
 * as an intranet tool or a LAN install, has none, and calling it throws. That made Birko's offline outbox unable to
 * queue any write over HTTP, and `b-file-upload` unable to add a file (Birko TASK-1120, found on a phone). This uses
 * `randomUUID` where it exists and otherwise builds the same RFC 4122 version-4 id from `crypto.getRandomValues`,
 * which every context has.
 */
export function randomId(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
