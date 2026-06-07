---
title: "feat: BetterFeedback foundation and install path"
type: feat
status: active
date: 2026-06-07
origin: docs/brainstorms/2026-06-07-betterfeedback-requirements.md
parent: docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md
---

# feat: BetterFeedback foundation and install path

## Summary

This subplan covers the foundation units from the master plan: package contracts, data model, CLI, manifest, doctor, and generated agent prompts. It should be executed before product UI surfaces because every later adapter depends on these contracts.

---

## Requirements

- R1. Create framework-agnostic core contracts for auth, permissions, scope, storage, notifications, rate limits, repositories, events, and errors.
- R2. Implement the Prisma/Postgres first data path while preserving Drizzle adapter boundaries.
- R3. Implement CLI init, doctor, status, upgrade dry-run, uninstall dry-run, manifest, and setup prompts.
- R4. Enforce deny-by-default permissions and explicit single-scope/scoped mode.
- R5. Support generated-file ownership and migration preflight behavior.
- R6. Keep events, resource descriptors, scope context, and audit metadata stable enough for future GitHub issue linking and background agents.

---

## Implementation Units

### U1. Core Contracts

**Goal:** Define the stable public and internal contracts that all packages use.

**Requirements:** Master U1, origin R4-R19, R56.

**Dependencies:** None.

**Files:**
- Create: `packages/core/src/contracts/*`
- Create: `packages/core/src/events/*`
- Create: `packages/core/src/errors/*`
- Create: `packages/core/src/testing/*`
- Test: `packages/core/src/**/*.test.ts`

**Approach:**
- Keep public setup contracts plain async.
- Define permission actions, resource descriptors, scope modes, user snapshots, event names, and typed result/error envelopes.
- Treat event/resource naming as future automation surface, not only notification plumbing.
- Create reusable contract tests for deny-by-default and scope failure behavior.

**Test scenarios:**
- Protected action denies when permission adapter is absent, throws, times out, or returns malformed data.
- Scoped mode fails when scope resolver is missing or ambiguous.
- Single-scope mode allows global access only when explicitly configured.

**Verification:**
- Core has no framework/ORM/UI/provider imports.

---

### U2. Prisma/Postgres Data Path

**Goal:** Implement the first persistence adapter and migration artifact path.

**Requirements:** Master U2, origin R20-R37, R60-R68.

**Dependencies:** U1.

**Files:**
- Create: `packages/prisma/src/schema/*`
- Create: `packages/prisma/src/migrations/*`
- Create: `packages/core/src/repositories/*`
- Create: `packages/core/src/import-export/*`
- Test: `packages/prisma/src/**/*.test.ts`
- Test: `packages/core/src/import-export/**/*.test.ts`

**Approach:**
- Model all BetterFeedback tables with the `betterfeedback_` prefix by default.
- Use snapshots rather than host-user foreign keys.
- Treat import/export, redaction, and activity history as core services, not CLI-only utilities.
- Preserve enough activity metadata for future feedback-to-issue linking, implementation status sync, and background-agent audit trails.

**Test scenarios:**
- Namespaced schema artifacts are generated with default and custom prefix.
- Feedback persists with author snapshot and scope.
- Export/import dry-run validates scope, redaction, conflicts, and attachment metadata.
- Merge preserves audit trail and requires explicit data-movement choices.

**Verification:**
- Repository contract tests pass against Prisma adapter and fake adapter.

---

### U3. CLI, Manifest, Doctor, Prompts

**Goal:** Create the install and upgrade experience.

**Requirements:** Master U3, origin R4-R10, R55, R68.

**Dependencies:** U1, U2.

**Files:**
- Create: `packages/cli/src/commands/*`
- Create: `packages/cli/src/detect/*`
- Create: `packages/cli/src/manifest/*`
- Create: `packages/cli/src/prompts/*`
- Create: `.betterfeedback/manifest.schema.json`
- Test: `packages/cli/src/**/*.test.ts`

**Approach:**
- Fixture-driven CLI tests for init idempotence and doctor diagnostics.
- Manifest records generated paths, hashes, adapter choices, schema prefix, enabled features, and migrations.
- Prompts are generated as setup artifacts with typed adapter goals and contract-check requirements.

**Test scenarios:**
- Init writes expected files in a fixture app and rerun is idempotent.
- Doctor detects missing scope resolver in scoped mode.
- Doctor detects public write surface without abuse hooks.
- Upgrade dry-run refuses to overwrite edited user-owned UI files.
- Prompt-generated glue can satisfy deny-by-default and cross-scope contract checks in fixtures.

**Verification:**
- A fixture Next.js + Prisma + shadcn app can run init -> prompt glue -> doctor without manual package edits beyond intended TODOs.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| CLI appears to work while risky glue is wrong | Doctor runs representative contract checks, not only file checks |
| Prisma path overfits core | Repository contracts are adapter-owned and tested with fake adapter too |
| Generated prompts are vague | Prompt templates include exact goals, constraints, detected context, and doctor/contract-check instructions |

---

## Sources & References

- **Parent plan:** [docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md](2026-06-07-001-feat-betterfeedback-mvp-master-plan.md)
- **Origin document:** [docs/brainstorms/2026-06-07-betterfeedback-requirements.md](../brainstorms/2026-06-07-betterfeedback-requirements.md)
