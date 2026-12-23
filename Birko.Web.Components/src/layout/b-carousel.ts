import { BaseComponent, define } from 'birko-web-core';
import { announce, escapeAttr } from '../dom-utils';
import { slideNavSheet, srOnlySheet } from '../shared-styles';
import { SlideTrack, atEnd, prefersReducedMotion, setAtEnd } from './slide-track';

/**
 * Carousel over **slotted, server-rendered** slides — every light-DOM child element is one slide.
 *
 * The slides stay in the light DOM and the component only enhances them, so without JS (or before the
 * element upgrades) every slide is ordinary page content: the first is visible and none is hidden behind a
 * script. Scrolling is a native `scroll-snap` container (see `SlideTrack`), so swipe and momentum are the
 * browser's; a mouse can drag.
 *
 * Slides visible at once come from the `--b-carousel-per-view` custom property (default 1), which the
 * `per-view` attribute sets for 1–6. A consumer's own stylesheet wins over both, so responsive breakpoints are
 * plain CSS: `b-carousel.products { --b-carousel-per-view: 2 } @media (min-width: 48rem) { … 4 }`.
 *
 * One page of slides (or fewer) renders no arrows, no dots and no autoplay. WAI-ARIA carousel pattern:
 * the host region is a `carousel`, each slide a `group` / `slide` named "n of m", off-screen slides are
 * `inert`, and an autoplay never starts under `prefers-reduced-motion`, pauses on hover, stops for good when
 * keyboard focus enters, and has a stop / start control: always visible by default, or with
 * `rotation-control="hover"` only while the carousel is hovered or has keyboard focus within (it keeps its tab stop, so
 * keyboard users still reach it; touch users without hover do not see it — the consumer's call).
 *
 * Opt-ins for a band of many cards (TASK-1057), every default unchanged: `no-dots` renders no dot row (arrows, swipe and
 * the live status stay); `no-arrows` renders no arrows (the dots, swipe and status stay), and with both set the dots
 * stay anyway, so a keyboard can always move it (the owner's call: off-screen slides are inert); `step="page"` makes the arrows and autoplay move by the slides in view, the last step ending
 * exactly on the last full view, with a dot per page; `arrows="beside"` puts the arrows in their own space at the two
 * ends, the viewport between them, instead of over the first and last slide. The arrows are also CSS parts
 * (`::part(arrow)`, `::part(prev)`, `::part(next)`) for any other placement.
 */
export class BCarousel extends BaseComponent {
  static get observedAttributes() {
    return [
      'label', 'autoplay', 'loop', 'per-view', 'no-dots', 'no-arrows', 'step', 'arrows',
      'label-previous', 'label-next', 'label-play', 'label-pause', 'label-go-to-page', 'label-status-page',
    ];
  }

  static get sharedStyles() {
    return [slideNavSheet, srOnlySheet];
  }

  static get styles() {
    const perView = [1, 2, 3, 4, 5, 6].map((n) => `:host([per-view="${n}"]) { --b-carousel-per-view: ${n}; }`).join('\n');
    return `
      /* Fill the parent, as b-gallery does: slides are sized as a share of the viewport, so in a shrink-to-fit parent
         the carousel would otherwise be only as wide as one slide's content. A consumer's own width still wins. */
      :host {
        display: block;
        width: 100%;
        min-width: 0;
        --b-carousel-per-view: 1;
        --b-carousel-gap: var(--b-space-md, 0.75rem);
      }
      ${perView}
      .carousel { position: relative; }
      .stage { position: relative; }
      .viewport { gap: var(--b-carousel-gap); }
      ::slotted(*) {
        box-sizing: border-box;
        flex: 0 0 calc((100% - (var(--b-carousel-per-view) - 1) * var(--b-carousel-gap)) / var(--b-carousel-per-view));
        min-width: 0;
        scroll-snap-align: start;
      }
      .rotation { position: absolute; z-index: 1; top: var(--b-space-sm, 0.5rem); inset-inline-end: var(--b-space-sm, 0.5rem); }
      /* rotation-control="hover": shown only while hovered or while KEYBOARD focus is within. Hidden by opacity, never
         display or visibility, so it keeps its tab stop and its name: Tab into the carousel lands on it and shows it.
         Not :focus-within: a mouse click focuses the button, which then stayed shown after the pointer left (FlowerFur). */
      :host([rotation-control="hover"]) .rotation { opacity: 0; pointer-events: none; transition: opacity 0.15s; }
      :host([rotation-control="hover"]:hover) .rotation,
      :host([rotation-control="hover"]) .carousel[data-keyboard-focus] .rotation { opacity: 1; pointer-events: auto; }
      /* arrows="beside": the arrows take their own space at the two ends, so none covers a slide (a band of cards). */
      :host([arrows="beside"]) .stage { display: flex; align-items: center; gap: var(--b-space-xs, 0.25rem); }
      :host([arrows="beside"]) .viewport { flex: 1; min-width: 0; }
      :host([arrows="beside"]) .arrow { position: static; transform: none; flex: none; }
    `;
  }

  private _index = 0;
  private _track: SlideTrack | null = null;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  /** Stopped by focus entering or by the stop button; only the start button undoes it. */
  private _stopped = false;
  private _hovered = false;
  private _focusWithin = false;
  /** Focus within came from the keyboard (not a click or tap), so rotation-control="hover" keeps the control shown. */
  private _keyboardFocus = false;
  private _resize: ResizeObserver | null = null;
  private _lastPerView = 0;
  /** Slides this component has put attributes on — a removed one is no longer reachable through the host. */
  private _decorated = new Set<HTMLElement>();

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    // Switching autoplay on is a fresh request to rotate; an earlier stop belonged to the previous setting.
    if (name === 'autoplay' && oldValue === null && newValue !== null) this._stopped = false;
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  // ── public API ─────────────────────────────────────────────────────────────────────────────────────

  /** The first visible slide. */
  get index(): number { return this._index; }

  /** Show slide `index` (clamped to the last reachable one). */
  goTo(index: number): void { this.show(index, true); }

  next(): void {
    const max = this.maxIndex();
    if (this._index < max) this.show(Math.min(this._index + this.stepSize(), max), true);
    else if (this.boolAttr('loop')) this.show(0, true);
  }

  prev(): void {
    if (this._index > 0) this.show(Math.max(this._index - this.stepSize(), 0), true);
    else if (this.boolAttr('loop')) this.show(this.maxIndex(), true);
  }

  // ── render ─────────────────────────────────────────────────────────────────────────────────────────

  render() {
    const count = this.slides().length;
    const multi = this.maxIndex() > 0;
    const label = this.attr('label');
    const role = this.label('label-carousel', 'bwc.carousel.carousel', 'carousel');
    const rotation = this.autoplayAllowed()
      ? `<button type="button" class="round-btn rotation" aria-label="${escapeAttr(this.rotationLabel())}">${this.rotationIcon()}</button>`
      : '';
    // no-arrows drops them; the dots are then the keyboard's way to move, so they stay even under no-dots.
    const showArrows = multi && !this.boolAttr('no-arrows');
    const showDots = multi && (!this.boolAttr('no-dots') || !showArrows);
    const prevBtn = showArrows ? `<button type="button" class="round-btn arrow prev" part="arrow prev" aria-label="${escapeAttr(this.label('label-previous', 'bwc.carousel.previous', 'Previous slide'))}"><span aria-hidden="true">&#8249;</span></button>` : '';
    const nextBtn = showArrows ? `<button type="button" class="round-btn arrow next" part="arrow next" aria-label="${escapeAttr(this.label('label-next', 'bwc.carousel.next', 'Next slide'))}"><span aria-hidden="true">&#8250;</span></button>` : '';
    // Beside the viewport the arrows sit in reading order around it, so Tab meets them where they are drawn; over it
    // they keep their place after the slides, as before.
    const beside = this.attr('arrows') === 'beside';
    const viewport = '<div class="viewport"><slot></slot></div>';
    const stage = beside ? `${prevBtn}${viewport}${nextBtn}` : `${viewport}${prevBtn}${nextBtn}`;
    const paged = this.paged();
    const dots = showDots
      ? `<div class="dots">${this.positions().map((start, i) => `<button type="button" class="dot" data-index="${start}"
            aria-label="${escapeAttr(paged
              ? this.label('label-go-to-page', 'bwc.carousel.goToPage', 'Page {index}', { index: i + 1 })
              : this.label('label-go-to', 'bwc.carousel.goTo', 'Slide {index}', { index: i + 1 }))}"
            aria-current="${start === this.currentPosition()}"><span class="pip" aria-hidden="true"></span></button>`).join('')}</div>`
      : '';
    return `
      <section class="carousel" aria-roledescription="${escapeAttr(role)}"${label ? ` aria-label="${escapeAttr(label)}"` : ''} data-count="${count}"${this._keyboardFocus ? ' data-keyboard-focus' : ''}>
        ${rotation}
        <div class="stage">${stage}</div>
        ${dots}
        <span class="sr-only" role="status" aria-live="polite"></span>
      </section>`;
  }

  protected onUpdated() {
    const viewport = this.$<HTMLElement>('.viewport');
    if (!viewport) return;

    this._track?.dispose();
    this._track = new SlideTrack({
      viewport,
      slides: () => this.slides(),
      perView: () => this.perView(),
      onSettle: (i) => { if (i !== this._index) this.setIndex(i, true); },
    });
    this._track.bind((t, ev, h, opts) => this.listen(t, ev, h, opts));

    const slot = this.$<HTMLSlotElement>('slot');
    if (slot) this.listen(slot, 'slotchange', () => this.onSlidesChanged());

    const prev = this.$('.prev');
    const next = this.$('.next');
    if (prev) this.listen(prev, 'click', () => { if (atEnd(prev)) return; this.prev(); this.restartAutoplay(); });
    if (next) this.listen(next, 'click', () => { if (atEnd(next)) return; this.next(); this.restartAutoplay(); });
    for (const dot of this.$$<HTMLButtonElement>('.dot')) {
      this.listen(dot, 'click', () => { this.goTo(Number(dot.dataset.index)); this.restartAutoplay(); });
    }
    const rotation = this.$('.rotation');
    if (rotation) this.listen(rotation, 'click', () => {
      this._stopped = !this._stopped;
      this.syncRotation();
      this.syncAutoplay();
    });

    // Hover pauses for as long as it lasts; focus entering stops until the user presses start (APG).
    this.listen<PointerEvent>(this, 'pointerenter', (e) => { if (e.pointerType === 'mouse') { this._hovered = true; this.syncAutoplay(); } });
    this.listen<PointerEvent>(this, 'pointerleave', () => { this._hovered = false; this.syncAutoplay(); });
    // Only a rotation that is running can be stopped by focus: a carousel focused before it had autoplay (or while
    // it was already stopped) must not carry a stop into an autoplay switched on later (owner's test, 2026-10-10).
    this.listen<FocusEvent>(this, 'focusin', (e) => {
      // The browser's own keyboard-or-pointer heuristic, on the element that took focus (shadow button or slotted link).
      const target = e.composedPath()[0];
      this.setKeyboardFocus(target instanceof Element && target.matches(':focus-visible'));
      if (this._focusWithin) return;
      this._focusWithin = true;
      if (this.playing) { this._stopped = true; this.syncRotation(); this.syncAutoplay(); }
    });
    this.listen(this, 'focusout', () => {
      setTimeout(() => {
        this._focusWithin = this.matches(':focus-within');
        if (!this._focusWithin) this.setKeyboardFocus(false);
      }, 0);
    });
    // A key pressed after a click turns the focus into keyboard focus; a pointer press turns it back.
    this.listen(this, 'keydown', () => { if (this._focusWithin) this.setKeyboardFocus(true); });
    this.listen(this, 'pointerdown', () => this.setKeyboardFocus(false));
    this.listen(document, 'visibilitychange', () => this.syncAutoplay());

    if (this._index > this.maxIndex()) this._index = this.maxIndex();
    this.syncSlides();
    this.syncControls();
    // A re-render (resize, slide added) can leave the scroll between slides; put it back without animation.
    if (this._track.nearestIndex() !== this._index) this._track.scrollTo(this._index, false);
    this.syncAutoplay();
  }

  protected onMount() {
    this._lastPerView = this.perView();
    this._resize = new ResizeObserver(() => {
      const pv = this.perView();
      if (pv !== this._lastPerView) { this._lastPerView = pv; this.update(); return; }
      this._track?.scrollTo(this._index, false);
    });
    this._resize.observe(this);
  }

  protected onUnmount() {
    this._track?.dispose();
    this._resize?.disconnect();
    this._resize = null;
    this.clearTimer();
  }

  // ── state ──────────────────────────────────────────────────────────────────────────────────────────

  private slides(): HTMLElement[] {
    return Array.from(this.children).filter((c): c is HTMLElement => c instanceof HTMLElement && c.slot === '');
  }

  private perView(): number {
    const raw = parseFloat(getComputedStyle(this).getPropertyValue('--b-carousel-per-view'));
    return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
  }

  private maxIndex(): number {
    return Math.max(0, this.slides().length - this.perView());
  }

  /** step="page": the arrows and autoplay move by the slides in view. Anything else is one slide, as before. */
  private paged(): boolean {
    return this.attr('step') === 'page';
  }

  private stepSize(): number {
    return this.paged() ? this.perView() : 1;
  }

  /**
   * The indexes a dot goes to: every slide position, or with step="page" every page start (0, per-view, 2 × per-view …)
   * and the last full view, so the last page shows full rather than half empty.
   */
  private positions(): number[] {
    const max = this.maxIndex();
    if (!this.paged()) return Array.from({ length: max + 1 }, (_, i) => i);
    const out: number[] = [];
    for (let i = 0; i < max; i += this.perView()) out.push(i);
    out.push(max);
    return out;
  }

  /** The position whose dot is current: the index itself, or with step="page" the page it falls in (a swipe can stop between). */
  private currentPosition(): number {
    if (!this.paged()) return this._index;
    const positions = this.positions();
    if (this._index >= this.maxIndex()) return positions[positions.length - 1];
    let current = 0;
    for (const p of positions) if (p <= this._index) current = p;
    return current;
  }

  /** Navigate: update state at once (so quick presses accumulate), then scroll. */
  private show(index: number, user: boolean): void {
    const i = Math.max(0, Math.min(this.maxIndex(), index));
    if (i !== this._index) this.setIndex(i, user);
    this._track?.scrollTo(i);
  }

  private setIndex(i: number, user: boolean): void {
    this._index = i;
    this.syncSlides();
    this.syncControls();
    this.emit('slide-change', { index: i });
    if (user) {
      const count = this.slides().length;
      const last = Math.min(count, i + this.perView());
      // A page of several slides is said as the range in view: "Slides 4 to 6 of 12".
      const text = this.paged() && last > i + 1
        ? this.label('label-status-page', 'bwc.carousel.statusPage', 'Slides {from} to {to} of {count}', { from: i + 1, to: last, count })
        : this.label('label-status', 'bwc.carousel.status', 'Slide {index} of {count}', { index: i + 1, count });
      announce(this, text, this.$('[role="status"]'));
    }
  }

  private onSlidesChanged(): void {
    // A slide that left must not keep the attributes this component put on it.
    for (const el of Array.from(this._decorated)) {
      if (el.parentElement !== this) this.undecorate(el);
    }
    this.update();
  }

  /**
   * Name each slide "n of m" and make the ones out of view `inert`, so Tab never lands in a slide nobody can
   * see. A consumer's own `role` / `aria-label` on a slide is left alone; ours are marked so they can be
   * updated and removed.
   */
  private syncSlides(): void {
    const slides = this.slides();
    const perView = this.perView();
    const multi = this.maxIndex() > 0;
    const roleSlide = this.label('label-slide', 'bwc.carousel.slide', 'slide');
    slides.forEach((s, i) => {
      if (!s.hasAttribute('data-b-slide')) {
        this._decorated.add(s);
        s.setAttribute('data-b-slide', '');
        if (!s.hasAttribute('role')) s.setAttribute('data-b-slide-role', '');
        if (!s.hasAttribute('aria-label') && !s.hasAttribute('aria-labelledby')) s.setAttribute('data-b-slide-label', '');
      }
      if (s.hasAttribute('data-b-slide-role')) s.setAttribute('role', 'group');
      s.setAttribute('aria-roledescription', roleSlide);
      if (s.hasAttribute('data-b-slide-label')) {
        s.setAttribute('aria-label', this.label('label-slide-name', 'bwc.carousel.slideLabel', '{index} of {count}', { index: i + 1, count: slides.length }));
      }
      s.inert = multi && (i < this._index || i >= this._index + perView);
    });
  }

  private undecorate(s: HTMLElement): void {
    if (s.hasAttribute('data-b-slide-role')) s.removeAttribute('role');
    if (s.hasAttribute('data-b-slide-label')) s.removeAttribute('aria-label');
    s.removeAttribute('aria-roledescription');
    s.removeAttribute('data-b-slide');
    s.removeAttribute('data-b-slide-role');
    s.removeAttribute('data-b-slide-label');
    s.inert = false;
    this._decorated.delete(s);
  }

  private syncControls(): void {
    const loop = this.boolAttr('loop');
    const max = this.maxIndex();
    const prev = this.$<HTMLButtonElement>('.prev');
    const next = this.$<HTMLButtonElement>('.next');
    if (prev) setAtEnd(prev, !loop && this._index <= 0);
    if (next) setAtEnd(next, !loop && this._index >= max);
    const current = this.currentPosition();
    for (const dot of this.$$<HTMLButtonElement>('.dot')) {
      dot.setAttribute('aria-current', String(Number(dot.dataset.index) === current));
    }
  }

  // ── autoplay ───────────────────────────────────────────────────────────────────────────────────────

  /** Autoplay exists at all: asked for, more than one page, and the user has not asked for less motion. */
  private autoplayAllowed(): boolean {
    return this.hasAttribute('autoplay') && this.maxIndex() > 0 && !prefersReducedMotion();
  }

  private get playing(): boolean {
    return this.autoplayAllowed() && !this._stopped;
  }

  private interval(): number {
    const ms = parseInt(this.attr('autoplay'), 10);
    return Number.isFinite(ms) && ms > 0 ? Math.max(100, ms) : 5000;
  }

  private syncAutoplay(): void {
    const run = this.playing && !this._hovered && document.visibilityState !== 'hidden' && this.isConnected;
    if (!run) { this.clearTimer(); return; }
    if (this._timer) return;
    this._timer = setTimeout(() => {
      this._timer = null;
      // Autoplay always wraps — it would otherwise stop at the end with nothing telling the user why.
      this.show(this._index >= this.maxIndex() ? 0 : Math.min(this._index + this.stepSize(), this.maxIndex()), false);
      this.syncAutoplay();
    }, this.interval());
  }

  /** A manual move restarts the countdown, so the next automatic step is a full interval away. */
  private restartAutoplay(): void {
    this.clearTimer();
    this.syncAutoplay();
  }

  private clearTimer(): void {
    if (this._timer) clearTimeout(this._timer);
    this._timer = null;
  }

  private rotationLabel(): string {
    return this.playing
      ? this.label('label-pause', 'bwc.carousel.pause', 'Stop automatic slide show')
      : this.label('label-play', 'bwc.carousel.play', 'Start automatic slide show');
  }

  private rotationIcon(): string {
    return `<span aria-hidden="true">${this.playing ? '&#10074;&#10074;' : '&#9654;'}</span>`;
  }

  private setKeyboardFocus(on: boolean): void {
    this._keyboardFocus = on;
    this.$('.carousel')?.toggleAttribute('data-keyboard-focus', on);
  }

  private syncRotation(): void {
    const btn = this.$('.rotation');
    if (!btn) return;
    btn.setAttribute('aria-label', this.rotationLabel());
    btn.innerHTML = this.rotationIcon();
  }
}

define('b-carousel', BCarousel);
