# Next.js + Prisma + shadcn Install

This is the first BetterFeedback proof path: Next.js App Router, Prisma, Postgres, React, and an app-owned shadcn-style component surface.

Fresh installs are native-first. When a host app already has compatible shadcn/ui primitives,
BetterFeedback imports the app's local primitives, records the selected `uiProfile`, and tells the
agent which CSS, aliases, and shell files to inspect. When it does not, BetterFeedback falls back to
the Godmode starter surface from
`/Users/ace/personal/godmode`. Godmode is Luminar: that repo root is the canonical Luminar design source of truth:
shadcn `new-york` setup from `packages/extension/components.json`, primitive geometry from
`packages/extension/src/styles/app.css` and `packages/ui/src/components/{button,card,badge}.tsx`, token-driven colors from
`packages/ui/src/styles/tokens.css`, landing typography from `packages/landing/src/styles.css` and
`packages/landing/public/fonts/Matter-*.woff2`, borderless cards, tight radius, and the iris
gradient reserved for brand accents.

The intended experience is five-minute setup plus a short agent handoff for app-specific glue.

## 1. Generate App-Owned Files

From the host app root:

```bash
bunx betterfeedback@latest init
```

Use scoped mode up front for tenant, workspace, project, or team installs:

```bash
bunx betterfeedback@latest init --mode scoped --schema-prefix acme_feedback_
```

This creates:

- `.betterfeedback/manifest.json`
- `.betterfeedback/prompts/current-user-adapter.md`
- `.betterfeedback/prompts/permission-adapter.md`
- `.betterfeedback/prompts/rate-limit-adapter.md`
- `.betterfeedback/prompts/storage-adapter.md`
- `.betterfeedback/prompts/notification-adapter.md`
- `.betterfeedback/prompts/scope-resolver.md`
- `.betterfeedback/prompts/route-handler.md`
- `.betterfeedback/prompts/ui-component.md`
- `.betterfeedback/prompts/doctor-fixes.md`
- `.betterfeedback/prisma/schema.prisma`
- `.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql`
- `.betterfeedback/prisma/seed.sql`
- `betterfeedback/config.ts`
- `betterfeedback/current-user.ts`
- `betterfeedback/notifications.ts`
- `betterfeedback/permissions.ts`
- `betterfeedback/rate-limit.ts`
- `betterfeedback/repository.ts`
- `betterfeedback/route-handlers.ts`
- `betterfeedback/storage.ts`
- `betterfeedback/components/feedback-widget.tsx`
- `betterfeedback/components/feedback-widget.module.css`
- `betterfeedback/components/moderation-panel.tsx`
- `betterfeedback/components/kanban-board.tsx`
- `betterfeedback/scope.ts`

When native UI is detected, fallback primitives are not generated. When fallback is selected or
requested, the fallback inventory is:

- `betterfeedback/components/ui/button.tsx`
- `betterfeedback/components/ui/badge.tsx`
- `betterfeedback/components/ui/card.tsx`
- `betterfeedback/components/ui/godmode-ui.module.css`
- `betterfeedback/lib/utils.ts`

These files are intentionally app-owned after generation. Review and edit them like application code.

## 2. Install Runtime Packages

Install the packages used by the generated app-owned files:

```bash
bun add @betterfeedback/core @betterfeedback/http @betterfeedback/next @betterfeedback/prisma @betterfeedback/react
```

Doctor warns until these packages are present in the host app.

When testing from an unpublished checkout, run `bun run pack:local` in the BetterFeedback repo and
use the printed `bun add file:...` command in the host app. This avoids local symlink drift and proves
the published package boundary works.

## 3. Hand The Prompts To Your Agent

Open `.betterfeedback/prompts/` and give the relevant prompt files to the coding agent working in the host app.

The smooth handoff is:

```text
Use the BetterFeedback prompt files in .betterfeedback/prompts/.
Wire the generated app-owned BetterFeedback files into this app's existing auth, permissions, scope, Prisma client, route, and UI conventions.
Do not overwrite app-owned edits.
Run betterfeedback doctor when finished and fix any failed checks.
```

For CI or agent parsing, use:

```bash
betterfeedback doctor --json
```

Warnings and failures include `promptPath` when a generated prompt should be handed to the agent for
that specific setup area.

The generated prompts cover:

- current-user lookup
- capability-based permissions
- tenant/workspace/project scope
- optional attachment storage and validation
- Next.js route handler glue
- app-owned UI placement
- doctor-driven fixes

## 4. Wire The Prisma Repository

Replace the generated repository stub in `betterfeedback/repository.ts` with the Prisma adapter:

```ts
import { createPrismaBetterFeedbackRepository } from "@betterfeedback/prisma";
import { prisma } from "@/lib/prisma";

export const repository = createPrismaBetterFeedbackRepository(prisma);
```

The generated Prisma artifacts include tables for boards, statuses, feedback, votes, comments, attachments, and activity. Boards and statuses include optional app-owned display fields such as icon, color, metadata, visibility, and behavior flags so future UI customization can be added without replacing existing feedback records. Paste or merge `.betterfeedback/prisma/schema.prisma` into the app schema, review `.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql` before applying it, then review and adapt `.betterfeedback/prisma/seed.sql` so the default Bug Reports and Feature Requests boards and statuses exist after migrations.

## 5. Wire The Route

Create `app/api/betterfeedback/feedback/route.ts`:

```ts
export {
  GET,
  POST,
  PUT,
  PATCH,
  DELETE,
  runtime
} from "@/betterfeedback/route-handlers";
```

Handlers:

- `GET /api/betterfeedback/feedback` lists feedback.
- `GET /api/betterfeedback/feedback?feedbackId=...` lists comments.
- `GET /api/betterfeedback/feedback?feedbackId=...&moderation=1` lists visible and hidden comments for moderator review.
- `POST /api/betterfeedback/feedback` creates feedback.
- `PUT /api/betterfeedback/feedback` creates a comment.
- `DELETE /api/betterfeedback/feedback?attachmentId=...` soft-deletes attachment metadata after the host storage adapter deletes the object.
- `PATCH /api/betterfeedback/feedback` upvotes, downvotes, or clears the current user's vote with `value: null`.
- `PATCH /api/betterfeedback/feedback` also supports moderator actions by body shape: `{ feedbackId, statusId }`, `{ feedbackId, action }`, `{ feedbackId, duplicateOfId }`, or `{ feedbackId, targetFeedbackId }`.
- `PATCH /api/betterfeedback/feedback` supports moderator triage updates with `{ feedbackId, triage: true, priority, metadata }`.
- `PATCH /api/betterfeedback/feedback` supports comment moderation with `{ commentId, action }`, where `action` is `hide`, `show`, or `delete`.

## 6. Render The Widget

Render the generated wrapper where users already report problems or request improvements:

```tsx
import { BetterFeedbackWidget } from "@/betterfeedback/components/feedback-widget";

export default function SupportPanel() {
  return <BetterFeedbackWidget />;
}
```

The wrapper is app-owned. It defaults to the Bug Reports board, exposes the board switcher when
multiple boards are available, and accepts `defaultBoardSlug` when the product intentionally pins a
surface to one board.

Render the kanban board on a protected product/admin route:

```tsx
import { BetterFeedbackKanbanBoard } from "@/betterfeedback/components/kanban-board";

export default function FeedbackBoardPage() {
  return <BetterFeedbackKanbanBoard />;
}
```

The kanban board uses the same app-owned UI strategy as the widget, defaults to Bug Reports, and
switches to Feature Requests without leaking status state across boards.

Moderator surfaces can use the same endpoint with `?moderation=1` for permission-gated lists that include hidden and deleted feedback.
Fresh installs include `BetterFeedbackModerationPanel` as an app-owned starting point:

```tsx
import { BetterFeedbackModerationPanel } from "@/betterfeedback/components/moderation-panel";

export default function FeedbackAdminPage() {
  return <BetterFeedbackModerationPanel />;
}
```

The merge controls require moderators to choose the source-item state and the data policy for votes,
comments, and attachments. `leave` is supported today; `copy` and `move` are shown as disabled
choices so data movement cannot happen silently before an app-owned migration policy exists.

## 7. Run Doctor

```bash
bunx betterfeedback@latest doctor
```

Doctor should pass file/schema checks and warn while app-specific glue is still stubbed. Warnings are expected until package dependencies, current user, permissions, rate limits, notifications, scope, repository glue, and the app route are wired. If email is intentionally off, export `notificationsDisabled = true` from `betterfeedback/notifications.ts` so doctor reports a deliberate disabled state instead of unfinished notification glue.

For shadcn installs, doctor also inspects `components.json`. It checks whether local shadcn config
is present, whether Tailwind CSS and CSS variables are configured, whether selected imports point to
real local primitives, whether the stored UI profile is stale, and whether generated BetterFeedback
UI imports match the native profile. If `components.json` is missing, BetterFeedback uses the
generated Godmode fallback primitives from `betterfeedback/components/ui` until the app owns a local
UI implementation. Use the canonical Godmode repo root at `/Users/ace/personal/godmode` as the
Luminar source of truth when polishing fallback UI: Godmode UI primitives, token stylesheet, landing
stylesheet, and Matter font files.

Doctor also checks whether `app/api/betterfeedback/feedback/route.ts` or the `src/app` equivalent
is mounted and re-exports `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `runtime`.

Production-facing installs should not ignore failed checks.
