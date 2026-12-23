# Birko.Web

Source-only frontend libraries for Birko apps, consumed through esbuild aliases (no npm package):

| Package | Path |
|---|---|
| `birko-web-core` | [Birko.Web.Core](Birko.Web.Core/) — HTTP, SSE, i18n, router, state, storage, `BaseComponent` |
| `birko-web-components` | [Birko.Web.Components](Birko.Web.Components/) — the `b-*` web components, `tokens.css` |
| `birko-web-shell` | [Birko.Web.Shell](Birko.Web.Shell/) — app shell |
| `birko-web-testing` | [Birko.Web.Testing](Birko.Web.Testing/) — test helpers |

## Versions

The repo is versioned **as a whole** with git tags `vMAJOR.MINOR.PATCH` on `main` — one tag covers all four packages.
Consumers pin a version by checking out the tag (`git checkout v0.1.0`, or a CI checkout `ref: v0.1.0`); nothing is
packaged or published. What each version changed is in [CHANGELOG.md](CHANGELOG.md).

**What a number means.** A *breaking change* is one that can break a consumer's build or behaviour without the
consumer changing anything: a removed or changed export (function, class, type, method signature), a custom
element's attribute, event, slot or part renamed / removed / changed in meaning, a `--b-*` token in `tokens.css`
renamed or removed, or a `bwc.*` / `common.*` i18n key renamed.

| | Before 1.0 (now) | From 1.0 |
|---|---|---|
| Breaking change | **MINOR** (`0.1.x` → `0.2.0`) | MAJOR |
| New feature, additive | PATCH | MINOR |
| Fix | PATCH | PATCH |

So before 1.0 **a MINOR bump always means "read the migration in CHANGELOG.md"**, and moving between PATCH versions of
the same MINOR is safe. A breaking entry in the changelog is marked **BREAKING** and carries its migration.

**When a tag is made.** Every push to `main` that changes shipped code gets a tag — one tag per push, covering every
task in it (tasks are batched by push, not tagged one by one). A push that only touches docs or tests needs none. A
breaking change is never left on `main` untagged. `package.json` `version` fields follow the tag.

**Upgrading as a consumer:** read the CHANGELOG entries between your tag and the new one, then move the pin.

## Checks

CI ([`build-and-test`](.github/workflows/build-and-test.yml), every push and pull request to `main`; TASK-674) runs these
jobs. The same commands work locally:

1. **typecheck:** each library under its own strict `tsconfig.json`, with TypeScript pinned at 5.6.3:
   ```sh
   npx -p typescript@5.6.3 tsc -p Birko.Web.Core/tsconfig.json        # and .Components, .Shell
   # Birko.Web.Testing imports its optional peers, so install them first (types only, nothing saved):
   cd Birko.Web.Testing && PUPPETEER_SKIP_DOWNLOAD=true npm install --no-save --no-package-lock \
     typescript@5.6.3 @types/node@22.20.7 puppeteer@25.19.0 @playwright/test@1.65.1 && npx tsc -p tsconfig.json
   ```
2. **playground:** the [Playground](https://github.com/Birko-Framework/Birko.Web.Playground) (a consumer of every
   subpath) bundled against this checkout, then its subpath and component harnesses. From its folder, with this repo at
   `Birko/Web` beside it or `BIRKO_WEB_SRC` pointing here (`BIRKO_SRC` is MSBuild's and names the Framework
   checkout; a JS build finds the Web bucket beside it, Birko TASK-468):
   ```sh
   npm ci && node build.js && node entry-points-check.mjs && node verify.mjs
   ```
3. **unit:** the pure-logic unit tests, `*.test.ts` beside the code they test, on Node's own runner (`node --test` and
   `node:assert`; Node 24, which strips the types itself). Nothing to install: Birko.Web has no dependencies, and
   [`test/resolve-ts.mjs`](test/resolve-ts.mjs) maps the libraries' `./x.js` imports to `./x.ts` (Birko TASK-052):
   ```sh
   npm test
   # Type-check the tests too (they need Node's types, which the libraries do not depend on):
   npm install --no-save --no-package-lock typescript@5.6.3 @types/node@22.20.7 && npx tsc -p test/tsconfig.json
   ```
   **What belongs here:** code that runs without a DOM: Core's `http`, `i18n`, `state`, `router`, `diff`, `css`,
   `storage`, `pwa`, and Shell's `modules` and `commands`. A component, anything built on `BaseComponent`, and
   IndexedDB code (`offline`'s `MirrorStore`, the action queue) stay in the Playground's browser harnesses above,
   which run them in a real engine. Node runs class fields with define semantics where the libraries compile with
   `useDefineForClassFields: false`; that only differs for a field a base class also sets, which is the components'
   pattern, so it is one more reason they stay in the browser.

[`token-parity`](.github/workflows/token-parity.yml) checks that the generated CSS matches `tokens.json`. The
Playground's other browser checks (`keyboard-check`, `device-fix-check`, …) stay local gates for now; see TASK-1030.
