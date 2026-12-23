# Birko.Web — repo rules

Each package has its own CLAUDE.md (`Birko.Web.Core/`, `.Components/`, `.Shell/`, `.Testing/`). This file holds the
rules for the repo as a whole.

## Versioning — tag every push of shipped code

Consumers (FlowerFurStudio CI, others) build against a **tag**, not `main`. Scheme and meaning: [README.md § Versions](README.md#versions).

- When you push `main` with a change to shipped code (anything under a package's `src/`, `css/`, `locales/`, or its
  `package.json` exports), also: decide the bump (pre-1.0: **breaking → MINOR, anything else → PATCH**), add a
  `## vX.Y.Z — date` entry at the top of [CHANGELOG.md](CHANGELOG.md) listing the tasks in the push (mark a breaking
  one **BREAKING** with its migration), set the four `package.json` `version` fields to match, commit, then
  `git tag -a vX.Y.Z -m "vX.Y.Z"` and `git push origin main vX.Y.Z`.
- One tag per push, covering every task in it. Docs- or tests-only pushes need no tag.
- Never move or delete a pushed tag — a consumer's CI may be pinned to it. A mistake gets a new PATCH.

## CI — what a push is checked against

`build-and-test` (TASK-674) type-checks all four libraries and bundles the Playground against the pushed commit, then
runs its `entry-points-check` and `verify.mjs`, and runs the unit tests (`npm test`, TASK-052). Commands to run the same
locally: [README.md § Checks](README.md#checks).

**Unit tests** are `*.test.ts` beside the code, on `node --test` + `node:assert` (no dependencies: the repo has none, on
the user's decision, FEATURE-011 D5). Only code that runs without a DOM goes there; components and IndexedDB code are
tested in the Playground's browser harnesses. A fix to Core or Shell logic ships its regression test there, next to the code.
A red `build-and-test` blocks the tag. The Playground's `keyboard-check`, `device-fix-check` and the other trusted-input
checks are not in CI yet (TASK-1030), so run the ones a change touches before pushing.
