# Birko.Web.Components — AI Instructions

## What this project is

Component library built on `Birko.Web.Core`. 58 Shadow DOM web components covering inputs, layout, data, feedback, navigation, and command palette. Consumed by Symbio UI and any project that imports `birko-web-components`.

## Directory structure

```
src/
├── inputs/          # b-input, b-select, b-button, b-checkbox, b-switch, b-radio,
│                    # b-textarea, b-multi-select, b-tag-input, b-search-input,
│                    # b-file-upload, b-inline-edit, b-range, b-form, b-segmented,
│                    # b-date-picker, b-datetime-picker, b-date-range-picker, b-time, b-markdown-editor,
│                    # b-option-group, b-color-picker
├── layout/          # b-card, b-accordion, b-modal, b-drawer, b-tabs, b-confirm-dialog,
│                    # b-dropdown-menu, b-tooltip, b-split-panel, b-chat,
│                    # b-button-group, b-toolbar
├── data/            # b-table, b-editable-table, b-data-table, b-pagination,
│                    # b-badge, b-tag, b-chart, b-kanban, b-pre, b-code-block,
│                    # b-definition-list, b-object-tree, b-json-viewer, b-json-diff, b-xml-viewer
├── feedback/        # b-toast (+ toast manager), b-spinner, b-progress, b-level-meter, b-empty, b-skeleton, b-stale-banner
├── dialogs/         # imperative helpers (NOT components): confirm/confirmDelete/alert/prompt/
│                    # choose/promptForm/busy/notify — a lean subpath over the components below
├── nav/             # b-sidebar, b-breadcrumb, b-ribbon, b-tree-menu
├── command/         # b-command-palette, command-provider
├── locales/         # en.json (canonical bwc.* keys), sk.json, cs.json
├── shared-styles.ts # Pre-parsed CSSStyleSheet objects
├── shared-styles.css# Source CSS with @sheet sections
└── dom-utils.ts     # Shared markup/keyboard helpers: escapeHtml/escapeAttr, isActivationKey, rovingIndex
css/
├── tokens.css       # Base/light --b-* design tokens (:root) — required
├── themes/          # One file per opt-in theme (dark.css, neon.css, finstat.css)
└── reset.css        # Minimal reset
```

## Critical rules

### Token usage (MANDATORY)
- Every color, spacing, radius, shadow, z-index → `var(--b-*)` token
- Never: `color: #fff`, `padding: 12px`, `border-radius: 4px`
- Always: `color: var(--b-text)`, `padding: var(--b-space-md)`, `border-radius: var(--b-radius-sm)`
- Full token reference: `css/tokens.css`

### Breakpoints in `rem`, not `px` (MANDATORY)

Width media queries use `rem`: `@media (max-width: 40rem)`, never `640px`. In a media query `rem`
resolves against the **browser's default font size** — *not* a `:root { font-size }` override — so a
reader who scales their browser text up gets the narrow layout at the right moment, and a host app that
sets a 14px root does not shift every breakpoint. The shipped ladder (their px equivalents at a default
16px browser):

| Breakpoint | = px @16px | Used by |
|---|---|---|
| `30rem` | 480 | `b-confirm-dialog` (stacked footer) |
| `40rem` | 640 | `b-modal` (`full` edge-to-edge), `b-drawer` (full-bleed), `b-form` (grid → 1 col) |
| `48rem` | 768 | `b-ribbon` (hamburger), `b-split-panel` (default collapse), Shell `b-app-shell` / `b-core-app-shell` |
| `64rem` | 1024 | `b-ribbon` (tab labels hidden) |

Reuse a rung before inventing one. `prefers-reduced-motion` / `pointer: coarse` queries are unaffected.

### No backticks inside `static get styles()`

The CSS lives in a **template literal**, so a backtick anywhere inside it — including in a comment —
terminates the string and the rest of the file parses as broken TypeScript. The errors that come out
(`TS1005: ',' expected`, `Property 'x' does not exist on type '"
 :host {…"'`) point at a *later* line and
read as something else entirely, which is what makes it expensive.

Write CSS comments with plain text or double quotes: `/* the .options row */`, not `` /* the `.options` row */ ``.
Markdown-style backticks are a habit from the doc comments directly above; they do not survive here.

### Shared stylesheets (MANDATORY — no duplication)
Before writing CSS, check if a shared sheet covers the pattern:

| Sheet | Provides | Use for |
|-------|---------|---------|
| `backdropSheet` | `.backdrop` fullscreen overlay | b-modal, b-drawer, b-confirm-dialog |
| `dialogBaseSheet` | `<dialog>` reset | native dialog elements |
| `closeButtonSheet` | `.close-btn` × icon button | overlay headers |
| `overlayHeaderSheet` | `.overlay-header` flex bar | modal/drawer title rows |
| `overlayBodySheet` | `.overlay-body` scrollable | modal/drawer body |
| `overlayFooterSheet` | `.overlay-footer` actions bar | modal/drawer footer |
| `formFieldSheet` | `.field`, `label`, `.error` | input wrappers |
| `formControlSheet` | `input`, `select`, `textarea` base | form controls |
| `dropdownPanelSheet` | `.dropdown-panel` | menus, popover panels |
| `formToggleSheet` | checkbox/switch/radio wrapper | toggle inputs |
| `spinSheet` | `@keyframes spin` | b-button loading, b-spinner |
| `dataViewerCardSheet` | `.data-viewer-card` shell (bg-tertiary, border, radius) + `.sticky-page` modifier | b-object-tree (header on), b-json-viewer, b-xml-viewer, b-code-block |
| `dataViewerHeaderSheet` | `.data-viewer-header` compact sticky toolbar header with `.title` + `.actions` | same set as above |
| `toolbarBtnSheet` | `.toolbar-btn` small bordered header button with `.copied` state | same set as above |
| `srOnlySheet` | `.sr-only` / `.sr-only-focusable` visually-hidden helper | aria-live regions, off-screen labels |
| `slideNavSheet` | `.viewport` scroll-snap track, `.round-btn` + `.arrow.prev/.next`, `.dots` / `.dot` / `.pip` (24px target) | b-carousel, b-gallery |

```typescript
import { overlayHeaderSheet, overlayFooterSheet, closeButtonSheet } from '../shared-styles';

export class MyOverlay extends BaseComponent {
  static get sharedStyles() {
    return [overlayHeaderSheet, overlayFooterSheet, closeButtonSheet];
  }
  static get styles() {
    return `:host { display: contents; }`;  // only unique styles here
  }
}
```

### Semantic HTML (MANDATORY)
Use the right element — do not default to `<div>`:

| Element | Use when |
|---------|----------|
| `<header>` | Title row of a component or page |
| `<footer>` | Action row / bottom of a component, `slot="footer"` content |
| `<section>` | Named content region (add `aria-label`) |
| `<article>` | Self-contained item (notification, feed row, card) |
| `<p>` | Text paragraph (add `margin: 0` in CSS to reset browser default) |
| `<time datetime="iso">` | All timestamps |
| `<h2>`–`<h6>` | Headings inside components (add `margin: 0` in CSS) |
| `<dialog>` | Modal / confirm dialogs (`b-modal`, `b-confirm-dialog` already do this) |
| `<nav>` | Navigation containers (`b-sidebar` already does this) |
| `<kbd>` | Keyboard shortcuts |

When switching from `<div>` / `<span>` to `<p>`, `<h*>`, `<ul>` — always reset browser default margins in CSS.

### Spinner rule
Never write `@keyframes spin` in a component. Use `spinSheet` from `shared-styles.ts`. For loading states use `<b-spinner>`.

### Shared markup/keyboard helpers (MANDATORY — no duplication)
Do **not** re-declare per-component `_escapeHtml` / `_escapeAttr` or hand-roll the same key handling. Import from `dom-utils.ts`:
- `escapeHtml(s)` — escape `& < > "` for HTML text (and double-quoted attributes).
- `escapeAttr(s)` — alias of `escapeHtml`, used at attribute call sites for intent.
- `isActivationKey(e)` — `true` for Enter/Space; gate the keydown handler of any `role="button"` element with it.
- `rovingIndex(e, current, count)` — arrow/Home/End roving-tabindex math for radio groups / toolbars (returns the next index or `null`; calls `preventDefault()`).
- `announce(from, text, fallbackRegion)` — say a status message: `Element.ariaNotify()` where the browser has it, else the component's `role="status"` region. A hidden live region was read by Narrator as a separate line ("2 m, new line", TASK-548); `b-qty-stepper`, `b-carousel` and `b-gallery` use this. Keep rendering the fallback region.

**Open a modal `<dialog>` with `showModal(dlg)` from `modal-stack.ts`, never `dlg.showModal()`.** It keeps the order of
open modals, which the browser does not expose, and `toast` uses it to put its container inside the newest one; a
modal opened directly leaves every toast raised under it hidden and unclickable (TASK-786).

### Accessibility (ARIA / screen readers)
Components must be operable and announced correctly. The catalogue's baseline (see [ACCESSIBILITY.md](ACCESSIBILITY.md) for the full map):

- **Roles** — interactive widgets carry the right ARIA role (`dialog`, `tablist`/`tab`/`tabpanel`, `menu`/`menuitem`, `listbox`/`option`, `tree`/`treeitem`/`group`, `status`/`alert`, `progressbar`). Decorative glyphs get `aria-hidden="true"`.
- **Form-control validation (MANDATORY for inputs)** — use the shared helpers from `inputs/label-hint.ts` instead of hand-rolling:
  - `fieldAria({ uid: this.uid, error, required })` → spreads `aria-invalid` / `aria-describedby` / `aria-required` onto the control. Pass `required` **only** for non-native controls (div-based combos / tag inputs); native `<input required>` already exposes it.
  - `renderError(this.uid, error)` → renders the error as `<span role="alert" id="${uid}-error">` so screen readers announce it, linked from the control via `aria-describedby`.
  - `this.uid` (from `BaseComponent`) is a stable per-instance id prefix that survives re-renders — use it to mint element ids (`${this.uid}-error`, `${this.uid}-body`, …).
- **Expand/collapse** — toggles reflect state with `aria-expanded` (on the `treeitem` for tree patterns, on the toggle button otherwise) and `aria-controls` pointing at the collapsible region. Async expansion sets `aria-busy="true"` while loading.
- **Live regions** — transient feedback (toasts, result counts, drag-drop) goes in an `aria-live` region. Use a `.sr-only` element (`srOnlySheet`) with `role="status"`/`aria-live="polite"` (or `alert`/`assertive` for errors) for screen-reader-only announcements.
- **A component that renders `.sr-only` gives itself a containing block** (`:host { position: relative; }`, or a positioned wrapper around the text). `.sr-only` is `position: absolute`, so otherwise its containing block lies outside whatever scroll container the page puts the component in. Measured on `b-json-diff` and `b-tabs` (TASK-725): the hidden text stayed put while the page's `main` scrolled, and stretched the document into a second, window-level scrollbar. Playground `sr-only-contain-smoke` checks it by scrolling, and a component joins its list when it passes.
- **Names** — every icon-only control has an `aria-label` via `this.label(...)`. Dialogs set `aria-labelledby` (and `aria-describedby` when there's body text).
- **Shadow DOM caveat** — `aria-*` IDREF attributes (`aria-labelledby`, `aria-describedby`, `aria-controls`) only resolve **within the same shadow root**. Mint both the referenced element and the reference inside the component. Cross-boundary association (e.g. a tooltip describing slotted light-DOM content) is a known limitation — see ACCESSIBILITY.md.

### Component public API pattern
Every component exposes:
1. **Attributes** for declarative configuration (string, boolean, number)
2. **Methods** for imperative control (`open()`, `close()`, `setData()`, `setConfig()`, `load()`)
3. **Custom events** (composed + bubbles) for reactivity — use `this.emit('event-name', detail)`
4. **Slots** for content projection

Never expose internal state as properties — keep Shadow DOM encapsulation.

### Event naming
All custom events: kebab-case — `row-click`, `page-change`, `tab-change`, `item-click`

### `size` attribute convention
When a component exposes a `size` attribute, it falls into one of five distinct categories. Pick the category that matches the component's primary visual concern:

| Category | What `sm` / `md` / `lg` control | Tokens | Components |
|---|---|---|---|
| **Vertical footprint** | `min-height` of the chrome | `--b-control-min-height-sm/-md/-lg` | form inputs (via `formControlSheet` + `comboControlSheet`), `b-tag-input` |
| **Text scale** | inner `font-size` only | `--b-text-xs / -sm / -base` | `b-dropdown-menu` (sm: its items' padding too), `b-pre`, `b-code-block`, `b-object-tree`, `b-json-viewer`, `b-json-diff`, `b-xml-viewer`, `b-definition-list` |
| **Width** | `max-width` / `width` of the panel | `--b-{modal,drawer}-width-{sm,md,lg,xl,xxl}` | `b-modal`, `b-drawer` (extend to `xl`/`xxl`; `b-modal` adds `full` — viewport minus `--b-modal-full-inset` in both axes) |
| **Shape weight** | diameter / track thickness | component-specific | `b-spinner` (diameter), `b-progress` (linear: track height; circular: ring diameter) |
| **Inline chip / button** | `padding` + `font-size` | `--b-space-*` + `--b-text-*` | `b-button`, `b-badge`, `b-tag`, `b-pagination` |

A component built from sized children passes a size on rather than restyling them: b-pagination sets its page buttons'
and picker's own `size`; b-data-table's `menu-size` / `pagination-size`, b-app-shell's `menu-size` and b-ribbon's
`menu-size` (its own popups, a host CSS switch) do the same for their menus and pagination. Where passing it on would
otherwise re-render a large component (the table, the shell), its `attributeChangedCallback` sets the child directly.

**Always style via `:host([size="sm"])` / `:host([size="lg"])` selectors** — never via class interpolation (`class="${size}"`). The host-attribute pattern keeps `size` as a pure CSS switch (no `observedAttributes` entry needed, no re-render on change) and stays consistent across the library.

`b-chart` is an exception: it uses `height` (SVG pixel layout) not `size` — different concept, documented.

### Never set `font-size` on a text-entry control without the iOS floor (MANDATORY)

iOS Safari zooms the whole page when it focuses an `input` / `textarea` / `select` computing under **16px**.
`formControlSheet` already handles this — `font-size: max(16px, …)` under `@media (pointer: coarse)` — but that
rule is a **bare element selector at (0,0,1)**, and two ordinary things silently outrank it *inside the media
query too*:

- any rule naming a class or the host (`.combo-input`, `:host([size="sm"]) input`);
- **any** rule in the component's own `static get styles()`, even at equal specificity — a component's sheet is
  adopted after the shared ones, so it wins on order.

So an author opts out of the floor by writing a perfectly normal size rule. That is how it escaped **twelve**
times across nine components before anyone measured (TASK-126): the searchable combobox at 12.25px, every
`size="sm"` control at 11.38px, and `size="lg"` — the *comfortable* variant — at 14px.

**The rule:** on any element that can receive typed text, either set no `font-size` at all and let
`formControlSheet` own it (preferred — see `b-select`'s `.combo-input`), or wrap it:

```css
@media (pointer: coarse) {
  .my-field { font-size: max(16px, var(--b-text-sm, 0.8125rem)); }
}
```

Never floor it unconditionally: the rule is coarse-only, and a desktop toolbar must stay dense.

**The guard is a sweep, not review.** `Birko.Web.Playground/device-fix-check.mjs` § 7 instantiates every
text-entry-bearing component (size variants included), prints all 25 computed sizes on every run, and fails on
any under 16. A new component with a field belongs in `TEXT_ENTRY_CASES`; one deliberately excluded belongs in
the comment above it, with the reason. A case that renders no field scores `0px` and fails — "measured nothing"
must never read as "measured and fine".

### Touch sizing: repair always; floor tap targets through `--b-touch-target` (MANDATORY)

The owner's rule for the whole catalogue (TASK-139, 2026-12-03). Under `@media (pointer: coarse)` a component may do
two things, and only these:

- **Repair a platform defect, unconditionally.** The iOS 16px focus-zoom floor above, `b-date-picker` dropping the native
  field's intrinsic width. These change no design, so nothing opts out of them.
- **Floor its own tap targets, through one token.** Every such floor reads `--b-touch-target`, with today's floor as the
  fallback: `min-height: var(--b-touch-target, max(var(--b-control-min-height-lg, 2.75rem), 44px))`. Unset, nothing
  changes; an app sets it once (`:root { --b-touch-target: 48px }`), or declines it app-wide or for one component
  (`b-segmented { --b-touch-target: 0px }`; the token inherits into the shadow root). Declined must mean the component's
  **normal size**, never nothing: a fixed size takes `max(<normal size>, var(--b-touch-target, …))`, and anything else
  the floor raises (b-segmented's label) follows the same token. A floor with no way out is the defect this rule closes:
  Shell's filter chips (b-segmented) grew from 19px to 44px on an iPad and no back-office could decline it.

Today: b-segmented (size and label), b-rating's stars, b-qty-stepper's ± buttons, the shared `.round-btn` (carousel and
gallery arrows) and the time stepper's buttons. **b-button is the exception** (the owner, 2026-12-01): its height is
part of every toolbar and form the app lays out, so it carries no floor; the app sets `--b-button-padding-y` (its note
has Reps' rule). Why the rejected options were rejected: per-component tokens are more names for an app to find for
one decision; dropping the floors (b-button's way everywhere) re-opens the too-small-target defect for every consumer
that does not know to opt in, Reps included, where it was reported; flooring b-button too would reopen a decided call.
`device-fix-check` measures each floor by default and declined.

### `hint` vs `description` (form-control help text)

Two attributes, two presentations, one concept each — do not merge them or add a third:

| Attribute | Renders | Helper | For |
|---|---|---|---|
| `hint` | tooltip behind a `?` icon beside the label | `renderLabel` | terse explainer read once |
| `description` | persistent row under the control, `id="${uid}-help"` | `renderHelp` | value/constraint needed while typing |

`.field .help` uses **`--b-text-secondary`, not `--b-text-muted`** — measured across all five shipped
themes, muted gives 2.03–3.07:1 against the field background (below WCAG AA's 4.5:1 for text at
`--b-text-xs`), secondary gives 3.77–7.24:1. Text meant to be read while typing has to clear AA; reach for
muted only for genuinely decorative text.

**Muted now clears AA in light and dark, and text on a primary fill has its own token (TASK-562).** Light
`--b-text-muted` is `#64748b` (4.76 / 4.55:1 on bg / bg-secondary), dark `#8391a7` (5.59 / 4.58:1); neon, finstat and
inverse are unmeasured. **`--b-text-on-primary`** is the text colour on a `--b-color-primary` fill: `:root` sets
`var(--b-text-inverse)`, dark sets `#0f172a`, because white on dark's `#3b82f6` is 3.68:1 and primary cannot darken
(45 rules use it as a text colour). A new primary-filled control uses `var(--b-text-on-primary, var(--b-text-inverse))`,
never `--b-text-inverse` directly. `tests/Birko.DesignTokens.Tests/ContrastTests.cs` (Framework) guards both pairs.

**Text on a tint or a fill has its own token, in every theme (TASK-130, TASK-599).** A semantic colour is a fill and
an accent; as **text on its own tint** it was below AA in every theme (light warning 2.86:1, finstat 1.54:1), and white
on the success/warning/info fills was 3.19–3.68:1. So:

| Painting | Use | Never |
|---|---|---|
| text on `--b-color-<x>-light` | `var(--b-color-<x>-text, var(--b-color-<x>))` | `--b-color-<x>` |
| text on a `--b-color-<x>` fill | `var(--b-text-on-<x>, var(--b-text-inverse))` (`-on-primary` for primary) | `--b-text-inverse` |

The fallback is for consumers that fork `tokens.css` (Symbio): they keep today's colours until they add the tokens.
The values are the smallest step darker (light surfaces) or lighter (dark ones) that clears 4.5:1, so each theme keeps
its hues; on the success/warning/info fills (and every finstat fill) the text is dark, not white. `--b-text-muted` and
`--b-text-secondary` moved the same way in neon, finstat and inverse, keeping secondary above muted. `inverse` now
carries dark tints (dark.css's), because white text on the page's pastels read at 1.10:1. Gates: `ContrastTests`
(every pair, every theme, from tokens.json) and the Playground's `device-fix-check.mjs` § 3b (the rendered
components). A new component painting text on a tint or a fill uses the table above, and adds its pair to
`Contrast.Pairs` if it is a new one.

- **Both, not a mode.** A single attribute with a `tooltip|text` switch was considered and rejected: it makes
  a field unable to carry a standing constraint *and* a longer explainer at the same time, and any default
  choice is either wrong or a visible change for every consumer already passing `hint`.
- **`description` must go to `fieldAria()` as well as `renderField()`** — that is what puts `${uid}-help`
  into `aria-describedby`. Wiring the row without the ARIA is the whole bug this attribute exists to fix: a
  consumer's own sibling element cannot be referenced from inside shadow DOM, so a screen reader never
  announces it as the field's description.
- **Error and description coexist.** Both ids are described, **error first** (urgency beats reading order);
  visually the order is control → description → error. That divergence is deliberate and commented.
- **`renderHelp` escapes its input**; `renderError` does not (callers pre-escape). New helpers should follow
  `renderHelp` — escape-by-default is the choice that cannot produce an injection, and the caller-escapes
  convention is what produced three unescaped interpolations in `b-select` / `b-textarea`.
- **`bare` drops the row** and `title` carries the description — unless an error has claimed `title`, which
  wins. `title` is one string; concatenating a failure with standing help muddles the important one.
- `b-form`'s `FormField` carries `description?: string` alongside `hint?: string`, forwarded as an attribute.

### `bare` attribute convention (form controls)

A form control renders stacked chrome by default — the `.field` flex wrapper, a label row above and an
error-message row below. `bare` strips all three and emits the control alone, for inline hosts
(toolbars, table cells, editable-table cells, floating action bars) where that chrome and its flex gap
add unwanted vertical space. Pairs with `size="sm"` for dense layouts.

Supported on **all 14** controls that render the stacked chrome: `b-input`, `b-select` (both native and
searchable), `b-multi-select`, `b-textarea`, `b-tag-input`, `b-date-picker`, `b-datetime-picker`, `b-time`,
`b-date-range-picker`, `b-range`, `b-color-picker`, `b-markdown-editor`, `b-file-upload`, `b-option-group`.

`renderField` is the **only** place `.field` is constructed — `grep 'class="field"' src/inputs/*.ts` should
return `label-hint.ts` and nothing else. If it returns a component, that component is drifting.

Deliberately not supported: `b-search-input` renders no `.field` chrome at all (already bare), and the
toggles (`b-checkbox` / `b-switch` / `b-radio`) are inline label+control rather than stacked fields.

Rules when adding `bare` to a new form control:

- **Route the render through `renderField()`** (`src/inputs/label-hint.ts`) — never hand-roll the
  `bare ? … : …` branch. It owns the wrapper/label/error decision for the whole library.
- **`bare` goes in `observedAttributes`** so toggling it re-renders. Unlike `size` (a pure CSS switch)
  this one changes the markup, so it cannot be an attribute-selector-only feature.
- **Everything that is part of the *control* stays inside `control:`** — a `<datalist>`, a `.dropdown`
  / `.dp-panel` popover, a `.combo` / `.container` wrapper. Only the *chrome* is conditional. Popovers
  are resolved by selector and positioned against their trigger, so moving them out of the control
  silently breaks them in bare mode.
- **Pass `bare` (and `label`) to `fieldAria()`.** Removing the chrome removes both the `<label>` that
  named the control and the error span that `aria-describedby` pointed at, so the ARIA has to be
  rebuilt from attributes: `aria-label` from `label`, and the message as `title` instead of a dangling
  `aria-describedby`. A bare control still *announces* its error — it just has nowhere to print it.
  The `has-error` border is unaffected.

### Form-association convention (value-bearing controls)

The 17 value-bearing inputs extend **`FormControlComponent`** (from `birko-web-core`) rather than
`BaseComponent`, which makes them `ElementInternals`-based form-associated custom elements: value in
`FormData`, native constraint validation, `reportValidity()`, `form.reset()`, `<fieldset disabled>`.

**Do not move this onto `BaseComponent`.** `static formAssociated` is read per class at definition time
and `attachInternals()` is constructor-only/once, so putting it there would make every component —
`b-card`, `b-modal`, `b-table` — a submittable listed element, `:invalid`-matchable and
fieldset-disable-able. Form participation is opt-in by base class.

**An invalid control's host is focusable for the moment of validation** (TASK-466). The browser fires `invalid` on each
invalid control before it focuses the first one; `FormControlComponent` gives the host `tabindex=-1` then (unless it has
its own) and takes it off when focus leaves. Without it, Firefox could not focus the control to show its bubble even with
the inner control as `setValidity`'s anchor: it logged "The invalid form control with name='…' is not focusable" and a raw
`<form>` did nothing. `delegatesFocus` also fixed Firefox and was rejected: it sends label clicks and `host.focus()` to
the first focusable element (a stepper's minus button) and pulls focus on any click inside the control. **And
`formAnchor()` must return a focusable element**: the browser focuses it. A wrapping `div` cannot be focused, so
`b-tag-input`, `b-sortable-picker`, `b-rating` and `b-country-select` anchored on one and no engine could focus them; each
now anchors on its input (`b-country-select` on its inner control's anchor). Playground `form-validation-focus-check` pins
it per engine for ten controls: submit refused, no "not focusable" error, focus on `formAnchor()`, no tabindex left.

Converting or writing a value-bearing control:

1. **`extends FormControlComponent`**; no `formAssociated` / `attachInternals()` of your own (the base owns
   both, and a second `attachInternals()` throws). The base declares **`abstract get/set value(): string`**,
   so a control that forgets the unified `value` accessor fails to compile rather than at runtime — widen the
   setter if the control also accepts a richer type (`b-date-range-picker` takes a range object).
2. **Call `this.syncFormState()` at the end of `onUpdated()`, before any early return** — *not only* where
   you emit `change`. Imperative setters (`setSelected()`, `setTags()`, `setOptions()`), panel clicks and
   `inputValue` all mutate state and re-render **without** emitting; miss this and the control silently
   never registers a value or a validity. Also call it in the `change` path so typing updates immediately.
3. **Override `formValue()` when the submitted shape isn't "`value` as one string"**:
   - list of like values → `multiFormValue(values)` — one entry per value under `name` (the native
     `<select multiple)>` shape). `b-multi-select`, `b-tag-input`.
   - two distinct values → `suffixedFormValue([['from', a], ['to', b]])` → `name-from` / `name-to`.
     `b-range` (range mode), `b-date-range-picker` (`-start`/`-end`).
   - Return `null` for empty so nothing is submitted — native behaviour, and the difference between a
     server binding an empty list and binding `[""]`.
4. **Override `validationSource()` to `undefined` unless the inner control's `validity` is genuinely
   about the value.** Default behaviour mirrors the first inner `input`/`select`/`textarea` verbatim,
   which is what makes `type="email"`, `min`, `max`, `step` and `pattern` enforceable by the form for
   free. But it is *wrong* where the inner input holds something else: a formatted display string (the
   pickers), an option **label** (searchable `b-select`), a typing buffer (`b-tag-input`), or a control
   that is never empty and never invalid (`type="range"`, `type="color"`). Those get the base's generic
   `required`-only check instead.
5. **Override `formAnchor()`** for div-based controls so the validation bubble lands on the control
   (`.container`, `.drp-input-start`, …) rather than the host's corner.
6. **Override `captureInitialState()` / `restoreInitialState()` unless the state really is the `value`
   attribute.** The base default snapshots that attribute and restores by assigning `value` — right for
   value-backed controls, silently wrong otherwise, because `form.reset()` then feeds the wrong thing
   through a setter that means something else. A toggle resets its **checkedness** (the default would read
   `<b-checkbox value="yes" checked>`'s `"yes"` as unchecked); `b-multi-select` / `b-tag-input` snapshot
   their **list**. The baseline is taken at first sync — i.e. markup-declared state, which is what native
   does — so a control populated imperatively after mount should have `resetFormBaseline()` called once
   it is populated, or reset returns it to empty.
7. **Never write the host's own `disabled` attribute from `formDisabledCallback()`** — the base already
   handles ancestor-disabled via a separate flag folded into `boolAttr('disabled')`. Reflecting it onto
   the attribute makes the element *self*-disabled, so re-enabling the fieldset never fires the callback
   again and the control is stuck disabled permanently.

Precedence for validity is fixed and deliberate: the **`error` attribute wins** (as `customError` with
that message) over the inner control's native validity, because `error` is what `b-form` and page-level
validation set — the app's verdict must beat the browser's, and a control showing a message must not
report itself valid to the form.

**Toggle controls (`b-checkbox`, `b-switch`, `b-radio`) follow native checkbox semantics**, which are not
the same as their `.value`:

- `formValue()` returns the `value` attribute (default `on`) **only when checked**, `null` otherwise — an
  unchecked box must be **absent** from `FormData`, because that is how `bool` model binding detects false.
  Submitting `name=false` would arrive as a present, truthy string and silently mis-bind.
- `.value` / `.inputValue` still return `'true'`/`'false'` and are deliberately left alone: nothing reads
  them (`b-form._getFieldValue` and every consumer read `.checked`), so realigning them would be churn. The
  divergence between the JS surface and the submit surface is intentional — document it, don't "fix" it.
- `required` is forwarded to the inner input on checkbox/switch, so the browser's own "must be checked"
  rule applies. On **`b-radio` it is not supported**: `required` there is a property of the *group*, and
  evaluating it per element marks every unchecked member invalid (one bubble per radio for one logical
  field). `b-radio` sets `supportsRequiredValidation = false`; validate the group in the page or `b-form`.
- `b-radio` needs **no submission coordinator**: members share a `name` and only the checked one returns a
  value, so the form gets exactly one entry per group. But the existing `b-radio-change` sibling listener
  unchecks the previous member **without re-rendering it**, so that path must call `syncFormState()`
  explicitly — otherwise the group submits two entries.

### Listeners wired in `onUpdated()` go through `this.listen()` (MANDATORY)

`onUpdated()` runs after every re-render, and the morph keeps the same elements, so a raw `addEventListener` there
adds one more listener each time (a `b-chart` bar fired `point-click` once per earlier render). Every component
re-renders on a locale switch, nested ones included (TASK-790). Use `this.listen()`, which aborts the previous
render's listeners, or an `AbortController` of your own that you abort before wiring again (b-data-table's
`_tableAC`). `rerender-leak-check.mjs` in the Playground re-renders every gallery component and fails on any that
gains listeners.

### A component imports every component it renders (MANDATORY)

Each file is a public entry point (`birko-web-components/<category>/<b-name>`, TASK-564), so importing it alone must
register every `b-*` its markup or `createElement` can produce, **including children that render only on a condition**
(a `hint` tooltip, a search spinner, every `b-form` field control). Add a side-effect import
(`import '../layout/b-tooltip.js';`) beside the render, in the shared helper when the render lives in one (`label-hint.ts`
covers every labelled control). The full barrel hides a missing one; a lean consumer gets a bare, unstyled tag.
Playground `entry-points-check.mjs` fails on a gap (a static scan of each file's import closure plus a real mount of
each file alone), on a component with no `exports` entry, and on one missing from the README path table.

### `::part` is narrow, documented API (TASK-106, the user's decision 2026-12-23)

Tokens stay the default. A **part** is allowed only on an interior node a consumer has a real need to style that no
token carries: a **container** (a list, a scroll box, a body) or a **form control's native input**; never a decorative
leaf. Its name is the node's **role in kebab-case** (`body`, `control`, `items`). Every part is **listed in the
README** (§ Styling inside a component, and under the component), because renaming one breaks a consumer's stylesheet
silently at runtime. A page styles a part from its **own** styles (its shadow root): `::part` crosses one boundary, so
the document stylesheet cannot reach a component inside a page, and there is no `exportparts` forwarding. Playground
`parts-smoke` fails when a listed part disappears; add a new part there and to the README together.

The existing parts were kept as decided: `b-sortable-list` (`scroll`, `items`, `empty`, `row`, `handle`, `remove`),
`b-carousel` (`arrow` + `prev` / `next` on each arrow: two role names on one node, which is fine), `b-level-meter`
(`meter`), `b-sidebar` (`brand`). **Recorded, not renamed:** `handle`, `remove` and the carousel arrows are buttons,
outside the eligible kinds above; they stay, and a new part on an interactive control needs the same case made for it.

### New component checklist
1. File: `src/{category}/b-{name}.ts`
2. Class: `B{Name} extends BaseComponent`
3. Register: `define('b-{name}', B{Name})`
4. Export from `src/{category}/index.ts` and `src/index.ts`
5. Check shared sheets before writing CSS
6. Use `--b-*` tokens exclusively
7. Use semantic HTML
8. Emit typed `CustomEvent` for state changes
9. Accessibility — follow the [Accessibility (ARIA / screen readers)](#accessibility-aria--screen-readers) rules: semantic role, `aria-hidden="true"` on decorative elements, validation ARIA via `fieldAria()`/`renderError()` for form controls, `aria-expanded` on expand/collapse toggles
10. Add to `CLAUDE.md` component table in this file
11. Import every `b-*` it renders (see above), and add its path to README § Import only what you use
12. A touch-size rule only as [Touch sizing](#touch-sizing-repair-always-floor-tap-targets-through---b-touch-target-mandatory) allows: platform repairs, and tap-target floors through `--b-touch-target`

## Component inventory

### Inputs (26)
| Tag | Class | Key methods | Key attributes |
|-----|-------|-------------|----------------|
| `<b-input>` | BInput | — | `label`, `type`, `value`, `name`, `error`, `disabled`, `clearable`; slots `prefix` / `suffix` |
| `<b-select>` | BSelect | `setOptions([{value,label}])` | `label`, `name`, `value`, `error`, `disabled`, `no-clear`, `clearable` |
| `<b-button>` | BButton | — | `variant`, `size`, `type`, `disabled`, `loading`, `disabled-reason` (a tap on the disabled button shows it in a bubble at the button, and it is the button's accessible description); event `disabled-press` `{reason}` (cancelable: show it yourself). A disabled or loading button absorbs the tap: no click listener on it or behind it runs (TASK-1099) |
| `<b-checkbox>` | BCheckbox | — | `checked`, `indeterminate`, `disabled`, `name`, `label` |
| `<b-switch>` | BSwitch | — | `checked`, `disabled`, `name`, `label` |
| `<b-radio>` | BRadio | — | `checked`, `disabled`, `name`, `value`, `label` |
| `<b-textarea>` | BTextarea | — | `label`, `name`, `value`, `rows`, `error`, `disabled` |
| `<b-multi-select>` | BMultiSelect | `setOptions([])`, `setQuickPicks([{id,label,values}])` | `label`, `name`, `placeholder`, `error`, `disabled` |
| `<b-country-select>` | BCountrySelect | `getSelected()`, `setSelected([])`; helpers `countryName`, `countryLabel`, `countryFlag`, `registerCountryGroup` | `label`, `name`, `value` (ISO alpha-2, comma list with `multiple`), `multiple`, `countries`, `preferred`, `groups` (default `eu`), `no-flags`; event `change` `{name,value,values}`; b-form `type: 'country'` (TASK-817) |
| `<b-tag-input>` | BTagInput | `setTags([])`, `getTags()`, `clear()` | `label`, `name`, `value`, `placeholder`, `separators`, `max-count`, `allow-duplicates`, `error`, `disabled` |
| `<b-sortable-picker>` | BSortablePicker | `setSearch(fn)`, `setItems([{id,label,meta?,image?}])`, `getItems()` | `label`, `name`, `max` (hard: a pick past it is refused), `layout`, `size`, `max-height` (default 20rem), `placeholder`, `notify` (inline\|toast), `error`, `required`, `disabled`; events `change` `{name,value,items}`, `reject` `{item,reason}`, `notice` `{kind,text,item?}` (cancelable: show it yourself) (TASK-787) |
| `<b-search-input>` | BSearchInput | — | `placeholder`, `value`, `debounce` |
| `<b-file-upload>` | BFileUpload | — | `accept`, `multiple`, `max-size`, `endpoint`, `disabled` |
| `<b-inline-edit>` | BInlineEdit | — | `value`, `placeholder`, `type` |
| `<b-range>` | BRange | — | `mode` (single\|range), `display` (both\|slider\|input), `value-type` (number\|int\|percent), `min`, `max`, `step` |
| `<b-qty-stepper>` | BQtyStepper | `stepBy(n)` | `label`, `name`, `value`, `min` (grid anchor, default 0), `max`, `step` (decimal ok), `unit`, `size`, `bare`, `error`, `required`, `disabled`, `label-decrement` / `label-increment` |
| `<b-rating>` | BRating | `value` (get/set) | `name`, `value` (`1`…`max`, empty = unrated), `max` (1–10, default 5), `required`, `disabled`, `readonly` (an image, no tab stop), `label`, `hint`, `description`, `error`, `size`, `bare`, `label-star` / `label-readonly` / `label-none`; `--b-rating-color`; slot `icon` (an SVG cloned into each star and painted by the component) |
| `<b-segmented>` | BSegmented | `setOptions([{value,label}])` | `label`, `name`, `value`, `disabled` |
| `<b-color-picker>` | BColorPicker | — | `label`, `name`, `value` (`#rrggbb`, or `#rrggbbaa` with `alpha`), `placeholder`, `alpha` (opacity slider), `swatch-only` (hide hex field, swatch only), `size`, `error`, `hint`, `required`, `disabled` |
| `<b-date-picker>` | BDatePicker | `setLocale()` (static) | `label`, `name`, `value`, `min`, `max`, `native`, `error`, `disabled` |
| `<b-datetime-picker>` | BDatetimePicker | `setLocale()` (static) | `label`, `name`, `value`, `min`, `max`, `error`, `disabled` |
| `<b-date-range-picker>` | BDateRangePicker | `getRange()`, `setRange({start,end})`, `setPresets([])`, `clear()`, `setLocale()` (static) | `label`, `name`, `value` (ISO interval `start/end`), `min`, `max`, `min-days`, `max-days`, `months-visible` (1\|2), `confirm`, `presets` (JSON), `separator`, `native`, `error`, `disabled` |
| `<b-time>` | BTime | `setLocale()` (static) | `label`, `name`, `value`, `step`, `error`, `disabled` |
| `<b-markdown-editor>` | BMarkdownEditor | `setValue()`, `getValue()`, `setRenderer()` | `value`, `mode` (split\|source\|preview); toolbar: H1–H6, bold/italic/strike/highlight/sup/sub, blockquote, code, bullet/numbered/task lists, link, image, table, hr |
| `<b-option-group>` | BOptionGroup | `setOptions([{value,label,icon?}])` | `label`, `name`, `value`, `disabled` |
| `<b-form>` | BForm | `setSchema()`, `setValues()`, `validate()`, `setFieldError()`, `setFieldOptions()`, `setFieldDisabled()`, `onFieldChange()`, `focusField()`, `reset()` | `validate-on` |

### Layout (15)
| Tag | Class | Key methods | Key attributes |
|-----|-------|-------------|----------------|
| `<b-carousel>` | BCarousel | `next()`, `prev()`, `goTo(i)`, `index` | `label`, `per-view` (1–6; or `--b-carousel-per-view` in CSS — consumer CSS wins, so breakpoints are plain media queries), `loop`, `autoplay` (ms, default 5000), `no-dots` (no dot row), `no-arrows` (no arrows; with `no-dots` too the dots stay, so a keyboard can always move it), `step="page"` (arrows and autoplay move by the slides in view, a dot per page, ending on the last full view; `step="1"` is the default), `arrows="beside"` (arrows at the two ends, none over a slide); arrows are parts `arrow` + `prev` / `next`; slides = light-DOM children; `--b-carousel-gap`; event `slide-change` `{index}` |
| `<b-gallery>` | BGallery | `show(i)`, `index`, `openZoom()`, `closeZoom()` | `label`, `index` (start image; later changes navigate), `zoom-close-outside` (opt-in: click beside the zoomed image closes); the thumbnail strip scrolls between ‹ › buttons (hidden when every thumbnail fits; `label-previous-photos` / `label-next-photos`), and a magnified zoom pans by mouse drag, touch or the arrow keys (Enter / Space magnify), with no scrollbars (`label-zoom-pane`); slides = light-DOM `<img>` with `alt`, optional `data-thumb` / `data-full`; `--b-gallery-aspect-ratio`, `--b-gallery-thumb-size`; events `image-change` `{index}`, `zoom-open`, `zoom-close` |
| `<b-card>` | BCard | — | `header`, `padding` (none\|sm\|md\|lg\|xl) |
| `<b-accordion>` | BAccordion | `setItems([{id,header,open?,disabled?}])`, `open(id)`, `close(id)`, `toggle(id)`, `openAll()`, `closeAll()`, `getOpen()` | `multiple` (allow several open), `size` (sm\|md\|lg — header footprint); body via `slot="{id}"`; event `toggle` `{id,open}` |
| `<b-button-group>` | BButtonGroup | — | `label` (aria-label); default slot of b-buttons rendered as one bordered cluster |
| `<b-toolbar>` | BToolbar | — | `label` (aria-label); default slot (clusters, gap + wrap) + `end` slot (pushed to far edge) |
| `<b-modal>` | BModal | `open()`, `close()` | `heading` (`title` deprecated: also a tooltip), `size` (sm\|md\|lg\|xl\|xxl = `max-width`; `full` = viewport minus `--b-modal-full-inset`, both axes — editor surfaces) |
| `<b-drawer>` | BDrawer | `open()`, `close()` | `heading` (`title` deprecated), `size` (sm\|md\|lg\|xl\|xxl — no `full`), `modal` |
| `<b-tabs>` | BTabs | `setTabs([{id,label}])`, `order` (get/set) | `active`, `reorderable` (drag + Ctrl+Shift+Arrow, emits `tab-reorder`) |
| `<b-confirm-dialog>` | BConfirmDialog | `show(): Promise<boolean>` | `heading` (`title` deprecated), `message`, `variant` |
| `<b-dropdown-menu>` | BDropdownMenu | `setItems([{id,label,icon?,variant?,divider?}])` | `align`, `size` (sm) |
| `<b-tooltip>` | BTooltip | `showFor(anchor, {heading,text,shortcut})`, `hide()` (anchored, top-layer popover) | `text`, `heading`, `shortcut`, `theme` (light), `position` (top\|bottom\|left\|right) |
| `<b-split-panel>` | BSplitPanel | `sizes` (get/set, CSS lengths only) | `master-width`, `detail-width`, `collapse-at`, `gap`, `static-detail` (opt out of the sticky detail column), `resizable` (separator, pointer + keyboard, emits `split-resize`), `persist-key` |
| `<b-chat>` | BChat | `setMessages([])`, `addMessage()`, `setConfig()`, `setBusy()` | `placeholder`, `disabled`, `busy` |
| `<b-tour>` | BTour / `tour` singleton | `tour.start(steps, {id})`, `tour.reset(id)`, `tour.seen(id)` | guided onboarding: spotlight + anchored popover, Esc/←/→ keys, once-per-user via localStorage |

### Data (18)
| Tag | Class | Key methods | Key attributes |
|-----|-------|-------------|----------------|
| `<b-table>` | BTable | `setColumns()`, `setData()`, `setIdField()` | `loading`, `striped`, `hoverable`, `label-no-data` |
| `<b-editable-table>` | BEditableTable | `setConfig()`, `setData()`, `getData()`, `validate()` | — |
| `<b-data-table>` | BDataTable | `setConfig(DataTableConfig)`, `load()`, `reload()`, `getSelected()`, `clearSelection()`, `isAllMatching()` | bulk bar floats above the footer (TASK-788): `bulkActions` with `variant` primary\|danger, fit-or-More, `b-confirm-dialog` confirms, `selectAllMatching`; events `bulk-action` (`BulkActionDetail`), `selection-change`; `menu-size` / `pagination-size` pass a `size` to its menus / pagination |
| `<b-pagination>` | BPagination | — | `page`, `total-pages`, `total-count`, `size` (sm\|lg) |
| `<b-badge>` | BBadge | — | `variant` (success\|warning\|danger\|info\|secondary) |
| `<b-stat>` | BStat | — | `label`, `value`, `delta`, `trend` (up\|down\|flat), `sentiment` (auto\|positive\|negative\|neutral), `size` |
| `<b-tag>` | BTag | — | `color`, `removable`, `size` |
| `<b-chart>` | BChart | `setData(ChartData)`, `setOptions(ChartOptions)` | `type`, `height`, `legend`, `animate` |
| `<b-kanban>` | BKanban | `setConfig()`, `setColumns()`, `setCards()`, `addSubCard(parentId,card)`, `getChildren(id)`, `removeCard()`, `toggleCard()`, `expandAll()`, `collapseAll()` | recursive nesting via `KanbanCard.children`/`parentId`/`collapsed`; 3-zone DnD (before/inside/after); `maxNestingDepth`; depth-aware `renderCard(card, depth)` |
| `<b-sortable-list>` | BSortableList | `setItems([{id,label,meta?,image?}])`, `getOrder()`, `highlight(id)` | rows = light-DOM children with `data-id` (`data-label` names them); `layout` (list|grid|inline), `removable`, `numbered`, `handle-only`, `limit`, `max-height`, `item-min-width`, `size`; drag (touch: hold), keyboard pick up / move / drop; events `change` `{order,id,from,to,removed?}`, `remove` (cancelable); slot `empty` (TASK-787) |
| `<b-sortable-item>` | BSortableItem | — | `label`, `meta`, `image`; `layout` is set by the list |
| `<b-pre>` | BPre | — | `wrap`, `max-height`, `size` |
| `<b-code-block>` | BCodeBlock | `setCode(code, language?)` | `language`, `code`, `wrap`, `show-line-numbers`, `no-copy`, `max-height`, `size`, `sticky-header` (page) |
| `<b-definition-list>` | BDefinitionList | `setItems([{term,description}])`, `getItems()` | `layout` (stacked\|inline\|horizontal\|grid), `size`, `align` |
| `<b-object-tree>` | BObjectTree | `setData(obj)`, `getData()`, `expandAll()`, `collapseAll()` | `expanded-depth`, `max-depth`, `size`, `show-types`, `show-header`, `header-title`, `no-copy`, `no-expand-actions`, `max-height`, `sticky-header` (page) |
| `<b-json-viewer>` | BJsonViewer | `setData(obj\|string)`, `getData()` | `src`, `expanded-depth`, `max-depth`, `size`, `show-types`, `no-copy`, `max-height`, `sticky-header` (page) |
| `<b-json-diff>` | BJsonDiff | `setData(a, b)`, `setOptions(JsonDiffViewOptions)`, `getResult()`, `expandAll()`, `collapseAll()` | `label-a`, `label-b`, `view` (tree\|split), `only-changes`, `format` (json\|xml — XML split view shows the original XML), `size`, `max-height`; emits `diff-computed`, `view-change`, `only-changes-change`, `toggle` |
| `<b-xml-viewer>` | BXmlViewer | `setSource(xml)`, `setDocument(doc)`, `getSource()`, `expandAll()`, `collapseAll()` | `src`, `expanded-depth`, `max-depth`, `size`, `no-copy`, `max-height`, `sticky-header` (page) |

### Feedback (7)
| Tag / Export | Key API |
|---|---|
| `toast` (manager) | `toast.success(msg)`, `toast.error(msg)`, `toast.warning(msg)`, `toast.info(msg)`, `toast.show(msg, variant?, durationMs?, { action })`, `toast.notify(msg, opts)` — `show`/`notify` return the `<b-toast-item>`; an `action` (`{ label?, onClick }`, label default `bwc.common.undo`) renders a button that dismisses then runs the callback. Dismissal pauses while a toast is hovered or holds focus (TASK-545). `message` and `icon` are text, escaped at render (TASK-597) |
| `<b-spinner>` | `size` attribute (sm\|md\|lg) |
| `<b-level-meter>` | `setLevel(level, peak?)`, `setZones(zones \| null)`; attributes `level`, `peak` (0–1, clamped), `segments`, `orientation` (vertical\|horizontal), `zones` (`start:colour, …`; default green / yellow / red from the tokens), `label`; `role="meter"` 0–100 (TASK-1114) |
| `<b-progress>` | `setValue(value, max?)`; attributes `type` (linear\|circular), `value`, `max`, `indeterminate`, `label`, `show-value`, `value-format` (percent\|fraction\|value), `size` (sm\|md\|lg\|xl), `variant` (primary\|success\|warning\|danger\|info\|secondary), `striped`, `animated` (linear only), `thickness` (circular stroke width); events `change`, `complete` |
| `<b-empty>` | `icon`, `message` attributes |
| `<b-skeleton>` | `type` (text\|circle\|table\|form), `rows`, `columns` attributes |
| `<b-stale-banner>` | `show(cachedAt)` method, `message` attribute — stale/cached data warning |

### Dialogs (imperative helpers — `birko-web-components/dialogs`)
Functions, not components — call them instead of hand-rendering a `<b-confirm-dialog>`/`<b-modal>` + `await el.show()`. Imported from a **lean subpath** so only the few components used are bundled (importing the `layout`/`inputs` barrels ~doubles the bundle). `promptForm` code-splits `b-form` via dynamic import.
| Export | Signature | Notes |
|---|---|---|
| `confirm` | `(message, opts?) => Promise<boolean>` | over `b-confirm-dialog`; Escape → false |
| `confirmDelete` | `(message, opts?) => Promise<boolean>` | danger variant, Delete/Cancel defaults |
| `confirmDiscard` | `(message?, opts?) => Promise<boolean>` | danger variant, "Discard changes?" with Discard / Keep editing (`bwc.dialog.discard*`, `keepEditing`); the leave guard's dialog (TASK-602) |
| `alert` | `(message, opts?) => Promise<void>` | modal acknowledgement (blocking OK) — distinct from the transient `notify` toast |
| `prompt` | `(message, opts?) => Promise<string \| null>` | over `b-modal` + `b-input`; `required` blocks empty; Enter submits |
| `choose<T>` | `(message, ChooseOption<T>[], opts?) => Promise<T \| null>` | pick one of N (the "which format?" pattern) |
| `promptForm` | `(FormField[], opts?) => Promise<Record<string,unknown> \| null>` | multi-field over `b-form` (validates); dynamic-imports `b-form` |
| `busy<T>` | `(work: Promise<T> \| () => Promise<T>, opts?) => Promise<T>` | non-dismissable spinner overlay (top-layer `<dialog>`) while work runs |
| `notify` | `(message, variant?) => void` | transient toast (wraps the `toast` manager) |

All render in the browser **top layer** (`<dialog>.showModal()`), so z-index never applies. i18n keys `bwc.dialog.*`.

### Navigation (4)
| Tag | Class | Key methods |
|-----|-------|-------------|
| `<b-sidebar>` | BSidebar | `setItems(SidebarItem[])` |
| `<b-breadcrumb>` | BBreadcrumb | `setItems([{label, href?}])` (no `size` until a consumer needs one, TASK-003) |
| `<b-ribbon>` | BRibbon | `setTabs(RibbonTab[])`, `setContextActions([])`, `pin()`, `unpin()`; `RibbonItem.menu` (+ `split`) for menu and split buttons, choices emit `item-click` with `parentId`; `RibbonItem.description` / `shortcut` and `tooltip-theme` for the shared b-tooltip; `RibbonItem.toggle` / `toggleGroup` / `pressed` with `setPressed()` / `isPressed()` for toggles and one-of sets; `toggleRibbon()` (double-click a tab, app-wide `collapse-shortcut`, default Ctrl+F1); `setQuickAccess()` / `getQuickAccess()` with `qat-key` / `qat-position` for the Quick Access Toolbar; key tips on `keytip-shortcut` (default Alt+Meta / Ctrl+Alt) with `keytip` overrides; `RibbonGroup.launcher` / `launcherLabel` emit `group-launcher`; `setContextualSets()` / `showContextual()` / `hideContextual()` with `RibbonTab.contextualSet` and `contextual-style` (band\|pill\|edge); `RibbonItem.gallery` with `setGallerySelection()` and `gallery-style` (framed\|open\|dropdown); `RibbonItem.field` with `setFieldValue()`, `item-change` and `field-caption` (none\|beside\|above); `hover` attribute (space-separated `preview` / `expand`; absent = both, `none` = click only) says what entering a tab does; `menu-size="sm"` its menus at b-dropdown-menu's sm scale; `tabs-only` attribute forces pure tab-strip mode (no panel, no expand/pin). Per-tab: `RibbonTab.noPanel` — explicit, or auto when a tab's groups hold exactly one plain nav link (its panel would only duplicate the tab click); when every tab is panelless the whole ribbon renders tabs-only |
| `<b-tree-menu>` | BTreeMenu | `setItems(TreeMenuItem[])`, `expandAll()`, `collapseAll()`, `reveal(id)` |

### Command (1)
| Tag | Class | Key methods |
|-----|-------|-------------|
| `<b-command-palette>` | BCommandPalette | `openCommandPalette()`, `closeCommandPalette()`, `toggleCommandPalette()` (module exports) |

Supports pluggable `CommandProvider` via `registerProvider()`. Built-in `createRecentProvider()` for recent items.

## Modern HTML & JavaScript

### Semantic HTML (full reference)

| Element | Use for |
|---------|---------|
| `<header>` | Title row of a component or page section |
| `<footer>` | Action row / bottom bar, `slot="footer"` content |
| `<section>` | Named content region — add `aria-label` |
| `<article>` | Self-contained item (notification, feed row, card) |
| `<nav>` | Navigation container (`b-sidebar` already uses this) |
| `<aside>` | Secondary/supplemental content panels |
| `<dialog>` | Modals and confirmations (`b-modal`, `b-confirm-dialog` already use this) |
| `<p>` | Text paragraphs (reset `margin: 0` in CSS) |
| `<h2>`–`<h6>` | Headings inside components (reset `margin: 0` in CSS) |
| `<time datetime="ISO">` | All timestamps — `datetime` attribute must be ISO 8601 |
| `<output>` | Live metric values, counts, calculation results |
| `<kbd>` | Keyboard shortcuts |
| `<picture>` | Responsive images |
| `<figure>` + `<figcaption>` | Charts, diagrams, screenshots |
| `<details>` + `<summary>` | Expand/collapse — replaces custom accordion divs |
| `<mark>` | Highlighted/matched text |
| `<meter>` | Scalar gauge (battery, fill level) |
| `<progress>` | Task progress |

**CSS margin reset rule:** when replacing `<div>` / `<span>` with `<p>`, `<h*>`, or `<ul>`, add `margin: 0` (or precise override) in the component CSS — browser defaults break existing layout.

**Decorative elements:** `aria-hidden="true"` on icons, dots, decorative images.

### Modern JavaScript

| Use | Instead of |
|-----|-----------|
| `obj?.prop` | `obj && obj.prop` |
| `value ?? 'default'` | `value != null ? value : 'default'` |
| `x ??= y` | `if (x == null) x = y` |
| `structuredClone(obj)` | `JSON.parse(JSON.stringify(obj))` |
| `crypto.randomUUID()` | Custom uuid function |
| `items.at(-1)` | `items[items.length - 1]` |
| `items.findLast(fn)` | Manual reverse-find loop |
| `AbortController` + `signal` | Ignored stale responses |
| `queueMicrotask(fn)` | `setTimeout(fn, 0)` |
| `for...of` | `for...in` on arrays |
| Arrow functions | `function` inside methods |
| `const` / `let` | `var` |
| Async / await | `.then()` chains |
| Rest params `...args` | `arguments` |
| Template literals | String concatenation |

**Patterns specific to Web Components:**
- Use `IntersectionObserver` for lazy rendering / infinite scroll (already used in notification-drawer)
- Use `ResizeObserver` for components that must react to size changes
- Use `MutationObserver` for slot content changes (if component behavior depends on slotted children)
- Use `requestAnimationFrame()` for DOM reads after render (not `setTimeout`)
- Use `CustomEvent` with `bubbles: true, composed: true` so events cross Shadow DOM boundaries
- Prefer attribute-based API (`el.setAttribute('disabled', '')`) over property-based for declarative HTML usage

## i18n / user-facing text

Every user-visible string in a component goes through `this.label(attrName, i18nKey, fallback, params?)` — inherited from `BaseComponent`. Do **not** call `this.attr('label-X', 'English')` — the label pattern adds the i18n layer while keeping per-instance attribute overrides working.

```typescript
// In render():
<button aria-label="${this.label('label-close', 'bwc.common.close', 'Close')}">&times;</button>
```

Priority: explicit `label-close` attribute > global i18n lookup (`bwc.common.close`) > English fallback.

**Key namespace — the rule, and where the split falls:**

| What | Namespace | Looked up by |
|---|---|---|
| Component **labels** and chrome text (`Close`, `Next page`, `No results found`) | `bwc.*` (`bwc.common.*`, `bwc.palette.*`, …) | `this.label(attrName, key, fallback, params?)` |
| **Validation messages** — anything shown to a user as "this field is wrong" | **unprefixed `common.*`** | `b-form`'s `fmt()`, or `this.label()` from a control |

`bwc.*` exists so app bundles can't collide with component chrome. Validation messages are the deliberate
exception: they are the one class of string where the app and the library **write into the same form**, and a
consumer who has already translated `common.required` must not have to learn a second namespace to translate
the message that renders one line below it. So a control-side message reuses `b-form`'s key wherever it means
the same thing — `FormControlComponent.requiredMessage()` resolves `common.required`, the *same* key as
`b-form`'s `required` rule, so one registration translates both layers and they cannot disagree.
**New validation messages go in `common.*`; everything else goes in `bwc.*`.**

The canonical English key set is `locales/en.json`; `sk.json` and `cs.json` ship beside it (TASK-782).
A key goes in en.json at exactly the path `src/` reads it: the playground's `locale-keys-check.mjs` fails on a key
`src/` reads that en.json lacks, and on an en.json key nothing reads (TASK-765: b-json-diff's block sat inside
`bwc.daterange`'s braces, so it never translated and nothing said so).
**A new en.json key is translated in the same change, in every bundle beside it:** the same check fails on a key a
translation lacks, a key only a translation has, a `{placeholder}` that differs, and plural forms without `other`.
Slovak and Czech wording: an announcement that agrees with `{label}` names the noun first ("Položka {label}
zdvihnutá…"), because `{label}` is the user's own text and its gender is unknown (the user's decision, 2026-11-29).

**Control-side validation messages are i18n'd, not just overridable.** `b-input`'s decimal-mode messages
(`common.badDecimal` / `.rangeUnderflow` / `.rangeOverflow` / `.stepMismatch`) and
`FormControlComponent.requiredMessage()` (`common.required` / `common.requiredNoLabel`, in **Birko.Web.Core**)
became user-visible when `b-form.validate()` started consulting the control's verdict. They resolve through
the standard priority — per-instance `label-*` attribute > global i18n > English fallback — because the
`protected`-method override is not a real escape hatch: the reference consumers define no `b-*` subclass at
all, so "override to localise" reads as "not localisable". The methods stay `protected` and an override still
wins; i18n is an added layer. Guarded by `i18n-message-smoke.ts` in the playground, which asserts both halves
— the English path byte-identical, and a registered translation actually winning.

> The two layers' English fallbacks differ by a trailing period (`{label} is required.` from the control,
> `{label} is required` from `b-form`). Left alone deliberately: the fallbacks are the observable behaviour
> for a consumer with no i18n configured and are asserted downstream. Because both resolve `common.required`,
> registering anything under that key makes them identical — which is the actual fix.

**BForm validation messages** use the same `common.*` keys (`common.required`, `common.minLength`, etc.) and
fall back to English via `globalT()`. `BForm.setTranslate(fn)` is kept as a deprecated backward-compat shim —
new code should populate messages via the global singleton instead.

**Date/time locale labels** (months, weekday headers) come from `Intl.DateTimeFormat` in `getI18n().locale`, through `inputs/calendar-names.ts` (TASK-1026): capitalized, two-letter day headers Monday first, Intl's short forms in the month grid (Czech June / July are "Čvn" / "Čvc"; the first three letters of the long names are both "Čer"). English is exactly the old arrays whatever the browser's ICU says. A picker reads them at every render, so a locale switch re-renders them. `BDatePicker.setLocale({months, days, today, clear})` / `BDatetimePicker.setLocale(...)` / `BDateRangePicker.setLocale(...)` / `BTime.setLocale(...)` and `label-months` / `label-days` still win; names supplied that way keep the grid's three-letter cut. Guarded by Playground `date-picker-locale-check.mjs` (Chrome and Firefox).

## What NOT to do
- Do not hardcode colors, spacing, or sizes — always `var(--b-*)`
- Do not copy `@keyframes spin` — import `spinSheet`
- Do not copy `.backdrop`, `.overlay-header`, etc. — import the shared sheet
- Do not use `document.querySelector` — use `this.$()` inside Shadow DOM
- Do not add non-`--b-*` CSS variables — extend `tokens.css` if a new token is needed
- Do not write `<button>` in component templates — use `<b-button>` (unless you are implementing `<b-button>` itself)
- Do not interpolate caller/user-supplied strings straight into a template's `innerHTML` — escape with `escapeHtml`/`escapeAttr` from `dom-utils.ts`, or set them via `textContent`. Raw interpolation is a stored/reflected-XSS sink (see the b-confirm-dialog fix below).

## Recent Updates

### b-chat: a busy mode whose button offers Stop (2026-12-06, TASK-1071)

For DraCode's TASK-250 (a Stop button for a running agent reply). The one button only sent, and only with text, and it
lives in the shadow root. `busy` / `setBusy(busy)`: with the input empty the button reads Stop (`stopLabel`, else
`bwc.chat.stop`) and emits `stop`; typing turns it back to Send, which sends as before (queued messages still work);
Enter never stops; `disabled` wins. Both labels share one grid cell, so the width does not jump. Playground
`chat-busy-check` (in CI). The README's b-chat example was wrong (`send` carries `{ text }`, not `{ value }`; `addMessage`, not `appendMessage`; no `showAvatar`); fixed.

### b-modal, b-drawer, b-confirm-dialog: `heading`; `title` deprecated (2026-12-05, TASK-1069)

For FlowerFurStudio's sign-in window (its TASK-026). The heading came from the host's `title`, which is also the
browser's tooltip, and everything inside the dialog inherits it: hovering any field, button or link showed the heading
("Přihlášení" over the form). The three components now read `heading`; `title` still sets the heading when `heading` is
absent, documented as deprecated. Birko.Web's own callers moved to `heading`: the Shell CRUD, list, split and form-modal
pages, the `dialogs` helpers (confirm, alert, prompt, choose, form) and `b-data-table`'s bulk confirm, so Symbio's Shell
modals lose the tooltip with no change of its own. A consumer setting `title` itself switches to `heading`.

### b-carousel: no-dots, no-arrows, step="page", arrows="beside" (2026-12-03, TASK-1057)

For FlowerFurStudio's home bands (its FEATURE-004 D27, TASK-264); every default unchanged. `no-dots` drops the dot row
(arrows, swipe and the live status stay); `no-arrows` drops the arrows, and with both the dots stay (off-screen slides
are inert, so without them a keyboard could not move it; the owner's call). `step="page"` moves the arrows and autoplay by the slides in view; the last
step lands on the last full view, a dot is a page ("Page n", `bwc.carousel.goToPage`), the status says the range
("Slides 4 to 6 of 10", `bwc.carousel.statusPage`), and between page starts (after a swipe) the page it falls in is
current. `arrows="beside"` puts the arrows at the two ends, in reading order around the viewport, like b-gallery's strip
(the owner chose both this and a style hook): the arrows are parts `arrow` + `prev` / `next`. Playground
`carousel-smoke` 61 → 79.

### One knob for every touch floor: `--b-touch-target` (2026-12-03, TASK-139)

The owner's rule, now in § Critical rules (Touch sizing). b-segmented, b-rating, b-qty-stepper, the shared round
buttons and the time stepper floored their tap targets at 44px under a coarse pointer with no way out (Shell's filter
chips went 19 → 44px on an iPad). Each floor now reads `--b-touch-target`: unset, nothing changes; `48px` raises it;
`0px`, app-wide or on one component, gives back the desktop size (b-segmented's label included). b-button stays the
app's call; its note now cites the rule and has Reps' measured padding rule instead of an example that missed 44px.
`device-fix-check` § 6b measures every floor by default, at 48px, and declined both ways (25 checks).

### b-gallery: strip arrows, and a zoom moved by dragging (2026-12-03, TASK-1055)

For FlowerFurStudio's product page (its FEATURE-004 D27). The thumbnail strip's scrollbar is gone; it scrolls between `‹ ›`
buttons (`.round-btn` from `slideNavSheet`) beside it, so no thumbnail is covered (owner's choice). A click scrolls about
the strip's width, smooth unless reduced motion; each is unavailable at its end (`aria-disabled`, never `disabled`: a disabled button loses focus, TASK-1115; the same for the main arrows and b-carousel's), and both are hidden when everything fits.
The zoom pane hides its scrollbars too: a mouse drags a magnified photo (a click without movement still toggles), touch
pans natively, and the focused pane moves with the arrow keys; Enter / Space magnify, so a keyboard can zoom at all. Keys
`bwc.gallery.previousPhotos`, `nextPhotos`, `zoomPane` (en, sk, cs). Playground: `gallery-smoke`, `device-fix-check` (real mouse).

### Key tips stay over the menu they label (2026-11-04, TASK-813)

The top layer stacks in show order, and the key tip layer was shown once, when the mode began; a menu, flyout or
gallery grid a key tip opened came later and covered its own badges (Symbio, a module's ▾). `_showKeytips` re-shows the
layer for every level. keyboard-check measures what is painted at each badge.

### b-ribbon remembers the normal tab an app set (2026-11-03, TASK-804)

`hideContextual()` goes back to the last normal tab. That was written only on a click (`_selectTab`), so after an app
set `active` (as `b-app-shell` does on every navigation) it went back to the first tab. `attributeChangedCallback` now
records a non-contextual `active` too. v0.4.3.

### No tooltip over an open ribbon menu (2026-11-03, TASK-806)

`_showTip` refuses while a menu, flyout or gallery grid is open, unless the command is inside it. Hiding the tip
when a menu opens was not enough: hovering another command, or a re-render under a still pointer, re-showed it.

### An active split button is tinted whole (2026-11-03, TASK-808)

`.ribbon-split` carries `active` with its item, and both parts take the active tint, also under the pointer (the
split's hover rule outranked `.ribbon-item.active`). Stacked at large size, only the icon was lit. v0.4.2.

### b-ribbon menu choices and split main parts can be links (2026-11-02, TASK-803)

For the Shell's category ribbon (Symbio TASK-1027): `RibbonMenuItem.href` renders a choice as `<a role="menuitem">`
(panel menu and phone list); `_menuKey` gives a link choice Space, which a link does not take natively. A split item's
main part is an `<a>` when it has `href` and no `action`. The choice still emits `item-click` and its default is not
prevented, so the browser navigates. Proof: Playground `category-ribbon-smoke` and `category-ribbon-check.mjs` (real
mouse, keyboard, middle-click), each assertion mutation-proven.

### b-tree-menu reorders by drag and keyboard; one shared pointer drag (2026-10-30, TASK-789)

Asked for by Symbio (TASK-1012). `pointer-drag.ts` (`PointerDrag`) holds what b-sortable-list's pointer code did:
arming on a row or its handle, the 350 ms touch hold, the 4 px start and 8 px swipe cancel, pointer capture, the follow
transform, edge auto-scroll, Escape, the swallowed click. b-sortable-list and b-tree-menu supply `move` (where it
lands) and `end`. b-tree-menu's HTML5 `draggable` is gone; `sortable` now shows a grip per node, keyboard pick-up
with → / ← reparenting, `handleOnly`, and the old ▲ / number / ▼ only with `sortControls` (deprecated `sort` /
`sort-order`). A move reorders the tree's own copies (`_copyTree`, consumer objects kept in `_originals` for event
details), never the consumer's arrays. Proof: Playground `tree-sort-smoke` and `tree-drag-check.mjs`, each key
assertion mutation-proven; b-sortable-list's suites unchanged.

### b-form relabels on a locale switch: schema factory or i18n keys (2026-10-30, TASK-797)

Found by Symbio (TASK-1010). Schema text is `FormText`: a string, or `{ key, fallback?, params? }` resolved through
`formText()` at every read (render, options, presets, rule messages). `setSchema` also takes a factory. b-form
overrides `softUpdate()` (the locale broadcast's entry) to call it again first. When the new schema has the same
shape (`schemaShape`: group and field names and types), it morphs and keeps focus; values a field keeps in an attribute
the markup does not carry (b-select `value`, b-checkbox `checked`, the pickers) are removed by the morph, so
`_restoreFields` writes back each one that changed (TASK-802). Otherwise it re-renders from scratch and puts the values
and focus back. Shown errors are re-validated so they are worded again; paths set by
`setFieldError()` (`_customErrors`) are left as given. Proof: `locale-switch-check.mjs` (with the override
disabled, the factory, error and field-set checks fail).

### A locale switch reaches nested components; an open dialog survives a re-render (2026-10-30, TASK-790, TASK-791)

Found by Symbio (TASK-1010). `BaseComponent.onGlobalChange` soft-updated only components whose root is the document,
so anything rendered in another component's shadow root kept its language. It now soft-updates every live instance,
**deepest first**: a host's `onUpdated()` must run after the components it contains, or what it sets on them is
wiped (b-ribbon's roving `tabindex` on its fields' inner inputs; measured, host-first loses it). The morph no longer
removes `open` from a `<dialog>`: `b-modal` / `b-drawer` / `b-confirm-dialog` render the dialog closed, and a
`title` change on an open one closed it. Proof: `locale-switch-check.mjs`. The skip had guarded against duplicated
listeners; `rerender-leak-check.mjs` found three (b-chart, b-time, b-datetime-picker), fixed with `this.listen()`.

### `b-data-table`: the bulk bar floats above the footer, fits or overflows, asks in a dialog (2026-10-29, TASK-788)

Asked for walking Symbio TASK-500; decided by the user on a clickable preview (B, floating, over C, the footer, for the
look). The bar is absolutely placed **above the sticky footer and centred on the table**, not on the window: it never
covers the pagination, and on a split page or in a modal it stays within the table. While rows are selected the table
keeps `--b-bulk-room` under its last row, so nothing stays hidden behind it.
- **Fit, measured:** every action renders inline, then `_fitBulkBar()` hides them last first into a `b-dropdown-menu`
  until the bar's `scrollWidth` fits; one always stays. A `ResizeObserver` on the footer refits. `danger` sorts last.
- **Confirm** is `b-confirm-dialog`, not `window.confirm()`. Labels are escaped (they were raw HTML); `icon` stays markup.
- **"Select all N matching"** is opt-in (`selectAllMatching`): client-paged it adds every id; server-paged it is a flag,
  and `bulk-action` carries `allMatching` + `filters` + `params`. Any tick, `setFilters()` or `setConfig()` ends it.
- A toolbar with one tab stop (`rovingIndex`); Escape in the table clears unless a menu or dialog takes it.
- **Phone width, measured in Chrome at 390px:** `.bulk-actions` must not shrink (with `min-width: 0` it hid its own
  overflow, so More sat on ×); too narrow for one line the bar adds `.wrapped` (two rows, the top one's text may wrap),
  and still too wide `.squeeze` (the last action's label ellipsised, `title` and text keep the full name). The room
  under the last row is set from the bar's real height (`--_bulk-room`).
- Footer: inset like the cells; `b-pagination` wraps rather than breaking "24 items", and adds the current page size
  to its options (an 8-per-page table showed an empty box). `_getPageSizes()` returns the shared defaults: copy first.

Gate: Playground `bulk-bar-smoke` 41/41 (Chromium, Firefox), including overlap, wrap, long Slovak labels, room and
footer checks at a phone card's 290px; planted defects each fail it.

### `b-sortable-list` / `b-sortable-picker`: reorder by drag or keyboard, pick and order (2026-10-29, TASK-787)

Asked for walking Symbio TASK-825, whose page editor hand-rolls ▲▼ lists three times. Decided by the user on a
clickable preview (decisions in the task file):
- **The rows are light-DOM children** with `data-id`, so a consumer row keeps its own fields and listeners. Each child
  gets a generated `slot` name and a shadow `<li>` (handle, slot, Remove) around it; the list reorders the children
  themselves, so the children's order is always the order. A press on a row's own control (`INTERACTIVE`) never drags.
- **Keyboard: pick up, move, drop** (Space, arrows, Space; Escape cancels; Tab away drops), not "arrows move at once":
  screen readers keep the arrows in browse mode, and a stray arrow moved a row with no undo.
- **Touch: a row drags after a 0.35 s hold**, the handle at once, so a swipe over the list still scrolls the page.
- **`limit` and `layout` re-sync, never re-render**: a re-render rebuilds every row and drops the focus.
- `b-sortable-picker`'s `max` is hard; the list's `limit` line shows only when it is already over (the limit lowered).
  While a new search is pending, Enter and Add pick nothing from the previous results.
- **Where a picker's message shows is the consumer's** (asked by the user after the build): every one fires a cancelable
  `notice` `{kind,text,item?}` first; untaken, `notify="toast"` sends `duplicate` / `max` to the toast, else it shows
  under the search. `over` is a state, so it stays inline under `notify="toast"`, and fires `over-cleared` when it ends.

Gate: Playground `sortable-smoke` (keyboard per layout, remove, limit, the picker) and `sortable-drag-check.mjs` (a real
mouse and touchscreen: drag per layout, a grid tile into the row above, handle-only, Escape, auto-scroll, hold vs
swipe). Mutation-proven: a drop slot off by one fails the drag check, a grid ↓ by one place fails the smoke, a change
event carrying the old order fails both.

### `toast`: a toast raised while a modal is open is on top of it and clickable (2026-10-29, TASK-786)

Found walking Symbio TASK-731: the block editor's refusal toast was right, but behind the modal. `showModal()` puts the
dialog in the top layer, above any z-index, and makes everything outside it inert. A popover on `<body>` (the first
idea) is drawn above the dialog but is still inert: measured in Chromium and Firefox, clicks and focus pass through it.

So the toast container moves into the newest open modal dialog and is shown there as a popover, and moves back to
`<body>` when that dialog closes, with its toasts. The order of open modals comes from `modal-stack.ts`, which all six
components that open one now go through. Escape in Chromium fires `close` ~150 ms after the dialog has closed, so the
stack also re-checks one task after `cancel`. No modal open: nothing changes. A dialog a consumer opens with its own
`showModal()` is not tracked.

While a modal is open, a bottom-corner toast shows at the top centre (`_place()`): Symbio's re-walk found a bottom-right
toast covering the modal footer's Create / Cancel at a 1280 px window. Top centre, not top right, because a wide modal's
Close sits at its top right. Back in its corner when the modal closes.

Playground `toast-modal-smoke` hit-tests each toast's centre through the shadow roots (6/16 red before), and checks the
toast's place with and without a modal (the top-centre check fails with the move removed).

### `b-carousel` / `b-gallery`: a busy page no longer settles a scroll on the wrong slide (2026-10-22, TASK-745)

Found by chasing a flaky Playground suite: carousel-smoke was clean alone (0/20) and failed beside the grid benchmark
and the locale switches. `SlideTrack` had two ways to settle a programmatic smooth scroll on a slide nobody chose,
both under a main-thread stall. Either way the index jumped, `slide-change` fired, and the announcement spoke.

1. Its 150ms `scroll` debounce fired mid-scroll. It is now only the fallback for engines without `scrollend`.
2. Chrome ended the smooth scroll early: `scrollend` at the start, then the scroll carried on. `scrollTo()` now
   records its target, and a settle short of it with no user input since re-issues the scroll (at most 3 times).
   Pointer, wheel, touch or key input on the viewport clears the target, so the user's own scroll still wins.

Playground `carousel-smoke` stalls the main thread mid-scroll (fails 5/5 on the code before) and checks a user
takeover.

### `b-ribbon`: link commands in the Quick Access Toolbar (2026-10-22, TASK-748)

Asked for by the FinStat web tester, whose endpoint commands are all links. `_refFor` excluded every `href` item, so
"Add to Quick Access Toolbar" never appeared on them; no reason was recorded beyond the toolbar rendering buttons.
A link command (`href && !action`) now renders as `<a class="ribbon-qat-btn">` with border-box sizing and no
underline, so it matches the buttons. The click handler still emits `item-click` (`source: 'qat'`) and blocks a
disabled link. Fields stay excluded.

### `b-ribbon`: every size is a token (2026-10-22, TASK-747)

Asked by the user. 82 literal lengths became tokens: shared ones where the value already existed (`--b-space-2xs`,
`--b-space-xs`, `--b-text-2xs`, `--b-border-width`, `--b-border-width-thick`) and 21 new `--b-ribbon-*` ones in
`css/tokens.css`, each defaulting to the old value. Measured unchanged: 24 states in light and dark, pixel-identical,
with identical computed styles on all 435 shadow elements. Playground `ribbon-tokens-smoke` fails on any literal length
outside its allowlist (`@media`, `em`, the 92vw cap); keep it green when adding ribbon CSS.

### `b-ribbon`: the fold decision counts the real gap (2026-10-22, TASK-746)

`_measureAndScale` read `--b-ribbon-group-gap` with `parseFloat`, so `1.5rem` counted as 1.5px a gap. Between 470 and
525px it kept groups larger than fitted, and the panel clipped up to 49px of the last group. The probe now takes the
token as a width and reads pixels. Folding sooner exposed a group narrower than its name, with all the extra space
before the next divider: `.ribbon-group-items` is centred (the user picked Office's look from a live preview).
Below about 230px six folded, compact groups still do not fit; there is no smaller variant.

### `b-ribbon`: a compact folded group without an icon shows its initial (2026-10-22, TASK-743)

Compact chunks drop the name, so an icon-less group was an empty 7px button. `_chunkInitial()` renders the label's first
letter (tags stripped, escaped) in `.ribbon-chunk-initial`, shown only under `.compact`. The user picked it from a live
preview over a generic glyph, and kept the panel content-sized over Office's one height.

### `b-ribbon` group dividers sit halfway between groups (2026-10-22, TASK-730 follow-up)

The divider was the next group's `border-left`: 1px from its first command and 21px from the previous group's last
one. It is now a `::before` halfway into `--b-ribbon-gap-now`, the gap in force (it tightens with small and folded
rows). It is out of flow, so the measure pass sees no extra width. The user picked Office's tighter spacing from a
live preview, as a token: `--b-ribbon-group-gap` is `var(--b-space-lg)` (16px), was 1.5rem.

### `b-ribbon` inputs, in three switchable looks (2026-10-22, TASK-741)

`RibbonItem.field` renders a bare, small `b-input` or `b-select` with `data-field-control`. The user kept all three
caption looks: `field-caption` none (default), beside, above. A dropdown takes free text per item (`freeText`), and `clearable` lets it go back to no value (TASK-937).

- **Focus.** The box's host is not focusable, so `_focusStop()` focuses the control inside it, and `_applyRoving()`
  puts the roving index there. Every focus move onto a panel stop goes through `_focusStop()`.
- **Keys.** The panel's keydown hands a box's keys to `_fieldKey()`, which leaves the arrows alone. A capture
  listener records whether the box's own list was open, so the Escape that closes it does not also leave.
- **State.** Values live in `_fieldValues` (as typed) and `_fieldCommitted` (reported), so a re-render keeps a draft.
  The ribbon swallows the box's own `change`: b-input sends one per keystroke, and b-select one while its choices
  are filled in. The ribbon reports `item-change` instead.
- **Unpinned.** The ribbon neither collapses nor previews another tab while a box has focus.
- **b-select.** New `no-clear`: the clear (×) took most of a three-character box.

Playground `ribbon-scaling-smoke` now retries its flyout click while the flyout did not stay open: another suite's
auto popover can close it, not only a modal.

### `b-ribbon` galleries, in three switchable looks (2026-10-22, TASK-740)

`RibbonItem.gallery` renders a radiogroup of tiles in the look `gallery-style` picks. The user kept all three: framed
(default), open, dropdown. The full grid is a popover inside the gallery, so in a flyout it is the flyout's descendant
and keeps it open. A pick re-renders the panel (the highlight moves) and puts focus back on the gallery. It also sets
the mobile radios directly, since the mobile list is part of the full render, not the panel's.

Tiles get no tooltip: they show their name. A tooltip would repeat it and take the first Escape in the grid. State:
`_gallerySel` / `_galleryOffset` by tab/group/item, cleared by `setTabs`.

Playground `ribbon-scaling-smoke` now waits for no open modal before its flyout check. A modal from another suite
(gallery-smoke's zoom) closes every popover, and failed it about one run in three as the page grew.

### `b-ribbon` contextual tabs, in three switchable looks (2026-10-22, TASK-734)

The user wanted all three previewed looks kept, picked by configuration. `contextual-style` (`band` default, `pill`,
`edge`) applies per ribbon, and `RibbonContextualSet.style` per set. The colour rules are generated per theme colour by
`_ctxCss()`, not set through local custom properties: no non-`--b-*` variables. Primary has no alpha tokens, so its tint
and border are `-light` and itself.

Tabs render as normal tabs, then each shown set's tabs in a `role="presentation"` wrapper inside the tablist. The
visible name is `aria-hidden`, and each tab carries it as `aria-description`. `_lastNormalTab` remembers where to go
back to when the open set hides. The band splits the fixed-height tab row (name over tabs) rather than growing it.

### `b-ribbon` group launcher (2026-10-22, TASK-733)

Office's ↘ beside the group name (the user's pick of three looks), absolutely positioned at the group's bottom-right.
The label gets `padding-inline: 1.25rem` so the name stays centred and clear of it. A folded group shows it in a
flyout header, and the mobile list as an item. It is an arrow-key stop (↓ from the group's last command), a tooltip
target and a key-tip target.

**Bind once per render what one render produces.** `_bindPanelItems` re-runs on every hover preview, which replaces
the panel but not the mobile list. Binding `.mobile-launcher` there would have stacked a listener per preview, the same
trap as TASK-737's shared menu. So mobile launchers bind in `onUpdated`, and `.mobile-item` excludes them.

### `b-ribbon` key tips (2026-10-22, TASK-736)

Levels: tabs (plus toolbar digits) → a tab's commands → a folded group's flyout or a menu's choices. Each Escape goes
back one level. The badges are spans in one manual popover (`.ribbon-keytips`, top layer), placed from each target's rect,
in the dark tooltip tokens: the user picked Office's dark squares. Letters are declared `keytip` first, then the label's
first free letter (NFD-folded), then any free one, with 36 a level and no two-letter tips.

The trigger is app-wide on `window`: bubbling, skipping `defaultPrevented`, with `keytip-shortcut` to change it. While
active, a capture listener consumes keys, so a letter is never typed.

**`blur` on `window` must not be captured.** In the capture phase window sees every element's blur, so focus moving
into an opened menu ended key tips. `blur` is listened to without capture, with `e.target === window`.

### `b-ribbon` Quick Access Toolbar, and a hover preview that swallowed menu choices (2026-10-22, TASK-737)

Favourite commands in the tab row before the tabs (the user's pick of three positions; `qat-position` moves it). The
app's defaults come from `setQuickAccess`. The user adds commands from a context menu and hides or resets them from
▾. With `qat-key` the list is stored as refs (`qat:<id>`, `item:<tab>/<group>/<item>`), each validated against a pattern
and resolved against real commands on load. Both menus use one shared popover, filled when it opens.

**A shared, filled-on-open menu must be excluded from re-binding.** `_showTabContent` (hover preview, scaling) re-runs
`_bindMenus`, which bound the ribbon-menu click handler (stopPropagation, emit item-click, close) onto every
`.ribbon-menu-item` in the shadow root. That included an OPEN shared menu, so a hover across a tab, 200 ms before a choice,
swallowed the choice and emitted a stray item-click. The selector now excludes `.ribbon-shared-menu`. keyboard-check
hovers a tab with the menu open and is red without the exclusion.

### `b-ribbon` collapses by double-click and an app-wide Ctrl+F1 (2026-10-22, TASK-735)

`toggleRibbon()` switches between pinned (panel always shown) and tabs only (unpinned, collapsed: the panel opens over
the page when a tab is used). That is Office's "collapse the ribbon". It is not `toggleExpand()`, because on a
collapsed ribbon the double-click's own first click expands it again. Ctrl+F1 is app-wide by the user's decision: a
`window` keydown listener added in `onMount` and aborted in `onUnmount`. It is bubbling, so an app's own handler that calls
`preventDefault()` wins, and `collapse-shortcut` rebinds the key or turns it off (`none`). The collapse button shows the
shortcut and exposes it as `aria-keyshortcuts`.

**D6 changed by the user (2026-10-23): collapsed and unpinned are ONE state.** A pinned ribbon showing only its tabs read
as broken, and three routes reached it: the collapse arrow (it called `toggleExpand()`), an app restoring `pinned`
without `expanded` (b-app-shell saves them apart), and an app calling `collapse()`. Now `collapse()` unpins, `unpin()`
collapses, `pin()` expands, the arrow calls `toggleRibbon()`, and an `attributeChangedCallback` keeps the two attributes
in step whoever sets them (`pinned` added → expand; `expanded` removed while pinned → unpin). One control at a time, as
Office: the tab row has the arrow only while pinned; while collapsed the panel a tab opens has the pin
(`.ribbon-panel-pin`, bottom right). `toggleExpand()` / `togglePin()` remain, under the same invariant.

### `b-ribbon` toggle buttons and one-of sets (2026-10-22, TASK-739)

`toggle` gives a command `aria-pressed` and a pressed look: the accent tint plus a 1px accent outline drawn as an inset
shadow, option A picked by the user, so nothing shifts. A click flips it and `item-click` carries `pressed`. Members of one
`toggleGroup` become `role="radio"` inside a `radiogroup` wrapper with `display: contents`, so they keep their grid cells
and their place in the arrow-key stops, and exactly one stays on. State is the ribbon's own (`_pressed`, seeded from
`RibbonItem.pressed`, reset by `setTabs`); the caller's objects are never written. `setPressed()` is silent, so an app
syncing from its selection does not loop. Guarded by Playground `ribbon-toggle-smoke` and keyboard-check.

### `b-ribbon` tooltips are a themed `b-tooltip`, shown for commands it does not wrap (2026-10-22, TASK-738)

The user asked for b-tooltip with a theme rather than a ribbon-only tooltip. b-tooltip gains `theme="light"`, a
structured `heading` / `text` / `shortcut` form (all text), and `showFor(anchor, content)` / `hide()`: an anchored mode
that is a manual popover, so it is drawn over a flyout. The ribbon holds one shared b-tooltip, `light` by default.
Commands lost their native `title`, which showed alongside the tooltip and was announced twice; they gained
`aria-description` and `aria-keyshortcuts`. Escape dismisses a shown tooltip first (WCAG 1.4.13, without moving focus).

Also fixed here, from TASK-731: ←/→ took any command whose centre lay that way, so from "Cut" → went to the slightly
wider "Copy" below it. They now take only commands wholly beyond the current one.

**Hit-testing cannot see a tooltip** (`pointer-events: none`), so "drawn on top" is checked as "in the top layer, opened
later". Guarded by keyboard-check.mjs (real hover and keys) and tooltip-theme-smoke.

### `b-ribbon`: split and menu buttons, and popovers that give focus back only if they had it (2026-10-22, TASK-732)

`RibbonItem.menu` makes a command open a menu, and `split: true` keeps the command and adds a ▾ part (option A, picked
by the user: the divider shows on hover). A choice emits `item-click` with `itemId` = the choice and `parentId` = the
command. Menus are popovers, like the flyouts, and a menu inside a flyout is its DOM descendant so the flyout stays open.
Labels are escaped.

**Focus return is read on `beforetoggle`.** TASK-731's flyout gave focus back to its button on any close while focus was
outside the ribbon. A flyout closed by a click elsewhere, or by another popover or modal opening, therefore pulled focus
out of the page, and verify.mjs's gallery and modal-focus suites lost their focus checks. `_returnFocusOnClose` now
records whether focus was inside when the close starts, and restores it only if nobody has taken it since.

**Popover checks do not belong in verify.mjs.** It runs every suite in one page at once, an auto popover closes every
other one, and a modal closes them all. Opening menus there broke `ribbon-scaling-smoke`'s flyout checks
intermittently. `ribbon-menu-smoke` therefore opens nothing, and open/close/focus is in `keyboard-check.mjs`.

### `b-ribbon`: the panel is one Tab stop and the arrows move by position (2026-10-22, TASK-731)

Every command used to be a Tab stop, and ←/→ walked a flat list of every `.ribbon-item`. That list included the commands
inside CLOSED flyouts, so focus went nowhere, and it skipped folded groups' buttons. Now the panel's stops are the visible
commands plus each folded group's button, under one roving tabindex. `nearestInDirection` picks by rect: ←/→ any way,
same row preferred, wrapping at the ends; ↑/↓ within the column, and ↑ off the top goes to the tab. Both re-render paths
(`update()` and `_showTabContent`) put focus back on the same command. Enter, Space or ↓ on a folded group focuses its
first command. Escape closes the flyout through the popover's own close request, a task later, and focus returns to the
button. Guarded by Playground `keyboard-check.mjs` with real key presses: 17 checks fail on the old ribbon.

### `b-ribbon`: groups are one height, rows line up, labels sit below (2026-10-22, TASK-730)

Measured: the Home tab's six groups were 98/96/92/68/72/98px tall, so the separators (each group's border-left) ended at
different heights, and rows drifted by up to 6px with icon sizes. Groups now stretch to the tallest, medium and small
groups have three equal rows that commands fill, and the label is drawn under its group (`order: 2`) while staying first
in the markup, so a screen reader still meets the group name first. Picked by the user from a live preview (FEATURE-019
D1). Guarded by Playground `ribbon-layout-smoke` at three widths.

### `b-modal` has no Tab trap of its own — it pinned focus on Close (2026-10-12, TASK-568)

`b-modal` trapped Tab with `dlg.querySelectorAll(…)`, which searches **its shadow tree only**. A modal's content
is slotted light DOM, so the list held just the header's Close: every Tab was cancelled and refocused Close, and
nothing a consumer put in the dialog was reachable by keyboard. `open()`'s auto-focus used the same query and
found nothing. Found by Presenter's Narrator pass; reproduced headlessly at four Tab presses in three dialogs.

- **The trap is removed, not fixed** (owner's call). `showModal()` already makes the page behind inert and tabs
  through slotted content in flat-tree order, which is what `b-confirm-dialog` and `b-drawer` rely on. After the
  last control, focus may pass through the browser's own UI before coming back. It never reaches the page.
- **`open()` starts on the first slotted control**, through `slot.assignedElements({ flatten: true })` and
  into open shadow roots (a `b-button`'s inner `<button>`), skipping disabled, hidden and `tabindex="-1"`. With
  no content control, the native focus (Close) stands.
- **A trap over slotted content must look through the slots.** `b-tour`'s trap is correct only because its
  buttons are its own shadow children. Copy it into anything with a `<slot>` and it breaks the same way.
- **`open()` is a no-op while open** (TASK-573). Consumers call it from state on every render; a second call
  pulled focus back to the first control and made a control inside the dialog the one `close()` returned to.
- Guard: `modal-focus-smoke.ts` in the playground. Red-verified against the old code: 5 of 10 checks fail.

### `b-gallery` — the carousel's track, thumbnails that become dots, and a zoom that gives focus back (2026-10-10)

TASK-550, FlowerFurStudio's product images. Built on `SlideTrack`; the arrows / dots / viewport CSS moved into the new
`slideNavSheet` so both components draw them from one place (rule: no duplicated CSS).

- **`index` is a start, then a command — never a leash.** It is read once at first render; later changes go through
  `attributeChangedCallback` → navigate. Re-reading it in `onUpdated` would snap the gallery back on any unrelated
  re-render (the mutation the suite proves).
- **Thumbnails turn into dots by a container query** (`max-width: 24rem` of the gallery itself, not the viewport —
  30rem gave a ~410px desktop column dots under a 14px root, since container-query rem is the root size),
  same buttons, so names and `aria-current` are unchanged. Dot targets are `max(1.5rem, 24px)` — the Playground's
  14px root measured `1.5rem` at 21px, under WCAG 2.5.8.
- **Zoom is a native modal `<dialog>`** named by the image's alt; Escape is the browser's, and every close returns
  focus to the zoom button. Click magnifies ×2 around the point; pinch is the browser's.
- **The thumbnail strip scrolls itself, never the page** — `scrollIntoView` would scroll every ancestor.
- In the Playground the gallery suite starts after `input-adornment-smoke` (window flag): a modal plus image decoding
  in the shared page delayed that suite's ResizeObserver past its fixed settle and failed its geometry checks.

### `b-carousel` + `SlideTrack` — server-rendered slides enhanced, never owned (2026-10-10)

TASK-549, for FlowerFurStudio's hero / category tiles / product rows. Worth carrying:

- **Slides are the light-DOM children and stay there.** Without JS they are ordinary content (first visible,
  none hidden). To show only the first slide before upgrade, a consumer adds
  `b-carousel:not(:defined) > :not(:first-child) { display: none }` — opt-in, because hiding content behind a
  script is the consumer's call, not the library's.
- **Scrolling is native `scroll-snap`**, so swipe and momentum are the browser's. `layout/slide-track.ts`
  (`SlideTrack`) adds the settled index, a viewport-only `scrollTo` (no `scrollIntoView` — it scrolls the
  page) and a mouse drag that suppresses the click ending it. `b-gallery` reuses it.
- **Per-view is a custom property**, `per-view` only sets it for 1–6; outer CSS beats `:host`, so a consumer's
  media query wins and the carousel re-pages on the resize that comes with it.
- **Off-screen slides are `inert`** and named "n of m"; a consumer's own `role` / `aria-label` is kept, and
  attributes the carousel added are removed when a slide leaves (tracked in a set — a removed node is no
  longer reachable through the host, which is the bug the first run of the suite caught).
- **Autoplay follows APG:** never under reduced motion, pause on hover, *stop* when focus enters (only the start
  button restarts it), a visible stop / start control, automatic steps not announced.

### `b-qty-stepper` — exact steps, and the user's value is snapped while the app's is reported (2026-10-10)

TASK-548, for FlowerFurStudio's storefront (fabric in 0.5 m steps, pieces by 1). Three choices worth keeping:

- **Steps are integers on a scaled grid**, never `value + step` in floats — that gives `0.30000000000000004`
  after three 0.1 steps (proved: the naive version fails 6 of the Playground's `qty-stepper-smoke` checks).
  The scale covers `min`, `step` *and* the current value, so an off-grid value converts exactly.
- **Typed input is snapped on commit; an assigned `value` is not.** Silently snapping a quantity the server
  sent would show a number nobody stored, so it is kept and reported as `stepMismatch` / `range*` instead
  (the same `common.*` messages as `b-input type="decimal"`).
- **Not `role="spinbutton"` — measured, then reverted on the owner's Narrator test.** On a text `<input>` Chrome
  drops `aria-valuetext`, so the unit was never read, and Narrator could not reach Tab-skipped buttons. Now: a plain
  text field with the unit as its `aria-describedby`; − / + in the Tab order, `aria-disabled` (not `disabled`) at a
  limit so they stay reachable and a press at the limit does not drop focus; every step announced with its unit via a
  polite `role="status"` region. Buttons are named after the field ("Increase Fabric") — a cart of steppers otherwise
  reads "Increase, Increase, …".

Newest-first log of notable component-library changes. Keep entries short; roll the oldest into project history when this grows past ~5–8.

### `b-input` gets `prefix` / `suffix` slots and `clearable` — and must never read layout while it renders (2026-10-08)

TASK-484, for Presenter's × inside its URL field. The inset that keeps the text clear of an adornment is an
**inline style** sized from the measured adornment. An inline style is what beats the size variants' `padding`
shorthand at every `size`; a sheet rule loses at `sm` (the `b-search-input` trap). The × hides with
`visibility`, not `display`, so it keeps its space and nothing moves when it appears. A clear dispatches the
native `input` event, so it behaves exactly like a keystroke.

**⚠ The first version measured with `getBoundingClientRect()` in `onUpdated`, and that froze the Playground:**
the main thread was blocked and `verify.mjs` timed out before loading. Every render forced a layout per instance,
and the grid benchmark renders thousands of `bare` cells. Widths now come only from a `ResizeObserver`, which is
created only while a slot has content or `clearable` is set. A plain `b-input` measures nothing. `b-input bare` is
the planned `b-editable-table` cell, so **a per-render layout read in this control costs once per grid cell.**

### The iOS 16px input floor was escaped by twelve controls across nine components (2026-08-08)

Reported as one defect — a Reps device pass found the searchable `b-select` combobox zooming the page at
**12.25px**. Sweeping the catalogue found eleven more, all through the same door: `formControlSheet`'s
coarse-pointer floor is a bare element selector, so a class rule, a `:host([size])` rule, or *any* rule in the
component's own sheet outranks it. Casualties included every `size="sm"` control at 11.38px, `size="lg"` — the
comfortable variant — at **14px**, `b-tag-input` at its default size, `b-time` and `b-datetime-picker`'s number
boxes, `b-markdown-editor`'s source textarea, and `b-multi-select`'s search field.

Fixed at each site (`b-select` by **deleting** its rule, the rest by `max(16px, …)` under `pointer: coarse`), and
the rule is now written down under § *Never set `font-size` on a text-entry control without the iOS floor*.

Three things worth carrying past these components:

- **A shared low-specificity rule is a default, not a guarantee.** If a policy must hold library-wide, it needs a
  test that measures the rendered result — reviewing diffs cannot see specificity or sheet order.
- **Fix the class, not the report.** The one-line patch would have been green in every suite and left eleven live
  instances, one of them on the control users type prose into.
- **A harness that measures nothing must fail.** `b-multi-select` first reported *no field rendered* (its search
  box needs `searchable` **and** an open panel); scored as `0px` it failed loudly, and asking correctly exposed a
  real twelfth instance. Had it been skipped, the sweep would have reported the catalogue clean.

### `b-segmented`'s touch floor was half a floor — and its test could not fail (2026-08-04)

The coarse-pointer floor added for Reps' TASK-149 raised pill **height** to `max(--b-control-min-height-lg,
44px)` and the label to 14px, citing a 44 × 44 target. Width was never floored, so the shipped Progress range
switch rendered its `All` pill at **36.6 × 44** (38.9px in WebKit) at every phone width from 320 up. Now
`min-width` on the same rule. Also removed a `padding-inline` no-op from that block — the base rule already
sets `--b-space-md` on that axis, measured identically under both pointers.

Three things worth carrying past this component:

- **A regression test that cannot fail is worth nothing, and locale is what decided it here.** Reps' family E
  gained a width assertion and **all three tests still passed with the floor reverted**: the suite runs the
  `sk` locale, where "30 dní / 90 dní / Všetko" all clear 44px from padding alone. Only `en` — a real
  user-selectable locale, not a fallback artefact — contains a label short enough to fail. The new test sets
  `reps-locale` via `addInitScript` and asserts the English label is present *before* measuring, so it cannot
  pass vacuously in Slovak. Red-verified at 38.9px.
- **A shared component's regression test belongs in the framework, not only in the consumer that reported
  it.** For two months this fix's only coverage lived in Reps, which is why a Slovak-only suite was able to
  bless a half-fix. `device-fix-check.mjs` now has a § 6 group measuring `b-segmented` directly with a
  deliberately short label (66 checks, up from 63) — including the inverse, that a **fine** pointer stays
  dense at 19px, since a fix that floored every pointer type would pass the other two and silently resize
  every consumer. All three verified to fail by reverting.
- **Absolute px inside `max()` is not "absolute sizing".** The floors read `max(2.75rem, 44px)`, which raises
  when the user's font scale raises and only ever raises — the right shape for a tap target, where 44px is a
  finger rather than a font. The bare token resolved to **38.5px** until TASK-601, because `reset.css` sets
  `html { font-size: var(--b-text-base) }` = 14px and the whole `rem` scale resolves against a 14px root. The
  token is `max(2.75rem, 44px)` itself now, so these floors repeat it; they stay, so a consumer that re-points the
  token cannot take a phone tap target under 44px.

Open question this did **not** settle: `b-button` explicitly refuses a `pointer: coarse` query inside a
component and ships a knob instead, while `b-segmented` applies one and exposes no knob — and it is a filter
chip in `Birko.Web.Shell`'s `base-crud-page`, so every Shell back-office inherits the rule. Filed as
**TASK-139** in the aggregator's `tasks/_loose/`; no knobs added pending that call.

Measuring note: the first round of measurements read 26px labels, from a leftover `font-size: 26px; /*
RED-VERIFY the fit half */` probe in an untracked playground bundle. **Rebuild before measuring** — a stale
bundle here fails by inventing a defect, not by hiding one.

### `reset.css` sizes the body in `dvh`, the unit the app shell already sizes itself in (2026-08-03)

`BCoreAppShell`'s `:host` declares `height: 100vh` then `height: 100dvh`; `reset.css` never followed and kept
`body { min-height: 100vh }`. On Android Chrome **in a tab**, `vh` is the *large* viewport — the height as if
the URL bar were retracted — so the body was taller than the shell by exactly the URL-bar height (56px
measured on Android 10 / Chrome 150). A full-viewport app got 56px of dead scroll, and scrolling it dragged
the bottom nav out of sight behind the system navigation bar. Now `min-height: 100vh; min-height: 100dvh` —
`vh` stays **first**, because a browser without `dvh` support drops the second declaration and reversing them
would leave it with no body height at all.

Two things worth carrying past this rule:

- **The defect is not reproducible headlessly, so the guard asserts the declaration and says so.** With no
  retractable browser chrome `vh == dvh` and the overflow is zero whether or not the bug is present — which
  is also why an installed PWA looked clean through every earlier device pass, while a user meets the app in
  a tab first. `backport-smoke.ts` asserts the rule still carries a `dvh` min-height *and* the `vh` fallback
  ahead of it. That catches an edit reverting the line; it is not a reproduction, and the comment in
  `reset.css` labels it as such.
- **A JS-measured height is not a substitute, and the comment records the three attempts.** Each fixed
  Android and broke iPhone rotation: a measured pixel value only tracks the viewport as well as the code
  maintaining it, and iOS reports pre-rotation metrics for longer than any timer or observer tried caught.
  The installed-PWA case is a separate, worse, still-open defect (Chrome resolves `dvh` against the
  edge-to-edge viewport after an in-place reload and never invalidates the styles) — tracked in the
  WorkoutTracker consumer repo, not here. Task IDs in that comment are qualified with the repo they live in,
  because both numbers are taken by unrelated work in the framework's own tree and an unresolvable pointer
  defeats the warning it exists to be.

### `hidden` means hidden — in both trees, and it took `!important` (2026-08-02)

`reset.css` gained `[hidden] { display: none !important }`, paired with the same rule in
`Birko.Web.Shell`'s `BasePage.styles`. **Two rules, not one, because neither sheet reaches the other** —
`BasePage.styles` is adopted into a shadow root, `reset.css` styles the document.

The UA's `[hidden] { display: none }` and a class selector share specificity (0,1,0), so any author `display`
declaration silently un-hides an element the code believes is gone, with no error and no warning. Not
theoretical: it shipped a four-week date range recorded as **one day**, because an end-date field was on
screen while the form thought it was not, and the save path read the option rather than the field — with a
success message. Every automated test stayed green, since they set values directly and never asked whether
the field should have been visible at all. It had also been hand-worked-around in two separate consumer
pages independently, which is what made it the base's problem rather than a page's.

`!important` rather than a specificity bump: a bump only outranks the selectors that exist **today**
(`:host [hidden]` beats `.field` and loses again to `.field.active`), and hidden is an invariant, not a
default. Scoped deliberately to `[hidden]` alone — a reset that starts winning arguments it was not asked to
join is its own problem. Consumers wanting a fade-out drive it from their own class or from `visibility`.
Guarded in the playground against **computed** style: an attribute assertion was green throughout the
original defect, which is exactly how it survived to a device.

### The control's own validation messages are translatable, and they live in `b-form`'s key tree (2026-08-01)

Direct follow-up to the entry below: making `validate()` consult the control's verdict made
`validationMessage` user-visible for the first time, and those messages were hardcoded English. Measured in
Symbio (Slovak UI, three `type: 'percent'` fields): typing `abc` produced `Enter a number.` in a form whose
other errors were Slovak — and since `_controlVerdict` prefers `el.validationMessage`, a native
`type="number"` field contributes the **browser's** locale, so one form could show three languages at once.

`b-input`'s four decimal messages and `FormControlComponent.requiredMessage()` now route through
`this.label(attr, key, fallback, params)` — the same attribute > i18n > fallback path as every other string.

- **`protected` is not an escape hatch when nobody subclasses.** The methods were overridable, which reads
  like an answer; Symbio, the reference consumer, defines no `b-*` subclass at all, so in practice
  "override to localise" meant "not localisable". They are still `protected` and an override still wins —
  i18n is a layer underneath, not a replacement — and the `label-*` attribute falls out as a per-instance
  hatch for free.
- **The namespace was a real fork, and it is now written down.** Component chrome is `bwc.*`; validation
  messages are unprefixed `common.*`. Validation is the one class of string where the app and the library
  write into the *same form*, so a consumer who already translated `common.required` should not learn a
  second tree for the line rendered below it. See § i18n for the rule; new validation messages go in
  `common.*`.
- **One condition, one key.** `requiredMessage()` reuses `b-form`'s own `common.required` rather than
  minting a parallel key, so a single registration translates both layers and they cannot disagree. That
  also disposes of the trailing-period divergence between them (`… is required.` vs `… is required`)
  without touching either fallback — the fallbacks are the observable behaviour for a consumer with no
  i18n and are asserted downstream, so they stay byte-identical; the divergence now exists only on the
  untranslated path.
- **The check that would have been forgotten is the one in the other repo.** `requiredMessage()` is in
  **Birko.Web.Core**, so a components-only test would have shipped half the fix. `i18n-message-smoke.ts`
  exercises it through `b-tag-input` (whose `validationSource()` is `undefined` — the case that message
  exists for). Mutation-verified: reverting both files takes the suite to **8/17**, with exactly the nine
  fix-dependent checks failing and all six English back-compat ones green.

Two harness notes: the new suite registers on the **global** i18n singleton, which `addMessages` cannot
undo and which would rewrite the English strings backport-smoke asserts, so it waits on a completion flag
rather than racing — a global-state test has to say when it runs. And `verify.mjs`'s summary regex was
`[a-z-]+`, so a **digit** in a suite name made a fully green suite report as *never having run*; now
`[a-z0-9-]+`.

### `b-form.validate()` now asks the control, but only about things the schema cannot say (2026-08-01)

`b-input type="decimal"` was added to report `badInput`, and nothing consumed it: `validate()` ran schema
rules only (`grep checkValidity src/inputs/b-form.ts` → zero hits), while every consumer reads exactly that
path — the Shell base pages all do `const { valid, data } = form.validate()` and nothing else. So `abc` in a
percent field returned `{ valid: true, data: { percentage: 'abc' } }`. Measured in Symbio: create 400s, and
**edit reports success while keeping the old value** (`NaN` → `null`, nullable DTO field, service guards on
`HasValue`) — worse than the mis-validation it replaced, because the form says saved and nothing changed.

The interesting part is what was *not* adopted, and the rule it establishes:

- **A blanket `checkValidity()` gate is a breaking change dressed as a bug fix.** `12.5` in a plain
  `type="number"` field is ALREADY natively invalid — `step` defaults to 1, so the browser reports
  `stepMismatch` with "the two nearest valid values are 12 and 13" — and `b-form` has always ignored it.
  Adopting the whole `ValidityState` would newly reject fractional input in every consumer `number` field
  (Symbio alone: four `*Percent` fields). So the adopted set is a **fixed whitelist**, justified flag by
  flag in the code: `badInput` always, plus `rangeUnderflow`/`rangeOverflow`/`stepMismatch` **only** for the
  decimal-mode types, where those flags are `b-input`'s own and carry none of `type="number"`'s legacy.
- **Order settles the duplicate-reporting question, so no rule needs a special case.** A `max` RULE and a
  `max` ATTRIBUTE are two spellings of one constraint; the control is consulted only *after* the rules, so
  one field reports one message (the rule's) and every existing message wording is untouched.
- **An exclusion is a decision and needs a falsifiable check.** Adopting `valueMissing` looked like a
  no-op — `required` returns before the control is consulted — until the check for it went in: an unchecked
  **required checkbox** reports `valueMissing` while `b-form`'s emptiness test counts `false` as filled, so
  adopting it would silently start blocking forms that have always submitted. That gap is now pinned as a
  known gap rather than closed in passing.

Two things fell out that were not the reported bug:

- **`b-input` resurrected a cleared field's value.** It restored `this._value || this.attr('value')`, so `''`
  fell through to the schema-declared value, and re-renders arrive from ordinary things — dropping the
  `error` attribute among them. The old text sprang back into the box, `required` did not fire, and the form
  saved the value the user had just deleted. `_value` is now `string | null`: `''` is a value, "unset" is not.
- **A stale `error` attribute MASKS the control's own flags.** Both `FormControlComponent._syncValidity` and
  `b-input.syncFormState` return early on that attribute, so the second Save click on unchanged junk found a
  masked control and passed the form. `validate()` therefore clears errors *before* reading validity — and
  collects values *before* clearing, since clearing re-renders.

Also fixed in the playground harness, which had been hiding results rather than reporting them: `verify.mjs`
slept a fixed 1s, so when the suite grew past it backport-smoke **stopped reporting entirely** — and a suite
that never ran leaves no FAIL lines to grep, so it read as green. It now waits for every suite's summary AND
its per-check lines (the per-check lines arrive *after* the summary, which made a first attempt report
"0 failing" over a 223/224 suite), takes the verdict from the summary counts, and exits non-zero.

### `b-split-panel`: the detail column is STICKY, and it is measured, not guessed (2026-07-31)

Reported as: on a master-detail page whose table ran to ~100 rows, clicking a row near the bottom opened
the detail **off screen above** — the reader had to scroll back up to see what they had just clicked. The
detail is a grid SIBLING pinned to the top of the row, so the further down the list you work, the further
the detail sits from the row that produced it. Now `.detail` is `position: sticky` and rides along
(opt out per instance with `static-detail`).

Three things make it work, and each one is load-bearing:

- **The travel room comes from the grid area, not from any ancestor's height.** A grid item's containing
  block is its grid AREA — the row height, i.e. the tall master — while `align-items: start` keeps the
  card content-sized. That pairing is why this needed no height constraint on the page, the shell, or
  anything between; nothing above the panel had to change.
- **The `max-height` is MEASURED (`--_scrollport-h`), not `100dvh`.** The scrollport is the shell's
  content pane, which starts below the header/ribbon — a dvh cap lets a tall detail card run past the
  fold, and while stuck its lower half is then unreachable rather than merely cropped. `findScrollParent`
  (new, `birko-web-core/dom`) walks the **flattened** tree: a page component is a light-DOM child of the
  shell but RENDERS inside a `<slot>` in the shell's shadow root, so the pane is not on its `parentNode`
  chain at all. Measured: the naive `parentNode` walk sailed past `.app-content` and returned
  `documentElement` — a box a whole header taller, that never scrolls. Use `assignedSlot ?? parentNode`
  for anything that reasons about rendered ancestry.
- **Collapsed, it is switched OFF.** Stacked, the detail's grid area is exactly its own height, so sticky
  has nowhere to go and the `max-height` would only nest a second scroller inside a page that already
  scrolls. The reset is emitted into both the default breakpoint and the `collapse-at` override from one
  helper, so the two cannot drift.

The stacked layout is handled a level up, in `BaseSplitPage._revealDetail` (Shell) — see that repo's
CLAUDE.md for why a single measurement is the wrong shape there.

Guard: `tests/ui-e2e/split-detail-visibility-check.spec.ts` in Symbio asserts a fraction-visible figure
in both layouts, and was checked against a stashed fix: **27%** visible side by side, **~0%** collapsed.

### `b-ribbon` panel clipped its own content by exactly its padding (2026-07-30)

`.ribbon-panel-inner` set `height: var(--b-ribbon-panel-height)` under the default `box-sizing: content-box`,
while its parent `.ribbon-panel` capped `max-height` with the **same** token. So the inner's outer height was
always `token + 14px` vertical padding inside a box capped at `token`, and since `.ribbon-panel` is
`overflow: hidden` (it needs that for the max-height collapse) the excess was **clipped and unreachable** —
not scrollable, not merely cropped. Now `box-sizing: border-box`.

The overflow was a **constant 14px at every token value** — measured at 4.5rem, 8rem, 12rem and 20rem alike —
which is why it presented as a content/wrapping problem rather than arithmetic. Two notes for anyone
re-testing this: the styles arrive via `adoptedStyleSheets`, so an override injected as an appended `<style>`
silently loses the cascade and makes the fix look ineffective; and `.ribbon-panel` transitions `max-height`
over 300ms, so measuring right after changing the token catches the box mid-transition and reads as a clip.

Two smaller ribbon fixes rode along: the panel is now **content-sized** (the token caps `max-height` rather
than fixing the height, so a one-row `large` layout no longer sits in a panel sized for a degraded
three-row `medium`), and `.ribbon-group-label` now pads with `--b-space-sm` to **match `.ribbon-item`** —
it used `--b-space-xs`, so the label's ink started 3.5px from the group edge against the items' 7px+ and
read as stuck to the group separator. Keep those two padding values equal.

Still open, noted rather than fixed: `.ribbon-group + .ribbon-group` puts its `border-left` flush against
the group that follows it while the flex `gap` sits between the boxes, so the separator is a full gap from
one neighbour and zero from the other. Centring it means splitting the gap between a smaller `gap` and a
new `padding-left`, and the `:has(> .ribbon-group.size-small)` multipliers need the same treatment — a
ribbon-wide spacing change, so it wants its own review.

Consumer-visible consequence worth repeating: **`--b-ribbon-panel-height` must be sized for the tallest group
variant the ribbon can REACH, not the one it prefers.** `large` is one row (~70px) but the width ladder can
degrade to `medium`/`small`, which are three-row grids (~107px). A consumer that sized the token for `large`
clipped commands as soon as a group degraded. Symbio hit exactly this; guard:
`tests/ui-e2e/ribbon-clipping-check.spec.ts` in that repo sweeps tabs, token values **and widths**.
Since TASK-123 the ribbon computes the number itself: `_measureAndScale` already renders every group at every step to get
its widths, so it also records the tallest group over the steps the ladder can reach (`_groupStart` down; a step roomier
than that is never shown), adds the panel's padding and exposes it as `requiredPanelHeight`. It warns once per
(needed, ceiling) pair when the token is lower. The ceiling is read from the token through the probe, **not** from the
panel's `max-height`, which animates for 300ms on expand; read mid-animation it gave a false warning.
`ribbon-mixed-check` sweeps 900→200px asserting nothing is cut off, and sets a 60px token to see the warning and the cut.

### `b-ribbon` scaling: the measurement must not read the applied layout (2026-07-29)

Reported from the playground: toggling `pinned` and hovering the Home tab narrowed the panel on some
renders and not others, with groups missing. Two distinct causes, both now fixed and both worth knowing.

**1. The measurement read the state it was deciding.** `_measureAndScale` probes each variant by rendering
through `_renderGroup`, which read `this._compactChunks` — so an already-compact row measured *compact*
chunks (176px) while a labelled row measured *labelled* ones (362px). `compact` therefore flipped on every
pass, forever:

```
pass 1: popupRow = 362 → compact = true
pass 2: popupRow = 176 → compact = false
pass 3: popupRow = 362 → compact = true
```

This is precisely the feedback loop `RibbonScaling`'s own docs warn about, reintroduced one layer up: a
decision must depend only on its inputs, never on the layout currently applied. `compactChunk` is now an
explicit argument, and the probe always passes `false` — the popup width the pass compares against is the
labelled chunk's, by definition. The gate is a **settle check**: run several measure passes and require the
outcome to stop changing. Mutation-verified.

**2. A decision was applied to the wrong tab.** `_showTabContent` runs on hover-preview and re-rendered the
panel with `_groupSizes` measured for the *previous* tab — a different group count and different widths — so
the previewed tab's groups could overflow, and since the panel is `overflow: hidden` they were clipped and
unreachable. Sizes are now tagged with the tab they were measured for (`_groupSizesTab`); a mismatch falls
back to the preferred variant, and `_showTabContent` queues a fresh measure.

Also: the probe measures each group **alone**, so it cannot see the 1px separator border
`.ribbon-group + .ribbon-group` adds to every group after the first, nor sub-pixel rounding. Six groups
under-counted by ~14px, enough to overflow a 420px track. Charged as `SEPARATOR_SLACK` per gap, where the
cost actually lives, rather than deducted from the available width — deducting it there broke the compact
decision instead.

### `b-ribbon`'s collapsed-group flyout is a POPOVER — it was being clipped (2026-07-29)

Reported from the playground: opening a collapsed group's ▾ flyout showed it cut off on the right AND
the bottom.

Cause: the flyout was `position: absolute` inside **two** `overflow: hidden` ancestors —
`.ribbon-panel` (which has always been `overflow: hidden` for its max-height collapse) and
`.ribbon-panel-inner` (which *became* `overflow: hidden` in the same change that removed the panel
scroller). An absolutely-positioned element cannot escape an `overflow: hidden` ancestor. The right-hand
clipping was self-inflicted; the bottom clipping had been latent since the flyout was added.

Now `popover`, so it lives in the **top layer** — no ancestor can clip it — and Escape plus light
dismiss come from the platform instead of being hand-rolled. Positioned from the chunk's rect on open
and pulled back inside the viewport if it would overrun, since a collapsed group sits in a narrow ribbon
and its full-size contents are usually wider than the space to its right.

**New platform requirement, per the register-on-introduce rule: the Popover API** (Chrome 114+,
Safari 17+, Firefox 125+). Comparable to the `:has()` the ribbon already relies on.

The gate for this is deliberately **structural** — "the flyout has the `popover` attribute", plus a check
that the ancestor which would clip it still does. That is not laziness: **clipping does not change
`getBoundingClientRect()`**, so no rect- or size-based assertion could ever have caught this bug. If you
find yourself reaching for geometry to test clipping, reach for structure instead.

### `b-ribbon` progressive scaling delivered; the body no longer scrolls (2026-07-29)

Groups now degrade `large → medium → small → popup` as the panel narrows, in author-declared priority
order, and the panel scroller is **gone** — the ribbon body resizes, it never scrolls. Below even an
all-popup row the chunk buttons drop their group names (`compact`), with the name kept in
`title`/`aria-label`. `preferred-group-size` sets the look at full width (default `medium`, unchanged from
what shipped). `large` did not exist on the web at all before this.

`ribbon-scaling.ts` mirrors `RibbonScaling` from `Birko.Xaml.Core`; the playground's
`ribbon-scaling-smoke` asserts the **same numeric table** as the C# unit tests, so the forked *rendering*
cannot let the shared *policy* drift.

Measuring means rendering: each variant goes into an off-screen probe and is measured there. More work
than a cached number, but the only honest way to know what a variant costs with the consumer's real
labels, fonts and tokens. Runs on resize, not per frame.

**Two real bugs came out of building it, both worth remembering:**

- **A double group gap.** `.ribbon-group + .ribbon-group` added a full `--b-ribbon-group-gap` of
  `padding-left` *on top of* the flex `gap`, so actual spacing was twice the gap — while the probe (a group
  with no preceding sibling) never saw that padding. Six groups meant a ~120px under-estimate, so the pass
  under-degraded and clipped the row however tight the variants got. The separator now draws only its
  border and `gap` owns the spacing: **one mechanism, one number.** Lesson for any measure-then-fit code
  here: if two CSS rules contribute spacing, a probe will see one of them.
- **Wiring lost on re-render, for the fourth time in this component.** The chunk button stopped opening
  because its handler was applied in `onUpdated` while the measure pass re-renders the panel. `_hoverTabId`,
  the chevron `visible` class, the chevron's layout footprint and now this — **anything stamped onto
  re-rendered DOM must be re-applied on every path that re-renders, or derived in `render()` instead.**

Also: a stray pair of backticks in a CSS comment terminated the `styles` template literal — three times.
The warning now sits at the top of the block.

### Ribbon scaling model + the two ribbon tokens that were never defined (2026-07-29)

`RibbonGroup` gained `icon`, `scalingPriority` and `minSize` (`RibbonGroupSize` =
`'large' | 'medium' | 'small' | 'popup'`), mirroring `RibbonGroupSize` / `RibbonGroup` in
`Birko.Xaml.Core/Ribbon/RibbonModels.cs`. **Inert today** — TASK-099 adds the degrade pass. They land
in both models at once on purpose: two independently-grown scaling vocabularies could never be
reconciled afterwards. Defaults (`scalingPriority: 0`, `minSize: 'popup'`) reproduce today's rendering
exactly, which is what makes this a safe no-behaviour-change landing.

`scalingPriority` is **importance — lower degrades first**, documented as Birko's own direction in both
the TSDoc and the XML docs. Office's RibbonX has a `scalingPriority` too and its numeric sense is not
what we document; the ambiguity is worth one sentence rather than a future reader guessing.

While adding the token set, found **`--b-ribbon-group-gap` and `--b-ribbon-item-gap` used in
`b-ribbon`'s CSS but defined nowhere** — exactly the `--b-modal-width-xxl` bug from earlier the same day:
the inline fallback silently applies, so the value looks tokenised but cannot be re-themed. Both now
exist in `tokens.json` with their shipped fallbacks as values (no visual change), plus three new ones the
variants need: `--b-ribbon-icon-large` (2rem), `--b-ribbon-icon-small` (1rem), `--b-ribbon-chunk-width`
(3.5rem). Regenerated, not hand-edited; `verify` clean and the 42 DesignTokens parity tests green.

**Also surfaced, and it reshapes TASK-099:** the two skins do not currently render the same Office
variant. `.ribbon-item` is `inline-flex; align-items: center` with a 16px icon — that is **Medium**.
Avalonia's `BuildItem` stacks an 18px icon above a centred wrapping label — that is **Large**. So the web
side has no Large to degrade *from* and Avalonia has no Medium; TASK-099 has to build the missing
rendering rather than just choose between existing ones. Recorded in both enums' docs so it is a
deliberate decision, not a discovery mid-implementation.

### `b-ribbon`: the overflowing panel had no affordance, and the tab arrows ignored resize (2026-07-29)

Reported from the field — on a narrow window the ribbon showed fewer commands with no way to reach the
rest. Two separate causes, one of which *looked* like it worked:

- **`.ribbon-panel-inner` was `overflow-x: auto` with `scrollbar-width: none` and no buttons.** Scrollable
  in theory, invisible in practice: no bar, no chevrons, no cue. A mouse without a horizontal wheel could
  not reach an overflowing group at all. It now has the same chevron pair as the tab strip, and
  `.ribbon-panel` became a flex row so they can flank the scrolling track.
- **`updateArrows` only ran on `scroll` and on re-render.** So narrowing the window left the forward arrow
  hidden *while the tabs overflowed* — you had to reload to see it. Both tracks are now watched by a
  `ResizeObserver` (re-observed each update, since a re-render can replace the elements).

`_setupTabScroll` became `_setupScroll(track, left, right)` shared by both tracks — one `updateArrows`, not
two copies. The four chevrons also gained `label-scroll-{tabs,groups}-{left,right}` i18n overrides; the two
pre-existing ones had hardcoded English `aria-label`s, and they are the only route to hidden commands.

**This is interim on the panel.** STORY-049 decided the ribbon *body* must scale, not scroll — a scroll
offset destroys the spatial memory the ribbon exists to provide ("Cut is top-left of Clipboard"), which is
why Office resizes groups `Large→Medium→Small→Popup` instead. TASK-099 removes the panel scroller again
when that lands. The **tab strip** keeps scrolling permanently — tabs are the documented exception, as in
Office Web / Fluent.

Gate: `ribbon-overflow-smoke` in `Birko.Web.Playground` (16 checks, incl. resize-only reveal/retract).
Verified non-vacuous by disabling the observer + panel wiring — exactly 6 checks fail.

### Breakpoints swept px → rem, and `b-drawer` stopped using `100vw` (2026-07-29)

Every width media query in the library is now `rem` (new **Critical rules § Breakpoints in `rem`** documents
the 30/40/48/64rem ladder). Same px at a default-16px browser, so no visual change there — but a `rem` media
query resolves against the *browser default*, so a reader who scales their text up now gets the narrow layout,
and a host app with a 14px `:root` no longer shifts every breakpoint. Converted: `b-ribbon` (768/1024),
`b-drawer` + `b-form` (640), `b-split-panel` (768), Shell `b-app-shell` / `b-core-app-shell` (768).
`b-confirm-dialog` was already `30rem`.

`b-split-panel`'s `collapse-at` only understood px (a bare number, or a string containing "px"), so
`collapse-at="48rem"` fell through to `48rempx` and the query never applied. It now takes any `px`/`rem`/`em`
length, keeps bare numbers as px for back-compat, and — since the value is interpolated into a `<style>` in the
shadow root — **falls back to the default `48rem` for anything else** instead of injecting it (a value like
`red;}body{display:none` used to land in the stylesheet verbatim).

`b-drawer`'s phone rule was `.drawer { width: 100vw !important }`. `100vw` includes the page scrollbar, so with
a space-reserving scrollbar the drawer ran past the content edge by its width (measured: 500px viewport →
480px content area → a 500px drawer). Now the `<dialog>` carries `inset: 0; width: auto` and the panel is
`width: 100%`, so the box is the content area exactly. `width: auto` matters for the same reason as in
`b-modal size="full"`: the UA stylesheet's `fit-content` sizing beats the inset rectangle.

### `b-modal size="full"` + the two missing `xxl` width tokens (2026-07-29)

`b-modal`/`b-drawer` styled `:host([size="xxl"])` against `--b-modal-width-xxl` / `--b-drawer-width-xxl`,
neither of which existed in `css/tokens.css` — so `xxl` silently used the inline fallback (80rem / 72.5rem) and,
unlike every other size, could not be re-themed by overriding the token. Both tokens added with the shipped
fallbacks as their values (no visual change).

New **`size="full"`** on `b-modal` for editor surfaces (WYSIWYG / markdown editor, complex form editors):
the viewport minus `--b-modal-full-inset` (2rem) on all four sides, in **both** axes — the other sizes cap
`max-width` only and leave `max-height: 85vh`, which is the wrong shape for an editor that wants vertical room.
Implemented by making the `<dialog>` `position: fixed; inset: <gutter>` and the `.modal` `100%`/`100%` inside it,
rather than `100vw`/`100dvh` on `.modal`: `showModal()` leaves the page scrollbar in place, so viewport units
overflow horizontally by its width. **The dialog also needs `width: auto; height: auto`** — the UA stylesheet
sizes `<dialog>` as `fit-content`, which beats the inset rectangle and collapsed the box to its content (caught
in review: a "full" modal measured 102×142px). `min-width` is reset to 0 (the default `min(25rem, 95vw)` can
exceed the inset box on narrow screens) and below 640px the gutter drops to 0 with square corners. Not added to `b-drawer` —
a viewport-wide drawer *is* a modal. Shell's `modalSize` accepts `'full'` (`base-form-modal`, `base-crud-page`).

### `b-button` joins the form-control family, and gets a tap-target knob (2026-07-30)

From Reps TASK-102 (framework `TASK-107`), which stopped **before** converting 69 buttons because reading the
component turned up two silent regressions. Both are now fixed, and the fix for the second one was already
decided — it just had not been applied here.

**`b-button` was the last member of the form-control family still on `BaseComponent`.** The other 15 controls
have extended `FormControlComponent` (`static formAssociated = true` + `attachInternals()`) since 2026-07-29.
So the "decide the form story" question this arrived as was **already answered**: the answer is
`ElementInternals`, and `b-button` was simply left out — reasonably, since that base class is built around a
`value` and a button does not have one. It now extends it, with `formValue()` returning `null` (a button
contributes no `FormData` entry — native `name`/`value` submitter semantics cannot cross a shadow boundary,
because `requestSubmit(submitter)` only accepts a native submit button belonging to the form). It also picks
up `<fieldset disabled>` propagation for free, which it never had.

**`type` defaults to `button`, not to native's `submit` — and that was decided by evidence, not taste.** From
first principles `submit` is right: a component called `b-button` inside a `<form>` should behave like a
`<button>`, and defaulting to `button` preserves the very class of silent-nothing-happens bug that raised the
ticket. The grep says otherwise. **Presenter's landing page has `b-button`s inside a `<form>` whose `submit`
listener calls `_openAdHoc()`, while `#save`'s own click calls `_save()`** — a native default would make one
tap run both. Symbio has 102 files using `b-button` and **not one `<form>` in the whole app**, so it is
unaffected either way. Opt-in it is; `type="submit"` calls `requestSubmit()` so constraint validation still
runs.

**Tap targets are a token, not a new size rung.** No size reached ~44px — default 8px vertical, `sm` 4px,
`lg` still 8px (it only widens) — and a consumer could not fix it from outside, because overriding
`--b-space-sm` on the host also hijacks the button's own `gap`. `--b-button-padding-y` / `--b-button-padding-x`
now thread through all three size rules with today's values as defaults, so **one rule raises every call
site** instead of an attribute per button. Deliberately **not** a `pointer: coarse` media query inside the
component: that re-renders every existing consumer with no opt-in (a desktop back-office on a touch-capable
laptop reports coarse), and it makes a component's size depend on the input device rather than its design.
The knob is the framework's, the policy is the app's — a phone-first consumer writes the media query itself.

Two things worth keeping:

- **Measure, don't inherit an assumption.** The origin task said Reps' `.btn` uses `--b-space-md` and lands at
  ~44px, so the same padding should fix `b-button`. It does not: measured 32px default → **39px** at
  `--b-space-md` → **46px** at `--b-space-lg`. `b-button` fixes its font at `--b-text-sm` with a tight
  line-height while Reps' `.btn` is `font: inherit`, so equal padding buys less height. The numbers are in the
  check names, not just in a pass/fail, because a bare assertion on a magic 44 tells you nothing when it fails
  and the answer depends on the consumer's font scale.
- **Bind listeners in `onUpdated`, never in `onMount`.** `BaseComponent._afterRender()` aborts and replaces
  its listener `AbortController` on every render, so anything registered during `onMount` is detached by the
  first re-render. The first version of the click handler was bound in `onMount`; every *positive* submit
  assertion failed while every negative one passed — which is exactly the signature of a dead listener, and
  the reason the smoke asserts both directions.

### `b-card`: the missing `md` rung, elevation as a token — and a layout attribute deliberately not added (2026-07-30)

From Reps TASK-089 (framework `TASK-105`). Two additive changes, both backwards compatible:
`padding="md"` (the scale was `none / sm / lg / xl` while `--b-space-md` existed and this very component
already padded its *header* with it, so a card wanting the 12px rung had to round up), and
**`--b-card-shadow`**, defaulting to `var(--b-shadow-sm)`. The component already exposed
`--b-card-header-bg` / `--b-card-header-text`, so it had already decided consumers may retint parts of it;
fixing the elevation while exposing the header colour was an inconsistent line to draw, and the only
alternative open to a consumer — overriding `--b-shadow-sm` — flattens every other component in scope.

**The more useful record is what was refused.** Slotted children land in a plain padded body (`b-card`'s
flex container is inside its shadow root), so every consumer wanting a stacked card writes a light-DOM
wrapper for the gap. `layout="column" gap="md"` was rejected: **a card is chrome — background, border,
radius, elevation — and how its contents stack is the contents' business.** A card that can be column or
row with any gap is a styled `div`, and the attribute surface has no natural end (`align-items` next, then
a row-gap that differs from the column-gap). The need is also **not card-specific** — Reps wants the same
stack in a transparent hero, in settings blocks and in list rows, none of which are cards — so a
card-scoped answer fixes one context and leaves the other three hand-rolling. The workaround is one line of
flexbox; measured against the backports that earned their place (safe-area insets, diacritic folding, the
windowed offline mirror, the iOS focus-zoom floor — all things a consumer got *wrong* or would rediscover
the hard way), a flex column is neither. If revisited, the question is whether the catalogue wants a
**stack/cluster primitive**, not whether `b-card` wants an attribute.

That rejection leaves a real question standing, filed as framework `TASK-106` rather than answered here:
the general form is "I cannot style into a component's shadow root", whose platform answer is **`::part`**
— which currently appears in exactly one component (`b-sidebar`'s `part="brand"`), i.e. it is a one-off,
not a convention. Whether the catalogue commits to it is an API-surface decision (every exposed part is a
selector consumers write, so it cannot be renamed later without breaking them silently at runtime), and it
should not be settled as a side effect of a card tweak. **No parts were added to `b-card`.**

Also worth keeping: the smoke checks were **proven to fail** by removing the two changes and re-running —
126/131, and exactly the five fix-dependent checks broke while the five back-compat ones stayed green.
That split is what makes the back-compat checks meaningful rather than restatements of the fix.

### `b-chart` y axis: density follows the height, values are round, the band is not hostage to either (2026-07-30)

From Reps TASK-092 (framework TASK-104). `b-chart` was tuned for a 300px canvas — `const yTicks = 5` written
out twice, plus raw band fractions for labels — and the Progress surface it was adopted on is made entirely of
90–150px cards. Six labels stacked in 78px, reading `0, 2271, 4543, 6814, 9086, 11357`.

Three things now vary where one number used to be hard-coded. `tickIntervalsForHeight(plotPx)` derives the
count (~one gridline per 50px, **capped at 5** so a full-size chart keeps the axis it always had, and a taller
one does not suddenly grow a denser one); `yAxis.ticks` overrides it with a target *label* count; `niceScale()`
snaps the values to 1/2/2.5/5×10ⁿ. All three are exported — the maths is assertable without a DOM, which is
what the playground smoke leans on.

Two decisions inside `niceScale` that are the whole reason it behaves:

- **The band is rounded at a fixed density, not the height-derived one.** Tie them together and a short chart
  pays for its sparse axis in plot area: an 11 357 peak asked for one interval rounds up to 20 000, and the
  bars stop at 57% of an empty plot. Decoupled, every height shares the 0–12 000 band and only the labels thin
  out — which also means a 90px copy of a chart stays comparable with its 300px one.
- **A bound the caller passed is never extended.** `yAxis: { min, max }` is drawn exactly as given and the
  round ticks land *inside* it. Reps' body charts pass a deliberately tight band; rounding 79.7–81.8 out to
  78–82 shows half the movement the chart exists to show. Only bounds b-chart derived itself may move.

Step choice is **smallest-that-fits**, not nearest-to-target — "nearest" picks a 10 000 step for an 11 357 peak
asked for two intervals: exactly two intervals, three quarters of the plot empty. So the count is a target, not
a promise; expect ±1.

Also in the same pass: `showLatestValue` is a top-level option (the bold last-value label previously could only
be suppressed by passing a `realTime` block — opting into a different, canvas-windowed mode to turn off a
label; the old spelling still works and the new one wins); bar charts include **threshold values in their auto
range**, as the line renderer already did, so a goal line above every bar stops being drawn at a negative y and
painted on the card by the `overflow: visible` SVG.

**The threshold-label defect was paint order, and only a screenshot of the real surface found it.** The report
reads as a placement complaint ("the label sits at `x = ml + 4` and overlaps the leftmost bars"), and a halo
shipped first on that reading. The capture showed `cieľ 10000` with a bar running between the `cie` and the
`ľ`: the label was emitted *with* its line, before the bars, so every bar that reached the threshold painted
over its own label — and over the halo with it. `_thresholdSvg` now returns lines and labels **separately**
and they sit on opposite sides of the data: the line behind (it is a level the series is measured against),
the label in front (it is chrome and has to stay readable). The canvas renderer had the same bug and defers
its labels the same way. The halo stays, and now does its job. **The general rule: a "label overlaps X"
report is a z-order question before it is a coordinates question** — and it is invisible in a test that only
asserts the label exists, so two smoke checks assert the DOM order instead.

Default behaviour changes for **every** chart, deliberately: tick values are now rounded and an auto band is
extended to the rounded bound. `yAxis: { nice: false }` restores the raw equal-split axis.

### `b-chart` overlay bars — the target-vs-actual shape (2026-07-29)

Added `ChartOptions.overlay` (bar mode): a category's series are superimposed at full category width instead of
laid out side by side, so a faint "target" bar behind a "done" bar reads as *the shortfall is what still shows*.
Purely additive — omitted or `false` keeps the existing grouped layout. Series paint in array order, so the
background series goes first.

From Reps TASK-083 (a weekly adherence rollup: sessions done against sessions scheduled). The two existing bar
layouts couldn't express it — grouped halves both bars and makes the reader compare two heights, and `stacked`
would sum quantities that are two measurements of the same thing. Per-point `color` still applies, so "met the
target" can also recolour the front bar.

### Caller data re-escaped inside components: `style="…"` and option labels (2026-07-29)

Symbio TASK-291, the follow-up to the `b-tag` fix below. 21 sites across 7 components:
`b-multi-select` (option/chip colour, label, value, aria-label, search value — each block exists **twice**, a
declarative render plus an imperative `insertAdjacentHTML`), `b-kanban` (column/card accent colour),
`b-table` + `b-editable-table` (`c.width`, `c.key`, `c.label`), `b-skeleton` and `b-split-panel` and `b-chart`
(`width`/`height`/`gap`).

**The rule this makes concrete: escaping at the CALL SITE does not protect a component's own template.** A
consumer that correctly writes `color="${escapeHtml(x)}"` gets the value back from `attr()` **already decoded**
by the browser, so re-interpolating it raw re-opens the break-out the consumer just closed — measured on a
stored tag colour. Anything reaching `style="…"` therefore needs `escapeAttr` *here*, not there.

Second trap, specific to lengths: `lengthAttr()` → `coerceCssLength` looks like validation but is not — it adds
`px` to a bare number and otherwise **passes the string through unchanged** (`Birko.Web.Core/src/css/length.ts`),
so `width="100%\" onmouseover=\"…"` reaches the style attribute intact.

Left raw on purpose, verified: clamped/computed numbers (`b-progress` percent, `b-range` fill, `b-file-upload`
progress, `cell-renderers` pct) and `b-color-picker`'s `rgb` (browser-normalised from a native colour input).

Guard: Symbio `tests/ui-e2e/xss-escaping-check.spec.ts` § TASK-291 — asserts **inside** the component's shadow
root (Playwright CSS pierces open roots, which is why a source read missed `b-tag`), and asserts the swatch
keeps its `background:` so escaping-too-hard fails the same test as escaping-too-little.

### `cell.text()` — the missing safe primitive for plain-text columns (2026-07-29)

Added `text(value, fallback = '—')` to `createCellRenderers` (`src/data/cell-renderers.ts`). Purely additive.

Motivated by a consumer sweep (Symbio TASK-286): a column's `render` return value is inserted as **raw
HTML** — `b-table.ts` and `b-data-table.ts` escape only the *default* cell path (`col.render ? col.render(…)
: escapeValue(val)`). Every other renderer here escapes, but plain text had no primitive, so consumers wrote
`render: (v) => v || '—'` purely to supply the em-dash — and thereby *removed* the escaping the default path
had given them. Measured in one consumer: **66 columns**, on exactly the free-text fields that matter
(`notes`, `description`, `email`, driver/guest names). The library shipped the footgun, so the fix belongs
here: `cell.text(v)` is now the shortest correct spelling, and `cell.text(v, t('x.draft'))` covers the
translated-placeholder variant. Empty values render `muted(fallback)`, matching `date`/`number`/`currency`.

### Header content is escaped by default; `headerRender` is the HTML opt-in (2026-09-24)

`TableColumn.label` is inserted with `escapeHtml`, so an ordinary heading built from consumer data is
never an injection point. A header that needs markup (an inline control, an icon) takes
`headerRender?: (column: TableColumn) => string`, whose return value is inserted **raw** — the
header-side counterpart to a cell's `render`, and the same contract: a function is the opt-in, so data
alone can never reach the unescaped path. `<b-data-table>`'s selection column uses it for the "select
all" checkbox. Consumer docs: README/API § "TableColumn — header content".

### Form-associated inputs via ElementInternals (2026-07-29)

STORY-023 / TASK-035. The 15 value-bearing inputs now extend the new **`FormControlComponent`**
(`Birko.Web.Core/src/base/`) and are form-associated custom elements — value in `FormData`, native
constraint validation, `reportValidity()`, `form.reset()`, `<fieldset disabled>`. Convention + the six
rules for converting a control: § "Form-association convention". Consumer docs: README/API
§ "Form participation".

Additive by construction: `el.value` is unchanged on every control and `b-form` still collects values
programmatically (asserted). The controls that previously *compensated* for the gap (Reps' per-page
guards, Presenter's landing-page URL guard) stay correct — they become belt-and-braces again.

The payoff is bigger than "values reach FormData": validity is **borrowed, not reimplemented**. Where the
inner control's `validity` is genuinely about the value, it is mirrored verbatim, so `type="url"`, `min`,
`max`, `step` and `pattern` — previously invisible to any wrapping `<form>` — are now enforced by it.
Where it isn't (formatted display strings in the pickers, an option label in searchable `b-select`, a
typing buffer in `b-tag-input`, never-invalid `type="range"`/`type="color"`), the control opts out and
gets a generic `required` check.

**Borrowed means only what the engine has** (TASK-467). An engine that does not implement an input type falls
back to `type="text"` and has no range validity to lend, so `<b-date-picker native min="…">` enforces nothing
there and reports valid, silently. Measured 2026-12-23: Chrome, Firefox and Safari (27.2, iOS 18.7) implement
`<input type="date">` and enforce `min` / `max`; Playwright's Windows WebKit build (26.5) does not. Left as it is
on purpose: no browser a user runs is affected, a warning would fire only in that test build, and falling back
to the custom picker would change rendering for nobody. Playground `form-assoc-smoke` checks the mirror in every
engine and `min` wherever the engine has a date input, so `webkit-check` excuses nothing. A server still checks
dates it relies on, as with any client-side validation.

Submitted shapes that aren't one plain string: `b-multi-select` / `b-tag-input` → **one entry per value**
under `name` (native `<select multiple>` shape; also non-lossy for values containing a comma, which the
joined `.value` is not); `b-range` range mode → `name-from`/`name-to`; `b-date-range-picker` →
`name-start`/`name-end` (two values in one control has no native analogue, so two ordinary fields beat
inventing a delimiter); `b-color-picker` → base hex, alpha byte dropped; `b-markdown-editor` → the
markdown source. Empty submits **no entry** rather than `""`.

**Toggles converted too** (`b-checkbox`, `b-switch`, `b-radio` — 15 controls total) with native checkbox
semantics: the `value` attribute (default `on`) **only when checked**, absent otherwise, because an
unchecked box must not appear in `FormData` (`bool` model binding reads absence as false, so `name=false`
would bind true). Their `.value` keeps returning `'true'`/`'false'` — a deliberate divergence, safe because
a consumer audit found **every** read path uses `.checked` (`b-form._getFieldValue`, Symbio, gameshow, Reps)
and none reads `.value`. `b-radio` needs no submission coordinator (shared `name`, only the checked member
returns a value) but `required` is unsupported there — it is a group property, and per-element evaluation
would invalidate every unchecked member.

`form.reset()` is baseline-driven rather than value-driven: `captureInitialState()` /
`restoreInitialState()` snapshot markup-declared state at first sync (native semantics — script-assigned
values are ignored on reset), overridden by the toggles (checkedness) and the multi-value controls (their
list), with `resetFormBaseline()` for imperatively-populated controls. The generic value-attribute default
would have silently *unchecked* a `<b-checkbox value="yes" checked>` on reset; confirmed by reverting the
override and watching the new checks fail.

Three traps found by the harness, all silent: `formDisabledCallback` must not write the host's own
`disabled` attribute (an element's disabled state is the union of its own and its ancestors', so that makes
it self-disabled and re-enabling the fieldset never fires the callback again — stuck disabled forever);
`syncFormState()` must run in `onUpdated()` before any early return, because imperative setters re-render
without emitting; and `b-radio`'s sibling-uncheck path re-renders nothing, so it needs its own sync or the
group submits two entries.

**Consumer impact** (audited): Symbio, DraCode, Latent, gameshow, BardStudio and Affiliate have no native
`<form>` at all, so this is inert for them. Reps wraps `b-*` in real forms on 7 pages and relied on the
gap — an invalid control now suppresses the submit event, so its page-level localised messages never
appear; `novalidate` on those forms is the fix (verified) and is a Reps-side decision.

Coverage: new Playground `form-assoc-smoke` harness (97 checks, all 15 controls) + `bare-smoke` 64 and
`backport-smoke` 73 unchanged.

### All 14 chrome controls on `renderField`; danger-text token; editable-table benchmark (2026-07-29)

Closing pass on the form-control family:

- **`b-file-upload` and `b-option-group` migrated too** — the last two hand-rolling `.field`. They had no
  error row at all, so they gained `error` + `required` + `description` + `bare` together. Both are
  div-based, so the ARIA sits on the focusable wrapper (`.dropzone`, `.options[role=radiogroup]`) and
  **without** `label`, since each already carries its own `aria-label` — the duplicate-attribute trap that
  `b-date-range-picker` hit. `has-error` had to paint something or the class would be dead markup: the
  dropzone tints its dashed border; `.options` has no border of its own, so the signal goes on the option
  buttons rather than inventing a box the design uses nowhere else.
  **`grep 'class="field"' src/inputs/*.ts` now returns only `label-hint.ts`** — 14 controls, one owner.
- **New `--b-color-danger-text`**, so error text can clear WCAG AA without recolouring every danger fill,
  border and badge. Defaults to `var(--b-color-danger)` (custom-property substitution is lazy, so a theme
  overriding only the danger colour inherits its own red here). Overridden where measured: dark `#f87171`
  (was 3.03:1), finstat `#b3391a` (2.65:1), inverse `#fca5a5` (2.13:1). All five themes now clear AA for
  label, help row **and** error row. `.required-mark` uses it too.
- **`b-editable-table` stays on raw cells** (TASK-002 decided with numbers). At 500 rows the bare-component
  variant re-renders in ~830 ms vs ~270 ms — 3 000 shadow roots, structural. At 30 rows both are under
  60 ms, so the constraint is the unpaged grid, not the components; if virtualisation lands, re-run the
  harness (`Birko.Web.Playground` → Data → Grid benchmark) at the real visible-row count. The caret risk the
  task was written around does **not** materialise — `b-input`'s `onUpdated` re-assigns an unchanged value,
  which does not move the caret.

### Chrome-owning controls consolidated onto `renderField`; finstat + search-input fixes (2026-07-29)

Manual review of the Playground turned up three things, all now fixed:

1. **`b-search-input` put its query text under the search icon at `size="sm"`/`"lg"`.** `formControlSheet`'s
   size variants set `padding` (the SHORTHAND), which resets the left/right inset the component uses to
   clear its absolutely-positioned icon and clear button — and `:host([size="sm"]) input` (0,1,1) outranks a
   bare `input` (0,0,1). The insets are now re-declared per size. **Watch for this whenever a component
   positions something on top of a native control** — it is a specificity trap, not a one-off.
2. **`b-time` and `b-date-range-picker` had neither `bare` nor `description`** — and neither did `b-range`,
   `b-color-picker` or `b-markdown-editor`. All five still hand-rolled the `.field` chrome, because
   TASK-001's list named only seven controls. Migrated all five onto `renderField`, so the attribute set is
   now uniform across **twelve** controls. *(Superseded by the entry above: `b-file-upload` and
   `b-option-group` were migrated too, so it is 14 and nothing hand-rolls `.field` any more.)*
3. **finstat's `--b-text-secondary` was below WCAG AA** (3.77:1 on `--b-bg-secondary`). Darkened
   `#807a7a` → `#6e6868`, the smallest step in the same warm grey that clears 4.5:1 on all three surface
   tokens. A deliberate deviation from the brand palette, taken because the token carries the field label
   and the help row. All five themes now pass AA for both.

Migrating the five also exposed two ARIA bugs the harness caught immediately: `b-date-range-picker`'s
endpoints already carry their own `aria-label` ("Start date" / "End date"), so also passing the field label
emitted a **duplicate `aria-label`** (first one wins) — `fieldAria` is no longer given `label` there; and
**`b-color-picker` in `swatch-only` mode had no ARIA at all**, because the field's ARIA lived on the `.hex`
box that mode omits — it now goes on the swatch instead.

### `description` — a visible help-text row on the form controls (2026-07-29)

`hint` only ever rendered as a tooltip behind a `?` icon, so there was no way to put a value or constraint
on screen under a control. Consumers worked around it with their own sibling element — which
`aria-describedby` **cannot reach**, because the real control is in shadow DOM, so a screen reader never
announced it as that field's description. (Reps' `progress-page` does exactly this with a local `.hint`
span; that can now move onto the component.)

New `description` attribute on the seven `renderField` controls (`b-input`, `b-select`, `b-textarea`,
`b-multi-select`, `b-tag-input`, `b-date-picker`, `b-datetime-picker`) plus a `description` key on
`b-form`'s `FormField`. New `renderHelp(uid, description)` helper mirrors `renderError` and mints
`${uid}-help`, which `fieldAria` adds to `aria-describedby`; `.field .help` sits beside `.field .error` in
`@sheet formField`, same footprint, muted instead of red. Convention + the naming rationale:
§ "`hint` vs `description`".

Named `description` rather than `help` (too easily confused with `hint` in review) or a `hint-display` mode
(a field could then never carry both a standing constraint and a tooltip explainer). Additive and opt-in per
instance, so no existing layout moves — and `bare`, the dense-inline mode, drops the row entirely.

Colour: `--b-text-secondary` at `--b-text-xs` — same footprint as `.error` so a field's height does not
jump when an error appears beside it. `--b-text-muted` was measured and rejected (below AA in light / neon /
finstat).

Coverage: Playground `description-smoke` harness (90 checks — all 14 render the row and reference it,
none references it when absent, error+description describe both ids in the right order with both resolving,
`hint` and `description` coexist, markup is escaped, `bare` drops the row and falls back to `title` with the
error winning, the attribute is reactive, `b-form`'s schema key drives it, and the row is muted rather than
the error colour). Verified visually in the gallery too.

### `bare` attribute on the form controls (2026-07-28)

STORY-001 / TASK-001. `bare` strips the `.field` wrapper, the label row and the error row from
`b-input`, `b-select` (native + searchable), `b-multi-select`, `b-textarea`, `b-tag-input`,
`b-date-picker` and `b-datetime-picker` — for toolbars / table cells where the stacked chrome and its
flex gap add unwanted vertical space. Additive: unset means today's rendering, verified by the harness.
`b-search-input` was found to have **no** `.field` chrome at all (only `.search-wrap`, for icon and
clear-button positioning) so it is already bare and deliberately takes no attribute.

New shared **`renderField()`** in `src/inputs/label-hint.ts` owns the wrapper/label/error decision for
the whole library, so the seven components no longer each hand-roll it — and everything belonging to
the *control* (a `<datalist>`, a `.dropdown` / `.dp-panel` popover, a `.combo` / `.container` wrapper)
stays inside it, because popovers are resolved by selector and positioned against their trigger.

The non-obvious part is accessibility: dropping the chrome drops the `<label>` that named the control
**and** the error span `aria-describedby` pointed at. So `fieldAria()` gained `bare` + `label` and
rebuilds both from attributes — `aria-label` from `label`, and the message as `title` rather than a
dangling `aria-describedby`. A bare control still announces its error state (and keeps its `has-error`
border); it just has nowhere to print the message. Chromed mode is untouched — no `aria-label`, no
`title`, still linked to the error span.

Coverage: new Playground `bare-smoke` harness (64 checks — default chrome, bare stripping, error/ARIA
surfacing, `aria-label` fallback, attribute reactivity, value round-trip, datalist and popover
survival, and that bare is measurably shorter than chromed). `Birko.Web.Components` ships no unit
runner, so this runs in a real browser via `Birko.Web.Playground`'s `verify.mjs` (`?smoke=1`).

### b-data-table auto-detects the server-paged envelope (page-2-empty footgun) (2026-07-20)

`b-data-table` had two paging modes gated only by the `flatArray` config flag (`true` → client-side slicing; `false` → server page/pageSize + refetch), and `base-crud-page` defaults `flatArray = true`. When a consumer's endpoint is actually **server-paged** (returns a CAPPED `{ items, totalCount, page, pageSize }` envelope), the client default sliced that already-capped page again → **page 2+ rendered empty and no `page=2` request ever fired** — silent and easy to ship. Fix: `load()` now resolves an effective mode per response into a sticky `_serverPaged` flag. A bare array is client-paged; a `{ items, totalCount }` envelope is server-paged; a **capped** envelope (`items.length < totalCount`) auto-flips even a mis-set `flatArray:true` default to server mode (detection wins over the default). `flatArray` is now a tri-state escape hatch: `true` forces client (but a capped envelope still flips), `false` forces server, unset = auto. `_getPageData()` and the page-change / page-size-change handlers now key off `_serverPaged` (never re-slice a server page). Only currently-broken (capped) tables change behavior — bare-array and full-envelope tables are untouched, so no working list regresses. **Not fixed (consumer concern):** list SORT — server paging shows the server's order, so lists must sort newest-first for a freshly-created row to land on page 1 (the `base-crud-page` `flatArray` doc was updated to say so). Regression coverage in the Playground `backport-smoke` harness (`Prompt2(a)…(d)` + `(a2)`). Reported from Symbio `docs/birko-framework-fix-prompts.md`.

### b-pagination: bind clicks on the b-button host, not an inner `<button>` (dead-controls fix) (2026-07-20)

`b-pagination.onUpdated` wired its click handler via `btn.querySelector('button')`, but `b-button` renders its `<button>` in its **shadow root**, so that light-DOM query returned `null` and the listener was never attached — **every prev / next / numbered control was inert for all consumers**. `b-button` is designed for host-level clicks (`:host([disabled]) { pointer-events: none; }`, composed click bubbles to the host), so the handler now binds on the `<b-button>` **host** and guards on the host's `disabled` attribute. Audited the package for the same anti-pattern (`querySelector('button'|'input'|…)` reaching into a child custom element's shadow) — none other found (`b-data-table` and `b-form` deliberately use `child.shadowRoot.querySelector` / `(el.shadowRoot ?? el)`). Regression coverage in the Playground `backport-smoke` harness (`Prompt1 …`: real host clicks emit `page-change`; disabled controls emit nothing). Reported from Symbio `docs/birko-framework-fix-prompts.md`.

### b-confirm-dialog: escape message/title by default (stored-XSS fix) (2026-07-19)

`b-confirm-dialog` interpolated its caller-supplied `message`/`title` straight into `innerHTML`, so a confirm built from user data (e.g. a tenant member's username in a "remove {name}?" prompt) was a **stored/reflected-XSS sink** — inconsistent with the sibling `alert`/`prompt` dialog helpers, which write their body via `textContent`. Both now render as **text by default** via `escapeHtml` (from `dom-utils.ts`). Intentional markup is an explicit opt-in: the `message-html` boolean attribute on the component, surfaced as `allowHtml?: boolean` on `ConfirmOptions` for the `confirm()`/`confirmDelete()` dialog helpers. `confirm()`/`confirmDelete()` are safe by default with **no caller change required** (audited all callers across this repo + `../Consumers/*` — none passed HTML). Regression coverage in the Playground `backport-smoke` harness (`STORY-065 …`): the `<img src=x onerror=…>` payload renders as literal text (no `<img>` node, `onerror` never fires), and the `message-html` opt-in still renders real markup. Reported from Symbio `STORY-065` / `TASK-208`.
