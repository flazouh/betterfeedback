# Native UI Generation Evidence - 2026-06-11

## Scope

This evidence covers the native host UI generation plan for the first proof path:

- Next.js App Router example with root shadcn-style primitives.
- CLI profile detection for a package-local workspace UI fixture.
- Additive upgrade behavior for an existing edited install.
- Browser proof for Bug Reports and Feature Requests boards, board switching, kanban triage, user feedback, moderator actions, and typed setup failures.
- Private report proof for author-only user views plus moderator triage.

## Evidence

- Branch: `feat/native-ui-profile`
- Commits:
  - `501843b feat(cli): detect host ui profiles`
  - `6728faf feat(cli): persist ui profile metadata`
  - `3174f8b feat(cli): render native shadcn imports`
  - `9c107a8 feat(cli): guide native ui setup`
  - `8552cc5 fix(core): resolve feedback notification preferences by item`
  - `b435384 test(cli): prove native ui example flow`
  - `3d4143f fix(types): require notification preference targets`
  - `8f4e46f fix(cli): harden native UI generation`

## What Passed

```bash
bun run check
```

Result: `300 pass`, `0 fail`, package builds, publint, and example builds all passed.

```bash
bun run test:browser
```

Result: `8 passed` across Chromium desktop and mobile Chrome projects.

```bash
bun run test:browser:private-reports
```

Result: `6 passed` across Chromium desktop and mobile Chrome projects.

```bash
git diff --check
```

Result: passed.

## Native UI Proof

The Next Prisma shadcn example now keeps BetterFeedback surfaces app-owned while importing the host app's real shadcn-compatible primitives:

- `betterfeedback/components/feedback-widget.tsx`
- `betterfeedback/components/kanban-board.tsx`
- `betterfeedback/components/moderation-panel.tsx`

The example exposes two default boards:

- `bug-reports`
- `feature-requests`

The browser proof verifies:

- Widget defaults to Bug Reports.
- Kanban defaults to Bug Reports.
- Kanban switches to Feature Requests and back.
- Kanban moves a submitted item into Shipped and verifies the item changes columns.
- User feedback submit, upvote, downvote, clear vote, comment, attachment-disabled error, and notification preference flows work.
- Moderation refresh, status change, lock/unlock, hide/show, duplicate marking, merge, and soft delete work.
- Auth-required, permission-denied, and rate-limited states are scoped to the user widget.
- Page sections do not overlap on desktop or mobile.

The private report browser proof verifies:

- Normal users see their own private reports and not another author's report.
- Voting-disabled presentation, comments, attachments, storage access, lock state, and moderator triage work.
- Moderator triage sees reports across authors while the author view remains private.

## Workspace Fixture Proof

`packages/cli/test-fixtures/native-ui-workspace` models a package-local UI setup:

- app package owns `components.json`
- UI package exports `Button`, `Card`, `Badge`, and `cn`
- app CSS lives outside the repo root

`packages/cli/src/ui-profile.test.ts` verifies the CLI resolves imports such as `@fixture/ui/button`, validates package export targets, supports `pnpm-workspace.yaml`, and records package/CSS fingerprints without depending on Next App Router paths.

## Frictions Found

The proof surfaced product-grade integration frictions:

- Generated titles used shadcn-style `CardTitle`, which may be a `div`; generated surfaces now set semantic heading roles explicitly.
- Feedback-level notification preferences without a board slug were resolved through the route's legacy default board. Core now resolves feedback preferences by feedback id, so non-default boards work without callers passing redundant board slugs.
- Native UI detection could mark a primitive native when the package export target was missing or did not export the subcomponents the generated surfaces use; profile detection now validates export targets and required exported names.
- Generated visible controls still used raw input/select elements in places; widget, kanban, and moderation now use generated Input, Textarea, and Select primitives when host primitives are unavailable.
- Board switching could briefly render stale board-scoped feedback under the newly selected board; generated surfaces now gate board-scoped content until the loaded board matches the selected board.
- Root generation from a package-local shadcn config could emit imports that only resolve inside the package; manifest generation now falls back with a warning unless BetterFeedback runs from the package root.
- Existing customized UI needed a concrete additive adoption path; upgrade now reports and writes native UI candidate files outside edited component paths.

## Upgrade Behavior

The example was upgraded with:

```bash
bun packages/cli/src/index.ts upgrade examples/next-prisma-shadcn --apply --json
```

The upgrade created missing additive files and preserved existing edited files. The dry-run install smoke verifies:

- `wouldCreate: []`
- `manifestUpdated: false`
- native `uiProfile` state is current
- edited app-owned files remain reported instead of overwritten
- private report customized UI reports `nativeUiCandidates` under `.betterfeedback/native-ui-candidates/`

## Remaining Boundaries

- Drag-and-drop kanban is still out of scope.
- Non-Next server adapters remain future install paths, with `@betterfeedback/http` and prior Luminar HTTP evidence preserving the framework-neutral boundary.
- Existing installs with customized UI still require a reviewed app-owned diff to merge native imports; upgrades write candidates but do not overwrite those components.
