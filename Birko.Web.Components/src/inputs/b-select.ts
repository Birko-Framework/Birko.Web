import { FormControlComponent, define, escapeHtml, matchesSearch, foldForSearch, t } from 'birko-web-core';
import { formFieldSheet, formControlSheet, comboControlSheet, srOnlySheet } from '../shared-styles';
import { renderField, fieldAria } from './label-hint';
import { clearButton } from './picker-popup';

interface Option {
  value: string;
  label: string;
  group?: string;
}

export class BSelect extends FormControlComponent {
  static get observedAttributes() {
    return ['label', 'name', 'value', 'placeholder', 'error', 'disabled', 'searchable', 'creatable', 'allow-free-text', 'label-no-matches', 'label-create', 'hint', 'description', 'bare', 'no-clear', 'clearable'];
  }

  private _options: Option[] = [];
  private _filter = '';
  private _open = false;
  private _skipNextUpdate = false;
  private _wiredCombo: HTMLElement | null = null;
  /** Index into {@link _navOptions} of the highlighted row, or -1. */
  private _activeIndex = -1;

  static get sharedStyles() {
    return [formFieldSheet, formControlSheet, comboControlSheet, srOnlySheet];
  }

  static get styles() {
    return `
      :host { display: block; position: relative; }
      select { cursor: pointer; }

      /* ── Searchable mode ── */
      .combo { padding: 0; }
      /* No font-size here on purpose (TASK-126). The formControl sheet already sizes every input in this
         shadow root — including a bump to max(16px, ...) under @media (pointer: coarse), because iOS Safari
         zooms the page when it focuses a control under 16px. A local .combo-input rule is a CLASS selector and
         so outranks the sheet's bare element rule *inside that media query too*, which silently opted the
         combobox out of the floor: it measured 12.25px on an iPhone 13 and zoomed the page on every tap, while
         the plain b-input beside it sat correctly at 16px. The chrome below is stripped because the .combo
         container carries the border and background — the TEXT is not this component's to size. */
      .combo-input {
        flex: 1; border: none; outline: none; background: transparent;
        padding: var(--b-space-xs, 0.25rem) var(--b-space-sm, 0.5rem);
        color: var(--b-text);
        min-width: 0;
      }
      .combo-input::placeholder { color: var(--b-text-muted); }
      .combo-arrow {
        padding: 0 var(--b-space-sm, 0.5rem);
        color: var(--b-text-muted); font-size: 0.625rem;
        flex-shrink: 0; cursor: pointer; user-select: none;
      }
      .combo-clear {
        background: none; border: none; cursor: pointer;
        color: var(--b-text-muted); font-size: var(--b-text-sm, 0.8125rem);
        padding: 0 var(--b-space-xs, 0.25rem); line-height: 1;
      }
      .combo-clear:hover { color: var(--b-text); }

      .dropdown {
        display: none;
        position: fixed;
        inset: auto;
        margin: 0;
        z-index: 9999;
        padding: var(--b-space-xs, 0.25rem) 0;
        background: var(--b-bg-elevated);
        border: var(--b-border-width, 1px) solid var(--b-border);
        border-radius: var(--b-radius, 0.375rem);
        box-shadow: var(--b-shadow-md);
        max-height: 12.5rem;
        overflow-y: auto;
      }
      .dropdown.open { display: block; }
      .dropdown:popover-open { display: block; }

      .option {
        padding: var(--b-space-sm, 0.5rem) var(--b-space-md, 0.75rem);
        cursor: pointer; font-size: var(--b-text-sm, 0.8125rem); color: var(--b-text);
        transition: background var(--b-transition, 150ms ease);
      }
      .option:hover, .option.active { background: var(--b-bg-tertiary); }
      .option.selected { color: var(--b-color-primary); font-weight: var(--b-font-weight-medium, 500); }
      .option-create { color: var(--b-color-primary); }
      .option-create:not(:first-child) { border-top: var(--b-border-width, 1px) solid var(--b-border); }
      .no-results {
        padding: var(--b-space-md, 0.75rem);
        text-align: center; color: var(--b-text-muted); font-size: var(--b-text-sm, 0.8125rem);
      }
      .opt-group-label {
        padding: var(--b-space-xs, 0.25rem) var(--b-space-md, 0.75rem);
        font-size: var(--b-text-xs, 0.6875rem);
        font-weight: var(--b-font-weight-semibold, 600);
        color: var(--b-text-muted);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        user-select: none;
      }
      .opt-group:not(:first-child) > .opt-group-label {
        margin-top: var(--b-space-xs, 0.25rem);
        border-top: 1px solid var(--b-border);
        padding-top: var(--b-space-sm, 0.5rem);
      }
    `;
  }

  setOptions(options: Option[]) {
    this._options = options;
    if (this._open) {
      this._refreshOptions();
    } else {
      this.update();
    }
  }

  get value(): string { return this.inputValue; }
  set value(v: string) { this.inputValue = v; }

  get inputValue(): string {
    if (this._isCombo()) {
      return this.attr('value') ?? '';
    }
    return this.$<HTMLSelectElement>('select')?.value ?? this.attr('value') ?? '';
  }

  set inputValue(v: string) {
    if (this._isCombo()) {
      this._selectValue(v);
    } else {
      const select = this.$<HTMLSelectElement>('select');
      if (select) {
        select.value = v;
        if (v) this.setAttribute('value', v);
        else this.removeAttribute('value');
      } else {
        if (v) this.setAttribute('value', v);
        else this.removeAttribute('value');
        this.update();
      }
    }
  }

  render() {
    if (this._isCombo()) return this._renderSearchable();
    return this._renderNative();
  }

  protected onUpdated() {
    if (this._isCombo()) {
      this._wireSearchable();
    } else {
      this._wireNative();
    }
    this.syncFormState();
  }

  /**
   * In searchable mode the inner `.combo-input` holds the selected option's **label**, not the value —
   * mirroring its native validity would report on the wrong string (and it is never `required`). Fall
   * back to the base's generic `required` check, which reads {@link formValue}.
   */
  protected validationSource(): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | undefined {
    if (this._isCombo()) return undefined;
    return super.validationSource();
  }

  /**
   * `creatable` implies the typed combo: a native `<select>` has nowhere to type a new value, so honouring
   * `creatable` without `searchable` any other way would be the silent no-op this attribute used to be.
   */
  private _isCombo(): boolean {
    return this.boolAttr('searchable') || this.boolAttr('creatable');
  }

  /**
   * The text shown for a value. A value outside the options is shown as itself when the control can hold
   * one (`allow-free-text` / `creatable`) — otherwise a form reopened on a created value would look empty.
   */
  private _labelFor(value: string | null): string {
    if (!value) return '';
    return this._options.find(o => o.value === value)?.label
      ?? (this.boolAttr('allow-free-text') || this.boolAttr('creatable') ? value : '');
  }

  protected update(): void {
    if (this._skipNextUpdate) return;
    this._wiredCombo = null;
    super.update();
  }

  // ── Native select ──

  private _renderNative(): string {
    const label = this.attr('label');
    const error = this.attr('error');
    const value = this.attr('value');
    const placeholder = this.attr('placeholder');
    const description = this.attr('description');
    const bare = this.boolAttr('bare');
    const required = this.boolAttr('required');
    // `clearable` keeps the empty option pickable, so a picked value can be taken back (TASK-936); without it the
    // placeholder is a disabled prompt, as a required field wants.
    const clearable = this.boolAttr('clearable');
    const emptyOption = placeholder || clearable
      ? `<option value="" ${clearable ? '' : 'disabled'} ${!value ? 'selected' : ''}>${escapeHtml(placeholder ?? '')}</option>`
      : '';
    return renderField({
      bare,
      uid: this.uid,
      label,
      hint: this.attr('hint'),
      description,
      error,
      required,
      control: `
        <select name="${this.attr('name')}" ${this.boolAttr('disabled') ? 'disabled' : ''}
                ${required ? 'required' : ''} ${fieldAria({ uid: this.uid, error, description, bare, label })}>
          ${emptyOption}
          ${this._renderNativeOptions(value)}
        </select>`,
    });
  }

  private _wireNative() {
    const select = this.$<HTMLSelectElement>('select');
    if (select) {
      // A re-render only toggles each option's `selected` attribute, which a select the user has picked from (its
      // selectedness is dirty) ignores; apply the rendered default as an untouched select would (TASK-924).
      const options = Array.from(select.options);
      const rendered = options.findIndex(o => o.defaultSelected);
      select.selectedIndex = rendered >= 0 ? rendered : options.findIndex(o => !o.disabled);
      this.listen(select, 'change', (e: Event) => {
        const value = (e.target as HTMLSelectElement).value;
        if (value) this.setAttribute('value', value);
        else this.removeAttribute('value');
        this.emit('change', { name: this.attr('name'), value });
        this.syncFormState();
      });
    }
  }

  private _renderNativeOptions(value: string | null): string {
    // Escaped for the same reason as the searchable dropdown's options: option data is routinely user-authored.
    const hasGroups = this._options.some(o => o.group);
    if (!hasGroups) {
      return this._options.map(o => `<option value="${escapeHtml(o.value)}" ${o.value === value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
    }
    let html = '';
    let lastGroup = '';
    for (const o of this._options) {
      const group = o.group ?? '';
      if (group !== lastGroup) {
        if (lastGroup) html += '</optgroup>';
        if (group) html += `<optgroup label="${escapeHtml(group)}">`;
        lastGroup = group;
      }
      html += `<option value="${escapeHtml(o.value)}" ${o.value === value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`;
    }
    if (lastGroup) html += '</optgroup>';
    return html;
  }

  // ── Searchable combo ──

  private _renderSearchable(): string {
    const label = this.attr('label');
    const error = this.attr('error');
    const value = this.attr('value');
    const placeholder = this.label('placeholder', 'bwc.select.placeholder', 'Select...');
    const disabled = this.boolAttr('disabled');
    const selectedLabel = this._labelFor(value);

    // Accent- and case-insensitive: a user typing `pritahy` must find `Príťahy`. A plain lowercase `includes`
    // only matches when the typed accents equal the stored ones, which no one manages on a phone keyboard.
    const filtered = this._filter
      ? this._options.filter(o => matchesSearch(o.label, this._filter))
      : this._options;

    const description = this.attr('description');
    const bare = this.boolAttr('bare');
    const required = this.boolAttr('required');
    return renderField({
      bare,
      uid: this.uid,
      label,
      hint: this.attr('hint'),
      description,
      error,
      required,
      // The `.dropdown` popover belongs to the control, not the chrome — `_openDropdown` resolves it
      // by selector, so it must remain a sibling of `.combo` in bare mode.
      control: `
        <div class="combo combo-container ${error ? 'has-error' : ''} ${disabled ? 'disabled' : ''}">
          <input class="combo-input" type="text"
                 role="combobox" aria-autocomplete="list" aria-expanded="false"
                 aria-controls="${this.uid}-listbox"
                 value="${escapeHtml(this._filter || selectedLabel)}"
                 placeholder="${escapeHtml(value ? selectedLabel : placeholder)}"
                 ${disabled ? 'disabled' : ''}
                 ${fieldAria({ uid: this.uid, error, description, required, bare, label })}
                 autocomplete="off" />
          ${value && !this.boolAttr('no-clear') ? clearButton('combo-clear', t('bwc.common.clear', undefined, 'Clear')) : ''}
          <span class="combo-arrow">&#9660;</span>
        </div>
        <div class="dropdown" popover="manual" id="${this.uid}-listbox" role="listbox"
             ${label ? `aria-label="${escapeHtml(label)}"` : ''}>
          ${this._renderOptionsHtml(filtered, value)}
        </div>
        <div class="sr-only" role="status" aria-live="polite"></div>`,
    });
  }

  private _wireSearchable() {
    const combo = this.$<HTMLElement>('.combo');
    const input = this.$<HTMLInputElement>('.combo-input');
    const dropdown = this.$<HTMLElement>('.dropdown');
    if (!combo || !input || !dropdown) return;
    if (this._wiredCombo === combo) return;
    this._wiredCombo = combo;

    this.listen(combo, 'click', (e: Event) => {
      if ((e.target as HTMLElement).classList.contains('combo-clear')) return;
      if (this._open) this._closeDropdown();
      else this._openDropdown(input, dropdown);
    });

    this.listen(document, 'mousedown', (e: Event) => {
      if (!this._open) return;
      if (e.composedPath().includes(this)) return;
      this._closeDropdown();
    });

    // Focus stays in the input on every path below. Enter and Escape used to `blur()` it, which drops
    // keyboard focus onto <body>: a keyboard or screen-reader user who picked a value was then nowhere.
    this.listen(input, 'keydown', (e: Event) => {
      const ke = e as KeyboardEvent;
      if (ke.key === 'ArrowDown' || ke.key === 'ArrowUp') {
        e.preventDefault();
        if (!this._open) this._openDropdown(input, dropdown);
        this._moveActive(ke.key === 'ArrowDown' ? 1 : -1);
        return;
      }
      // An open list takes the Escape: default prevented and stopped, or an enclosing <dialog> closes with it and
      // discards its form (TASK-819, measured in a b-modal). A closed list lets it through to close the dialog.
      if (ke.key === 'Escape') {
        if (!this._open) return;
        e.preventDefault();
        e.stopPropagation();
        this._closeDropdown();
        return;
      }
      if (ke.key === 'Enter' && this._open && this._activeIndex >= 0) {
        e.preventDefault();
        this._activate(this._navOptions()[this._activeIndex]);
        return;
      }
      // An empty query falls through, so Enter on an untouched field still submits the enclosing b-form.
      if (ke.key === 'Enter' && this.boolAttr('creatable') && !this.boolAttr('allow-free-text') && this._filter.trim()) {
        e.preventDefault();
        this._commitTyped(this._filter.trim());
        return;
      }
      if (ke.key === 'Enter' && this.boolAttr('allow-free-text')) {
        e.preventDefault();
        this._selectValue(input.value.trim());
        return;
      }
      if (ke.key === 'Backspace' && !input.value && this.attr('value')) {
        this._selectValue('');
      }
    });

    this.listen(input, 'input', () => {
      this._filter = input.value;
      if (!this._open) {
        this._open = true;
        this._setExpanded(true);
        this._positionDropdown(dropdown);
        try { (dropdown as any).showPopover?.(); }
        catch { /* already open */ }
        dropdown.classList.add('open');
        dropdown.style.setProperty('display', 'block', 'important');
      }
      this._refreshOptions();
      this.emit('search', { query: this._filter, name: this.attr('name') });
    });

    const clearBtn = this.$('.combo-clear');
    if (clearBtn) {
      this.listen(clearBtn, 'click', () => this._selectValue(''));
    }

    this._wireOptionClicks(dropdown);
  }

  private _openDropdown(input: HTMLInputElement, dropdown: HTMLElement) {
    this._open = true;
    this._setExpanded(true);
    if (this.boolAttr('allow-free-text')) {
      // Preserve whatever's typed / committed so the user can edit it.
      this._filter = input.value;
    } else {
      this._filter = '';
      input.value = '';
      input.placeholder = this._labelFor(this.attr('value')) || this.label('placeholder', 'bwc.select.placeholder', 'Select...');
    }
    this._refreshOptions();
    input.focus();
    this._positionDropdown(dropdown);
    try { (dropdown as any).showPopover?.(); }
    catch { /* already open */ }
    dropdown.classList.add('open');
    dropdown.style.setProperty('display', 'block', 'important');
  }

  private _closeDropdown() {
    if (!this._open) return;
    this._open = false;
    this._setExpanded(false);
    const dropdown = this.$<HTMLElement>('.dropdown');
    try { (dropdown as any)?.hidePopover?.(); }
    catch { /* already closed */ }
    dropdown?.classList.remove('open');
    dropdown?.style.removeProperty('display');
    const input = this.$<HTMLInputElement>('.combo-input');
    if (!input) return;

    if (this.boolAttr('allow-free-text')) {
      // Commit whatever was typed — that IS the value in free-text mode.
      this._selectValue(input.value.trim());
      return;
    }

    const selectedLabel = this._labelFor(this.attr('value'));
    this._filter = '';
    input.value = selectedLabel;
    input.placeholder = selectedLabel || this.label('placeholder', 'bwc.select.placeholder', 'Select...');
  }

  private _positionDropdown(dropdown: HTMLElement) {
    const combo = this.$<HTMLElement>('.combo');
    if (!combo) return;
    const rect = combo.getBoundingClientRect();
    const gap = 4;
    dropdown.style.left = `${rect.left}px`;
    dropdown.style.width = `${rect.width}px`;
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 200 && rect.top > spaceBelow) {
      dropdown.style.top = '';
      dropdown.style.bottom = `${window.innerHeight - rect.top + gap}px`;
    } else {
      dropdown.style.bottom = '';
      dropdown.style.top = `${rect.bottom + gap}px`;
    }
  }

  private _selectValue(val: string) {
    this._filter = '';
    this._open = false;
    this._setExpanded(false);

    const input = this.$<HTMLInputElement>('.combo-input');
    const dropdown = this.$<HTMLElement>('.dropdown');
    const label = this._labelFor(val);

    if (input) {
      input.value = label;
      input.placeholder = label || this.label('placeholder', 'bwc.select.placeholder', 'Select...');
    }
    if (dropdown) {
      try { (dropdown as any).hidePopover?.(); }
      catch { /* already closed */ }
      dropdown.classList.remove('open');
      dropdown.style.removeProperty('display');
    }

    // Update clear button visibility
    const combo = this.$<HTMLElement>('.combo');
    if (combo) {
      const clearBtn = combo.querySelector('.combo-clear');
      if (val && !clearBtn && !this.boolAttr('no-clear')) {
        const arrow = combo.querySelector('.combo-arrow');
        if (arrow) {
          arrow.insertAdjacentHTML('beforebegin', clearButton('combo-clear', t('bwc.common.clear', undefined, 'Clear')));
          combo.querySelector('.combo-clear')?.addEventListener('click', () => this._selectValue(''));
        }
      } else if (!val && clearBtn) {
        clearBtn.remove();
      }
    }

    this._skipNextUpdate = true;
    if (val) this.setAttribute('value', val);
    else this.removeAttribute('value');
    this._skipNextUpdate = false;

    this.emit('change', { name: this.attr('name'), value: val });
    this.syncFormState();
  }

  // ── Creatable ──

  /**
   * The typed value to offer as a new option, or `null` when there is nothing to create: no query, or it
   * already names an option. Matching uses the same accent/case fold as the filter, so `Pritahy` picks the
   * existing `Príťahy` instead of creating a near-duplicate of it.
   */
  private _createCandidate(): string | null {
    if (!this.boolAttr('creatable')) return null;
    const typed = this._filter.trim();
    if (!typed) return null;
    return this._findExisting(typed) ? null : typed;
  }

  private _findExisting(typed: string): Option | undefined {
    const folded = foldForSearch(typed);
    return this._options.find(o => o.value === typed || foldForSearch(o.label) === folded);
  }

  private _createLabel(value: string): string {
    const custom = this.attr('label-create');
    if (custom) return `${custom} \u201C${value}\u201D`;
    return t('bwc.select.create', { value }, 'Create \u201C{value}\u201D');
  }

  /** Enter on a query: an option it names is selected, anything else is created. */
  private _commitTyped(typed: string) {
    const existing = this._findExisting(typed);
    if (existing) this._selectValue(existing.value);
    else this._createValue(typed);
  }

  /**
   * Adds the value as an option and selects it; the new value is reported by the ordinary `change`.
   * No `create` event: nothing needs to veto a single select's new value yet. `b-multi-select` emits a
   * cancelable one because pages substitute server-minted options there. If one is added here, give it
   * the same `{ name, value }` detail. Page listeners filter on `detail.name` (TASK-490).
   */
  private _createValue(value: string) {
    if (!this._options.some(o => o.value === value)) {
      this._options = [...this._options, { value, label: value }];
    }
    this._selectValue(value);
    this._announce(t('bwc.select.created', { value }, 'Created \u201C{value}\u201D'));
  }

  private _announce(text: string) {
    const status = this.$<HTMLElement>('[role="status"]');
    if (status) status.textContent = text;
  }

  // ── Options rendering ──

  private _renderOptionsHtml(options: Option[], selectedValue: string | null): string {
    const candidate = this._createCandidate();
    const createRow = candidate === null ? ''
      : `<div class="option option-create" role="option" aria-selected="false" id="${this.uid}-opt-create"
             data-create-value="${escapeHtml(candidate)}">+ ${escapeHtml(this._createLabel(candidate))}</div>`;
    // A disabled option, not bare text: a listbox child must be an option or a group, and a disabled one is
    // announced but never highlighted by the arrow keys (see _navOptions).
    if (options.length === 0)
      return createRow || `<div class="no-results" role="option" aria-disabled="true" aria-selected="false">${escapeHtml(this.label('label-no-matches', 'bwc.select.noMatches', 'No matches'))}</div>`;

    // Labels and values are escaped: option data routinely comes from user-authored records (a catalogue the
    // user can rename), where a name like `Bench <b>press</b>` would otherwise render as markup and a quote in
    // a value would break out of the data-value attribute.
    let n = 0;
    const opt = (o: Option): string => {
      const selected = o.value === selectedValue;
      return `<div class="option ${selected ? 'selected' : ''}" role="option" id="${this.uid}-opt-${n++}"
                   aria-selected="${selected}" data-value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</div>`;
    };

    const hasGroups = options.some(o => o.group);
    if (!hasGroups) {
      return options.map(o => `
        ${opt(o)}
      `).join('') + createRow;
    }

    // Each named group is a `role="group"` labelled by its header. The header is aria-hidden so it is read
    // as the group's name, not as an extra row between options.
    let html = '';
    let lastGroup = '';
    let g = 0;
    for (const o of options) {
      const group = o.group ?? '';
      if (group !== lastGroup) {
        if (lastGroup) html += '</div>';
        if (group) {
          const gid = `${this.uid}-grp-${g++}`;
          html += `<div class="opt-group" role="group" aria-labelledby="${gid}">`
            + `<div class="opt-group-label" id="${gid}" aria-hidden="true">${escapeHtml(group)}</div>`;
        }
        lastGroup = group;
      }
      html += opt(o);
    }
    if (lastGroup) html += '</div>';
    return html + createRow;
  }

  private _refreshOptions() {
    const dropdown = this.$<HTMLElement>('.dropdown');
    if (!dropdown) return;

    const value = this.attr('value');
    // Same fold as the initial render — the two must agree, or re-filtering on keystroke would disagree with
    // what the first paint showed.
    const filtered = this._filter
      ? this._options.filter(o => matchesSearch(o.label, this._filter))
      : this._options;

    dropdown.innerHTML = this._renderOptionsHtml(filtered, value);
    this._setActive(-1);
    this._wireOptionClicks(dropdown);
    const candidate = this._createCandidate();
    this._announce(candidate === null ? '' : this._createLabel(candidate));
  }

  // ── Combobox state ──

  private _setExpanded(open: boolean) {
    const input = this.$<HTMLInputElement>('.combo-input');
    if (!input) return;
    input.setAttribute('aria-expanded', String(open));
    if (!open) this._setActive(-1);
  }

  /** The rows the arrow keys can land on — options and the create row, never a disabled "No matches". */
  private _navOptions(): HTMLElement[] {
    const dropdown = this.$<HTMLElement>('.dropdown');
    return dropdown ? [...dropdown.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])')] : [];
  }

  private _setActive(index: number) {
    const opts = this._navOptions();
    const input = this.$<HTMLInputElement>('.combo-input');
    opts.forEach(o => o.classList.remove('active'));
    this._activeIndex = index >= 0 && index < opts.length ? index : -1;
    const el = this._activeIndex >= 0 ? opts[this._activeIndex] : null;
    if (!el) { input?.removeAttribute('aria-activedescendant'); return; }
    el.classList.add('active');
    input?.setAttribute('aria-activedescendant', el.id);
    el.scrollIntoView?.({ block: 'nearest' });
  }

  /** From no highlight, ArrowDown starts at the selected option (else the first) and ArrowUp at the last. */
  private _moveActive(delta: 1 | -1) {
    const opts = this._navOptions();
    if (!opts.length) return;
    if (this._activeIndex < 0) {
      const selected = opts.findIndex(o => o.getAttribute('aria-selected') === 'true');
      this._setActive(delta > 0 ? (selected >= 0 ? selected : 0) : opts.length - 1);
      return;
    }
    this._setActive(Math.min(opts.length - 1, Math.max(0, this._activeIndex + delta)));
  }

  private _activate(el: HTMLElement | undefined) {
    if (!el) return;
    if (el.dataset.createValue) this._createValue(el.dataset.createValue);
    else if (el.dataset.value !== undefined) this._selectValue(el.dataset.value);
  }

  private _wireOptionClicks(dropdown: HTMLElement) {
    dropdown.querySelectorAll<HTMLElement>('.option[data-value]').forEach(opt => {
      this.listen(opt, 'click', (e: Event) => {
        e.stopPropagation();
        this._selectValue(opt.dataset.value!);
      });
    });
    const createEl = dropdown.querySelector<HTMLElement>('.option-create');
    if (createEl) {
      this.listen(createEl, 'click', (e: Event) => {
        e.stopPropagation();
        const value = createEl.dataset.createValue;
        if (value) this._createValue(value);
      });
    }
  }
}

define('b-select', BSelect);
