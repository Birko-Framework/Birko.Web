/**
 * Simple hash-based SPA router.
 * Supports nested routes, route params, guards, and lazy loading.
 */
export interface Route {
  path: string;
  component: () => HTMLElement | Promise<HTMLElement>;
  guard?: () => boolean | string; // Return true to allow, string to redirect
  children?: Route[];
}

export interface RouteMatch {
  route: Route;
  params: Record<string, string>;
  path: string;
}

/**
 * Asked before the router leaves the current page (TASK-602): resolve `true` to leave, `false` to stay. A page with
 * unsaved input registers one (typically `() => !baseline.isDirty() || confirmDiscard()`).
 */
export type LeaveGuard = () => boolean | Promise<boolean>;

/** The `history.state` key the router stamps each entry's position under (TASK-602). */
const INDEX_KEY = 'birkoRouterIndex';

export class Router {
  private _routes: Route[] = [];
  private _outlet: HTMLElement | null = null;
  private _currentMatch: RouteMatch | null = null;
  private _onNavigate: ((match: RouteMatch | null) => void) | null = null;
  private _leaveGuard: LeaveGuard | null = null;
  /** The hash the current page was resolved for; a refused leave goes back to it. */
  private _settledHash: string = window.location.hash;
  /**
   * The position of the current page's history entry, stamped into `history.state` as {@link INDEX_KEY} when it
   * resolves. A refused change reads the stamp of the entry it landed on: none means a new entry (a link, a typed
   * address), undone with `history.back()`; another number means the back or forward button, undone with
   * `history.go()` by the difference.
   */
  private _settledIndex = 0;
  /** True while a leave guard is being asked, so a second change meanwhile is undone, not asked again. */
  private _asking = false;

  constructor(routes: Route[], outlet: HTMLElement | string) {
    this._routes = routes;
    this._outlet = typeof outlet === 'string'
      ? document.querySelector(outlet)
      : outlet;

    window.addEventListener('hashchange', () => void this._onHashChange());
  }

  /**
   * Programmatic navigation. With a leave guard registered it is asked **before** anything changes, so a refusal leaves
   * the address and the history as they were.
   */
  navigate(path: string): void {
    const guard = this._leaveGuard;
    if (!guard || '#' + path === window.location.hash) {
      window.location.hash = '#' + path;
      return;
    }
    void this._ask(guard).then((leave) => {
      if (!leave) return;
      this._leaveGuard = null;
      window.location.hash = '#' + path;
    });
  }

  /**
   * TASK-602 — registers the guard asked before the router leaves the current page, or clears it with `null`. One guard
   * is held: the page being left is the one that knows whether it has unsaved input. The router clears it once a leave
   * goes ahead, so a replaced page does not have to.
   */
  setLeaveGuard(guard: LeaveGuard | null): void {
    this._leaveGuard = guard;
  }

  /** Clears the leave guard only if it is still `guard`, so a page torn down late cannot clear its successor's. */
  clearLeaveGuard(guard: LeaveGuard): void {
    if (this._leaveGuard === guard) this._leaveGuard = null;
  }

  /**
   * A hash change from a link, the bottom nav, the back or forward button, or a gesture. With a leave guard registered,
   * a hash router learns of the change after it, so it is **undone through history** before the guard asks: a new entry
   * with `history.back()` (the refused page stays a forward entry), a back or forward step with `history.go()` by the
   * difference. Nothing is rewritten, so the history never holds a duplicate entry and the next back press goes where
   * it should; the undo is a real `hashchange`, so a shell's nav highlight follows it. The page is not re-rendered.
   * Leaving then redoes the change. A page left with `location.replace` reads as a new entry: undoing it goes back one
   * entry too far.
   */
  private async _onHashChange(): Promise<void> {
    const requested = window.location.hash;
    if (requested === this._settledHash) return;
    const guard = this._leaveGuard;
    if (!guard && !this._asking) {
      await this._resolve();
      return;
    }
    const stamp = this._stampOf(history.state);
    const delta = stamp === null ? -1 : this._settledIndex - stamp;   // the step that undoes it
    history.go(delta === 0 ? -1 : delta);
    if (this._asking || !guard) return;   // one question at a time: a second change meanwhile is only undone
    await this._arrivedAt(this._settledHash);
    if (!await this._ask(guard)) return;
    this._leaveGuard = null;
    if (stamp === null) window.location.hash = requested;   // a new entry again, in place of the refused one
    else history.go(-delta);
  }

  /** Asks `guard`, one question at a time. */
  private async _ask(guard: LeaveGuard): Promise<boolean> {
    this._asking = true;
    try {
      return await guard();
    } finally {
      this._asking = false;
    }
  }

  /** Settles once the address is `hash` again (the undo is a history step, so it lands after a task), or after 1 s. */
  private _arrivedAt(hash: string): Promise<void> {
    return new Promise((resolve) => {
      if (window.location.hash === hash) { resolve(); return; }
      const done = (): void => {
        if (window.location.hash !== hash) return;
        window.removeEventListener('hashchange', done);
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => { window.removeEventListener('hashchange', done); resolve(); }, 1000);
      window.addEventListener('hashchange', done);
    });
  }

  private _stampOf(state: unknown): number | null {
    const v = state !== null && typeof state === 'object' ? (state as Record<string, unknown>)[INDEX_KEY] : undefined;
    return typeof v === 'number' ? v : null;
  }

  /** Get the current route match. */
  get current(): RouteMatch | null {
    return this._currentMatch;
  }

  /** Set callback for route changes. */
  onNavigate(fn: (match: RouteMatch | null) => void): void {
    this._onNavigate = fn;
  }

  /** Replace the route table and re-resolve the current hash. */
  setRoutes(routes: Route[]): void {
    this._routes = routes;
  }

  /** Force resolve the current hash. */
  resolve(): void {
    this._resolve();
  }

  private async _resolve(): Promise<void> {
    this._settledHash = window.location.hash;
    // Stamp the entry with its position (TASK-602): kept from an earlier visit (back, forward, reload), else the one
    // after the page it was reached from. replaceState keeps the address and fires nothing.
    const state: unknown = history.state;
    const stamp = this._stampOf(state);
    this._settledIndex = stamp ?? this._settledIndex + 1;
    if (stamp === null) {
      const merged = state !== null && typeof state === 'object' ? { ...(state as object) } : {};
      history.replaceState({ ...merged, [INDEX_KEY]: this._settledIndex }, '');
    }
    const raw = window.location.hash.slice(1) || '/';
    const qIdx = raw.indexOf('?');
    const hash = qIdx === -1 ? raw : raw.slice(0, qIdx);
    const match = this._match(hash, this._routes);

    if (!match) {
      this._currentMatch = null;
      this._onNavigate?.(null);
      if (this._outlet) this._outlet.innerHTML = '<slot name="not-found">Page not found</slot>';
      return;
    }

    // Guard check
    if (match.route.guard) {
      const result = match.route.guard();
      if (result !== true) {
        const redirect = typeof result === 'string' ? result : '/';
        this.navigate(redirect);
        return;
      }
    }

    this._currentMatch = match;
    this._onNavigate?.(match);

    if (this._outlet) {
      const el = await match.route.component();
      // Skip DOM replacement if the component is already mounted in the outlet
      // (e.g. a persistent shell that only swaps its children internally)
      if (el.parentNode !== this._outlet) {
        this._outlet.innerHTML = '';
        this._outlet.appendChild(el);
      }
    }
  }

  private _match(path: string, routes: Route[]): RouteMatch | null {
    let wildcard: Route | null = null;

    for (const route of routes) {
      // Wildcard catch-all — remember but keep looking for exact match
      if (route.path === '*') {
        wildcard = route;
        continue;
      }

      const params: Record<string, string> = {};
      const routeParts = route.path.split('/').filter(Boolean);
      const pathParts = path.split('/').filter(Boolean);

      // Check children first for nested routes
      if (route.children && path.startsWith(route.path.replace(/\/$/, ''))) {
        const childPath = '/' + pathParts.slice(routeParts.length).join('/');
        const childMatch = this._match(childPath, route.children);
        if (childMatch) return childMatch;
      }

      if (routeParts.length !== pathParts.length) continue;

      let matched = true;
      for (let i = 0; i < routeParts.length; i++) {
        if (routeParts[i].startsWith(':')) {
          params[routeParts[i].slice(1)] = pathParts[i];
        } else if (routeParts[i] !== pathParts[i]) {
          matched = false;
          break;
        }
      }

      if (matched) {
        return { route, params, path };
      }
    }

    // No exact match — fall back to wildcard if present
    if (wildcard) {
      return { route: wildcard, params: {}, path };
    }

    return null;
  }
}

/** Helper to create a link that navigates via hash. */
export function link(path: string, text: string, className?: string): string {
  return `<a href="#${path}"${className ? ` class="${className}"` : ''}>${text}</a>`;
}
