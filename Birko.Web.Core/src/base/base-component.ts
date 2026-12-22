import { t, onI18nChange } from '../i18n/global.js';
import { interpolate } from '../i18n/interpolate.js';
import { coerceCssLength } from '../css/length.js';

/**
 * Base class for all Birko web components.
 * Provides: Shadow DOM, adopted stylesheets, reactive observed attributes,
 * lifecycle hooks, and template rendering.
 */
export abstract class BaseComponent extends HTMLElement {
  private _initialized = false;
  private _listenerAC: AbortController | null = null;
  private static _uidCounter = 0;
  private _uid = '';
  /**
   * True between the start of onMount() and the first onUpdated(). Cleared by
   * update()/softUpdate() so that if a subclass calls this.update() inside
   * onMount(), connectedCallback skips its own trailing onUpdated() — the first
   * onUpdated() must run exactly once, otherwise listeners wired in onUpdated()
   * (e.g. a save button click handler) get duplicated and fire twice.
   */
  private _pendingFirstUpdate = false;

  // ── Global broadcast — re-render all live components ──

  private static _liveInstances = new Set<BaseComponent>();
  private static _broadcastUnsubs: (() => void)[] = [];

  /**
   * Register a global trigger that re-renders all mounted components.
   * Uses DOM morphing to preserve custom element state (tables, forms, etc.).
   * Typical use: `BaseComponent.onGlobalChange(i18n.onLocaleChange.bind(i18n))`
   * @param subscribe A function that accepts a callback and returns an unsubscribe fn.
   */
  static onGlobalChange(subscribe: (cb: () => void) => () => void): void {
    const unsub = subscribe(() => {
      // Every live instance, including those nested in another component's shadow root: their text comes from
      // t() / label() too, and no attribute of theirs changes on a locale switch (TASK-790). Deepest first, so a
      // host's onUpdated() runs after what it contains has re-rendered and can re-apply state it sets on it
      // (b-ribbon's roving tabindex on its fields' inner inputs).
      const ordered = [...BaseComponent._liveInstances]
        .map((instance) => ({ instance, depth: BaseComponent._shadowDepth(instance) }))
        .sort((a, b) => b.depth - a.depth);
      for (const { instance } of ordered) {
        // A host's re-render may already have removed it.
        if (!instance.isConnected) continue;
        try { instance.softUpdate(); } catch { /* don't let one broken component stop the rest */ }
      }
    });
    BaseComponent._broadcastUnsubs.push(unsub);
  }

  /** How many shadow roots enclose `el`: 0 in the document, 1 inside a component's shadow root, … */
  private static _shadowDepth(el: Node): number {
    let depth = 0;
    for (let root = el.getRootNode(); root instanceof ShadowRoot; root = root.host.getRootNode()) depth++;
    return depth;
  }

  /** Override to declare observed attributes for reactive updates. */
  static get observedAttributes(): string[] {
    return [];
  }

  /** Override to provide component CSS (adopted into Shadow DOM). */
  static get styles(): string {
    return '';
  }

  /** Override to prepend shared CSSStyleSheet objects (parsed once, reused across components). */
  static get sharedStyles(): CSSStyleSheet[] {
    return [];
  }

  /** Override to return the component's HTML template. */
  abstract render(): string;

  /** How the shadow root is attached. A subclass that must change it (form controls, TASK-466) overrides this. */
  protected static get shadowOptions(): ShadowRootInit {
    return { mode: 'open' };
  }

  constructor() {
    super();
    this.attachShadow((this.constructor as typeof BaseComponent).shadowOptions);
  }

  async connectedCallback(): Promise<void> {
    BaseComponent._liveInstances.add(this);
    this._applyStyles();
    // Initial render — populate shadow DOM but skip onUpdated() until after onMount
    try {
      if (this.shadowRoot) {
        BaseComponent._renderFresh(this.shadowRoot, this.render());
      }
    } catch (err) {
      console.error(`${this.constructor.name}: render() threw`, err);
      if (this.shadowRoot) {
        const msg = err instanceof Error ? err.message : String(err);
        this.shadowRoot.innerHTML = `<div style="padding:var(--b-space-md, .75rem);color:var(--b-color-danger, #b91c1c);font:var(--b-text-xs, 0.6875rem)/1.4 var(--b-font-mono, monospace)"><b>${this.constructor.name}</b>: ${msg}</div>`;
      }
      BaseComponent._liveInstances.delete(this);
      return;
    }
    this._initialized = true;
    this._listenerAC = new AbortController();
    this._pendingFirstUpdate = true;
    try {
      await this.onMount();
    } catch (err) {
      console.error(`${this.constructor.name}: onMount() threw`, err);
    }
    // Now that onMount has completed (async data loaded), run the first onUpdated —
    // unless onMount() already triggered one via this.update() (avoids double-wiring).
    if (this._pendingFirstUpdate) {
      // Same guarantee as the morph paths, via the one helper that owns it. The initial `innerHTML`
      // above already upgrades synchronously, so `upgrade()` is a no-op here — but onMount() may have
      // inserted markup of its own, and the invariant should live in exactly one place.
      this._afterRender();
    }
  }

  disconnectedCallback(): void {
    BaseComponent._liveInstances.delete(this);
    this._listenerAC?.abort();
    this._listenerAC = null;
    this.onUnmount();
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (this._initialized && oldValue !== newValue) {
      this.update();
    }
  }

  /** Called after first render. Override for setup logic. */
  protected onMount(): void {}

  /** Called on disconnect. Override for cleanup. */
  protected onUnmount(): void {}

  /**
   * Re-render the component.
   * First render uses innerHTML (fast, no existing DOM to preserve).
   * Subsequent renders use DOM morphing to preserve child custom elements,
   * their internal state (expanded nodes, form values, event listeners), and
   * shadow DOM subtrees.
   */
  protected update(): void {
    if (!this.shadowRoot) return;
    try {
      if (!this._initialized) {
        BaseComponent._renderFresh(this.shadowRoot, this.render());
      } else {
        const tpl = document.createElement('template');
        tpl.innerHTML = this.render();
        BaseComponent._morphChildren(this.shadowRoot, tpl.content);
      }
    } catch (err) {
      console.error(`${this.constructor.name}: render() threw during update`, err);
      return;
    }
    // Abort previous listeners registered via listen(), then create fresh signal
    this._afterRender();
  }

  /**
   * Force a full re-render via innerHTML, bypassing the DOM morph.
   *
   * The morph in update() preserves existing child nodes to keep custom-element state, but it is the
   * WRONG strategy when the rendered STRUCTURE changes wholesale (e.g. a `<b-form>` swapping schemas
   * between create and edit): the positional morph can leave stale field nodes behind (a dropped field
   * lingers, so `[data-field="…"]` for a create-only field still resolves inside the edit form). Use
   * this when a re-render must start from a clean slate; state preservation is irrelevant because the
   * caller repopulates values immediately afterwards (setSchema → reset()/setValues()).
   */
  protected forceRender(): void {
    if (!this.shadowRoot) return;
    try {
      BaseComponent._renderFresh(this.shadowRoot, this.render());
    } catch (err) {
      console.error(`${this.constructor.name}: render() threw during forceRender`, err);
      return;
    }
    this._afterRender();
  }

  /**
   * Soft-update: morph the DOM in place instead of replacing innerHTML.
   * Preserves custom elements and their internal state (table data, form values, event listeners).
   * Used by onGlobalChange (e.g. locale switch) to avoid destroying component trees.
   */
  protected softUpdate(): void {
    if (!this.shadowRoot) return;
    try {
      const tpl = document.createElement('template');
      tpl.innerHTML = this.render();
      BaseComponent._morphChildren(this.shadowRoot, tpl.content);
    } catch (err) {
      console.error(`${this.constructor.name}: render() threw during softUpdate`, err);
      return;
    }
    this._afterRender();
  }

  /**
   * Hand control back to the subclass after a re-render: reset the `listen()` signal, clear the
   * first-update latch, then call `onUpdated()`.
   *
   * `customElements.upgrade()` runs FIRST and is not optional. `update()`/`softUpdate()` render into a
   * detached `<template>` and morph CLONES of its nodes in; elements parsed into a template live in an
   * inert document and are never upgraded there, and inserting them into the connected tree only
   * ENQUEUES the upgrade reaction rather than running it. Without this call, `onUpdated()` could be
   * handed a custom element that is still a plain `HTMLElement` — `el.setItems is not a function`,
   * `el.setConfig is not a function` — intermittently, depending on whether the element was newly
   * inserted by the morph or preserved from the previous render. `customElements.upgrade(root)`
   * upgrades the subtree synchronously, so `onUpdated()` always sees a live DOM.
   *
   * Found as an intermittent crash on a consumer page whose element is data-gated: when its data was
   * already loaded the element came from the initial `innerHTML` (parsed into the connected root, so
   * upgraded synchronously) and worked; when the data arrived after first render the morph inserted it
   * and the upgrade was still pending. Consumers must not have to guess which case they are in.
   */
  private _afterRender(): void {
    if (this.shadowRoot) customElements.upgrade(this.shadowRoot);
    this._listenerAC?.abort();
    this._listenerAC = new AbortController();
    this._pendingFirstUpdate = false;
    this.onUpdated();
  }

  /** Called after each re-render. Override to bind events. */
  protected onUpdated(): void {}

  /** Query an element inside the shadow DOM. */
  protected $<T extends HTMLElement>(selector: string): T | null {
    return this.shadowRoot?.querySelector<T>(selector) ?? null;
  }

  /** Query all elements inside the shadow DOM. */
  protected $$<T extends HTMLElement>(selector: string): T[] {
    return Array.from(this.shadowRoot?.querySelectorAll<T>(selector) ?? []);
  }

  /** Query a child component inside the shadow DOM with typed access to its API. */
  protected child<T extends BaseComponent>(selector: string): T | null {
    return this.shadowRoot?.querySelector<HTMLElement>(selector) as T | null;
  }

  /**
   * Add an event listener that is automatically removed on the next update() cycle.
   * Use this in onUpdated() instead of raw addEventListener to prevent duplicate
   * listeners when DOM morphing preserves elements across re-renders.
   *
   * Generic over the event type so consumers can pass `(e: KeyboardEvent) => void`
   * without losing strict typing.
   */
  protected listen<T extends Event = Event>(
    target: EventTarget,
    event: string,
    handler: (e: T) => void,
    options?: AddEventListenerOptions,
  ): void {
    target.addEventListener(event, handler as EventListener, { ...options, signal: this._listenerAC?.signal });
  }

  /** Dispatch a typed custom event that bubbles through Shadow DOM. */
  protected emit<T>(name: string, detail?: T): void {
    this.dispatchEvent(new CustomEvent(name, {
      detail,
      bubbles: true,
      composed: true,
    }));
  }

  /**
   * Stable, unique-per-instance id prefix, allocated lazily on first access.
   * Use it to mint deterministic element ids inside the shadow root that survive
   * re-renders (e.g. `${this.uid}-error` linked from a control's aria-describedby).
   */
  protected get uid(): string {
    if (!this._uid) this._uid = `b${(BaseComponent._uidCounter++).toString(36)}`;
    return this._uid;
  }

  /** Read an attribute as string, with fallback. */
  protected attr(name: string, fallback = ''): string {
    return this.getAttribute(name) ?? fallback;
  }

  /** Read an attribute as boolean (present = true). */
  protected boolAttr(name: string): boolean {
    return this.hasAttribute(name);
  }

  /** Read an attribute as number, with fallback. */
  protected numAttr(name: string, fallback = 0): number {
    const v = this.getAttribute(name);
    return v !== null ? Number(v) : fallback;
  }

  /**
   * Read an attribute as a CSS length, coercing a bare number to `unit` (default `px`).
   * `lengthAttr('height', '300px')` turns `height="160"` into `"160px"` while passing
   * explicit units (`"20rem"`, `"50%"`) through unchanged — safe to drop straight into an
   * inline `style`. See {@link coerceCssLength}.
   */
  protected lengthAttr(name: string, fallback = '', unit = 'px'): string {
    return coerceCssLength(this.getAttribute(name) ?? fallback, unit);
  }

  /**
   * Resolve a user-facing label with explicit override > global i18n > English fallback.
   * Priority:
   *   1. If `attrName` is set on the element, that attribute value wins (back-compat).
   *   2. Otherwise, look up `key` via the global i18n singleton.
   *   3. If the key is missing, interpolate params into `fallback`.
   *
   * @param attrName Attribute name consumers may set for a per-instance override.
   * @param key      Canonical translation key (e.g. `bwc.common.close`).
   * @param fallback English fallback used when no attribute and no translation.
   * @param params   Optional interpolation parameters (`{name}` → value).
   */
  protected label(
    attrName: string,
    key: string,
    fallback: string,
    params?: Record<string, string | number>,
  ): string {
    const raw = this.getAttribute(attrName);
    if (raw !== null) {
      return interpolate(raw, params);
    }
    return t(key, params, fallback);
  }

  private _applyStyles(): void {
    const ctor = this.constructor as typeof BaseComponent;
    const shared = ctor.sharedStyles;
    const css = ctor.styles;
    if (!this.shadowRoot) return;
    const sheets: CSSStyleSheet[] = [...shared];
    if (css) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      sheets.push(sheet);
    }
    if (sheets.length) {
      this.shadowRoot.adoptedStyleSheets = sheets;
    }
  }

  // ── DOM morphing — update in place without destroying custom elements ──

  /**
   * The attribute names each element's parent render gave it (TASK-962). A redraw removes an attribute only when the
   * parent rendered it last time and no longer does, so one a component set on itself (b-kanban `stacked`, b-checkbox
   * `checked`, b-tabs `active`) survives its parent's redraw. An element with no record keeps the old rule.
   */
  private static _rendered = new WeakMap<Element, Set<string>>();

  private static _attrNames(el: Element): Set<string> {
    return new Set(Array.from(el.attributes, a => a.name));
  }

  /** Render `html` into `root` from scratch, and record what it rendered on each element. */
  private static _renderFresh(root: ShadowRoot, html: string): void {
    root.innerHTML = html;
    // innerHTML upgrades and connects child components, which may set attributes on themselves at once, so the record
    // comes from an inert parse of the same markup, walked beside the live tree.
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    BaseComponent._recordBeside(root, tpl.content);
  }

  private static _recordBeside(live: ParentNode, fresh: ParentNode): void {
    const l = Array.from(live.children);
    const f = Array.from(fresh.children);
    const n = Math.min(l.length, f.length);
    for (let i = 0; i < n; i++) {
      // A child that rearranged its own light DOM on connect: stop here; what is not recorded keeps the old rule.
      if (l[i].tagName !== f[i].tagName) return;
      BaseComponent._rendered.set(l[i], BaseComponent._attrNames(f[i]));
      if (f[i].getAttribute('data-morph') === 'skip') continue;
      BaseComponent._recordBeside(l[i], f[i]);
    }
  }

  /** Record a subtree cloned from a render, before it is inserted (its attributes are all the parent's). */
  private static _recordClone(node: Node): Node {
    if (node instanceof Element) BaseComponent._rendered.set(node, BaseComponent._attrNames(node));
    if (node instanceof Element || node instanceof DocumentFragment) {
      node.querySelectorAll('*').forEach(el => BaseComponent._rendered.set(el, BaseComponent._attrNames(el)));
    }
    return node;
  }

  private static _morphChildren(parent: ParentNode, fresh: ParentNode): void {
    const oldCh = Array.from(parent.childNodes);
    const newCh = Array.from(fresh.childNodes);
    const min = Math.min(oldCh.length, newCh.length);

    for (let i = 0; i < min; i++) {
      BaseComponent._morphNode(parent, oldCh[i], newCh[i]);
    }
    // Append new nodes
    for (let i = min; i < newCh.length; i++) {
      parent.appendChild(BaseComponent._recordClone(newCh[i].cloneNode(true)));
    }
    // Remove excess old nodes (reverse order to avoid index shift)
    for (let i = oldCh.length - 1; i >= min; i--) {
      parent.removeChild(oldCh[i]);
    }
  }

  private static _morphNode(parent: ParentNode, old: ChildNode, fresh: ChildNode): void {
    // Different node types → replace
    if (old.nodeType !== fresh.nodeType) {
      parent.replaceChild(BaseComponent._recordClone(fresh.cloneNode(true)), old);
      return;
    }
    // Text / comment → update content
    if (old.nodeType === Node.TEXT_NODE || old.nodeType === Node.COMMENT_NODE) {
      if (old.textContent !== fresh.textContent) old.textContent = fresh.textContent;
      return;
    }
    if (old.nodeType !== Node.ELEMENT_NODE) return;

    const oldEl = old as Element;
    const freshEl = fresh as Element;

    // Different tag, or a different id: another element, not this one changed → replace the entire subtree. Kept in
    // place, a node shifted by an earlier sibling became an element with another id and kept what was attached to
    // the old one: its listeners and the attributes set on it at runtime (TASK-967: Symbio's #batch-save-btn became
    // #add-save-btn and still ran the batch handler, and its `data-wired` mark kept the page from wiring it again).
    const oldId = oldEl.getAttribute('id');
    const freshId = freshEl.getAttribute('id');
    if (oldEl.tagName !== freshEl.tagName || (oldId && freshId && oldId !== freshId)) {
      parent.replaceChild(BaseComponent._recordClone(fresh.cloneNode(true)), old);
      return;
    }
    // Same tag — sync attributes. Remove only what the parent rendered last time and no longer does (TASK-962).
    const rendered = BaseComponent._rendered.get(oldEl);
    for (const a of Array.from(oldEl.attributes)) {
      if (freshEl.hasAttribute(a.name)) continue;
      if (rendered && !rendered.has(a.name)) continue;
      // A <dialog>'s `open` is set by show() / showModal(), never by render(): removing it closed an open
      // modal whenever its host re-rendered, e.g. on a title change (TASK-791). Close a dialog with close().
      if (a.name === 'open' && oldEl instanceof HTMLDialogElement) continue;
      oldEl.removeAttribute(a.name);
    }
    for (const a of Array.from(freshEl.attributes)) {
      if (oldEl.getAttribute(a.name) !== a.value) oldEl.setAttribute(a.name, a.value);
    }
    BaseComponent._rendered.set(oldEl, BaseComponent._attrNames(freshEl));
    // Imperatively-managed subtrees: containers whose children are populated outside
    // render() (e.g. detail panels / drawers filled via `el.innerHTML = ...`) mark
    // themselves with `data-morph="skip"`. Sync their own attributes, but leave their
    // children alone so a re-render (incl. softUpdate on locale change) doesn't wipe
    // the injected content. render() must declare these containers as empty.
    if (freshEl.getAttribute('data-morph') === 'skip') return;
    // Self-rendering custom elements (shadow DOM, no light DOM children from parent)
    // manage their own rendering — only sync attributes, don't recurse.
    // Container components (b-card, b-modal, etc.) have light DOM children via slots
    // and MUST be recursed into so the parent can update slotted content.
    if (oldEl.shadowRoot && !freshEl.childNodes.length) return;
    // Recurse into light DOM children (plain elements + container components)
    BaseComponent._morphChildren(oldEl, freshEl);
  }
}

/** Register a web component with its tag name. */
export function define(tag: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(tag)) {
    customElements.define(tag, ctor);
  }
}

// Auto re-render all mounted components when the global i18n locale changes.
BaseComponent.onGlobalChange((cb) => onI18nChange(() => cb()));
