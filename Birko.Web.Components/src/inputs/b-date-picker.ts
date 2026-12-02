import { FormControlComponent, define, t } from 'birko-web-core';
import { formFieldSheet, formControlSheet } from '../shared-styles';
import { renderField, fieldAria } from './label-hint';
import { calendarNames } from './calendar-names';
import {
  triggerAria, panelAria, setExpanded, focusIntoPanel, refreshKeepingFocus, returnFocus, clearButton,
  TYPING_GUARD_ATTRS, guardTyping, navAria, dayAria,
} from './picker-popup';

const DAYS_IN_WEEK = 7;

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function firstWeekday(year: number, month: number): number {
  // 0=Mon .. 6=Sun
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function toISO(y: number, m: number, d: number): string {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function parseDate(s: string): { year: number; month: number; day: number } | null {
  if (!s) return null;
  const parts = s.split('-');
  if (parts.length !== 3) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return { year: y, month: m, day: d };
}


/** Global locale defaults — set once via BDatePicker.setLocale(). */
let _globalLocale: { months?: string[]; days?: string[]; today?: string; clear?: string } = {};

export class BDatePicker extends FormControlComponent {

  /** Set global locale for all date pickers (call once on app init). */
  static setLocale(locale: { months?: string[]; days?: string[]; today?: string; clear?: string }) {
    _globalLocale = locale;
  }
  static get observedAttributes() {
    return ['label', 'name', 'value', 'placeholder', 'error', 'disabled', 'required', 'hint',
            'min', 'max', 'native', 'bare', 'description',
            'label-today', 'label-clear', 'label-months', 'label-days'];
  }

  static get sharedStyles() {
    return [formFieldSheet, formControlSheet];
  }

  static get styles() {
    return `
      :host { display: block; position: relative; }

      .dp-wrap { position: relative; }
      /* native mode on iOS: Safari gives input[type=date] its own platform control metrics, and that
         intrinsic width survives the width:100% / box-sizing:border-box that formControlSheet sets — so
         inside a narrow container (a size="sm" b-modal) the field renders wider than its card and spills
         past the border. Reported on the Reps device pass 2026-08-01 in the mark-exception sheet.
         Dropping the native appearance removes the UA metrics and lets the declared width win. Scoped to
         coarse pointers so desktop keeps its calendar affordance, which -webkit-appearance:none would
         otherwise strip. NOT reproducible in Playwright's WebKit: form controls are platform-rendered, so
         desktop WebKit is not a proxy for iOS here — this needs a device to confirm. */
      @media (pointer: coarse) {
        input[type="date"] {
          -webkit-appearance: none; appearance: none;
          min-width: 0; max-width: 100%;
        }
      }
      .dp-input {
        cursor: pointer;
        caret-color: transparent;
      }
      .dp-input:read-only { cursor: pointer; }
      .dp-clear {
        position: absolute;
        right: var(--b-space-sm, 0.5rem);
        top: 50%; transform: translateY(-50%);
        background: none; border: none; cursor: pointer;
        color: var(--b-text-muted); font-size: var(--b-text-base, 0.875rem);
        padding: 0; line-height: 1;
      }
      .dp-clear:hover { color: var(--b-text); }

      .dp-panel {
        display: none;
        position: fixed;
        z-index: 10;
        background: var(--b-bg-elevated);
        border: var(--b-border-width, 1px) solid var(--b-border);
        border-radius: var(--b-radius, 0.375rem);
        box-shadow: var(--b-shadow-md);
        padding: var(--b-space-md, 0.75rem);
        width: var(--b-date-picker-width, 17rem);
        user-select: none;
      }
      .dp-panel.open { display: block; }

      .dp-header {
        display: flex; align-items: center; justify-content: space-between;
        margin-bottom: var(--b-space-sm, 0.5rem);
      }
      .dp-header-label {
        font-size: var(--b-text-sm, 0.8125rem);
        font-weight: var(--b-font-weight-medium, 500);
        color: var(--b-text);
        cursor: pointer;
      }
      .dp-header-label:hover { color: var(--b-color-primary); }
      .dp-nav {
        background: none; border: none; cursor: pointer;
        color: var(--b-text-muted); font-size: var(--b-text-sm, 0.8125rem);
        padding: var(--b-space-2xs, 0.125rem) var(--b-space-xs, 0.25rem);
        border-radius: var(--b-radius, 0.375rem);
        line-height: 1;
      }
      .dp-nav:hover { background: var(--b-bg-tertiary); color: var(--b-text); }

      .dp-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: var(--b-space-3xs, 0.0625rem);
        text-align: center;
      }

      .dp-day-header {
        font-size: var(--b-text-xs, 0.6875rem);
        color: var(--b-text-muted);
        font-weight: var(--b-font-weight-medium, 500);
        padding: var(--b-space-2xs, 0.125rem) 0;
      }

      .dp-day {
        font-size: var(--b-text-sm, 0.8125rem);
        padding: var(--b-space-2xs, 0.125rem);
        border-radius: var(--b-radius, 0.375rem);
        cursor: pointer;
        color: var(--b-text);
        border: none; background: none;
        line-height: 1.75;
      }
      .dp-day:hover { background: var(--b-bg-tertiary); }
      .dp-day.other { color: var(--b-text-muted); opacity: 0.5; }
      .dp-day.today {
        font-weight: var(--b-font-weight-bold, 700);
        color: var(--b-color-primary);
      }
      .dp-day.selected {
        background: var(--b-color-primary);
        color: var(--b-text-on-primary, var(--b-text-inverse));
      }
      .dp-day.selected:hover { background: var(--b-color-primary-hover, var(--b-color-primary)); }
      .dp-day.disabled { opacity: 0.3; cursor: not-allowed; pointer-events: none; }

      .dp-footer {
        display: flex; justify-content: space-between; align-items: center;
        margin-top: var(--b-space-sm, 0.5rem);
        padding-top: var(--b-space-sm, 0.5rem);
        border-top: var(--b-border-width, 1px) solid var(--b-border);
      }
      .dp-footer button {
        background: none; border: none; cursor: pointer;
        font-size: var(--b-text-xs, 0.6875rem);
        color: var(--b-color-primary);
        padding: var(--b-space-2xs, 0.125rem) var(--b-space-xs, 0.25rem);
        border-radius: var(--b-radius, 0.375rem);
      }
      .dp-footer button:hover { background: var(--b-bg-tertiary); }

      /* ── Month picker ── */
      .dp-months {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--b-space-xs, 0.25rem);
      }
      .dp-month {
        font-size: var(--b-text-sm, 0.8125rem);
        padding: var(--b-space-sm, 0.5rem) var(--b-space-xs, 0.25rem);
        border-radius: var(--b-radius, 0.375rem);
        cursor: pointer; border: none; background: none;
        color: var(--b-text);
      }
      .dp-month:hover { background: var(--b-bg-tertiary); }
      .dp-month.current { color: var(--b-color-primary); font-weight: var(--b-font-weight-medium, 500); }
    `;
  }

  private _open = false;
  private _viewYear = new Date().getFullYear();
  private _viewMonth = new Date().getMonth();
  private _monthPicker = false;
  private _outsideClickHandler: ((e: Event) => void) | null = null;

  private _months(): string[] {
    const custom = this.attr('label-months');
    if (custom) {
      try { return JSON.parse(custom); } catch { /* fallback */ }
    }
    return _globalLocale.months ?? calendarNames().months;
  }

  /** The month grid's names: Intl's short forms, or the first three letters of names the app supplied. */
  private _monthsShort(): string[] {
    const supplied = this.hasAttribute('label-months') || _globalLocale.months !== undefined;
    return supplied ? this._months().map(n => n.slice(0, 3)) : calendarNames().monthsShort;
  }

  private _dayHeaders(): string[] {
    const custom = this.attr('label-days');
    if (custom) {
      try { return JSON.parse(custom); } catch { /* fallback */ }
    }
    return _globalLocale.days ?? calendarNames().days;
  }

  private _todayLabel(): string {
    const attr = this.getAttribute('label-today');
    if (attr !== null) return attr;
    return _globalLocale.today ?? t('bwc.datetime.today', undefined, 'Today');
  }

  private _clearLabel(): string {
    const attr = this.getAttribute('label-clear');
    if (attr !== null) return attr;
    return _globalLocale.clear ?? t('bwc.common.clear', undefined, 'Clear');
  }

  get value(): string { return this.inputValue; }
  set value(v: string) { this.inputValue = v; }

  get inputValue(): string {
    if (this.boolAttr('native')) {
      return this.$<HTMLInputElement>('input')?.value ?? this.attr('value') ?? '';
    }
    return this.attr('value') ?? '';
  }

  set inputValue(v: string) {
    if (v) this.setAttribute('value', v);
    else this.removeAttribute('value');
    if (this.boolAttr('native')) {
      const input = this.$<HTMLInputElement>('input');
      if (input) input.value = v;
    } else {
      const input = this.$<HTMLInputElement>('.dp-input');
      if (input) input.value = this._formatDisplay(v);
    }
  }

  render() {
    if (this.boolAttr('native')) return this._renderNative();
    return this._renderCustom();
  }

  private _renderNative(): string {
    const label = this.attr('label');
    const error = this.attr('error');
    const value = this.attr('value');
    const disabled = this.boolAttr('disabled');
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
      control: `
        <input type="date"
               name="${this.attr('name')}"
               class="${error ? 'has-error' : ''}"
               value="${value ?? ''}"
               ${this.attr('min') ? `min="${this.attr('min')}"` : ''}
               ${this.attr('max') ? `max="${this.attr('max')}"` : ''}
               ${required ? 'required' : ''}
               ${fieldAria({ uid: this.uid, error, description, bare, label })}
               ${disabled ? 'disabled' : ''} />`,
    });
  }

  private _renderCustom(): string {
    const label = this.attr('label');
    const error = this.attr('error');
    const value = this.attr('value');
    const placeholder = this.label('placeholder', 'bwc.date.placeholder', 'YYYY-MM-DD');
    const disabled = this.boolAttr('disabled');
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
      // `.dp-panel` is the calendar popover, resolved by selector and positioned against `.dp-wrap` —
      // part of the control, so it survives bare mode.
      control: `
        <div class="dp-wrap">
          <input class="dp-input ${error ? 'has-error' : ''}"
                 type="text" ${TYPING_GUARD_ATTRS}
                 name="${this.attr('name')}"
                 value="${this._formatDisplay(value ?? '')}"
                 placeholder="${placeholder}"
                 ${triggerAria(this.uid, this._open)}
                 ${fieldAria({ uid: this.uid, error, description, required, bare, label })}
                 ${disabled ? 'disabled' : ''} />
          ${value && !disabled ? clearButton('dp-clear', this._clearLabel()) : ''}
        </div>
        <div class="dp-panel ${this._open ? 'open' : ''}" ${panelAria(this.uid, label || t('bwc.date.dialog', undefined, 'Choose a date'))}>
          ${this._monthPicker ? this._renderMonthPicker() : this._renderCalendar()}
        </div>`,
    });
  }

  private _renderCalendar(): string {
    const months = this._months();
    const dayHeaders = this._dayHeaders();
    const y = this._viewYear;
    const m = this._viewMonth;
    const todayISO = toISO(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    const selected = this.attr('value') ?? '';
    const minDate = this.attr('min') ?? '';
    const maxDate = this.attr('max') ?? '';

    const totalDays = daysInMonth(y, m);
    const startDay = firstWeekday(y, m);

    // Previous month fill
    const prevDays = daysInMonth(y, m === 0 ? 11 : m - 1, );
    const cells: string[] = [];

    for (let i = startDay - 1; i >= 0; i--) {
      const d = prevDays - i;
      const pm = m === 0 ? 11 : m - 1;
      const py = m === 0 ? y - 1 : y;
      const iso = toISO(py, pm, d);
      const dis = this._isDisabled(iso, minDate, maxDate);
      cells.push(`<button class="dp-day other ${dis ? 'disabled' : ''}" data-date="${iso}" ${dayAria(iso, months)}${iso === todayISO ? ' aria-current="date"' : ''}>${d}</button>`);
    }

    for (let d = 1; d <= totalDays; d++) {
      const iso = toISO(y, m, d);
      const cls: string[] = ['dp-day'];
      if (iso === todayISO) cls.push('today');
      if (iso === selected) cls.push('selected');
      if (this._isDisabled(iso, minDate, maxDate)) cls.push('disabled');
      cells.push(`<button class="${cls.join(' ')}" data-date="${iso}" ${dayAria(iso, months)}${iso === todayISO ? ' aria-current="date"' : ''}>${d}</button>`);
    }

    // Next month fill
    const remaining = DAYS_IN_WEEK - (cells.length % DAYS_IN_WEEK);
    if (remaining < DAYS_IN_WEEK) {
      for (let d = 1; d <= remaining; d++) {
        const nm = m === 11 ? 0 : m + 1;
        const ny = m === 11 ? y + 1 : y;
        const iso = toISO(ny, nm, d);
        const dis = this._isDisabled(iso, minDate, maxDate);
        cells.push(`<button class="dp-day other ${dis ? 'disabled' : ''}" data-date="${iso}" ${dayAria(iso, months)}${iso === todayISO ? ' aria-current="date"' : ''}>${d}</button>`);
      }
    }

    const todayLabel = this._todayLabel();
    const clearLabel = this._clearLabel();

    return `
      <div class="dp-header">
        <button class="dp-nav" data-nav="prev-month" ${navAria('prev-month')}>&#9664;</button>
        <span class="dp-header-label" data-nav="month-picker">${months[m]} ${y}</span>
        <button class="dp-nav" data-nav="next-month" ${navAria('next-month')}>&#9654;</button>
      </div>
      <div class="dp-grid">
        ${dayHeaders.map(d => `<span class="dp-day-header">${d}</span>`).join('')}
        ${cells.join('')}
      </div>
      <div class="dp-footer">
        <button data-nav="today">${todayLabel}</button>
        <button data-nav="clear">${clearLabel}</button>
      </div>
    `;
  }

  private _renderMonthPicker(): string {
    const months = this._months();
    const short = this._monthsShort();
    const now = new Date();
    const y = this._viewYear;

    return `
      <div class="dp-header">
        <button class="dp-nav" data-nav="prev-year" ${navAria('prev-year')}>&#9664;</button>
        <span class="dp-header-label">${y}</span>
        <button class="dp-nav" data-nav="next-year" ${navAria('next-year')}>&#9654;</button>
      </div>
      <div class="dp-months">
        ${months.map((name, i) =>
          `<button class="dp-month ${y === now.getFullYear() && i === now.getMonth() ? 'current' : ''}" data-month="${i}">${short[i] ?? name.slice(0, 3)}</button>`
        ).join('')}
      </div>
    `;
  }

  protected onUpdated() {
    // Before the native/custom split and its early returns: the value lives in the `value` attribute
    // and is changed by panel clicks and `inputValue`, all of which re-render.
    this.syncFormState();

    if (this.boolAttr('native')) {
      this._wireNative();
      return;
    }
    const input = this.$<HTMLInputElement>('.dp-input');
    const panel = this.$<HTMLElement>('.dp-panel');
    if (!input || !panel) return;
    guardTyping(input, (el, type, fn) => this.listen(el, type, fn));

    // Toggle on input click
    this.listen(input, 'click', () => {
      if (this.boolAttr('disabled')) return;
      if (this._open) this._close();
      else this._openPanel(input, panel);
    });

    // Clear button
    const clearBtn = this.$('.dp-clear');
    if (clearBtn) {
      this.listen(clearBtn, 'click', (e: Event) => {
        e.stopPropagation();
        this._selectDate('');
      });
    }

    // Panel clicks (delegation)
    this.listen(panel, 'click', (e: Event) => {
      const target = e.target as HTMLElement;

      // Day selection
      const date = target.dataset.date;
      if (date && !target.classList.contains('disabled')) {
        this._selectDate(date);
        return;
      }

      // Month selection (month picker)
      const month = target.dataset.month;
      if (month !== undefined) {
        this._viewMonth = parseInt(month, 10);
        this._monthPicker = false;
        this._refreshPanel();
        return;
      }

      // Navigation
      const nav = target.dataset.nav ?? target.closest<HTMLElement>('[data-nav]')?.dataset.nav;
      if (!nav) return;
      switch (nav) {
        case 'prev-month':
          if (this._viewMonth === 0) { this._viewMonth = 11; this._viewYear--; }
          else this._viewMonth--;
          break;
        case 'next-month':
          if (this._viewMonth === 11) { this._viewMonth = 0; this._viewYear++; }
          else this._viewMonth++;
          break;
        case 'prev-year':
          this._viewYear--;
          break;
        case 'next-year':
          this._viewYear++;
          break;
        case 'month-picker':
          this._monthPicker = !this._monthPicker;
          break;
        case 'today': {
          const now = new Date();
          this._selectDate(toISO(now.getFullYear(), now.getMonth(), now.getDate()));
          return;
        }
        case 'clear':
          this._selectDate('');
          return;
      }
      this._refreshPanel();
    });

    // Outside click
    if (this._outsideClickHandler) {
      document.removeEventListener('mousedown', this._outsideClickHandler);
    }
    this._outsideClickHandler = (e: Event) => {
      const path = e.composedPath();
      if (!path.includes(input) && !path.includes(panel)) {
        this._close();
      }
    };
    this.listen(document, 'mousedown', this._outsideClickHandler);

    // Keyboard
    this.listen(input, 'keydown', (e: Event) => {
      const ke = e as KeyboardEvent;
      if (ke.key === 'Escape') this._close();
      if (ke.key === 'Enter' || ke.key === ' ') {
        e.preventDefault();
        if (!this._open) this._openPanel(input, panel, true);
      }
    });

    // Escape from inside the panel closes it; _close hands focus back to the trigger. Default prevented so
    // an enclosing <dialog> does not close with it.
    this.listen(panel, 'keydown', (e: Event) => {
      if ((e as KeyboardEvent).key !== 'Escape' || !this._open) return;
      e.preventDefault();
      e.stopPropagation();
      this._close();
    });
  }

  private _wireNative() {
    const input = this.$<HTMLInputElement>('input');
    if (!input) return;
    input.value = this.attr('value') ?? '';
    this.listen(input, 'change', () => {
      const v = input.value;
      if (v) this.setAttribute('value', v);
      else this.removeAttribute('value');
      this.emit('change', { name: this.attr('name'), value: v });
    });
  }

  /** `focusPanel` when opened from the keyboard: focus moves to the selected / today / first control. */
  private _openPanel(input: HTMLElement, panel: HTMLElement, focusPanel = false) {
    this._showPanel(input, panel);
    setExpanded(this.shadowRoot, this.uid, true);
    if (focusPanel) focusIntoPanel(panel);
  }

  private _showPanel(input: HTMLElement, panel: HTMLElement) {
    // Initialize view to selected date or today
    const parsed = parseDate(this.attr('value') ?? '');
    if (parsed) {
      this._viewYear = parsed.year;
      this._viewMonth = parsed.month;
    } else {
      const now = new Date();
      this._viewYear = now.getFullYear();
      this._viewMonth = now.getMonth();
    }
    this._monthPicker = false;
    this._open = true;
    panel.classList.add('open');
    this._refreshPanel();

    // Position below input
    const rect = input.getBoundingClientRect();
    const gap = 4;
    panel.style.left = `${rect.left}px`;
    panel.style.width = '';
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 300 && rect.top > spaceBelow) {
      panel.style.top = '';
      panel.style.bottom = `${window.innerHeight - rect.top + gap}px`;
    } else {
      panel.style.bottom = '';
      panel.style.top = `${rect.bottom + gap}px`;
    }
  }

  private _close() {
    if (!this._open) return;
    returnFocus(this.shadowRoot, this.$<HTMLElement>('.dp-panel'), this.$<HTMLElement>('.dp-input'));
    setExpanded(this.shadowRoot, this.uid, false);
    this._open = false;
    this.$<HTMLElement>('.dp-panel')?.classList.remove('open');
  }

  private _selectDate(iso: string) {
    this._close();

    // Update input display
    const input = this.$<HTMLInputElement>('.dp-input');
    if (input) input.value = this._formatDisplay(iso);

    // Update clear button
    const wrap = this.$<HTMLElement>('.dp-wrap');
    if (wrap) {
      const existing = wrap.querySelector('.dp-clear');
      if (iso && !existing && !this.boolAttr('disabled')) {
        input?.insertAdjacentHTML('afterend', clearButton('dp-clear', this._clearLabel()));
        wrap.querySelector('.dp-clear')?.addEventListener('click', (e) => {
          e.stopPropagation();
          this._selectDate('');
        });
      } else if (!iso && existing) {
        existing.remove();
      }
    }

    // Set attribute
    if (iso) this.setAttribute('value', iso);
    else this.removeAttribute('value');

    this.emit('change', { name: this.attr('name'), value: iso });
  }

  private _refreshPanel() {
    const panel = this.$<HTMLElement>('.dp-panel');
    if (!panel) return;
    refreshKeepingFocus(this.shadowRoot, panel, () => {
      panel.innerHTML = this._monthPicker ? this._renderMonthPicker() : this._renderCalendar();
    });
  }

  private _isDisabled(iso: string, min: string, max: string): boolean {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  }

  private _formatDisplay(iso: string): string {
    if (!iso) return '';
    const parsed = parseDate(iso);
    if (!parsed) return iso;
    return `${pad(parsed.day)}.${pad(parsed.month + 1)}.${parsed.year}`;
  }

  /**
   * The inner `.dp-input` is a read-only *display* input holding a formatted string (`YYYY-MM-DD as shown to the user`), not the
   * ISO value the control submits — mirroring its native validity would report on the wrong text. The
   * base's generic `required` check reads {@link formValue} instead.
   */
  protected validationSource(): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | undefined {
    // `native` mode renders a real <input type="date"> — its min/max/required validity is the browser's
    // and worth mirroring. Only the custom panel needs the fallback.
    return this.boolAttr('native') ? super.validationSource() : undefined;
  }
}

define('b-date-picker', BDatePicker);
