---
title: "feat: Native host UI generation"
type: feat
status: completed
date: 2026-06-11
origin: docs/brainstorms/2026-06-07-betterfeedback-requirements.md
parent: docs/plans/2026-06-07-003-feat-betterfeedback-product-surfaces-plan.md
---

# feat: Native host UI generation

## Summary

This plan turns BetterFeedback's generated UI from "fallback first, adapt manually" into "host-native first, fallback only when intentional." The CLI should detect the host app's UI system, persist a reviewable UI integration profile, generate BetterFeedback components against that profile, and make doctor/prompts prove whether the installed UI actually belongs to the app.

---

## Problem Frame

The Luminar trial exposed a product leak: BetterFeedback could run inside the app, but the board UI had to be manually adapted to Luminar's existing components and shell conventions. That contradicts the app-native ownership promise in the origin requirements: generated UI should reuse the host app's setup when detected and remain app-owned after generation.

---

## Requirements

- R1. Fresh installs must prefer detected host UI primitives over generated fallback primitives when the host app exposes a usable shadcn-style or compatible component system.
- R2. The CLI must create a structured UI integration profile that records detected `components.json`, aliases, workspace package roots, import candidates, primitive capabilities, CSS/theme sources, dark-mode/font hints, host-shell context, profile-source fingerprints, and confidence/warning details.
- R3. Generated widget, kanban board with board switcher, and moderation panel files must render through the selected UI profile rather than hardcoded fallback imports.
- R4. Fallback UI remains available, but it must be explicit, doctor-visible, and used only when native primitives are missing, incomplete, or deliberately requested through a recorded fallback request path.
- R5. Upgrade behavior must stay additive: existing app-owned generated components are never silently rewritten, and native UI adoption for existing installs is surfaced through dry-run output, prompts, reviewable new metadata, and candidate files outside the edited component paths.
- R6. Doctor must report not only whether shadcn files exist, but whether the BetterFeedback install is using the intended native UI profile, whether that profile is stale, whether native fit has been verified, or whether fallback was intentional.
- R7. Generated setup prompts must give app agents exact glue instructions: imports to use, files to inspect, route shell expectations, CSS/theme source, fallback status, and the final doctor command.
- R8. The first tested proof path remains Next.js App Router, React, shadcn-style UI, Prisma, Postgres, and Bun, while the profile abstraction must not block Luminar-style monorepos or framework-neutral HTTP installs.

**Origin actors:** A1 app developer, A2 app user, A3 app admin/moderator, A5 AI coding agent.
**Origin flows:** F1 install and finish setup, F4 upgrade an existing install.
**Origin acceptance examples:** AE12 edited generated UI is not overwritten, AE14 headless state parity under generated UI.

---

## Scope Boundaries

### Deferred for later

- GitHub issue linking, background-agent triage, changelog generation, and hosted feedback services remain future feature units.
- Fully generated-and-tested TanStack Start, NestJS, Hono/Elysia, Drizzle, and tRPC adapters remain outside this plan, although the UI profile should not hardcode Next-only assumptions.
- Arbitrary visual redesign by AI is outside this plan. The generator may use detected primitives and tokens, but it should not attempt unbounded aesthetic inference.
- Drag-and-drop kanban behavior, rich roadmap voting analytics, and advanced moderation flows stay in the product-surfaces roadmap unless already present in generated surfaces.
- New feature-unit taxonomy and `installedFeatureNames()` semantics are outside this plan. Native UI state should be stored as backward-compatible core manifest metadata unless implementation proves the existing feature-unit contract cannot represent the work.

### Outside this product's identity

- BetterFeedback should not become a hosted UI kit or component marketplace.
- Luminar/Godmode styling is not the definition of native UI. It is the fallback reference only when the host app has no usable component system.

---

## Context & Research

### Relevant Code and Patterns

- `packages/cli/src/doctor.ts` already detects workspace packages, `components.json`, shadcn aliases, CSS variables, icon library, Tailwind CSS path, TypeScript aliases, and local `Button`, `Card`, `Badge`, and `cn` files.
- `packages/cli/src/manifest.ts` owns generated file bodies, setup prompts, manifest hashes, `writeInitialManifest`, and `upgradeManifest`; it is currently where fallback UI imports and generated React surfaces live.
- `packages/cli/src/feature-units.ts` defines the additive feature-unit contract that future installable capabilities must follow.
- `packages/react/src/hooks.tsx`, `packages/react/src/client.ts`, and `packages/react/src/components.tsx` are the headless/runtime layer; native UI generation should consume these APIs rather than changing core behavior.
- `examples/next-prisma-shadcn/components.json`, `examples/next-prisma-shadcn/components/ui/*`, and `examples/next-prisma-shadcn/lib/utils.ts` are the canonical root-level shadcn fixture.
- `docs/release-evidence/luminar-http-worktree-2026-06-11.md` records the monorepo/non-Next trial that proved root-level assumptions are not enough.

### Institutional Learnings

- `README.md` and the origin requirements define app-native ownership as a core moat: code, database artifacts, routes, adapters, prompts, UI, data, and upgrades live in the host app.
- `docs/architecture/feature-units.md` requires every new installable capability to declare generated files, prompts, doctor checks, docs, tests, and an additive upgrade policy.
- `docs/upgrades.md` and current manifest behavior require upgrades to create missing files without overwriting app-owned edits.
- Prior plans already cover generated shadcn UI at a high level; this plan narrows that work into the missing product-grade native generation layer.

### External References

- shadcn `components.json` documents the aliases and Tailwind fields that generated code should respect: https://ui.shadcn.com/docs/components-json
- shadcn monorepo guidance documents workspace-aware aliasing and package-local UI setup: https://ui.shadcn.com/docs/monorepo
- Tailwind theme variables document the CSS-variable model that native/fallback styling should align with: https://tailwindcss.com/docs/theme

---

## Key Technical Decisions

- Introduce a reusable UI integration profile: doctor detection should be refactored into a data-producing layer that init, generation, prompts, and doctor checks can all consume.
- Treat native UI as a generation strategy, not a post-generation suggestion: generated files should import host primitives when confidence is high enough.
- Keep fallback UI explicit and inspectable: fallback files can still be generated, but the manifest/doctor output must say whether fallback was requested, selected because detection was incomplete, or selected for a specific missing primitive.
- Separate `profile_detected` from `native_fit_verified`: a detected native profile is not shippable as native fit until generated imports and host app checks prove the selected primitives compile and render in context.
- Treat profile metadata as a snapshot with lifecycle: doctor/status must recompute the current profile and mark stored metadata stale when source config, aliases, CSS/theme files, package exports, or selected primitives change.
- Keep UI generation separate from headless behavior: `@betterfeedback/react` remains the state and interaction source; the CLI owns host-native rendering decisions.
- Do not hardcode Luminar paths into product generation: use Luminar-shaped fixtures to prove workspace/package detection, but keep production behavior profile-driven.
- Prefer additive adoption for existing installs: native regeneration should appear as a dry-run proposal, reviewable candidate files, or new metadata, not an automatic overwrite of edited components.

---

## Open Questions

### Resolved During Planning

- Should BetterFeedback accept manual UI adaptation as normal setup? No. Manual adaptation is useful evidence, but the product promise requires generated native adaptation when the host UI system is discoverable.
- Should the fallback components remain? Yes. They are the safety net for apps without shadcn-compatible primitives, but they should no longer be the default when native UI is detected.
- Should this become a broad framework expansion plan? No. The plan focuses on UI profile/generation and keeps non-Next server adapter expansion separate.
- Should this add a new native UI feature name? No for this plan. Store profile/adoption state as backward-compatible core manifest metadata unless implementation uncovers a hard contract limitation.

### Deferred to Implementation

- The exact UI profile schema should be settled while refactoring `doctor.ts`, using Effect schemas where the surrounding CLI code already uses them.
- The confidence threshold between "native", "native with warnings", and "fallback" should be tuned against real fixtures.
- The first primitive capability matrix should be tuned while implementing the renderer, but it must cover every primitive a generated surface uses before that surface can be marked native.

---

## Output Structure

    packages/cli/src/
      ui-profile.ts
      ui-profile.test.ts
      generators/
        react-shadcn/
          primitive-contract.ts
          ui-renderer.ts
          ui-renderer.test.ts
    packages/cli/test-fixtures/
      native-ui-workspace/
    .betterfeedback/
      native-ui-candidates/
        betterfeedback/components/*.tsx
    docs/plans/
      2026-06-11-001-feat-native-host-ui-generation-plan.md

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

```mermaid
flowchart TB
    A["Host app workspace"] --> B["UI profile detection"]
    B --> C{"Confidence"}
    C -->|native| D["Native shadcn-compatible generation"]
    C -->|native-with-warnings| E["Native generation with verified local fallbacks"]
    C -->|fallback| F["Generated fallback primitives"]
    D --> G["App-owned BetterFeedback components"]
    E --> G
    F --> G
    B --> H["Manifest UI profile metadata"]
    H --> I["Doctor native-fit checks"]
    H --> J["Agent setup prompts"]
    G --> I
```

## Implementation Units

```mermaid
flowchart TB
    U1["U1 UI profile detection"] --> U2["U2 Manifest and feature unit"]
    U1 --> U3["U3 Native UI renderer"]
    U2 --> U3
    U1 --> U4["U4 Prompts and doctor fit"]
    U2 --> U4
    U3 --> U5["U5 Fixtures and examples"]
    U4 --> U5
    U5 --> U6["U6 Docs and release evidence"]
```

### U1. UI Profile Detection

**Goal:** Extract host UI discovery into a reusable profile that can drive generation, prompts, and doctor checks.

**Requirements:** R1, R2, R4, R6, R8

**Dependencies:** None

**Files:**
- Create: `packages/cli/src/ui-profile.ts`
- Test: `packages/cli/src/ui-profile.test.ts`
- Modify: `packages/cli/src/doctor.ts`
- Test: `packages/cli/src/doctor.test.ts`

**Approach:**
- Move reusable pieces of `shadcnChecks` into a `detectUiProfile` style module that returns structured data plus doctor-ready warnings.
- Preserve existing doctor labels while adding native-fit detail that downstream code can use without reparsing human-readable check output.
- Detect root-level and workspace package-local `components.json`, `aliases.ui`, `aliases.components`, `aliases.utils`, Tailwind CSS path, CSS variable mode, icon library, primitive files, and TypeScript alias resolution.
- Add package-export/import candidates for monorepos where UI primitives are exposed through a workspace package instead of only path aliases.
- Capture a top-level `strategy` value such as `native`, `native-with-warnings`, or `fallback`, with a human-readable reason.
- Record `requestedFallback` when the user deliberately chooses fallback despite detected native primitives.
- Record profile-source fingerprints for `components.json`, `tsconfig.json` or `jsconfig.json`, CSS/theme files, package export metadata, and selected primitive files so doctor/status can detect stale profile metadata later.
- Record host-shell context as structured hints: candidate route/layout files, app shell wrappers, CSS entrypoints, and mounting expectations. Shell hints guide prompts and verification, but they must not make the generator hardcode a framework-specific route shape.
- Produce a primitive capability matrix for every generated surface. The first pass must include required symbols/subcomponents, variant or size props, event/value APIs, client-boundary expectations, and fallback eligibility for primitives such as `Button`, `Card`, `Badge`, `DropdownMenu`, `Input`, `Textarea`, `Select`, and `cn`.

**Execution note:** Characterization-first. Preserve current doctor tests before moving logic, then add profile-specific assertions.

**Patterns to follow:**
- `packages/cli/src/doctor.ts` for existing workspace and shadcn detection.
- `packages/cli/src/feature-units.ts` for typed additive metadata style.

**Test scenarios:**
- Happy path: root `components.json` with valid aliases and primitive files returns `strategy: native` and import candidates for `Button`, `Card`, `Badge`, and `cn`.
- Happy path: package-local `packages/extension/components.json` resolves primitive files through workspace-aware aliases.
- Integration: a Luminar-shaped fixture with UI exported from a workspace package returns package import candidates instead of falling back to generated primitives.
- Integration: a framework-neutral HTTP fixture proves profile detection and prompt output do not require Next App Router files.
- Edge case: `components.json` exists but aliases are incomplete; profile returns `native-with-warnings` and doctor keeps warnings actionable.
- Edge case: a primitive file exists but is missing a required symbol, subcomponent, variant, event API, or client boundary; profile records that primitive as non-native rather than marking the whole surface native.
- Edge case: no compatible component system exists; profile returns `fallback` with a clear fallback reason.
- Edge case: the user requests fallback explicitly; profile records intentional fallback separately from detection failure.
- Error path: malformed `components.json` does not crash init/doctor and reports a warning or failure consistent with current behavior.

**Verification:**
- Doctor behavior remains backward-compatible, and profile data can be consumed by generation without reading doctor text.

### U2. Manifest And Feature Unit Metadata

**Goal:** Persist enough UI generation metadata to make native/fallback state reviewable and upgrade-safe.

**Requirements:** R2, R4, R5, R6, R7

**Dependencies:** U1

**Files:**
- Modify: `packages/cli/src/manifest.ts`
- Modify: `packages/cli/src/index.ts`
- Modify: `packages/cli/src/feature-units.ts`
- Test: `packages/cli/src/manifest.test.ts`
- Test: `packages/cli/src/feature-units.test.ts`
- Test: `packages/cli/src/index.test.ts`

**Approach:**
- Extend `.betterfeedback/manifest.json` with UI profile metadata in a backward-compatible way.
- Record whether generated UI used native primitives, native-with-warnings, or fallback, plus selected import candidates, primitive-level strategies, fallback reason, requested-fallback state, source fingerprints, and verification status.
- Keep native UI generation inside the existing core feedback feature-unit identity for this plan. Update `packages/cli/src/feature-units.ts` only if the core unit inventory, docs list, or tests list must stay aligned; do not introduce a new feature name or change `installedFeatureNames()` semantics here.
- Ensure `upgradeManifest` can backfill missing UI metadata without rewriting app-owned component files.
- Add dry-run and JSON output that makes native adoption explicit when an existing install can adopt a detected profile but has edited components.
- Add a deterministic reviewable adoption path for existing installs: write candidate native UI files outside the edited component paths, record a pending native-ui adoption state in manifest metadata, and let doctor verify candidates without touching existing app-owned files.
- Boundary: U2 owns manifest schema/backfill, feature-unit inventory alignment, and upgrade/status machine-readable output. U3 owns renderer extraction and the minimal manifest call site needed to use a selected profile. U4 owns prompt and doctor rendering.

**Execution note:** Treat old manifests as fixtures; prove migration/backfill paths before changing fresh-init expectations.

**Patterns to follow:**
- `mergeGeneratedFiles` and hash backfill behavior in `packages/cli/src/manifest.ts`.
- Additive contract in `docs/architecture/feature-units.md`.

**Test scenarios:**
- Happy path: fresh native install writes manifest UI profile metadata and generated file hashes.
- Edge case: older manifest without UI profile remains readable and backfills metadata on status/upgrade without destructive writes.
- Integration: `upgrade --json` reports native UI adoption opportunities and pending candidate-file paths without overwriting edited `betterfeedback/components/*`.
- Integration: stale profile-source fingerprints make status/doctor report stale UI metadata before upgrade uses it.
- Error path: unsupported manifest versions still fail without attempting UI profile migration.
- Regression: `installedFeatureNames()` remains stable for this plan.

**Verification:**
- Existing installs can upgrade safely, and native/fallback UI state is visible in machine-readable output.

### U3. Native UI Renderer

**Goal:** Generate BetterFeedback React surfaces using the selected UI profile instead of hardcoded fallback imports.

**Requirements:** R1, R3, R4, R8

**Dependencies:** U1, U2

**Files:**
- Create: `packages/cli/src/generators/react-shadcn/primitive-contract.ts`
- Create: `packages/cli/src/generators/react-shadcn/ui-renderer.ts`
- Test: `packages/cli/src/generators/react-shadcn/ui-renderer.test.ts`
- Modify: `packages/cli/src/manifest.ts`
- Test: `packages/cli/src/manifest.test.ts`

**Approach:**
- Move generated widget, kanban board with board switcher, moderation panel, and fallback primitive decisions behind a renderer that receives a UI profile.
- Generate native imports for supported primitives when the profile is native or native-with-warnings.
- Generate fallback primitive files only when the profile strategy is fallback, fallback was explicitly requested, or a specific primitive has no trustworthy native candidate.
- Enforce a no-manual-adaptation invariant: for every primitive a generated surface uses, the renderer must emit a verified native import or a BetterFeedback-owned local fallback recorded in manifest/doctor. Prompts may explain the decision, but prompts must not be the mechanism that makes generated UI compile.
- Use primitive-level strategy values such as `native`, `local-fallback`, `intentional-fallback`, and `unsupported`. The top-level profile can be `native-with-warnings` only when every generated primitive has a concrete emitted implementation.
- For missing dropdown/select primitives, default to an explicit local fallback control that inherits host tokens where possible, and record the primitive-level fallback in manifest, doctor, and prompts.
- Keep the generated components app-owned, readable, and free of hidden runtime reflection.
- Keep styling token-based and compatible with the host CSS path rather than copying Luminar fallback CSS into native installs.

**Technical design:**

```text
UI profile
  strategy: native | native-with-warnings | fallback
  imports: Button/Card/Badge/DropdownMenu/Input/Textarea/Select/cn candidates
  primitive strategy: native | local-fallback | intentional-fallback | unsupported
  style hints: css path, css variables, dark mode, font hints
        |
        v
Renderer selects primitive map
        |
        +-- native component imports
        +-- fallback component imports
        |
        v
Generated app-owned UI files
```

**Patterns to follow:**
- Existing generated component bodies in `packages/cli/src/manifest.ts`.
- Current app-owned examples in `examples/next-prisma-shadcn/betterfeedback/components/*`.

**Test scenarios:**
- Happy path: native profile generates `feedback-widget.tsx`, `kanban-board.tsx`, and `moderation-panel.tsx` with host primitive imports and no fallback primitive imports.
- Happy path: fallback profile generates existing fallback primitive files and imports from `betterfeedback/components/ui/*`.
- Edge case: native profile has `Button`, `Card`, and `Badge` but no dropdown/select primitive; renderer emits explicit local fallback controls, records primitive-level fallback, and surfaces the warning in prompts/doctor.
- Edge case: a native primitive exists but does not satisfy required exports/props; renderer does not emit invalid native imports and marks the primitive fallback or unsupported.
- Integration: generated native kanban board supports board switching between Bug Reports and Feature Requests without duplicated fallback UI shell.
- Integration: board switcher state defaults to Bug Reports, refreshes status/counts per selected board, does not leak state across boards, and exposes active, disabled, loading, empty, keyboard/focus, and responsive column behavior.
- Regression: generated components still consume `@betterfeedback/react` headless APIs and keep loading, error, auth-required, permission-denied, disabled, pending, and empty states.

**Verification:**
- Fresh native installs no longer require manual component-import edits to look and behave like the host app's UI.

### U4. Prompts And Doctor Native-Fit Gates

**Goal:** Make setup prompts and doctor output guide agents through the exact remaining glue rather than asking them to infer UI fit manually.

**Requirements:** R4, R5, R6, R7

**Dependencies:** U1, U2

**Files:**
- Modify: `packages/cli/src/manifest.ts`
- Modify: `packages/cli/src/index.ts`
- Modify: `packages/cli/src/doctor.ts`
- Test: `packages/cli/src/manifest.test.ts`
- Test: `packages/cli/src/index.test.ts`
- Test: `packages/cli/src/doctor.test.ts`
- Modify: `packages/cli/src/render.ts`
- Test: `packages/cli/src/render.test.ts`

**Approach:**
- Render `.betterfeedback/prompts/ui-component.md` from the detected UI profile instead of static fallback-oriented copy.
- Include exact import candidates, primitive-level strategy, CSS/theme files to inspect, structured route/layout shell hints, fallback reason, and "do not overwrite app-owned edits" instructions.
- Add doctor checks for `profile_detected`, `native_fit_verified`, generated UI strategy, selected primitive imports, primitive fallbacks, fallback intent, stale profile metadata, and unresolved native warnings.
- Make native-fit verification separate from profile detection. Doctor may report a detected native profile before setup is complete, but install completion should require verified imports plus the host app's available typecheck/build/render smoke for the generated surfaces.
- Make CLI terminal output keep the existing polished/react-doctor-inspired style while surfacing native/fallback state clearly in both text and JSON.

**Patterns to follow:**
- Existing prompt rendering in `packages/cli/src/manifest.ts`.
- CLI rendering expectations in `packages/cli/src/render.test.ts` and `packages/cli/src/index.test.ts`.

**Test scenarios:**
- Happy path: native prompt includes the selected host imports and does not tell agents to keep Godmode fallback primitives.
- Happy path: fallback prompt explains why fallback was selected and what to change to adopt host primitives later.
- Integration: `betterfeedback doctor --json` includes native-fit check details useful to agents.
- Integration: `betterfeedback doctor --json` distinguishes `profile_detected` from `native_fit_verified`.
- Integration: prompt and doctor output reference structured shell context instead of relying on prose-only route guesses.
- Edge case: edited generated components with native profile drift produce a warning, not an overwrite.
- Edge case: stale UI profile fingerprints produce a stale-profile warning before generation/upgrade trusts stored metadata.
- Regression: failing adapter/security checks still take priority over UI warnings.

**Verification:**
- An agent reading only generated prompts plus doctor output has enough information to finish app-native UI setup without inventing paths, and doctor does not report the install complete until native fit is verified or intentional fallback is recorded.

### U5. Fixtures, Examples, And Browser Proof

**Goal:** Prove native UI generation against both root shadcn and monorepo package UI shapes.

**Requirements:** R1, R3, R5, R6, R8

**Dependencies:** U3, U4

**Files:**
- Create: `packages/cli/test-fixtures/native-ui-workspace/*`
- Modify: `examples/next-prisma-shadcn/src/install-smoke.test.ts`
- Modify: `examples/next-prisma-shadcn/tests/feedback.spec.ts`
- Modify: `examples/next-prisma-shadcn/app/page.tsx`
- Create: `examples/next-prisma-shadcn/betterfeedback/components/kanban-board.tsx`
- Test: `packages/cli/src/ui-profile.test.ts`
- Test: `packages/cli/src/generators/react-shadcn/ui-renderer.test.ts`

**Approach:**
- Add a compact fixture that models Luminar's important shape: package-local `components.json`, workspace UI package exports, app CSS, and route shell separation.
- Keep test fixtures outside `packages/cli/src` so realistic fixture TypeScript does not enter the CLI build.
- Keep the fixture generic; do not depend on real Luminar paths.
- Update install smoke expectations so examples prove generated native UI state, not only doctor pass counts.
- Keep browser proof focused: root shadcn native generation, one workspace-package fixture resolving native imports, one framework-neutral HTTP/profile proof, and one browser smoke that verifies render plus submit.
- Add targeted board-switcher/kanban assertions only for the example route that actually mounts the kanban board. Avoid expanding private-reports or moderation browser coverage unless the renderer changes those surfaces directly.
- Add Playwright screenshots or DOM/style assertions across light/dark and desktop/mobile for the root shadcn and workspace-fixture proofs. The evidence should cover host primitive imports, host theme/token inheritance, focus/radius/dark-mode behavior, and route-shell placement.
- Keep example edited-file preservation tests intact so browser proof does not normalize destructive regeneration.

**Patterns to follow:**
- Existing install smoke tests under `examples/*/src/install-smoke.test.ts`.
- Existing Playwright specs under `examples/*/tests/*`.
- Release evidence workflow documented in `docs/release-evidence/*`.

**Test scenarios:**
- Happy path: root shadcn example generates native imports and browser tests can submit feedback.
- Happy path: workspace fixture resolves native imports from package-local UI exports.
- Integration: framework-neutral HTTP fixture or release evidence proves UI profile detection and prompts do not require Next App Router paths.
- Integration: upgrade dry-run in examples remains additive and reports edited files without changing the manifest.
- Edge case: missing dropdown/select primitive in a fixture emits a local fallback control, records primitive-level fallback, and produces a clear warning and prompt instruction.
- Regression: board defaults remain Bug Reports and Feature Requests, and the board switcher uses the app's real component primitive when available.

**Verification:**
- The repo has a repeatable proof that native UI generation works without manually editing generated BetterFeedback component imports, and the proof includes visual/native-fit evidence rather than only nonblank rendering.

### U6. Docs, Upgrade Guidance, And Release Evidence

**Goal:** Make the native UI contract canonical for users and future implementers.

**Requirements:** R4, R5, R6, R7, R8

**Dependencies:** U5

**Files:**
- Modify: `README.md`
- Modify: `docs/install/quickstart.md`
- Modify: `docs/install/next-prisma-shadcn.md`
- Modify: `docs/install/compatibility.md`
- Modify: `docs/install/upgrade.md`
- Modify: `docs/upgrades.md`
- Create: `docs/release-evidence/native-ui-generation-2026-06-11.md`
- Test: `packages/cli/src/release-readiness.test.ts`

**Approach:**
- Reframe fallback UI as a deliberate safety net, not the expected happy path for apps with existing components.
- Document the UI integration profile, what is detected, how to inspect it, and how an agent should finish remaining glue.
- Update upgrade docs with native adoption paths for existing installs that already edited generated components.
- Record release evidence for root shadcn, workspace package UI, framework-neutral profile, and visual/native-fit proofs.
- Keep the "app owns the code" moat visible: generated native UI is still app-owned and reviewable.

**Patterns to follow:**
- Current non-destructive upgrade language in `docs/upgrades.md`.
- Release readiness assertions in `packages/cli/src/release-readiness.test.ts`.

**Test scenarios:**
- Happy path: release readiness test confirms docs describe native-first generation and fallback-last behavior.
- Integration: docs list the generated fallback inventory only as fallback, while examples prove native generation where host primitives exist.
- Regression: docs continue to say `upgrade` is additive and app-owned edits are preserved.

**Verification:**
- A new user or agent can understand the native UI generation contract before touching code, and release evidence proves the contract in examples.

---

## System-Wide Impact

- **Interaction graph:** `init`, `doctor`, `status`, `upgrade`, prompt generation, manifest reads, and example install smoke tests will all consume the same UI profile data.
- **Error propagation:** malformed UI config should become profile warnings/checks, not crashes; unsupported manifest versions remain hard failures.
- **State lifecycle risks:** native/fallback profile changes must not silently rewrite app-owned UI files, hide hash drift, or trust stale profile metadata.
- **API surface parity:** headless React state envelopes must stay equivalent across fallback and native generated UI.
- **Integration coverage:** unit tests prove profile/rendering decisions; install smoke, typecheck/build checks, browser tests, and visual assertions prove the generated app experience.
- **Unchanged invariants:** BetterFeedback remains app-owned, additive on upgrade, Bun-first for the repo, and package-boundary clean between CLI generation and React runtime behavior.

```mermaid
flowchart TB
    CLI["CLI init and upgrade"] --> Manifest["Manifest and hashes"]
    CLI --> Files["Generated app-owned UI"]
    Doctor["Doctor"] --> Profile["UI profile"]
    CLI --> Profile
    Profile --> Prompts["Agent prompts"]
    Files --> Browser["Example browser proof"]
    Manifest --> Upgrade["Additive upgrade checks"]
    Upgrade --> Doctor
```

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| Import detection chooses a path that compiles in tests but not in real apps | Store multiple candidates with confidence, verify through fixtures, and surface selected imports in prompts/doctor |
| Custom components have incompatible props despite shadcn-like names | Make primitive capabilities load-bearing and verify required exports/props before marking native fit verified |
| Existing users lose app-owned edits during native adoption | Keep upgrades additive and dry-run first; write candidate files outside edited `betterfeedback/components/*` |
| Stored UI profile metadata becomes stale | Recompute profile in doctor/status and compare fingerprints before generation or upgrade trusts manifest metadata |
| Luminar-specific knowledge leaks into the generator | Use generic workspace fixtures and profile fields; keep Luminar/Godmode only as fallback reference evidence |
| Native UI work grows into broad framework expansion | Keep server/router adapter generation out of scope except where route shell hints help prompts |

---

## Sources & References

- **Origin document:** [docs/brainstorms/2026-06-07-betterfeedback-requirements.md](../brainstorms/2026-06-07-betterfeedback-requirements.md)
- **Parent plan:** [docs/plans/2026-06-07-003-feat-betterfeedback-product-surfaces-plan.md](2026-06-07-003-feat-betterfeedback-product-surfaces-plan.md)
- **Feature unit contract:** [docs/architecture/feature-units.md](../architecture/feature-units.md)
- **Luminar trial evidence:** [docs/release-evidence/luminar-http-worktree-2026-06-11.md](../release-evidence/luminar-http-worktree-2026-06-11.md)
- **shadcn components.json:** [https://ui.shadcn.com/docs/components-json](https://ui.shadcn.com/docs/components-json)
- **shadcn monorepo guidance:** [https://ui.shadcn.com/docs/monorepo](https://ui.shadcn.com/docs/monorepo)
- **Tailwind theme variables:** [https://tailwindcss.com/docs/theme](https://tailwindcss.com/docs/theme)
