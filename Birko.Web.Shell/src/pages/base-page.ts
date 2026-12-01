import { BaseComponent, escapeHtml, t as globalT } from 'birko-web-core';
import { tour, type TourStep } from 'birko-web-components/layout';

/**
 * What a `fill` page asks of the shell it sits in (TASK-603): `BCoreAppShell` and its subclasses implement it. A shell
 * gives the content band to the pages that claimed it, and stops when the last one releases it.
 */
export interface FillPageHost {
  claimFillPage(page: Element): void;
  releaseFillPage(page: Element): void;
}

/**
 * Abstract base class for all module pages.
 *
 * Provides the minimal page shell: a header with title and optional action
 * buttons, plus a `renderContent()` hook for the page body.
 *
 * Use directly for pages that don't need CRUD, tables, or filters —
 * dashboards, settings screens, POS terminals, maps, etc.
 *
 * For data-driven pages, extend `BaseCrudPage` (or its children
 * `BaseListPage` / `BaseSplitPage`) instead.
 *
 * ## Minimal subclass
 * ```ts
 * class DashboardPage extends BasePage {
 *   protected pageTitle = 'Dashboard';
 *   protected renderContent() {
 *     return `<div class="stats-row">...</div>`;
 *   }
 * }
 * ```
 *
 * ## With custom header actions
 * ```ts
 * class SettingsPage extends BasePage {
 *   protected pageTitle = 'Settings';
 *   protected renderHeaderActions() {
 *     return `<b-button variant="primary" id="save-btn">Save</b-button>`;
 *   }
 *   protected renderContent() { return `<b-form id="form"></b-form>`; }
 * }
 * ```
 *
 * ## With a guided tour
 * ```ts
 * class OrdersPage extends BasePage {
 *   protected pageTitle = 'Orders';
 *   protected tourSteps() {
 *     return [{ target: '.page-title', title: 'Orders', body: 'Every order, newest first.' }];
 *   }
 * }
 * ```
 * The `?` that launches it renders beside the title, never in the action group.
 *
 * ## Height: a page is as tall as its content, unless it fills the band
 * The host is `height: 100%`, which resolves only where the band above it has a height (TASK-603):
 * - **`BMobileAppShell`** gives its slotted outlet the band between the top bar and the bottom nav, so every page there
 *   is the band's height (a phone screen: sticky action rows, chat). Slot one outlet into it.
 * - **The desktop shells** (`BCoreAppShell`, `BSidebarAppShell`, `BAppShell`) leave a page as tall as its content and
 *   scroll the band, as a document. A page that is an app screen (a POS terminal, a board) opts in:
 * ```ts
 * class PosPage extends BasePage {
 *   protected get fill() { return true; }   // or the `fill` attribute on the element
 *   protected renderContent() { return `<div class="body">…</div>`; }
 *   static get styles() { return super.styles + `.body { flex: 1; min-height: 0; overflow: auto; }`; }
 * }
 * ```
 *   The shell then gives that page the band, less what it renders above the slot (a breadcrumb). The page lays out as
 *   a column under its header (`:host([fill])`), and the element that takes the rest says `flex: 1; min-height: 0` and
 *   scrolls itself. The shell is found by walking up from the page, so a page inside a router outlet works too. The
 *   flag is read when the page connects: set the attribute in the markup or before appending, not afterwards.
 */
export abstract class BasePage extends BaseComponent {
  /** The shell this page asked for the band, while it is connected (TASK-603). */
  private _bandOwner: FillPageHost | null = null;

  constructor() {
    super();
    // One raw, delegated listener for the tour button, for the page's whole life. Not `this.listen`: that is
    // aborted on every update(), so the button would go dead after the first re-render. Not onMount: a subclass
    // may override it without calling super. Delegation keeps it working when a morph replaces the button.
    this.shadowRoot?.addEventListener('click', (e: Event) => {
      const el = e.target as Element | null;
      if (!el?.closest?.('[data-b-page-tour]')) return;
      const steps = this.tourSteps();
      if (steps?.length) tour.start(steps, { id: this.tourId, once: false });
    });
  }

  /** Page title shown in the header. Subclasses set via field or getter. */
  protected get pageTitle(): string { return ''; }
  protected set pageTitle(_v: string) {}

  // ── Height ────────────────────────────────────────────────────────────────

  /**
   * `true` for a page that fills the desktop shell's content band instead of growing with its content (TASK-603; see
   * the class doc). The `fill` attribute does the same. On `BMobileAppShell` every page fills, so it changes nothing.
   */
  protected get fill(): boolean { return false; }

  // connectedCallback / disconnectedCallback rather than onMount / onUnmount: a subclass may override those without
  // calling super, and a fill page that never released the band would leave the next page stretched.
  override async connectedCallback(): Promise<void> {
    this._claimBand();
    return super.connectedCallback();
  }

  override disconnectedCallback(): void {
    this._bandOwner?.releaseFillPage(this);
    this._bandOwner = null;
    super.disconnectedCallback();
  }

  private _claimBand(): void {
    if (this._bandOwner || !(this.fill || this.hasAttribute('fill'))) return;
    // Reflected, so the page's own styles (and a consumer's) can key on :host([fill]).
    if (!this.hasAttribute('fill')) this.setAttribute('fill', '');
    for (let n: Node | null = this.parentNode; n; n = n instanceof ShadowRoot ? n.host : n.parentNode) {
      const owner = n as Partial<FillPageHost>;
      if (typeof owner.claimFillPage === 'function' && typeof owner.releaseFillPage === 'function') {
        owner.claimFillPage(this);
        this._bandOwner = owner as FillPageHost;
        return;
      }
    }
  }

  // ── Content ───────────────────────────────────────────────────────────────

  /** Render the main page content. */
  protected renderContent(): string { return ''; }

  // ── Guided tour ───────────────────────────────────────────────────────────

  /**
   * Steps of this page's guided tour. Return `null` (the default) or `[]` for no tour, and no `?` renders.
   * Read again on every launch, so steps that depend on loaded state are current.
   */
  protected tourSteps(): TourStep[] | null { return null; }

  /** Stable id of this page's tour. Defaults to the page's tag name. */
  protected get tourId(): string { return this.localName; }

  /**
   * The `?` that launches the tour, or `''` when the page has none. `renderPageHeader()` places it beside the
   * title; a page that overrides `renderPageHeader()` calls this to keep it. The click is wired by `BasePage`.
   */
  protected renderTourButton(): string {
    if (!this.tourSteps()?.length) return '';
    const label = escapeHtml(globalT('bws.tour.button', undefined, 'Take a tour'));
    return `<b-button variant="ghost" size="sm" class="page-tour-btn" data-b-page-tour title="${label}" aria-label="${label}">?</b-button>`;
  }

  // ── Page header ───────────────────────────────────────────────────────────

  /**
   * Render action buttons for the header (right side).
   * Return empty string for no actions. Override to add custom buttons.
   */
  protected renderHeaderActions(): string { return ''; }

  /**
   * Render the full page header.
   * Override for completely custom headers.
   */
  protected renderPageHeader(): string {
    const actions = this.renderHeaderActions();
    return `
      <header class="page-header">
        <div class="page-title-group">
          <h1 class="page-title">${this.pageTitle ?? ''}</h1>
          ${this.renderTourButton()}
        </div>
        ${actions ? `<div class="header-actions">${actions}</div>` : ''}
      </header>
    `;
  }

  // ── Styles ────────────────────────────────────────────────────────────────

  static get styles(): string {
    return `
      :host { display: block; height: 100%; }
      /* A fill page (TASK-603): the wrapper hands the page's height down as a column, the header keeps its size, and
         the content element that should take the rest says flex: 1; min-height: 0 (and scrolls itself). */
      :host([fill]) .base-page { display: flex; flex-direction: column; height: 100%; min-height: 0; }
      :host([fill]) .page-header { flex-shrink: 0; }
      /* The page gutter (TASK-670): a DEFAULT, not an invariant, so no !important. It pads the header and the content
         alike. The shell decides it: BMobileAppShell sets --b-page-gutter (its band has no padding of its own), and the
         desktop shells leave it unset, because their .app-content-inner already pads the band. A page that wants a
         different gutter, or none (full bleed), writes an ordinary rule: .base-page { padding: 0 } (a page's styles
         come after these, so it wins) or --b-page-gutter: 0 on :host. */
      .base-page { box-sizing: border-box; padding: var(--b-page-gutter, 0); }
      /* hidden means hidden — an invariant, not a default.

         The user-agent's [hidden] { display: none } and a class selector have IDENTICAL specificity (0,1,0),
         and a page's own styles are concatenated AFTER these, so \`.field { display: flex }\` silently wins and
         the element stays on screen while the code believes it is gone. That is not theoretical: it shipped a
         four-week absence recorded as a single day, with a success message, because an end-date field was
         visible while the form thought it was not — and every automated test stayed green, since they set the
         value directly and never asked whether the field should have been on screen at all.

         !important rather than a specificity bump, because a bump only outranks what exists today: :host
         [hidden] (0,2,0) beats \`.field\` but loses again to \`.field.active\`. A page that genuinely needs to
         animate something away should drive that from its own class or from visibility, not by out-ranking
         the attribute that says the thing is gone. */
      [hidden] { display: none !important; }
      .page-header {
        display: flex; align-items: center; justify-content: space-between;
        flex-wrap: wrap; gap: var(--b-space-sm, 0.5rem);
      }
      .page-title-group {
        display: flex; align-items: center; gap: var(--b-space-xs, 0.25rem); min-width: 0;
      }
      .page-title {
        font-size: var(--b-text-2xl, 1.5rem);
        font-weight: var(--b-font-weight-bold, 700);
        color: var(--b-text); margin: 0;
      }
      .header-actions { display: flex; gap: var(--b-space-sm, 0.5rem); }
    `;
  }

  // ── Template ──────────────────────────────────────────────────────────────

  render(): string {
    return `
      <div class="base-page">
        ${this.renderPageHeader()}
        ${this.renderContent()}
      </div>
    `;
  }
}
