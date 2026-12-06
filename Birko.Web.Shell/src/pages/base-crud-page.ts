import type { ApiClient, ApiResponse } from 'birko-web-core/http';
import { apiErrorMessage } from 'birko-web-core/http';
import { t as globalT, getI18n, escapeHtml } from 'birko-web-core';
import type { TableColumn } from 'birko-web-components/data';
import type { RowAction, ToolbarAction, BDataTable } from 'birko-web-components/data';
import type { BModal } from 'birko-web-components/layout';
import type { BConfirmDialog } from 'birko-web-components/layout';
import type { BForm, FormSchema } from 'birko-web-components/inputs';
import type { BButton } from 'birko-web-components/inputs';
import type { FilterDef } from 'birko-web-components/inputs';
import { toast } from 'birko-web-components/feedback';
import { showFormError } from 'birko-web-components/form-utils';
import { BasePage } from './base-page.js';
import { deepActiveElement } from './focus-utils.js';
import { entityUrl } from './endpoint-utils.js';

// ── BaseCrudPage ────────────────────────────────────────────────────────────

/**
 * Abstract base class for data-driven CRUD pages.
 *
 * Extends `BasePage` with: declarative filter row, data table setup, modal
 * create/edit, delete confirmation, permission checks, and a required-filter
 * empty state.
 *
 * Subclasses choose their content layout:
 * - **`BaseListPage`** — data table with row-level edit/delete actions
 * - **`BaseSplitPage`** — split panel with master table + detail card
 * - **`BaseCrudPage` directly** — custom data layout with built-in CRUD modal
 *
 * ## Minimal subclass
 * ```ts
 * class ItemsPage extends BaseCrudPage<ItemDto> {
 *   protected endpoint = 'api/items';
 *   protected override get entityLabel() { return t('items.title'); }
 *   protected get api() { return api; }
 *   protected get columns() { return [...]; }
 *   protected get formSchema() { return itemFormSchema(); }
 *   protected renderContent() { return `<b-data-table id="table"></b-data-table>`; }
 * }
 * ```
 */
export abstract class BaseCrudPage<T extends Record<string, unknown>> extends BasePage {
  protected _editingId: string | null = null;
  protected _tableReady = false;
  /** Locale the table was last configured/relabelled under (for live i18n switches). */
  private _tableLocale = '';
  private _needsInitialLoad = false;

  // ── Required ──────────────────────────────────────────────────────────────

  /** HTTP client instance (typically the app-level singleton). */
  protected abstract get api(): ApiClient;

  // ── Optional — override to customise ─────────────────────────────────────

  /** REST resource base path, e.g. `'api/products'`. Required for table + CRUD pages. */
  protected declare endpoint?: string;

  /**
   * Base URL for single-entity operations: create (POST `resourceEndpoint`) and {id}-scoped
   * get/update/delete (`resourceEndpoint/{id}`). Defaults to `endpoint` (the list URL). Override
   * ONLY when the list lives at a nested/filtered route but CRUD targets a flat resource — e.g.
   * Contacts: list `api/contact-persons/customer/{customerId}` vs resource `api/contact-persons`.
   */
  protected get resourceEndpoint(): string | undefined { return this.endpoint; }

  /** Column definitions for `<b-data-table>`. Required for pages with a table. */
  protected get columns(): TableColumn[] { return []; }

  /** Form schema for the create/edit modal. Return `null` to disable CRUD. */
  protected get formSchema(): FormSchema | null { return null; }

  /** Form schema for edit mode. Defaults to `formSchema`. */
  protected get editFormSchema(): FormSchema | null { return this.formSchema; }

  /**
   * Human-readable entity name used in titles and toast messages. Default: `'Item'`.
   * When it comes from `t()`, override it as a getter, `protected override get entityLabel() { return t('…'); }`, so
   * it follows a locale switch: a field initialiser runs once, when the page is created, and since v0.3.0 a field no
   * longer compiles (TS2610).
   */
  protected get entityLabel(): string { return this._entityLabel; }
  protected set entityLabel(v: string) { this._entityLabel = v; }
  private _entityLabel = 'Item';

  /** Field used as the row identifier. Default: `'id'`. */
  protected idField = 'id';

  /**
   * Whether a row opens something, so the table puts its rows in the keyboard order and Enter or Space on a row
   * acts like a click (`<b-table clickable-rows>`, TASK-978). The base pages answer it: a split page always (a row
   * opens its detail), a list page when it overrides `onRowClick`. Override only for a page that wires `row-click`
   * itself.
   */
  protected get clickableRows(): boolean { return false; }

  /** Default page size for the data table. */
  protected declare pageSize?: number;

  /**
   * Whether the API returns a flat array the table paginates client-side (`true`), or a server-paged
   * envelope `{ items, totalCount, page, pageSize }` the table pages server-side (`false`).
   *
   * **UNSET by default — auto-detect from the response shape**, which is what `b-data-table`'s own
   * documentation recommends. A bare array is client-paged; an `{ items, totalCount }` envelope is
   * server-paged. Set explicitly (`true`/`false`) only to override that.
   *
   * It used to default to `true` as "the historical default", on the grounds that the table
   * auto-corrects a CAPPED envelope to server paging. It does — but only the *mode*, and only *after*
   * the first response, which was already too late to be correct. With `true`, `b-data-table.load()`
   * suppresses the `page`/`pageSize` query params on that first request, so the SERVER applied its own
   * default page size (`ListQuery.Normalize` → 20) while the table computed `totalPages` from the
   * CLIENT's page size. The two agreed only by coincidence — whenever the user's page-size preference
   * was not 20, every list page in the app showed a first page of the wrong length above a pager with
   * the wrong page count. Measured with 260 rows and a stored page size of 5: page 1 rendered 20 rows
   * under a "52 pages" pager, then page 2 rendered 5. Leaving it unset sends the params from the first
   * request, so the server and the pager never disagree.
   *
   * What is NOT auto-fixed and remains a CONSUMER concern: list SORT. Server paging shows the server's
   * page order, so a list must sort newest-first for a freshly-created row to land on page 1, and
   * create→delete E2E specs that assume the new row is on page 1 must search for it.
   */
  protected flatArray?: boolean;

  /** Show Edit actions. Default: `true`. */
  protected editEnabled = true;

  /** Show Delete actions. Default: `true`. */
  protected deleteEnabled = true;

  /**
   * How a delete is guarded.
   * - `'confirm'` (default): a confirm dialog first, then the delete.
   * - `'undo'`: delete at once, the row leaves the view, and a toast offers Undo, which calls `restoreDeleted`.
   *   Only for entities the backend can genuinely restore (soft delete). Keep `'confirm'` for hard deletes and
   *   for anything touching money or permissions.
   *
   * `'undo'` without a `restoreDeleted` override throws when the page connects: an Undo button that cannot undo
   * is worse than the confirm it replaces.
   */
  protected deleteMode: 'confirm' | 'undo' = 'confirm';

  /** Restore an entity deleted in `deleteMode: 'undo'` (e.g. POST `{resource}/{id}/restore`). Required by that mode. */
  protected restoreDeleted?(id: string): Promise<ApiResponse>;

  /** Modal size — passed to `<b-modal size="...">`. `'full'` fills the viewport in both axes. */
  protected declare modalSize?: 'sm' | 'lg' | 'xl' | 'xxl' | 'full';

  /** Permission key required to see the create button. `undefined` = always visible. */
  protected declare createPermission?: string;

  /** Permission key for edit actions. */
  protected declare editPermission?: string;

  /** Permission key for delete actions. */
  protected declare deletePermission?: string;

  /**
   * Permission checker — override to integrate with your auth store.
   * Default: always returns `true`.
   */
  protected hasPermission(_permission: string): boolean { return true; }

  // ── Filter area (config-based) ────────────────────────────────────────────

  /**
   * Declarative filter definitions.
   *
   * Return an array of `FilterDef` objects. The base class renders the controls,
   * populates select options, wires change events, and auto-collects values
   * into `table.setFilters()` as query params.
   *
   * Override this getter to define page-specific filters.
   * Use `local: true` for cascade-only or path-parameter filters.
   *
   * ```ts
   * protected get filterDefs(): FilterDef[] {
   *   return [
   *     { name: 'status', type: 'select', placeholder: 'All statuses',
   *       options: [{ value: 'active', label: 'Active' }, { value: 'draft', label: 'Draft' }] },
   *   ];
   * }
   * ```
   */
  protected get filterDefs(): FilterDef[] { return []; }

  /**
   * Custom filter HTML appended after config-based filters.
   * Prefer `filterDefs` for standard controls. Use this only for truly custom widgets.
   * Named elements (`[name]`) are auto-collected into `table.setFilters()`.
   */
  protected renderFilters(): string { return ''; }

  /**
   * Whether the required filter selection has been made.
   * When `false`, content is replaced with a `<b-empty>` placeholder.
   * Default: `true` (no required filter).
   */
  protected get requiredFilterSet(): boolean { return true; }

  /**
   * Message shown when `requiredFilterSet` is `false`.
   * Default: `'Select a filter to continue'`.
   */
  protected get emptyFilterMessage(): string { return 'Select a filter to continue'; }

  /**
   * What the page shows instead of its content while `requiredFilterSet` is false. Default: a card with a
   * <b-empty> carrying `emptyFilterMessage`. Override to offer an action, e.g. a link that creates the missing
   * prerequisite (b-empty renders its slot below the message).
   */
  protected renderEmptyFilter(): string {
    return `<b-card><b-empty message="${this.emptyFilterMessage}"></b-empty></b-card>`;
  }

  /**
   * Hint shown as a tooltip on the create button while it is disabled because
   * `requiredFilterSet` is `false` (i.e. a prerequisite selection/page is missing).
   * Defaults to `emptyFilterMessage`; override for button-specific wording.
   */
  protected get createDisabledHint(): string { return this.emptyFilterMessage; }

  /**
   * Called when any filter value changes.
   *
   * Override for cascading logic (update dependent filter options, change endpoint, etc.).
   * The default implementation calls `_collectAndApplyFilters()` which sends non-local
   * filter values to `table.setFilters()` and triggers a reload.
   *
   * For cascade-only filters, handle the cascade and call `this.update()` — do **not**
   * call `super.onFilterChange()` (this avoids a premature table reload).
   * The table will reload when the downstream filter triggers its own change.
   */
  protected onFilterChange(_name: string, _value: string | null): void {
    this._collectAndApplyFilters();
  }

  // ── CRUD helpers ──────────────────────────────────────────────────────────

  /**
   * Map a loaded API entity to form field values before populating the edit modal.
   * Default: identity pass-through.
   */
  protected mapToForm(item: T): Record<string, unknown> {
    return item as Record<string, unknown>;
  }

  /**
   * Map form values to the request body before POST/PUT.
   * Return `null` to abort the save (e.g. custom validation failed).
   * Default: identity pass-through.
   */
  protected mapFromForm(data: Record<string, unknown>, _isEdit: boolean): Record<string, unknown> | null {
    return data;
  }

  /**
   * Render the modal body HTML.
   * Default: `<b-form id="form"></b-form>`.
   * Override to add custom components alongside or instead of the form.
   * **Must** include a `<b-form id="form">` if the default save flow is used.
   */
  protected renderModalBody(): string {
    return '<b-form id="form"></b-form>';
  }

  /**
   * Called after the form/modal is ready — on both create (entity = null)
   * and edit (entity = loaded data, form values already set).
   */
  protected onFormReady(_form: BForm, _entity: T | null): void {}

  /**
   * Called after a successful create or edit, before the table reloads.
   * Use for post-save side effects (e.g. tag association, file upload).
   */
  protected async afterSave(_savedEntity: T, _isEdit: boolean): Promise<void> {}

  /** Called after a successful create. */
  protected onCreateSuccess?(_item: T): void;

  /** Called after a successful edit. */
  protected onEditSuccess?(_item: T): void;

  /** Called after a successful delete. */
  protected onDeleteSuccess?(_id: string): void;

  /**
   * Extra toolbar actions rendered in the page header after the "New" button.
   */
  protected get extraToolbarActions(): ToolbarAction[] { return []; }

  /** Handle toolbar action button clicks. */
  protected onToolbarAction(_action: string): void {}

  /**
   * Translation function — delegates to the global i18n singleton.
   *
   * Resolution order:
   *   1. `birko-web-core` global `t(key)` (reads the current I18n instance)
   *   2. English defaults below (matches pre-global-i18n behaviour)
   *
   * `{entity}` is auto-interpolated with `this.entityLabel` so bundle entries
   * like `"bws.common.new": "Nový {entity}"` produce `"Nový Account"`.
   *
   * Subclasses may still override to inject custom per-page translations.
   */
  protected t(key: string, params?: Record<string, string | number>): string {
    const defaults: Record<string, string> = {
      'bws.common.new':           'New {entity}',
      'bws.common.edit':          'Edit {entity}',
      'bws.common.delete':        'Delete',
      'bws.common.save':          'Save',
      'bws.common.cancel':        'Cancel',
      'bws.common.close':         'Close',
      'bws.common.confirmDelete': 'Delete this {entity}? This cannot be undone.',
      'bws.common.saved':         '{entity} saved',
      'bws.common.deleted':       '{entity} deleted',
      'bws.common.restored':      '{entity} restored',
      'bws.common.loadError':     'Failed to load data',
      'bws.pagination.items':     'items',
      'bws.pagination.page':      'Page',
      'bws.pagination.of':        'of',
      'bws.pagination.perPage':   '/ page',
      'bws.pagination.prev':      'Previous page',
      'bws.pagination.next':      'Next page',
      'bws.pagination.pageSize':  'Page size',
    };
    const mergedParams = { entity: this.entityLabel, ...params };
    return globalT(key, mergedParams, defaults[key] ?? key);
  }

  /**
   * Get translated pagination labels.
   * Uses the translation function; returns English defaults if not overridden.
   */
  protected _getPaginationLabels() {
    return {
      // A function of the count, so a bundle may give `bws.pagination.items` plural forms ({ one, few, many, other }).
      items: (count: number) =>
        globalT('bws.pagination.items', { entity: this.entityLabel, count }, count === 1 ? 'item' : 'items'),
      page: this.t('bws.pagination.page'),
      of: this.t('bws.pagination.of'),
      perPage: this.t('bws.pagination.perPage'),
      prev: this.t('bws.pagination.prev'),
      next: this.t('bws.pagination.next'),
      pageSize: this.t('bws.pagination.pageSize'),
    };
  }

  // ── Styles ────────────────────────────────────────────────────────────────

  static override get styles(): string {
    return BasePage.styles + `
      .filter-row {
        display: flex; align-items: center; gap: var(--b-space-md, 0.75rem);
        margin-bottom: var(--b-space-lg, 1.25rem);
        flex-wrap: wrap;
      }
      .filter-row b-select { flex: 1; max-width: var(--b-filter-chip-width-xl, 24rem); }
      .filter-row b-input { flex: 1; max-width: var(--b-filter-chip-width-xl, 24rem); }
      .filter-row b-search-input { flex: 0 1 var(--b-filter-chip-width-lg, 16rem); margin-left: auto; }
      .filter-row b-button { flex: 0 0 auto; }
      .filter-row b-date-picker { flex: 0 1 var(--b-filter-chip-width, 12rem); }
      .filter-row b-datetime-picker { flex: 0 1 var(--b-filter-chip-width-lg, 16rem); }
      .filter-row b-multi-select { flex: 1; max-width: var(--b-filter-chip-width-xl, 24rem); }
      .filter-row b-tag-input { flex: 1; max-width: var(--b-filter-chip-width-xl, 24rem); }
      .filter-row b-segmented { flex: 0 0 auto; }
      .filter-row b-switch { flex: 0 0 auto; }
      .filter-row .filter-range {
        display: inline-flex; align-items: center; gap: var(--b-space-xs, 0.25rem);
        flex: 0 1 auto;
      }
      .filter-row .filter-range b-input,
      .filter-row .filter-range b-date-picker {
        flex: 0 1 var(--b-filter-chip-width, 12rem);
        max-width: var(--b-filter-chip-width, 12rem);
      }
      .filter-range-sep { color: var(--b-text-muted); }
      .detail-actions {
        display: flex; gap: var(--b-space-sm); flex-wrap: wrap;
        margin-top: var(--b-space-md);
      }
      .detail-subtitle { font-size: var(--b-text-sm); color: var(--b-text-muted); }
      .info-grid {
        display: grid; grid-template-columns: auto 1fr;
        gap: var(--b-space-xs) var(--b-space-lg);
        font-size: var(--b-text-sm); margin-bottom: var(--b-space-lg);
      }
      .info-label { color: var(--b-text-muted); white-space: nowrap; }
      .info-value { color: var(--b-text); }
      /* Sub-entity list styles */
      .section-header {
        display: flex; justify-content: space-between; align-items: center;
        padding: var(--b-space-md) 0; border-bottom: 1px solid var(--b-border);
        margin-bottom: var(--b-space-md);
      }
      .section-title {
        font-size: var(--b-text-base); font-weight: var(--b-font-weight-semibold);
        color: var(--b-text);
      }
      .sub-row {
        display: flex; align-items: center; gap: var(--b-space-md);
        padding: var(--b-space-sm) var(--b-space-md);
        background: var(--b-surface); border: 1px solid var(--b-border);
        border-radius: var(--b-radius-md); font-size: var(--b-text-sm);
        transition: border-color var(--b-transition, 150ms ease), box-shadow var(--b-transition, 150ms ease);
      }
      .sub-row:hover { border-color: var(--b-border-hover); }
      .sub-info { flex: 1; min-width: 0; }
      .sub-info > strong { font-weight: var(--b-font-weight-medium); color: var(--b-text); }
      .sub-meta {
        color: var(--b-text-muted); font-size: var(--b-text-xs);
        margin-top: var(--b-space-2xs, 0.125rem); display: flex; gap: var(--b-space-sm);
        align-items: center; flex-wrap: wrap;
      }
      .sub-actions { display: flex; gap: var(--b-space-xs); align-items: center; flex-shrink: 0; }
      .sub-row.reply-row {
        margin-left: var(--b-space-lg); background: var(--b-surface-alt);
        border-left: 2px solid var(--b-border);
      }
      .add-row {
        display: flex; justify-content: flex-end; padding: var(--b-space-md) 0;
        margin-top: var(--b-space-sm); border-top: 1px solid var(--b-border);
      }
      .comment-body { white-space: pre-wrap; color: var(--b-text); }
      .comment-system { font-style: italic; color: var(--b-text-muted); }
    `;
  }

  // ── Page header ───────────────────────────────────────────────────────────

  /**
   * The create / edit modal's title, rendered from state rather than set once when it opens, so a locale switch
   * relabels it and the page's re-render does not blank it (TASK-801).
   */
  protected get modalTitle(): string {
    return this.t(this._editingId !== null ? 'bws.common.edit' : 'bws.common.new');
  }

  /** Page title defaults to entityLabel. */
  protected override get pageTitle(): string { return this.entityLabel; }
  protected override set pageTitle(_v: string) { /* entityLabel is the source of truth */ }

  protected override renderHeaderActions(): string {
    const hasCrud = this.formSchema !== null;
    const canCreate = hasCrud && (!this.createPermission || this.hasPermission(this.createPermission));
    const disabled = !this.requiredFilterSet ? ' disabled' : '';

    let html = '';
    for (const a of this.extraToolbarActions) {
      html += `<b-button variant="${a.variant ?? 'secondary'}" class="toolbar-action" data-action="${a.id}">${a.icon ?? ''}${a.label}</b-button>`;
    }
    if (canCreate) {
      const btn = `<b-button variant="primary" id="btn-create"${disabled}>${this.t('bws.common.new')}</b-button>`;
      html += disabled
        ? `<b-tooltip text="${this.createDisabledHint}" position="bottom">${btn}</b-tooltip>`
        : btn;
    }
    return html;
  }

  // ── Filter row rendering ─────────────────────────────────────────────────

  /**
   * Render the complete filter row from `filterDefs`, search, and `renderFilters()`.
   * Called by `render()`. Override for completely custom filter layout.
   */
  protected renderFilterRow(): string {
    const defs = this.filterDefs;

    let html = '';

    for (const f of defs) {
      const id = `filter-${f.name}`;
      const dis = f.disabled ? ' disabled' : '';
      const minAttr = f.min != null ? ` min="${f.min}"` : '';
      const maxAttr = f.max != null ? ` max="${f.max}"` : '';
      const stepAttr = f.step != null ? ` step="${f.step}"` : '';
      switch (f.type) {
        case 'select':
        case 'async-select':
          html += `<b-select id="${id}" name="${f.name}" placeholder="${f.placeholder ?? ''}"${(f.searchable || f.type === 'async-select') ? ' searchable' : ''}${f.clearable ? ' clearable' : ''}${dis}></b-select>`;
          break;
        case 'search':
          html += `<b-search-input id="${id}" name="${f.name}" placeholder="${f.placeholder ?? 'Search...'}" debounce="300"></b-search-input>`;
          break;
        case 'text':
          html += `<b-input id="${id}" name="${f.name}" placeholder="${f.placeholder ?? ''}"${dis}></b-input>`;
          break;
        case 'number':
          html += `<b-input id="${id}" name="${f.name}" type="number" placeholder="${f.placeholder ?? ''}"${minAttr}${maxAttr}${stepAttr}${dis}></b-input>`;
          break;
        case 'date':
          html += `<b-date-picker id="${id}" name="${f.name}" placeholder="${f.placeholder ?? ''}"${dis}></b-date-picker>`;
          break;
        case 'datetime':
          html += `<b-datetime-picker id="${id}" name="${f.name}" placeholder="${f.placeholder ?? ''}"${dis}></b-datetime-picker>`;
          break;
        case 'switch':
          html += `<b-switch id="${id}" name="${f.name}"${f.label ? ` label="${f.label}"` : ''}${dis}></b-switch>`;
          break;
        case 'multi-select':
          html += `<b-multi-select id="${id}" name="${f.name}" placeholder="${f.placeholder ?? ''}"${f.searchable ? ' searchable' : ''}${dis}></b-multi-select>`;
          break;
        case 'tags':
          html += `<b-tag-input id="${id}" name="${f.name}" placeholder="${f.placeholder ?? ''}"${dis}></b-tag-input>`;
          break;
        case 'segmented':
          html += `<b-segmented id="${id}" name="${f.name}"${dis}></b-segmented>`;
          break;
        case 'date-range': {
          const nFrom = f.nameFrom ?? `${f.name}From`;
          const nTo = f.nameTo ?? `${f.name}To`;
          html += `<div class="filter-range" id="${id}">`
            + `<b-date-picker name="${nFrom}" placeholder="${f.placeholder ?? ''}"${dis}></b-date-picker>`
            + `<span class="filter-range-sep">–</span>`
            + `<b-date-picker name="${nTo}" placeholder="${f.placeholderTo ?? ''}"${dis}></b-date-picker>`
            + `</div>`;
          break;
        }
        case 'range': {
          const nMin = f.nameMin ?? `${f.name}Min`;
          const nMax = f.nameMax ?? `${f.name}Max`;
          html += `<div class="filter-range" id="${id}">`
            + `<b-input name="${nMin}" type="number" placeholder="${f.placeholder ?? ''}"${minAttr}${maxAttr}${stepAttr}${dis}></b-input>`
            + `<span class="filter-range-sep">–</span>`
            + `<b-input name="${nMax}" type="number" placeholder="${f.placeholderTo ?? ''}"${minAttr}${maxAttr}${stepAttr}${dis}></b-input>`
            + `</div>`;
          break;
        }
      }
    }

    // Append legacy/custom HTML filters
    html += this.renderFilters();

    return html ? `<div class="filter-row">${html}</div>` : '';
  }

  // ── Template ──────────────────────────────────────────────────────────────

  override render(): string {
    const hasCrud = this.formSchema !== null;
    const sizeAttr = this.modalSize ? ` size="${this.modalSize}"` : '';

    return `
      <div class="base-page">
        ${this.renderPageHeader()}
        ${this.renderFilterRow()}
        ${this.requiredFilterSet ? this.renderContent() : this.renderEmptyFilter()}
        ${hasCrud ? `
          <b-modal id="modal" heading="${escapeHtml(this.modalTitle)}"${sizeAttr}>
            ${this.renderModalBody()}
            <div slot="footer">
              <b-button id="btn-cancel" variant="ghost">${this.t('bws.common.cancel')}</b-button>
              <b-button id="btn-save" variant="primary">${this.t('bws.common.save')}</b-button>
            </div>
          </b-modal>
          <b-confirm-dialog id="confirm" message="${this.t('bws.common.confirmDelete')}"></b-confirm-dialog>
        ` : ''}
      </div>
    `;
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  override connectedCallback(): Promise<void> {
    // Here and not in the constructor: a subclass's field initialisers have not run yet when the base constructor does.
    if (this.deleteMode === 'undo' && typeof this.restoreDeleted !== 'function') {
      throw new Error(`${this.constructor.name}: deleteMode 'undo' needs a restoreDeleted(id) override — `
        + `without one the Undo could not undo. Implement it, or keep deleteMode 'confirm'.`);
    }
    return super.connectedCallback();
  }

  protected onMount(): void {
    this._setupTable();
  }

  protected onUpdated(): void {
    // Retry table setup if it wasn't ready on mount (e.g. requiredFilterSet was false)
    if (!this._tableReady) this._setupTable();
    else this._relabelTableIfLocaleChanged();
    this._applyFilterDefs();
    this._wireCrudEvents();
    this._wireFilterRow();

    // Initial load: runs once after setup + filter defs are applied
    if (this._needsInitialLoad) {
      this._needsInitialLoad = false;
      this._collectAndApplyFilters();
    }
  }

  // ── Table setup ────────────────────────────────────────────────────────────

  /**
   * Build row actions for the data table.
   * Override in subclasses to add edit/delete or custom actions.
   * Default: empty (subclasses like BaseListPage add edit/delete).
   */
  protected _getRowActions(): RowAction[] {
    return [];
  }

  /**
   * Configure the data table. Single implementation — subclasses customise via `_getRowActions()`.
   * The initial data load is deferred until `onUpdated()` applies filter defs.
   */
  protected _setupTable(): void {
    if (this._tableReady || !this.endpoint) return;

    const table = this.$<BDataTable>('#table');
    if (!table) return;

    this._tableReady = true;
    this._needsInitialLoad = true;
    this._tableLocale = getI18n().locale;
    const rowActions = this._getRowActions();

    table.setConfig({
      endpoint: this.endpoint,
      apiClient: this.api,
      columns: this.columns,
      pageSize: this.pageSize,
      flatArray: this.flatArray,
      rowActions: rowActions.length ? rowActions : undefined,
      idField: this.idField,
      clickableRows: this.clickableRows,
      paginationLabels: this._getPaginationLabels(),
    });
  }

  /**
   * Re-localize the table after a language switch. The page itself re-renders on
   * a locale change (global i18n broadcast soft-updates document-rooted
   * components), but the table config is pushed only once in `_setupTable()`, so
   * its columns/row-actions/pagination labels would otherwise stay in the old
   * language. `relabel()` refreshes them in place — no data refetch, no loss of
   * filters or selection.
   */
  protected _relabelTableIfLocaleChanged(): void {
    const locale = getI18n().locale;
    if (locale === this._tableLocale) return;
    this._tableLocale = locale;
    const table = this.$<BDataTable>('#table');
    if (!table) return;
    const rowActions = this._getRowActions();
    table.relabel({
      columns: this.columns,
      rowActions: rowActions.length ? rowActions : undefined,
      paginationLabels: this._getPaginationLabels(),
    });
  }

  // ── Filter wiring ─────────────────────────────────────────────────────────

  /**
   * Apply filter definitions to the DOM: set select options, values, and disabled state.
   * Called on every `onUpdated()` so changes in `filterDefs` (e.g. updated options
   * after a cascade) are reflected immediately.
   */
  protected _applyFilterDefs(): void {
    for (const f of this.filterDefs) {
      const el = this.$(`#filter-${f.name}`) as any;
      if (!el) continue;

      // Disabled state for control-bearing types (compound types skip — children handle this)
      if (f.type !== 'date-range' && f.type !== 'range') {
        if (f.disabled) el.setAttribute('disabled', '');
        else el.removeAttribute('disabled');
      }

      if (f.type === 'select' || f.type === 'multi-select' || f.type === 'segmented' || f.type === 'async-select') {
        if (f.options && el.setOptions) el.setOptions(f.options);
      }

      if (f.type === 'async-select' && f.optionsLoader && !el.__loaderWired) {
        el.__loaderWired = true;
        // Initial load
        Promise.resolve(f.optionsLoader('')).then(opts => el.setOptions?.(opts));
        // Search: debounced typeahead reload
        let timer: ReturnType<typeof setTimeout> | undefined;
        let seq = 0;
        el.addEventListener('search', (e: Event) => {
          const q = (e as CustomEvent).detail?.query ?? '';
          clearTimeout(timer);
          const my = ++seq;
          timer = setTimeout(async () => {
            const opts = await f.optionsLoader!(q);
            if (my === seq) el.setOptions?.(opts);
          }, 300);
        });
      }

      if (f.type === 'switch') {
        if (f.value === 'true') el.setAttribute('checked', '');
        else if (f.value === 'false') el.removeAttribute('checked');
        continue;
      }

      // Multi-select / tags initial values: CSV
      if (f.type === 'multi-select') {
        if (f.value != null && el.setSelected) el.setSelected(f.value ? f.value.split(',') : []);
        continue;
      }
      if (f.type === 'tags') {
        if (f.value != null && el.setTags) el.setTags(f.value ? f.value.split(',') : []);
        continue;
      }

      // Compound types: split value on '..' if provided ("from..to" / "min..max")
      if (f.type === 'date-range' || f.type === 'range') {
        if (f.value != null) {
          const [a, b] = f.value.split('..');
          const nA = f.type === 'date-range' ? (f.nameFrom ?? `${f.name}From`) : (f.nameMin ?? `${f.name}Min`);
          const nB = f.type === 'date-range' ? (f.nameTo ?? `${f.name}To`) : (f.nameMax ?? `${f.name}Max`);
          const elA = el.querySelector?.(`[name="${nA}"]`);
          const elB = el.querySelector?.(`[name="${nB}"]`);
          if (elA && a != null) elA.setAttribute('value', a);
          if (elB && b != null) elB.setAttribute('value', b);
        }
        continue;
      }

      // Single-value controls
      if (f.value != null) {
        el.setAttribute('value', f.value);
      }
    }
  }

  /**
   * Wire change events on all filter controls in the filter row.
   * Each change calls `onFilterChange()`, which by default triggers
   * `_collectAndApplyFilters()` → `table.setFilters()` → reload.
   */
  protected _wireFilterRow(): void {
    const filterRow = this.$<HTMLElement>('.filter-row');
    if (!filterRow) return;

    // b-search-input: 'search' event (already debounced internally)
    filterRow.querySelectorAll<HTMLElement>('b-search-input[name]').forEach(el => {
      this.listen(el, 'search', ((e: CustomEvent) => {
        this.onFilterChange(el.getAttribute('name')!, e.detail?.value || null);
      }) as EventListener);
    });

    // b-select: 'change' event (immediate)
    filterRow.querySelectorAll<HTMLElement>('b-select[name]').forEach(el => {
      this.listen(el as EventTarget, 'change', ((e: CustomEvent) => {
        this.onFilterChange(el.getAttribute('name')!, e.detail?.value || null);
      }) as EventListener);
    });

    // b-input: debounced 'input' event
    let inputTimer: ReturnType<typeof setTimeout> | undefined;
    filterRow.querySelectorAll<HTMLElement>('b-input[name]').forEach(el => {
      this.listen(el, 'input', () => {
        clearTimeout(inputTimer);
        inputTimer = setTimeout(() => {
          this.onFilterChange(el.getAttribute('name')!, (el as any).value || null);
        }, 300);
      });
    });

    // b-date-picker: 'change' event (immediate)
    filterRow.querySelectorAll<HTMLElement>('b-date-picker[name]').forEach(el => {
      this.listen(el as EventTarget, 'change', ((e: CustomEvent) => {
        this.onFilterChange(el.getAttribute('name')!, e.detail?.value || null);
      }) as EventListener);
    });

    // b-switch: 'change' event (immediate). Sends 'true' when on, null when off.
    filterRow.querySelectorAll<HTMLElement>('b-switch[name]').forEach(el => {
      this.listen(el as EventTarget, 'change', ((e: CustomEvent) => {
        const checked = e.detail?.checked === true;
        this.onFilterChange(el.getAttribute('name')!, checked ? 'true' : null);
      }) as EventListener);
    });

    // b-datetime-picker: 'change' event (immediate)
    filterRow.querySelectorAll<HTMLElement>('b-datetime-picker[name]').forEach(el => {
      this.listen(el as EventTarget, 'change', ((e: CustomEvent) => {
        this.onFilterChange(el.getAttribute('name')!, e.detail?.value || null);
      }) as EventListener);
    });

    // b-multi-select: 'change' with values[] → CSV
    filterRow.querySelectorAll<HTMLElement>('b-multi-select[name]').forEach(el => {
      this.listen(el as EventTarget, 'change', ((e: CustomEvent) => {
        const values: string[] = e.detail?.values ?? [];
        this.onFilterChange(el.getAttribute('name')!, values.length ? values.join(',') : null);
      }) as EventListener);
    });

    // b-tag-input: 'change' with tags[] → CSV
    filterRow.querySelectorAll<HTMLElement>('b-tag-input[name]').forEach(el => {
      this.listen(el as EventTarget, 'change', ((e: CustomEvent) => {
        const tags: string[] = e.detail?.tags ?? [];
        this.onFilterChange(el.getAttribute('name')!, tags.length ? tags.join(',') : null);
      }) as EventListener);
    });

    // b-segmented: 'change' event (immediate)
    filterRow.querySelectorAll<HTMLElement>('b-segmented[name]').forEach(el => {
      this.listen(el as EventTarget, 'change', ((e: CustomEvent) => {
        this.onFilterChange(el.getAttribute('name')!, e.detail?.value || null);
      }) as EventListener);
    });

    // Native select (legacy renderFilters): 'change' event
    filterRow.querySelectorAll<HTMLSelectElement>('select[name]').forEach(el => {
      this.listen(el, 'change', () => {
        this.onFilterChange(el.name, el.value || null);
      });
    });
  }

  /**
   * Collect non-local filter values from the filter row and pass to `table.setFilters()`.
   * Called by the default `onFilterChange()` and during initial table setup.
   */
  protected _collectAndApplyFilters(): void {
    const table = this.$<BDataTable>('#table');
    if (!table) return;

    const filterRow = this.$<HTMLElement>('.filter-row');
    const params: Record<string, string> = {};
    const localNames = new Set<string>();
    for (const f of this.filterDefs) {
      if (!f.local) continue;
      localNames.add(f.name);
      if (f.type === 'date-range') {
        localNames.add(f.nameFrom ?? `${f.name}From`);
        localNames.add(f.nameTo ?? `${f.name}To`);
      } else if (f.type === 'range') {
        localNames.add(f.nameMin ?? `${f.name}Min`);
        localNames.add(f.nameMax ?? `${f.name}Max`);
      }
    }

    if (filterRow) {
      filterRow.querySelectorAll<HTMLElement>('[name]').forEach(el => {
        const name = el.getAttribute('name')!;
        if (localNames.has(name)) return; // Skip local-only filters
        const tag = el.tagName.toLowerCase();
        // Switches/checkboxes return 'true'/'false' strings — only send when truly on
        if (tag === 'b-switch' || tag === 'b-checkbox') {
          if ((el as any).checked) params[name] = 'true';
          return;
        }
        const value = (el as any).value ?? '';
        if (value) params[name] = value;
      });
    }

    table.setFilters(params);
  }

  // ── Event wiring ──────────────────────────────────────────────────────────

  private _wireCrudEvents(): void {
    const modal = this.$<BModal>('#modal');
    const saveBtn = this.$<BButton>('#btn-save');
    const cancelBtn = this.$<BButton>('#btn-cancel');
    const createBtn = this.$<HTMLElement>('#btn-create');

    if (createBtn) {
      this.listen(createBtn, 'click', () => this._openCreate());
    }

    if (modal && saveBtn && cancelBtn) {
      this.listen(saveBtn as unknown as EventTarget, 'click', () => this._save());
      this.listen(cancelBtn as unknown as EventTarget, 'click', () => modal.close());
    }

    // Toolbar actions in header
    this.$$<HTMLElement>('.toolbar-action').forEach(btn => {
      this.listen(btn, 'click', () => {
        this.onToolbarAction(btn.dataset.action ?? '');
      });
    });
  }

  // ── CRUD operations ───────────────────────────────────────────────────────

  /** Open the modal in create mode. */
  protected _openCreate(): void {
    const schema = this.formSchema;
    if (!schema) return;
    const modal = this.$<BModal>('#modal');
    const form = this.$<BForm>('#form');
    if (!modal || !form) return;

    this._editingId = null;
    // A factory, so the fields relabel on a locale switch while the modal is open.
    form.setSchema(() => this.formSchema ?? schema);
    form.reset();
    form.clearErrors();
    modal.setAttribute('heading', this.t('bws.common.new'));
    modal.open();
    this.onFormReady(form, null);
  }

  /** Open the modal in edit mode for the given entity ID. */
  protected async _openEdit(id: string): Promise<void> {
    const schema = this.editFormSchema;
    const resource = this.resourceEndpoint;
    if (!schema || !resource) return;
    const modal = this.$<BModal>('#modal');
    const form = this.$<BForm>('#form');
    const saveBtn = this.$<BButton>('#btn-save');
    if (!modal || !form || !saveBtn) return;

    this._editingId = id;
    form.setSchema(() => this.editFormSchema ?? schema);
    modal.setAttribute('heading', this.t('bws.common.edit'));
    saveBtn.setAttribute('loading', '');
    // The modal opens immediately (so the click has feedback) but the FIELDS must not be editable
    // until the pre-fill has landed. Everything below the fetch calls form.reset() + setValues(),
    // which silently discards anything entered in the meantime and then saves the stale value —
    // an edit that reports success and loses the user's change. `loading` on the save button
    // already blocked an early *save*; it never blocked early *typing*.
    // Measured before this guard: ~12% of quick edits (4 in 32) sent the ORIGINAL value.
    form.setAttribute('disabled', '');
    modal.open();

    let resp: Awaited<ReturnType<ApiClient['get']>>;
    try {
      resp = await this.api.get<T>(entityUrl(resource, id));
    } catch {
      toast.error(this.t('bws.common.edit') + ' failed');
      // `#form` is shared with the create flow — leaving it disabled here would break the next
      // Create. Every exit path must re-enable it.
      form.removeAttribute('disabled');
      modal.close();
      return;
    } finally {
      saveBtn.removeAttribute('loading');
    }

    if (!resp.ok) {
      toast.error(apiErrorMessage(resp.data));
      form.removeAttribute('disabled');
      modal.close();
      return;
    }

    form.reset();
    form.clearErrors();
    requestAnimationFrame(() => {
      // Re-enable INSIDE the frame that fills the form, immediately before the values are written:
      // `attributeChangedCallback` → `update()` is synchronous, so this morphs while the form is
      // still empty and cannot clobber what setValues is about to put in. Re-enabling any earlier
      // would leave a live, empty, editable form for a frame — the same defect, just narrower.
      form.removeAttribute('disabled');
      form.setValues(this.mapToForm(resp.data as T));
      this.onFormReady(form, resp.data as T);
    });
  }

  /** Delete the entity: after a confirm dialog, or at once with an Undo toast (`deleteMode: 'undo'`). */
  protected async _confirmDelete(id: string): Promise<void> {
    const resource = this.resourceEndpoint;
    if (!resource) return;
    if (this.deleteMode === 'undo') {
      await this._deleteWithUndo(resource, id);
      return;
    }
    const confirm = this.$<BConfirmDialog>('#confirm');
    if (!confirm) return;

    const confirmed = await confirm.show();
    if (!confirmed) return;

    const resp = await this.api.delete(entityUrl(resource, id));
    if (resp.ok) {
      toast.success(this.t('bws.common.deleted'));
      this.onDeleteSuccess?.(id);
      this._afterDelete(id);
    } else {
      toast.error(apiErrorMessage(resp.data));
    }
  }

  private async _deleteWithUndo(resource: string, id: string): Promise<void> {
    // Read before anything changes: the control that started the delete leaves with its row, so a keyboard
    // user's focus would fall to <body>. Their focus goes to Undo instead. A pointer user's is left alone.
    const fromKeyboard = deepActiveElement()?.matches(':focus-visible') === true;

    const resp = await this.api.delete(entityUrl(resource, id));
    if (!resp.ok) {
      toast.error(apiErrorMessage(resp.data));
      return;
    }
    this.onDeleteSuccess?.(id);
    this._afterDelete(id);

    const item = toast.show(this.t('bws.common.deleted'), 'success', undefined, {
      // Read at the Undo, before the toast that holds focus is replaced (TASK-989).
      action: { onClick: () => this._restore(id, deepActiveElement()?.matches(':focus-visible') === true) },
      // Closed by its × while it holds focus (TASK-974): back to the table, not <body>.
      onFocusLost: () => this._focusTable(),
    });
    if (fromKeyboard) item.focusAction();
  }

  private async _restore(id: string, fromKeyboard = false): Promise<void> {
    let resp: ApiResponse;
    try {
      resp = await this.restoreDeleted!(id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
      return;
    }
    if (!resp.ok) {
      toast.error(apiErrorMessage(resp.data));
      return;
    }
    toast.success(this.t('bws.common.restored'));
    await this._afterRestore(id);
    if (fromKeyboard) await this._focusRestored(id);
  }

  /**
   * After a keyboard Undo the toast that held focus is gone, so focus would fall to <body> (TASK-989). It goes to the
   * restored row; if that row is not shown (another page, filtered out) to the table's tab-stop row; if the table has no
   * focusable rows, or the page has no table, to the page itself, so Tab carries on from the top of the page.
   */
  private async _focusRestored(id: string): Promise<void> {
    const table = this.$<BDataTable>('#table');
    if (table?.focusRow(id)) return;
    // The reload may render its rows a frame later.
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
    if (table?.focusRow(id)) return;
    this._focusTable();
  }

  /**
   * Focus the table's tab-stop row; if the table has no focusable rows, or the page has no table, the page itself, so Tab
   * carries on from the top of the page rather than from <body> (TASK-989, TASK-974).
   */
  private _focusTable(): void {
    if (this.$<BDataTable>('#table')?.focusTabStop()) return;
    if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '-1');
    this.style.outline = 'none';
    this.focus({ preventScroll: true });
  }

  /** Hook called after an Undo restored an entity. Default: reload the table. */
  protected _afterRestore(_id: string): void | Promise<void> {
    return this.reload();
  }

  /** Hook called after a successful delete. Override for subclass-specific cleanup. */
  protected _afterDelete(_id: string): void {
    this.reload();
  }

  /** Save the form (create or edit). */
  protected async _save(): Promise<void> {
    const resource = this.resourceEndpoint;
    if (!resource) return;
    const form = this.$<BForm>('#form');
    const saveBtn = this.$<BButton>('#btn-save');
    const modal = this.$<BModal>('#modal');
    if (!form || !saveBtn || !modal) return;

    const { valid, data } = form.validate();
    if (!valid) return;

    saveBtn.setAttribute('loading', '');

    try {
      const isEdit = this._editingId !== null;
      const body = this.mapFromForm(data, isEdit);
      if (!body) return;

      const resp = isEdit
        ? await this.api.put<T>(entityUrl(resource, this._editingId!), body)
        : await this.api.post<T>(resource, body);

      if (!resp.ok) {
        showFormError(form as Parameters<typeof showFormError>[0], resp.data);
        return;
      }

      await this.afterSave(resp.data, isEdit);

      toast.success(this.t('bws.common.saved'));
      if (isEdit) {
        this.onEditSuccess?.(resp.data);
      } else {
        this.onCreateSuccess?.(resp.data);
      }
      modal.close();
      // Awaited so an async override (e.g. base-split-page re-selecting the detail
      // panel) completes — and surfaces any error — before the finally clears the
      // save button's loading state. A synchronous (void) override awaits to a no-op.
      await this._afterSaveComplete(resp.data, isEdit);
    } finally {
      saveBtn.removeAttribute('loading');
    }
  }

  /**
   * Hook called after save + toast + modal close. Override for subclass-specific reload.
   * Return type is `void | Promise<void>` so an async override can be awaited by the
   * caller; a plain `void` override (the common case) remains valid.
   */
  protected _afterSaveComplete(_entity: T, _isEdit: boolean): void | Promise<void> {
    return this.reload();
  }

  /**
   * Reload the data table. Returns the table's in-flight `load()` so callers can await the refreshed
   * rows — `BDataTable.load()` is `async`, and dropping its promise made every reload fire-and-forget:
   * an override that then awaited something else (see `base-split-page._afterSaveComplete`, which
   * re-selects the detail panel) raced its own table refresh instead of sequencing after it. Resolves
   * immediately when there is no table yet.
   */
  protected reload(): Promise<void> {
    return this.$<BDataTable>('#table')?.load() ?? Promise.resolve();
  }
}
