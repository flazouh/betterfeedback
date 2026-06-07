---
title: "feat: BetterFeedback API and package skeleton"
type: feat
status: active
date: 2026-06-07
origin: docs/brainstorms/2026-06-07-betterfeedback-requirements.md
parent: docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md
---

# feat: BetterFeedback API and package skeleton

## Summary

This document defines the first package layout and public contract skeleton for BetterFeedback v0.1. It is a planning artifact, not implementation code. The goal is to let the first scaffolding pass create the right modules, tests, and ownership boundaries without re-deciding the product shape.

The public setup surface should be plain async TypeScript. Effect may power internals, but installing teams should not need to learn Effect to wire auth, permissions, scope, storage, notifications, or rate limits.

---

## Package Layout

```text
packages/
  core/
  prisma/
  next/
  react/
  cli/
  resend/
  drizzle/
  trpc/
examples/
  next-prisma-shadcn/
  react-headless/
docs/
  install/
  adapters/
  security/
  upgrades.md
```

### v0.1 Package Roles

| Package | Role | May import | Must not import |
|---|---|---|---|
| `@betterfeedback/core` | Domain behavior, contracts, events, state envelopes, test fakes | none of the framework packages | Next.js, React, Prisma, Resend, shadcn |
| `@betterfeedback/prisma` | Prisma/Postgres schema artifacts and repository adapter | core, Prisma runtime | Next.js, React, Resend |
| `@betterfeedback/next` | Next.js App Router route handlers and server adapter | core | React components, Prisma-specific code except through adapter types |
| `@betterfeedback/react` | Headless hooks/client and generated UI dependencies | core | Prisma, Next route internals |
| `@betterfeedback/cli` | init, doctor, status, upgrade dry-run, prompts, generators | core, generator packages | host app runtime assumptions not detected/configured |
| `@betterfeedback/resend` | Optional notification provider adapter | core, Resend SDK | Next.js, Prisma, React |
| `@betterfeedback/drizzle` | Future Drizzle data adapter boundary | core | v0.1 generated path requirements |
| `@betterfeedback/trpc` | Future tRPC adapter boundary | core | v0.1 generated path requirements |

`drizzle` and `trpc` can exist as placeholder packages or documented future packages in the initial scaffold, but the Next.js + Prisma path is the first generated-and-tested path.

---

## Core Public Contracts

### BetterFeedback Config

Directional shape:

```ts
type BetterFeedbackConfig = {
  appId?: string;
  mode: "single-scope" | "scoped";
  currentUser: CurrentUserAdapter;
  permissions: PermissionAdapter;
  scope?: ScopeResolver;
  repository: RepositoryAdapter;
  storage?: StorageAdapter;
  notifications?: NotificationAdapter;
  rateLimit?: RateLimitAdapter;
  events?: EventSink;
  privacy?: PrivacyConfig;
  boards?: BoardSeedConfig[];
};
```

Rules:
- `mode` is required. No implicit global scope.
- `currentUser`, `permissions`, and `repository` are required for protected behavior.
- `scope` is required in `scoped` mode and ignored or normalized in `single-scope` mode.
- Optional adapters must be absent-safe and doctor-visible.

### Current User Adapter

Directional shape:

```ts
type CurrentUserAdapter = (ctx: RequestContext) => Promise<CurrentUser | null>;

type CurrentUser = {
  id: string;
  displayName?: string | null;
  email?: string | null;
  imageUrl?: string | null;
  customer?: Record<string, unknown>;
};
```

Rules:
- BetterFeedback stores references/snapshots, not foreign keys to host users.
- Snapshot allowlists decide what persists and what appears in public/admin/export surfaces.
- `null` user is allowed for public reads but denied for signed-in write actions unless permission adapter explicitly supports anonymous capability.

### Permission Adapter

Directional shape:

```ts
type PermissionAction =
  | "board.view"
  | "feedback.create"
  | "feedback.view"
  | "feedback.vote"
  | "feedback.comment"
  | "feedback.moderate"
  | "feedback.merge"
  | "feedback.delete"
  | "attachment.upload"
  | "attachment.read"
  | "notification.manage"
  | "export.run"
  | "settings.manage";

type PermissionAdapter = (
  user: CurrentUser | null,
  action: PermissionAction,
  resource: PermissionResource,
  ctx: PermissionContext,
) => Promise<PermissionDecision>;

type PermissionDecision =
  | { allow: true; reason?: string }
  | { allow: false; reason?: string };
```

Rules:
- Missing, thrown, timed out, malformed, or incomplete decisions deny the protected action.
- Permission checks receive scope, board, feedback, attachment, visibility, and submission-mode context when relevant.
- Permission adapter decides capabilities; BetterFeedback does not impose normal/admin roles.

### Scope Resolver

Directional shape:

```ts
type ScopeResolver = (ctx: RequestContext) => Promise<ScopeRef | null>;

type ScopeRef = {
  type: "organization" | "workspace" | "project" | "team" | "product" | "environment" | "custom";
  id: string;
  label?: string;
};
```

Rules:
- Scoped mode fails closed when scope is missing, ambiguous, or not applied to a scoped query.
- Single-scope mode must be declared explicitly.
- Cross-scope reads require an explicit permission capability.

### Repository Adapter

Directional groups:

```ts
type RepositoryAdapter = {
  boards: BoardRepository;
  statuses: StatusRepository;
  feedback: FeedbackRepository;
  votes: VoteRepository;
  comments: CommentRepository;
  attachments: AttachmentMetadataRepository;
  notifications: NotificationPreferenceRepository;
  activity: ActivityRepository;
  importExport: ImportExportRepository;
  transaction<T>(fn: (tx: RepositoryAdapter) => Promise<T>): Promise<T>;
};
```

Rules:
- Repository contract tests must run against Prisma and fake adapters.
- Activity events are not an afterthought; writes that change meaningful state record activity.
- Import/export is permission-gated, scope-filtered, audit-logged, and redaction-aware.

### Storage Adapter

Directional shape:

```ts
type StorageAdapter = {
  createUpload(input: StorageCreateUploadInput): Promise<StorageUploadTarget>;
  getDownloadUrl(input: StorageAccessInput): Promise<StorageAccessResult>;
  deleteObject(input: StorageDeleteInput): Promise<void>;
};
```

Rules:
- Attachments are disabled unless storage adapter and validation config exist.
- BetterFeedback stores metadata; host app owns object storage, URL behavior, deletion, and production access control.
- Private/internal attachment access uses permission-gated access or expiring signed URLs.

### Notification Adapter

Directional shape:

```ts
type NotificationAdapter = {
  send(input: NotificationSendInput): Promise<NotificationSendResult>;
};
```

Rules:
- Notification failures do not block core writes.
- Participants are filtered by board visibility, permissions, preferences, and host eligibility.
- Resend is the first provider adapter but not required for feedback flows to work.

### Rate Limit Adapter

Directional shape:

```ts
type RateLimitAdapter = (
  input: RateLimitInput,
) => Promise<{ allow: true } | { allow: false; retryAfterSeconds?: number; reason?: string }>;
```

Rules:
- Public/authenticated write surfaces without configured abuse hooks are doctor-incomplete for production.
- Enforcement remains host-owned; BetterFeedback exposes hooks and warnings.

---

## Domain Types

### Boards

```ts
type Board = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  visibility: "public" | "authenticated" | "private" | "internal";
  submissionMode: "public_post" | "private_report" | "moderated_post";
  votingMode: "disabled" | "upvote_only" | "upvote_downvote";
  commentsEnabled: boolean;
  attachmentsEnabled: boolean;
};
```

### Statuses

```ts
type SemanticStatusKey = "under_review" | "planned" | "in_progress" | "shipped" | "closed";
```

Statuses keep stable semantic keys with customizable labels, colors, icons, order, visibility, and behavior flags.

### Feedback

```ts
type FeedbackItem = {
  id: string;
  boardId: string;
  scope?: ScopeRef;
  statusKey: SemanticStatusKey;
  title: string;
  body?: string | null;
  author: UserSnapshot;
  hiddenAt?: string | null;
  lockedAt?: string | null;
  deletedAt?: string | null;
  duplicateOfId?: string | null;
  upvoteCount: number;
  downvoteCount: number;
  commentCount: number;
  metadata?: Record<string, unknown>;
};
```

### Activity Events

```ts
type ActivityEvent = {
  id: string;
  name: ActivityEventName;
  actor?: UserSnapshot;
  resource: ActivityResourceRef;
  scope?: ScopeRef;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
  createdAt: string;
};
```

Event names must be stable enough for auditability, notifications, future webhooks, future changelogs, GitHub issue linking, and background agents.

---

## State Envelope

All route/headless/UI calls should return an explicit state envelope rather than relying on UI-only interpretation.

```ts
type BetterFeedbackResult<T> =
  | { ok: true; data: T; permissions: PermissionState; visibility?: VisibilityState; warnings?: Warning[] }
  | { ok: false; error: BetterFeedbackError; permissions?: PermissionState; visibility?: VisibilityState };
```

Required state coverage:
- loading
- generic failure
- auth required
- permission denied
- rate limited
- pending moderation
- locked feedback
- disabled voting/comments
- attachment validation/upload failure
- private/internal visibility
- scoped access denied

---

## CLI-Owned Versus App-Owned Files

### CLI-Owned Until Generated

- Template source inside `packages/cli/src/generators/*`.
- Manifest schema inside `.betterfeedback/manifest.schema.json`.
- Package code under `packages/*`.

### App-Owned After Generation

- Generated route glue in the host app.
- Generated UI components and pages.
- Adapter files for auth, permissions, scope, storage, notifications, and rate limits.
- Prisma schema snippets/migration artifacts once written into the host app.
- BetterFeedback config file inside the host app.

Upgrade must show diffs or write regeneration candidates to a separate path; it must not silently overwrite app-owned edits.

---

## Generated Agent Prompts

The CLI should generate prompts as files, not only terminal text. Initial prompt templates:

- `current-user-adapter.md`
- `permission-adapter.md`
- `scope-resolver.md`
- `storage-adapter.md`
- `notification-adapter.md`
- `rate-limit-adapter.md`
- `route-verification.md`
- `doctor-fixes.md`
- `ui-fit-check.md`

Each prompt must include:
- detected stack context
- exact files to edit
- adapter contract to satisfy
- ownership boundaries
- fail-closed behavior
- test or fixture expectation
- final instruction to run doctor

---

## CLI Terminal UI

BetterFeedback should take terminal UI inspiration from React Doctor's CLI presentation across the whole CLI, not only doctor output. This applies to `init`, `doctor`, `status`, `upgrade`, prompt generation, and dry-run flows. The desired qualities are:

- clean command help with grouped options, examples, configuration notes, and feedback/reporting links
- concise headers that identify the tool, version, target project, and selected mode
- grouped steps/checks by install area: framework, database, generated files, auth, permissions, scope, storage, notifications, UI, upgrade safety
- status markers that are easy to scan in plain terminals and CI logs
- tasteful color: brand accent for headers, green/blue for success, amber for warnings, red for blocking failures, dim gray for secondary context
- short actionable explanations rather than long raw logs
- direct references to generated prompt files or app-owned files to edit
- optional `--json` output for agents and CI
- non-color fallback that remains readable
- respect `NO_COLOR` and provide explicit `--color` / `--no-color` behavior
- never rely on color as the only carrier of meaning; symbols and text must still explain status

Do not overfit BetterFeedback to React Doctor's exact command set. The product requirement is the polished terminal diagnostic feel.

---

## Initial Test Matrix

| Area | Test path | Required coverage |
|---|---|---|
| Core adapters | `packages/core/src/adapters/*.test.ts` | missing/errored/malformed decisions, user snapshots, scope resolution |
| Permissions | `packages/core/src/permissions/*.test.ts` | fail closed, resource context, cross-scope denial |
| Data repositories | `packages/core/src/repositories/*.test.ts` | contract tests against fake adapter |
| Prisma | `packages/prisma/src/**/*.test.ts` | schema prefix, transactions, snapshots, activity writes |
| Next adapter | `packages/next/src/**/*.test.ts` | route envelopes, request context, error mapping |
| React headless | `packages/react/src/**/*.test.ts` | state envelopes and action hooks |
| CLI | `packages/cli/src/**/*.test.ts` | init idempotence, detection, manifest, doctor, prompts, upgrade dry-run |
| Example app | `examples/next-prisma-shadcn/tests/*.spec.ts` | install, user flow, admin flow, upgrade dry-run |

---

## Scaffolding Acceptance Checklist

The first code scaffold is acceptable when:

- All packages exist with package names, exports, and empty tests.
- Core contract files exist with typed placeholders and failing/todo tests only where the implementation is intentionally not started.
- No package has an accidental dependency on a higher-level package.
- The example app has a placeholder README describing the first proof path.
- CLI package can expose placeholder `init`, `doctor`, `status`, and `upgrade` commands.
- The repo has a small-commit-friendly structure so future work can land in focused commits.
