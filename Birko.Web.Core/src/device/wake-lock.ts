// Screen Wake Lock manager. The re-acquire-on-visibility and in-flight-guard bits are the subtle
// pieces every consumer gets wrong, so they live here once. Minimal Wake Lock typings are declared
// locally — not every TS DOM lib ships them.

interface WakeLockSentinelLike {
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void): void;
}
interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/**
 * What became of the request (TASK-604). Every failure is silent at runtime, by design: a workout must not be interrupted
 * by a dialog about the screen. So this is the one place a consumer can tell the causes apart, for a diagnostic panel
 * or a one-time notice.
 * - `idle`: not acquired, or released by the caller.
 * - `requesting`: a request is in flight.
 * - `held`: the screen is kept awake.
 * - `released`: the browser dropped the lock (the page was hidden); it is requested again when the page is visible.
 * - `unsupported`: the browser has no Wake Lock API.
 * - `insecure`: the page is not a secure context (HTTPS or localhost), where the API is hidden.
 * - `denied`: the browser refused the request (battery saver, a permissions policy, the page not visible); see `error`.
 */
export type WakeLockStatus = 'idle' | 'requesting' | 'held' | 'released' | 'unsupported' | 'insecure' | 'denied';

export interface WakeLockManager {
  /** Keep the screen awake, transparently re-acquiring after the page returns to the foreground. */
  acquire(): void;
  /** Release the lock and stop re-acquiring. Safe to call when none is held. */
  release(): void;
  /** Whether a lock is currently held. */
  readonly held: boolean;
  /** The outcome so far; see {@link WakeLockStatus}. */
  readonly status: WakeLockStatus;
  /** The refusal (`"NotAllowedError: …"`) while `status` is `denied`, else null. */
  readonly error: string | null;
  /** Called on every status change. Returns a function that stops it. */
  onChange(listener: (status: WakeLockStatus, error: string | null) => void): () => void;
}

/**
 * Creates a Screen Wake Lock manager: keeps the display awake while acquired and re-acquires on
 * `visibilitychange` (the browser drops the lock whenever the page is hidden), guarding against a
 * duplicate in-flight request so a sentinel can't leak. Entirely best-effort — a no-op when the
 * Wake Lock API is unsupported or the request is denied (battery saver, page not visible, …), so
 * callers never have to feature-detect; `status` says which (TASK-604). Pair every
 * {@link WakeLockManager.acquire} with a {@link WakeLockManager.release} when the keep-awake need ends.
 */
export function createWakeLockManager(): WakeLockManager {
  let sentinel: WakeLockSentinelLike | null = null;
  let wanted = false;
  let listenerBound = false;
  let requesting = false;
  let status: WakeLockStatus = 'idle';
  let error: string | null = null;
  const listeners = new Set<(status: WakeLockStatus, error: string | null) => void>();

  function setStatus(next: WakeLockStatus, err: string | null = null): void {
    if (next === status && err === error) return;
    status = next;
    error = err;
    for (const l of [...listeners]) {
      // A throwing listener must not stop the others, nor the lock.
      try { l(status, error); } catch { /* the consumer's own bug */ }
    }
  }

  async function requestNow(): Promise<void> {
    // Guard a second in-flight request (e.g. visibilitychange firing while the first is pending):
    // `sentinel` isn't assigned until the await resolves, so without `requesting` both calls would
    // pass and one sentinel would leak, held until the page hides.
    if (sentinel || requesting) return;
    const wl = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
    if (!wl) {
      setStatus(globalThis.isSecureContext === false ? 'insecure' : 'unsupported');
      return;
    }
    requesting = true;
    setStatus('requesting');
    try {
      const s = await wl.request('screen');
      // The browser auto-releases when the page is hidden; drop our stale ref on release so the
      // visibility handler re-requests a fresh one on return.
      s.addEventListener('release', () => {
        if (sentinel !== s) return;
        sentinel = null;
        if (wanted) setStatus('released');
      });
      if (wanted && document.visibilityState === 'visible') {
        sentinel = s;
        setStatus('held');
      } else {
        void s.release(); // released between request and resolution — don't keep it
        setStatus(wanted ? 'released' : 'idle');
      }
    } catch (e) {
      // Unsupported / denied: degrade silently, but say so in `status`.
      const err = e as { name?: string; message?: string };
      // Released while the request was in flight: nobody wants the lock any more, so a late refusal is not a denial
      // (the success path above drops a late grant the same way). Reported only while it is wanted.
      if (wanted) setStatus('denied', [err?.name, err?.message].filter(Boolean).join(': ') || String(e));
      else setStatus('idle');
    } finally {
      requesting = false;
    }
  }

  function onVisibility(): void {
    if (wanted && document.visibilityState === 'visible') void requestNow();
  }

  return {
    acquire(): void {
      wanted = true;
      if (!listenerBound) {
        document.addEventListener('visibilitychange', onVisibility);
        listenerBound = true;
      }
      // A request from before a release() may still be in flight; requestNow() returns early then, so say so here
      // rather than leave the release()'s 'idle' standing until it lands.
      if (requesting) setStatus('requesting');
      void requestNow();
    },
    release(): void {
      wanted = false;
      if (listenerBound) {
        document.removeEventListener('visibilitychange', onVisibility);
        listenerBound = false;
      }
      const s = sentinel;
      sentinel = null;
      try { void s?.release(); } catch { /* already released */ }
      setStatus('idle');
    },
    get held(): boolean {
      return sentinel !== null;
    },
    get status(): WakeLockStatus {
      return status;
    },
    get error(): string | null {
      return error;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
