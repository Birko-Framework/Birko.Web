/**
 * The scrolling half of a slide viewer, shared by `b-carousel` and `b-gallery`.
 *
 * The viewport is a native horizontal scroll container with `scroll-snap`, so touch swipe, trackpad and
 * momentum come from the browser rather than from a hand-rolled gesture engine. This adds the three things
 * the browser does not: which slide the scroll has **settled** on, scrolling **to** a slide without
 * scrolling the page, and dragging with a **mouse** (desktop has no native drag-to-scroll).
 */

type Listen = (target: EventTarget, event: string, handler: (e: Event) => void, options?: AddEventListenerOptions) => void;

export interface SlideTrackOptions {
  /** The scroll container. Its direct (or slotted) children are the slides. */
  viewport: HTMLElement;
  /** The slides, in order. */
  slides: () => HTMLElement[];
  /** Slides visible at once; the last reachable index is `count - perView`. */
  perView: () => number;
  /** Called when a scroll — swipe, drag or programmatic — comes to rest, with the slide it rests on. */
  onSettle: (index: number) => void;
}

/** A drag must travel this far before it counts as a swipe rather than a click. */
const DRAG_THRESHOLD_PX = 5;
/** A released drag this far from where it started moves one slide, even short of halfway. */
const FLICK_PX = 40;
/** Fallback settle delay for engines without `scrollend`. */
const SETTLE_MS = 150;
/**
 * Whether the engine fires `scrollend`. Where it does, it is the only settle signal: the `scroll` debounce also fired
 * whenever the main thread stalled for SETTLE_MS during a smooth scroll (a busy page), settling on whatever slide the
 * scroll had reached, so the index jumped and `slide-change` and the announcement fired for a slide nobody chose
 * (TASK-745, measured under the Playground's grid benchmark and locale switches).
 */
const HAS_SCROLLEND = typeof window !== 'undefined' && 'onscrollend' in window;
/** How many times a programmatic scroll that the engine ended short of its slide is re-issued before landing it at once. */
const MAX_RESUMES = 3;
/**
 * How long a smooth programmatic scroll may take before it is finished at once. Measured (TASK-985): on a busy page
 * Chrome can leave a smooth scroll part-way with no further `scrollend`, so nothing settled it and the carousel kept
 * the index it was sent to while showing an earlier slide (2 of 20 full Playground runs). A smooth scroll takes well
 * under this.
 */
const WATCHDOG_MS = 1000;

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class SlideTrack {
  private _settleTimer: ReturnType<typeof setTimeout> | null = null;
  private _drag: { x: number; scroll: number; from: number; moved: boolean; id: number } | null = null;
  private _suppressClick = false;
  /**
   * Where the last smooth programmatic scroll is going, until it arrives or the user takes over. Measured: under a long
   * main-thread stall Chrome ends a smooth scroll early, firing `scrollend` at the start, then the scroll carries on;
   * settling there jumped the index back and announced a slide nobody chose (TASK-745). A settle short of the target,
   * with no user input since, re-issues the scroll instead.
   */
  private _pending: { index: number; resumes: number } | null = null;
  private _watchdog: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly o: SlideTrackOptions) {}

  /** Re-arm the watchdog for the pending smooth scroll (TASK-985). */
  private armWatchdog(): void {
    if (this._watchdog) clearTimeout(this._watchdog);
    this._watchdog = setTimeout(() => {
      this._watchdog = null;
      const pending = this._pending;
      if (pending && this.nearestIndex() !== pending.index) this.land(pending.index);
    }, WATCHDOG_MS);
  }

  /** Finish a programmatic scroll at once on the slide it was sent to, and settle there. */
  private land(index: number): void {
    const slide = this.o.slides()[index];
    this._pending = null;
    if (this._watchdog) { clearTimeout(this._watchdog); this._watchdog = null; }
    if (slide) this.o.viewport.scrollTo({ left: this.offsetOf(slide), behavior: 'auto' });
    this.o.onSettle(index);
  }

  get count(): number { return this.o.slides().length; }

  get maxIndex(): number {
    return Math.max(0, this.count - Math.max(1, Math.floor(this.o.perView())));
  }

  /** The slide's scroll offset inside the viewport — measured, so gaps and per-view widths need no maths here. */
  private offsetOf(slide: HTMLElement): number {
    const vp = this.o.viewport;
    return slide.getBoundingClientRect().left - vp.getBoundingClientRect().left + vp.scrollLeft;
  }

  /** The reachable slide whose start is nearest the current scroll position. */
  nearestIndex(): number {
    const vp = this.o.viewport;
    const slides = this.o.slides();
    const max = this.maxIndex;
    // At the very end the last page may not align to a slide start (snap stops at the edge).
    if (vp.scrollLeft >= vp.scrollWidth - vp.clientWidth - 1 && vp.scrollWidth > vp.clientWidth) return max;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i <= max && i < slides.length; i++) {
      const d = Math.abs(this.offsetOf(slides[i]) - vp.scrollLeft);
      if (d < bestDist) { best = i; bestDist = d; }
    }
    return best;
  }

  /** Scroll the viewport (never the page) to slide `index`, clamped. Smooth unless reduced motion. */
  scrollTo(index: number, smooth = true): void {
    const slides = this.o.slides();
    const i = Math.max(0, Math.min(this.maxIndex, index));
    const slide = slides[i];
    if (!slide) return;
    const behavior: ScrollBehavior = smooth && !prefersReducedMotion() ? 'smooth' : 'auto';
    this._pending = behavior === 'smooth' ? { index: i, resumes: 0 } : null;
    if (this._pending) this.armWatchdog();
    this.o.viewport.scrollTo({ left: this.offsetOf(slide), behavior });
    if (behavior === 'auto') this.scheduleSettle(0);
  }

  /** Wire scroll settling and mouse drag. Call after every render, with the component's `listen`. */
  bind(listen: Listen): void {
    const vp = this.o.viewport;
    if (!HAS_SCROLLEND) listen(vp, 'scroll', () => { if (!this._drag) this.scheduleSettle(SETTLE_MS); }, { passive: true });
    listen(vp, 'scrollend', () => { if (!this._drag) this.scheduleSettle(0); });
    // The user taking over: wherever their scroll comes to rest is the answer, not the last programmatic target.
    for (const ev of ['pointerdown', 'wheel', 'touchstart', 'keydown']) listen(vp, ev, () => { this._pending = null; }, { passive: true });

    listen(vp, 'pointerdown', (e) => {
      const pe = e as PointerEvent;
      // Touch and pen scroll natively; only a mouse needs the drag.
      if (pe.pointerType !== 'mouse' || pe.button !== 0 || this.count < 2) return;
      this._drag = { x: pe.clientX, scroll: vp.scrollLeft, from: this.nearestIndex(), moved: false, id: pe.pointerId };
    });
    listen(vp, 'pointermove', (e) => {
      const pe = e as PointerEvent;
      const d = this._drag;
      if (!d || pe.pointerId !== d.id) return;
      const dx = pe.clientX - d.x;
      if (!d.moved && Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      if (!d.moved) {
        d.moved = true;
        vp.classList.add('dragging');
        try { vp.setPointerCapture(d.id); } catch { /* a synthetic pointer has nothing to capture */ }
      }
      vp.scrollLeft = d.scroll - dx;
    });
    const end = (e: Event) => {
      const pe = e as PointerEvent;
      const d = this._drag;
      if (!d || pe.pointerId !== d.id) return;
      this._drag = null;
      if (!d.moved) return;
      vp.classList.remove('dragging');
      try { vp.releasePointerCapture(d.id); } catch { /* see above */ }
      // A drag ends in a click on whatever was under the pointer; a slide that is a link must not follow it.
      this._suppressClick = true;
      setTimeout(() => { this._suppressClick = false; }, 0);
      const dx = d.x - pe.clientX;
      const target = Math.abs(dx) >= FLICK_PX && this.nearestIndex() === d.from
        ? d.from + Math.sign(dx)
        : this.nearestIndex();
      this.scrollTo(target);
    };
    listen(vp, 'pointerup', end);
    listen(vp, 'pointercancel', end);
    listen(vp, 'click', (e) => {
      if (!this._suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
    }, { capture: true });
    // Images and links are draggable by default, which would hijack the mouse drag.
    listen(vp, 'dragstart', (e) => e.preventDefault());
  }

  private scheduleSettle(ms: number): void {
    if (this._settleTimer) clearTimeout(this._settleTimer);
    this._settleTimer = setTimeout(() => {
      this._settleTimer = null;
      const at = this.nearestIndex();
      const pending = this._pending;
      const slide = pending ? this.o.slides()[pending.index] : undefined;
      if (pending && slide && at !== pending.index) {
        if (pending.resumes < MAX_RESUMES) {
          pending.resumes++;
          this.armWatchdog();
          this.o.viewport.scrollTo({ left: this.offsetOf(slide), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        } else {
          // Out of resumes: land on the slide that was asked for rather than settle on one nobody chose (TASK-985).
          this.land(pending.index);
        }
        return;
      }
      this._pending = null;
      if (this._watchdog) { clearTimeout(this._watchdog); this._watchdog = null; }
      this.o.onSettle(at);
    }, ms);
  }

  dispose(): void {
    if (this._settleTimer) clearTimeout(this._settleTimer);
    this._settleTimer = null;
    if (this._watchdog) clearTimeout(this._watchdog);
    this._watchdog = null;
  }
}

/**
 * Mark a prev / next arrow as at (or away from) its end. `aria-disabled`, never `disabled` (TASK-1115): a button that
 * becomes disabled loses focus, so the press that reached the first or last slide dropped focus to the page, and a
 * screen reader started reading the page again. An aria-disabled button keeps focus, is read as unavailable, and looks
 * the same (slideNav sheet); its click handler checks `atEnd` and does nothing.
 */
export function setAtEnd(button: HTMLButtonElement, atEnd: boolean): void {
  if (atEnd) button.setAttribute('aria-disabled', 'true');
  else button.removeAttribute('aria-disabled');
}

/** Whether an arrow is at its end (see `setAtEnd`). */
export function atEnd(button: Element): boolean {
  return button.getAttribute('aria-disabled') === 'true';
}
