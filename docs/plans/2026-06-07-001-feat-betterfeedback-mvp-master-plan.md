---
title: "feat: Build BetterFeedback MVP"
type: feat
status: active
date: 2026-06-07
origin: docs/brainstorms/2026-06-07-betterfeedback-requirements.md
---

# feat: Build BetterFeedback MVP

## Summary

Build BetterFeedback as a greenfield TypeScript package suite with a generated-and-tested first path for Next.js App Router, React, shadcn-style UI, Prisma, and Postgres. BetterFeedback is the native feedback and bug signal layer for the AI-built app era: install it in minutes, keep code/schema/components/routes/adapters/data inside the host app, and preserve the path from user signal to product work. The plan preserves the full MVP scope from the origin document while sequencing delivery through foundation, product surfaces, and security/operations subplans.

---

## Problem Frame

The origin requirements define a BetterAuth-style feedback toolkit that lives inside a host app instead of a hosted feedback portal. AI will increase the number of apps being shipped, which makes user feedback and bug reports more important: as building gets cheaper, the scarce advantage is knowing what users need, what broke, and what work matters next. The implementation must prove production trust: predictable install, app-owned code/schema/components/routes/adapters/data, host-owned auth/permissions/scope/storage, generated UI fit, additive upgrades, and safe private/public feedback workflows.

---

## Requirements

- R1. Preserve the full MVP scope defined in the origin requirements.
- R2. Prove the first generated-and-tested install path on Next.js App Router, React, shadcn-style UI, Prisma, and Postgres.
- R3. Keep core behavior framework-agnostic and adapter-driven so Drizzle, TanStack Start, NestJS, Hono/Elysia-style HTTP adapters, and tRPC can follow without rewriting the core.
- R4. Make installed artifacts app-owned wherever practical: generated code, schema artifacts, UI components, route glue, adapters, configuration, data, and future diffs should live in the host codebase.
- R5. Enforce fail-closed permission and scope behavior, including explicit single-scope versus scoped mode.
- R6. Generate agent-ready setup prompts and doctor checks that verify risky glue, not only file presence.
- R7. Ship production-grade feedback surfaces: boards, statuses, submission modes, voting/downvotes, comments, moderation, attachments, notifications, import/export, generated UI, and headless APIs.
- R8. Preserve upgradeability with manifest tracking, generated-file ownership, schema migration preflights, and additive evolution.
- R9. Preserve the feedback-to-work automation path with stable events, scopes, permissions, and audit history so GitHub issue linking and background agents can be added later without reworking the core.

**Origin actors:** A1 founder-engineer installer, A2 end user / customer, A3 moderator / product admin, A4 host app, A5 coding agent, A6 future background product/engineering agent.
**Origin flows:** F1 install and finish setup, F2 submit feedback or private report, F3 moderate and prioritize feedback, F4 upgrade an existing install.
**Origin acceptance examples:** AE1-AE15 from the origin document.

---

## Scope Boundaries

### Deferred for later

- Canny, Featurebase, UserJot, Fider, or GitHub Issues-specific migration helpers.
- Automatic attachment migration from external systems.
- GitHub issue linking, status sync, and feedback-to-work automation.
- Background agents for feedback/bug triage, routing, duplicate detection, summarization, prioritization, or implementation follow-up.
- Advanced analytics, revenue-weighted scoring, segmentation dashboards, or CRM-style customer intelligence.
- Changelog generation and webhooks, though event naming must support them later.
- Svelte, Vue, Solid, Remix, SvelteKit, Express, Fastify, and other non-MVP framework adapters.
- Threaded comments, reactions, rich text editing, and full notification center.
- Fully arbitrary workflow engine or custom semantic statuses beyond the MVP keys.

### Outside this product's identity

- Hosted feedback SaaS for non-technical teams that do not want code or schema in their app.
- Enterprise feedback operations suite as the first wedge.
- Survey, research, or experience-management platform.
- Helpdesk, support inbox, or customer support replacement.
- Built-in production auth, RBAC, tenancy, storage, or rate-limiting platform.

### Deferred to Follow-Up Work

- Implementation of the Drizzle, TanStack Start, NestJS, Hono/Elysia-style, and tRPC adapters may sequence after the first generated-and-tested path, but the core contracts must preserve them as MVP-compatible targets.

---

## Context & Research

### Relevant Code and Patterns

- No application code exists in this workspace yet. This plan is therefore greenfield and uses repo-relative target paths under the proposed `betterfeedback/` package workspace.
- The existing durable artifact is the origin requirements document at `docs/brainstorms/2026-06-07-betterfeedback-requirements.md`.

### Institutional Learnings

- No `docs/solutions/` or strategy files were present in this workspace.

### External References

- Next.js App Router Route Handlers support Web Request/Response APIs and can run in the Node.js runtime, which should be the first proof path for database-backed handlers: https://nextjs.org/docs/app/building-your-application/routing/route-handlers
- Prisma Migrate is the first data-layer path for Prisma/Postgres schema evolution: https://www.prisma.io/docs/orm/prisma-migrate/getting-started
- shadcn/ui uses `components.json` to understand project aliases, style, Tailwind, and component generation setup: https://ui.shadcn.com/docs/components-json
- Effect `Layer` and service patterns are appropriate for internal dependency graphs, while public setup should remain plain async TypeScript: https://effect-ts.github.io/effect/effect/Layer.ts.html
- Effect platform and CLI packages provide HTTP/CLI building blocks, but they should remain internal implementation choices unless the user opts into Effect-native APIs: https://effect-ts.github.io/effect/docs/platform and https://effect-ts.github.io/effect/docs/cli

---

## Key Technical Decisions

- Package architecture: use a monorepo-style package split so core behavior does not depend on Next.js, React, shadcn, Prisma, or Resend.
- First proof path: implement generated-and-tested support for Next.js App Router + Prisma + Postgres + React/shadcn before expanding generated adapters.
- Public API style: expose plain async adapters for auth, permissions, scope, storage, notifications, and rate limits; use Effect internally for services, errors, CLI, retries, and composition.
- Data model posture: use namespaced database artifacts and snapshot user references instead of app-user foreign keys.
- Permission posture: fail closed for protected actions on missing, errored, malformed, unknown, or incomplete permission decisions.
- Scope posture: require explicit `single-scope` or `scoped` mode; scoped mode fails closed when scope resolution is missing or ambiguous.
- UI posture: generated shadcn-style UI is user-owned after generation; headless React APIs expose the same state envelope used by generated UI.
- Upgrade posture: manifest-driven diffs, schema preflight checks, generated-file hashes, backup/export guidance, and explicit forward-only migration labels.
- Ownership posture: app-codebase ownership is an additional moat alongside speed, native UX, production trust, and the future feedback-to-work path; the installed code, DB schema, components, route glue, adapters, configuration, and data live in the app codebase and can be reviewed, edited, replaced, and upgraded there.
- Product thesis posture: BetterFeedback is not just a board; it is the app-native product signal layer for AI-shipped apps, with five-minute app-owned setup as the wedge and feedback-to-work automation as the strategic next layer.
- Automation posture: do not implement GitHub issue linking or background agents in the MVP, but keep activity events, permissions, scopes, snapshots, and audit records stable enough to support them later.

---

## Open Questions

### Resolved During Planning

- Which stack proves the first generated path? Next.js App Router, React/shadcn, Prisma, and Postgres.
- Should the broad requirements be demoted out of MVP? No. The origin document remains MVP scope; planning sequences work but does not silently demote listed requirements.

### Follow-On Planning Artifacts

- `docs/plans/2026-06-07-005-feat-betterfeedback-v0-1-execution-roadmap.md` defines the first build sequence and v0.1 acceptance shape.
- `docs/plans/2026-06-07-006-feat-betterfeedback-api-package-skeleton.md` defines the first package layout and public contract skeleton.

### Deferred to Implementation

- Exact ORM schema syntax and migration SQL: defer to implementation after package structure and adapter contracts exist.
- Exact Effect module choices: defer to implementation while preserving the plain async public adapter boundary.
- Exact generated component file names: defer to implementation after shadcn detection and output layout are finalized.

---

## Output Structure

    packages/
      core/
      prisma/
      drizzle/
      next/
      react/
      cli/
      resend/
      trpc/
    examples/
      next-prisma-betterauth/
      next-drizzle-generic-auth/
      react-headless/
    docs/
      brainstorms/
      plans/
      install/
      adapters/
      security/
    .betterfeedback/
      manifest.schema.json
      prompts/

This tree is a scope declaration, not an implementation constraint. The implementing agent may adjust package names if the package manager or build tooling reveals a better layout.

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

```mermaid
flowchart TD
  Host["Host app"] --> Config["BetterFeedback config"]
  Config --> Core["Core services"]
  Core --> DB["ORM adapter"]
  Core --> Perms["Permission adapter"]
  Core --> Scope["Scope resolver"]
  Core --> Storage["Storage adapter"]
  Core --> Notify["Notification provider"]
  CLI["CLI init / doctor / upgrade"] --> Manifest["Install manifest"]
  CLI --> Prompts["Agent setup prompts"]
  CLI --> GeneratedUI["Generated shadcn UI"]
  Next["Next.js adapter"] --> Core
  React["React/headless client"] --> Next
  DB --> Postgres["Postgres"]
```

---

## Implementation Units

### U1. Package Workspace And Contracts

**Goal:** Establish the greenfield package structure, public adapter contracts, shared types, error model, event names, permission actions, scope modes, and test harness.

**Requirements:** R1, R3, origin R1-R3, R11-R19, R56-R61.

**Dependencies:** None.

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `packages/core/package.json`
- Create: `packages/core/src/index.ts`
- Create: `packages/core/src/contracts/*`
- Create: `packages/core/src/events/*`
- Create: `packages/core/src/errors/*`
- Create: `packages/core/src/testing/*`
- Test: `packages/core/src/**/*.test.ts`

**Approach:**
- Define the public adapter contracts with plain async TypeScript signatures.
- Keep Effect-specific services internal and optional; do not force app developers to author `Layer`-based setup.
- Define stable action/resource names for permissions and stable event names for activity/notifications.
- Define `single-scope` and `scoped` mode as first-class config, with fail-closed behavior represented in shared contract tests.

**Execution note:** Implement contract tests first for permission failure defaults and scope-mode behavior.

**Patterns to follow:**
- Origin decisions in `docs/brainstorms/2026-06-07-betterfeedback-requirements.md`.
- Effect service/layer docs for internal dependency boundaries, not public configuration syntax.

**Test scenarios:**
- Happy path: a valid single-scope config initializes without a scope resolver.
- Happy path: a valid scoped config initializes with a scope resolver and propagates scope to resource checks.
- Error path: missing permission adapter denies protected actions.
- Error path: permission adapter throws, times out, returns malformed data, or omits an action; protected action is denied.
- Error path: scoped mode without a scope resolver fails doctor/config validation.
- Integration: event names used by core activity and notification services are stable string constants shared across packages.

**Verification:**
- Core packages build without importing Next.js, React, Prisma, Drizzle, Resend, or shadcn code.
- Contract tests demonstrate deny-by-default and fail-closed scope behavior.

---

### U2. Data Model And ORM Adapters

**Goal:** Implement namespaced BetterFeedback data models, Prisma/Postgres first path, Drizzle-preserving adapter boundaries, migration preflights, and import/export foundations.

**Requirements:** R2, R3, R7, R25-R37, R60-R64, R66-R68, AE3, AE7-AE13.

**Dependencies:** U1.

**Files:**
- Create: `packages/prisma/package.json`
- Create: `packages/prisma/src/index.ts`
- Create: `packages/prisma/src/schema/*`
- Create: `packages/prisma/src/migrations/*`
- Create: `packages/drizzle/package.json`
- Create: `packages/drizzle/src/index.ts`
- Create: `packages/core/src/repositories/*`
- Create: `packages/core/src/import-export/*`
- Test: `packages/prisma/src/**/*.test.ts`
- Test: `packages/core/src/import-export/**/*.test.ts`

**Approach:**
- Use namespaced table/model artifacts with default `betterfeedback_` prefix and prefix metadata in the manifest.
- Model boards, statuses, feedback, comments, votes, attachments metadata, activity, notification preferences, and snapshots with soft delete and auditability.
- Use Prisma/Postgres as the first generated/tested path; keep repository contracts adapter-shaped so Drizzle can follow.
- Design import/export as a core service with permission checks, scope filtering, dry-run reports, redaction, and audit events.
- Treat migration scripts as reviewable generated artifacts; upgrade flow must preflight rather than silently mutate.

**Execution note:** Use characterization-style fixtures for import/export shape before adding adapter-specific persistence.

**Patterns to follow:**
- Prisma Migrate official workflow for migration artifacts and development migrations.
- Origin behavior rules for scope, visibility, privacy defaults, and merge behavior.

**Test scenarios:**
- Happy path: Prisma schema generation creates namespaced artifacts with the configured prefix.
- Happy path: creating feedback stores author snapshot fields without a foreign key to the host user table.
- Edge case: deleted/redacted user snapshot renders with anonymized display behavior.
- Error path: scoped export by a user from scope A cannot include scope B resources.
- Error path: import dry-run reports conflicts, invalid status keys, invalid board slugs, and redaction behavior without mutating data.
- Integration: duplicate mark and explicit merge emit activity events and do not silently move votes/comments/attachments.
- Integration: migration preflight identifies forward-only changes and reports backup/export guidance.

**Verification:**
- First Prisma/Postgres adapter path can persist all MVP resource types.
- Core repository contract tests can run against an in-memory/fake adapter and the Prisma adapter.

---

### U3. CLI, Manifest, Doctor, And Agent Prompts

**Goal:** Implement init, doctor, status, upgrade dry-run, uninstall dry-run, manifest tracking, generated file ownership, and agent setup prompts.

**Requirements:** R4-R10, R55, R59-R61, R68, AE1, AE2, AE5, AE10, AE12, AE15.

**Dependencies:** U1, U2.

**Files:**
- Create: `packages/cli/package.json`
- Create: `packages/cli/src/index.ts`
- Create: `packages/cli/src/commands/*`
- Create: `packages/cli/src/detect/*`
- Create: `packages/cli/src/manifest/*`
- Create: `packages/cli/src/prompts/*`
- Create: `.betterfeedback/manifest.schema.json`
- Create: `.betterfeedback/prompts/*.md`
- Test: `packages/cli/src/**/*.test.ts`

**Approach:**
- Implement stack detection for package manager, Next.js App Router, Prisma, Postgres configuration, shadcn `components.json`, and optional packages.
- Generate a manifest with version, adapter choices, generated files, file hashes, schema prefix, enabled features, and migration state.
- Generate prompt files for auth/user references, permissions, scope, storage, notifications, routes, UI fit, and doctor fixes.
- Doctor must verify high-risk glue through contract checks where possible, not just file existence.
- Upgrade dry-run must show generated-file diffs, schema preflight status, and forward-only migration labels.

**Execution note:** Build CLI behavior against fixture apps before targeting a real example app.

**Patterns to follow:**
- shadcn `components.json` docs for project alias/style/component detection.
- Effect CLI docs for internal command composition if useful, while keeping user-facing commands conventional.

**Test scenarios:**
- Happy path: init detects a fixture Next.js App Router + Prisma + shadcn app and writes manifest, schema artifacts, generated UI, prompts, and route glue.
- Edge case: running init twice produces no duplicate routes, components, env placeholders, schema blocks, or manifest entries.
- Error path: scoped mode without a scope resolver fails doctor.
- Error path: public write surfaces without rate-limit hooks are reported incomplete for production use.
- Error path: edited generated UI files are not overwritten by upgrade dry-run; regeneration target is reported separately.
- Integration: generated prompt plus fixture adapter code passes doctor contract checks for deny-by-default permission and blocked cross-scope access.

**Verification:**
- CLI commands are idempotent on fixture projects.
- Doctor output is human-readable, safe to share, and actionable.

---

### U4. Next.js App Router Adapter And Typed API

**Goal:** Build the first generated-and-tested framework adapter for Next.js App Router on Node runtime, plus typed client contracts and optional tRPC-compatible boundaries.

**Requirements:** R2, R3, R45-R58, AE1, AE4-AE6, AE10, AE14.

**Dependencies:** U1, U2, U3.

**Files:**
- Create: `packages/next/package.json`
- Create: `packages/next/src/index.ts`
- Create: `packages/next/src/route-handlers/*`
- Create: `packages/next/src/runtime/*`
- Create: `packages/core/src/http/*`
- Create: `packages/trpc/package.json`
- Create: `packages/trpc/src/index.ts`
- Test: `packages/next/src/**/*.test.ts`
- Test: `packages/core/src/http/**/*.test.ts`

**Approach:**
- Generate App Router route handlers that call core services and declare/assume Node runtime for database-backed flows.
- Keep request context extraction adapter-based so BetterAuth, Clerk, custom auth, and scoped apps can be wired through generated prompts.
- Define a typed client surface that generated React UI and headless APIs consume.
- Keep tRPC as an adapter target, not a core dependency.

**Patterns to follow:**
- Next.js Route Handler docs for App Router request/response shape and runtime selection.

**Test scenarios:**
- Happy path: generated route handler can create feedback with signed-in user reference and scoped resource context.
- Error path: missing auth returns signed-out/auth-required state rather than creating feedback.
- Error path: permission denial returns a typed permission-denied state consumed by UI.
- Error path: scoped mode route without scope resolution fails closed.
- Integration: status change route emits activity and notification events without blocking on notification provider failure.

**Verification:**
- Next package tests prove route handlers use core contracts without leaking Next-specific assumptions into core.
- Generated routes support the UI states listed in the origin document.

---

### U5. React, shadcn UI, And Headless Client

**Goal:** Ship generated shadcn-style UI and equivalent headless React APIs for boards, detail views, submission, voting, comments, attachments, notification preferences, and admin moderation.

**Requirements:** R20-R30, R31-R37, R51-R59, AE6-AE9, AE14.

**Dependencies:** U1, U4.

**Files:**
- Create: `packages/react/package.json`
- Create: `packages/react/src/index.ts`
- Create: `packages/react/src/client/*`
- Create: `packages/react/src/hooks/*`
- Create: `packages/react/src/components/*`
- Create: `packages/cli/src/generators/react-shadcn/*`
- Test: `packages/react/src/**/*.test.tsx`
- Test: `packages/cli/src/generators/react-shadcn/**/*.test.ts`

**Approach:**
- Build headless hooks/client first, then generated UI consumes the same state envelopes.
- Generate editable shadcn-style components that respect `components.json`, aliases, CSS variables, theme tokens, dark mode, and existing primitives.
- Cover board list/detail, feedback creation, voting/downvote display, comments, attachments, notification preferences, admin moderation queue/detail, duplicate/merge choices, and common UI states.
- Treat generated UI as user-owned after generation; upgrades regenerate to temp paths or show diffs.

**Execution note:** Implement UI state tests before polish so auth-required, permission-denied, pending, locked, rate-limited, and attachment-failure states do not get lost.

**Patterns to follow:**
- shadcn component and `components.json` conventions.
- Origin behavior rules for visibility/submission modes and vote presentation.

**Test scenarios:**
- Happy path: public_post board renders list/detail and submitter sees the new item.
- Happy path: private_report board shows submitter their own report and hides it from same-scope non-authors by default.
- Edge case: upvote/downvote board displays vote presentation according to board config.
- Error path: permission-denied state renders without exposing private item details.
- Error path: attachment validation failure displays actionable feedback and does not create metadata.
- Integration: admin merge flow requires explicit choices before moving/copying votes/comments/attachments.
- Integration: generated UI and headless hooks expose equivalent loading/error/result states.

**Verification:**
- Generated UI compiles in the first example app and can be restyled by editing generated files.
- Headless API is sufficient to rebuild the generated UI behavior without importing generated components.

---

### U6. Storage, Notifications, Abuse Controls, And Privacy

**Goal:** Implement host-owned storage adapter contracts, attachment authorization, Resend notification adapter, notification preferences, unsubscribe token behavior, abuse hooks, and privacy/redaction defaults.

**Requirements:** R38-R50, R64, R66-R67, AE3, AE10, AE11, AE13.

**Dependencies:** U1, U2, U4.

**Files:**
- Create: `packages/core/src/storage/*`
- Create: `packages/core/src/notifications/*`
- Create: `packages/core/src/rate-limit/*`
- Create: `packages/core/src/privacy/*`
- Create: `packages/resend/package.json`
- Create: `packages/resend/src/index.ts`
- Test: `packages/core/src/storage/**/*.test.ts`
- Test: `packages/core/src/notifications/**/*.test.ts`
- Test: `packages/core/src/privacy/**/*.test.ts`
- Test: `packages/resend/src/**/*.test.ts`

**Approach:**
- Keep storage host-owned but require read/download/delete URL operations to receive user, resource, permission, and scope context.
- For private/internal resources, require permission-gated or expiring signed URL behavior and doctor warnings for unsafe public URLs.
- Implement notification events and preferences as core concepts; Resend is the first provider adapter.
- Use signed recipient-bound unsubscribe/manage tokens that avoid exposing private item details before authorization.
- Implement privacy controls for snapshot field allowlists, redaction/anonymization, export redaction, and admin-only customer metadata.
- Provide rate-limit/abuse hooks and doctor checks for public/authenticated write surfaces.

**Patterns to follow:**
- Origin security review decisions around fail-closed behavior, attachment access, unsubscribe tokens, and privacy lifecycle.

**Test scenarios:**
- Happy path: configured storage adapter creates attachment metadata and returns authorized access for permitted actor.
- Error path: private attachment access without permission is denied even when metadata exists.
- Error path: unsafe public URL storage setup is reported incomplete for private/scoped boards.
- Happy path: Resend adapter sends status-change email when configured.
- Error path: missing Resend key disables email without blocking feedback creation.
- Error path: unsubscribe token cannot modify another recipient's preferences.
- Integration: export redacts sensitive snapshot fields unless caller has export capability.
- Integration: public board without rate-limit hooks is reported incomplete for production use.

**Verification:**
- Attachment, notification, and privacy tests prove safe defaults without requiring host-owned production services.

---

### U7. Examples And Validation Harness

**Goal:** Build examples and validation harnesses that prove the MVP surfaces in realistic apps.

**Requirements:** R2, R5-R10, R57-R65, success criteria from origin, AE1-AE15.

**Dependencies:** U1-U6.

**Files:**
- Create: `examples/next-prisma-betterauth/*`
- Create: `examples/next-drizzle-generic-auth/*`
- Create: `examples/react-headless/*`
- Create: `docs/install/quickstart.md`
- Create: `docs/adapters/*`
- Create: `docs/security/*`
- Test: `examples/next-prisma-betterauth/**/*.test.ts`
- Test: `examples/next-drizzle-generic-auth/**/*.test.ts`
- Test: `examples/react-headless/**/*.test.tsx`

**Approach:**
- First example proves the generated-and-tested path: Next.js App Router, Prisma, Postgres, React/shadcn, and BetterAuth-style setup.
- Second example proves Drizzle-preserving boundaries and generic auth adapter setup.
- Headless example proves custom UI can consume the same state envelopes as generated components.
- Include smoke tests for install, doctor, scoped/private report behavior, attachment disabled/enabled states, notifications disabled/configured states, and upgrade dry-run.

**Execution note:** Treat examples as integration tests, not marketing demos.

**Patterns to follow:**
- Origin success criteria and acceptance examples.

**Test scenarios:**
- Integration: fresh example install reaches visible board under the documented quickstart path.
- Integration: generated prompts plus minimal host glue pass doctor.
- Integration: multi-scope fixture blocks cross-scope reads and exports.
- Integration: private report with attachment uses safe access behavior.
- Integration: upgrade dry-run detects edited generated UI and migration preflight status.

**Verification:**
- Examples exercise every origin flow and all acceptance examples at least once.
- Quickstart docs match the generated first proof path.

---

### U8. Release Readiness And Upgrade Path

**Goal:** Package release boundaries, documentation, compatibility matrix, semver/manifest policy, and operational readiness for the MVP.

**Requirements:** R1-R3, R4-R10, R55, R60, R66-R68, success criteria from origin.

**Dependencies:** U1-U7.

**Files:**
- Create: `docs/install/compatibility.md`
- Create: `docs/install/upgrade.md`
- Create: `docs/install/uninstall.md`
- Create: `docs/security/privacy.md`
- Create: `docs/security/permissions-and-scope.md`
- Create: `docs/adapters/auth.md`
- Create: `docs/adapters/storage.md`
- Create: `docs/adapters/notifications.md`
- Create: `docs/adapters/rate-limits.md`
- Create: `docs/reference/events.md`
- Create: `docs/reference/import-export.md`
- Test: `packages/cli/src/release-readiness.test.ts`

**Approach:**
- Document support levels: first generated path, MVP-compatible adapter targets, and deferred frameworks.
- Document manifest fields, generated-file ownership, upgrade/dry-run behavior, forward-only migration labeling, backup/export guidance, and uninstall dry-run.
- Document privacy lifecycle for snapshots, exports, notification preferences, attachment metadata, and audit logs.
- Prepare validation scripts/checklists for early testers against origin success criteria.

**Test scenarios:**
- Happy path: compatibility matrix matches package exports and examples.
- Error path: release readiness check fails if docs reference unsupported adapters as generated-and-tested.
- Integration: upgrade docs align with CLI upgrade dry-run output and manifest schema.

**Verification:**
- Early tester can follow docs without maintainer help.
- Release checklist maps back to the origin success criteria.

---

## System-Wide Impact

- **Interaction graph:** CLI generates package artifacts, manifest, prompts, route glue, UI, and docs; route adapters call core services; React/headless clients consume typed state; ORM/storage/notification adapters perform host-owned work through contracts.
- **Error propagation:** Core services should normalize failures into typed states for UI and doctor output; permission/scope failures deny by default; notification failures do not block feedback writes.
- **State lifecycle risks:** Soft deletes, snapshot redaction, merge choices, activity history, export/import, and schema migrations all affect persistent data and must be tested together.
- **API surface parity:** Generated UI, headless React, Next route handlers, optional tRPC, and future adapters must share the same core contract semantics.
- **Integration coverage:** Example apps and fixture projects must cover behaviors unit tests cannot prove, especially install idempotence, shadcn fit, Prisma migrations, scoped mode, and generated prompt glue.
- **Unchanged invariants:** BetterFeedback must not own host auth, RBAC, tenancy, storage, or production rate limiting; it defines contracts and safety checks around those host-owned systems.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| MVP scope remains broad | Sequence through subplans and first proof path while preserving full MVP requirements |
| Host glue can be insecure | Generate typed adapters, contract checks, deny-by-default examples, and doctor checks |
| Scoped installs leak data | Require explicit scope mode and fail closed in doctor/init/runtime checks |
| Generated UI conflicts with host app | Detect `components.json`, aliases, theme tokens, and route conventions; warn when fit cannot be verified |
| Schema migrations scare users | Use manifest-driven preflights, reviewable artifacts, backup/export guidance, and explicit forward-only labels |
| Effect leaks into user setup | Keep public adapters plain async and Effect internal/optional |
| Import/export grows into migration product | Keep generic import/export in MVP, defer competitor-specific importers |

---

## Phased Delivery

- Phase 1: U1-U3 establish contracts, data path, CLI, manifest, doctor, and prompts.
- Phase 2: U4-U6 establish Next API, UI/headless surfaces, storage, notifications, abuse controls, and privacy.
- Phase 3: U7-U8 establish examples, validation, documentation, compatibility, and release readiness.

---

## Documentation / Operational Notes

- Documentation should make the first proof path obvious and label other MVP-compatible targets honestly.
- Security docs should explain fail-closed permissions, explicit scope mode, snapshot privacy, attachment access, unsubscribe tokens, and export redaction.
- Install docs should encourage users to run doctor before exposing public or authenticated write surfaces.

---

## Sources & References

- **Origin document:** [docs/brainstorms/2026-06-07-betterfeedback-requirements.md](../brainstorms/2026-06-07-betterfeedback-requirements.md)
- Next.js Route Handlers: https://nextjs.org/docs/app/building-your-application/routing/route-handlers
- Prisma Migrate: https://www.prisma.io/docs/orm/prisma-migrate/getting-started
- shadcn `components.json`: https://ui.shadcn.com/docs/components-json
- Effect Layer docs: https://effect-ts.github.io/effect/effect/Layer.ts.html
- Effect platform docs: https://effect-ts.github.io/effect/docs/platform
- Effect CLI docs: https://effect-ts.github.io/effect/docs/cli
