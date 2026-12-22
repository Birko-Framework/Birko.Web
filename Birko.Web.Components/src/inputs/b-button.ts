import { FormControlComponent, define } from 'birko-web-core';
import { spinSheet, srOnlySheet } from '../shared-styles';
import { escapeAttr, escapeHtml } from '../dom-utils';
import '../layout/b-tooltip.js';
import type { BTooltip } from '../layout/b-tooltip';

/** How long the `disabled-reason` bubble stays up when nothing else closes it. */
const REASON_MS = 3000;

/**
 * A button that participates in a native `<form>`.
 *
 * ## Why this extends {@link FormControlComponent}
 *
 * The inner `<button>` lives in the shadow root, and **an element in a shadow root has no form owner** — so
 * it can neither submit nor reset a light-DOM form, and its implicit `type="submit"` means nothing there. A
 * `<form>` wired the ordinary way (`<button type="submit">` + a `submit` listener) therefore did nothing at
 * all when its button became a `b-button`, and did so *quietly*: Enter in a text field still submits, because
 * that is the form's own behaviour, so only the pointer path failed — the only path on a phone.
 *
 * The fix is the one the catalogue already settled on for the 15 value-bearing controls: form association via
 * `ElementInternals`. `this.form` then resolves the real form owner across the shadow boundary, and
 * {@link _activate} performs the action the `type` asks for.
 *
 * ## `type` defaults to `button`, NOT to `submit`
 *
 * This deviates from native `<button>` deliberately, and the reason is evidence rather than taste. `b-button`
 * has never submitted anything, so consumers wrote click handlers instead — and at least one shipped consumer
 * (Presenter's landing page) has several `b-button`s inside a `<form>` that *also* listens for `submit` and
 * does something different with it. A native-faithful `submit` default would make one tap run both the click
 * handler and the form's submit path. `type="submit"` is therefore opt-in, and the opt-in is one attribute.
 *
 * A `b-button` contributes **no** `FormData` entry. Native `name`/`value` submitter semantics are not
 * reproducible here: `form.requestSubmit(submitter)` only accepts a native submit button belonging to the
 * form, so there is no way to be the submitter — see {@link formValue}.
 *
 * ## A disabled button takes the tap, and can say why (TASK-1099)
 *
 * A disabled or loading button **absorbs** a tap rather than refusing the pointer. It used to set
 * `pointer-events: none` on the host, so the tap fell through to whatever lay behind it, and a user could not tell
 * a deliberately disabled control from a broken app (Reps' device pass, 2026-08-10). Now the inner `<button>` alone
 * refuses the pointer and the hit lands on the host. For `disabled` the browser then suppresses the click itself, as
 * on any disabled form control; for `loading`, which is not, {@link _guard} stops it before any listener runs.
 *
 * `disabled-reason` names why the button is disabled. A tap on the disabled button fires a cancelable
 * `disabled-press` `{ reason }`; not cancelled, the button shows the reason in a `b-tooltip` bubble at the button.
 * The reason is also the inner button's accessible description, so a screen reader reads it with the dimmed control.
 */
export class BButton extends FormControlComponent {
  static get observedAttributes() {
    return ['variant', 'size', 'disabled', 'loading', 'aria-label', 'aria-current', 'title', 'disabled-reason'];
  }

  static get sharedStyles() {
    return [spinSheet, srOnlySheet];
  }

  /** Closes the reason bubble: the timer and the listeners that end it early. Null while it is closed. */
  private _reasonClose: AbortController | null = null;

  constructor() {
    super();
    // In the constructor, so it is the host's FIRST click listener: at the target, capture listeners run before
    // bubble ones, and this one is registered before any consumer could add one. It is never removed, because a
    // disabled button must stay inert for as long as it exists. The click also never reaches an ancestor, which is
    // the whole point: it used to land on the layout behind the button.
    this.addEventListener('click', (e) => this._guard(e), { capture: true });
    // The reason is shown on pointerup, NOT on click, because a click never arrives for the common case: b-button
    // is a form-associated element, so with `disabled` set the browser itself suppresses the click event, the same
    // as on a native disabled <button>. Pointer events are still delivered (measured in Chromium). The click guard
    // above still matters for `loading`, which is not the `disabled` attribute and so is clicked normally.
    this.addEventListener('pointerup', (e) => this._pressed(e));
  }

  static get styles() {
    return `
      /* Positioned so the visually hidden reason (.sr-only is absolute) has its containing block inside the
         button rather than outside the page's scroll container (TASK-725). */
      :host { display: inline-block; position: relative; }
      :host([hidden]) { display: none; }
      /* A disabled host keeps pointer events on purpose (TASK-1099): it absorbs the tap, and _guard() stops the
         click before any listener on the host or above it runs. The inner button below refuses the pointer, so the
         hit lands on the host and no :hover style runs. */
      :host([disabled]), :host([loading]) { cursor: not-allowed; }
      /* Out of flow and sizeless, so neither adds a line under the button. The tooltip draws its bubble in the top
         layer, which no ancestor's size or overflow clips. */
      .reason, .reason-tip { position: absolute; top: 0; left: 0; width: 0; height: 0; }
      button {
        display: inline-flex; align-items: center; justify-content: center; gap: var(--b-space-sm);
        width: 100%; box-sizing: border-box;
        /*
         * Padding is a token per axis, defaulting to what each size has always rendered.
         *
         * The vertical one exists because NO size reached a mobile tap target: the default is 8px, sm drops
         * to 4px and lg only widens (it keeps 8px vertical), so a ~44px button was unaskable-for. A consumer
         * could not fix that from outside either — overriding --b-space-sm on the host also hijacks this
         * rule's own gap, and re-pointing a global token to reshape one component is the anti-pattern the
         * catalogue exists to remove.
         *
         * Deliberately NOT a pointer: coarse media query in here, and NOT --b-touch-target. The catalogue's
         * rule (TASK-139) is that a component floors its own tap targets under a coarse pointer through that
         * one token (b-segmented, b-rating, b-qty-stepper, the shared round buttons, the time stepper); b-button
         * is the recorded exception (the owner, 2026-12-01): its height is part of every toolbar and form the
         * app lays out, so its size is the app's call. The knob belongs to the framework, the policy to the
         * app. A phone-first consumer sets it itself, derived from the 44px target rather than a rem token,
         * which the 14px root shrinks (Reps' earlier var(--b-space-md) left its buttons at 38.9px). Reps' rule,
         * measured by its WebKit lane (height = 2 × padding + one line of text + both borders):
         *   --b-button-padding-y: max(var(--b-space-md),
         *     calc((44px - var(--b-line-height-tight, 1.4) * var(--b-text-sm) - 2 * var(--b-border-width, 1px)) / 2));
         */
        padding: var(--b-button-padding-y, var(--b-space-sm)) var(--b-button-padding-x, var(--b-space-lg));
        border: var(--b-border-width, 1px) solid transparent;
        border-radius: var(--b-radius);
        font-size: var(--b-text-sm); font-weight: var(--b-font-weight-medium);
        cursor: pointer; transition: all var(--b-transition);
        line-height: var(--b-line-height-tight, 1.4); white-space: nowrap;
      }
      button:disabled, button.loading { opacity: var(--b-disabled-opacity); cursor: not-allowed; pointer-events: none; }
      /* Variants */
      .primary { background: var(--b-color-primary); color: var(--b-text-on-primary, var(--b-text-inverse)); }
      .primary:hover { background: var(--b-color-primary-hover); }
      .secondary { background: var(--b-bg-tertiary); color: var(--b-text); border-color: var(--b-border); }
      .secondary:hover { background: var(--b-border); }
      .danger { background: var(--b-color-danger); color: var(--b-text-on-danger, var(--b-text-inverse)); }
      .danger:hover { background: var(--b-color-danger-hover); }
      .ghost { background: transparent; color: var(--b-text-secondary); }
      .ghost:hover { background: var(--b-bg-tertiary); }
      /* Keyboard focus (TASK-1113): the shared ring, which sits 2px out from the button with the gap in the page colour, so
         it reads on a filled variant too. Before, b-button had no rule and showed the browser's default outline. */
      button:focus-visible { outline: none; box-shadow: var(--b-focus-ring); }
      /* Sizes — match :host([size]) pattern used by other components. Each keeps its own default and still
         yields to the padding tokens, so a consumer can raise the tap target across every size with one rule
         instead of adding an attribute at every call site. */
      :host([size="sm"]) button { padding: var(--b-button-padding-y, var(--b-space-xs)) var(--b-button-padding-x, var(--b-space-sm)); font-size: var(--b-text-xs); }
      :host([size="lg"]) button { padding: var(--b-button-padding-y, var(--b-space-sm)) var(--b-button-padding-x, var(--b-space-xl)); font-size: var(--b-text-base); }
      .spinner {
        width: var(--b-icon-sm, 0.875rem); height: var(--b-icon-sm, 0.875rem);
        border: 2px solid currentColor; border-top-color: transparent;
        border-radius: 50%; animation: spin var(--b-spinner-speed, 0.7s) linear infinite;
      }
    `;
  }

  render() {
    const variant = this.attr('variant', 'primary');
    const loading = this.boolAttr('loading');
    const disabled = this.boolAttr('disabled') || loading;
    // Forward naming attributes to the real focusable <button> in the shadow root —
    // set on the host they would never reach the control AT actually sees.
    const ariaLabel = this.getAttribute('aria-label');
    const ariaCurrent = this.getAttribute('aria-current');
    const title = this.getAttribute('title');
    // A button that can never explain itself renders none of the reason's parts: most buttons have no reason, and a
    // table can hold hundreds of them. One that has a reason keeps its tooltip and live region while enabled too, so
    // they already exist when it is disabled and the first tap is announced. The reason describes the control only
    // while it is disabled; an enabled button saying why it is not enabled would be false.
    const explains = this.attr('disabled-reason').trim() !== '';
    const reason = disabled ? this.attr('disabled-reason').trim() : '';
    const fwd = [
      ariaLabel !== null ? `aria-label="${escapeAttr(ariaLabel)}"` : '',
      ariaCurrent !== null ? `aria-current="${escapeAttr(ariaCurrent)}"` : '',
      title !== null ? `title="${escapeAttr(title)}"` : '',
      reason ? `aria-describedby="${this.uid}-reason"` : '',
    ].filter(Boolean).join(' ');
    // The inner button is always `type="button"`: it has no form owner in here, so its implicit `submit`
    // could never do anything, and stating it keeps the submit path visibly owned by _activate().
    // The reason text and the live region sit OUTSIDE the button, or they would become part of its name.
    return `
      <button type="button" class="${variant}${loading ? ' loading' : ''}" ${disabled ? 'disabled' : ''} ${loading ? 'aria-busy="true"' : ''} ${fwd}>
        ${loading ? '<span class="spinner" aria-hidden="true"></span>' : ''}
        <slot></slot>
      </button>
      ${explains ? `<span class="reason">
        ${reason ? `<span class="sr-only" id="${this.uid}-reason">${escapeHtml(reason)}</span>` : ''}
        <span class="sr-only announce" role="status" aria-live="polite"></span>
      </span>
      <b-tooltip class="reason-tip"></b-tooltip>` : ''}
    `;
  }

  private get _inert(): boolean {
    return this.boolAttr('disabled') || this.boolAttr('loading');
  }

  /**
   * The host's first click listener (see the constructor). A disabled or loading button stops the click here, so
   * no listener on the host or on any ancestor runs.
   */
  private _guard(e: MouseEvent): void {
    if (!this._inert) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }

  /** A press released on a disabled button: say why, when it has a `disabled-reason`. */
  private _pressed(e: PointerEvent): void {
    if (!this._inert || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const reason = this.attr('disabled-reason').trim();
    if (!reason) return;
    const pressed = new CustomEvent('disabled-press', { detail: { reason }, bubbles: true, composed: true, cancelable: true });
    if (!this.dispatchEvent(pressed)) return; // the consumer shows it itself
    this._showReason(reason);
  }

  /** Show the reason in the bubble and announce it; a repeat tap restarts the bubble's timer. */
  private _showReason(reason: string): void {
    this._hideReason();
    const tip = this.child<BTooltip>('.reason-tip');
    tip?.showFor(this, { text: reason });

    // Cleared first, then set on the next frame: a live region announces a change, so a second tap on the same
    // button would otherwise say nothing.
    const announce = this.$('.announce');
    if (announce) {
      announce.textContent = '';
      requestAnimationFrame(() => { announce.textContent = reason; });
    }

    const close = new AbortController();
    this._reasonClose = close;
    const timer = setTimeout(() => this._hideReason(), REASON_MS);
    close.signal.addEventListener('abort', () => clearTimeout(timer));
    // The tap that opened the bubble has already had its pointerdown, so the next one anywhere closes it. Scroll
    // closes it too, because the bubble is placed once and would otherwise float away from the button.
    document.addEventListener('pointerdown', () => this._hideReason(), { capture: true, signal: close.signal });
    window.addEventListener('scroll', () => this._hideReason(), { capture: true, passive: true, signal: close.signal });
  }

  private _hideReason(): void {
    if (!this._reasonClose) return;
    this._reasonClose.abort();
    this._reasonClose = null;
    this.child<BTooltip>('.reason-tip')?.hide();
  }

  protected onUnmount(): void {
    this._hideReason();
  }

  // ── Form participation ──

  /**
   * A button submits nothing. Native `<button name value>` contributes an entry only when it is *the
   * submitter*, and that cannot be reproduced across a shadow boundary — `form.requestSubmit(submitter)`
   * accepts only a native submit button that is a control of the form. Contributing unconditionally would be
   * worse than contributing nothing: the value would be sent even when a different button submitted.
   */
  protected formValue(): string | File | FormData | null {
    return null;
  }

  /** Anchor any validation bubble on the real control rather than the host's corner. */
  protected formAnchor(): HTMLElement | undefined {
    return this.$('button') ?? undefined;
  }

  /** Present to satisfy {@link FormControlComponent}; a button's value is inert — see {@link formValue}. */
  get value(): string { return this.getAttribute('value') ?? ''; }
  set value(v: string) {
    if (v) this.setAttribute('value', v);
    else this.removeAttribute('value');
  }

  /**
   * Perform the `type`'s action against the owning form. `button` (the default) does nothing — the consumer's
   * own click handler is the whole behaviour, which is what every `b-button` written so far assumes.
   */
  private _activate(): void {
    const type = this.attr('type', 'button');
    if (type !== 'submit' && type !== 'reset') return;
    // _guard() already stops a click on a disabled host; this stays as the second line, for an activation that
    // does not arrive as a click event.
    if (this.disabled || this.boolAttr('loading')) return;
    const form = this.form;
    if (!form) return;
    if (type === 'reset') { form.reset(); return; }
    // requestSubmit(), not submit(): it runs interactive constraint validation and fires a cancellable
    // `submit` event, which is exactly what a real submit button does. submit() would skip both.
    form.requestSubmit();
  }

  protected onUpdated() {
    // Bound here rather than in onMount, and re-bound on every render on purpose: BaseComponent aborts and
    // replaces its listener AbortController in _afterRender(), so anything registered during onMount is
    // detached by the first re-render. Re-registering per render is the intended contract — the previous
    // registration is already gone, so this cannot stack up.
    //
    // Bound to the HOST, not the inner button: a click on the inner control is retargeted to the host on its
    // way out, so one listener covers both it and a programmatic host .click().
    this.listen<MouseEvent>(this, 'click', () => this._activate());

    // Re-slot light DOM children
    const slot = this.$('slot');
    if (slot) {
      const btn = this.$('button');
      if (btn && !btn.querySelector('slot')) {
        btn.appendChild(slot);
      }
    }
  }
}

define('b-button', BButton);
