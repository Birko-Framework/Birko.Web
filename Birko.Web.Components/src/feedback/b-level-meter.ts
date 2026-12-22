import { BaseComponent, define } from 'birko-web-core';
import { escapeAttr } from '../dom-utils';

/** One zone: from `start` (0–1) up to the next zone's start, segments are drawn in `color`. */
export interface LevelZone {
  start: number;
  color: string;
}

/**
 * A segmented level meter with a peak hold (Birko TASK-1114, FEATURE-015 D18; the desktop's `BLevelMeter`, TASK-672).
 * Shows `level` as lit segments coloured by zones and `peak` as a line. For audio and for any "how full / how high" value:
 * a quota, a load, a reversed "bad when low" gauge (zones that start red). With no zones it is green / yellow / red at
 * 0 / 0.6 / 0.85 from the success / warning / danger tokens. Read as a meter (`role="meter"`, 0–100) by assistive tech.
 */
export class BLevelMeter extends BaseComponent {
  static get observedAttributes() {
    return ['level', 'peak', 'segments', 'orientation', 'zones', 'label'];
  }

  /** The default zones, as the desktop's (D18). */
  static readonly defaultZones: readonly LevelZone[] = [
    { start: 0, color: 'var(--b-color-success)' },
    { start: 0.6, color: 'var(--b-color-warning)' },
    { start: 0.85, color: 'var(--b-color-danger)' },
  ];

  private _zones: LevelZone[] | null = null;
  private _batching = false;

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    // setLevel() sets two attributes and renders once itself.
    if (this._batching) return;
    super.attributeChangedCallback(name, oldValue, newValue);
  }

  static get styles() {
    return `
      :host {
        display: inline-block;
        width: var(--b-level-meter-thickness, 0.875rem);
        height: var(--b-level-meter-length, 7.5rem);
      }
      :host([orientation="horizontal"]) {
        display: block;
        width: 100%;
        height: var(--b-level-meter-thickness, 0.875rem);
      }
      :host([hidden]) { display: none; }
      .meter {
        position: relative;
        box-sizing: border-box;
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column-reverse;
        gap: var(--b-level-meter-gap, 2px);
        padding: var(--b-level-meter-gap, 2px);
        background: var(--b-level-meter-track, var(--b-bg-tertiary));
        border-radius: var(--b-radius-sm);
      }
      :host([orientation="horizontal"]) .meter { flex-direction: row; }
      .seg {
        flex: 1 1 0;
        min-width: 0;
        min-height: 0;
        border-radius: calc(var(--b-radius-sm) / 2);
      }
      .seg.unlit { opacity: var(--b-level-meter-unlit-opacity, 0.18); }
      .peak {
        position: absolute;
        left: 1px;
        right: 1px;
        height: 2px;
        background: var(--b-level-meter-peak, var(--b-text));
        transform: translateY(50%);
      }
      :host([orientation="horizontal"]) .peak {
        top: 1px;
        bottom: 1px;
        left: auto;
        right: auto;
        width: 2px;
        height: auto;
        transform: translateX(-50%);
      }
    `;
  }

  /** The zones, any number and order; `null` or an empty list restores the defaults. */
  setZones(zones: LevelZone[] | null): void {
    this._zones = zones && zones.length ? zones.map((z) => ({ start: Number(z.start), color: String(z.color) })) : null;
    this.update();
  }

  /** Sets the level (and the peak) in ONE render, for a meter updated many times a second. The attributes still
   *  follow, so the state stays readable from the outside. */
  setLevel(level: number, peak?: number): void {
    this._batching = true;
    try {
      this.setAttribute('level', String(level));
      if (peak !== undefined) this.setAttribute('peak', String(peak));
    } finally {
      this._batching = false;
    }
    this.update();
  }

  /** 0–1, clamped; NaN reads 0. */
  private static clamp01(v: number): number {
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
  }

  private num(name: string, fallback: number): number {
    const raw = this.getAttribute(name);
    if (raw === null || raw.trim() === '') return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  }

  /** How many segments the meter has (at least 1). */
  get segmentCount(): number {
    return Math.max(1, Math.floor(this.num('segments', 16)));
  }

  /** How many segments the level lights. */
  get litSegments(): number {
    return Math.floor(BLevelMeter.clamp01(this.num('level', 0)) * this.segmentCount + 1e-9);
  }

  /** The segment whose far edge the peak line marks, or -1 for no peak. */
  get peakSegment(): number {
    const p = BLevelMeter.clamp01(this.num('peak', 0));
    return p <= 0 ? -1 : Math.max(0, Math.ceil(p * this.segmentCount - 1e-9) - 1);
  }

  /** The zones in effect: set by script, else the `zones` attribute, else the defaults. */
  get zones(): readonly LevelZone[] {
    if (this._zones) return this._zones;
    const parsed = BLevelMeter.parseZones(this.getAttribute('zones'));
    return parsed.length ? parsed : BLevelMeter.defaultZones;
  }

  /**
   * `"0:var(--b-color-danger), 0.15:#f59e0b"`: comma-separated `start:colour` pairs (commas inside a colour's
   * parentheses are kept). A colour must be a plain CSS colour or `var(...)`: anything else is dropped, since it ends up
   * in a style attribute.
   */
  static parseZones(raw: string | null): LevelZone[] {
    if (!raw) return [];
    const parts: string[] = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '(') depth++;
      else if (raw[i] === ')') depth--;
      else if (raw[i] === ',' && depth === 0) { parts.push(raw.slice(start, i)); start = i + 1; }
    }
    parts.push(raw.slice(start));
    const zones: LevelZone[] = [];
    for (const part of parts) {
      const colon = part.indexOf(':');
      if (colon < 0) continue;
      const at = Number(part.slice(0, colon).trim());
      const color = part.slice(colon + 1).trim();
      if (Number.isFinite(at) && BLevelMeter.safeColor(color)) zones.push({ start: at, color });
    }
    return zones;
  }

  /** The only CSS functions a zone colour may use: colour functions and var(). Anything else (url(), image-set()…) could
   *  make the browser fetch something, which a colour never needs. */
  private static readonly colorFunctions = new Set(['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch',
    'color', 'color-mix', 'var']);

  /** A colour safe to put in a style attribute: colour syntax only (hex, a named colour, a colour function, var(--…)). */
  static safeColor(color: string): boolean {
    if (!/^[#a-zA-Z0-9(),.%\s-]+$/.test(color)) return false;
    for (const m of color.matchAll(/([a-zA-Z-]+)\s*\(/g)) {
      if (!BLevelMeter.colorFunctions.has(m[1].toLowerCase())) return false;
    }
    // var() names a custom property, nothing else.
    for (const m of color.matchAll(/var\s*\(\s*([^,)\s]*)/gi)) {
      if (!/^--[a-zA-Z0-9-]+$/.test(m[1])) return false;
    }
    return true;
  }

  /** The colour of segment `index` (0 = the empty end), by the zone its start has reached. */
  zoneColorFor(index: number): string {
    return BLevelMeter.colorAt(index, this.segmentCount, this.zones.filter((z) => BLevelMeter.safeColor(z.color)));
  }

  private static colorAt(index: number, count: number, zones: readonly LevelZone[]): string {
    const at = index / count;
    let best: LevelZone | null = null;
    for (const z of zones) if (z.start <= at + 1e-9 && (!best || z.start > best.start)) best = z;
    // A segment below every zone's start takes the lowest zone, so a list that starts above 0 still colours it.
    if (!best) best = [...zones].sort((a, b) => a.start - b.start)[0] ?? null;
    return best?.color ?? 'transparent';
  }

  render() {
    const n = this.segmentCount;
    const lit = this.litSegments;
    const level = BLevelMeter.clamp01(this.num('level', 0));
    const label = this.label('label', 'bwc.levelMeter.label', 'Level');
    // The zones are parsed and filtered once per render, not once per segment.
    const zones = this.zones.filter((z) => BLevelMeter.safeColor(z.color));
    let segs = '';
    for (let i = 0; i < n; i++) {
      segs += `<div class="seg${i < lit ? '' : ' unlit'}" style="background:${escapeAttr(BLevelMeter.colorAt(i, n, zones))}"></div>`;
    }
    const peak = this.peakSegment;
    // The peak line sits on the far edge of its segment: that share of the meter's length, from the empty end.
    const edge = peak < 0 ? null : ((peak + 1) / n) * 100;
    const horizontal = this.getAttribute('orientation') === 'horizontal';
    const peakLine = edge === null ? ''
      : `<div class="peak" aria-hidden="true" style="${horizontal ? `left:${edge.toFixed(3)}%` : `bottom:${edge.toFixed(3)}%`}"></div>`;
    return `<div class="meter" part="meter" role="meter" aria-label="${escapeAttr(label)}"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(level * 1000) / 10}"
      aria-orientation="${horizontal ? 'horizontal' : 'vertical'}">${segs}${peakLine}</div>`;
  }
}

define('b-level-meter', BLevelMeter);
