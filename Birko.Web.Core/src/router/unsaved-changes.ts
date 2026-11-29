import type { Router } from './router.js';

/**
 * TASK-602 — the values a form mounted with, compared by value with what it holds now. Typing a value and typing it back
 * reads as clean, and there is no per-field bookkeeping: a page snapshots the model it renders, and asks
 * {@link isDirty} with the model it would save. {@link reset} after a save, so leaving a saved form does not prompt.
 *
 * Take the baseline from the model, **not by reading the controls back after render**: a `b-*` input fills in after the
 * page's first render, so a baseline read too early differs from the filled form and an untouched form asks (Reps
 * TASK-151, on the device).
 */
export class FormBaseline<T> {
  private _snapshot: string;

  constructor(model: T) {
    this._snapshot = snapshot(model);
  }

  /** True when `current` differs from the baseline by value. */
  isDirty(current: T): boolean {
    return snapshot(current) !== this._snapshot;
  }

  /** Makes `model` the new baseline, after a save. */
  reset(model: T): void {
    this._snapshot = snapshot(model);
  }
}

/**
 * A stable, by-value form of a model: object keys sorted, `undefined` and `''` read as `null` (an emptied field and an
 * unset one are the same to the user), dates as ISO text.
 */
function snapshot(value: unknown): string {
  return JSON.stringify(normalize(value));
}

function normalize(value: unknown): unknown {
  if (value === undefined || value === '') return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalize);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as object).sort()) out[key] = normalize((value as Record<string, unknown>)[key]);
    return out;
  }
  return value;
}

/** What {@link guardUnsavedChanges} needs from the page. */
export interface UnsavedChangesOptions {
  /** Whether the page holds input that leaving would lose (typically `() => baseline.isDirty(readForm())`). */
  isDirty: () => boolean;
  /**
   * Asks the user whether to leave anyway; `true` leaves. Pass the app's own dialog, e.g. `confirmDiscard` from
   * `birko-web-components/dialogs`, never `window.confirm` (TASK-062).
   */
  confirmLeave: () => Promise<boolean>;
}

/**
 * TASK-602 — guards a page with unsaved input: the router asks `confirmLeave` before an in-app navigation (a link, the
 * bottom nav, `navigate()`, the back button or gesture) while `isDirty()`, and the browser warns on a reload or tab
 * close (`beforeunload`, its own generic text; the user's decision, 2026-11-28). A clean page leaves without a prompt.
 * Returns the function that removes both; call it when the page is torn down. The router also drops its guard itself
 * once a leave goes ahead.
 */
export function guardUnsavedChanges(router: Router, options: UnsavedChangesOptions): () => void {
  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!options.isDirty()) return;
    event.preventDefault();
    event.returnValue = '';
  };
  const guard = (): boolean | Promise<boolean> => (options.isDirty() ? options.confirmLeave() : true);
  router.setLeaveGuard(guard);
  window.addEventListener('beforeunload', onBeforeUnload);
  return () => {
    router.clearLeaveGuard(guard);
    window.removeEventListener('beforeunload', onBeforeUnload);
  };
}
