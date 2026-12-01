# Birko.Web.Shell — AI Instructions

## What this project is

Reusable application shell framework for Birko.Web apps. Three-level shell hierarchy:

- `BCoreAppShell` — abstract core (theme/layout persistence, online/offline tracking, user dropdown, brand link, breadcrumb listener, base CSS, default minimal layout). Usable directly for minimal shells (login pages, error pages, kiosks).
- `BSidebarAppShell extends BCoreAppShell` — adds opt-in left and/or right sidebars using `<b-sidebar>` (default hidden; both can be enabled simultaneously). Wraps base `renderContent()` with sidebar layout.
- `BAppShell extends BSidebarAppShell` — full Office-style ribbon shell adding navigation tabs, notifications, tenant switcher, status bar, command palette. Inherits sidebar capability so a ribbon shell can also have left/right panels (Outlook-style).

Plus factory functions for auth, modules, tenants, notifications, routing, and command palette providers. Apps extend `BAppShell` (most common), `BSidebarAppShell` (sidebar + custom layout), or `BCoreAppShell` (minimal layouts) and implement abstract methods — everything else is built in.

**Depends on:** `birko-web-core` (BaseComponent, Store, Router, ApiClient), `birko-web-components` (BRibbon, BDropdownMenu, BCommandPalette types + tags)

## Directory structure

```
src/
├── shell/
│   ├── b-core-app-shell.ts     # Abstract core shell — shared infra (theme, online/offline,
│   │                           #   user dropdown, brand, breadcrumbs, base CSS, default minimal layout)
│   ├── b-sidebar-app-shell.ts  # Adds opt-in left + right sidebars via <b-sidebar> (extends BCoreAppShell)
│   ├── b-app-shell.ts          # Ribbon shell extends BSidebarAppShell — adds ribbon nav,
│   │                           #   notifications, tenants, status bar, command palette
│   ├── shell-types.ts          # MenuItem, TenantItem, ShellRoutes, ConnectionState
│   ├── breadcrumbs.ts          # setBreadcrumbs() helper
│   └── shell-wrapper.ts        # createShellWrapper() for persistent shell in router
├── auth/
│   ├── auth-store.ts         # createAuthStore() — JWT parsing, localStorage persistence
│   ├── auth-session.ts       # readAuthFragment(), createAuthSession() — OAuth redirect sign-in, scheduled refresh
│   ├── auth-types.ts         # AuthState, AuthStoreConfig
│   └── auth-guards.ts        # createAuthGuard(), createModuleGuard()
├── modules/
│   ├── module-types.ts       # ModuleManifest, ModuleOption, ModuleStatus, ModuleState, etc.
│   ├── module-store.ts       # createModuleStore() — store + bound permission helpers
│   ├── ribbon-builder.ts     # buildRibbon(modules, labelResolver?) — pure function
│   ├── route-builder.ts      # buildModuleRoutes(), resolveModuleFromHash()
│   └── permissions.ts        # hasPermission(), hasModulePermission(), getVisibleOptions()
├── tenants/
│   ├── tenant-types.ts       # TenantInfo, TenantState
│   └── branding.ts           # applyBranding() — sets --b-color-primary on <html>
├── notifications/
│   ├── notification-types.ts # Notification, NotificationType, NotificationState
│   └── notification-store.ts # createNotificationStore() — store + handleNewNotification()
├── connection/
│   └── connection-state.ts   # createConnectionStateManager() — SSE/WS state tracking
├── commands/
│   ├── module-nav-provider.ts   # createModuleNavProvider() — command palette search
│   └── entity-search-provider.ts # createEntitySearchProvider() — API-backed entity search
└── feedback/
    └── index.ts              # Re-exports BStaleBanner from birko-web-components
```

## Key design decisions

### Factory pattern, not singletons
All stores and managers are created via factory functions (`createAuthStore()`, `createModuleStore()`, etc.). This project exports **no singletons** — the consuming app creates instances and wires them together. This keeps the shell reusable across apps with different configurations.

### Three-level shell hierarchy
`BCoreAppShell` is the abstract core: 4 required methods (`brandName`, `getUserName`, `t`, `onSignOut`), shared infrastructure, default minimal `render()`. Use directly for ultra-minimal shells (login, error pages).

`BSidebarAppShell extends BCoreAppShell` adds opt-in left and/or right sidebars via `<b-sidebar>`. Both can be enabled simultaneously (Outlook-pattern: navigation left + properties right). It overrides only `renderContent()` to wrap base content with sidebar containers, leaving header/footer hooks intact. No new abstract methods — sidebars are entirely opt-in via getter overrides (`showLeftSidebar`, `showRightSidebar`).

`BAppShell extends BSidebarAppShell` adds 3 more required methods (`getRibbonTabs`, `getActiveTabId`, `onTabChange`) plus ~20 optional overrides for ribbon, notifications, tenants, status bar, command palette. Inherits sidebar opt-in from `BSidebarAppShell`, so a ribbon shell can also have left/right sidebars. Optional features are controlled by what the methods return — no explicit feature flags. Return `null`/`0`/`[]`/`false` and the feature hides itself.

### Pure functions for data transformation
`buildRibbon()`, `getVisibleOptions()`, `resolveModuleFromHash()`, `applyBranding()` are all pure functions. They take data and return results without side effects. This makes them easy to test and compose.

## Key rules

### Lifecycle (both BCoreAppShell and BAppShell)

```
connectedCallback → super applies styles → render() → onMount()
update()          →                      → render() → onUpdated()
disconnectedCallback                     →            onUnmount()
```

- **`BCoreAppShell.onMount()`** sets up theme/layout restore, online/offline listeners, breadcrumb event listener
- **`BAppShell.onMount()`** calls `super.onMount()` first, then adds the ribbon-actions (deprecated) and
  `ribbon-contextual` listeners
- **A page's contextual tab is shell STATE (`_ctx`, `_ctxOpenTab`), merged into every `refreshRibbon()` and named by
  `active` in render()** (TASK-804): `getActiveTabId()` names the module, so emitting it alone would close an open
  contextual tab on every morph. The shell hides a set itself with `_hideSet` (its `tab-change` is not a navigation), and
  hides before it drops the tabs. Pages clear through the handle the event returned, in `disconnectedCallback`.
- **Always call `super.onMount()` / `super.onUpdated()` / `super.onUnmount()`** when overriding in your concrete shell
- **`_unsubs` array** (defined in `BCoreAppShell`) — push store subscriptions here; `onUnmount()` auto-cleans them
- **`onUpdated()` is idempotent** — it calls all refresh methods + binds event listeners (once, via `_baseEventsBound` and `_ribbonEventsBound` guards)

### Required abstract methods

**BCoreAppShell (4):**
```typescript
protected abstract get brandName(): string;
protected abstract getUserName(): string;
protected abstract t(key: string, params?: Record<string, string>): string;
protected abstract onSignOut(): void;
```

**BSidebarAppShell adds (0):** No new abstracts — sidebar is fully opt-in via getter overrides.

**BAppShell adds (3 more):**
```typescript
protected abstract getRibbonTabs(): RibbonTab[];
protected abstract getActiveTabId(): string;
protected abstract onTabChange(tabId: string): void;
```

### Sidebar opt-in (BSidebarAppShell — also available in BAppShell)

```typescript
// Left sidebar
protected get showLeftSidebar(): boolean              // default false
protected get leftSidebarCollapsible(): boolean       // default true (collapse/expand toggle visible)
protected getLeftSidebarItems(): SidebarItem[]        // default []
protected getActiveLeftSidebarItem(): string          // default '' (no highlight)
protected onLeftSidebarToggle(collapsed: boolean): void

// Right sidebar — same shape with "Right" prefix
protected get showRightSidebar(): boolean             // default false
// ... etc.
```

Both sidebars can be enabled simultaneously. Collapsed state of each persists independently in `localStorage` under `${storagePrefix}-left-sidebar-collapsed` / `${storagePrefix}-right-sidebar-collapsed`. Refresh API: `refreshLeftSidebar()`, `refreshRightSidebar()` — call from store subscriptions.

### Render helpers (provided by BCoreAppShell)

Subclasses use these in their `render()`:
```typescript
protected renderBrand(): string          // <a id="brand-link" href="...">brandName</a>
protected renderUserDropdown(): string   // <b-dropdown-menu> with avatar; '' when getUserName() is empty;
                                         //   static badge (no dropdown) when getUserMenuItems() is []
protected renderHeaderActions(): string  // app-specific header controls, left of the theme switcher; '' by default
```

To add custom header controls (buttons, pickers, status chips), **override `renderHeaderActions()`** — not `renderThemeDropdown()`. The actions render left of the theme switcher and user area, in all three layouts (core/minimal, sidebar, ribbon). The header is not re-rendered by the `refresh*()` methods, so wire any controls you return once in `onMount()` (keep mutable state, e.g. enabled/disabled, in sync from your store subscriptions).

Subclasses can override `render()` entirely (BAppShell does this) or override the granular hooks `renderHeader()`, `renderContent()`, `renderFooter()` of the default minimal layout.

### Targeted refresh methods (call from store subscriptions)

```typescript
this.refreshRibbon();          // getRibbonTabs() → setTabs() + sync active tab
this.refreshStatusBar();       // getConnectionState/StatusText/PendingActions/Conflicts → DOM update
this.refreshBellBadge();       // getUnreadCount() → badge DOM update
this.refreshTenantSwitcher();  // getTenants()/getCurrentTenant() → dropdown update
this.refreshUserMenu();        // getUserMenuItems() → dropdown update
```

These are efficient — they update only their section of the DOM, not a full re-render.

### Feature toggle by return value

| To hide... | Return from... |
|------------|----------------|
| Notification bell | `null` from `getNotificationPreviewTag()` AND `getNotificationDrawerTag()` |
| Tenant switcher | `[]` from `getTenants()` |
| Status bar | `false` from `showStatusBar` |
| Connection dot | `null` from `getConnectionState()` |
| Search button | `false` from `showCommandPalette` |
| Version label | `''` from `version` |
| User area (avatar + dropdown) | `''` from `getUserName()` (anonymous apps — kiosks, public dashboards) |
| User dropdown only (static avatar + name badge instead) | `[]` from `getUserMenuItems()` |

### Auth store — JWT claim extraction

`createAuthStore()` accepts `claimMappings` to configure which JWT claims map to store fields:

```typescript
createAuthStore({
  storageKey: 'myapp_auth',
  claimMappings: {
    userName: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name',
    email: 'email',
    tenantId: 'tenant_id',
    permissions: 'permission',  // can be string (single) or string[] (array)
  },
});
```

The `setAuth()` function:
1. Decodes the JWT payload (base64url, via `decodeJwtPayload`)
2. Extracts claims using the configured mapping
3. Stores token + extracted fields in the Store
4. Persists to localStorage (JSON serialization of entire snapshot)

### OAuth redirect sign-in and token refresh (TASK-524)

`auth-session.ts` covers what an OAuth redirect sign-in needs, with no app-specific code:

```typescript
import { createAuthStore, createAuthSession, readAuthFragment } from 'birko-web-shell/auth';

const auth = createAuthStore();
const fragment = readAuthFragment();           // #access_token=…&refresh_token=… → cleared from the address bar
if (fragment) auth.setAuth({ accessToken: fragment.accessToken, refreshToken: fragment.refreshToken });

const session = createAuthSession({
  auth,
  refresh: async (refreshToken) => {           // your token endpoint; null = refused, reject = network failure
    const res = await fetch('/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: 'web' }) });
    if (!res.ok) return null;
    const body = await res.json();
    return { accessToken: body.access_token, refreshToken: body.refresh_token };
  },
  onSessionEnded: () => router.navigate('/login'),
});
session.start();

const api = new ApiClient({ baseUrl, getToken: session.getToken, onRefreshToken: session.onRefreshToken });
const ws  = new WsClient({ url, getToken: session.getToken });
const sse = new SseClient({ url, getToken: session.getToken });
```

- `readAuthFragment()` returns null and leaves the URL alone for a hash route (`#/orders`) or any fragment without
  `access_token`; an `error=` fragment (a refused sign-in) is cleared and returns null.
- The session refreshes `leadMs` (60 s) before the JWT's `exp`, after a 401 (ApiClient's `onRefreshToken`, sharing one
  in-flight refresh), and `retryMs` (30 s) after a refresh that rejected. A refresh that resolves null clears the store and
  calls `onSessionEnded`. A refresh without a new refresh token keeps the old one. A delay past `setTimeout`'s
  ~24.8-day ceiling is capped and re-waited, never fired early.
- Every client takes `session.getToken`, so all of them send what the store holds.
- `tokenExpiresAt(token)` and `decodeJwtPayload(token)` read base64url payloads (`setAuth` uses the same decoder).

### Ribbon builder — i18n integration

`buildRibbon()` accepts an optional `LabelResolver` function for i18n:

```typescript
type LabelResolver = (key: string | undefined, fallback: string) => string;
```

Without a resolver, labels are used as-is. With a resolver, it tries to translate `labelKey`/`groupLabelKey` and falls back to the string `label` if the key returns itself (no translation found).

### The empty-filter state is one overridable method (TASK-744, for Symbio TASK-955)

`renderEmptyFilter()` on `BaseCrudPage` is what the crud, list and split pages show while `requiredFilterSet` is false.
The three render methods used to inline the same `<b-card><b-empty>` string, so a consumer could add an action ("Create
a building") only by overriding `render()`. The default returns exactly that string; keep it so, since every
existing page renders it. Tests: Playground `empty-filter-smoke`.

### Live refresh: an opt-in on BaseListPage, the source injected (TASK-583)

`pages/live-refresh.ts` holds `EntityChangedEvent`, its parser and the one app-wide source
(`setEntityChangeSource(handler => unsubscribe)`). `BaseListPage.liveRefresh` subscribes in `connectedCallback` (after
the base's guards, so a throw leaves no subscription) and unsubscribes in `disconnectedCallback`. The handler takes
`unknown` and validates: a malformed payload is ignored, never trusted. Never patch a row from the event — it carries
ids only, and the reload is what applies permissions. Opting in without a source throws (an opt-in that silently does
nothing is rule 51's shape). Tests: Playground `live-refresh-smoke.ts`.

### Delete: confirm by default, Undo by opt-in (TASK-545)

`BaseCrudPage._confirmDelete` serves `BaseListPage` and `BaseSplitPage`. `deleteMode` is `'confirm'` (the dialog)
unless a page sets `'undo'`, which deletes at once and offers Undo through the toast action, calling the page's
`restoreDeleted(id)`. The opt-in is guarded in `connectedCallback` (the earliest point a subclass field is set):
`'undo'` without `restoreDeleted` throws. Never add a client-side "undo" that redraws a row the server deleted; the
button promises the action is reversed. Hard deletes, money and permissions keep the confirm.
Tests: Playground `undo-delete-smoke.ts` and `keyboard-check.mjs`.

### i18n — Shell-owned strings use `bws.*`

Shell base pages (`BaseCrudPage`, `BaseListPage`, `BaseSplitPage`, `BaseDetailPage`, `BaseFormModal`) resolve user-facing text via `this.t(key, params?)`, which delegates to the global `birko-web-core` singleton. Keys live under the `bws.*` namespace (distinct from `bwc.*` used by Components):

- `bws.common.new|edit|delete|save|cancel|close|saved|deleted|restored|loading|loadError|confirmDelete`
- `bws.pagination.items|page|of|perPage|prev|next|pageSize`
- `bws.ribbon.selectModule`
- `bws.tour.button` (the page tour `?` — `BasePage.renderTourButton()`)
- `bws.shell.commandPalette` (the Ctrl+K button's name), `bws.shell.theme` (the theme switcher's name) and
  `bws.shell.themes.<id>` (each theme's name in the switcher; defaults to the registered label). The app shell reads
  these from the global i18n with English fallbacks, not through the app's abstract `t()`, so they need no override;
  `label-command-palette` / `label-theme` on the shell element still win, and `themeMenuLabel` stays overridable
  (TASK-952).

`this.t()` auto-interpolates `{entity}` with `this.entityLabel`, so a bundle entry like `"bws.common.new": "Nový {entity}"` with `entityLabel` returning `'Account'` resolves to `"Nový Account"`. If a key is missing in the app's bundle, English defaults from the base class kick in. Override `entityLabel` as a getter: it is an accessor (v0.3.0, TASK-801), so a field is TS2610, and one set from `t()` was read once and never followed a locale switch. The create / edit modal title is `modalTitle`, rendered from state; never set it only in code, or the page's re-render blanks it.

`b-app-shell.ts` does **not** pass `label-*` attributes to `<b-ribbon>` / `<b-command-palette>` — those components read from the global `bwc.*` namespace directly.

### Shell wrapper — persistent shell pattern

`createShellWrapper('my-shell-tag')` returns a function `(pageTag) => HTMLElement` that:
1. Creates the shell element once (singleton)
2. On each call, clears inner content and inserts the new page element
3. Returns the same shell element — router replaces the outlet, shell persists

This is critical for ribbon/status bar persistence across page navigations.

### Module guard factory

`createModuleGuard()` returns a factory, not a guard directly:

```typescript
const factory = createModuleGuard(authStore, hasModulePermission);
const iotGuard = factory('iot', 'iot:device:view');  // this is the actual guard
```

### Connection state manager

Tracks SSE/WebSocket connection state for the status bar dot indicator. Not coupled to any specific transport — the app sets state from its SSE/WS event handlers:

```typescript
const conn = createConnectionStateManager();
sse.on('_open',  () => conn.setState('connected'));
sse.on('_error', () => conn.setState('reconnecting'));
```

### Permissions — wildcard `*`

`hasPermission()` and `getVisibleOptions()` treat the `'*'` permission as a superadmin wildcard — if the module's permissions array includes `'*'`, all checks return `true` and all options are visible.

### Page height: the mobile shell fills, a desktop page fills only with `fill` (TASK-603)

`BasePage`'s `:host { height: 100% }` resolved in no consumer for months: the desktop shells' `.app-content-inner` is
content-height, and the mobile shell left the consumer's outlet at auto. The user's decision (2026-11-29): a phone screen
is the band, a back-office page is a document. So `BMobileAppShell` gives its slotted outlet `height: 100%`, and a
desktop shell gives the band only while a page with `fill` (getter or attribute) is connected. The page calls the
shell's `claimFillPage` / `releaseFillPage` (the `FillPageHost` interface) from `connectedCallback` /
`disconnectedCallback`, not `onMount`, for the same reason as the tour button. The shell keeps a set and reflects it as
`fill-page`. Do not make the desktop band fill every page: about 160 Symbio pages were laid out content-height. Playground
`backport-smoke` (TASK-603 rows) asserts both sides, and `/?fill=1` shows the three cases.

### Page gutter: the shell sets it, BasePage applies it, a page may override it (TASK-670)

`.base-page { padding: var(--b-page-gutter, 0) }`. `BMobileAppShell` sets `--b-page-gutter` on its host, and it inherits
into the slotted pages. The desktop shells leave it unset because `.app-content-inner` pads their band: a fixed gutter
on BasePage would have doubled it on every Symbio page. **It's a default, not an invariant:** never `!important`. That's
the opposite of the `[hidden]` rule next to it, which looks alike and isn't. Reps carried eleven copies, and the two pages
that forgot one (Today, Settings) had their title 14px off. Playground `backport-smoke` (TASK-670 rows).

### Page tour button: beside the title, wired once in the constructor

`BasePage.tourSteps()` opts a page into a guided tour, and `renderPageHeader()` puts the `?` inside
`.page-title-group` next to the `<h1>`, because help is about the page, not an action on its data (Symbio TASK-677,
Birko.Framework TASK-582). Its click is ONE raw, delegated listener on the shadow root, added in the constructor.
Keep it there: `this.listen` is aborted on every `update()`, so the button goes dead after the first re-render, and
`onMount` is skipped by a subclass that overrides it without `super`. Playground `page-tour-smoke` asserts both.

### Master-detail: the click must land somewhere the reader can see

`BaseSplitPage` selection is only useful if the detail ends up ON SCREEN. Two layouts, two mechanisms —
know which one you are in before changing either:

- **Side by side** — `b-split-panel` sticks the detail COLUMN to the top of the scrolling pane, so it
  stays beside the row that opened it however far down the master the reader has scrolled. Nothing here
  in the Shell; see the Components CLAUDE.md entry for how it earns its travel room.
- **Collapsed** — one column, detail stacked BELOW the whole master, so sticky has nowhere to go.
  `_revealDetail()` scrolls it into view, and its shape is the lesson: **it re-checks with a
  ResizeObserver rather than measuring once.** The card's height is NOT known when the click lands — the
  panel un-hides the column from a MutationObserver, then `onDetailUpdated` overrides fetch sub-entities
  that grow it for a few hundred ms. A single up-front measurement sees a card that briefly fits, skips
  the scroll, and the card grows straight back under the fold. That raced: it reproduced in Playwright
  and not in a hand-driven browser.

Three constants encode judgement, not arbitrary numbers, and are worth reading before tuning:
`DETAIL_VISIBLE_ENOUGH` (0.85 — at 0.5 a real case sat 69% visible and the reveal declined),
`DETAIL_SETTLE_MS`, and the reader gestures that cancel the watch (scrolling is theirs, not ours).

Measure against the **scrolling pane** (`visibleBounds` from `birko-web-core/dom`), never
`window.innerHeight`: the pane starts below the header/ribbon and ends above the status bar, and
viewport maths scores pixels hidden behind that chrome as visible.

## Styles rules

- All values via `--b-*` CSS custom properties — never hardcode `#hex`, `px`, or `rem`
- `BCoreAppShell.styles` contains base CSS (~100 lines): `:host` layout, `.app-brand`, `.brand-name`, `.user-trigger`, `.user-avatar`, `.user-name`, `.app-content`, `.app-content-inner`, `.app-status-bar` skeleton, `.status-dot` variants
- `BAppShell.styles` extends via `super.styles + ...` adding ribbon-specific CSS (~80 lines): `.ribbon-empty`, `.tenant-switcher-wrap`, `.tenant-trigger`, `.search-btn`, `.bell-btn`, `.bell-badge`, `.status-sync`
- Custom subclasses of `BCoreAppShell` (e.g. sidebar shells) follow the same `super.styles + ...` pattern
- The shell uses design tokens from the Birko.Web.Components token system
- Width media queries in `rem`, never `px` — `@media (max-width: 48rem)`. In a media query `rem` resolves
  against the browser default font size (not a `:root` override), so it tracks a reader who scaled their text
  up. Reuse the Components ladder (30 / 40 / 48 / 64rem); the shells sit at `48rem`, matching `b-ribbon`
- **`BasePage.styles` declares `[hidden] { display: none !important }`, and a page must not fight it.** The
  UA's `[hidden]` rule and a class selector have identical specificity (0,1,0) and a page's styles are
  concatenated *after* `super.styles`, so `.field { display: flex }` silently un-hid an element the code
  believed was gone — which shipped a four-week date range recorded as one day, under a green suite that set
  values directly and never asked whether the field was on screen. `!important` rather than a specificity
  bump because a bump only outranks the selectors that exist today (`:host [hidden]` beats `.field` and
  loses again to `.field.active`). To animate something away, drive it from your own class or from
  `visibility` — never by out-ranking the attribute that says the element is gone. `reset.css` in
  Birko.Web.Components carries the light-DOM half; neither sheet reaches the other tree, so both are needed

## What NOT to do

- Do not override `render()` unless appending extra elements (always call `super.render()`)
- Do not create store singletons in this project — this is a library, not an app
- Do not add API calls — this project has no knowledge of any backend endpoints
- Do not import from specific apps (Symbio, etc.) — this project is app-agnostic
- Do not add app-specific i18n keys — the `t()` function is abstract, provided by the app
- Do not override `onUnmount()` without calling `super.onUnmount()`
- Do not override `onMount()` without calling `super.onMount()`

## Adding a new feature to the shell

1. Add a protected method with a sensible default to `BAppShell` (optional override pattern)
2. Use the method's return value in `render()` — hide the feature when the default is returned
3. If the feature needs targeted updates, add a public `refreshXxx()` method
4. Export any new types from the appropriate barrel (`index.ts`)
5. Update README.md with the new method documentation

## Adding a new utility module

1. Create `src/{module}/{name}.ts` — export a factory function, not a singleton
2. Create `src/{module}/index.ts` — barrel export
3. Add to `src/index.ts` — re-export
4. Add to `package.json` exports — `"./{module}": "./src/{module}/index.ts"`
5. Document in README.md

## Reference implementation

See `Symbio.UI/src/shell/app-shell.ts` for a complete implementation (~160 LOC) that:
- Extends `BAppShell` with all required methods
- Subscribes to 6 stores with targeted refreshes
- Adds notifications, tenants, offline sync, SSE connection state
- Appends a conflict modal via `render()` override
