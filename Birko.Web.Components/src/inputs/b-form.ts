import { BaseComponent, define, t as globalT, parseDecimal } from 'birko-web-core';
import { isActivationKey, escapeAttr, escapeHtml } from '../dom-utils';
import { renderLabel } from './label-hint';
import { formFieldSheet } from '../shared-styles';
// Every control a schema field can render.
import './b-checkbox.js';
import './b-country-select.js';
import './b-date-picker.js';
import './b-date-range-picker.js';
import './b-datetime-picker.js';
import './b-file-upload.js';
import './b-input.js';
import './b-markdown-editor.js';
import './b-multi-select.js';
import './b-option-group.js';
import './b-radio.js';
import './b-range.js';
import './b-search-input.js';
import './b-select.js';
import './b-switch.js';
import './b-tag-input.js';
import './b-textarea.js';
import './b-time.js';

// ── Types ──

// `(string & {})` hints the known literals via IntelliSense while still accepting
// plain `string` from inline object literals (where TS widens `type: 'text'`).
export type FieldType =
  | 'text' | 'password' | 'email' | 'number' | 'percent' | 'decimal'
  | 'textarea' | 'markdown' | 'select' | 'multi-select' | 'tags'
  | 'checkbox' | 'switch' | 'radio' | 'search'
  | 'option-group' | 'file' | 'range' | 'date' | 'datetime' | 'date-range' | 'time' | 'country' | 'custom'
  | 'tel' | 'url' | 'color' | 'month' | 'week' | 'datetime-local'
  | (string & {});

/**
 * Every field type b-form renders itself (TASK-929): the one list `_fieldTag` and the unknown-type check share. Keep it
 * in step with {@link FieldType}. A type outside it and the registry is not drawn as a text box any more: the field
 * shows an error naming itself and the type, and the rest of the form works.
 *
 * The last row are HTML input types. b-form has always drawn them as its plain text box and collected their value, and
 * consumers use them (Symbio's profile phone is `tel`, found at the v0.5.12 review), so they stay accepted, unchanged.
 */
export const BUILT_IN_FIELD_TYPES: ReadonlySet<string> = new Set([
  'text', 'password', 'email', 'number', 'percent', 'decimal',
  'textarea', 'markdown', 'select', 'multi-select', 'tags',
  'checkbox', 'switch', 'radio', 'search',
  'option-group', 'file', 'range', 'date', 'datetime', 'date-range', 'time', 'country', 'custom',
  'tel', 'url', 'color', 'month', 'week', 'datetime-local',
]);

/**
 * Renders a consumer's own field type (see {@link BForm.registerFieldType}). Put `attrs` on the element: they carry
 * `data-path`, `name`, the label, value and state, which is how b-form finds the field.
 */
export type FieldRenderer = (attrs: string, field: FormField) => string;

const _registeredFieldTypes = new Map<string, FieldRenderer>();

export type RuleType =
  | 'required' | 'minLength' | 'maxLength'
  | 'min' | 'max' | 'range'
  | 'pattern' | 'email' | 'match' | 'custom'
  | (string & {});

/**
 * Field types whose collected value is a **user-typed string that may use a comma** as its decimal
 * separator, because they render through `b-input`'s `decimal` mode. Any numeric coercion of such a
 * value must go through `parseDecimal`, never `Number()` — `Number('12,5')` is `NaN`, and NaN makes
 * every comparison false, so a range check silently passes and a unit conversion silently skips.
 */
const COMMA_TYPED_TYPES: ReadonlySet<string> = new Set(['decimal', 'percent']);

/**
 * Coerces a collected field value that may be either an already-numeric storage value or a
 * user-typed string with either separator. Returns null when it is not usable as a number.
 */
function coerceTypedNumber(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  return parseDecimal(String(raw ?? ''));
}

/**
 * The native form-control surface `validate()` reads off a field element. Every value-bearing Birko
 * input exposes it (they extend `FormControlComponent`); `b-search-input` and `type: 'custom'` slots do
 * not, hence the partial shape and the null guards in `_controlVerdict`.
 */
interface ValidityReporting {
  validity: ValidityState;
  validationMessage: string;
  willValidate: boolean;
}

export type ValidatorFn = (value: unknown, data: Record<string, unknown>) => string | null;

/**
 * Text a schema carries: a literal string, or an i18n key b-form translates each time it draws, so the
 * field follows a locale switch. The key form is for a schema kept as data (JSON from a server or a
 * config file); a schema built in code passes a factory to {@link BForm.setSchema} instead.
 */
export type FormText = string | { key: string; fallback?: string; params?: Record<string, string | number> };

export interface ValidationRule {
  type: RuleType;
  value?: unknown;
  message?: FormText;
}

export interface GroupRule {
  message: FormText;
  validate: (groupData: Record<string, unknown>) => boolean;
}

/**
 * When a field is shown, by another field's value (TASK-925). `field` is that field's path from the form root, as in
 * `validate().errors` (`'linkKind'`, `'address.country'`). With `equals` the field shows while the value is exactly
 * that (`===`); with `in`, while it is one of those; with neither, while it is not empty (not `undefined`, `null`, `''`,
 * `false` or `[]`). Values are compared as `getValues()` returns them.
 */
export interface FieldCondition {
  field: string;
  equals?: unknown;
  in?: unknown[];
}

export interface FormField {
  name: string;
  type: FieldType;
  label: FormText;
  placeholder?: FormText;
  /** Terse explainer, rendered as a tooltip behind a `?` icon beside the label. */
  hint?: FormText;
  /**
   * Persistent help text rendered under the control and wired into its `aria-describedby` — for a value
   * or constraint the user needs on screen while typing ("Goal 8000 steps", "Max 20 characters"). Use
   * {@link FormField.hint} instead for a terse explainer that can live behind a `?` icon. A field may
   * carry both.
   */
  description?: FormText;
  value?: unknown;
  rows?: number;
  fullWidth?: boolean;
  hidden?: boolean;
  /**
   * Show the field only while a condition holds: a {@link FieldCondition}, or a function of `getValues()`. While it is
   * hidden by this, its wrapper is `display: none` (`b-form-field--hidden`), its rules (`required` included) and its
   * control's own validity are not checked, any error on it is cleared, and it is left out of `validate().data` and
   * `validateGroup().data`: the data is what the user can see. `getValues()` still returns it. A field whose condition
   * names a field that is itself hidden by its condition is hidden too.
   */
  visibleWhen?: FieldCondition | ((values: Record<string, unknown>) => boolean);
  disabled?: boolean;
  options?: { value: string; label: FormText }[];
  searchable?: boolean;
  /**
   * `select`: let the user take a picked value back. A plain (non-searchable) select keeps its empty option, labelled
   * by `placeholder`, pickable (TASK-937); a searchable one already clears with its ×. Off by default.
   */
  clearable?: boolean;
  /**
   * `select` / `multi-select`: let the user add a value the options lack. Both commit it as the field
   * value. `b-multi-select` first emits a cancelable `create` (`{ name, value }`); a page that mints its
   * own option calls `preventDefault()` and adds it via {@link BForm.addFieldOption}.
   */
  creatable?: boolean;
  default?: unknown;
  required?: boolean;
  rules?: ValidationRule[];
  // Range- or markdown-specific
  mode?: 'single' | 'range' | 'split' | 'source' | 'preview';
  display?: 'both' | 'slider' | 'input';
  valueType?: 'number' | 'int' | 'percent';
  min?: number | string;
  max?: number | string;
  step?: number;
  // Date-specific
  native?: boolean;
  // Date-range-specific
  minDays?: number;
  maxDays?: number;
  monthsVisible?: 1 | 2;
  confirm?: boolean;
  presets?: { label: FormText; start: string; end: string }[];
  separator?: string;
  // Country-specific (TASK-817): `b-country-select`. The value is an upper-case ISO alpha-2 code, or with
  // `multiple` a list of them.
  multiple?: boolean;
  /** Offer only these codes. */
  countries?: string[];
  /** These codes first. */
  preferredCountries?: string[];
  /** With `multiple`: the group shortcuts, by id (default `['eu']`; `[]` for none). */
  countryGroups?: string[];
  // Tags-specific
  separators?: string;
  maxCount?: number;
  allowDuplicates?: boolean;
}

export interface FormGroupDef {
  name: string;
  label?: FormText;
  // `string & {}` preserves IntelliSense while allowing consumers to pass inline
  // object literals (where `layout: 'stack'` widens to `string`) without `as const`.
  layout?: 'stack' | 'grid' | 'inline' | (string & {});
  collapsible?: boolean;
  collapsed?: boolean;
  children: (FormField | FormGroupDef)[];
  rules?: GroupRule[];
}

export interface FormSchema extends FormGroupDef {
  validateOn?: 'submit' | 'blur';
}

export interface FormResult {
  valid: boolean;
  /**
   * The collected values, in storage form (percent as 0-1).
   *
   * **Check `valid` before reading this.** For a field the form rejected, `data` still carries whatever
   * was collected — a `'12,5'` that failed a `max` rule is still `0.125`, a too-short string is still
   * that string — because a consumer echoing the value back into the form needs it.
   *
   * The one exception is a field whose own control reported **`badInput`**: the text there is not a
   * number at all, so there is no value to carry and the entry is `null`. Before that, `validate()`
   * returned the raw typed string, and a consumer that read `data` without checking `valid` shipped
   * `'abc'` to its API — where `Number('abc')` is `NaN`, serializes to `null`, and a nullable field with
   * a `HasValue` guard on the server side then reports a successful save that changed nothing. Nulling
   * it does not make ignoring `valid` safe; it just removes the only case where the payload was a
   * *string* pretending to be a number.
   */
  data: Record<string, unknown>;
  errors: Record<string, string>;
  groupErrors: Record<string, string[]>;
}

function isGroup(child: FormField | FormGroupDef): child is FormGroupDef {
  return 'children' in child;
}

// ── Localisation ──

export type FormTranslateFn = (key: string, params?: Record<string, string | number>) => string;

/**
 * Resolve a validation key against (in order): the legacy `setTranslate` hook, the
 * global i18n singleton, and finally the English fallback with interpolation.
 */
function fmt(key: string, params: Record<string, string | number>, fallback: string): string {
  // Legacy shim — some apps (e.g. Symbio.UI) wire translations via BForm.setTranslate.
  if (_legacyTranslate) {
    const result = _legacyTranslate(key, params);
    if (result !== key) return result;
  }
  return globalT(key, params, fallback);
}

/** The string a {@link FormText} reads as in the current locale. */
export function formText(text: FormText | undefined): string {
  if (text === undefined) return '';
  if (typeof text === 'string') return text;
  return fmt(text.key, text.params ?? {}, text.fallback ?? text.key);
}

function optText(text: FormText | undefined): string | undefined {
  return text === undefined ? undefined : formText(text);
}

/** Groups and fields by name and type: two schemas with one shape render to the same DOM, so a morph is safe. */
function schemaShape(group: FormGroupDef): string {
  return `${group.name}[${group.children.map(c => isGroup(c) ? schemaShape(c) : `${c.name}:${c.type}`).join(',')}]`;
}

let _legacyTranslate: FormTranslateFn | null = null;

// ── Component ──

export class BForm extends BaseComponent {
  /**
   * @deprecated Prefer the global i18n singleton — call `useI18n(instance)` or
   * `getI18n().addMessages('en', { common: { required: '...' } })` so translations
   * are shared across all components. Kept as a backward-compatible shim.
   */
  static setTranslate(fn: FormTranslateFn): void {
    _legacyTranslate = fn;
  }

  /**
   * Adds a field type of the consumer's own, usable in any schema as `{ name, type }` (TASK-929). Register at start-up,
   * before a form that uses it renders. The element `render` returns gets `attrs`; it must behave like a Birko input:
   * an `inputValue` property that b-form reads and writes, and a `change` event (a component extending
   * `FormControlComponent` does both). For a one-off element, `type: 'custom'` and a slotted child is simpler.
   *
   * Refuses a built-in type, `custom`, or a type already registered, so a typo cannot silently replace a field.
   */
  static registerFieldType(type: string, render: FieldRenderer): void {
    if (!type) throw new Error('b-form: a field type to register needs a name');
    if (BUILT_IN_FIELD_TYPES.has(type)) {
      throw new Error(`b-form: "${type}" is a built-in field type and cannot be registered`);
    }
    if (_registeredFieldTypes.has(type)) {
      throw new Error(`b-form: field type "${type}" is already registered`);
    }
    _registeredFieldTypes.set(type, render);
  }

  /** Whether b-form can draw `type`: a built-in, or one registered with {@link registerFieldType}. */
  static isFieldType(type: string): boolean {
    return BUILT_IN_FIELD_TYPES.has(type) || _registeredFieldTypes.has(type);
  }

  /** The unknown types this form has already reported, so a re-render does not report them again. */
  private _reportedUnknown = new Set<string>();

  static get observedAttributes() {
    return ['layout', 'validate-on', 'readonly', 'disabled'];
  }

  private _schema: FormSchema | null = null;
  private _schemaFactory: (() => FormSchema) | null = null;
  private _customErrors = new Set<string>();        // paths set by setFieldError, not by a rule
  private _collapsed = new Set<string>();
  private _errors = new Map<string, string>();       // dot-path → error
  private _fieldCallbacks?: Map<string, ((value: unknown, data: Record<string, unknown>) => void)[]>;
  private _settingValues = false;
  /** Field paths hidden right now by their `visibleWhen` (TASK-925). */
  private _conditionHidden = new Set<string>();
  private _groupErrors = new Map<string, string[]>(); // group name → errors
  /** Paths whose control reported `badInput` — nulled in the returned `data`. See {@link FormResult.data}. */
  private _badInput = new Set<string>();

  /** formFieldSheet styles the radio group's label and error line (TASK-133); its selectors are `.field`-scoped. */
  static get sharedStyles() {
    return [formFieldSheet];
  }

  static get styles() {
    return `
      :host { display: block; }
      .b-form-group {
        border: var(--b-border-width, 1px) solid var(--b-border);
        border-radius: var(--b-radius-lg, 0.625rem);
        padding: 0;
        margin: 0 0 var(--b-space-lg, 1rem) 0;
      }
      .b-form-group:last-child { margin-bottom: 0; }
      .b-form-legend {
        font-size: var(--b-text-sm, 0.8125rem);
        font-weight: var(--b-font-weight-semibold, 600);
        color: var(--b-text-secondary);
        padding: 0 var(--b-space-sm, 0.5rem);
        margin-left: var(--b-space-md, 0.75rem);
      }
      .b-form-legend--toggle { cursor: pointer; user-select: none; }
      .b-form-collapse-icon {
        display: inline-block;
        transition: transform var(--b-transition, 150ms ease);
        font-size: var(--b-text-xs, 0.6875rem);
        margin-right: var(--b-space-xs, 0.25rem);
      }
      .b-form-collapse-icon.open { transform: rotate(90deg); }
      .b-form-group-body { padding: var(--b-space-lg, 1rem); }
      .b-form-group--stack {
        display: flex;
        flex-direction: column;
        gap: var(--b-space-lg, 1rem);
      }
      .b-form-group--grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--b-space-lg, 1rem);
      }
      .b-form-group--inline {
        display: flex;
        flex-wrap: wrap;
        gap: var(--b-space-lg, 1rem);
        align-items: flex-end;
      }
      .b-form-group--inline .b-form-field { flex: 0 0 auto; }
      .b-form-field--full {
        grid-column: 1 / -1;
        flex: 1 0 100%;
      }
      /* Labeled nested groups (fieldsets with legend) span full row in grid parent */
      .b-form-group--grid > .b-form-group:has(legend),
      .b-form-group--grid > .b-form-group--root-bare {
        grid-column: 1 / -1;
      }
      /* Label-less nested groups are pure layout wrappers — no chrome */
      .b-form-group:not(:has(legend)) {
        border: none;
        margin: 0;
      }
      .b-form-group:not(:has(legend)) > .b-form-group-body {
        padding: 0;
      }
      .b-form-field--hidden { display: none; }
      /* A field whose type b-form cannot draw (TASK-929): visible, so a typo cannot ship looking like a text box. */
      .b-form-field--unknown {
        padding: var(--b-space-sm, 0.5rem) var(--b-space-md, 0.75rem);
        border: 1px dashed var(--b-color-danger); border-radius: var(--b-radius, 0.375rem);
        color: var(--b-color-danger-text, var(--b-color-danger)); font-size: var(--b-text-sm, 0.8125rem);
      }
      /* A radio field (TASK-133): label and error line come from formFieldSheet's .field; the members wrap in a row. */
      .b-form-radio-options { display: flex; flex-wrap: wrap; gap: var(--b-space-xs, 0.25rem) var(--b-space-md, 0.75rem); }
      .b-form-radio-error[hidden] { display: none; }
      /* Align toggle fields (switch, checkbox, radio) with adjacent inputs in grid */
      .b-form-group--grid > .b-form-field--toggle {
        align-self: end;
        padding-bottom: var(--b-space-xs, 0.25rem);
      }
      .b-form-group--root-bare {
        border: none;
        padding: 0;
        margin: 0;
      }
      .b-form-group--root-bare > .b-form-group-body {
        padding: 0;
      }
      .b-form-group--invalid { border-color: var(--b-color-danger); }
      .b-form-error {
        margin: 0 0 var(--b-space-md, 0.75rem) 0;
        padding: var(--b-space-sm, 0.5rem) var(--b-space-md, 0.75rem);
        border: var(--b-border-width, 1px) solid var(--b-color-danger, #dc2626);
        border-radius: var(--b-radius-md, 0.375rem);
        color: var(--b-color-danger, #dc2626);
        font-size: var(--b-text-sm, 0.8125rem);
      }
      .b-form-error[hidden] { display: none; }
      .b-form-group-error {
        font-size: var(--b-text-xs, 0.6875rem);
        color: var(--b-color-danger);
        font-weight: var(--b-font-weight-normal, 400);
        margin-left: var(--b-space-sm, 0.5rem);
      }
      .b-form-percent-wrap {
        position: relative;
      }
      .b-form-percent-sign {
        position: absolute;
        right: var(--b-space-sm, 0.5rem);
        bottom: 0;
        height: calc(var(--b-text-base, 0.875rem) + 2 * var(--b-space-sm, 0.5rem) + var(--b-border-width, 1px) * 2);
        display: flex;
        align-items: center;
        color: var(--b-text-secondary);
        font-size: var(--b-text-sm, 0.8125rem);
        pointer-events: none;
      }
      /* 40rem = the old 640px at a default 16px browser; rem in a media query tracks the
         reader's browser font size (a :root override does not affect it). */
      @media (max-width: 40rem) {
        .b-form-group--grid { grid-template-columns: 1fr; }
      }
    `;
  }

  // ── Public API ──

  /**
   * Pass a factory (`() => buildSchema()`) when the schema's text is built with `t()`: b-form calls it
   * again on a locale switch and keeps the values, focus, collapsed groups and shown errors. A schema
   * object is kept as given; its {@link FormText} keys still follow the locale.
   */
  setSchema(schema: FormSchema | (() => FormSchema)) {
    this._schemaFactory = typeof schema === 'function' ? schema : null;
    const resolved = typeof schema === 'function' ? schema() : schema;
    this._schema = resolved;
    // Initialize collapsed state from schema
    this._collapsed.clear();
    this._walkGroups(resolved, (g) => {
      if (g.collapsible && g.collapsed) this._collapsed.add(g.name);
    });
    // A schema swap changes the field set wholesale (e.g. create → edit, which drops/adds fields).
    // forceRender (full innerHTML) instead of the morphing update() so fields removed from the new
    // schema cannot survive as stale `[data-field]` nodes — values are repopulated right after via
    // reset()/setValues(), so there is no state to preserve.
    this.forceRender();
  }

  setValue(name: string, value: unknown) {
    this.setValues({ [name]: value });
  }

  setValues(values: Record<string, unknown>) {
    if (!this._schema) return;
    this._settingValues = true;
    // Convert percent fields from storage (0-1) to display (0-100) before setting
    const display = { ...values };
    this._convertPercent(this._schema, display, false);
    this._setGroupValues(this._schema, display, '');
    this._settingValues = false;
    this._applyVisibility();
  }

  getValues(): Record<string, unknown> {
    if (!this._schema) return {};
    const data = this._getGroupValues(this._schema, '');
    this._convertPercent(this._schema, data, true);
    return data;
  }

  validate(): FormResult {
    if (!this._schema) return { valid: true, data: {}, errors: {}, groupErrors: {} };

    // Clear the errors BEFORE validating, and collect BEFORE clearing them.
    //
    // Clearing first is load-bearing: it is what lets `_controlVerdict` see anything at all. An `error`
    // attribute left over from the previous run makes the control report `customError` and MASK its own
    // flags — both `FormControlComponent._syncValidity` and `b-input.syncFormState` return early on that
    // attribute — so without this, a second Save click on unchanged junk found a masked control and
    // passed the form.
    //
    // Collecting first is defensive: dropping those attributes re-renders the controls, and a control
    // that rebuilt its value wrongly across a re-render would be collected wrongly. `b-input` did
    // exactly that (`this._value || this.attr('value')` resurrected a cleared field's old value, fixed
    // in the same change), and reading the values before touching any attribute costs nothing.
    this._applyVisibility();
    const displayData = this._getGroupValues(this._schema, '');
    for (const path of this._conditionHidden) this._deletePath(displayData, path);
    this._errors.clear();
    this._groupErrors.clear();
    this._badInput.clear();
    this._applyErrors();

    // Validate against display values (percent as 0-100) so rules/messages make sense
    this._validateGroup(this._schema, displayData, '', true);

    // Convert percent fields to storage values (0-1) for output
    const data = { ...displayData };
    this._convertPercent(this._schema, data, true);
    for (const path of this._badInput) this._nullPath(data, path);

    const errors: Record<string, string> = {};
    for (const [k, v] of this._errors) errors[k] = v;
    const groupErrors: Record<string, string[]> = {};
    for (const [k, v] of this._groupErrors) groupErrors[k] = v;

    const valid = this._errors.size === 0 && this._groupErrors.size === 0;

    // Show errors on fields
    this._applyErrors();

    return { valid, data, errors, groupErrors };
  }

  validateGroup(groupName: string): FormResult {
    if (!this._schema) return { valid: true, data: {}, errors: {}, groupErrors: {} };

    // Find the group, with its field-path prefix in the same form as every other path here: the root's own name is
    // never part of it (TASK-926 — `_walkGroups` includes it, so a nested group used to read the values at
    // `root.adv` (none) and report `root.adv.extra`, a path no field has).
    let target: FormGroupDef | null = null;
    let parentPath = '';
    let groupPath = '';
    let isRootTarget = false;
    const groupNames: string[] = [];
    const find = (g: FormGroupDef, parent: string, isRoot: boolean, inTarget: boolean) => {
      const path = isRoot ? '' : (parent ? `${parent}.${g.name}` : g.name);
      const hit = !target && g.name === groupName;
      if (hit) { target = g; parentPath = parent; groupPath = path; isRootTarget = isRoot; }
      if (hit || inTarget) groupNames.push(g.name);
      for (const child of g.children) if (isGroup(child)) find(child, path, false, hit || inTarget);
    };
    find(this._schema, '', true, false);
    if (!target) return { valid: true, data: this.getValues(), errors: {}, groupErrors: {} };

    // Same collect-then-clear order as validate(), and for the same two reasons.
    this._applyVisibility();
    const data = this.getValues();
    for (const path of this._conditionHidden) this._deletePath(data, path);

    // Clear, and later report, only this group's errors.
    const inGroup = (k: string) => !groupPath || k.startsWith(groupPath + '.');
    for (const k of this._errors.keys()) {
      if (inGroup(k)) this._errors.delete(k);
    }
    for (const k of this._badInput) {
      if (inGroup(k)) this._badInput.delete(k);
    }
    for (const name of groupNames) this._groupErrors.delete(name);
    this._applyErrors();

    const groupData = groupPath ? this._getNestedValue(data, groupPath) as Record<string, unknown> : data;
    this._validateGroup(target, groupData ?? {}, parentPath, isRootTarget);
    for (const path of this._badInput) this._nullPath(data, path);

    this._applyErrors();

    const errors: Record<string, string> = {};
    for (const [k, v] of this._errors) if (inGroup(k)) errors[k] = v;
    const groupErrs: Record<string, string[]> = {};
    for (const name of groupNames) {
      const errs = this._groupErrors.get(name);
      if (errs) groupErrs[name] = errs;
    }
    const valid = Object.keys(errors).length === 0 && Object.keys(groupErrs).length === 0;
    return { valid, data, errors, groupErrors: groupErrs };
  }

  clearErrors() {
    this._errors.clear();
    this._groupErrors.clear();
    this._badInput.clear();
    this._applyErrors();
  }

  reset() {
    if (!this._schema) return;
    this._errors.clear();
    this._groupErrors.clear();
    this._badInput.clear();
    this._resetGroup(this._schema, '');
    this._applyErrors();
    this._applyVisibility();
  }

  setFieldError(path: string, error: string) {
    this._errors.set(path, error);
    this._customErrors.add(path);
    this._applyErrors();
  }

  setFieldOptions(path: string, options: { value: string; label: string }[]) {
    const el = this._getFieldElement(path);
    if (el && 'setOptions' in el) {
      (el as any).setOptions(options);
    }
  }

  /** Set (or clear) the hint text shown under a field, after the form is rendered. */
  setFieldHint(path: string, hint: string | null) {
    const el = this._getFieldElement(path);
    if (!el) return;
    if (hint) el.setAttribute('hint', hint);
    else el.removeAttribute('hint');
  }

  /** Add a single option to a multi-select field and optionally select it (no full re-render). */
  addFieldOption(path: string, option: { value: string; label: string; color?: string }, select = true) {
    const el = this._getFieldElement(path);
    if (el && 'addOption' in el) {
      (el as any).addOption(option, select);
    }
  }

  focusField(path: string) {
    const el = this._getFieldElement(path);
    if (el?.classList.contains('b-form-radio-group')) {
      // The checked member, else the first one that can take focus, as a radio group's own Tab stop would be.
      const members = [...el.querySelectorAll<HTMLElement>('b-radio')];
      const target = members.find(m => m.hasAttribute('checked')) ?? members.find(m => !m.hasAttribute('disabled'));
      target?.shadowRoot?.querySelector<HTMLElement>('input')?.focus();
      return;
    }
    if (el) {
      const input = (el.shadowRoot ?? el).querySelector('input, select, textarea') as HTMLElement;
      (input ?? el).focus();
    }
  }

  setFieldDisabled(path: string, disabled: boolean) {
    const el = this._getFieldElement(path);
    if (el?.classList.contains('b-form-radio-group')) {
      el.querySelectorAll('b-radio').forEach(m => m.toggleAttribute('disabled', disabled));
      el.toggleAttribute('aria-disabled', disabled);
      return;
    }
    if (el) {
      if (disabled) el.setAttribute('disabled', '');
      else el.removeAttribute('disabled');
    }
  }

  /** Register a callback for when a specific field value changes. */
  onFieldChange(
    path: string,
    callback: (value: unknown, data: Record<string, unknown>) => void,
  ): () => void {
    this._fieldCallbacks ??= new Map();
    let list = this._fieldCallbacks.get(path);
    if (!list) { list = []; this._fieldCallbacks.set(path, list); }
    list.push(callback);
    return () => {
      const l = this._fieldCallbacks?.get(path);
      if (l) {
        const idx = l.indexOf(callback);
        if (idx !== -1) l.splice(idx, 1);
      }
    };
  }

  // ── Rendering ──

  render() {
    if (!this._schema) return '<slot></slot>';
    // Form-level errors — any error whose path is not a field in the schema (see _applyErrors).
    return `<div class="b-form-error" role="alert" hidden></div>${this._renderGroup(this._schema, '', true)}`;
  }

  private _renderGroup(group: FormGroupDef, prefix: string, isRoot: boolean): string {
    const path = prefix ? `${prefix}.${group.name}` : (isRoot ? '' : group.name);
    const layout = group.layout ?? this.attr('layout', 'stack') as 'stack' | 'grid' | 'inline';
    const isCollapsed = this._collapsed.has(group.name);
    const hasLabel = !!group.label;
    const isBareRoot = isRoot && !hasLabel;
    const groupErrs = this._groupErrors.get(group.name);
    const isInvalid = !!groupErrs?.length;

    const bodyClasses = `b-form-group-body b-form-group--${layout}`;
    const bodyStyle = (group.collapsible && isCollapsed) ? 'display:none' : '';

    const children = group.children.map(child => {
      if (isGroup(child)) {
        return this._renderGroup(child, path, false);
      }
      return this._renderField(child, path);
    }).join('');

    if (isBareRoot) {
      return `<div class="b-form-group b-form-group--root-bare"><div class="${bodyClasses}">${children}</div></div>`;
    }

    const legendContent = group.collapsible
      ? `<span class="b-form-collapse-icon ${isCollapsed ? '' : 'open'}" data-group="${group.name}">&#9654;</span>${formText(group.label)}`
      : formText(group.label);

    const errHtml = groupErrs
      ? groupErrs.map(e => `<span class="b-form-group-error">${e}</span>`).join('')
      : '';

    const bodyId = `${this.uid}-fg-${group.name}`;
    const legendAttrs = group.collapsible
      ? ` role="button" tabindex="0" aria-expanded="${!isCollapsed}" aria-controls="${bodyId}"`
      : '';

    return `
      <fieldset class="b-form-group ${isInvalid ? 'b-form-group--invalid' : ''}" data-group="${group.name}">
        ${hasLabel ? `<legend class="b-form-legend ${group.collapsible ? 'b-form-legend--toggle' : ''}"${legendAttrs}>${legendContent}${errHtml}</legend>` : ''}
        <div class="${bodyClasses}" id="${bodyId}" ${bodyStyle ? `style="${escapeAttr(bodyStyle)}"` : ''}>
          ${children}
        </div>
      </fieldset>
    `;
  }

  private _renderField(field: FormField, prefix: string): string {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    const error = this._errors.get(path) ?? '';
    const disabled = this.boolAttr('disabled');
    const readonly = this.boolAttr('readonly');
    // A radio group has its own label above its members (TASK-133), so it lines up like a text field, not a lone toggle.
    const isToggle = field.type === 'switch' || field.type === 'checkbox';
    const classes = `b-form-field ${field.fullWidth ? 'b-form-field--full' : ''} ${field.hidden ? 'b-form-field--hidden' : ''} ${isToggle ? 'b-form-field--toggle' : ''}`;

    if (field.type === 'custom') {
      return `<div class="${classes}" data-field="${path}"><slot name="${field.name}"></slot></div>`;
    }

    // A type b-form cannot draw (TASK-929). It used to become a text box, so a typo looked fine on screen and the user
    // typed into the wrong control. Now that one field says so in place; the rest of the form works. A missing type
    // stays a text field, as it always was.
    if (field.type && !BForm.isFieldType(field.type)) {
      const key = `${path}\u0000${field.type}`;
      if (!this._reportedUnknown.has(key)) {
        this._reportedUnknown.add(key);
        console.error(`b-form: field "${path}" has unknown type "${field.type}". Use a built-in type, 'custom' with a slotted element, or BForm.registerFieldType().`);
      }
      // No role="alert": the box is drawn again on every render, and a screen reader would announce it each time.
      return `<div class="${classes} b-form-field--unknown" data-field="${path}">`
        + `Unknown field type “${escapeHtml(field.type)}” for “${escapeHtml(path)}”</div>`;
    }

    const tag = this._fieldTag(field);
    const attrs = this._fieldAttrs(field, path, error, disabled || readonly || !!field.disabled);

    if (field.type === 'percent') {
      return `<div class="${classes}" data-field="${path}"><div class="b-form-percent-wrap">${tag(attrs)}<span class="b-form-percent-sign">%</span></div></div>`;
    }

    if (field.type === 'radio') {
      return `<div class="${classes}" data-field="${path}">${this._renderRadioGroup(field, path, error, disabled || readonly || !!field.disabled)}</div>`;
    }

    return `<div class="${classes}" data-field="${path}">${tag(attrs)}</div>`;
  }

  private _fieldTag(field: FormField): (attrs: string) => string {
    const registered = _registeredFieldTypes.get(field.type);
    if (registered) return (a) => registered(a, field);
    switch (field.type) {
      case 'textarea':
        return (a) => `<b-textarea ${a}></b-textarea>`;
      case 'markdown':
        return (a) => `<b-markdown-editor ${a}></b-markdown-editor>`;
      case 'tags':
        return (a) => `<b-tag-input ${a}></b-tag-input>`;
      case 'select':
        return (a) => `<b-select ${a}></b-select>`;
      case 'multi-select':
        return (a) => `<b-multi-select ${a}></b-multi-select>`;
      case 'country':
        return (a) => `<b-country-select ${a}></b-country-select>`;
      case 'checkbox':
        return (a) => `<b-checkbox ${a}></b-checkbox>`;
      case 'switch':
        return (a) => `<b-switch ${a}></b-switch>`;
      case 'option-group':
        return (a) => `<b-option-group ${a}></b-option-group>`;
      case 'search':
        return (a) => `<b-search-input ${a}></b-search-input>`;
      case 'file':
        return (a) => `<b-file-upload ${a}></b-file-upload>`;
      case 'range':
        return (a) => `<b-range ${a}></b-range>`;
      case 'date':
        return (a) => `<b-date-picker ${a}></b-date-picker>`;
      case 'datetime':
        return (a) => `<b-datetime-picker ${a}></b-datetime-picker>`;
      case 'date-range':
        return (a) => `<b-date-range-picker ${a}></b-date-range-picker>`;
      case 'time':
        return (a) => `<b-time ${a}></b-time>`;
      default: // text, password, email, number
        return (a) => `<b-input ${a}></b-input>`;
    }
  }

  /**
   * A radio field is N members for one value (TASK-133). They sit in one `role="radiogroup"` element that carries the
   * field's `data-path`, so every helper resolves the field as it resolves any other (one element per path); the group
   * holds the label and the one error line (b-radio sets `supportsRequiredValidation = false`, so the group, not each
   * member, reports `required`). b-radio unchecks its siblings through `b-radio-change` on its parent: this group.
   */
  private _renderRadioGroup(field: FormField, path: string, error: string, disabled: boolean): string {
    const label = formText(field.label);
    const value = field.value === undefined || field.value === null ? '' : String(field.value);
    const errId = `${this.uid}-err-${path.replace(/[^\w-]/g, '_')}`;
    const required = !!field.required || !!field.rules?.some(r => r.type === 'required');
    const members = (field.options ?? []).map(o =>
      `<b-radio name="${escapeAttr(path)}" value="${escapeAttr(o.value)}" label="${escapeAttr(formText(o.label))}"`
      + `${o.value === value && value !== '' ? ' checked' : ''}${disabled ? ' disabled' : ''}></b-radio>`
    ).join('');
    // The shared `.field` look (formFieldSheet): the same label, required mark and error line as a text field. The group
    // is named by aria-label, so the visible label is hidden from assistive tech rather than read twice.
    return `<div class="field b-form-radio-group" role="radiogroup" data-path="${escapeAttr(path)}"`
      + ` aria-label="${escapeAttr(label)}" aria-describedby="${errId}"${error ? ' aria-invalid="true"' : ''}>`
      + (label ? `<div aria-hidden="true">${renderLabel(label, null, required)}</div>` : '')
      + `<div class="b-form-radio-options">${members}</div>`
      + `<span class="error b-form-radio-error" id="${errId}" role="alert"${error ? '' : ' hidden'}>${escapeHtml(error)}</span>`
      + `</div>`;
  }

  private _fieldAttrs(field: FormField, path: string, error: string, disabled: boolean): string {
    // Escape every interpolated value: field.value comes from loaded entity data and
    // label/hint/placeholder/error from the schema, so an unescaped double-quote or angle bracket
    // would break out of the attribute and inject markup into the shadow tree.
    const parts: string[] = [`data-path="${escapeAttr(path)}"`];

    if (field.type !== 'radio') {
      parts.push(`name="${escapeAttr(field.name)}"`);
      if (field.label) parts.push(`label="${escapeAttr(formText(field.label))}"`);
    }

    if (field.hint) parts.push(`hint="${escapeAttr(formText(field.hint))}"`);
    if (field.description) parts.push(`description="${escapeAttr(formText(field.description))}"`);
    if (field.value !== undefined && field.value !== '') parts.push(`value="${escapeAttr(String(field.value))}"`);
    if (field.placeholder) parts.push(`placeholder="${escapeAttr(formText(field.placeholder))}"`);
    if (error) parts.push(`error="${escapeAttr(error)}"`);
    if (disabled) parts.push('disabled');
    const isRequired = field.required || field.rules?.some(r => r.type === 'required');
    if (isRequired) parts.push('required');

    // Type-specific
    switch (field.type) {
      case 'password': case 'email':
        parts.push(`type="${field.type}"`);
        break;
      // TASK-134 (the user's decision): min/max/step reach a number input and validate() enforces them
      // (_controlVerdict). With no declared step the input gets step="any": the browser's implicit step=1 made 12.5
      // invalid, and that implicit constraint is not the schema's. Symbio's IoT positions declared step 0.1 and
      // stepped by 1.
      case 'number':
        parts.push('type="number"');
        if (field.min !== undefined) parts.push(`min="${escapeAttr(String(field.min))}"`);
        if (field.max !== undefined) parts.push(`max="${escapeAttr(String(field.max))}"`);
        parts.push(`step="${field.step !== undefined ? escapeAttr(String(field.step)) : 'any'}"`);
        break;
      // `percent` is a decimal by definition — 12,5 % is an ordinary thing to type — so it renders
      // through the same mode rather than `type="number"`, which cannot accept a comma at all. The `%`
      // suffix and the 0-100 ⇄ 0-1 conversion are keyed on the SCHEMA type and so are unaffected.
      //
      // The visible tradeoff: a text-based control has no native spinner arrows. Being able to type the
      // separator at all wins — a percent field that silently turned 12,5 into 125 was storing 1.25.
      case 'percent':
        parts.push('type="decimal"');
        if (field.min !== undefined) parts.push(`min="${escapeAttr(String(field.min))}"`);
        if (field.max !== undefined) parts.push(`max="${escapeAttr(String(field.max))}"`);
        if (field.step !== undefined) parts.push(`step="${escapeAttr(String(field.step))}"`);
        break;
      // `decimal` is a b-input component mode, not an HTML input type, so the attribute has to be
      // forwarded for it to engage at all — without this case the switch emitted no `type`, b-input
      // defaulted to `text`, and the whole mode silently vanished: no `inputmode="decimal"` (so a
      // comma-locale keypad never appeared), no range/step check, no badInput. The field looked fine
      // and accepted anything, which is the exact hundredfold-wrong-value failure the mode exists to
      // prevent.
      //
      // min/max/step go on the HOST, unlike every other numeric field here. b-input deliberately does
      // NOT forward them to its inner control in this mode (a `type="text"` input ignores them, and
      // advertising an unenforced constraint is worse than none) and enforces them itself in
      // syncFormState by reading them off the host. So the host is where they have to land.
      case 'decimal':
        parts.push('type="decimal"');
        if (field.min !== undefined) parts.push(`min="${escapeAttr(String(field.min))}"`);
        if (field.max !== undefined) parts.push(`max="${escapeAttr(String(field.max))}"`);
        if (field.step !== undefined) parts.push(`step="${escapeAttr(String(field.step))}"`);
        break;
      case 'textarea':
        if (field.rows) parts.push(`rows="${field.rows}"`);
        break;
      case 'markdown':
        if (field.rows) parts.push(`rows="${field.rows}"`);
        if (field.mode) parts.push(`mode="${field.mode}"`);
        break;
      case 'tags':
        if (field.separators) parts.push(`separators="${field.separators}"`);
        if (field.maxCount !== undefined) parts.push(`max-count="${field.maxCount}"`);
        if (field.allowDuplicates) parts.push('allow-duplicates');
        break;
      case 'select':
      case 'multi-select':
        if (field.searchable) parts.push('searchable');
        if (field.creatable) parts.push('creatable');
        if (field.clearable && field.type === 'select') parts.push('clearable');
        break;
      case 'country':
        if (field.multiple) parts.push('multiple');
        if (field.countries) parts.push(`countries="${escapeAttr(field.countries.join(','))}"`);
        if (field.preferredCountries) parts.push(`preferred="${escapeAttr(field.preferredCountries.join(','))}"`);
        if (field.countryGroups) parts.push(`groups="${escapeAttr(field.countryGroups.join(','))}"`);
        break;
      case 'range':
        if (field.mode) parts.push(`mode="${field.mode}"`);
        if (field.display) parts.push(`display="${field.display}"`);
        if (field.valueType) parts.push(`value-type="${field.valueType}"`);
        if (field.min !== undefined) parts.push(`min="${field.min}"`);
        if (field.max !== undefined) parts.push(`max="${field.max}"`);
        if (field.step !== undefined) parts.push(`step="${field.step}"`);
        break;
      case 'date':
        if (field.min !== undefined) parts.push(`min="${field.min}"`);
        if (field.max !== undefined) parts.push(`max="${field.max}"`);
        if (field.native) parts.push('native');
        break;
      case 'datetime':
        if (field.min !== undefined) parts.push(`min="${field.min}"`);
        if (field.max !== undefined) parts.push(`max="${field.max}"`);
        break;
      case 'date-range':
        if (field.min !== undefined) parts.push(`min="${field.min}"`);
        if (field.max !== undefined) parts.push(`max="${field.max}"`);
        if (field.minDays !== undefined) parts.push(`min-days="${field.minDays}"`);
        if (field.maxDays !== undefined) parts.push(`max-days="${field.maxDays}"`);
        if (field.monthsVisible !== undefined) parts.push(`months-visible="${field.monthsVisible}"`);
        if (field.confirm) parts.push('confirm');
        if (field.native) parts.push('native');
        if (field.separator) parts.push(`separator="${field.separator}"`);
        if (field.presets) parts.push(`presets='${JSON.stringify(field.presets.map(p => ({ ...p, label: formText(p.label) }))).replace(/'/g, '&apos;')}'`);
        break;
      case 'time':
        if (field.min !== undefined) parts.push(`min="${field.min}"`);
        if (field.max !== undefined) parts.push(`max="${field.max}"`);
        if (field.step !== undefined) parts.push(`step="${field.step}"`);
        break;
    }

    return parts.join(' ');
  }

  // ── Locale switch ──

  /**
   * BaseComponent's locale broadcast re-renders through here. The schema is rebuilt from its factory
   * first, and the errors the form's own rules produced are worded again; an error a page set with
   * setFieldError() is its own text and stays as given.
   */
  protected softUpdate(): void {
    if (!this._schema) { super.softUpdate(); return; }
    const next = this._schemaFactory?.();
    if (next && schemaShape(next) !== schemaShape(this._schema)) {
      // A different field set: a morph could leave a stale field behind (see setSchema), so render
      // clean and put the values and focus back.
      const values = this.getValues();
      const display = this._getGroupValues(this._schema, '');
      const focused = this.shadowRoot?.activeElement?.closest('[data-path]')?.getAttribute('data-path');
      this._schema = next;
      this._rewordErrors(display);
      this.forceRender();
      this.setValues(values);
      this._applyErrors();
      if (focused) this.focusField(focused);
      return;
    }
    if (next) this._schema = next;
    const kept = this._fieldSnapshot();
    this._rewordErrors(this._getGroupValues(this._schema, ''));
    super.softUpdate();
    this._restoreFields(kept);
    this._applyErrors();
  }

  /** Each field's displayed value by path, read from its element. */
  private _fieldSnapshot(): Map<string, unknown> {
    const kept = new Map<string, unknown>();
    this._walkFields(this._schema!, '', (f, p) => {
      const el = this._getFieldElement(p);
      if (el) kept.set(p, this._getFieldValue(el, f));
    });
    return kept;
  }

  /**
   * Several fields keep their value in an attribute b-form's markup does not carry (b-select's `value`,
   * b-checkbox's `checked`, the pickers'), and the morph removes it (TASK-802). Only a field the morph changed
   * is written back: rewriting the one being typed in would move its caret.
   */
  private _restoreFields(kept: Map<string, unknown>) {
    this._settingValues = true;
    this._walkFields(this._schema!, '', (f, p) => {
      const el = this._getFieldElement(p);
      if (!el || !kept.has(p)) return;
      const was = kept.get(p);
      if (JSON.stringify(this._getFieldValue(el, f)) !== JSON.stringify(was)) this._setFieldValue(el, f, was);
    });
    this._settingValues = false;
  }

  /** Re-run the rules behind each shown error, so its message is in the current locale. */
  private _rewordErrors(data: Record<string, unknown>) {
    const schema = this._schema!;
    const fields = new Map<string, FormField>();
    this._walkFields(schema, '', (f, p) => fields.set(p, f));
    for (const path of [...this._errors.keys()]) {
      if (this._customErrors.has(path)) continue;
      this._errors.delete(path);
      this._badInput.delete(path);
      const field = fields.get(path);
      if (!field) continue;
      const parentPath = path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : '';
      const parent = parentPath ? (this._getNestedValue(data, parentPath) as Record<string, unknown> | undefined) ?? {} : data;
      this._validateField(field, parent[field.name], parent, path);
    }

    const errored = new Set(this._groupErrors.keys());
    this._groupErrors.clear();
    const regroup = (group: FormGroupDef, groupData: Record<string, unknown>) => {
      if (errored.has(group.name)) {
        const errs = (group.rules ?? []).filter(r => !r.validate(groupData)).map(r => formText(r.message));
        if (errs.length) this._groupErrors.set(group.name, errs);
      }
      for (const child of group.children) {
        if (isGroup(child)) regroup(child, (groupData[child.name] as Record<string, unknown>) ?? {});
      }
    };
    regroup(schema, data);
  }

  // ── Events ──

  protected onUpdated() {
    if (!this._schema) return;

    // Wire up field change events
    this._wireFieldEvents(this._schema, '', true);

    // Wire up collapsible group toggles
    const toggleGroup = (legend: HTMLElement) => {
      const icon = legend.querySelector('.b-form-collapse-icon') as HTMLElement;
      const groupName = icon?.dataset.group;
      if (!groupName) return;

      if (this._collapsed.has(groupName)) {
        this._collapsed.delete(groupName);
      } else {
        this._collapsed.add(groupName);
      }
      this.update();
      this.emit('group-toggle', { group: groupName, collapsed: this._collapsed.has(groupName) });
    };
    this.$$<HTMLElement>('.b-form-legend--toggle').forEach(legend => {
      this.listen(legend, 'click', () => toggleGroup(legend));
      // The legend exposes role="button"; honor Enter/Space activation for keyboard users.
      this.listen<KeyboardEvent>(legend, 'keydown', (e) => {
        if (!isActivationKey(e)) return;
        e.preventDefault();
        toggleGroup(legend);
      });
    });

    // Populate select/multi-select options from schema
    this._populateOptions(this._schema, '');

    // Submit-on-Enter: fire a `submit` CustomEvent when the user hits Enter in a
    // single-line text input. Multi-line inputs (textarea / contenteditable),
    // toggles, file pickers, buttons, IME composition, and already-handled events
    // are ignored. Consumers opt in by adding a `submit` listener on the b-form.
    if (this.shadowRoot) {
      this.listen(this.shadowRoot, 'keydown', ((e: KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        if ((e as { isComposing?: boolean }).isComposing) return;
        if (e.defaultPrevented) return;

        const target = e.composedPath()[0] as HTMLElement | undefined;
        if (!target) return;
        if (target instanceof HTMLTextAreaElement) return;
        if (target instanceof HTMLButtonElement) return;
        if (target.isContentEditable) return;
        if (target instanceof HTMLInputElement) {
          const skip = ['checkbox', 'radio', 'file', 'range', 'color', 'button', 'submit', 'reset'];
          if (skip.includes(target.type)) return;
        }

        e.preventDefault();
        this.emit('submit', this.validate());
      }) as EventListener);
    }

    // A render (setSchema, a morph) writes each wrapper's class from `field.hidden` alone.
    this._applyVisibility();
  }

  private _wireFieldEvents(group: FormGroupDef, prefix: string, isRoot = false) {
    const path = prefix ? `${prefix}.${group.name}` : (isRoot ? '' : group.name);

    for (const child of group.children) {
      if (isGroup(child)) {
        this._wireFieldEvents(child, path, false);
        continue;
      }

      const fieldPath = path ? `${path}.${child.name}` : child.name;
      const el = this._getFieldElement(fieldPath);
      if (!el) continue;

      const eventName = child.type === 'search' ? 'search' : 'change';
      this.listen(el, eventName, ((e: CustomEvent) => {
        // Clear field error on change
        this._badInput.delete(fieldPath);
        if (this._errors.has(fieldPath)) {
          this._errors.delete(fieldPath);
          this._applyErrors();
        }
        if (!this._settingValues) this._applyVisibility();

        // Validate on blur mode: validate this field
        if (this.attr('validate-on') === 'blur') {
          this._validateField(child, this._getFieldValue(el, child), this.getValues(), fieldPath);
          this._applyErrors();
        }

        if (this._settingValues) return;
        // A registered type (TASK-929) may fire a plain `change` with no detail: read its value from the element then.
        const changeValue = e.detail?.value ?? e.detail?.checked ?? e.detail?.values
          ?? (_registeredFieldTypes.has(child.type) ? this._getFieldValue(el, child) : undefined);
        const changeData = this.getValues();
        this.emit('change', { path: fieldPath, value: changeValue, data: changeData });
        const cbs = this._fieldCallbacks?.get(fieldPath);
        if (cbs?.length) queueMicrotask(() => cbs.forEach(cb => cb(changeValue, changeData as Record<string, unknown>)));
      }) as EventListener);
    }
  }

  private _populateOptions(group: FormGroupDef, prefix: string) {
    const isRoot = group.name === 'root' && !prefix;
    const path = isRoot ? '' : (prefix ? `${prefix}.${group.name}` : group.name);

    for (const child of group.children) {
      if (isGroup(child)) {
        this._populateOptions(child, path);
        continue;
      }

      if ((child.type === 'select' || child.type === 'multi-select' || child.type === 'option-group') && child.options) {
        const fieldPath = path ? `${path}.${child.name}` : child.name;
        const el = this._getFieldElement(fieldPath);
        if (el && 'setOptions' in el) {
          (el as any).setOptions(child.options.map(o => ({ ...o, label: formText(o.label) })));
        }
      }
    }
  }

  // ── Validation ──

  private _validateGroup(group: FormGroupDef, data: Record<string, unknown>, prefix: string, isRoot = false) {
    const path = prefix ? `${prefix}.${group.name}` : (isRoot ? '' : group.name);

    for (const child of group.children) {
      if (isGroup(child)) {
        const childData = (data[child.name] as Record<string, unknown>) ?? {};
        this._validateGroup(child, childData, path);
      } else {
        const fieldPath = path ? `${path}.${child.name}` : child.name;
        if (this._conditionHidden.has(fieldPath)) continue;
        // A field drawn as unknown (TASK-929) has no control to fill, so `required` on it would block every submit
        // with nothing the user could do; the error box already says what is wrong.
        if (child.type && !BForm.isFieldType(child.type)) continue;
        const value = data[child.name];
        this._validateField(child, value, data, fieldPath);
      }
    }

    // Group-level rules
    if (group.rules) {
      const groupErrs: string[] = [];
      for (const rule of group.rules) {
        if (!rule.validate(data)) {
          groupErrs.push(formText(rule.message));
        }
      }
      if (groupErrs.length) this._groupErrors.set(group.name, groupErrs);
    }
  }

  /**
   * Whether a field holds nothing, for `required`. Decided per type (TASK-132): a checkbox / switch collects a boolean,
   * and its `false` is the unticked state, so a required toggle is empty until it is `true`. Elsewhere `false` is a
   * value like any other; only `undefined`, `null`, `''` and `[]` are empty.
   */
  private _isEmpty(field: FormField, value: unknown): boolean {
    if (field.type === 'checkbox' || field.type === 'switch') return value !== true;
    return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
  }

  private _validateField(field: FormField, value: unknown, allData: Record<string, unknown>, path: string) {
    this._customErrors.delete(path);
    // Required check — honour both field.required and rules: [{ type: 'required' }]
    const requiredRule = field.rules?.find(r => r.type === 'required');
    const isRequired = field.required || !!requiredRule;
    if (isRequired) {
      if (this._isEmpty(field, value)) {
        this._errors.set(path, optText(requiredRule?.message)
          ?? fmt('common.required', { label: formText(field.label) }, '{label} is required'));
        return; // Stop on first error
      }
    }

    // Skip other rules on empty optional fields — no point validating format of blank value
    const isEmpty = value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

    for (const rule of field.rules ?? []) {
      if (rule.type === 'required') continue; // Already handled above
      if (isEmpty) continue; // Don't validate format/length/etc. of blank optional fields

      const err = this._checkRule(rule, field, value, allData);
      if (err) {
        this._errors.set(path, err);
        return; // Stop on first error
      }
    }

    // The schema had nothing to say — now ask the control itself. Deliberately LAST, which is what makes
    // a `max` rule and a `max` attribute on the same field report once (the rule's message) instead of
    // twice, and keeps every existing schema message wording untouched.
    const verdict = this._controlVerdict(field, path);
    if (!verdict) return;
    this._errors.set(path, verdict.message);
    if (verdict.badInput) this._badInput.add(path);
  }

  /**
   * The field control's own verdict on its value, for the narrow set of validity it can see and the
   * schema cannot.
   *
   * `validate()` used to run schema rules only — `grep checkValidity` over this file returned nothing —
   * so a control that correctly reported itself invalid was invisible to the form. `b-input` in
   * `decimal` mode flags `badInput` for `abc`, and `validate()` still answered
   * `{ valid: true, data: { rate: 'abc' } }`. Since every consumer goes through the schema path (the
   * Shell base pages all do `const { valid, data } = form.validate()` and nothing else), the validity
   * that mode was added to produce reached nobody.
   *
   * **A blanket `host.checkValidity()` gate is not the fix**, and this is the trap worth knowing:
   * `12.5` typed into a plain `type="number"` field is ALREADY natively invalid — `step` defaults to 1,
   * so the browser reports `stepMismatch` ("the two nearest valid values are 12 and 13") — and `b-form`
   * has always ignored it. Adopting the whole `ValidityState` would newly reject fractional input in
   * every consumer `number` field that has worked since the day it was written: a silent breaking change
   * dressed as a bug fix. So the set is narrow, and justified flag by flag:
   *
   * - **`badInput` — for every field type.** It means "the text in this control is not a number at all".
   *   No schema rule can express it, because the value never reaches the form: a native number input
   *   hands out `''` for junk, which then reads as merely empty. And nothing can be relying on it
   *   passing — a form that accepted it was storing junk or silently saving nothing.
   * - **`rangeUnderflow` / `rangeOverflow` / `stepMismatch` — only for the decimal-mode types.** There
   *   the flags are `b-input`'s own, set from `min`/`max`/`step` on the host, so they carry none of
   *   `type="number"`'s implicit-`step=1` legacy: a flag is set only because the schema asked for that
   *   constraint. Leaving them out would keep the two spellings of one constraint disagreeing — a `max`
   *   RULE reported through `validate()` while a `max` ATTRIBUTE only ever reached native submission.
   * - **`rangeUnderflow` / `rangeOverflow` / `stepMismatch` on a `type: 'number'` field (TASK-134, the user's
   *   decision).** Only what the schema declared: the form forwards `min` / `max` / `step` and gives a field with no
   *   `step` `step="any"`, so the browser's implicit step=1 (which made 12.5 invalid in ~110 Symbio fields) never
   *   reaches a verdict. Reported with the form's own wording, `common.min` / `common.max` as the rules use and
   *   `common.stepMismatch`, not the browser's message in the browser's language.
   * - **`typeMismatch` — only for a `type: 'email'` field (TASK-134, FEATURE-001 D8, the user's decision).** The
   *   browser's address grammar decides, with the email rule's message (its own if the field has one), so one field
   *   reports one wording. Measured before adopting: 6 Symbio fields reach it, none had an email rule, and the rule's
   *   regex and the grammar disagree only at the edges (`a@b` passes the grammar; `ľubo@firma.sk`, `a@b..c` fail it).
   *   No other type forwards its `type` (`tel`, `url` render as text), so nothing else can raise the flag.
   * - **Everything else is ignored, on purpose.** `valueMissing` belongs to `required`, which is handled
   *   above and returns before this runs, so adopting it would be a no-op. (The one place the two used to
   *   disagree, an unchecked required checkbox / switch that this form counted as filled, is closed by the
   *   per-type emptiness test, `_isEmpty`, TASK-132.)
   *   `customError` is the `error` attribute — this form's own verdict from the
   *   previous run — so adopting it would make a corrected field stay broken forever. `patternMismatch` and
   *   `tooLong` / `tooShort` cannot fire: `pattern`, `minlength` and `maxlength` are never forwarded, and the D8
   *   sweep kept it so (a browser pattern matches the whole value, and Symbio's image-URL pattern is a prefix; the
   *   176 length fields all have rules).
   *
   * `willValidate` is honoured rather than second-guessed: a disabled field is barred from constraint
   * validation natively, and `b-form` disables fields for `readonly` / `disabled` / `field.disabled`.
   */
  private _controlVerdict(field: FormField, path: string): { message: string; badInput: boolean } | null {
    const el = this._getFieldElement(path) as (HTMLElement & Partial<ValidityReporting>) | null;
    const v = el?.validity;
    // No native form-control surface at all: `b-search-input` extends BaseComponent, and a
    // `type: 'custom'` field is a slot with no `[data-path]` element to find.
    if (!el || !v) return null;
    if (el.willValidate === false) return null;

    const ownsNumericRange = COMMA_TYPED_TYPES.has(field.type);
    const badEmail = field.type === 'email' && v.typeMismatch;
    const badNumber = field.type === 'number' && (v.rangeUnderflow || v.rangeOverflow || v.stepMismatch);
    const flagged = v.badInput || badEmail || badNumber
      || (ownsNumericRange && (v.rangeUnderflow || v.rangeOverflow || v.stepMismatch));
    if (!flagged) return null;
    if (badNumber && !v.badInput) {
      const label = formText(field.label);
      if (v.rangeUnderflow) return { message: fmt('common.min', { label, value: field.min as number }, '{label} must be at least {value}'), badInput: false };
      if (v.rangeOverflow) return { message: fmt('common.max', { label, value: field.max as number }, '{label} must be at most {value}'), badInput: false };
      return { message: fmt('common.stepMismatch', { step: field.step as number }, 'Value must be a multiple of {step}.'), badInput: false };
    }
    if (badEmail && !v.badInput) {
      const ruleMessage = optText(field.rules?.find(r => r.type === 'email')?.message);
      return { message: ruleMessage ?? fmt('common.invalidEmail', { label: formText(field.label) }, 'Invalid email address'), badInput: false };
    }

    // The control's own message is preferred: it is specific ("Value must be 0 or less."), and it is
    // where localisation already belongs — `b-input` exposes each one as an overridable method.
    const message = el.validationMessage
      || fmt('common.invalidValue', { label: formText(field.label) }, '{label} is invalid');
    return { message, badInput: v.badInput };
  }

  private _checkRule(rule: ValidationRule, field: FormField, value: unknown, allData: Record<string, unknown>): string | null {
    const str = String(value ?? '');
    // `decimal` fields hold a user-typed string that may use a comma, and `_getFieldValue` returns it
    // raw — so `Number('81,8')` is NaN, and every numeric comparison below silently answers false:
    // a `min`/`max`/`range` RULE would never fire on a comma value. Now that the `min`/`max`
    // attributes are enforced by b-input for this type, leaving the rules fail-open would mean the
    // two spellings of the same constraint disagree.
    //
    // A null parse (blank, or unparseable) deliberately stays NaN, so the numeric rules keep passing
    // and the existing owners of those cases still report them exactly once — `required` for blank,
    // b-input's own `badInput` for junk.
    const num = COMMA_TYPED_TYPES.has(field.type) ? (parseDecimal(str) ?? NaN) : Number(value);

    switch (rule.type) {
      case 'minLength':
        if (str.length < (rule.value as number))
          return optText(rule.message) ?? fmt('common.minLength', { label: formText(field.label), value: rule.value as number }, '{label} must be at least {value} characters');
        break;
      case 'maxLength':
        if (str.length > (rule.value as number))
          return optText(rule.message) ?? fmt('common.maxLength', { label: formText(field.label), value: rule.value as number }, '{label} must be at most {value} characters');
        break;
      case 'min':
        if (num < (rule.value as number))
          return optText(rule.message) ?? fmt('common.min', { label: formText(field.label), value: rule.value as number }, '{label} must be at least {value}');
        break;
      case 'max':
        if (num > (rule.value as number))
          return optText(rule.message) ?? fmt('common.max', { label: formText(field.label), value: rule.value as number }, '{label} must be at most {value}');
        break;
      case 'range': {
        const [min, max] = rule.value as [number, number];
        if (num < min || num > max)
          return optText(rule.message) ?? fmt('common.range', { label: formText(field.label), min, max }, '{label} must be between {min} and {max}');
        break;
      }
      case 'pattern': {
        const regex = rule.value instanceof RegExp ? rule.value : new RegExp(rule.value as string);
        if (!regex.test(str))
          return optText(rule.message) ?? fmt('common.invalidFormat', { label: formText(field.label) }, '{label} format is invalid');
        break;
      }
      case 'email':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str))
          return optText(rule.message) ?? fmt('common.invalidEmail', { label: formText(field.label) }, 'Invalid email address');
        break;
      case 'match':
        if (str !== String(allData[rule.value as string] ?? ''))
          return optText(rule.message) ?? fmt('common.mustMatch', { label: formText(field.label), value: rule.value as string }, '{label} must match {value}');
        break;
      case 'custom': {
        const fn = rule.value as ValidatorFn;
        return fn(value, allData);
      }
    }
    return null;
  }

  private _applyErrors() {
    // Set/clear error attribute on each field element
    if (!this._schema) return;
    const shown = new Set<string>();
    this._walkFields(this._schema, '', (field, path) => {
      const el = this._getFieldElement(path);
      if (!el) return;
      const err = this._errors.get(path);
      if (err) shown.add(path);
      if (field.type === 'radio') {
        // The group is a plain element: it shows its own one line (TASK-133).
        const line = el.querySelector<HTMLElement>('.b-form-radio-error');
        if (line) { line.textContent = err ?? ''; line.hidden = !err; }
        el.toggleAttribute('aria-invalid', !!err);
        return;
      }
      if (err) el.setAttribute('error', err);
      else el.removeAttribute('error');
    });

    // An error no field can show — the shell's `showFormError` puts every non-field server error on `_form` — goes
    // to the form-level alert. Before this it was stored and never rendered, so a business-rule refusal (e.g.
    // `Automation.TriggerMissingMetric`) left the modal open with no message at all.
    const banner = this.$<HTMLElement>('.b-form-error');
    if (banner) {
      const orphans = [...this._errors].filter(([path, msg]) => msg && !shown.has(path)).map(([, msg]) => msg);
      banner.textContent = orphans.join(' ');
      banner.hidden = orphans.length === 0;
    }

    // Update group error display
    this.$$<HTMLElement>('.b-form-group').forEach(fieldset => {
      const groupName = fieldset.dataset.group!;
      const errs = this._groupErrors.get(groupName);
      fieldset.classList.toggle('b-form-group--invalid', !!errs?.length);
      // Update error spans in legend
      const errSpans = fieldset.querySelectorAll('.b-form-group-error');
      errSpans.forEach(s => s.remove());
      if (errs?.length) {
        const legend = fieldset.querySelector('.b-form-legend');
        if (legend) {
          for (const e of errs) {
            const span = document.createElement('span');
            span.className = 'b-form-group-error';
            span.textContent = e;
            legend.appendChild(span);
          }
        }
      }
    });
  }

  // ── Data helpers ──

  private _getGroupValues(group: FormGroupDef, prefix: string): Record<string, unknown> {
    const result: Record<string, unknown> = {};

    for (const child of group.children) {
      if (isGroup(child)) {
        result[child.name] = this._getGroupValues(child, prefix ? `${prefix}.${child.name}` : child.name);
      } else {
        const path = prefix ? `${prefix}.${child.name}` : child.name;
        const el = this._getFieldElement(path);
        if (el) result[child.name] = this._getFieldValue(el, child);
      }
    }
    return result;
  }

  private _setGroupValues(group: FormGroupDef, values: Record<string, unknown>, prefix: string) {
    for (const child of group.children) {
      const val = values[child.name];
      if (val === undefined) continue;

      if (isGroup(child)) {
        if (typeof val === 'object' && val !== null) {
          this._setGroupValues(child, val as Record<string, unknown>, prefix ? `${prefix}.${child.name}` : child.name);
        }
      } else {
        const path = prefix ? `${prefix}.${child.name}` : child.name;
        const el = this._getFieldElement(path);
        if (!el) continue;
        this._setFieldValue(el, child, val);
      }
    }
  }

  private _resetGroup(group: FormGroupDef, prefix: string) {
    for (const child of group.children) {
      if (isGroup(child)) {
        this._resetGroup(child, prefix ? `${prefix}.${child.name}` : child.name);
      } else {
        const path = prefix ? `${prefix}.${child.name}` : child.name;
        const el = this._getFieldElement(path);
        if (!el) continue;
        this._setFieldValue(el, child, child.default ?? (child.type === 'checkbox' || child.type === 'switch' ? false : ''));
      }
    }
  }

  private _getFieldValue(el: HTMLElement, field: FormField): unknown {
    switch (field.type) {
      case 'radio':
        return el.querySelector('b-radio[checked]')?.getAttribute('value') ?? '';
      case 'checkbox':
      case 'switch':
        return (el as any).checked ?? el.hasAttribute('checked');
      case 'multi-select':
        return 'getSelected' in el ? (el as any).getSelected() : [];
      case 'country':
        if (!field.multiple) return 'inputValue' in el ? (el as any).inputValue : '';
        return 'getSelected' in el ? (el as any).getSelected() : [];
      case 'tags':
        return 'getTags' in el ? (el as any).getTags() : [];
      case 'file':
        return 'getFiles' in el ? (el as any).getFiles() : [];
      case 'range': {
        const raw = 'inputValue' in el ? (el as any).inputValue : '';
        if ((field.mode ?? 'single') === 'range') {
          try { return JSON.parse(raw); } catch { return { from: 0, to: 0 }; }
        }
        return Number(raw) || 0;
      }
      case 'date-range': {
        const raw = 'inputValue' in el ? (el as any).inputValue : '';
        if (!raw) return null;
        const idx = raw.indexOf('/');
        if (idx < 0) return null;
        return { start: raw.slice(0, idx), end: raw.slice(idx + 1) };
      }
      default:
        // All Birko input components expose unified inputValue getter
        return 'inputValue' in el ? (el as any).inputValue : el.getAttribute('value') ?? '';
    }
  }

  private _setFieldValue(el: HTMLElement, field: FormField, value: unknown) {
    switch (field.type) {
      case 'radio': {
        const v = value === undefined || value === null ? '' : String(value);
        el.querySelectorAll('b-radio').forEach(m => m.toggleAttribute('checked', v !== '' && m.getAttribute('value') === v));
        break;
      }
      case 'checkbox':
      case 'switch':
        if (value) el.setAttribute('checked', '');
        else el.removeAttribute('checked');
        break;
      case 'multi-select':
        if ('setSelected' in el) (el as any).setSelected(value as string[]);
        break;
      case 'country':
        // One code or a list, whichever the data holds: a single field fed a list keeps its first.
        if ('setSelected' in el) {
          (el as any).setSelected(Array.isArray(value) ? value.map(String) : (value ? String(value).split(',') : []));
        }
        break;
      case 'tags':
        if ('setTags' in el) (el as any).setTags(Array.isArray(value) ? value as string[] : []);
        break;
      case 'range':
        if ('inputValue' in el) {
          (el as any).inputValue = typeof value === 'object'
            ? JSON.stringify(value)
            : String(value ?? '');
        }
        break;
      case 'date-range':
        if ('inputValue' in el) {
          if (value && typeof value === 'object' && 'start' in (value as object) && 'end' in (value as object)) {
            const v = value as { start: string; end: string };
            (el as any).inputValue = v.start && v.end ? `${v.start}/${v.end}` : '';
          } else {
            (el as any).inputValue = String(value ?? '');
          }
        }
        break;
      default:
        // All Birko input components expose unified inputValue setter
        // (b-input, b-textarea, b-select, b-search-input, b-date-picker, b-option-group)
        if ('inputValue' in el) {
          (el as any).inputValue = String(value ?? '');
        } else {
          el.setAttribute('value', String(value ?? ''));
        }
    }
  }

  // ── Percent conversion ──

  /** Walk schema tree and convert percent fields in data: toStorage divides by 100, toDisplay multiplies by 100. */
  private _convertPercent(group: FormGroupDef, data: Record<string, unknown>, toStorage: boolean) {
    for (const child of group.children) {
      if (isGroup(child)) {
        const nested = data[child.name];
        if (nested && typeof nested === 'object') {
          this._convertPercent(child, nested as Record<string, unknown>, toStorage);
        }
      } else if ((child as FormField).type === 'percent' && child.name in data) {
        // Runs in BOTH directions, so the input is a user-typed display string on the way to storage
        // and an already-numeric storage value on the way back — coerceTypedNumber handles both.
        // `Number()` here was the more damaging half of the percent bug: for '12,5' it returned NaN,
        // the `!isNaN` guard skipped the branch, and the RAW STRING '12,5' was handed out as the
        // stored value instead of 0.125. Silent, and it corrupts rather than merely mis-validates.
        const n = coerceTypedNumber(data[child.name]);
        if (n !== null) {
          data[child.name] = toStorage ? n / 100 : n * 100;
        }
      } else if ((child as FormField).type === 'range' && (child as FormField).valueType === 'percent' && child.name in data) {
        const val = data[child.name];
        if (typeof val === 'object' && val !== null) {
          const obj = val as { from: number; to: number };
          data[child.name] = {
            from: toStorage ? obj.from / 100 : obj.from * 100,
            to: toStorage ? obj.to / 100 : obj.to * 100,
          };
        } else {
          const n = Number(val);
          if (!isNaN(n)) {
            data[child.name] = toStorage ? n / 100 : n * 100;
          }
        }
      }
    }
  }

  // ── DOM helpers ──

  private _getFieldElement(path: string): HTMLElement | null {
    return this.$(`[data-path="${path}"]`);
  }

  private _getNestedValue(data: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((obj, key) =>
      (obj as Record<string, unknown>)?.[key], data);
  }

  // ── Conditional fields (TASK-925) ──

  /**
   * Re-evaluate every `visibleWhen`, show or hide the wrappers, and clear the errors of fields that went hidden.
   * Repeated until nothing changes, so a condition on a field that is itself conditional settles whatever the order
   * of the fields in the schema.
   */
  private _applyVisibility() {
    if (!this._schema) return;
    const conditional: { field: FormField; path: string }[] = [];
    this._walkFields(this._schema, '', (field, path) => { if (field.visibleWhen) conditional.push({ field, path }); });
    const before = this._conditionHidden;
    const hidden = new Set<string>();
    if (conditional.length) {
      const values = this.getValues();
      for (let pass = 0; pass <= conditional.length; pass++) {
        let changed = false;
        for (const { field, path } of conditional) {
          const show = this._conditionHolds(field.visibleWhen!, values, hidden);
          if (show === !hidden.has(path)) continue;
          if (show) hidden.delete(path); else hidden.add(path);
          changed = true;
        }
        if (!changed) break;
      }
    }
    this._conditionHidden = hidden;

    let errorsChanged = false;
    for (const { field, path } of conditional) {
      const wrapper = this.shadowRoot?.querySelector<HTMLElement>(`[data-field="${CSS.escape(path)}"]`);
      wrapper?.classList.toggle('b-form-field--hidden', !!field.hidden || hidden.has(path));
      if (hidden.has(path) && !before.has(path)) {
        this._badInput.delete(path);
        this._customErrors.delete(path);
        errorsChanged = this._errors.delete(path) || errorsChanged;
      }
    }
    if (errorsChanged) this._applyErrors();
  }

  private _conditionHolds(
    when: NonNullable<FormField['visibleWhen']>, values: Record<string, unknown>, hidden: Set<string>,
  ): boolean {
    if (typeof when === 'function') return !!when(values);
    if (hidden.has(when.field)) return false;
    const value = this._getNestedValue(values, when.field);
    if (when.in) return when.in.includes(value);
    if ('equals' in when) return value === when.equals;
    return !(value === undefined || value === null || value === '' || value === false
      || (Array.isArray(value) && value.length === 0));
  }

  private _deletePath(data: Record<string, unknown>, path: string) {
    const keys = path.split('.');
    const leaf = keys.pop()!;
    let obj: Record<string, unknown> | undefined = data;
    for (const key of keys) {
      const next = obj?.[key];
      if (!next || typeof next !== 'object') return;
      obj = next as Record<string, unknown>;
    }
    if (obj) delete obj[leaf];
  }

  /** Null a dot-path in the collected data, leaving a missing branch alone. See {@link FormResult.data}. */
  private _nullPath(data: Record<string, unknown>, path: string) {
    const keys = path.split('.');
    const leaf = keys.pop()!;
    let obj: Record<string, unknown> | undefined = data;
    for (const key of keys) {
      const next = obj?.[key];
      if (!next || typeof next !== 'object') return;
      obj = next as Record<string, unknown>;
    }
    if (obj && leaf in obj) obj[leaf] = null;
  }

  private _walkGroups(group: FormGroupDef, fn: (g: FormGroupDef, prefix: string) => void, prefix = '') {
    fn(group, prefix);
    const path = prefix ? `${prefix}.${group.name}` : group.name;
    for (const child of group.children) {
      if (isGroup(child)) this._walkGroups(child, fn, path);
    }
  }

  private _walkFields(group: FormGroupDef, prefix: string, fn: (f: FormField, path: string) => void) {
    for (const child of group.children) {
      if (isGroup(child)) {
        this._walkFields(child, prefix ? `${prefix}.${child.name}` : child.name, fn);
      } else {
        fn(child, prefix ? `${prefix}.${child.name}` : child.name);
      }
    }
  }
}

define('b-form', BForm);
