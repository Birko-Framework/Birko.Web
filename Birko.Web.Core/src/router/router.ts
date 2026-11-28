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

export class Router {
  private _routes: Route[] = [];
  private _outlet: HTMLElement | null = null;
  private _currentMatch: RouteMatch | null = null;
  private _onNavigate: ((match: RouteMatch | null) => void) | null = null;
  private _leaveGuard: LeaveGuard | null = null;
  /** The hash the current page was resolved for; a refused leave puts it back. */
  private _settledHash: string = window.location.hash;
  /** True while a leave guard is being asked, so a second change meanwhile is put back, not asked again. */
  private _asking = false;

  constructor(routes: Route[], outlet: HTMLElement | string) {
    this._routes = routes;
    this._outlet = typeof outlet === 'string'
      ? document.querySelector(outlet)
      : outlet;

    window.addEventListener('hashchange', () => void this._onHashChange());
  }

  /** Programmatic navigation. A registered leave guard is asked, as for a link or the back button. */
  navigate(path: string): void {
    window.location.hash = '#' + path;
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
   * A hash change from a link, `navigate()`, the back button or a gesture. With a leave guard registered, the address is
   * first put back to the page being left (`history.replaceState` fires no `hashchange` and re-renders nothing), so the
   * page and its input stay while the guard asks; leaving then goes to the requested hash. A hash router learns of a
   * change after it, so a refused back press leaves one extra history entry behind; the page itself is kept.
   */
  private async _onHashChange(): Promise<void> {
    const requested = window.location.hash;
    if (requested === this._settledHash) return;
    if (this._asking) {
      history.replaceState(history.state, '', this._settledHash || '#/');
      return;
    }
    const guard = this._leaveGuard;
    if (!guard) {
      await this._resolve();
      return;
    }
    history.replaceState(history.state, '', this._settledHash || '#/');
    this._asking = true;
    let leave = false;
    try {
      leave = await guard();
    } finally {
      this._asking = false;
    }
    if (!leave) return;
    this._leaveGuard = null;
    const from = window.location.href;
    history.replaceState(history.state, '', requested);
    // A hashchange of its own, so this router resolves (its guard is cleared) and every other listener (a shell's nav
    // highlight) sees the move as it would any other; replaceState alone fires none.
    window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: from, newURL: window.location.href }));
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
