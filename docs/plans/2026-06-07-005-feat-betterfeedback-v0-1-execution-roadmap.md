---
title: "feat: BetterFeedback v0.1 execution roadmap"
type: feat
status: active
date: 2026-06-07
origin: docs/brainstorms/2026-06-07-betterfeedback-requirements.md
parent: docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md
---

# feat: BetterFeedback v0.1 execution roadmap

## Summary

This roadmap turns the BetterFeedback MVP plan into a first implementation sequence. It does not reduce the MVP scope from the origin requirements; it defines the first shippable proof path: a Next.js App Router app with Prisma, Postgres, React, shadcn-style generated UI, host-owned auth/permissions/scope glue, and a doctor-verified install.

The v0.1 wedge must prove the core moat bundle: five-minute native install, app-owned code/schema/components/routes/adapters/data, production trust, native UX, and future-ready events for feedback-to-work automation.

---

## v0.1 Definition

v0.1 is real when a founder-engineer can install BetterFeedback into the first example app, finish the generated glue with prompts, run doctor, and use a working feedback board without BetterFeedback owning auth, users, storage, tenancy, or the app UI surface.

### Must Work

- CLI initializes a Next.js App Router + Prisma + Postgres + shadcn app idempotently.
- Generated artifacts are app-owned and reviewable: schema snippets, route glue, config, adapters, UI components, prompts, and manifest.
- Doctor verifies more than file presence for the risky seams: user adapter, permission adapter, scope mode, schema prefix, generated UI ownership, route wiring, and production warnings.
- CLI output uses a polished React Doctor-style terminal UI across init, doctor, status, upgrade, and prompt-generation flows: clean grouped sections, concise status lines, useful whitespace, tasteful colors, actionable text, examples, config discovery, and human/agent-readable command guidance.
- Example user can submit feedback, vote/downvote, comment, and receive correct permission/visibility states.
- Example moderator can view admin surfaces, change status, hide, lock, soft delete, mark duplicate, and perform explicit merge.
- Activity log records meaningful events with stable names, actor snapshot, resource, scope, metadata, and timestamps.
- Upgrade dry-run detects edited generated files and reports additive changes without overwriting them.

### May Be Minimal But Present

- Attachments may use a local/example storage adapter, but attachment support must remain disabled unless configured.
- Resend may be demonstrated through adapter shape and disabled-state doctor output if no key is configured.
- Import/export can begin with JSON dry-run and one happy-path fixture before broad migration polish.
- Admin UI can be utilitarian, but must expose permission/visibility/moderation states honestly.

### Not v0.1

- GitHub issue linking, status sync, and background agents.
- Hosted portal or managed BetterFeedback cloud.
- Drizzle, TanStack Start, NestJS, Hono/Elysia, tRPC generated paths.
- Advanced analytics, revenue weighting, threaded comments, full notification center, or arbitrary workflow engine.

---

## Milestones

### M0. Repo And Tooling Baseline

**Goal:** Create the workspace that future small focused commits can build on.

**Primary outputs:**
- `package.json`
- `pnpm-workspace.yaml`
- `tsconfig.base.json`
- `vitest.config.ts`
- `eslint.config.*`
- `packages/*/package.json`
- `examples/next-prisma-shadcn/package.json`

**Acceptance:**
- `pnpm install`, typecheck, lint, and test commands exist.
- Empty packages compile.
- Package boundaries reflect the skeleton doc.
- No package imports framework/runtime dependencies it should not own.

**Commit posture:** one focused commit for tooling/package scaffold.

---

### M1. Core Contracts And Test Harness

**Goal:** Lock the public contracts before adapters and UI depend on them.

**Primary outputs:**
- `packages/core/src/config.ts`
- `packages/core/src/adapters/*.ts`
- `packages/core/src/types/*.ts`
- `packages/core/src/events/*.ts`
- `packages/core/src/errors/*.ts`
- `packages/core/src/testing/*.ts`

**Acceptance:**
- Plain async adapter interfaces exist for current user, permissions, scope, storage, notifications, rate limits, and clock/id generation.
- Permission checks fail closed on missing, thrown, timed out, malformed, or incomplete decisions.
- Scope mode is explicit and scoped mode fails closed when scope resolution is missing or ambiguous.
- Event names are stable enough for activity log, notifications, future webhooks, future changelogs, and future background agents.
- Fake adapters support deterministic tests without Next.js, Prisma, React, Resend, or Postgres.

**Tests:**
- `packages/core/src/adapters/*.test.ts`
- `packages/core/src/permissions/*.test.ts`
- `packages/core/src/scope/*.test.ts`
- `packages/core/src/events/*.test.ts`

**Commit posture:** split adapter contracts, permission/scope behavior, and event model into separate commits.

---

### M2. Prisma/Postgres Data Path

**Goal:** Implement the first durable persistence model with app-owned schema artifacts.

**Primary outputs:**
- `packages/prisma/src/schema/*`
- `packages/prisma/src/migrations/*`
- `packages/prisma/src/client.ts`
- `packages/core/src/repositories/*`
- `packages/core/src/activity/*`
- `packages/core/src/import-export/*`

**Acceptance:**
- Tables use `betterfeedback_` prefix by default and custom prefix can be represented in manifest/config.
- Feedback uses host-user references and snapshots, not app-user foreign keys.
- Boards, statuses, feedback, comments, votes, moderation state, activity, attachments metadata, and notification preferences have schema coverage.
- Repository contract tests pass against Prisma and an in-memory/fake repository.
- Import/export dry-run validates scope, redaction, conflicts, and attachment metadata at least for JSON fixtures.

**Tests:**
- `packages/prisma/src/**/*.test.ts`
- `packages/core/src/repositories/**/*.test.ts`
- `packages/core/src/import-export/**/*.test.ts`

**Commit posture:** split schema, repository contracts, activity log, and import/export.

---

### M3. Core Feedback Behavior

**Goal:** Implement the headless behavior that all UI and routes consume.

**Primary outputs:**
- `packages/core/src/boards/*`
- `packages/core/src/feedback/*`
- `packages/core/src/votes/*`
- `packages/core/src/comments/*`
- `packages/core/src/moderation/*`
- `packages/core/src/notifications/*`

**Acceptance:**
- Board visibility and submission modes match the behavior rules in the origin requirements.
- Feedback creation stores author snapshot, scope, board, semantic status, metadata, and activity.
- Voting supports upvote, downvote, clear vote, one vote per user per item, board-level modes, and denormalized counts.
- Comments are flat, signed-in, permission-gated, author-snapshot based, hideable, soft-deletable, blocked on locked feedback, and activity-aware.
- Moderation supports hide, lock, soft delete, duplicate link, and explicit merge without silent data movement.
- Notifications are event-based, optional, preference-aware, permission-filtered, and non-blocking.

**Tests:**
- `packages/core/src/boards/*.test.ts`
- `packages/core/src/feedback/*.test.ts`
- `packages/core/src/votes/*.test.ts`
- `packages/core/src/comments/*.test.ts`
- `packages/core/src/moderation/*.test.ts`
- `packages/core/src/notifications/*.test.ts`

**Commit posture:** one focused commit per behavior family.

---

### M4. Next.js Route Adapter

**Goal:** Expose core behavior through the first framework path.

**Primary outputs:**
- `packages/next/src/route-handler.ts`
- `packages/next/src/server.ts`
- `packages/next/src/errors.ts`
- `packages/next/src/testing/*`

**Acceptance:**
- Next.js App Router route handlers use Web Request/Response APIs and Node runtime assumptions where database access requires them.
- Route adapter translates request context into current user, permission, scope, storage, rate-limit, and notification checks.
- API state envelopes expose loading/error/permission/visibility/result states for React/headless clients.
- Route tests cover unauthenticated, permission-denied, scoped, rate-limited, validation, and happy paths.

**Tests:**
- `packages/next/src/**/*.test.ts`

**Commit posture:** separate route foundation from each resource route family.

---

### M5. React Headless Client And Generated UI

**Goal:** Build the UI behavior once through headless APIs, then generate app-owned shadcn-style components on top.

**Primary outputs:**
- `packages/react/src/client/*`
- `packages/react/src/hooks/*`
- `packages/react/src/state/*`
- `packages/cli/src/generators/ui/*`
- `examples/next-prisma-shadcn/app/feedback/*`
- `examples/next-prisma-shadcn/components/betterfeedback/*`

**Acceptance:**
- Headless APIs expose board list/detail, create feedback, vote/downvote, comments, attachments state, notification preferences, admin moderation, permission state, visibility state, loading, error, and result states.
- Generated components reuse detected shadcn/Tailwind conventions and become user-owned after generation.
- UI covers empty, loading, generic failure, auth-required, permission-denied, rate-limited, pending moderation, locked feedback, disabled voting/comments, and attachment validation/upload failure states.
- Admin surfaces expose voter context and relevant metadata only where permitted.

**Tests:**
- `packages/react/src/**/*.test.ts`
- `packages/cli/src/generators/ui/*.test.ts`
- `examples/next-prisma-shadcn/tests/feedback.spec.ts`

**Commit posture:** headless client first, generated user UI second, admin UI third.

---

### M6. CLI Init, Manifest, Prompts, Doctor, Upgrade Dry-Run

**Goal:** Make the install path feel like the product, not an afterthought.

**Primary outputs:**
- `packages/cli/src/commands/init.ts`
- `packages/cli/src/commands/doctor.ts`
- `packages/cli/src/commands/status.ts`
- `packages/cli/src/commands/upgrade.ts`
- `packages/cli/src/detect/*`
- `packages/cli/src/manifest/*`
- `packages/cli/src/prompts/*`
- `.betterfeedback/manifest.schema.json`

**Acceptance:**
- Init detects Next.js App Router, Prisma, shadcn config, package manager, routes, and optional providers.
- Init writes reviewable app-owned artifacts and is idempotent on rerun.
- Manifest records version, generated files, hashes, schema prefix, adapter choices, feature flags, migrations, and user-owned paths.
- Prompts are agent-ready and targeted to unresolved glue.
- Doctor checks adapters, permission/scope behavior, generated files, optional providers, manifest, schema prefix, shadcn path, and feature-specific requirements.
- CLI terminal output should feel productized, not like raw logs: grouped steps/checks, short explanations, tasteful status colors, stable issue codes where useful, direct fix paths, and optional machine-readable output.
- Upgrade dry-run shows diffs and forward-only migration labels, and never silently overwrites edited generated UI or glue.

**Tests:**
- `packages/cli/src/commands/*.test.ts`
- `packages/cli/src/detect/*.test.ts`
- `packages/cli/src/manifest/*.test.ts`
- `packages/cli/src/prompts/*.test.ts`
- `packages/cli/test-fixtures/next-prisma-shadcn/*`

**Commit posture:** split detection, manifest, init generation, prompts, doctor, and upgrade dry-run.

---

### M7. Example App Proof

**Goal:** Prove the first path end to end in a real app.

**Primary outputs:**
- `examples/next-prisma-shadcn/*`
- `examples/next-prisma-shadcn/prisma/schema.prisma`
- `examples/next-prisma-shadcn/app/api/betterfeedback/[...route]/route.ts`
- `examples/next-prisma-shadcn/app/feedback/*`
- `examples/next-prisma-shadcn/components/betterfeedback/*`
- `examples/next-prisma-shadcn/tests/*.spec.ts`

**Acceptance:**
- Fresh example setup can run migrations, seed a board/statuses, start the app, and pass browser tests.
- User flow covers submit, view, vote/downvote, comment, and status visibility.
- Moderator flow covers status update, hide, lock, soft delete, duplicate link, and explicit merge.
- Doctor passes for the example and reports intentional disabled features clearly.
- Browser tests verify no incoherent UI overlap and all expected states are reachable.

**Tests:**
- `examples/next-prisma-shadcn/tests/install.spec.ts`
- `examples/next-prisma-shadcn/tests/user-feedback.spec.ts`
- `examples/next-prisma-shadcn/tests/admin-moderation.spec.ts`
- `examples/next-prisma-shadcn/tests/upgrade-dry-run.spec.ts`

**Commit posture:** keep example scaffold, generated install, user flow, admin flow, and doctor proof separate.

---

### M8. Release Readiness

**Goal:** Make v0.1 usable by someone who is not in this conversation.

**Primary outputs:**
- `README.md`
- `docs/install/next-prisma-shadcn.md`
- `docs/adapters/auth.md`
- `docs/adapters/permissions.md`
- `docs/adapters/scope.md`
- `docs/adapters/storage.md`
- `docs/security/production-checklist.md`
- `docs/upgrades.md`

**Acceptance:**
- README states the canonical thesis and moat bundle without overclaiming.
- Install docs show the five-minute path and the agent-prompt glue path.
- Adapter docs include copyable examples and failure behavior.
- Security docs explain app-owned auth/permissions/scope/storage/rate limits and single-writer data ownership boundaries.
- Upgrade docs explain manifest, generated-file ownership, dry-run diffs, backups, and forward-only labels.

**Commit posture:** one docs commit per install/adapters/security/upgrades group.

---

## Sequencing Rules

- Do not build UI before headless behavior exists.
- Do not build generated adapters that bypass core contracts.
- Do not let CLI generation silently own files after generation; app-owned artifacts are a product requirement.
- Do not add Drizzle/TanStack/NestJS/tRPC generated paths before the Next.js + Prisma + shadcn proof path works.
- Keep commits small and focused. More commits are fine when they preserve history, reviewability, and rollback clarity.

---

## First Implementation Branch Shape

Suggested first branch sequence:

1. `feat/workspace-scaffold`
2. `feat/core-contracts`
3. `feat/prisma-data-path`
4. `feat/core-feedback-behavior`
5. `feat/next-route-adapter`
6. `feat/react-headless-ui`
7. `feat/cli-init-doctor`
8. `feat/example-next-prisma-shadcn`
9. `feat/v0-1-docs-release`

These branches are suggestions, not process law. The invariant is small, focused commits and reviewable slices.
