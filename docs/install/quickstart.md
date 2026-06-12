# Quickstart

BetterFeedback is the app-owned feedback loop for AI-shipped apps: install the code, schema,
routes, adapters, prompts, and UI into your app, then let your app keep ownership of auth,
permissions, scope, storage, rate limits, database tables, and design.

The first generated-and-tested path is:

- Next.js App Router
- Prisma
- Postgres
- React
- shadcn-style UI
- Bun

## 1. Generate The Install

Run this from the host app root:

```bash
bunx betterfeedback@latest init
```

For tenant, workspace, project, or team installs, choose scoped mode before generating schema
artifacts:

```bash
bunx betterfeedback@latest init --mode scoped --schema-prefix acme_feedback_
```

This writes a reviewable `.betterfeedback/manifest.json`, agent prompts under
`.betterfeedback/prompts`, Prisma schema and migration artifacts under `.betterfeedback/prisma`,
and app-owned setup files under `betterfeedback/`.

Fresh installs are native-first. If the host has compatible shadcn-style primitives, the generated
UI imports those app components and the manifest records the selected `uiProfile`. If no compatible
UI exists or fallback is requested, BetterFeedback creates its fallback Godmode inventory.

Generated UI surfaces:

- `betterfeedback/components/feedback-widget.tsx`
- `betterfeedback/components/feedback-widget.module.css`
- `betterfeedback/components/moderation-panel.tsx`
- `betterfeedback/components/kanban-board.tsx`

Fallback-only UI inventory:

- `betterfeedback/components/ui/button.tsx`
- `betterfeedback/components/ui/badge.tsx`
- `betterfeedback/components/ui/card.tsx`
- `betterfeedback/components/ui/godmode-ui.module.css`

If the app already has shadcn/ui, the generated prompt names the selected local imports, CSS file,
and shell hints for the agent. If not, keep the generated fallback primitives until the app has its
own component system. Godmode is Luminar:
`/Users/ace/personal/godmode` is the canonical Luminar design source of truth for those fallback primitives.

## 2. Install Packages

```bash
bun add @betterfeedback/core @betterfeedback/http @betterfeedback/next @betterfeedback/prisma @betterfeedback/react
```

Add optional packages only when you enable the corresponding adapter. For example, install
`@betterfeedback/resend` when you wire email notifications through Resend.

For local unpublished host-app trials, build packed tarballs from the BetterFeedback repo instead of
hand-writing symlinks:

```bash
bun run pack:local
```

The command writes ignored tarballs to `.betterfeedback-packs/` and prints a `bun add file:...`
command you can run from the host app.

## 3. Give The Prompts To Your Agent

The CLI cannot safely infer your auth, permissions, tenancy, Prisma client, storage, email policy,
or UI placement. Give your coding agent this handoff:

```text
Use the BetterFeedback prompt files in .betterfeedback/prompts/.
Wire the generated app-owned BetterFeedback files into this app's existing auth, permissions,
scope, Prisma client, Next.js route, and UI conventions.
Do not overwrite app-owned edits.
Run betterfeedback doctor when finished and fix any failed checks.
```

The prompt files cover:

- current user adapter
- capability-based permission adapter
- scope resolver
- rate-limit adapter
- optional storage adapter
- optional notification adapter
- Next.js route handler
- UI placement and design-system fit
- doctor-driven fixes

## 4. Wire The First Proof Path

Use the host app's real Prisma client:

```ts
import { createPrismaBetterFeedbackRepository } from "@betterfeedback/prisma";
import { prisma } from "@/lib/prisma";

export const repository = createPrismaBetterFeedbackRepository(prisma);
```

Mount the route:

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

Render the widget:

```tsx
import { BetterFeedbackWidget } from "@/betterfeedback/components/feedback-widget";

export default function FeedbackPage() {
  return <BetterFeedbackWidget />;
}
```

Render the board-level kanban view where admins or maintainers triage Bug Reports and Feature Requests:

```tsx
import { BetterFeedbackKanbanBoard } from "@/betterfeedback/components/kanban-board";

export default function FeedbackBoardPage() {
  return <BetterFeedbackKanbanBoard />;
}
```

Render the permission-gated moderator queue where admins triage incoming feedback:

```tsx
import { BetterFeedbackModerationPanel } from "@/betterfeedback/components/moderation-panel";

export default function FeedbackAdminPage() {
  return <BetterFeedbackModerationPanel />;
}
```

Review `.betterfeedback/prisma/schema.prisma` and
`.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql` before applying database changes
through the host app's normal migration process. Then review and adapt
`.betterfeedback/prisma/seed.sql` and run it after migrations so the default board and status exist.
The default seed creates Bug Reports and Feature Requests boards; keep those slugs unless the app
also updates generated UI defaults or passes `defaultBoardSlug`.

## 5. Run Doctor

```bash
bunx betterfeedback@latest doctor
```

Doctor should be part of setup and every upgrade. Production-facing installs should not ignore
failed checks. Warnings are expected while generated stubs are still present; finished setup should
wire real current-user, permissions, scope, repository, rate-limit, route, and intentional
notification/storage policy.

Use JSON output for agents and CI:

```bash
bunx betterfeedback@latest doctor --json
```

Warnings and failures include `promptPath` when a generated setup prompt can help the agent fix
that specific area.

## 6. Prove It Locally

The repo includes a runnable first-proof-path example:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn dev
bun run --filter @betterfeedback/example-next-prisma-shadcn doctor
bun run --filter @betterfeedback/example-next-prisma-shadcn test:browser
```

It exercises submit, vote, downvote, clear vote, comment, pending and locked states, notification
preferences, attachment-disabled errors, board switching, kanban status movement, moderator status
changes, hide/show, lock/unlock, soft delete, duplicate marking, and explicit merge with disabled
copy/move data-policy choices.

Run the full browser proof before release or after UI-affecting changes:

```bash
bun run check:release
```

That clears stale TypeScript build info, runs the fast repo checks and example doctors, then
exercises the public feedback board plus private reports examples in Chromium desktop and mobile
viewports.

## Upgrade Rule

Generated files become app-owned. BetterFeedback upgrades are additive: `betterfeedback upgrade`
previews missing files and edited generated files, while `betterfeedback upgrade --apply` creates
only missing files and preserves existing edits.

```bash
bunx betterfeedback@latest upgrade
bunx betterfeedback@latest upgrade --apply
bunx betterfeedback@latest doctor
```

See the detailed first-path guide in `docs/install/next-prisma-shadcn.md` and upgrade guidance in
`docs/upgrades.md`.
