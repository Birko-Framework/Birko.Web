# Birko.Web.Components

Shadow DOM web components for building data-driven UIs. Built on `Birko.Web.Core`. **66 components** across inputs, layout, data, feedback, navigation, and command palette.

## Install

```html
<!-- Design tokens — base/light, required -->
<link rel="stylesheet" href="css/tokens.css" />

<!-- Alternate themes — opt in to ONLY the ones you use -->
<link rel="stylesheet" href="css/themes/dark.css" />
<link rel="stylesheet" href="css/themes/finstat.css" />

<!-- Optional reset -->
<link rel="stylesheet" href="css/reset.css" />
```

```typescript
import 'birko-web-components';  // registers all components

// Or import individually:
import { BModal, BDataTable, toast } from 'birko-web-components';
```

## Packages

```
birko-web-components              # main (registers all components)
birko-web-components/dialogs      # imperative confirm/confirmDelete/alert/prompt/choose/promptForm/busy/notify
birko-web-components/form-utils   # showFormError, loadOptions, wireSearchableSelect
birko-web-components/<category>/<b-name>   # one component, e.g. birko-web-components/inputs/b-button
```

### Import only what you use

`import 'birko-web-components'` registers every component. It is the convenient default, and it is what an app
gets unless it asks for less. An app that uses a handful of components can import each one on its own instead:

```ts
import 'birko-web-components/inputs/b-button';
import 'birko-web-components/layout/b-tooltip';
import 'birko-web-components/feedback/b-spinner';
import 'birko-web-components/layout/b-modal';
import 'birko-web-components/inputs/b-input';
import 'birko-web-components/feedback/b-empty';
import 'birko-web-components/layout/b-card';
import 'birko-web-components/data/b-code-block';
```

Each entry registers its own tag **and every `b-*` it renders inside its shadow root** (b-confirm-dialog's buttons,
b-input's hint tooltip, all of b-form's field controls), so a lean import never leaves an unknown element. Add an
import when a page starts using a component; a tag nobody imported renders as a bare, unstyled element.

**Measured** (esbuild 0.28, minified, these eight components against the full barrel, framework code only):

| Entry | Minified | Gzip |
|-------|---------:|-----:|
| `import 'birko-web-components'` | 539,955 B | 125,335 B |
| the eight imports above | 67,836 B | 20,069 B |
| `birko-web-components/inputs/b-form` alone | 237,410 B | 54,628 B |

`b-form` is large on its own on purpose: it cannot know its schema ahead, so it registers every field control.
**In a real app** (Presenter TASK-035, its whole `app.js` including its own code, after switching to the eight imports above):

| Presenter `app.js` | Minified | Gzip -9 | Served (brotli) |
|--------------------|---------:|--------:|----------------:|
| full barrel (before) | 642,859 B | 149,911 B | 149,545 B |
| eight imports (after) | 170,662 B | 44,956 B | 45,670 B |

Every Presenter surface was checked for undefined `b-*` tags through every shadow root and found none.

**The path is the source file:** `birko-web-components/<category>/<file>`. Every component:

| Category | Entry points |
|----------|--------------|
| `inputs` | `birko-web-components/inputs/b-button`, `birko-web-components/inputs/b-checkbox`, `birko-web-components/inputs/b-color-picker`, `birko-web-components/inputs/b-country-select`, `birko-web-components/inputs/b-date-picker`, `birko-web-components/inputs/b-date-range-picker`, `birko-web-components/inputs/b-datetime-picker`, `birko-web-components/inputs/b-file-upload`, `birko-web-components/inputs/b-form`, `birko-web-components/inputs/b-inline-edit`, `birko-web-components/inputs/b-input`, `birko-web-components/inputs/b-markdown-editor`, `birko-web-components/inputs/b-multi-select`, `birko-web-components/inputs/b-option-group`, `birko-web-components/inputs/b-qty-stepper`, `birko-web-components/inputs/b-radio`, `birko-web-components/inputs/b-range`, `birko-web-components/inputs/b-rating`, `birko-web-components/inputs/b-search-input`, `birko-web-components/inputs/b-segmented`, `birko-web-components/inputs/b-select`, `birko-web-components/inputs/b-sortable-picker`, `birko-web-components/inputs/b-switch`, `birko-web-components/inputs/b-tag-input`, `birko-web-components/inputs/b-textarea`, `birko-web-components/inputs/b-time` |
| `layout` | `birko-web-components/layout/b-accordion`, `birko-web-components/layout/b-button-group`, `birko-web-components/layout/b-card`, `birko-web-components/layout/b-carousel`, `birko-web-components/layout/b-chat`, `birko-web-components/layout/b-confirm-dialog`, `birko-web-components/layout/b-drawer`, `birko-web-components/layout/b-dropdown-menu`, `birko-web-components/layout/b-gallery`, `birko-web-components/layout/b-modal`, `birko-web-components/layout/b-split-panel`, `birko-web-components/layout/b-tabs`, `birko-web-components/layout/b-toolbar`, `birko-web-components/layout/b-tooltip`, `birko-web-components/layout/b-tour`, `birko-web-components/layout/layout-state` |
| `data` | `birko-web-components/data/b-badge`, `birko-web-components/data/b-chart`, `birko-web-components/data/b-code-block`, `birko-web-components/data/b-data-table`, `birko-web-components/data/b-definition-list`, `birko-web-components/data/b-editable-table`, `birko-web-components/data/b-json-diff`, `birko-web-components/data/b-json-viewer`, `birko-web-components/data/b-kanban`, `birko-web-components/data/b-object-tree`, `birko-web-components/data/b-pagination`, `birko-web-components/data/b-pre`, `birko-web-components/data/b-sortable-item`, `birko-web-components/data/b-sortable-list`, `birko-web-components/data/b-stat`, `birko-web-components/data/b-table`, `birko-web-components/data/b-tag`, `birko-web-components/data/b-xml-viewer` |
| `feedback` | `birko-web-components/feedback/b-empty`, `birko-web-components/feedback/b-level-meter`, `birko-web-components/feedback/b-progress`, `birko-web-components/feedback/b-skeleton`, `birko-web-components/feedback/b-spinner`, `birko-web-components/feedback/b-stale-banner`, `birko-web-components/feedback/b-sync-status`, `birko-web-components/feedback/b-toast` (b-toast-item) |
| `nav` | `birko-web-components/nav/b-breadcrumb`, `birko-web-components/nav/b-ribbon`, `birko-web-components/nav/b-sidebar`, `birko-web-components/nav/b-tree-menu` |
| `command` | `birko-web-components/command/b-command-palette` |

Only the `b-*` files are supported entry points. Other modules the same pattern reaches (`inputs/label-hint`,
`data/cell-renderers`, `command/command-provider`, …) are internal and may change without notice; import their
public exports from a barrel. The barrels (`birko-web-components/inputs`, `/layout`, …) and `.` work exactly as before.

**Resolving from source.** Consumers point at the Birko\Web checkout rather than an installed package, so they need
one esbuild alias per package and its `tsconfig` `paths` pair. **That one alias covers the bare import, the barrels
and every component**, because it maps the package name to the `src` directory, not to `src/index.ts`:

```js
// build.js (esbuild); `web` is the Birko\Web checkout: BIRKO_WEB_SRC, else the Web bucket beside BIRKO_SRC (MSBuild's
// variable, the FRAMEWORK checkout), else a walk up to Birko/Web (Birko TASK-468)
alias: {
  'birko-web-core':       `${web}/Birko.Web.Core/src`,
  'birko-web-components': `${web}/Birko.Web.Components/src`,
}
```

```jsonc
// tsconfig.json — paths cannot read an env var, so they assume the bucket layout
"compilerOptions": {
  "moduleResolution": "Bundler",
  "noUncheckedSideEffectImports": true,
  "paths": {
    "birko-web-core":         ["<Web>/Birko.Web.Core/src/index.ts"],
    "birko-web-core/*":       ["<Web>/Birko.Web.Core/src/*/index.ts"],
    "birko-web-components":   ["<Web>/Birko.Web.Components/src/index.ts"],
    "birko-web-components/*": ["<Web>/Birko.Web.Components/src/*"]
  }
}
```

- An older alias of the form `'birko-web-components': '…/src/index.ts'`, or a `paths` entry of the form
  `src/*/index.ts`, resolves the barrels but **not** a component path: esbuild fails to resolve it, and `tsc` reports
  TS2307. Switch to the two forms above.
- `noUncheckedSideEffectImports` (TypeScript 5.6+) matters here because every per-component import is a side-effect
  import, and without it `tsc` does not check them at all: a typo'd path type-checks and fails only at bundle time.
- `birko-web-components/dialogs` and `/form-utils` resolve through the same alias and pattern.

### Imperative dialogs

Instead of hand-rendering `<b-confirm-dialog>` / `<b-modal>` and awaiting `el.show()`, call a function:

```ts
import { confirm, confirmDelete, confirmDiscard, prompt, choose, promptForm, busy, alert, notify }
  from 'birko-web-components/dialogs';

if (await confirmDelete('Delete this item?')) { /* … */ }
if (await confirmDiscard()) { /* leave the unsaved form */ }   // Discard / Keep editing
const name = await prompt('Your name?', { defaultValue: 'Ada' });        // string | null
const fmt  = await choose('Export as', [{ label: 'PDF', value: 'pdf' }, { label: 'CSV', value: 'csv' }]);
const data = await promptForm([{ name: 'email', type: 'email', label: 'Email', required: true }]);
await busy(() => api.save(model), { message: 'Saving…' });               // spinner overlay while it runs
notify('Saved', 'success');                                             // transient toast
```

This is a **lean subpath** — it pulls only the handful of components each helper uses (not the `layout`/`inputs` barrels, which bundle `b-chat`, pickers, data-table and roughly double the bundle). All dialogs render in the browser top layer (`<dialog>.showModal()`), so they sit above any z-index and are Escape-dismissable.

## Internationalization

All built-in user-facing strings (labels, ARIA labels, button captions) use the unified i18n system from `birko-web-core`. Each component renders strings through `this.label(attrName, i18nKey, fallback, params?)` — explicit `label-*` attributes win over the global lookup, which in turn falls back to English.

**Canonical key namespace:** `bwc.*` (Birko Web Components), plus the unprefixed `common.*` validation messages. Examples: `bwc.common.close`, `bwc.palette.placeholder`, `bwc.pagination.prev`/`bwc.pagination.next`, `bwc.fileUpload.dropHint`, `bwc.toast.dismiss`.

**Shipped locales:** `locales/en.json`, `locales/sk.json` and `locales/cs.json` (TASK-782), each with every key. Slovak
and Czech give plural forms (`one` / `few` / `many` / `other`) where English has one string; `t()` picks the form from
`count`. The Playground's `locale-keys-check.mjs` fails when a key in `en.json` is missing from another bundle, a stale
key remains, or a `{placeholder}` differs, so a new English string cannot ship untranslated.

**Serving them.** `I18n.setLocale('sk')` fetches `<basePath>/sk.json` (`setBasePath`, default `/locales`), one file per
locale. Serve the library's bundle there with your app's own keys merged on top, at build time, so the app's wording
wins where it overrides a library string:

```js
// build step: wwwroot/locales/sk.json = the library's sk.json, then the app's locales/sk.json over it
const lib = JSON.parse(readFileSync(`${BIRKO_WEB}/Birko.Web.Components/locales/sk.json`, 'utf8'));
const app = JSON.parse(readFileSync('locales/sk.json', 'utf8'));
writeFileSync('wwwroot/locales/sk.json', JSON.stringify(deepMerge(lib, app)));
```

The Playground's `build.js` does exactly this. The date pickers' month and day names need no `bwc.*` key: they come
from `Intl` in the app's locale, capitalized ("Január", "Po Ut St"), and follow a locale switch (TASK-1026). The
picker's static `setLocale` and its `label-months` / `label-days` still win.

```typescript
import { useI18n, I18n } from 'birko-web-core';

const myI18n = new I18n('sk');
await myI18n.loadBundle('sk', skBundle);
useI18n(myI18n);          // every BaseComponent re-renders automatically
```

**Per-instance override (unchanged):** any component still honours an explicit `label-*` attribute, so you can pin a single instance to a custom string without touching the global bundle:

```html
<b-pagination label-prev="Späť" label-next="Ďalej"></b-pagination>
```

**Legacy shims kept for back-compat:**
- `BForm.setTranslate(fn)` — still works; new code should populate `common.required`/`common.minLength`/etc. via the global singleton.
- `BDatePicker.setLocale({months, days, today, clear})` / `BDatetimePicker.setLocale(...)` / `BTime.setLocale(...)` — still win over global i18n for per-class month/day overrides. Not needed for month and day names any more: the pickers take them from `Intl` in the app's locale (TASK-1026).

---

## Accessibility

Components ship with ARIA roles, keyboard support, focus management, and screen-reader announcements built in. Form controls automatically wire validation ARIA (`aria-invalid` / `aria-describedby` + a `role="alert"` error region) when you set the `error` attribute, so screen-reader users hear validation failures:

```html
<b-input label="Email" required error="Enter a valid email"></b-input>
```

See [ACCESSIBILITY.md](ACCESSIBILITY.md) for the full role map, the `fieldAria()` / `renderError()` helpers used to build new inputs, expand/collapse and live-region conventions, and the Shadow DOM IDREF caveats.

---

## Form participation

The 17 value-bearing inputs — `b-input`, `b-textarea`, `b-select`, `b-multi-select`, `b-tag-input`, `b-sortable-picker`,
`b-date-picker`, `b-datetime-picker`, `b-time`, `b-range`, `b-color-picker`, `b-date-range-picker`,
`b-markdown-editor`, `b-qty-stepper`, `b-checkbox`, `b-switch`, `b-radio` — are **form-associated custom elements** (`ElementInternals`). Drop them in a plain
`<form>` and it behaves as if they were native controls:

```html
<form id="f">
  <b-input name="email" type="email" required></b-input>
  <b-input name="weight" type="number" min="0" step="0.1"></b-input>
  <button type="submit">Save</button>
</form>
```

```ts
const f = document.querySelector('#f') as HTMLFormElement;
f.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(f);       // includes every b-* value, keyed by `name`
});
// An empty `required`, a malformed email or a negative weight blocks the submit and shows the
// browser's own validation bubble anchored to the control — no page-level guard needed.
```

What you get: values in `FormData`; `required` / `type` / `min` / `max` / `step` / `pattern` enforced;
`checkValidity()` / `reportValidity()` / `validity` / `validationMessage` on both control and form;
`form.reset()` restoring initial state; `<fieldset disabled>` propagating in.

**`form.reset()`** returns each control to its **markup-declared** state — the `value` attribute, or
`checked` for toggles — which is what native controls do (they ignore script-assigned values on reset). A
control you populate *imperatively* after load (`setOptions()` + `setSelected()`, `setTags()`) has no markup
to declare, so call `el.resetFormBaseline()` once you have populated it if reset should return there
instead of to empty.

**Submitted shapes.** Most controls submit one string under `name`. Three don't, and the difference
matters server-side:

| Control | `FormData` shape | Note |
|---|---|---|
| `b-multi-select`, `b-tag-input`, `b-sortable-picker` | **one entry per value** under `name` | The native `<select multiple>` shape — read with `getAll(name)`; binds to `string[]` in ASP.NET Core, `name[]` in PHP. Unlike the joined `.value`, this is safe for values containing a comma. |
| `b-range` (`mode="range"`) | `name-from` + `name-to` | Two values, no native equivalent — two ordinary fields beat inventing a delimiter. Single mode submits one plain value under `name`. |
| `b-date-range-picker` | `name-start` + `name-end` | Same reasoning; both ISO dates. |
| `b-color-picker` | base hex `#rrggbb` | The alpha byte is dropped even in `alpha` mode. `el.value` still returns `#rrggbbaa`. |
| `b-markdown-editor` | the markdown **source** | Never the rendered preview HTML. |
| `b-checkbox`, `b-switch`, `b-radio` | `value` attr (default `on`) **only when checked** | Unchecked contributes nothing — that absence is how a server reads false. |

An **empty** control submits **no entry at all** (not `""`), matching native behaviour — so a server sees
an absent field, not an empty list.

**Nothing about `el.value` changed**, and `b-form` still collects values programmatically exactly as
before. Form participation is an additional surface, not a replacement — if you already read values in
your page, keep doing that.

**Toggles use native checkbox semantics.** `b-checkbox`, `b-switch` and `b-radio` submit their `value`
attribute (default `on`) **only when checked**, and contribute **nothing** when unchecked — which is how a
server distinguishes false (`bool` binding reads an absent field as false; a literal `false` string would
bind as true). Their `.value` still returns `'true'`/`'false'` for JS callers, so read `el.checked` for the
boolean exactly as before.

`b-radio` members share a `name` and the form receives exactly one entry, from the checked member.
`required` is **not** supported on `b-radio` — it is a property of the group, not of one button — so
validate radio groups in your page or via `b-form`.

**Custom controls:** extend `FormControlComponent` (from `birko-web-core`) instead of `BaseComponent`, and
call `this.syncFormState()` whenever your value changes. See `Birko.Web.Components/CLAUDE.md`
§ "Form-association convention".

---

## Inputs

**`hint` vs `description` — two kinds of help, two presentations.** Both are supported on all 14
stacked-chrome controls (see `bare` below for the list), and a field may carry both:

| Attribute | Renders as | Use for |
|---|---|---|
| `hint` | a tooltip behind a `?` icon beside the label | a terse explainer read once — *"Same number = performed back-to-back as a superset"* |
| `description` | persistent text under the control | a value or constraint needed at a glance while typing — *"Goal 8000 steps"*, *"Max 20 characters"* |

```html
<b-input label="Steps" type="number" description="Goal 8000 steps"></b-input>

<!-- both: a standing constraint on screen, plus an explainer behind the icon -->
<b-input label="Superset group" type="number"
         description="Max 10"
         hint="Same number = performed back-to-back as a superset"></b-input>
```

**Use `description` rather than your own sibling element.** The row is wired into the control's
`aria-describedby`, so a screen reader announces it as that field's description. An element you render
*outside* the component cannot be — the real control lives in shadow DOM, so nothing outside it can be
referenced by id. When an error is also present, both are announced (error first) rather than one replacing
the other.

Escaped on the way in, so text from a schema or an API is safe to pass. Dropped by `bare` (see below),
where it becomes the control's `title` instead — unless an error has claimed `title`, which wins.

Styled at `--b-text-xs` in `--b-text-secondary` — lighter than the label but chosen to clear WCAG AA
contrast in the shipped themes, since this is text meant to be read rather than decoration.

**`bare` — drop the stacked chrome.** By default a form control renders a `.field` wrapper with a label
row above and an error row below. `bare` strips all three and emits the control alone, for toolbars,
table cells and other inline hosts where that chrome (and its flex gap) adds unwanted vertical space.
Pairs with `size="sm"`.

```html
<!-- in a toolbar / table cell: no label row, no error row, no stacked gap -->
<b-input bare size="sm" label="Quantity" type="number" min="0" inputmode="numeric"></b-input>
```

Supported by all 14 stacked-chrome controls: `b-input`, `b-select`, `b-textarea`, `b-multi-select`,
`b-tag-input`, `b-date-picker`, `b-datetime-picker`, `b-time`, `b-date-range-picker`, `b-range`,
`b-color-picker`, `b-markdown-editor`, `b-file-upload`, `b-option-group`.

Not supported, deliberately: `b-search-input` renders no chrome at all (so it is already bare), and the
toggles (`b-checkbox` / `b-switch` / `b-radio`) are inline label+control rather than stacked fields.

Keep passing `label`, `description` and `error` — a bare control still honours them, it just has nowhere
to *print* text: the `has-error` border stays, `label` becomes the control's `aria-label` (so it keeps an
accessible name without a visible one), and `title` carries the error, or the description when there is no
error. Your page is responsible for showing the message somewhere if users need to read it.

### b-input

```html
<b-input label="Email" type="email" name="email" placeholder="you@example.com" required></b-input>

<!-- numeric entry: min/max/step drive native validation, inputmode picks the phone keyboard -->
<b-input label="Weight (kg)" type="number" name="weight" min="0" step="0.1" inputmode="decimal"></b-input>
```

Attributes: `label`, `type` (text|email|number|password|search|tel|url), `name`, `value`, `placeholder`, `error`, `disabled`, `required`
Passed through to the inner `<input>`: `min`, `max`, `step`, `inputmode`, `autocomplete` (omitted when unset).
`step` matters on `type="number"` — it defaults to `1`, so `81.4` is invalid without `step="0.1"`; `inputmode`
decides which on-screen keyboard a phone opens.
Emits: `change` → `{ name, value }`

> **Form-associated.** Despite the real `<input>` living in shadow DOM, this is an `ElementInternals`-based
> form-associated custom element: its value is included in `FormData(form)`, `required` / `type` / `min` /
> `max` / `step` block a native submit, `form.reportValidity()` shows the bubble on the control,
> `form.reset()` restores it, and `<fieldset disabled>` disables it. `el.value` still works exactly as
> before — see [Form participation](#form-participation).

### b-select

```html
<b-select label="Status" name="status" placeholder="Select…"></b-select>

<!-- combobox mode: type-to-filter over a long option list -->
<b-select label="Exercise" name="exercise" searchable label-no-matches="No matches"></b-select>
```

Unset, `label-no-matches` comes from `bwc.select.noMatches`, as `b-multi-select`'s does, so a `b-form` select field is
translated through the bundle (TASK-1009).

```typescript
(el as BSelect).setOptions([
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]);
```

Emits: `change` → `{ name, value }`, and `search` → `{ query, name }` in `searchable` mode.

`searchable` filtering is **case- and accent-insensitive** (`foldForSearch`/`matchesSearch` from
`birko-web-core`): typing `pritahy` finds `Príťahy`, `muller` finds `Müller`. Nobody types diacritics into a
filter box in a hurry, least of all on a phone keyboard.

```html
<!-- pick an existing group, or create one -->
<b-select label="Menu group" name="menuGroup" searchable creatable></b-select>
```

`no-clear` hides the clear (×) button of a searchable select, for a box too narrow to give it room (the ribbon's).

`creatable` adds a **Create “…”** row whenever the query names no existing option (same fold, so
`pritahy` selects `Príťahy` rather than creating a near-duplicate). Choosing it, or pressing **Enter**,
adds the value as an option and selects it — reported by the ordinary `change`, with **no** `create`
event. (`b-multi-select` does emit one — cancelable, so a page can substitute a server-minted option.)
**Escape** or clicking away cancels and restores the previous value. A value outside the options still
displays as itself, so a form reopened on a created value is not blank. The label is the
`bwc.select.create` key (`{value}` interpolated); `label-create` overrides the verb. `creatable` implies
combobox mode — a native `<select>` has nowhere to type.

`allow-free-text` is the other mode: the text box *is* the value, committed on Enter or whenever the
dropdown closes, Escape included, with no create row. Use it for a free-form field with suggestions;
use `creatable` for a pick-list that can grow.

### b-button

```html
<b-button variant="primary">Save</b-button>
<b-button variant="secondary">Cancel</b-button>
<b-button variant="ghost">Edit</b-button>
<b-button variant="danger">Delete</b-button>
<b-button variant="primary" loading>Saving…</b-button>
```

Attributes: `variant`, `size` (sm|lg), `type` (button|submit|reset), `disabled`, `loading`, `disabled-reason`

**Saying why it is disabled.** A disabled button absorbs a tap, and with `disabled-reason` it shows the reason in a
bubble at the button (cancel the `disabled-press` event to show it yourself):

```html
<b-button disabled disabled-reason="Run the timer first.">Done</b-button>
```

**Submitting a form.** The inner `<button>` lives in the shadow root, where it has no form owner — so a
`b-button` does nothing to a surrounding `<form>` unless you say what it is. Opt in with `type`:

```html
<form id="edit">
  <b-input name="name" required></b-input>
  <b-button type="submit" variant="primary">Save</b-button>
  <b-button type="reset">Revert</b-button>
  <b-button>Cancel</b-button>          <!-- default: your click handler is the whole behaviour -->
</form>
```

`type="submit"` calls `form.requestSubmit()`, so the form's constraint validation runs and the `submit`
event is cancellable, exactly as with a native submit button. The default is **`button`**, unlike native
`<button>` — `b-button` has never submitted anything, so existing consumers wired click handlers, and some
have `b-button`s inside a form that also listens for `submit`; a native default would fire both on one tap.

**Touch sizing across the catalogue (`--b-touch-target`).** On a touch screen (`pointer: coarse`), b-segmented,
b-rating, b-qty-stepper, the carousel and gallery arrows and the time stepper's buttons grow to a 44px tap target by
themselves. One token sets that floor for all of them:

```css
:root { --b-touch-target: 48px; }          /* a bigger floor everywhere */
:root { --b-touch-target: 0px; }           /* a dense app: keep the desktop sizes on touch too */
b-segmented { --b-touch-target: 0px; }     /* or decline it for one component, e.g. Shell's filter chips */
```

Unset, nothing changes. `b-button` is the exception: its size is the app's call, through the knob below.

**Tap targets.** The default button is ~32px tall — below the ~44px mobile guidance. `--b-button-padding-y`
raises it without touching the horizontal padding, and applies to every `size`, so one rule covers every call
site rather than an attribute per button:

```css
/* mechanism in the framework, policy in the app */
@media (pointer: coarse) { b-button { --b-button-padding-y: var(--b-space-lg); } }
```

Measured at the default font scale: `--b-space-sm` (default) 32px, `--b-space-md` 39px, `--b-space-lg` 46px.
`b-button` fixes its font at `--b-text-sm` with a tight line-height, so it reaches less height than the same
padding on a `font: inherit` button — check the number rather than assuming a rung. `size="lg"` (which also
raises the font) composes with the token.

### b-checkbox / b-switch / b-radio

```html
<b-checkbox name="agree" label="I agree"></b-checkbox>
<b-switch name="notifications" label="Email notifications" checked></b-switch>
<b-radio name="plan" value="pro" label="Pro"></b-radio>
```

### b-textarea

```html
<b-textarea label="Notes" name="notes" rows="4"></b-textarea>
```

### b-multi-select

```html
<b-multi-select label="Tags" name="tags"></b-multi-select>
```

```typescript
(el as BMultiSelect).setOptions([{ value: 'iot', label: 'IoT' }, ...]);
```

### b-country-select

```html
<b-country-select label="Country" name="country" value="SK" preferred="SK,CZ"></b-country-select>
<b-country-select label="Ships to" name="allowedCountries" multiple></b-country-select>
```

The value is upper-case ISO alpha-2 codes; the list shows the localized name, code and flag, and searches both. With
`multiple` an **EU** shortcut adds the 27 member states. `countryName(code)` prints a stored code as a name. See
[API.md](API.md#b-country-select).

### b-tag-input

Freeform multi-value input — fills the gap between `b-input` (plain comma-separated string) and `b-multi-select` (dropdown-driven creatable). Pressing **Enter** or **Tab** commits the typed text as a tag; **Backspace** on an empty input removes the last tag; **paste** splits on delimiters (default `,`, newline, tab).

```html
<b-tag-input label="Invoice numbers" name="invoices"
             placeholder="Enter or paste invoice numbers"></b-tag-input>

<!-- With limits -->
<b-tag-input label="Keywords" name="keywords"
             max-count="10"
             separators=", ;|"
             value="alpha,beta"></b-tag-input>
```

```typescript
import { BTagInput } from 'birko-web-components';

const el = document.querySelector('b-tag-input') as BTagInput;
el.setTags(['alpha', 'beta']);
el.getTags();                       // ['alpha', 'beta']
el.clear();

el.addEventListener('change', e => {
  const detail = (e as CustomEvent).detail as { name: string; tags: string[]; value: string };
  console.log(detail.tags);
});
```

Attributes: `label`, `name`, `value` (comma-separated), `placeholder`, `separators` (default `,`/`\n`/`\t`), `max-count`, `allow-duplicates`, `error`, `disabled`, `required`, `hint`
Emits: `change`, `add`, `remove`, `reject` (duplicate or max-count hit)

### b-sortable-picker

Search, pick and order — for a hand-picked, ordered list such as the products in a grid block. You supply the search;
picks go to the end, the list reorders like `b-sortable-list`, a duplicate pick points at the row already there, and at
`max` a pick is refused with a notice. Chosen items keep their labels whatever a later search returns. Unlike
`b-multi-select`, the order is the author's.

```html
<b-sortable-picker label="Products in this grid" name="products" max="12"></b-sortable-picker>
```

```typescript
import { BSortablePicker } from 'birko-web-components';

const picker = document.querySelector('b-sortable-picker') as BSortablePicker;
picker.setSearch(async (q) => (await api.get(`/products?q=${encodeURIComponent(q)}`)).map(p => ({ id: p.id, label: p.name, meta: p.sku, image: p.thumb })));
picker.setItems(savedProducts);     // the chosen ones, with labels
picker.addEventListener('change', e => save((e as CustomEvent).detail.value));   // string[], in order
```

### b-search-input

```html
<b-search-input placeholder="Search devices…" debounce="300"></b-search-input>
```

Emits: `search` → `{ value }` (debounced)

### b-file-upload

```html
<b-file-upload accept="image/*,.pdf" multiple max-size="10485760" endpoint="api/upload"></b-file-upload>
```

### b-inline-edit

```html
<b-inline-edit value="Device Alpha" placeholder="Enter name"></b-inline-edit>
```

Emits: `save` → `{ value }`, `cancel`

### b-range

Slider/input for single values or from-to ranges. Supports number, int, and percent value types.

```html
<!-- Single slider + input (default) -->
<b-range label="Volume" name="volume" min="0" max="100" step="1"></b-range>

<!-- Percent: user sees 0-100, stored as 0-1 -->
<b-range label="Opacity" name="opacity" value-type="percent" min="0" max="100"></b-range>

<!-- Range mode: from-to -->
<b-range label="Price range" name="price" mode="range" min="0" max="1000" step="10"></b-range>

<!-- Slider only -->
<b-range label="Brightness" name="brightness" display="slider" min="0" max="255"></b-range>

<!-- Input only -->
<b-range label="Temperature" name="temp" display="input" min="-40" max="80" step="0.5"></b-range>

<!-- Vertical (equalizer): stack several slider-only vertical ranges in a flex row -->
<b-range orientation="vertical" display="slider" min="0" max="100" value="60"></b-range>
```

Attributes: `label`, `name`, `min`, `max`, `step`, `mode` (single|range), `display` (both|slider|input), `orientation` (horizontal|vertical), `value-type` (number|int|percent), `error`, `disabled`, `required`
Emits: `change` → `{ name, value }` (single) or `{ name, value: { from, to } }` (range)

`orientation="vertical"` renders the slider bottom-to-top (fill grows from the bottom) — set a height on the host (or a flex-row container) and use `display="slider"` to build an equalizer/mixer bank. Single and range modes both work vertically.

### b-rating

A form-associated whole-star rating input (TASK-579). Keyboard: Tab reaches the group once, arrow keys move and select,
Home/End jump to the ends; each star is announced as "3 of 5" (`bwc.rating.star`).

```html
<b-rating name="stars" label="Your rating" required></b-rating>
<b-rating name="stars" value="4" max="5" size="lg"></b-rating>
<b-rating value="4" readonly></b-rating>   <!-- an image named "Rated 4 of 5": no tab stop, nothing to operate -->
```

- `value` is `"1"`…`max`, or empty for no rating, which submits nothing. A user's pick fires `change`
  `{ name, value }`. As with a native input the `value` attribute is the default: it drives the control until a user
  pick or a `.value` set, after which changing it does nothing until `form.reset()`. To show a new rating from
  script, set `.value`.
- `required` is the radio group's own validity; `disabled` (or a disabled `<fieldset>`) disables every star.
- `max` is a whole number from 1 to 10 (default 5). `size`: `sm` / default / `lg` star diameter; each star is a
  44 px target on a coarse pointer.
- The filled colour is `--b-rating-color` (default `--b-color-warning`); an empty star is outlined in `--b-text-secondary`. Both clear 3:1 against `--b-bg` and `--b-bg-secondary` in every shipped theme; finstat sets `--b-rating-color` because its brand yellow does not.

**A custom icon (TASK-592).** Put one SVG in the `icon` slot and it replaces the star in every position, in the
operable and read-only modes:

```html
<b-rating name="love" label="How much?">
  <svg slot="icon" viewBox="0 0 24 24"><path d="M12 21s-7-4.4-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.6-9.5 9-9.5 9z"/></svg>
</b-rating>
```

- **Only the shape is used.** Each star gets a copy rebuilt from an allowlist: `g`, `path`, `circle`, `ellipse`,
  `rect`, `line`, `polyline` and `polygon` with their geometry (`d`, `points`, `cx`…, `transform`, `fill-rule`).
  Everything else is dropped: colours, opacity, inline styles, classes, ids, `<style>`, scripts and handlers,
  animation, `<image>`, masks, clip paths, gradients, and `<use>` (so a sprite reference renders nothing: inline the
  shape). A link around the drawing is unwrapped, its shapes kept.
- The component paints the shape: `--b-rating-color` when filled, an outline when empty, so a two-tone icon becomes
  one colour and filled and empty stay distinguishable at 3:1.
- Its `width` and `height` are not used (the size is `size` / `--b-rating-star`); give it a `viewBox`, or one is
  derived from `width` and `height`.
- Replacing or removing the slotted SVG updates the stars; the value and focus are kept. Changing the inside of the
  same SVG does not: swap the element. The first `svg` child with `slot="icon"` is used.
- The original is not shown or announced; the copies are decorative. A non-SVG in the slot is ignored.

### b-form

Schema-driven form builder with validation.

```typescript
const form = document.querySelector('#my-form') as BForm;

form.setSchema({
  name: 'root',
  children: [
    { name: 'email', type: 'email', label: 'Email', required: true },
    { name: 'password', type: 'password', label: 'Password', required: true,
      rules: [{ type: 'minLength', value: 8 }] },
    { name: 'confirmPassword', type: 'password', label: 'Confirm',
      rules: [{ type: 'match', value: 'password', message: 'Passwords must match' }] },
  ],
});

const { valid, data, errors } = form.validate();
if (!valid) return;
// data.email, data.password

// Report server errors:
form.setFieldError('email', 'Email already taken');

// Dynamic field options (select / multi-select):
form.setFieldOptions('group.fieldName', [{ value: 'a', label: 'Option A' }]);

// Enable/disable individual fields at runtime:
form.setFieldDisabled('group.addressId', true);

// React to specific field changes (cascading selects):
// NOTE: callbacks fire only on user interaction, not on programmatic setValues()
// Returns an unsubscribe function — call it in onUnmount() or when the form is destroyed.
const unsub = form.onFieldChange('group.customerId', (value, data) => {
  // value = new field value, data = full form data
  loadAddresses(value);
  form.setValues({ group: { name: '...' } }); // safe — won't re-trigger callbacks
});
// Later:
unsub();

// Focus a field:
form.focusField('email');
```

**Validation rule types:** `required`, `minLength`, `maxLength`, `min`, `max`, `range`, `pattern`, `email`, `match`, `custom`
**Field types:** `text`, `password`, `email`, `number`, `percent`, `decimal`, `textarea`, `markdown`, `select`, `multi-select`, `tags`, `checkbox`, `switch`, `radio`, `search`, `option-group`, `file`, `range`, `date`, `datetime`, `date-range`, `time`, `country`, `custom` (the list is exported as `BUILT_IN_FIELD_TYPES`)

**An unknown type is shown, not guessed** (TASK-929). A type that is neither built in nor registered used to become a text
box silently. Now that field renders an error naming itself and the type, and `console.error` reports it once; the rest of
the form works. TypeScript won't catch it, because `FieldType` accepts any string so that object-literal schemas compile.

**Your own field types.** For a one-off element, use `type: 'custom'` and slot it: `<my-picker slot="fieldName">`. For a
type you use in many schemas, register it once at start-up:

```ts
BForm.registerFieldType('stars', (attrs) => `<my-stars ${attrs}></my-stars>`);
// then, in any schema:  { name: 'rating', type: 'stars', label: 'Rating' }
```

Put `attrs` on the element (it carries `data-path`, `name`, the label and the state). The element needs an `inputValue`
property that b-form reads and writes, and a `change` event. A component extending `FormControlComponent` has both.
Registering a built-in type, `custom`, or a type that is already registered throws.

**Per-field schema properties:** `disabled`, `searchable`, `creatable`, `fullWidth`, `hidden`, `visibleWhen`, `hint`, `placeholder`, `rules`, `options`

**Conditional fields — `visibleWhen`** (TASK-925, v0.4.12). A field shows only while another field has given values:

```typescript
{ name: 'linkKind', type: 'option-group', label: 'Link', default: 'page',
  options: [{ value: 'page', label: 'Page' }, { value: 'url', label: 'Custom URL' }] },
{ name: 'pageGuid', type: 'select', label: 'Page', required: true, visibleWhen: { field: 'linkKind', equals: 'page' } },
{ name: 'url', type: 'text', label: 'URL', required: true, visibleWhen: { field: 'linkKind', equals: 'url' } },
```

- `field` is the controlling field's path from the form root, as in `errors` (`'address.country'` in a group).
  `equals` shows the field while the value is exactly that (`===`); `in: [...]`, while it is one of those; with
  neither, while the value is not empty (`undefined`, `null`, `''`, `false`, `[]`). Or pass a function of the form's
  values: `visibleWhen: (values) => values.kind === 'url' && !!values.advanced`.
- It is re-evaluated when any field changes, and after `setSchema`, `setValues` and `reset`, so an edit form filled
  from an existing row shows the right fields at once.
- **A hidden field is not validated**: its rules, `required` included, and its control's own validity apply only while
  it is shown. An error on it is cleared when it hides.
- **A hidden field is left out of `validate().data`** (and `validateGroup().data`): the data is what the user can see.
  `getValues()` still returns every field.
- A hidden field's wrapper has the `b-form-field--hidden` class and `display: none`, so Playwright's `toBeHidden()` /
  `toBeVisible()` work on `[data-field="url"]`.
- A field whose condition names a field that is itself hidden by its condition is hidden too.
- `hidden: true` still hides a field always, and that field stays validated and in the data, as before.

### b-date-picker

Calendar dropdown date picker with locale support.

```html
<b-date-picker label="Start date" name="start" min="2026-01-01" max="2026-12-31"></b-date-picker>

<!-- Native browser date input (fallback): -->
<b-date-picker label="Date" name="d" native></b-date-picker>
```

```typescript
// Month and day names follow the app's locale on their own (Intl, TASK-1026). To override them:
BDatePicker.setLocale({ months: [...], days: [...], today: 'Dnes', clear: 'Vymazať' });
```

Attributes: `label`, `name`, `value` (ISO yyyy-MM-dd), `min`, `max`, `native`, `placeholder`, `error`, `disabled`, `required`, `hint`
Emits: `change` → `{ name, value }`

**Keyboard and screen readers** — the same for `b-date-picker`, `b-datetime-picker`, `b-time` and
`b-date-range-picker` (custom mode; `native` is the browser's own). The field is announced as a combo box
that opens a dialog ("Start date, combo box, collapsed"). **Enter** or **Space** opens the panel and moves
focus into it (the selected day, else today). Focus stays put while you navigate months, and picking a
value or pressing **Escape** returns it to the field. The panel is named by the field's `label`, falling back
to the `bwc.{date,datetime,time,daterange}.dialog` keys, and the × clear button is named by the clear label
(`bwc.common.clear`).
Inside the panel, the ◀/▶ buttons are named ("Previous month", `bwc.date.prevMonth` …), each day carries its
month and year ("10 September 2026", today marked `aria-current="date"`), and the time row's − / + buttons and boxes
(in `b-time` and `b-datetime-picker`) are named ("Increase hours", "Hours" … under `bwc.time.*`). The field is deliberately **not** `readonly`: NVDA reads a
read-only combo box as "combo edit" and drops expanded/collapsed. It refuses typed text instead.

### b-datetime-picker

Combined date + time picker. Same locale API as `b-date-picker` (`BDatetimePicker.setLocale({...})`).

```html
<b-datetime-picker label="Starts at" name="startsAt" value="2026-04-22T09:00"></b-datetime-picker>
```

Attributes: `label`, `name`, `value` (ISO `yyyy-MM-ddTHH:mm`), `min`, `max`, `step` (minutes per − / +, default 5), `error`, `disabled`, `required`, `hint`

Its time row is `b-time`'s (below), drawn by the same code.

### b-time

Time-only picker. The hour and the minute are each a joined − | 14 | + control (TASK-928): click or tap − / +, type
the number, scroll on it, or use ↑ / ↓ in the box. On a touch screen (`pointer: coarse`) the buttons grow to the
touch-target height (`--b-control-min-height-lg`). `b-datetime-picker` uses the same row. The panel is
`--b-time-picker-width` wide (13.5rem).

```html
<b-time label="Open at" name="openAt" value="08:30" step="15"></b-time>
```

Attributes: `label`, `name`, `value` (`HH:mm`), `step` (minutes), `error`, `disabled`, `required`

### b-segmented

Single-select segmented control — picks one of several mutually exclusive values, rendered as connected buttons. Use it where a `<b-option-group>` would feel overkill (no icons, no per-option styling) or where a `<b-select>` would feel heavy (3–5 short choices).

```html
<b-segmented label="View" name="view" value="grid"></b-segmented>
```

```typescript
(el as BSegmented).setOptions([
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' },
]);
```

Attributes: `label`, `name`, `value`, `disabled`, `hint`
Emits: `change` → `{ name, value }`

### b-markdown-editor

Split-view markdown editor with toolbar, source/preview/split modes, Word HTML paste cleanup, and a pluggable renderer.

```html
<b-markdown-editor name="content" mode="split"></b-markdown-editor>
```

```typescript
import { BMarkdownEditor, type MarkdownRenderer } from 'birko-web-components';

const editor = document.querySelector('b-markdown-editor') as BMarkdownEditor;
editor.setValue('# Hello\n\nSome **bold** text.');
editor.getValue();

// Override the default renderer (e.g. plug in marked / markdown-it):
editor.setRenderer(((md: string) => myRenderer.render(md)) as MarkdownRenderer);
```

**Toolbar:** bold, italic, strikethrough, **highlight** (`==text==` → `<mark>`), **superscript** (`^text^` → `<sup>`), **subscript** (`~text~` → `<sub>`), **heading dropdown (H1–H6)**, blockquote, code, bullet/numbered/**task** lists (`- [ ] task` checkboxes), link, image, **table** (GFM template), horizontal rule.

Attributes: `value`, `mode` (`split` | `source` | `preview`), `placeholder`, `disabled`
Emits: `change` → `{ name, value }`

**Rendering untrusted text.** `BMarkdownEditor.renderMarkdown(md)` (the default renderer, also callable on its own) escapes
all HTML in the source, quotes included, and keeps a link or image only if its target passes `safeHref` (http(s),
mailto, tel, or relative); a refused one stays as its source text (TASK-943, v0.4.20). It emits only its own tags, so its
output can go into `innerHTML`. A renderer you plug in with `setRenderer` is yours to make safe.

### b-option-group

Segmented button group for selecting a single value from a small set of options.

```html
<b-option-group label="Theme" name="theme" value="light"></b-option-group>
```

```typescript
(el as BOptionGroup).setOptions([
  { value: 'light', label: 'Light', icon: '☀' },
  { value: 'dark', label: 'Dark', icon: '☾' },
]);
```

Attributes: `label`, `name`, `value`, `disabled`, `hint`
Emits: `change` → `{ name, value }`

Grouped form with grid layout:

```typescript
form.setSchema({
  name: 'root',
  children: [
    {
      name: 'hardware',
      label: 'Hardware',
      layout: 'grid',     // 'stack' | 'grid' | 'inline'
      children: [
        { name: 'manufacturer', type: 'text', label: 'Manufacturer' },
        { name: 'model', type: 'text', label: 'Model' },
      ],
    },
  ],
});
// Access as: data.hardware?.manufacturer
```

---

## Layout

### b-card

```html
<b-card header="Settings" padding="lg">
  <!-- content -->
  <b-button slot="actions" variant="ghost">Edit</b-button>
</b-card>
```

Attributes: `header`, `padding` (none|sm|md|lg|xl — one rung each of the `--b-space-*` scale)
Slots: default (body), `actions` (header right), `footer`

**Elevation is a token.** `--b-card-shadow` defaults to `var(--b-shadow-sm)`; set it per instance (or on an
ancestor) for a flat card, without neutralising `--b-shadow-sm` for every other component in scope:

```html
<b-card style="--b-card-shadow: none" padding="md">Flat, tighter card</b-card>
```

**No layout attribute, deliberately.** `b-card` is chrome — background, border, radius, elevation — and how its
contents stack is the contents' business. Slotted children land in a plain padded body, so a card whose children
need a column with a gap wraps them in one element of its own:

```html
<b-card padding="md">
  <div class="card-stack"><!-- display:flex; flex-direction:column; gap:… --> … </div>
</b-card>
```

That is one line of flexbox, it is not card-specific (the same stack is wanted in heroes, settings blocks and
list rows that are not cards), and a card that can be column or row with any gap is a styled `div`.

### b-accordion

```html
<b-accordion multiple>
  <div slot="general">General settings…</div>
  <div slot="advanced">Advanced settings…</div>
</b-accordion>
<script>
  document.querySelector('b-accordion').setItems([
    { id: 'general', header: 'General', open: true },
    { id: 'advanced', header: 'Advanced' },
  ]);
</script>
```

Collapsible disclosure group. Single-open by default; add `multiple` to allow several open at once. Each section's body is a slot named after its `id`. Headers are native buttons (`aria-expanded`/`aria-controls`), keyboard-operable with Enter/Space (toggle) and Up/Down/Home/End (move between headers).

Attributes: `multiple`, `size` (sm|md|lg — header footprint)
Methods: `setItems([{id, header, open?, disabled?}])`, `open(id)`, `close(id)`, `toggle(id)`, `openAll()`, `closeAll()`, `getOpen()`
Events: `toggle` → `{ id, open }`
Slots: one per section, `slot="{id}"`

### b-button-group + b-toolbar

```html
<b-toolbar label="Contest controls">
  <b-button-group label="Transport">
    <b-button size="lg" variant="primary">▶ Start</b-button>
    <b-button size="lg" variant="secondary">⏸ Pause</b-button>
    <b-button size="lg" variant="secondary">⏹ Stop</b-button>
  </b-button-group>
  <b-button-group>
    <b-button size="lg" variant="secondary">↺ Reset</b-button>
  </b-button-group>
  <b-button slot="end" variant="danger">✕ Close</b-button>
</b-toolbar>
```

`b-button-group` renders related buttons as one bordered, rounded cluster; `b-toolbar` lays the clusters out in a wrapping row, with the `end` slot pushed to the far edge (destructive/exit actions). Both are purely presentational — buttons keep their own variant/size/clicks.

Attributes (both): `label` (aria-label)
Slots: default; `b-toolbar` adds `end`

### b-modal

```html
<b-modal id="my-modal" heading="Add Item" size="md">
  <b-form id="form"></b-form>
  <footer slot="footer">
    <b-button variant="secondary" id="cancel">Cancel</b-button>
    <b-button variant="primary" id="save">Create</b-button>
  </footer>
</b-modal>
```

```typescript
(document.querySelector('#my-modal') as BModal).open();
```

Attributes: `heading`, `heading-level` (1–6, default 2), `size` (sm|md|lg|xl|xxl|full); `title` (deprecated)
Slots: default (body), `footer`
Methods: `open()`, `close()`

`heading` renders as an `<h2>` (or `heading-level`) that names the dialog, styled as before; a heading you put inside
the dialog nests under it, so start at `<h3>`. It is text: markup in it is shown, not parsed. No `heading`, no heading.

`title` still sets the heading when there is no `heading`, but it is **deprecated**: `title` on an element is also the
browser's tooltip, and everything inside the dialog inherits it, so hovering any field, button or link showed the
heading (TASK-1069). The same holds for `b-drawer` and `b-confirm-dialog`.
Emits: `close`

`sm`–`xxl` cap `max-width` (380 / 520 / 720 / 960 / 1280px via `--b-modal-width{,-sm,-lg,-xl,-xxl}`); the modal stays 90% wide and at most `85vh` tall. `full` is the editor size — the viewport minus `--b-modal-full-inset` (2rem) on all four sides, in **both** axes, so a WYSIWYG field or a complex form editor gets the full height instead of a 85vh cap. Below 640px it goes edge to edge with square corners.

```html
<b-modal id="editor-modal" heading="Edit article" size="full">
  <b-markdown-editor id="body"></b-markdown-editor>
  <footer slot="footer">
    <b-button variant="secondary" id="cancel">Cancel</b-button>
    <b-button variant="primary" id="save">Save</b-button>
  </footer>
</b-modal>
```

### b-drawer

```html
<b-drawer id="settings-drawer" heading="Settings" size="md" modal>
  <!-- content -->
</b-drawer>
```

Same API as `b-modal`, except `size` is `sm|md|lg|xl|xxl` (360 / 480 / 640 / 860 / 1160px via `--b-drawer-width{,-sm,-lg,-xl,-xxl}`) — no `full`: a viewport-wide drawer is a modal, so use `<b-modal size="full">` for that. Always full height, and full width below 640px. Use for panels where the user needs to see the background content.

### b-tabs

```html
<b-tabs id="tabs">
  <div slot="general">General tab content</div>
  <div slot="advanced">Advanced tab content</div>
</b-tabs>
```

```typescript
(document.querySelector('#tabs') as BTabs).setTabs([
  { id: 'general', label: 'General' },
  { id: 'advanced', label: 'Advanced' },
]);
```

Emits: `tab-change` → `{ tab }`

With `reorderable`, tabs can be dragged into a new order, or moved with Ctrl+Shift+ArrowLeft/Right (Home/End for
first/last); the move is announced to screen readers. Each move emits `tab-reorder` → `{ order, tab }`. `order` reads
the tab ids in display order and sets them (unknown ids ignored, tabs missing from it kept after the listed ones).

### b-confirm-dialog

```typescript
const dialog = document.querySelector('#confirm') as BConfirmDialog;
const confirmed = await dialog.show();
if (confirmed) deleteItem();
```

```html
<b-confirm-dialog
  id="confirm"
  title="Delete device?"
  message="This action cannot be undone."
  confirm-text="Delete"
  variant="danger">
</b-confirm-dialog>
```

### b-dropdown-menu

```html
<b-dropdown-menu align="right">
  <b-button slot="trigger" variant="ghost">Actions ▾</b-button>
</b-dropdown-menu>
```

`size="sm"` shrinks the menu's text and padding together (text scale); the trigger is yours and keeps its own size.
b-data-table, b-app-shell and b-ribbon pass a size to their menus through `menu-size`.

```typescript
(el as BDropdownMenu).setItems([
  { id: 'edit', label: 'Edit', icon: '✏' },
  { id: 'duplicate', label: 'Duplicate' },
  { divider: true },
  { id: 'delete', label: 'Delete', variant: 'danger' },
]);
el.addEventListener('select', e => console.log(e.detail.id));
```

### b-tooltip

```html
<b-tooltip text="Refresh data" position="top">
  <b-button slot="trigger" variant="ghost">⟳</b-button>
</b-tooltip>

<!-- Light theme, with a heading and a shortcut (all three shown as text in this form) -->
<b-tooltip theme="light" heading="Paste" shortcut="Ctrl+V" text="Add content from the clipboard.">…</b-tooltip>
```

For a trigger it cannot wrap (one inside another component's shadow root), call `showFor(anchor, { heading, text,
shortcut })` and `hide()`. The tooltip is then a top-layer popover, so it shows above a flyout or menu, and the caller
owns the timing and sets the anchor's `aria-description`. An IDREF cannot cross into the tooltip's shadow root.
`b-ribbon` works this way. `text` used alone still inserts markup, as it always has.

### b-split-panel

Master-detail split layout with responsive collapse.

```html
<b-split-panel master-width="20rem" detail-width="1fr" gap="1rem">
  <div slot="master">List panel</div>
  <div slot="detail">Detail panel</div>
</b-split-panel>
```

Attributes: `master-width`, `detail-width`, `collapse-at`, `gap`, `static-detail`, `resizable`, `persist-key`, `resize-label`, `master-min`, `detail-min`

**Animating a size change.** Set `--b-split-transition` on the panel to animate its columns when `sizes` (or
`master-width` / `detail-width`) change, e.g. widening a side panel while it has focus. The default is `0s`, no
animation. A pointer drag of the separator is never animated, so the column follows the pointer, and
`prefers-reduced-motion: reduce` turns it off (TASK-979).

The separator resizes the column with the fixed length: with `master-width="1fr"` and a fixed `detail-width`
(a side panel), dragging or the arrow keys change the detail's width and the master keeps filling, and
`split-resize` reports `{ master: '1fr', detail: '20rem' }`. Otherwise they change the master's width. A drag or a key
commits the new width in rem (two decimals), the library's unit, so it scales with the reader's font size; a px width
saved under `persist-key` before still loads.

```css
b-split-panel.workspace { --b-split-transition: 150ms ease; }
```
Slots: `master`, `detail`

With `resizable`, a separator (`role="separator"`) between the columns can be dragged, or moved with the arrow keys
(1rem steps, Shift for 4rem, Home/End for the limits). Each column stops at its minimum: `master-min` / `detail-min`
(rem, em or px; default 7.5rem each), during the drag as well, so a drop already respects it (TASK-981). When the
panel is too narrow for both, the minimum of the column the separator resizes wins and the other gets what is left. Each change
emits `split-resize` → `{ sizes }`. `persist-key` saves the sizes in localStorage and restores them on mount. `sizes`
reads `{ master, detail }` and sets them; only CSS lengths are accepted (`320px`, `18rem`, `1fr`), anything else throws.

### Saving a layout: captureLayout / applyLayout

```typescript
import { captureLayout, applyLayout } from 'birko-web-components';

// <b-tabs layout-key="editor-tabs" reorderable> … <b-split-panel layout-key="main" resizable> …
const layout = captureLayout(document);        // { tabs: { 'editor-tabs': [...] }, splits: { main: { master, detail } } }
await api.put('/me/layout', layout);           // save it wherever the app likes
applyLayout(await api.get('/me/layout'), document);
```

Keys with no element, and elements with no saved entry, are skipped; an invalid saved size is ignored.
`querySelectorAll` does not enter shadow roots: pass a component's `shadowRoot` to reach what it renders.

Side by side, the detail column sticks to the top of the scrolling pane, so a row clicked far down a long
master opens its detail next to that row rather than off screen above. It is capped at the pane's height
and scrolls inside itself beyond that; `--b-split-detail-sticky-top` sets the gap above (and below) it.
Add `static-detail` to opt a panel out. Collapsed to one column the detail stacks below the master and
stickiness turns itself off.

`collapse-at` takes a CSS length — prefer `rem`/`em` (`collapse-at="48rem"`), which tracks the reader's browser font size; a bare number (`collapse-at="800"`) is still read as px. Omitted or unparseable, the panel collapses at the default `48rem`.

### b-chat

Chat transcript surface with message list + composer. Useful for AI/agent UIs, support inboxes, and team chat panels.

```typescript
import { BChat, type ChatMessage, type ChatConfig } from 'birko-web-components';

const chat = document.querySelector('b-chat') as BChat;

chat.setConfig({
  placeholder: 'Ask anything…',
  showTimestamps: true,
} satisfies ChatConfig);

chat.setMessages([
  { id: '1', role: 'user',      content: 'Hi there' },
  { id: '2', role: 'assistant', content: 'How can I help?' },
]);

chat.addMessage({ id: '3', role: 'user', content: 'Tell me a joke' });

chat.addEventListener('send', e => {
  const text = (e as CustomEvent<{ text: string }>).detail.text;
  chat.setBusy(true);   // a reply is running: the button offers Stop while the input is empty
  // ... call API, append assistant reply, then chat.setBusy(false)
});
chat.addEventListener('stop', () => { /* cancel the running reply */ });
```

**Busy mode** (`busy` attribute or `setBusy(busy)`, TASK-1071): while a reply runs, the button reads **Stop** when the
input is empty (or only spaces), and a click emits `stop` (no detail). As soon as the person types it reads Send again and
sends as usual, so messages can still be queued; Enter always sends and never stops. `disabled` wins: a disabled chat
never offers Stop. The label is `stopLabel` (config), else `bwc.chat.stop`; both labels share one cell, so the button
keeps its width as it switches, and its accessible name is the label showing.

`placeholder` (attribute or config) and `sendLabel` are plain text: `b-chat` escapes them, so pass them unescaped —
escaping them yourself shows the entities (TASK-945, v0.4.20). Unset, they and the chat's other texts come from
`bwc.chat.*` (`placeholder`, `send`, `stop`, `empty`, `typing`, `sending`, `failed`). A message's time is formatted in the app's
locale (`getFormatter().time`), not the browser's (TASK-1009).

Emits: `send` → `{ text }`, `stop` (busy, input empty), `retry` → `{ messageId }`

---

## Data

### b-table

Client-side data table with sort, row-click, and per-row action buttons.
Use for local data (detail sub-tables, dashboard, preview). For server-side paginated data, use `b-data-table`.

**Attributes:** `striped`, `hoverable`, `label-no-data`, `loading`, `clickable-rows`

**Putting focus on a row (TASK-989).** `focusRow(id)` focuses that row and makes it the tab stop; `focusTabStop()`
focuses the row holding the tab stop. Both need `clickable-rows` and return `false` when no such row is rendered.
`b-data-table.focusRow(id)` tries the row, then the tab stop; `b-data-table.focusTabStop()` only the tab stop
(TASK-974).

**Opening a row by keyboard (`clickable-rows`).** Set it when `row-click` opens something. The rows then join the
keyboard order as one tab stop (the row last focused, else the active row, else the first), with a visible focus
ring. On a focused row:

| Key | Does |
|---|---|
| Enter | emits `row-click`, as a click does |
| Space | the same, or toggles the row's checkbox when it has one (a selectable `b-data-table`) |
| ↑ / ↓ | previous / next row |
| Home / End | first / last row |

Keys pressed inside a control in the row (a button, link, input, row menu) stay that control's. A re-render keeps
focus on the row that had it. Without the attribute rows are not focusable, as a row that opens nothing should not
be a tab stop (TASK-978). `b-data-table` sets it from `clickableRows`; the Shell's split pages, and list pages that
override `onRowClick`, turn that on themselves.

**Methods:** `setColumns(columns)`, `setData(data)`, `setIdField(field)`

**Events:** `row-click` (`{ id }`), `action-click` (`{ action, id }`), `sort` (`{ key, desc }`)

```typescript
// Typed access via child<T>() (preferred)
const table = this.child<BTable>('#table');
table?.setColumns([
  { key: 'name', label: 'Name', sortable: true },
  { key: 'status', label: 'Status', render: v => `<b-badge variant="success">${v}</b-badge>` },
  { key: 'id', label: '', width: '3rem', render: () =>
    `<b-button variant="ghost" size="sm" data-action="remove">&times;</b-button>` },
]);
table?.setData(rows);

// Per-row actions — b-table emits action-click with { action, id }
this.shadowRoot?.addEventListener('action-click', ((e: CustomEvent) => {
  if (e.detail.action === 'remove') this._remove(e.detail.id);
}) as EventListener);
```

**TableColumn — editable columns** (`editable` property):

The `editable` property on a `TableColumn` definition enables click-to-edit on that column when used inside `<b-data-table>`. `<b-table>` renders the required markup hooks but does not activate the editing logic itself.

```typescript
table?.setColumns([
  { key: 'name', label: 'Name' },
  // Plain text input on click:
  { key: 'sku',      label: 'SKU',      editable: 'text' },
  // Numeric input:
  { key: 'qty',      label: 'Qty',      editable: 'number' },
  // Date picker:
  { key: 'dueDate',  label: 'Due date', editable: 'date' },
  // Dropdown with static options:
  { key: 'status', label: 'Status', editable: 'select',
    options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
  // Dropdown with per-row dynamic options:
  { key: 'warehouseId', label: 'Warehouse', editable: 'select',
    getOptions: row => warehousesByZone[row.zoneId as string] ?? [] },
]);
```

`TableColumnOption`: `{ value: string; label: string }`

**TableColumn — header content** (`label` / `headerRender`):

A column's `label` is always inserted as **escaped text**. To render markup in a header (an inline
control, an icon), a column takes a `headerRender` function — the header-side counterpart to a cell's
`render` — whose return value is inserted as **raw HTML**:

```typescript
table?.setColumns([
  { key: 'name', label: 'Name' },
  { key: '__select', label: 'Select all', width: '2.5rem', align: 'center',
    headerRender: () => `<input type="checkbox" class="select-all" aria-label="Select all rows" />` },
]);
```

`headerRender` is a code opt-in: escape any consumer data it interpolates. `label` stays escaped, so a
heading built from ordinary data is never an injection point. `<b-data-table>` uses this for its
selection column's "select all" checkbox; the per-row boxes go through `render`.

### b-data-table

Auto-fetching table with toolbar, search, filters, pagination, bulk actions, and optional inline cell editing.

Attributes: `menu-size` (`sm`) is the `size` of its menus (the bulk bar's More and a row's actions);
`pagination-size` (`sm` \| `lg`) the `size` of its b-pagination. A later change reaches them without re-rendering.

```typescript
(el as BDataTable).setConfig({
  endpoint: 'api/devices',
  apiClient: api,
  pageSize: 20,
  columns: [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'status', label: 'Status', render: v => `<b-badge>${v}</b-badge>` },
  ],
  searchable: true,
  searchPlaceholder: 'Search devices…',
  actions: [
    { id: 'add', label: '+ Add', variant: 'primary' },
  ],
  rowActions: [
    { id: 'edit', label: 'Edit' },
    { id: 'delete', label: 'Delete', variant: 'danger' },
  ],
  clickableRows: true,   // row-click opens something: rows are reachable and opened by keyboard (b-table clickable-rows)
});
el.load();
```

**Emits:**

| Event | Detail | When |
|-------|--------|------|
| `action` | `{ id }` | Toolbar action button clicked |
| `row-click` | `{ row }` | Row clicked (non-interactive area) |
| `row-action` | `{ actionId, row }` | Per-row action clicked |
| `cell-edit` | `CellEditDetail` | Inline cell committed (Enter/blur) |

**Inline cell editing:**

Add `editable` to any column definition. Clicking a cell activates an input in place; Enter or blur commits, Escape cancels.

```typescript
columns: [
  { key: 'price',  label: 'Price',  editable: 'number' },
  { key: 'status', label: 'Status', editable: 'select',
    options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
]
```

```typescript
el.addEventListener('cell-edit', ((e: CustomEvent<CellEditDetail>) => {
  const { id, key, oldValue, newValue, row } = e.detail;
  // patch to server — optimistic update already applied to table data
  api.patch(`api/products/${id}`, { [key]: newValue });
}) as EventListener);
```

```typescript
interface CellEditDetail {
  id: string;           // row id
  key: string;          // column key
  oldValue: unknown;
  newValue: unknown;
  row: Record<string, unknown>;  // full row after edit
}
```

The table applies optimistic in-place updates to its local `_allData` immediately on commit — no reload needed for read-back.

### b-editable-table

A fully editable table for CRUD-style data entry where every cell is an input. Unlike the click-to-edit pattern in `b-data-table`, all cells are always in edit mode — ideal for pricing rules, line-item forms, configuration grids, etc.

```typescript
import { BEditableTable, type EditableColumn, type EditableTableConfig } from 'birko-web-components';

const table = document.querySelector('#rules-table') as BEditableTable;

table.setConfig({
  columns: [
    { key: 'name',       label: 'Name',     type: 'text',   required: true },
    { key: 'minQty',     label: 'Min qty',  type: 'number', min: 0 },
    { key: 'discount',   label: 'Discount', type: 'number', min: 0, max: 100, step: 0.1 },
    { key: 'validFrom',  label: 'From',     type: 'date' },
    { key: 'category',   label: 'Category', type: 'select',
      options: [{ value: 'A', label: 'Category A' }, { value: 'B', label: 'Category B' }] },
    { key: 'active',     label: 'Active',   type: 'checkbox' },
  ],
  allowAdd: true,
  allowRemove: true,
  addLabel: '+ Add rule',
  defaultRow: { active: true, minQty: 1 },
});

table.setData(existingRows);

// On save:
const { valid, errors, data } = table.validate();
if (valid) {
  await api.put('api/pricing/rules', data);
}
```

**EditableColumn:**

| Property | Type | Description |
|----------|------|-------------|
| `key` | `string` | Data property name |
| `label` | `string` | Column header |
| `type` | `'text'\|'number'\|'date'\|'select'\|'checkbox'` | Input type |
| `required?` | `boolean` | Mark as required (validated by `validate()`) |
| `min?` | `number` | Minimum for number inputs |
| `max?` | `number` | Maximum for number inputs |
| `step?` | `number` | Step for number inputs |
| `placeholder?` | `string` | Input placeholder |
| `width?` | `string` | Column width (CSS value) |
| `options?` | `EditableColumnOption[]` | Static option list for select columns |
| `getOptions?` | `(row) => EditableColumnOption[]` | Per-row dynamic options (takes precedence) |

**EditableTableConfig:**

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `columns` | `EditableColumn[]` | — | Column definitions |
| `allowAdd?` | `boolean` | `false` | Show "Add row" button |
| `allowRemove?` | `boolean` | `false` | Show remove button per row |
| `addLabel?` | `string` | `'+ Add row'` | Add button label |
| `defaultRow?` | `object` | `{}` | Default values for new rows |

**Methods:**

```typescript
table.setData(rows);                       // Replace the rows; every cell shows them, typed-in cells included
table.getData(): Record<string, unknown>[] // Get current data (including edits)
table.validate(): EditableTableValidateResult  // Validate all required fields
```

**EditableTableValidateResult:**

```typescript
interface EditableTableValidateResult {
  valid: boolean;
  errors: Map<string, string>;   // key: `${rowIndex}.${columnKey}` → error message
  data: Record<string, unknown>[];
}
```

**Events:**

| Event | Detail | When |
|-------|--------|------|
| `row-add` | `{ row }` | New row added |
| `row-remove` | `{ index, row }` | Row removed |
| `cell-change` | `{ index, key, value, row }` | Cell value changed |

Inputs fire `cell-change` on every keystroke (`input` event) and select/checkbox on `change`. No re-render on individual cell changes — only on structural events (add/remove row, validate) — so focus and cursor position are preserved during editing.

### b-pagination

```html
<b-pagination page="3" total-pages="10" total-count="195"></b-pagination>
```

`size="sm"` / `size="lg"` (inline chip): sm has smaller text, tighter gaps, narrower page buttons and b-select's sm
picker; lg has larger text and spacing and b-button's default-size page buttons. Without `size` it is unchanged.

Emits: `page-change` → `{ page }`

The word after the count is `bwc.pagination.items`, resolved with the count, so a bundle may give it plural forms:
`"items": { "one": "položka", "few": "položky", "many": "položky", "other": "položek" }`. These are the categories of
`Intl.PluralRules` for the app's locale. A plain string still works, and a `label-items` attribute wins over the bundle.
In `b-data-table`, `paginationLabels.items` may be a function of the count; `base-crud-page` passes one over
`bws.pagination.items` (TASK-1009).

### b-badge

```html
<b-badge variant="success">Online</b-badge>
<b-badge variant="danger">Error</b-badge>
<b-badge variant="warning">Warning</b-badge>
<b-badge variant="info">Info</b-badge>
<b-badge variant="secondary">Offline</b-badge>
```

`danger` and `warning` paint their own, stronger pair so an alert reads as urgent and not merely legible: `--b-badge-danger-bg` /
`--b-badge-danger-text` and `--b-badge-warning-bg` / `--b-badge-warning-text` (TASK-599). The light and dark themes give them a
saturated tint and a deeper text; neon, finstat and inverse point them at their own `--b-color-*-light` / `-text`. **The rule
(TASK-993): small status markers use this pair, large areas keep the shared calm one.** So `b-sync-status`'s chips and
`b-stat`'s negative delta read like the badge of the same meaning, while diff lines, banners, menu and table highlights
and kanban's refused-drop outline keep the shared `--b-color-*-light` / `-text`, which are not changed. A theme that sets
none of these falls back to the shared pair. Set them in `tokens.json` (Birko.DesignTokens), never in the generated CSS.

### b-chart

```typescript
(el as BChart).setData({
  labels: ['Jan', 'Feb', 'Mar'],
  series: [
    { id: 'temp', label: 'Temperature', data: [{ y: 20 }, { y: 22 }, { y: 19 }] },
  ],
});

(el as BChart).setOptions({
  yAxis: { label: '°C', min: 0 },
  thresholds: [{ value: 25, color: 'var(--b-color-danger)', label: 'Max' }],
  realTime: { windowMs: 60000, maxPoints: 60, refreshMs: 1000 },
});
```

Attributes: `type` (bar|line|area|pie|donut|gauge), `height`, `legend`, `animate`

**Per-point colour (bar mode).** A `DataPoint` may carry its own `color`, which wins over the series colour —
for bars whose meaning depends on their own value rather than on which series they belong to:

```typescript
(el as BChart).setData({
  series: [{ id: 'steps', label: 'Steps', data: days.map(d => ({
    y: d.steps,
    color: d.steps >= goal ? 'var(--b-color-success)' : 'var(--b-color-primary)',
  })) }],
});
(el as BChart).setOptions({ thresholds: [{ value: goal, label: `goal ${goal}` }] });
```

Splitting the states into two series is *not* equivalent: bars from different series are laid out side by side
within each category, so you would get pairs of half-width bars instead of one bar per category.

**Overlay bars (`options.overlay`) — target vs actual.** When two series measure the *same* quantity and their
difference is the reading ("sessions done" against "sessions scheduled"), `overlay` gives both the full
category width and paints them on top of one another, so the part of the target still showing is the shortfall:

```typescript
(el as BChart).setData({
  labels: weeks.map(w => w.label),
  series: [
    { id: 'target', label: 'Scheduled', color: 'var(--b-bg-tertiary)', data: weeks.map(w => ({ y: w.scheduled })) },
    { id: 'done',   label: 'Done',      data: weeks.map(w => ({ y: w.done, color: w.done >= w.scheduled ? 'var(--b-color-success)' : 'var(--b-color-primary)' })) },
  ],
});
(el as BChart).setOptions({ overlay: true });
```

Series paint in array order, so list the background (target) series **first** and give it a muted colour — an
opaque background series hides a shorter one in front. Distinct from `stacked`, which would sum the two.

**Empty slots.** A category whose value is missing or yields no bar height draws nothing rather than an invisible
zero-height `<rect>` — the bar equivalent of a gap in a line. Useful for a daily series where some days have no
entry: the slot stays, the bar doesn't.

**x labels are thinned** to ~8 across the axis in both bar and line mode, so a 90-day daily series doesn't print
90 overlapping labels.

**The y axis scales to the chart, and its values are round.** The tick count is derived from the plot height —
6 labels on the default 300px chart, 3 at 130px, 2 at 90px — so a mini-chart on a phone-width card stops
stacking six labels in 78px. Tick values snap to 1/2/2.5/5×10ⁿ and an **auto-derived** bound is extended onto
one, so a steps series peaking at 11 357 reads `0 … 12000` instead of `0, 2271, 4543, 6814, 9086, 11357`.

```typescript
(el as BChart).setOptions({
  yAxis: { ticks: 3 },          // target label count; omit to derive it from the height
  yAxis: { nice: false },       // opt out — raw equal-split band, as before
  showLatestValue: false,       // drop the bold last-value label (no realTime block needed)
});
```

A bound you pass yourself is **never** rounded outwards — `yAxis: { min, max }` is drawn exactly as given, and
the round tick values are placed *inside* it. That keeps a deliberately tight trend band tight: a 79.9→81.6 kg
weight line widened to a 78–82 axis would show half the movement it exists to show. The band is also chosen at
a fixed density rather than the height-derived one, so the same data lands on the same band at every height and
a 90px copy of a chart stays comparable with its 300px one.

### b-kanban

Kanban board with columns, drag-and-drop between cards/columns, keyboard navigation, and **recursive card nesting** (sub-tasks, three-zone drop targets, expand/collapse, depth-aware rendering).

```typescript
import { BKanban, type KanbanColumn, type KanbanCard, type KanbanConfig } from 'birko-web-components';

const board = document.querySelector('b-kanban') as BKanban;

board.setConfig({
  maxNestingDepth: 3,
  renderCard: (card, depth) => `
    <strong>${card.title}</strong>
    ${card.children?.length ? `<span class="muted">${card.children.length} sub</span>` : ''}
  ` ,
} satisfies KanbanConfig);

board.setColumns([
  { id: 'todo',  title: 'To do' },
  { id: 'doing', title: 'In progress' },
  { id: 'done',  title: 'Done' },
]);

board.setCards([
  { id: 'a', columnId: 'todo', title: 'Parent task', children: [
    { id: 'a1', columnId: 'todo', parentId: 'a', title: 'Child 1' },
    { id: 'a2', columnId: 'todo', parentId: 'a', title: 'Child 2' },
  ]},
]);

board.addSubCard('a', { id: 'a3', columnId: 'todo', title: 'Child 3' });
board.getChildren('a');           // returns immediate children
board.removeCard('a');            // removes descendants recursively
```

**3-zone drag targets:** the top 25% of a card is "drop before", the middle 50% is "drop inside" (nest), the bottom 25% is "drop after". Self/descendant nesting is rejected.

**Keyboard:** the board is one tab stop (a roving tabindex: Tab lands on the first card, or on the card last focused; TASK-955). `↑`/`↓` move, `→` expand parent / focus first child, `←` collapse / focus parent, `Home`/`End`; `Space`/`Enter` picks a card up, and the card itself travels with the arrows (between columns and positions); `Enter` drops it there, `Escape` puts it back.

**Lanes (v0.4.21, TASK-948).** A column can hold lanes stacked inside it, each with its own label, count and drop area:
`KanbanColumn.lanes: [{ id, label, color? }]`, and a card names its lane with `laneId`. A card with no lane, or a lane
the column does not have, shows in `defaultLane` (else the first lane). An empty lane stays visible as a place to drop.
Moving a card to another lane, even within the same column, fires `card-move` with `fromLane` / `toLane` (and
`card-move-request` / `canMove` see them); `moveCard(id, column, index?, parent?, lane?)` and `getCards(column, lane)`
take a lane. Sub-cards follow their parent's lane.

```typescript
board.setConfig({
  columns: [
    { id: 'todo', label: 'To do', defaultLane: 'normal',
      lanes: [{ id: 'critical', label: 'Critical', color: '#dc2626' }, { id: 'high', label: 'High' }, { id: 'normal', label: 'Normal' }] },
    { id: 'doing', label: 'In progress', locked: true },
  ],
  cards: [{ id: 'a', columnId: 'todo', laneId: 'critical', title: 'Fix login' }],
});
board.addEventListener('card-move', (e) => {
  if (e.detail.toLane !== e.detail.fromLane) setPriority(e.detail.card.id, e.detail.toLane);
});
```

**Lane modes and board-level lanes (v0.4.21, TASK-956).** `KanbanConfig.laneLayout` picks how lanes are shown:
`'sections'` (default, stacked inside each column), `'rows'` (swimlanes across the whole board) or `'tags'`.
`KanbanConfig.lanes` (with `defaultLane`) sets lanes for the whole board: a column without its own `lanes` uses them,
and `lanes: []` opts a column out. In rows mode the rows are the board's lanes, each column is split by them, and an
opted-out column is one tall cell beside the rows. Moving a card into another column keeps its lane (its row) when
that column has it; by keyboard, `←`/`→` stay in the row.

```typescript
board.setConfig({
  laneLayout: 'rows',
  lanes: [{ id: 'critical', label: 'Critical' }, { id: 'normal', label: 'Normal' }],
  defaultLane: 'normal',
  columns: [{ id: 'todo', label: 'To do' }, { id: 'doing', label: 'Doing' }, { id: 'done', label: 'Done', lanes: [] }],
  cards,
});
```

**Lanes as tags (v0.4.21, TASK-957).** With `laneLayout: 'tags'` a column has no lane areas: its cards are grouped by
lane in lane order, and each card in a laned column shows its lane as a small tag button. Clicking the tag opens a lane
menu (current lane checked; ↑/↓, Enter, Escape); a pick goes through the same rules as a drag (locks, `canMove`,
`card-move-request`) and fires `card-move` with `fromLane` / `toLane`. The tag never starts a drag or fires
`card-click`, and is not a tab stop; by keyboard, a picked-up card's `↑`/`↓` cross into the next lane at its end.
Strings: `bwc.kanban.laneTag`, `laneMenu`. A move with no position now lands at the end of its lane or column.

**Stacked when narrow (v0.4.21, TASK-950).** `KanbanConfig.stackBelow: '44rem'` (any CSS length) stacks the columns
one under another, full width, with no sideways scrolling, while the board's **own** width is below it (a board
beside a docked chat stacks too); the host then carries a `stacked` attribute. A rows board shows its lanes as
sections while stacked and returns to rows when wide; tags stack as plain lists. Without `stackBelow` the board never
stacks and scrolls sideways as before.

**Reordering off (v0.4.21, TASK-949).** `KanbanColumn.sortable: false` keeps the app's `order`: the board never
renumbers it, a card dropped in takes its place by its own `order` (no drop line is shown), and a drag within the same
lane changes nothing. By keyboard, `↑`/`↓` move within a lane and, at its edge, on into the lane above or below; in a
column with reordering off they jump straight to the next lane. Lanes the move rule refuses are skipped and named, and
the announcement says the column, lane and position (`bwc.kanban.inLane`, `reorderOff`, `noLane`).

**Keyboard announcements (TASK-954).** Every keyboard step is written to the board's live region as it happens: picking
up (`bwc.kanban.pickedUp`, `{card}`), each move (`inColumn` without lanes, `inLane` with them), the drop (`dropped`) and
Escape (`cancelled`). Each has a `label-*` override (`label-picked-up`, `label-in-column`, `label-dropped`,
`label-cancelled`), like the board's other strings.

**Screen readers in their default mode (TASK-1029).** The board is `role="application"`, named `bwc.kanban.board`
("Kanban board", `label-board`) and described by `bwc.kanban.instructions` (`label-board-instructions`). NVDA and
Narrator kept Space and the arrow keys in browse / scan mode, so a blind user had to switch modes by hand before the
board's keys existed at all; on entering an application they switch to focus mode on their own. Inside the board
the reader's browsing keys do not read a card's content: a focused card is read by its title and description, so put
what a card must say in its `title`. A `disabled` board takes no keys and stays a browsable `group`. Chosen over a grip
handle per card, which would have fixed the pick-up but not moving between cards (the user, 2026-12-02).

The two screen readers differ on entering the board, measured with NVDA 2026.3 (driven by Guidepup) and by the user
with Narrator. NVDA reads the board's name and description and never the focused card; Narrator reads the card and
never the description. So the description is kept naming the tab-stop card's place ("To do: Task A, 1 of 2.",
`bwc.kanban.focusPlace`, `label-focus-place`) before focus arrives, and half a second after entry the board and its
keys are announced live without the card, which Narrator reads and NVDA does not. Reaching another list says the place
live (NVDA read only the list there), moving within a list says nothing (the screen reader reads the card), and the
board's own refocus after a drop or Escape keeps that move's text. Known: on Tab out of the board NVDA names the element before the board, while focus is on the one after; it
does the same on a bare page with any `role="application"` (measured), so it is NVDA's, not the board's.

**Sub-cards (v0.4.22, TASK-961).** `maxNestingDepth` is how deep sub-cards may go: `0` means none (no sub-card strip,
no toggle), `1` one level, unset no limit. A card dropped on the middle of another becomes its sub-card only within the
limit, counting the dropped card's own sub-cards; otherwise it lands before or after that card. The column footer
reads `bwc.kanban.cardCount` (`one` / `other`), overridable with `label-card-count`; `showColumnFooter: false` hides it
(v0.5.2, TASK-968), since the header shows the same count.

**Controls on a card (v0.4.21, TASK-946).** A `button`, `a`, `input`, `select`, `textarea` or `label` that
`renderCard` puts on a card, and anything inside an element marked `data-no-drag`, belongs to itself: a click on it
fires no `card-click`, a press on it starts no drag (mouse or touch; a field's text can be selected), and Space or Enter
on it acts on it rather than picking the card up. A control inside a component's own shadow root (`b-button`) counts.
Wire the control's own click (e.g. by delegation on the board's `shadowRoot`); anywhere else on the card is still a
card click and a drag handle.
Only the focused card's controls are in the Tab order (v0.4.21, TASK-958): Tab goes from the card through its own
controls and then out of the board, so the board stays one stop however many cards carry buttons; moving to another
card with the arrows brings that card's controls in. Escape on a control returns to its card. The board sets
`tabindex="-1"` on other cards' controls and restores their own value later (kept in `data-kb-tab`). A card with
controls is described by a hidden hint (`bwc.kanban.cardControls`).

**Move rules (v0.4.21, TASK-947).** What a *person* may do, by mouse or keyboard:

- `KanbanColumn.locked: true` — no card is moved into or out of that column. Its cards are not draggable, picking one
  up by keyboard is refused, and dragging over it shows no-drop with the reason announced. Its header shows a lock icon,
  named "Locked" for screen readers and as a tooltip (v0.5.2, TASK-969; the word itself is no longer shown).
- `KanbanConfig.locked: true` — the whole board is locked, as if every column were (v0.5.2, TASK-970). The lock is
  shown once, above the board (`bwc.kanban.locked`), not in each column; a refusal says `bwc.kanban.boardLocked`.
- `KanbanConfig.canMove(move)` — asked after the locks with a `KanbanMove` (`{ card, fromColumn, toColumn, fromIndex,
  toIndex?, fromParent?, toParent? }`). Return `false` to refuse, or a string: it refuses and is the reason announced.
- `card-move-request` — a cancelable event with the same `KanbanMove`, fired before a person's move is applied;
  `preventDefault()` keeps the card put. `card-move` / `card-reorder` are unchanged and still fire after the move.
- `revertMove(cardId)` — puts a card back where the last move a person made took it from, for example when saving it
  failed; fires no event; returns `false` when there is nothing to undo.

`moveCard()` is the app's own call and is **not** limited by any of these, so an app (or its agents) can still move
cards into a locked column. With the keyboard, `←`/`→` skip columns the card may not enter and say which were skipped.
Strings: `bwc.kanban.*` (`locked`, `lockedIn`, `lockedOut`, `boardLocked`, `refused`, `noColumn`, `skipped`), or `label-*` attributes.

```typescript
board.addEventListener('card-move', (e) => {
  save(e.detail).catch(() => { board.revertMove(e.detail.card.id); toast('Could not save the move'); });
});
```

Methods: `setColumns()`, `setCards()`, `moveCard(id, column, index?, parent?)`, `revertMove(id)`, `addSubCard(parentId, card)`, `getChildren(cardId)`, `removeCard(id)`, `toggleCard(id)`, `expandCard(id)`, `collapseCard(id)`, `expandAll()`, `collapseAll()`
Emits: `card-move-request` (cancelable) / `card-move` / `card-reorder` → `{ card, fromColumn, toColumn, fromIndex, toIndex, fromParent?, toParent? }`, `card-click` → `{ cardId, columnId, card }`

### b-sortable-list

A list the user reorders by dragging a row (on touch: hold, or the handle) or with the keyboard (Space on a row's
handle, the arrows, Space), as a `list`, a reflowing `grid` of tiles or wrapping `inline` chips. The rows are your own
elements, each with a `data-id`, so a row can hold its own fields and buttons; the list keeps them in the shown order
and tells you the new one in `change`. `b-sortable-item` is a ready-made row (image, label, meta) for plain data.

```html
<b-sortable-list label="Blocks" removable handle-only>
  <div data-id="hero" data-label="Hero">…your row, with its own controls…</div>
  <div data-id="grid" data-label="Product grid">…</div>
</b-sortable-list>

<b-sortable-list id="gallery" layout="grid" removable numbered max-height="24rem"></b-sortable-list>
```

```typescript
import { BSortableList } from 'birko-web-components';

const gallery = document.querySelector('#gallery') as BSortableList;
gallery.setItems(images.map(i => ({ id: i.id, label: i.name, image: i.thumb })));
gallery.addEventListener('change', e => saveOrder((e as CustomEvent).detail.order));   // string[]
```

**Parts** (`::part`, from the page's own styles; see [Styling inside a component](#styling-inside-a-component-part)): `scroll`, `items`, `empty`, `row`, `handle`, `remove`.

### b-pre

Preformatted text block. Monospace, tokenized background/border, scrollable when bounded by `max-height`.

```html
<b-pre>Line 1
Line 2
Line 3</b-pre>

<b-pre wrap max-height="12rem">very-long-content…</b-pre>
```

Attributes: `wrap`, `max-height`, `size` (sm|md|lg)

### b-code-block

Syntax-highlighted code display with copy button and optional line numbers. Built-in lightweight highlighter for `json`, `js`, `ts`, `html`, `xml`, `css`, `sql`, `csharp`, `bash`.

```html
<b-code-block language="json" show-line-numbers>
{
  "ok": true,
  "count": 42
}
</b-code-block>

<b-code-block language="ts" code="const x = 42;"></b-code-block>
```

```typescript
import { BCodeBlock } from 'birko-web-components';
(el as BCodeBlock).setCode('SELECT * FROM users;', 'sql');
```

The source is the `code` attribute when present, otherwise the element's text. Changing the text in place, including
a parent re-render that morphs the same element and swaps only its text, re-renders the block (TASK-543). The `code`
attribute still wins when both are set.

Attributes: `language`, `code`, `wrap`, `show-line-numbers`, `no-copy`, `max-height`, `sticky-header` (`page`), `size`, `label-copy`, `label-copied`
Emits: `copy` → `{ code }`, `copy-error`

> **Scroll modes (shared with the three viewers below):** `max-height` turns the code `<pre>` into the scroll container; `sticky-header="page"` flips the card's `overflow` to `visible` so the `Copy` button stays pinned to the page viewport while the page scrolls. The two modes are mutually exclusive — `sticky-header="page"` takes precedence.

### b-definition-list

Semantic `<dl>` with term/description pairs. Four `layout` variants: `stacked` (default), `inline`, `horizontal`, `grid`.

```html
<!-- Slot-based -->
<b-definition-list layout="horizontal">
  <dt>Name</dt><dd>Widget Alpha</dd>
  <dt>Status</dt><dd>Active</dd>
</b-definition-list>
```

```typescript
import { BDefinitionList } from 'birko-web-components';

(el as BDefinitionList).setItems([
  { term: 'Name',   description: 'Widget Alpha' },
  { term: 'Status', description: 'Active' },
]);
```

Attributes: `layout` (stacked|inline|horizontal|grid), `size` (sm|md|lg), `align`

### b-object-tree

Generic recursive property tree for any JS value. Lazy expansion, type coloring, optional type tags.

```typescript
import { BObjectTree } from 'birko-web-components';

(el as BObjectTree).setData({
  id: 42,
  name: 'Alpha',
  nested: { active: true, tags: ['a', 'b'] },
  date: new Date(),
});

(el as BObjectTree).expandAll();
```

```html
<!-- Opt-in card chrome with Expand/Collapse/Copy toolbar -->
<b-object-tree show-header header-title="Payload" max-height="320px"></b-object-tree>

<!-- Page-viewport sticky header instead of internal scroll -->
<b-object-tree show-header sticky-header="page"></b-object-tree>
```

Attributes: `expanded-depth` (initial open depth, default `1`), `max-depth`, `size`, `show-types`, `show-header`, `header-title` (default `Tree`), `no-copy`, `no-expand-actions`, `max-height`, `sticky-header` (`page`), `label-expand`, `label-collapse`, `label-copy`, `label-copied`
Emits: `toggle` → `{ path, expanded }`, `copy` → `{ text }` (when `show-header` is on), `copy-error`

### b-json-viewer

Wraps `b-object-tree` with JSON-specific UX — accepts JSON strings or objects, parse-error panel, Expand/Collapse/Copy header.

```html
<b-json-viewer src='{"ok":true,"count":42}'></b-json-viewer>

<!-- Slot text is also parsed -->
<b-json-viewer>
{ "items": [{ "id": 1 }, { "id": 2 }] }
</b-json-viewer>
```

```typescript
import { BJsonViewer } from 'birko-web-components';

(el as BJsonViewer).setData({ id: 1, name: 'Alpha' });
(el as BJsonViewer).setData('{"id":1}');  // strings are parsed
```

Attributes: `src`, `expanded-depth`, `max-depth`, `size`, `show-types`, `no-copy`, `max-height`, `sticky-header` (`page`), `label-expand`, `label-collapse`, `label-copy`, `label-copied`
Emits: `copy` → `{ text }`, `copy-error`

### b-json-diff

Compares two JSON bodies: a tree of changes (added / removed / changed, with an "Only changes" toggle) or both bodies
side by side with the differing lines marked. The comparison is `diffJson` from `birko-web-core`, and `setOptions`
takes its options.

```html
<b-json-diff label-a="production" label-b="localhost" max-height="480px"></b-json-diff>
```

```typescript
import { BJsonDiff } from 'birko-web-components';

const el = document.querySelector('b-json-diff') as BJsonDiff;
el.setOptions({ ignore: ['**.Url'], arrays: [{ path: 'Items', key: 'Id' }] });
el.setData(responseA, responseB);   // objects, or strings (parsed; a parse error is shown for that side)
el.addEventListener('diff-computed', (e) => console.log(e.detail.summary));
```

**XML.** With `format="xml"`, a string body is read with `xmlToTree` (birko-web-core) and diffed the same way. The tree
view is unchanged, and the side-by-side view shows the **original XML**, pretty-printed, with the changed lines marked.
`setOptions({ xml: { simpleItemNames, nilAsNull, attributePrefix, textKey } })` sets how XML is read. A string that is
not XML shows "not XML" and its raw text for that side.

```html
<b-json-diff format="xml" label-a="production" label-b="localhost"></b-json-diff>
```

Attributes: `label-a`, `label-b` (side names, default `A` / `B`), `view` (`tree` | `split`), `only-changes`, `format` (`json` | `xml`), `size`, `max-height`, `label-title`, and `label-*` overrides for every string (`bwc.jsonDiff.*`)
Emits: `diff-computed` → `{ equal, summary, changes }`, `view-change` → `{ view }`, `only-changes-change` → `{ onlyChanges }`, `toggle` → `{ path, expanded }`

### b-xml-viewer

Collapsible XML tree using `DOMParser`. Renders elements, attributes, text, CDATA, comments, and processing instructions with distinct coloring. Expand/Collapse/Copy header.

```html
<b-xml-viewer>
<?xml version="1.0"?>
<Order id="A-42">
  <Customer>Alpha Corp</Customer>
  <Lines>
    <Line sku="X1" qty="2"/>
    <Line sku="X2" qty="1"/>
  </Lines>
</Order>
</b-xml-viewer>
```

```typescript
import { BXmlViewer } from 'birko-web-components';

(el as BXmlViewer).setSource('<root><child/></root>');
(el as BXmlViewer).setDocument(document.implementation.createDocument(null, 'root', null));
(el as BXmlViewer).expandAll();
```

Attributes: `src`, `expanded-depth`, `max-depth`, `size`, `no-copy`, `max-height`, `sticky-header` (`page`), `label-expand`, `label-collapse`, `label-copy`, `label-copied`
Emits: `toggle` → `{ path, expanded }`, `copy` → `{ text }`, `copy-error`

---

## Feedback

### toast

```typescript
import { toast } from 'birko-web-components';

toast.success('Device saved');
toast.error('Connection failed');
toast.warning('Low battery');
toast.info('Firmware update available');

// User notification (top-right, persistent):
toast.notify('Door sensor triggered', {
  href: '#/devices/door-1',
  duration: 8000,
});

// An action beside the message — a real <button>. Clicking it dismisses the toast,
// then runs onClick. The label defaults to "Undo" (bwc.common.undo); a toast with an action lives 10 s by default.
const item = toast.show('Invoice archived', 'success', undefined, {
  action: { onClick: () => api.post(`api/invoices/${id}/unarchive`) },
});
item.focusAction(); // only when the control that had focus is gone (e.g. its row was removed)

// Where keyboard focus goes if the toast is closed (its ×) while it holds focus and its action did not run (TASK-974).
// Without it focus falls to <body>. Not called for a pointer user, nor when focus is already somewhere else.
toast.show('Invoice archived', 'success', undefined, {
  action: { onClick: () => api.post(`api/invoices/${id}/unarchive`) },
  onFocusLost: () => table.focusTabStop(),
});
```

The message and `icon` are **text**: markup in them is shown, never parsed, so a server error or a user-supplied
name is safe to pass (TASK-597). `icon` is a glyph (an emoji or a character). No toast disappears while it is hovered or holds focus; when the pointer or focus leaves, it gets what was left of
its time, never less than 1 s. `show()` and `notify()` return the `<b-toast-item>`.

**What a screen reader hears.** Each toast is said once, through two visually hidden live regions the toast manager
adds to the page before any toast (`#b-toast-announce`, polite; `#b-toast-announce-alert`, assertive, for errors),
and moves into an open modal dialog. It says the message; for a toast with an action, also that the action is
available: "Item deleted. Undo is available." (`bwc.toast.actionAvailable`). The toast itself is not a live region,
so its buttons are never read into the message (TASK-976).

**An Undo action must really undo.** Offer it only where the operation can be reversed on the server (a soft delete,
an archive). For a whole CRUD page, use the Shell's `deleteMode: 'undo'` rather than wiring this by hand.

### b-spinner

```html
<b-spinner></b-spinner>
<b-spinner size="lg"></b-spinner>
```

### b-level-meter

Segmented level meter with a peak line (Birko TASK-1114; the desktop's `BLevelMeter`). `level` and `peak` are 0–1
(clamped; `peak` 0 = no line); `segments` (default 16) and `orientation` (`vertical` default, fills bottom-up;
`horizontal`, left to right). **Zones** colour the segments: any number, any order, each `start:colour` — a segment takes
the zone with the highest start it has reached. With none, green / yellow / red at 0 / 0.6 / 0.85 from the success /
warning / danger tokens. A colour is a hex or named colour, a colour function (`rgb()`, `hsl()`, `oklch()`, `color-mix()`…) or `var(--…)`; anything else (`url()`, …) is dropped. Screen readers read a meter
(`role="meter"`, 0–100, named by `label`).

```html
<b-level-meter level="0.62" peak="0.8"></b-level-meter>
<b-level-meter orientation="horizontal" segments="20" level="0.91" label="Quota"></b-level-meter>
<!-- "bad when low": the zones start red -->
<b-level-meter orientation="horizontal" level="0.12" label="Battery"
  zones="0:var(--b-color-danger), 0.15:var(--b-color-warning), 0.3:var(--b-color-success)"></b-level-meter>
```

```ts
meter.setLevel(0.7, 0.85);                                   // many times a second (audio)
meter.setZones([{ start: 0, color: 'var(--b-color-info)' }]);  // null restores the defaults
```

Size it with `width` / `height`, or `--b-level-meter-thickness` / `--b-level-meter-length`. Also
`--b-level-meter-peak` (default `--b-text`), `--b-level-meter-unlit-opacity` (0.18), `--b-level-meter-track`
(`--b-bg-tertiary`), `--b-level-meter-gap` (2px).

**Parts** (`::part`, from the page's own styles; see [Styling inside a component](#styling-inside-a-component-part)): `meter`.

### b-progress

Progress indicator — determinate or indeterminate, with optional label and inline value display. `type="linear"` (default) renders a horizontal bar; `type="circular"` renders an SVG ring (value centered, label below).

```html
<b-progress value="42" max="100" label="Uploading" show-value></b-progress>
<b-progress indeterminate label="Working…"></b-progress>
<b-progress value="0.3" max="1" value-format="percent" size="sm" variant="success" striped animated></b-progress>

<!-- circular -->
<b-progress type="circular" value="72" show-value variant="success"></b-progress>
<b-progress type="circular" indeterminate label="Loading…"></b-progress>
<b-progress type="circular" value="40" size="lg" thickness="2.5"></b-progress>
```

`size` controls the ring diameter (`sm`/`lg`/`xl`, or `--b-progress-ring-size`); `thickness` (unitless, `~3.5` default) sets stroke width via `--b-progress-ring-thickness`. `striped`/`animated` apply to the linear bar only.

```typescript
(el as BProgress).setValue(75, 100);
```

Attributes: `value`, `max`, `indeterminate`, `label`, `show-value`, `value-format` (`percent`|`fraction`|`value`), `size` (`sm`|`md`|`lg`|`xl`), `variant` (`primary`|`success`|`warning`|`danger`|`info`|`secondary`), `striped`, `animated`
Emits: `change` → `{ value, max }`, `complete` (when `value >= max`)

### b-empty

```html
<b-empty icon="📭" message="No devices found"></b-empty>
```

### b-skeleton

```html
<b-skeleton type="table" rows="5" columns="4"></b-skeleton>
<b-skeleton type="form" rows="3"></b-skeleton>
```

### b-stale-banner

Shows a warning when displayed data is from cache.

```typescript
const banner = document.querySelector('#stale') as BStaleBanner;
if (response.fromCache) banner.show(response.cachedAt);
```

```html
<b-stale-banner id="stale" hidden></b-stale-banner>
```

Attributes: `message`, `hidden`
Methods: `show(cachedAt: Date | string)`

### b-sync-status

The write outbox's status chip: "Offline · N unsynced" / "Syncing N…", hidden when online with nothing queued. Bind
it to an `ActionQueue` (or any `SyncSource`: `pendingCount`, optional `deadCount`, `onChange`).

```typescript
const chip = this.$<BSyncStatus>('#sync');
chip.bind(queue);
chip.addEventListener('b-sync-dead', () => openUnsavedList()); // the app's own list: getDead() / retry() / discard()
```

Each state looks exactly like the `b-badge` of the same meaning (TASK-994): offline as the warning badge, syncing as the
info badge, "not saved" as the danger badge, so retuning `--b-badge-warning-*` / `--b-badge-danger-*` retunes the chip
too. All three are AA in every theme.

A write the sync layer gave up on (`deadCount > 0`) adds a red button beside the chip, online or offline, reading
"N not saved"; it dispatches a bubbling, composed `b-sync-dead` event (`detail: { count }`). The chip keeps saying
"Offline" or "Syncing" next to it, so a device with writes waiting still says so. Before, the chip cleared the moment a
write died (TASK-977).

Labels (`{count}` placeholder, set from your i18n): `offlineLabel`, `offlinePendingLabel`, `syncingLabel`, `deadLabel`.

---

## Navigation

### b-sidebar

```typescript
(el as BSidebar).setItems([
  { id: 'dashboard', label: 'Dashboard', icon: '⊞', href: '#/' },
  { id: 'devices', label: 'Devices', icon: '◉', href: '#/devices' },
  {
    id: 'admin', label: 'Admin', icon: '⚙',
    children: [
      { id: 'users', label: 'Users', href: '#/admin/users' },
    ],
  },
]);
```

Attributes: `collapsed`, `active` (item id)

**Parts** (`::part`, from the page's own styles; see [Styling inside a component](#styling-inside-a-component-part)): `brand`.

### b-breadcrumb

```typescript
(el as BBreadcrumb).setItems([
  { label: 'Buildings', href: '#/buildings' },
  { label: 'Floor 3', href: '#/buildings/1/floors/3' },
  { label: 'Zone A' },
]);
```

No `size`: no consumer has asked for one (TASK-003). Add it with the use case that needs it.

### b-ribbon

Office-style ribbon header with module tabs, grouped items, and context actions.

```typescript
(el as BRibbon).setTabs([
  {
    id: 'iot',
    label: 'IoT',
    groups: [
      {
        id: 'main',
        label: 'Main',
        items: [
          { id: 'devices', label: 'Devices', href: '#/iot/devices' },
          { id: 'alarms', label: 'Alarms', href: '#/iot/alarms' },
        ],
      },
    ],
  },
]);
```

Attributes: `active` (tab id)
Slots: `before-tabs`, `after-tabs`
Attributes: `collapse-shortcut` (default `Ctrl+F1`; `none` turns it off; e.g. `Ctrl+Shift+F1`), `tooltip-theme`, `qat-key`, `qat-position` (`tabs` default \| `above` \| `below`), `keytip-shortcut` (default `Alt+Meta`, on a Mac `Ctrl+Alt`; `none` turns it off), `contextual-style` (`band` default \| `pill` \| `edge`), `gallery-style` (`framed` default \| `open` \| `dropdown`), `field-caption` (`none` default \| `beside` \| `above`), `menu-size` (`sm`: its menus, a command's, a split button's and the QAT's, at b-dropdown-menu's sm scale), `hover` (what entering a tab does: `preview` shows its panel, `expand` opens a collapsed ribbon that is not pinned; absent = `preview expand`, `none` = click only)
Methods: `setTabs()`, `setContextActions()`, `pin()`, `unpin()`, `toggleRibbon()`, `setPressed(itemId, pressed, tabId?)`, `isPressed(itemId, tabId?)`, `setQuickAccess(items)`, `getQuickAccess()`, `setContextualSets(sets)`, `showContextual(id, { select? })`, `hideContextual(id)`, `isContextualShown(id)`, `setGallerySelection(itemId, choiceId)`, `getGallerySelection(itemId)`, `setFieldValue(itemId, value)`, `getFieldValue(itemId)`
Emits: `tab-change` → `{ tab }`, `item-click` → `{ tabId?, groupId?, itemId, parentId?, pressed?, source? }`, `pin` → `{ pinned }`, `quick-access-change` → `{ refs }`, `group-launcher` → `{ tabId, groupId }`, `item-change` → `{ tabId, groupId, itemId, value }`

**Mixed command sizes (TASK-120–122, FEATURE-015 D13 / D14).** A command may set `size` (`'large'`, `'medium'` or
`'small'`): Word's Clipboard is `{ id: 'paste', label: 'Paste', size: 'large' }` beside Cut, Copy and Format Painter, drawn
as a big Paste spanning the three rows with the rest stacked beside it. The size is an **anchor**: the command keeps its
offset from where its group starts (`preferred-group-size`, raised by `minSize`) as the group degrades, so at the next
step Paste is Medium and the rest icons. A group can declare exact layouts per step with `layouts`, e.g.
`layouts: { small: { paste: 'large' } }` keeps Paste Large one step longer; a layout that makes a command bigger at a
tighter step is refused. The arrows walk it in visual order (Right from Paste goes to the top of the next column). A
group that sets neither is drawn exactly as before. `ribbonItemSizes(group, step, start)` (from `nav`) is the one
resolver, mirrored by C# `RibbonItemSizing` in Birko.Xaml.Core. Inputs and galleries in a mixed group keep their usual
look.

**Quick Access Toolbar.** `setQuickAccess([{ id: 'save', label: 'Save', icon: '💾' }, …])` shows favourite commands as
icon buttons in the tab row, before the tabs. `qat-position="above"` puts them on their own row above the tabs and
`"below"` under the ribbon. Each button emits `item-click` with `source: 'qat'`. A link command (`href`, no `action`),
added by the user or given as a default, stays a link there: a click follows it and reports `item-click`, and
middle-click or "open in new tab" work as on the ribbon command. Input boxes cannot be added.

It is opt-in: until the app calls `setQuickAccess()`, there is no toolbar and no "Add" entry on a right-click.
`setQuickAccess([])` gives an empty toolbar the user can fill, and `setQuickAccess(null)` turns it off.

Users customise the toolbar three ways:

- Right-clicking a ribbon command (or Shift+F10 / the menu key) offers **Add to Quick Access Toolbar**. On a toolbar
  button it offers **Remove**. Menu-only commands and links cannot be added.
- The ▾ button shows or hides each command and has **Reset to default**. A re-shown default goes back to its place.
- With `qat-key`, the choice is saved in localStorage under `birko-ribbon-qat:<key>`. A stored value that is not a
  list of known commands is ignored.

`getQuickAccess()` returns the current list as refs: `qat:<id>` or `item:<tab>/<group>/<item>`. The toolbar is one Tab
stop with ←/→ inside it, a pressed toggle stays in step with the ribbon, and the toolbar is hidden on narrow screens.

**Galleries.** A command with `gallery` is a row of visual choices with a full grid behind it, like Office's Styles:

```typescript
{ id: 'styles', label: 'Styles', gallery: { selected: 'normal', visible: 4, columns: 4, items: [
  { id: 'normal', label: 'Normal', preview: 'Aa' }, { id: 'h1', label: 'Heading 1', preview: 'H1' }, …] } }
```

- Picking a tile makes it the current choice and emits `item-click` with the choice as `itemId` and the gallery as
  `parentId`. `setGallerySelection()` sets it from the app without an event.
- `gallery-style` picks the look, and `gallery.style` overrides it per gallery:
  - `framed` (Office: a framed row with ▲ ▼ ▾ beside it, the default);
  - `open` (‹ › around the row, "More ▾" under it);
  - `dropdown` (the current choice only).
- The ▾ (or More, or the dropdown tile) opens the full grid. Arrows move by one, or by a row up and down; Enter
  picks; Escape closes.
- Small groups show two tiles inline. A folded group's flyout holds the gallery, and its grid opens over the flyout.
- Tiles are a radio group, and each is a key-tip target. The mobile menu lists the choices as radios. A tile's
  preview and label are text.

**Inputs.** A command with `field` is a small box, like Office's font name and size:

```typescript
{ id: 'font-size', label: 'Font size', field: { type: 'select', freeText: true, width: 3, value: '11',
  options: [{ value: '10', label: '10' }, { value: '11', label: '11' }] } }
{ id: 'height', label: 'Height', field: { type: 'number', value: '2.5', min: 0, step: 0.1, width: 4 } }
```

- `type` is `text`, `number` or `select`; the box is a bare, small `b-input` or `b-select`. `freeText` lets a dropdown
  take a value not in its list. `width` is in characters (default 8).
- A committed value emits `item-change`: Enter, a dropdown's pick, or leaving the box. The same value is not
  reported twice. `setFieldValue()` sets one from the app without an event.
- An arrow key moves into a box from a command. Inside, the arrows, Home and End edit it; Tab leaves the ribbon;
  Escape puts back the last reported value and returns to the tab.
- `field-caption` picks the look, and `field.caption` overrides it per box:
  - `none` (Office: the tooltip and the accessible name say what the box is, the default);
  - `beside` (a caption left of the box, like Height / Width; hidden in a small group);
  - `above` (a caption over the box, taking two rows).
- A box keeps what was typed when the ribbon re-renders. An unpinned ribbon stays open while a box has focus, and
  closes after Enter or a pick, as after a command. A folded group's flyout holds its boxes and closes on Enter.
- A box has a key tip: it takes focus with its text selected. The mobile menu lists the boxes. A box cannot be added
  to the Quick Access Toolbar.

**Contextual tabs.** Tabs that appear only while something is selected, like Office's "Table Design":

```typescript
ribbon.setTabs([...normalTabs, { id: 'table-design', label: 'Table Design', contextualSet: 'table', groups: [...] }]);
ribbon.setContextualSets([{ id: 'table', label: 'Table', color: 'success' }]);
ribbon.showContextual('table');   // a table got selected; { select: true } also opens its first tab
ribbon.hideContextual('table');   // the selection went
```

- A shown set's tabs sit after the normal ones. `contextual-style` marks them: `band` (Office's tinted band with the
  set's name above its tabs, the default), `pill` (the name as a pill before them) or `edge` (a coloured line).
- A set can override the style for itself with `style`. The colour is one of `primary`, `success`, `warning`, `danger`,
  `info`, taken from the theme.
- Hiding the set whose tab is open goes back to the normal tab open before it, and emits `tab-change`.
- The set's name is read to screen readers as each of its tabs' description.

**Group launcher.** `launcher: true` on a group adds Office's small ↘ beside its name, at the bottom-right corner, for
"more options" the group's commands have no room for. A click, Enter or its key tip emits `group-launcher` with
`{ tabId, groupId }`, and the app decides what opens. It is named "More {label} options" (`bwc.ribbon.launcher`), or
`launcherLabel`, and that name is also its tooltip. When the group folds, the launcher moves into a header at the top
of the flyout; in the mobile menu it is listed under the group.

**Key tips.** Alt+Windows key (Ctrl+Option on a Mac), as in Microsoft 365 in the browser, shows a letter on every tab
and a digit on every Quick Access Toolbar button. The combination works anywhere in the app.

- Pressing a tab's letter opens that tab and shows letters on its commands. A command's letter runs it.
- A folded group, a split ▾ or a menu command opens one more level, with letters on its own choices.
- Escape goes back one level. Any other key, a click, or leaving the window ends the mode.
- While letters show, a pressed letter is never typed into an input.
- Letters default to the first free letter of each label, with accents folded (Č → C). `keytip` on a tab, group,
  command or menu choice sets one instead, for example to keep V for Paste in every language.
- One character per item, so each level has up to 36 (A–Z, 0–9). `keytip-shortcut` rebinds the combination
  (`Ctrl+Shift+K`) or turns it off.

**Collapsing.** As in Office, double-clicking a tab or pressing Ctrl+F1 switches between the ribbon always shown
(pinned) and tabs only, where the panel opens over the page when a tab is used. `toggleRibbon()` does the same.
Ctrl+F1 works anywhere in the app. A key press the app has already handled (`preventDefault()`) is left alone, and
`collapse-shortcut` rebinds the key or turns it off.

**Toggles.** `toggle: true` makes an on/off command (Bold). `pressed` sets its starting state, and a click flips it
and reports `pressed` in `item-click`. Commands of one group sharing a `toggleGroup` name form a set where exactly
one is on (alignment): pressing one releases the others. A screen reader hears a radio group named after the ribbon
group. `setPressed()` changes a state from the app without an event, for example when the selection changes. The
ribbon keeps the state itself and never writes to your objects. A new `setTabs()` takes its `pressed` values again.

**Tooltips.** Every command, ▾ part and folded group shows a `b-tooltip` with its name. A command can add
`description` and `shortcut` (text), which also become its `aria-description` and `aria-keyshortcuts`. The tooltip
appears after 500 ms of hover, at once when the pointer moves on from a shown one, and at once on keyboard focus.
Escape dismisses it without moving focus, so with a tooltip up the first Escape only hides it. `tooltip-theme`
picks the theme, `light` by default. Commands no longer carry a native `title`.

**Menus.** A command with `menu` opens a list of choices. Without `split`, the whole button opens it (shown with ▾).
With `split: true`, the button runs the command and a separate ▾ part opens the menu. At large size the icon runs the
command and "Label ▾" underneath opens the menu, as in Office. A choice emits `item-click` with its own id as `itemId`
and the command's id as `parentId`. Entries are `{ id, label, icon?, shortcut?, disabled? }` or `{ separator: true }`.
Labels and shortcuts are text, and the shortcut is only displayed: bind the key in the app.

```typescript
{ id: 'paste', label: 'Paste', icon: '📋', split: true, menu: [
  { id: 'paste-text', label: 'Paste as text', shortcut: 'Ctrl+Shift+V' },
  { separator: true },
  { id: 'paste-special', label: 'Paste special…' },
] }
```

Enter or Space on ▾ (or on a menu-only command), and Alt+↓ on the command, open the menu at its first choice. ↑/↓ move
and wrap, skipping disabled choices; Home/End; Enter runs a choice; Escape or Tab closes and focus returns to the
button. A menu closed by a click elsewhere leaves focus where the click put it.

Keyboard: the tabs are one Tab stop (←/→, Home/End), and so is the open panel. ↓ from a tab enters the panel at the command
focused there last. In the panel, ←/→ move to the nearest command that way, across groups, wrapping at the ends; ↑/↓
stay in the column, and ↑ from the top row returns to the tab. Home/End go to the first and last command, and Escape
goes back to the tab. A folded group's button opens with Enter, Space or ↓ and moves focus into its flyout, where the
arrows work too; Escape closes the flyout and focus returns to the button. Focus stays on its command when the ribbon
re-renders as it scales.

When even folded groups do not fit, their buttons drop the group name and show the group's `icon`. A group without an
icon shows its initial in a small tile instead (the name stays the button's accessible name and tooltip). The open
panel is as tall as what it shows: it gets shorter as groups fold. A group's commands are centred over its name, so a
group narrower than its name splits the extra space evenly.

**Sizes are tokens.** Every length in the ribbon's stylesheet comes from a `--b-*` token, so a theme or an app can
retune it. Shared ones (`--b-space-*`, `--b-text-*`, `--b-border-width*`, `--b-radius*`) plus the ribbon's own in
`css/tokens.css`: `--b-ribbon-tab-height`, `-panel-height`, `-group-gap`, `-item-gap`, `-icon-large`, `-icon-small`,
`-chunk-width`, `-item-min-width`, `-flyout-max-width`, `-menu-min-width`, `-popup-max-height`, `-tab-badge-size`,
`-tab-divider-height`, `-context-accent`, `-scroll-glyph`, `-item-badge-size`, `-item-badge-text`, `-badge-padding`,
`-keytip-size`, `-qat-button-size`, `-qat-more-width`, `-launcher-size`, `-launcher-glyph`, `-gallery-tile-width`,
`-gallery-tile-height`, `-gallery-button-width`, `-field-padding`, `-mobile-header-height`. Left literal on purpose:
the `@media` breakpoints (a media query cannot read a custom property), `em` sizes that scale with their own text,
and the 92vw cap that keeps a flyout on a phone screen.

**`--b-ribbon-panel-height` is a ceiling, so size it for the tallest step the ribbon can reach** (TASK-123). The panel is
as tall as what it shows, up to this token; anything taller is cut off. The ribbon changes step as the window narrows, so
the number that matters is the tallest group at **any** step it can reach (from where it starts a group, the preferred
size raised by `minSize`, down to `popup`), plus the panel's padding. The step it shows at your width does not count.
With mixed command sizes the tallest column depends on the step, so do not work it out by hand: the ribbon measures it.
`ribbon.requiredPanelHeight` is the open tab's number in px (`null` before the first measurement), and the ribbon logs
one `console.warn` when the token is below it.

Worked example, the Playground's Word-style Clipboard (a `large` Paste beside Cut / Copy / Format Painter) at the
default tokens:

| Step | Clipboard | Panel needs (+ 7px padding top and bottom) |
|---|---|---|
| `large` | one row, 71px | 85px |
| `medium` | Paste spans three rows beside the other three stacked, 98px | 112px |
| `small` | Paste `medium`, the rest icons in three rows, 98px | 112px |
| `popup` | one button | never the tallest |

So the token must be at least 112px (the default is), even for a ribbon whose `preferred-group-size` is `large`: at a
wide window it shows an 85px panel, yet once it narrows to `medium` it needs 112px. Symbio shipped exactly that (its
TASK-306: fine at 1600px, two links cut off at 1024px). Check `requiredPanelHeight` on your tallest tab rather than
looking at one comfortable width. The Avalonia `Ribbon` has no ceiling (its panel is as tall as the tallest group it
picked), so it cannot clip and has no such property.

### b-tree-menu

Hierarchical tree menu with unlimited nesting depth, expand/collapse, keyboard navigation, and guide lines.

```typescript
(el as BTreeMenu).setItems([
  {
    id: 'buildings', label: 'Buildings', icon: '🏢', expanded: true,
    children: [
      {
        id: 'floor-1', label: 'Floor 1', icon: '📐',
        children: [
          { id: 'zone-a', label: 'Zone A', href: '#/zones/a' },
          { id: 'zone-b', label: 'Zone B', href: '#/zones/b', badge: 3 },
        ],
      },
      { id: 'floor-2', label: 'Floor 2', icon: '📐' },
    ],
  },
  { id: 'devices', label: 'Devices', icon: '📡', href: '#/devices' },
]);
```

```typescript
interface TreeMenuItem {
  id: string;
  label: string;
  icon?: string;        // HTML entity or text
  href?: string;        // Navigate on click (renders <a>)
  badge?: number|string;// Count badge on right
  disabled?: boolean;   // Dimmed, not selectable
  muted?: boolean;      // Context only: muted text, still selectable (select fires)
  expanded?: boolean;   // Initially expanded
  children?: TreeMenuItem[];
}
```

`muted` is for a row shown for context, not as a result, e.g. the ancestors a filter keeps so a match keeps its
place. The row's `.node-row` gets the `muted` class.

Attributes: `active` (item id — highlights the node)
Methods: `setItems()`, `expandAll()`, `collapseAll()`, `expand(id)`, `collapse(id)`, `toggle(id)`, `reveal(id)` (expands all ancestors)
Emits: `select` → `{ id, item }`, `toggle` → `{ id, expanded }`
Keyboard: `↑`/`↓` move, `→` expand/enter child, `←` collapse/go to parent, `Enter`/`Space` select, `Home`/`End`

---

## Command

### b-command-palette

Ctrl+K / Cmd+K command palette with pluggable providers.

```typescript
import { BCommandPalette, openCommandPalette, registerProvider, createRecentProvider } from 'birko-web-components';

// Register a search provider:
registerProvider({
  id: 'pages',
  search: async (query) => [
    { id: 'dashboard', label: 'Dashboard', action: () => location.hash = '#/' },
  ],
});

// Open the palette:
openCommandPalette();
```

```html
<b-command-palette placeholder="Search or type a command..."></b-command-palette>
```

Exports: `openCommandPalette()`, `closeCommandPalette()`, `toggleCommandPalette()`, `onPaletteChange()`, `registerProvider()`, `createRecentProvider()`

---

## Design tokens

The base/light tokens (`:root`) ship in `css/tokens.css` (required). **Each alternate theme is its own file under `css/themes/` so a project pulls in only the ones it wants** — no unused theme bytes:

| File | `data-theme` | Look |
|------|-------------|------|
| `css/tokens.css` | _(none — `:root`)_ | Light / default (always loaded) |
| `css/themes/dark.css` | `dark` | Dark |
| `css/themes/neon.css` | `neon` | Dark navy + neon green/cyan accents |
| `css/themes/finstat.css` | `finstat` | Finstat brand — green primary, warm-grey surfaces, Roboto, flat/square corners (extracted from the Finstat app's LESS tokens) |
| `css/themes/inverse.css` | `inverse` | **Partial accent** — flips only surfaces/text/borders to dark charcoal; brand color **inherits** from the page theme. For scoped dark chrome (Finstat-style dark top menu + footer), not a global theme |

Link/bundle `tokens.css` plus only the theme files you use, then register the matching switcher entries in your shell bootstrap (`registerThemes([BUILTIN_THEMES.dark, …])` — see `Birko.Web.Shell`). A theme activates via the `data-theme` attribute on `<html>`; the shell restores any saved value from the `{storagePrefix}-theme` localStorage key. To author a project-private theme, add a `[data-theme="my-brand"]` block in your app's own CSS and `registerTheme({ id: 'my-brand', label: '…' })` — no framework change needed.

### Scoped accents (dark menu/footer, alternate component colors)

Themes are plain `[data-theme]` attribute selectors and `--b-*` custom properties **inherit across the Shadow DOM boundary**, so you can theme a *region* or a *single component* — not just the whole app. Two patterns:

1. **`data-theme` on a light-DOM element/host** — works for elements the global stylesheet can match (page chrome, or a component placed in light DOM):
   ```html
   <header data-theme="inverse"> … </header>   <!-- dark top bar, brand accent kept -->
   <b-card data-theme="inverse"> … </b-card>
   ```
2. **Per-instance token overrides (inline)** — `--b-*` set inline always inherit, regardless of nesting. Best for accenting one part of a component:
   ```html
   <!-- dark card header only; body stays light -->
   <b-card style="--b-card-header-bg:#434040; --b-card-header-text:#fff" header="Reports"> … </b-card>
   <!-- dark table header band (works on b-table AND b-data-table — it wraps a b-table) -->
   <b-table style="--b-table-header-bg:#434040; --b-table-header-text:#fff; --b-table-header-text-hover:#fff"></b-table>
   ```

For shell chrome (ribbon/header/footer) the shell renders for you, use the `headerAccent` / `ribbonAccent` / `footerAccent` hooks — see `Birko.Web.Shell`.

**Key tokens:**

| Group | Examples |
|-------|---------|
| Colors | `--b-color-primary`, `--b-color-danger`, `--b-color-success` |
| Status alpha | `--b-color-{primary,danger,success,warning,info}-alpha-bg/-border` (tinted backgrounds/borders: the theme's own color at 0.08 / 0.3 on light surfaces, 0.15 / 0.4 on dark; primary since TASK-671) |
| Overlay | `--b-overlay-subtle/light/medium` (neutral tints/dividers; white-based in dark/neon) |
| Text | `--b-text`, `--b-text-secondary`, `--b-text-muted`, `--b-text-inverse` |
| Background | `--b-bg`, `--b-bg-secondary`, `--b-bg-tertiary`, `--b-bg-elevated` |
| Border | `--b-border`, `--b-border-hover`, `--b-border-focus` |
| Spacing | `--b-space-xs` (4px) → `--b-space-3xl` (48px) |
| Radius | `--b-radius-sm` (4px) → `--b-radius-xl` (16px), `--b-radius-full` (9999px) |
| Typography | `--b-text-xs` (11px) → `--b-text-3xl` (30px), `--b-font` (body), `--b-font-heading` (titles — card/modal/drawer headers; defaults to `--b-font`), `--b-font-weight-medium/bold` |
| Data table | `--b-table-header-bg`, `--b-table-header-text`, `--b-table-header-text-hover`, `--b-row-hover-bg` (hoverable rows), `--b-table-row-height` (uniform header+body band height; defaults to `--b-control-min-height`, 33.25px under the shipped reset) |
| Card | `--b-card-header-bg`, `--b-card-header-text` (override per instance for an accent header band), `--b-card-shadow` (elevation; defaults to `--b-shadow-sm`, set `none` for a flat card) |
| Shadows | `--b-shadow-sm` → `--b-shadow-xl` |
| Focus ring | `--b-focus-ring`, `--b-focus-ring-danger` (a 1px line with a tight glow, set 2px out from the control with the gap painted in `--b-bg`, so it reads on a filled control: TASK-1113); `--b-focus-ring-line`, `--b-focus-ring-danger-line` (the same ring with no gap, against the control); `--b-focus-ring-inset`, `--b-focus-ring-danger-inset` (the same ring drawn inside it, for a control whose outside is clipped or crowded, such as a tab in a bar). Use the inset token rather than `inset var(--b-focus-ring)`: `inset` applies only to the first of the ring's two shadows |
| Z-index | `--b-z-sticky` (200), `--b-z-dropdown` (220 — overlays sticky bars), `--b-z-modal` (400), `--b-z-toast` (500) |

---

### Styling inside a component: `::part`

Tokens are the default way to restyle a component, and they reach through any number of shadow roots. Where a page
needs a declaration no token carries (a layout, a border on one interior node), a few components expose **parts**
(Birko TASK-106). A part is permanent API: renaming one breaks a consumer's stylesheet silently, so every part is
listed here and under its component.

**Where to write the rule:** in the styles of the page (or component) that renders the element, i.e. its own shadow
root. `::part` crosses one shadow boundary, so a rule in the document stylesheet does not reach a component rendered
inside a Birko page (measured in Chrome and Firefox). There is no `exportparts` forwarding.

```css
/* In a page's static styles, around a <b-sortable-list> it renders: */
b-sortable-list::part(row) { border-bottom: 1px solid var(--b-border); }
b-sortable-list::part(handle) { color: var(--b-text-muted); }
```

| Component | Parts |
|---|---|
| `b-sortable-list` | `scroll` (the scroll box), `items` (the list), `empty` (the empty state), `row` (each row), `handle` (a row's drag handle), `remove` (a row's remove button) |
| `b-carousel` | `arrow` (both arrows), with `prev` / `next` naming which one: `::part(arrow)`, `::part(prev)` |
| `b-level-meter` | `meter` (the meter itself) |
| `b-sidebar` | `brand` (the brand area above the navigation) |

A new part needs a consumer's real need to style that node. It goes on a container or a form control's native input,
never on a decorative leaf, and its name is the node's role in kebab-case. See the Components CLAUDE.md for the rule.

## Form utilities

```typescript
import { showFormError, loadOptions, wireSearchableSelect } from 'birko-web-components/form-utils';
```

### showFormError

Maps ASP.NET ProblemDetails / ModelState validation errors from an API response back to `b-form` field errors.

```typescript
const resp = await api.post<User>('users', form.validate().data);
if (!resp.ok) {
  showFormError(form, resp.data);          // maps field errors by name
  showFormError(form, resp.data, '_form'); // fallback field for non-field errors
  return;
}
```

Handles `{ errors: { fieldName: ['msg'] } }` (ModelState) and `{ errors: { fieldName: [{ errorCode, message }] } }` (TASK-554), `{ detail: '...' }`, `{ title: '...' }`, and plain error strings. Non-field errors are placed on `fallbackField` (default `'_form'`).

### loadOptions

Fetch `SelectOption[]` from an API endpoint for populating `<b-select>` or form field options.

```typescript
import { loadOptions, type SelectOption } from 'birko-web-components/form-utils';

const options = await loadOptions(api, 'api/categories');
// [{ value: 'abc', label: 'Electronics' }, ...]

// Custom key mapping:
const options = await loadOptions(api, 'api/users', {
  dataKey:  'items',     // response key holding the array (default: items/data/root array)
  valueKey: 'guid',      // property to use as value (default: 'id')
  labelKey: 'fullName',  // property to use as label (default: 'name')
  params:   { active: true },  // query params
});

form.setFieldOptions('customerId', options);
```

### wireSearchableSelect

Sets up a live-search select field that queries an API endpoint as the user types, with debounce.

```typescript
const unwire = wireSearchableSelect(form, 'customerId', api, 'api/customers/search', {
  debounce:    300,          // ms between keystrokes (default: 300)
  searchParam: 'q',          // query param name for the search term (default: 'q')
  valueKey:    'id',         // response item key for value (default: 'id')
  labelKey:    'name',       // response item key for label (default: 'name')
  params:      { active: 1 }, // extra static query params
});

// Call in onUnmount():
unwire();
```

Wires `form.onFieldChange(fieldName, ...)` so each user keystroke triggers a debounced API call and updates the field's option list. Useful for large datasets where a static option list would be impractical.

```typescript
interface SelectOption { value: string; label: string; }
interface LoadOptionsConfig {
  dataKey?: string;
  valueKey?: string;
  labelKey?: string;
  params?: Record<string, unknown>;
}
interface WireSearchConfig {
  debounce?: number;
  searchParam?: string;
  valueKey?: string;
  labelKey?: string;
  params?: Record<string, unknown>;
}
```

---

## Authoring components

```typescript
import { BaseComponent, define } from 'birko-web-core';
import { overlayHeaderSheet, closeButtonSheet, spinSheet } from './shared-styles';

export class BMyComponent extends BaseComponent {
  static get sharedStyles() {
    return [overlayHeaderSheet, closeButtonSheet];
  }

  static get styles() {
    return `
      :host { display: block; }
      /* component-specific only — use --b-* tokens */
    `;
  }

  render() {
    return `
      <header class="overlay-header">
        <span>Title</span>
        <button class="close-btn" id="close">×</button>
      </header>
      <section class="overlay-body">
        <!-- content -->
      </section>
      <footer class="overlay-footer">
        <b-button variant="primary" id="confirm">OK</b-button>
      </footer>
    `;
  }

  protected onMount() {
    this.$('#close')?.addEventListener('click', () => this.emit('close'));
    this.$('#confirm')?.addEventListener('click', () => this.emit('confirm'));
  }
}

define('b-my-component', BMyComponent);
```
