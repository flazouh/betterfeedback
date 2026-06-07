---
date: 2026-06-07
topic: betterfeedback
---

# BetterFeedback Requirements

## Summary

BetterFeedback is app-native feedback infrastructure for the AI-built app era: boards, reports, votes, comments, moderation, attachments, notifications, and roadmap/status flows that live inside the host app's codebase, database, auth, permissions, UI, and storage. The MVP should prove the BetterAuth-style wedge: install a production-grade feedback loop into an app in minutes, avoid a separate hosted portal, and leave the app owning the code, schema, components, routes, adapters, data, and upgrade path.

---

## Problem Frame

Founder-engineers building SaaS products often want Canny/UserJot/Featurebase-style feedback loops, but do not want a separate hosted portal, separate auth surface, or separate data silo. Existing hosted tools are fast to adopt, but they make feedback data live outside the app and force product workflows through a vendor-controlled surface. Self-hosted tools improve data ownership, but often still behave like separate apps rather than native modules inside the product.

AI will dramatically increase the number of apps that get shipped. As app creation gets cheaper, the scarce thing becomes knowing what users actually need, where the product breaks, and which rough edges deserve attention next. Feedback and bug reports become more important, not less, because apps grow through users: the best apps are built for users, with users, and increasingly by turning user signals directly into product work.

The market gap is not "another public feedback board." The sharper bet is infrastructure that installs like BetterAuth: developer-owned code and schema, host-owned auth, app-owned components that feel native, and integration points that make feedback part of the existing app instead of another system to reconcile.

The moat is a bundle of reinforcing advantages: speed, app-codebase ownership, native UX, production trust, and a future path from user signal to product work. A founder-engineer should be able to add a native feedback and bug-reporting loop to their app in about five minutes, then keep the resulting code, schema, data, UI components, routes, adapters, permissions, and workflows inside their own codebase. The hard adoption risks are production trust and integration friction: schema anxiety, auth/user mapping, permission boundaries, multi-tenant safety, storage ownership, upgrades, generated-file ownership, and moderation defaults. The MVP must therefore stay coherent in its first proof path while being serious about ownership boundaries across the full listed scope.

---

## Product Thesis

AI will cause a step-change in how many apps get shipped. When building becomes faster, the scarce product advantage shifts toward understanding users: what they need, what broke, what confused them, and what they are willing to pull the product toward next.

BetterFeedback's canonical bet is that feedback and bug reports become the app's product signal layer. Apps grow thanks to users, and the best apps should be built for users, with users, and increasingly from user signals that flow directly into product and engineering work.

One moat is five-minute native installation. Another moat is that the installed assets belong to the app: generated code, database schema, UI components, route glue, adapters, configuration, and data live in the host codebase instead of in a vendor portal. BetterFeedback can provide packages, generators, contracts, and upgrade assistance, but the installed surface belongs to the app and should be understandable, editable, replaceable, and additive over time. The next strategic layer is feedback-to-work automation: GitHub issue linking, implementation status sync, and background agents that can triage, route, summarize, and eventually act on feedback or bugs under host-owned permissions and auditability.

---

## MVP Execution Stance

This document defines the MVP scope. Planning may sequence the work into vertical slices, but should not silently demote listed requirements out of MVP unless a later product decision explicitly changes scope.

The first proof path should use the most common target stack: Next.js App Router, React, shadcn-style UI, Prisma, and Postgres. Drizzle, TanStack Start, NestJS, Hono/Elysia-style HTTP adapters, and tRPC remain MVP-compatible adapter targets, but the first generated-and-tested install path should prove the wedge on the most popular stack before expanding the generated/tested matrix.

---

## Actors

- A1. Founder-engineer installer: Adds BetterFeedback to an existing product and owns the app's code, database, auth, permissions, and deployment.
- A2. End user / customer: Submits feedback, reports issues, comments, votes, uploads attachments when enabled, and receives updates.
- A3. Moderator / product admin: Reviews, prioritizes, moderates, merges, locks, hides, and updates feedback across boards.
- A4. Host app: Provides auth, permission decisions, scope, storage, rate limiting, email configuration, and framework runtime.
- A5. Coding agent: Uses generated prompts to finish app-specific glue that the CLI cannot safely infer.
- A6. Background product/engineering agent: Future actor that can link feedback to GitHub issues, triage bugs, propose fixes, and keep feedback status synchronized with implementation work.

---

## Key Flows

- F1. Install and finish setup
  - **Trigger:** A founder-engineer runs the BetterFeedback init command in an existing app.
  - **Actors:** A1, A4, A5
  - **Steps:** The CLI detects the framework, ORM, UI setup, package manager, and optional integrations; generates namespaced schema artifacts, route/client glue, UI components, a manifest, and setup prompts; the founder-engineer or coding agent fills app-specific adapters; doctor verifies the setup.
  - **Outcome:** A visible board/reporting flow runs in the host app without BetterFeedback owning auth, users, storage, or tenancy.
  - **Covered by:** R4, R5, R6, R7, R8, R9, R10, R55, R57, R60, R61, R68

- F2. Submit feedback or private report
  - **Trigger:** A signed-in user submits an item to a board.
  - **Actors:** A2, A4
  - **Steps:** BetterFeedback resolves the current user reference and scope, checks board visibility and permissions, validates board feature flags and attachment rules, stores feedback with author snapshot fields, records activity, and emits notification events when configured.
  - **Outcome:** The item appears according to the board's submission mode and remains renderable even if the host user record later changes.
  - **Covered by:** R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R25, R38, R39, R40, R41, R42, R43, R44, R45

- F3. Moderate and prioritize feedback
  - **Trigger:** A moderator reviews board activity or a specific feedback item.
  - **Actors:** A3, A4
  - **Steps:** BetterFeedback checks capability permissions, shows voter/customer context, allows status updates, hide/lock/soft-delete, duplicate linking, explicit merge, and records each meaningful state change in the activity log.
  - **Outcome:** Admins can keep public or private boards usable without losing auditability or silently moving user data.
  - **Covered by:** R13, R14, R15, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36, R37

- F4. Upgrade an existing install
  - **Trigger:** A founder-engineer upgrades BetterFeedback after editing generated code or enabling features.
  - **Actors:** A1, A4, A5
  - **Steps:** The CLI reads the install manifest, detects generated files and hashes, shows diffs, applies only reviewable additive changes, and avoids silently overwriting user-owned UI or app glue.
  - **Outcome:** Existing users can adopt new BetterFeedback features without rewriting their integration or losing local edits.
  - **Covered by:** R2, R3, R4, R5, R55, R60, R68

---

## Requirements

**Positioning and product boundary**
- R1. BetterFeedback must position itself as app-native feedback infrastructure, not hosted feedback SaaS, a survey suite, a helpdesk, or a Dockerized standalone feedback portal.
- R2. The MVP must prioritize production trust over visible feature breadth: app-codebase ownership, install predictability, schema ownership, permissions, scope safety, upgrades, and generated-file boundaries are core requirements.
- R3. Product decisions must preserve additive upgrade paths wherever practical, so future features can be added without forcing existing users to rewrite their integration.

**Install, CLI, and agent setup**
- R4. The init flow must detect the host stack, generate reviewable files under clear ownership boundaries, and be idempotent when rerun.
- R5. The CLI must support dry-run or diff-oriented behavior for setup and upgrades, and must not silently apply destructive schema or file changes.
- R6. The CLI must generate agent-ready setup prompts for glue it cannot safely infer, including auth/user reference, permissions, scope, storage, notifications, route verification, UI fit, and doctor-driven fixes.
- R7. Generated prompts must include detected context, the specific goal, relevant files, constraints, and a final instruction to run doctor and preserve BetterFeedback's ownership boundaries.
- R8. The MVP must include a doctor command that checks install state, adapters, generated files, optional providers, manifest, schema prefix, shadcn path, and feature-specific requirements.
- R9. Generated setup prompts must ask agents to produce typed adapters plus contract checks or fixtures for auth, permissions, scope isolation, attachment access, notification eligibility, and route wiring where applicable.
- R10. Doctor must go beyond file presence checks for risky glue: it must exercise representative configuration, permission, scope, storage, and notification checks where the host app exposes enough local context to do so.

**Auth, permissions, and scope**
- R11. BetterFeedback must use host-provided user references/snapshots rather than requiring foreign keys into the host app's user table.
- R12. The host app must provide a current-user adapter that can return signed-in user identity, display fields, optional customer metadata, and optional scope.
- R13. BetterFeedback must use a capability-based permission adapter instead of a built-in user/admin role model.
- R14. Permission checks must receive enough resource and scope context for the host app to decide actions such as create, view, vote, comment, configure, moderate, upload, and manage notifications.
- R15. Protected actions must fail closed when permission adapters are missing, throw, time out, return malformed values, omit a required capability, or cannot evaluate the target resource.
- R16. Scope must be an explicit concept from day one, covering organizations, workspaces, projects, teams, products, environments, or single-scope apps.
- R17. Installs must explicitly declare single-scope mode or scoped mode.
- R18. Scoped mode must fail doctor/init/runtime checks closed when scope resolution is missing, ambiguous, or not applied to every relevant query.
- R19. When a scope resolver exists, relevant reads and writes must be scoped by default unless the permission adapter explicitly allows cross-scope access.

**Boards, statuses, and submission modes**
- R20. Boards must be the primary organization primitive and support customizable name, slug, description, icon, color, visibility, submission mode, and feature flags.
- R21. Board visibility must support public, authenticated, private, and internal modes, with authenticated as the default.
- R22. Boards must support submission modes for public posts, private reports, and moderated posts.
- R23. Statuses must use stable semantic keys with customizable label, color, icon, order, visibility, and behavior flags.
- R24. MVP semantic status keys are under_review, planned, in_progress, shipped, and closed.

**Feedback, voting, comments, and prioritization**
- R25. Feedback items must support author snapshots, scope, board, semantic status, soft delete, lock/hide state, metadata, manual priority, activity events, and future-compatible extension points.
- R26. Voting must store per-user vote records and denormalized counts, not only a counter.
- R27. Voting must support signed-in upvote, downvote, clear vote, one vote per user per item, board-level voting disablement, and board-level upvote-only or upvote/downvote modes.
- R28. Public/user views must have board-configurable vote presentation, including whether to show upvote-only supporter counts, net score, separate up/down counts, or only the current user's vote state.
- R29. Admin views must expose who voted and relevant user/customer metadata where permitted.
- R30. Comments must be flat, signed-in, permission-gated, author-snapshot based, hideable, soft-deletable, blocked on locked feedback, and integrated with activity and notifications.

**Moderation and auditability**
- R31. Moderation MVP must include hide, lock, soft delete, mark duplicate, and explicit merge.
- R32. Duplicate handling must link a duplicate item to a canonical item and must not silently move votes or comments.
- R33. Merge must be an explicit action that preserves activity history and avoids hidden data movement.
- R34. Merge flows must show moderators explicit choices for source-item state and whether votes, comments, and attachments are left in place, copied, or moved.
- R35. Normal delete actions must be soft deletes; hard delete is reserved for explicit maintenance or danger-zone flows.
- R36. BetterFeedback must record meaningful state changes in an activity/audit log with actor snapshot, resource, action, before/after or metadata where useful, scope, and timestamp.
- R37. Event names used for activity and notifications must be stable enough to support future webhooks, changelogs, and analytics.

**Attachments, storage, and abuse controls**
- R38. Attachments must be disabled by default and enabled only when the host app provides a storage adapter.
- R39. BetterFeedback must store attachment metadata while the host app owns upload, delete, and URL behavior.
- R40. Attachment support must require validation config for allowed kinds, MIME types, file size, and per-feedback or per-comment limits.
- R41. Attachment read, download, upload, and delete operations must receive user, resource, permission, and scope context.
- R42. Private or internal attachments must use permission-gated access or expiring signed URLs; doctor must flag unsafe public URL setups when private reports or scoped boards are enabled.
- R43. BetterFeedback must expose rate-limit or abuse hooks for feedback creation, comments, votes, and attachment uploads, while leaving production enforcement to the host app.
- R44. Public or authenticated write surfaces must either have configured abuse/rate-limit hooks or be reported by doctor as incomplete for production use.

**Notifications**
- R45. Notifications must be event-based, optional, provider-adapter friendly, and non-blocking when delivery fails.
- R46. Resend must be supported in the MVP, but feedback flows must work without a Resend key.
- R47. MVP notification events must cover feedback creation for moderators, comments for participants, status changes for authors/voters/commenters, and merge events for affected participants.
- R48. Notification participants must include authors, commenters, voters, and configured moderators/admin recipients, subject to board visibility, permission checks, preferences, and host-app eligibility overrides.
- R49. Notification preferences must support unsubscribe from a feedback item and board-level email notifications, with host-app eligibility overrides.
- R50. Email unsubscribe/manage links must use signed recipient-bound tokens, limit changes to the intended item or board preference, avoid exposing private item details before authorization, and be rate-limitable.

**UI and framework support**
- R51. The primary MVP UI path must be generated React and shadcn-style components that reuse the host app's existing UI setup when detected.
- R52. BetterFeedback must also expose headless React hooks/client APIs so teams can build custom UI without forking core behavior.
- R53. Headless APIs must expose the same behavior the generated UI consumes for board list/detail, feedback creation, voting, comments, attachments, notification preferences, admin moderation, permission state, visibility state, loading, error, and result states.
- R54. Generated UI must cover empty, loading, generic failure, auth-required, permission-denied, rate-limited, pending-moderation, locked-feedback, disabled-voting/comments, and attachment validation/upload failure states.
- R55. Generated UI and pages become user-owned after generation and must not be silently overwritten by upgrades.
- R56. The core engine must be framework-agnostic and expose plain async adapter contracts; Effect may power internals and optional advanced APIs.
- R57. Next.js App Router, React, shadcn-style UI, Prisma, and Postgres are the first generated-and-tested proof path.
- R58. Drizzle, TanStack Start, NestJS, Hono/Elysia-style HTTP adapters, and tRPC are MVP-compatible adapter targets, but planning should sequence them after the first proof path unless a concrete early user requires otherwise.
- R59. Generated UI setup must detect or ask for shadcn/ui config, component aliases, Tailwind/theme tokens, CSS variables, dark-mode strategy, existing primitives, route/layout conventions, and warn through doctor when UI fit cannot be verified.

**Data ownership, import/export, and examples**
- R60. Database artifacts must use a reserved default prefix such as betterfeedback_ to avoid collisions, with any custom prefix recorded in the manifest.
- R61. MVP data-layer support must start with Prisma and Postgres for the first generated-and-tested proof path, while preserving adapter boundaries for Drizzle.
- R62. MVP must include generic JSON export/import and basic CSV import with dry-run validation.
- R63. Export/import must cover boards, statuses, feedback, comments, votes, attachment metadata, moderation state, and notification preferences if present.
- R64. Export/import must be permission-gated, scope-filtered, audit-logged, and support redaction of sensitive user/customer fields and attachment URL data.
- R65. MVP must ship at least two full-stack examples and one headless/custom UI example that exercise different integration surfaces.

**Privacy and upgrade safety**
- R66. Snapshot storage must support configurable allowed fields, conservative defaults, and redaction/anonymization for deleted users or privacy requests.
- R67. Public UI, admin UI, exports, notifications, and audit logs must have explicit rules for which snapshot and metadata fields may appear.
- R68. Upgrade flows must include schema migration preflight checks, manifest version checks, generated-file hash checks, backup/export guidance, data integrity validation, failure recovery guidance, and explicit labeling for forward-only changes.

---

## Behavior Rules

**Board visibility**

| Visibility | Who can view the board | Default submitter | Notes |
|---|---|---|---|
| public | Anyone can view public items | Signed-in users unless permission adapter allows more | Public exposure is explicit, never default |
| authenticated | Signed-in users in the current scope | Signed-in users in the current scope | Default visibility |
| private | Authors and permitted users only | Signed-in permitted users | Used for sensitive boards and private reports |
| internal | Moderators/admin/team users only | Moderators/admin/team users | Used for internal triage or product team workflows |

Permission checks can further restrict any visibility mode. They must not broaden private/internal access unless the host app explicitly allows the capability for the actor and scope.

**Submission modes**

| Submission mode | Default item visibility | Post-submit experience | Notes |
|---|---|---|---|
| public_post | Visible according to board visibility | Submitter sees the new item | Good for feature requests and public discussion |
| private_report | Visible to author and permitted moderators/admins | Submitter sees their own report and status where permitted | Same-scope users do not see each other's private reports by default |
| moderated_post | Hidden from public lists until approved | Submitter sees pending state where permitted | Good for public boards that need review before exposure |

Private reports may support comments, attachments, status updates, and notifications, but those interactions must remain limited to the author and permitted reviewers unless the permission adapter explicitly broadens access.

**Permission and scope failure defaults**

- Missing, errored, unknown, malformed, or incomplete permission decisions deny the protected action.
- Scoped installs must declare scoped mode and provide scope resolution. Missing or ambiguous scope in scoped mode fails closed.
- Single-scope installs must explicitly declare single-scope mode so global access is intentional, not an accident.

**Privacy defaults**

- Snapshot fields should default to the minimum display data needed for useful feedback workflows.
- Customer metadata is admin-only unless explicitly configured otherwise.
- Exports should redact sensitive snapshot fields by default unless the caller has the relevant export capability.

---

## Acceptance Examples

- AE1. **Covers R4, R5, R8.** Given a supported Next.js App Router app, when the founder-engineer runs init twice, the second run does not duplicate schema snippets, routes, components, env placeholders, or manifest entries.
- AE2. **Covers R6, R7.** Given the CLI cannot safely infer auth, when init completes, it writes a targeted prompt that tells a coding agent how to implement the current-user adapter without adding a foreign key to the app's user table.
- AE3. **Covers R11, R12, R25, R66.** Given a feedback author is later deleted or renamed in the host app, when the feedback board renders, the item still displays using BetterFeedback's stored author snapshot unless the host has redacted/anonymized that snapshot.
- AE4. **Covers R13, R14, R15, R19.** Given a user from scope A directly requests a feedback item from scope B, when the permission adapter does not allow cross-scope access, BetterFeedback denies the request.
- AE5. **Covers R16, R17, R18.** Given scoped mode is configured without a working scope resolver, when doctor or a protected runtime path runs, BetterFeedback fails closed instead of treating the app as global.
- AE6. **Covers R21, R22.** Given a board uses authenticated visibility and private_report mode, when an anonymous visitor tries to view or submit, the board does not expose its reports and requires sign-in.
- AE7. **Covers R23, R24, R47.** Given a board labels the shipped semantic status as "Done," when an item moves to that status, BetterFeedback still treats it as shipped for notifications and future changelog foundations.
- AE8. **Covers R26, R27, R28, R29.** Given a signed-in user has upvoted an item, when they downvote it, BetterFeedback updates the same vote record and recalculates upvote count, downvote count, and score; the public board displays votes according to its configured presentation mode.
- AE9. **Covers R31, R32, R33, R34, R36.** Given a moderator marks item A as a duplicate of item B, when they later merge A into B, BetterFeedback records both actions and requires explicit choices before moving or copying votes, comments, or attachments.
- AE10. **Covers R38, R39, R40, R41, R42.** Given attachments are enabled without a storage adapter, validation config, and safe access behavior for the board mode, when doctor runs, it reports the setup as incomplete rather than allowing uploads or unsafe public URLs.
- AE11. **Covers R45, R46, R49, R50.** Given Resend is not configured, when a user submits feedback, the feedback is created successfully and doctor shows email notifications as disabled or incomplete; when unsubscribe links are configured, they use signed recipient-bound tokens.
- AE12. **Covers R55, R68.** Given a user has edited generated UI components, when an upgrade is run, BetterFeedback shows diffs or regeneration options instead of overwriting the edits and reports any schema migration preflight risks.
- AE13. **Covers R62, R63, R64.** Given an export file from BetterFeedback, when imported into another compatible install in dry-run mode, the import reports valid boards, statuses, feedback, comments, votes, attachment metadata, scope mapping, and redaction behavior before applying changes.
- AE14. **Covers R53, R54.** Given a team builds custom UI with headless APIs, when it renders a moderated private report board, the API exposes the same permission, loading, error, pending, locked, disabled, and validation states used by generated UI.
- AE15. **Covers R9, R10.** Given a generated setup prompt asks a coding agent to wire permissions and scope, when the agent completes the glue, the generated contract checks can demonstrate denied-by-default permissions and blocked cross-scope access.

---

## Success Criteria

- A founder-engineer with a real SaaS app can install BetterFeedback, expose a production feedback board or private report flow, and keep auth, data, UI, permissions, and storage inside their own app.
- Median time from init to visible board is under 15 minutes across early testers.
- At least three real apps install without founder assistance.
- At least one multi-tenant app installs safely without cross-scope data exposure.
- At least one app enables private reports with attachments through a host-owned storage adapter.
- At least one app upgrades across a BetterFeedback version without data loss or silent overwrites.
- Five founder-engineers can explain the positioning back as "BetterAuth for feedback" rather than "self-hosted Canny" after reading the landing page or README.
- Five founder-engineers can explain the broader thesis back as "the native feedback and bug signal layer for AI-shipped apps" after reading the README or landing page.
- Planning can proceed without inventing product behavior around auth, permissions, scope, statuses, board visibility, submission modes, attachments, moderation, notifications, upgradeability, privacy boundaries, or generated-file ownership.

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

---

## Key Decisions

- BetterFeedback stores host-user references and snapshots, not foreign keys into the app's user table.
- BetterFeedback's moat includes app-codebase ownership: installed code, schema artifacts, UI components, routes, adapters, configuration, and data should belong to the host app wherever practical.
- Permissions are capability-based through a host-provided adapter, not a normal-user/admin role split.
- Scope mode is explicit: installs declare either single-scope or scoped mode, and scoped mode fails closed when resolution is missing or ambiguous.
- Statuses use stable semantic keys with customizable presentation and behavior flags.
- Attachments are metadata-owned by BetterFeedback and storage-owned by the host app.
- Voting supports upvotes and downvotes through per-user records plus denormalized counts.
- Moderation includes hide, lock, soft delete, duplicate linking, and explicit merge.
- Activity/event history is part of MVP because it supports auditability, notifications, future webhooks, future changelogs, future analytics, GitHub issue linking, and background agents.
- Generated shadcn UI is the default, but headless React APIs must exist underneath.
- Effect can power internals, but public adapter setup should use plain async TypeScript functions.
- CLI-generated agent prompts are an MVP feature because app-specific glue is the main integration hurdle.
- Upgradeability and additive evolution are product requirements, not implementation nice-to-haves.
- This document remains the MVP scope; planning should sequence it but not silently demote requirements out of MVP.
- The first generated-and-tested proof path is Next.js App Router, React, shadcn-style UI, Prisma, and Postgres.
- The canonical thesis is that AI-shipped apps make user feedback and bug reports more valuable, not less: they become the product signal layer.
- GitHub issue linking and background agents are the next strategic layer, so MVP contracts must preserve stable events, permissions, scopes, and audit history for that future path.

---

## Dependencies / Assumptions

- The primary MVP user is a founder-engineer or small SaaS team willing to install code and schema into their app.
- The host app can provide current-user, permission, and scope adapters when scoped mode is enabled.
- The host app owns production storage and rate limiting when attachments or public surfaces are enabled.
- React and shadcn-style generated components are acceptable as the first UI wedge.
- Next.js App Router with Prisma and Postgres can serve as the first generated-and-tested path without blocking future framework and ORM adapters.
- Resend is an acceptable first email provider, as long as notifications are optional and provider-adapter friendly.
- The CLI can reliably generate and maintain a manifest with owned files, feature choices, schema prefix, and installed version.

---

## Outstanding Questions

### Deferred to Planning

- [Affects R23, R24][Technical] How should status behavior flags be represented so they are stable but still additive?
- [Affects R38, R39, R40, R41, R42][Technical] What minimum storage adapter contract supports direct upload, server upload, private files, and signed URLs without overfitting?
- [Affects R49, R50][Technical] How should unsubscribe/manage links route through host apps without BetterFeedback owning user accounts?
- [Affects R62, R63, R64][Technical] What canonical JSON import/export shape is stable enough for v0.1 but not overdesigned?
- [Affects R6, R7, R9, R10][Technical] What prompt templates and contract checks should be generated per detected stack, and how should doctor reference unresolved setup tasks?
