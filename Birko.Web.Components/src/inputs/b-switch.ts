import { FormControlComponent, define } from 'birko-web-core';
import { escapeHtml } from '../dom-utils';
import { formToggleSheet } from '../shared-styles';
// <b-tooltip>: rendered for a `hint`
import '../layout/b-tooltip.js';

export class BSwitch extends FormControlComponent {
  static get observedAttributes() {
    return ['checked', 'disabled', 'name', 'label', 'hint', 'value', 'required', 'error'];
  }

  static get sharedStyles() {
    return [formToggleSheet];
  }

  static get styles() {
    return `
      :host { display: inline-block; }
      /* Visually hide the native checkbox but keep it accessible and clickable via label */
      input {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
      .track {
        position: relative;
        display: inline-block;
        width: 2.25rem;    /* 36px */
        height: 1.25rem;   /* 20px */
        box-sizing: border-box;
        border-radius: var(--b-radius-full, 9999px);
        /* TASK-1090 (the user's choice, option A): OFF is drawn by an outline and a small thumb in the muted text
           colour, not by the fill. The fill alone (--b-bg-tertiary) was 1.07:1 on a white card and the white thumb as
           faint, so an OFF switch could not be seen; the outline is 5:1 light and 6.5:1 dark (WCAG 1.4.11 asks 3:1). */
        background: var(--b-bg-tertiary);
        border: 1.5px solid var(--b-text-muted);
        cursor: pointer;
        flex-shrink: 0;
        transition: background var(--b-transition, 150ms ease), border-color var(--b-transition, 150ms ease);
      }
      /* Sized in rem like the track, centred vertically, and placed from the edge it rests against, so it sits evenly
         inside the outline at any root font size (a 14px root made the track 31.5 x 17.5 and pixel sizes pushed the ON
         thumb onto the edge). OFF: a smaller muted thumb near the left; ON: a larger white thumb near the right. */
      .thumb {
        position: absolute;
        top: 50%;
        left: 0.1875rem;
        width: 0.6875rem;
        height: 0.6875rem;
        border-radius: var(--b-radius-full, 9999px);
        background: var(--b-text-muted);
        transform: translateY(-50%);
        transition: left var(--b-transition, 150ms ease), width var(--b-transition, 150ms ease),
          height var(--b-transition, 150ms ease);
        pointer-events: none;
      }
      input:checked ~ .track { background: var(--b-color-primary); border-color: var(--b-color-primary); }
      input:checked ~ .track .thumb {
        left: calc(100% - 0.75rem - 0.15625rem);
        width: 0.75rem;
        height: 0.75rem;
        background: var(--b-input-thumb-bg, #ffffff);
        box-shadow: var(--b-shadow-sm, 0 1px 2px rgba(0,0,0,0.1));
      }
      input:focus-visible ~ .track {
        box-shadow: var(--b-focus-ring, 0 0 0 3px rgba(37, 99, 235, 0.15));
      }
      .toggle-wrapper.disabled .track { opacity: var(--b-disabled-opacity, 0.5); cursor: not-allowed; }
    `;
  }

  render() {
    const checked = this.boolAttr('checked');
    const disabled = this.boolAttr('disabled');
    const label = this.attr('label');
    const hint = this.attr('hint');
    // A failed `required` (or a page's setFieldError) from b-form: shown under the toggle like a text field's (TASK-932).
    const error = this.attr('error');

    return `
      <label class="toggle-wrapper ${disabled ? 'disabled' : ''}">
        <input type="checkbox" role="switch"
               ${checked ? 'checked' : ''}
               ${disabled ? 'disabled' : ''}
               ${this.boolAttr('required') ? 'required' : ''}
               ${error ? `aria-invalid="true" aria-describedby="${this.uid}-error"` : ''}
               name="${this.attr('name')}"
               ${label ? `aria-label="${label}"` : ''} />
        <span class="track"><span class="thumb"></span></span>
        ${label ? `<span class="toggle-label">${label}</span>` : ''}
        ${hint ? `<b-tooltip text="${hint}"><span class="hint-icon">?</span></b-tooltip>` : ''}
      </label>
      ${error ? `<span class="toggle-error" id="${this.uid}-error" role="alert">${escapeHtml(error)}</span>` : ''}
    `;
  }

  protected onUpdated() {
    const input = this.$<HTMLInputElement>('input');
    if (!input) return;
    // After a user click, the input's `checked` *property* becomes "dirty" and
    // is no longer reflected by the `checked` *attribute*. When a re-render later
    // morphs the attribute (e.g. b-form.setValues to a different value), the
    // attribute is removed/added but the dirty property stays — so the toggle
    // visually keeps the previous user state. Sync the property to the host
    // attribute on every render to keep them in lock-step.
    input.checked = this.boolAttr('checked');
    this.listen(input, 'change', (e: Event) => {
      const inp = e.target as HTMLInputElement;
      if (inp.checked) {
        this.setAttribute('checked', '');
      } else {
        this.removeAttribute('checked');
      }
      this.emit('change', { name: this.attr('name'), checked: inp.checked });
      this.syncFormState();
    });

    this.syncFormState();
  }

  /**
   * Native checkbox submit semantics: the `value` attribute (defaulting to `on`) **only when checked**,
   * and no `FormData` entry at all when unchecked.
   *
   * Deliberately different from `value` / `inputValue`, which keep returning `'true'` / `'false'`. Nothing
   * in the framework or any consumer reads `.value` on a toggle — `b-form._getFieldValue` and every
   * consumer read `.checked` — so realigning it would be churn with no benefit, while submitting
   * `name=false` for an unchecked switch would silently mis-bind on the server (an unchecked box must be
   * *absent*, which is how `bool` model binding detects false).
   *
   * `required` is forwarded to the inner input, so the browser's own "must be checked" rule applies.
   */
  protected formValue(): string | null {
    if (!this.checked) return null;
    return this.getAttribute('value') ?? 'on';
  }


  get checked(): boolean {
    return this.boolAttr('checked');
  }

  set checked(val: boolean) {
    if (val) {
      this.setAttribute('checked', '');
    } else {
      this.removeAttribute('checked');
    }
  }

  get value(): string { return this.inputValue; }
  set value(v: string) { this.inputValue = v; }

  /** Unified interface — returns 'true'/'false' string */
  get inputValue(): string { return String(this.checked); }
  set inputValue(v: string) { this.checked = v === 'true' || v === '1'; }

  /**
   * A reset restores **checkedness**, not `value` — the base default would feed the `value` attribute
   * through the `value` setter (which reads `'true'`/`'1'`) and so uncheck a `<b-switch value="yes" checked>`.
   */
  protected captureInitialState(): unknown {
    return this.hasAttribute('checked');
  }

  protected restoreInitialState(state: unknown): void {
    if (state) this.setAttribute('checked', '');
    else this.removeAttribute('checked');
    const input = this.$<HTMLInputElement>('input');
    if (input) input.checked = !!state;
  }
}

define('b-switch', BSwitch);
