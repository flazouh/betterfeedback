# BetterFeedback

App-native feedback infrastructure for the AI-built app era.

AI makes it cheaper to ship apps. That makes user feedback and bug reports more valuable, not less: the scarce advantage is knowing what users need, what broke, and what work matters next. BetterFeedback is the five-minute, app-owned feedback loop for that world.

BetterFeedback does not send your users to a separate portal. It installs reviewable code, schema artifacts, route glue, adapters, prompts, and UI into the host app so the app owns the feedback system and can evolve it like the rest of the product.

## Status

BetterFeedback is pre-1.0 and actively evolving. The current focus is a production-grade app-owned install path for Bun, Next.js, Prisma/Postgres, React, and shadcn-style design systems, with additive upgrades so existing installs can move forward without losing local edits.

Expect APIs and generated file inventories to change before the first stable release. The project is ready for early testers who are comfortable reviewing generated code, running `doctor`, and wiring the final host-app glue with their own agent or engineering workflow.

## What Works Now

- Bun monorepo with package builds, tests, and publint gates.
- Core service for feedback creation, scoped listing with current-user vote state, upvotes, downvotes, clear vote, comments, comment counts, attachment metadata/access, moderation state, activity, non-blocking preference-aware notification hooks, permission checks, rate-limit hooks, and fail-closed scope resolution.
- Framework-neutral HTTP handler plus a Next.js App Router route factory with `GET`, `POST`, `PUT`, `PATCH`, and `DELETE` handlers for feedback, votes, comments, attachments, and moderation.
- Prisma/Postgres schema and migration generators with app-owned SQL artifacts.
- Prisma repository adapter for boards, statuses, feedback, votes, comments, attachments, and activity.
- Adapter conformance test utilities in `@betterfeedback/test-utils` for custom repository contracts.
- React client, hook, starter widget, and generated moderation panel for feedback, voting, clear vote, comments, comment counts, headless attachment calls, and moderator triage.
- native-first UI profile detection for shadcn-style hosts, including root apps and workspace UI packages, with fallback primitives only when native fit is missing or intentional.
- CLI commands: `init`, `doctor`, `status`, additive `upgrade` / `upgrade --apply`, and dry-run `uninstall`, with terminal handoff prompts for coding agents.
- Generated setup prompts for the app-specific auth, permissions, rate-limit, storage, notification, scope, route, and UI glue a coding agent should finish.
- Runnable React headless demo with seeded feedback, downvotes, and comments.
- Runnable Next.js proof app with user feedback and moderator triage surfaces.

## First Install Path

```bash
bunx betterfeedback@latest init
bunx betterfeedback@latest doctor
```

`init` writes app-owned files and records a reviewable `uiProfile` in `.betterfeedback/manifest.json`.
When the host exposes compatible shadcn-style primitives, generated UI imports those native
components. When no compatible UI exists, BetterFeedback creates its fallback inventory instead.

Core generated files include:

- `.betterfeedback/manifest.json`
- `.betterfeedback/prompts/*.md`
- `.betterfeedback/prisma/schema.prisma`
- `.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql`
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

Fallback-only UI inventory:

- `betterfeedback/components/ui/button.tsx`
- `betterfeedback/components/ui/badge.tsx`
- `betterfeedback/components/ui/card.tsx`
- `betterfeedback/components/ui/godmode-ui.module.css`
- `betterfeedback/lib/utils.ts`

Then give the prompt files to your coding agent, wire the host app's current user, permissions, scope, Prisma client, optional storage, and UI placement, and rerun `doctor`.

See [docs/install/quickstart.md](docs/install/quickstart.md) for the canonical early-tester flow.
See [docs/install/next-prisma-shadcn.md](docs/install/next-prisma-shadcn.md).
See [docs/install/compatibility.md](docs/install/compatibility.md) for generated, tested, and future-compatible support levels.

Privacy defaults are documented in [docs/security/privacy.md](docs/security/privacy.md).
Permissions and scope safety are documented in [docs/security/permissions-and-scope.md](docs/security/permissions-and-scope.md).
Production readiness is documented in [docs/security/production-checklist.md](docs/security/production-checklist.md).
Release readiness is documented in [docs/release-checklist.md](docs/release-checklist.md).
Early tester evidence should be recorded with [docs/release-evidence/early-tester-template.md](docs/release-evidence/early-tester-template.md).
Native UI generation evidence is recorded in [docs/release-evidence/native-ui-generation-2026-06-11.md](docs/release-evidence/native-ui-generation-2026-06-11.md).
Import/export behavior is documented in [docs/reference/import-export.md](docs/reference/import-export.md).
Activity events are documented in [docs/reference/events.md](docs/reference/events.md).
BetterAuth source inspiration is captured in [docs/research/betterauth-source-notes.md](docs/research/betterauth-source-notes.md).
Internal additive feature units are documented in [docs/architecture/feature-units.md](docs/architecture/feature-units.md).
Repository adapter conformance starts in `@betterfeedback/test-utils`.

## App-Owned Is The Moat

The package provides contracts, generators, helpers, and upgrade assistance. The installed surface belongs to the app:

- Code lives in the app repo.
- Database schema and migrations are reviewable app artifacts.
- UI is editable and should match the host design system.
- Auth, permissions, scope, rate limits, and storage stay host-owned.
- Upgrades are additive and preserve edited app-owned files.
- Data stays in the app database.

The strategic next layer is feedback-to-work automation: GitHub issue linking, status sync, and background agents that triage or act on feedback under the host app's permissions and audit trail.

## Packages

- `@betterfeedback/cli`: install, doctor, status, additive upgrade, uninstall dry-run, import, and export commands.
- `@betterfeedback/core`: Effect schemas, service contracts, permissions, scope, repository contracts, notifications, and domain logic.
- `@betterfeedback/http`: framework-neutral HTTP request handling.
- `@betterfeedback/next`: Next.js App Router route factory.
- `@betterfeedback/react`: hooks, client helpers, and generated UI-facing behavior.
- `@betterfeedback/prisma`: Prisma schema, migration, and repository adapter helpers.
- `@betterfeedback/drizzle`: Drizzle package placeholder for the next database adapter path.
- `@betterfeedback/trpc`: tRPC package placeholder for typed API integration.
- `@betterfeedback/resend`: Resend package placeholder for notification delivery.
- `@betterfeedback/test-utils`: repository adapter conformance tests for custom integrations.

## CLI

```bash
betterfeedback init [directory]
betterfeedback doctor [directory]
betterfeedback status [directory]
betterfeedback upgrade [directory]
betterfeedback upgrade [directory] --apply
betterfeedback uninstall [directory]
betterfeedback export --data ./betterfeedback-data.json --out ./betterfeedback-export.json
betterfeedback import --file ./betterfeedback-export.json
betterfeedback import --csv ./feedback.csv --existing ./betterfeedback-data.json
betterfeedback <command> [directory] --json
```

Use `betterfeedback init --mode scoped --schema-prefix acme_feedback_` when feedback must be
isolated by tenant, workspace, project, or team from the first generated migration.

`upgrade` defaults to a dry run. `upgrade --apply` creates only missing BetterFeedback files and preserves existing app-owned edits.

`uninstall` is also a dry run. It inventories tracked files and manual cleanup steps without deleting app-owned code, database tables, dependencies, or routes.

Use `--json` with any command when a coding agent or CI job needs structured output.

See [docs/install/upgrade.md](docs/install/upgrade.md) and [docs/upgrades.md](docs/upgrades.md).
See [docs/install/uninstall.md](docs/install/uninstall.md) and [docs/uninstall.md](docs/uninstall.md).

## Demo

Next.js + Prisma + shadcn proof path:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn dev
bun run --filter @betterfeedback/example-next-prisma-shadcn doctor
bun run --filter @betterfeedback/example-next-prisma-shadcn test:browser
```

The Next.js proof app exercises the install surface, native shadcn imports, Bug Reports and Feature Requests boards, board switchers, kanban triage, user loop, moderator loop, and typed setup failures: submit feedback, view scoped feedback, upvote, downvote, clear a vote, comment, see semantic status labels, change status, hide, lock, soft delete, mark duplicates, merge feedback with explicit policies, and render auth-required, permission-denied, and rate-limited states.

Next.js private reports proof path:

```bash
bun run --filter @betterfeedback/example-next-private-reports dev
bun run --filter @betterfeedback/example-next-private-reports doctor
bun run --filter @betterfeedback/example-next-private-reports test:browser
```

The private reports example uses the same app-owned Next.js, React, Prisma, and shadcn install surface, but configures the board for author-only report visibility with a separate moderator triage path.

React headless demo:

```bash
bun run --filter @betterfeedback/example-react-headless dev
```

The demo uses the React package, Next route factory, core in-memory repository, scoped permissions, seeded feedback, downvotes, and comments.

See [examples/react-headless](examples/react-headless).

## Development

```bash
bun install
bun run check
bun run check:release
```

`bun run check` clears stale TypeScript build info, then runs typecheck, tests, package builds,
publint, and example builds.
`bun run check:release` adds example doctor health plus the full browser proof gate before release.
It exercises the Next.js feedback board and private reports examples in Chromium desktop and
mobile viewports.

## Contributing

This repository uses Bun. Before opening changes, run the narrow test for the package you touched, then run `bun run check` when the change crosses package boundaries. For release-facing work, run `bun run check:release`.

Keep changes additive where possible. Generated app-owned files should preserve local user edits, and compatibility work should include doctor coverage or fixture coverage that proves the upgrade path.

Use GitHub issues for bug reports, feature requests, and integration friction. Include the host framework, package manager, database adapter, UI system, and the relevant `betterfeedback doctor` output when reporting setup problems.

## License

MIT. See [LICENSE](LICENSE).
