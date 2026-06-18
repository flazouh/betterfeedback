# BetterFeedback

Add feedback boards to your app without sending users to a separate portal.

BetterFeedback is open-source, app-native feedback infrastructure for the AI-built app era. It installs reviewable code, database schema, route handlers, adapters, prompts, and UI into your application so feedback becomes part of your product instead of a rented SaaS silo.

AI makes it cheaper to ship apps. That makes user feedback and bug reports more valuable, not less. The teams that win will learn from users faster, turn that feedback into work faster, and keep the feedback loop close to the product. BetterFeedback is built for that world: apps built for users, with users, from inside the app codebase.

## What You Get

In a few minutes, BetterFeedback gives your app:

- Bug Reports and Feature Requests boards by default.
- A submit flow for user feedback, bug reports, comments, upvotes, downvotes, and clear vote.
- A moderator surface with board switching, workflow statuses, kanban triage, duplicate tracking, merge flows, locking, hiding, and soft deletion.
- App-owned Prisma/Postgres schema and migrations.
- App-owned route handlers for `GET`, `POST`, `PUT`, `PATCH`, and `DELETE`.
- Permission, scope, current-user, rate-limit, storage, and notification adapter hooks.
- Generated setup prompts your coding agent can use to finish the app-specific glue.
- native-first shadcn-style UI generation when your app already has compatible primitives, with fallback components when it does not.
- Additive upgrades that create missing files without silently overwriting app-owned edits.

## Why App-Owned Matters

Most feedback tools ask you to embed someone else's product into yours. BetterFeedback takes the opposite path.

```text
your app
  betterfeedback/ generated code
  .betterfeedback/ manifest, prompts, schema, migrations
  your auth, permissions, scope, storage, rate limits
  your database
  your design system

BetterFeedback packages
  typed contracts, services, generators, adapters, tests
```

The installed surface belongs to the host app:

- Code lives in the app repo.
- Database schema and migrations are reviewable app artifacts.
- UI is editable and should match the host design system.
- Auth, permissions, scope, rate limits, and storage stay host-owned.
- Data stays in the app database.
- Upgrades are additive and preserve edited app-owned files.

That ownership is part of the moat. The next layer is feedback-to-work automation: GitHub issue linking, status sync, and background agents that triage or act on feedback under the host app's permissions and audit trail.

## How It Compares

Most popular feedback tools are managed products: you create a portal, embed a widget, connect integrations, or build against their API. That can be exactly right when you want a hosted product-management workspace. BetterFeedback is for the different case: you want the feedback system to become app code, app UI, and app data.

| Product | Best fit | Integration model | Feedback data | UI and code ownership |
| --- | --- | --- | --- | --- |
| BetterFeedback | Product teams that want feedback boards inside their own app codebase | Generates app-owned files, schema, migrations, adapters, prompts, route handlers, and UI | Your database | Your repo and design system |
| [Canny](https://canny.io/) | Hosted feedback portal, roadmap, and prioritization workflows | Hosted portal, embeddable widget, or custom UI built against the Canny API | Canny | Canny portal/widget, or your custom UI backed by Canny |
| [UserVoice](https://uservoice.com/) | Enterprise feedback intake, customer intelligence, and product decision workflows | Web portal, forums, widgets, SSO, and integrations | UserVoice | UserVoice portal/widget and configuration |
| [Productboard](https://www.productboard.com/) | Product-management teams that need feedback, insights, prioritization, and roadmap alignment | Productboard workspace with portals, integrations, APIs, and roadmaps | Productboard | Productboard workspace and portal surfaces |
| [Featurebase](https://www.featurebase.app/) | Hosted feedback, support, changelog, and roadmap workflows in one tool | Public or embedded feedback portal, widgets, changelog, and integrations | Featurebase | Featurebase portal/widget with theme customization |
| [Nolt](https://nolt.io/) | Lightweight feedback boards, roadmap, kanban, and changelog | Hosted boards embedded through iframe, modal, button, SSO, and API | Nolt | Nolt-hosted boards and embeds |

The difference is not "hosted tools are bad." The difference is ownership. If you want a managed feedback portal, use one. If you want your agent and your engineers to own the code, database, UI, permissions, and upgrade path inside the product, BetterFeedback is built for that.

## Status

BetterFeedback is pre-1.0 and actively evolving. The first production-grade path targets Bun, Next.js App Router, Prisma/Postgres, React, and shadcn-style UI.

Use it today if you are comfortable reviewing generated files, wiring app-specific adapters, running `betterfeedback doctor`, and using the generated prompts with your own coding agent. APIs and generated file inventories may change before the first stable release.

## Quick Start

```bash
bunx betterfeedback@latest init
bunx betterfeedback@latest setup --apply
bunx betterfeedback@latest doctor
```

`init` writes app-owned files and records a reviewable `uiProfile` in `.betterfeedback/manifest.json`. When your app exposes compatible shadcn-style primitives, generated UI imports those native components. When no compatible UI exists, BetterFeedback creates fallback primitives instead.

After `init`, run `setup` to apply high-confidence mechanical glue such as route mounting, Prisma model merging, and Prisma repository wiring. Then give `.betterfeedback/prompts/*.md` to your coding agent for semantic app setup: current user, permissions, scope, optional storage, notifications, and UI placement. Rerun `doctor` until the install is healthy.

For the full early-tester path, start with [docs/install/quickstart.md](docs/install/quickstart.md). The first generated proof path is documented in [docs/install/next-prisma-shadcn.md](docs/install/next-prisma-shadcn.md).

## Generated Files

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
- `betterfeedback/scope.ts`
- `betterfeedback/components/feedback-widget.tsx`
- `betterfeedback/components/feedback-widget.module.css`
- `betterfeedback/components/moderation-panel.tsx`
- `betterfeedback/components/kanban-board.tsx`

Fallback-only UI inventory:

- `betterfeedback/components/ui/button.tsx`
- `betterfeedback/components/ui/badge.tsx`
- `betterfeedback/components/ui/card.tsx`
- `betterfeedback/components/ui/godmode-ui.module.css`
- `betterfeedback/lib/utils.ts`

Generated files are intentionally boring: they are meant to be reviewed, edited, committed, and upgraded like the rest of your app.

## Supported Today

Generated and tested:

- Bun
- Next.js App Router
- React
- Prisma
- Postgres
- shadcn-style UI
- Framework-neutral Fetch Request/Response through `@betterfeedback/http`

Future-compatible adapter targets are intentionally kept behind package boundaries: Drizzle, tRPC, TanStack Start, NestJS, and Hono / Elysia-style HTTP. Do not describe these targets as generated-and-tested yet; the core must stay framework-agnostic.

See [docs/install/compatibility.md](docs/install/compatibility.md) for generated, tested, and future-compatible support levels.

## Packages

Available now:

- `@betterfeedback/cli`: install, setup, doctor, status, additive upgrade, uninstall dry-run, import, and export commands.
- `@betterfeedback/core`: Effect schemas, service contracts, permissions, scope, repository contracts, notifications, and domain logic.
- `@betterfeedback/http`: framework-neutral HTTP request handling.
- `@betterfeedback/next`: Next.js App Router route factory.
- `@betterfeedback/react`: hooks, client helpers, and generated UI-facing behavior.
- `@betterfeedback/prisma`: Prisma schema, migration, and repository adapter helpers.
- `@betterfeedback/test-utils`: repository adapter conformance tests for custom integrations.

Reserved adapter boundaries:

- `@betterfeedback/drizzle`
- `@betterfeedback/trpc`
- `@betterfeedback/resend`

## CLI

```bash
betterfeedback init [directory]
betterfeedback setup [directory]
betterfeedback setup [directory] --apply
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

Use `betterfeedback init --mode scoped --schema-prefix acme_feedback_` when feedback must be isolated by tenant, workspace, project, or team from the first generated migration.

`upgrade` defaults to a dry run. `upgrade --apply` creates only missing BetterFeedback files and preserves existing app-owned edits.

`uninstall` is also a dry run. It inventories tracked files and manual cleanup steps without deleting app-owned code, database tables, dependencies, routes, or feedback data.

Use `--json` with any command when a coding agent or CI job needs structured output.

## Try The Proof Apps

Next.js + Prisma + shadcn proof path:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn dev
bun run --filter @betterfeedback/example-next-prisma-shadcn doctor
bun run --filter @betterfeedback/example-next-prisma-shadcn test:browser
```

This example shows the normal app flow: Bug Reports and Feature Requests boards, board switcher, feedback submission, voting, comments, native shadcn imports, moderator triage, and kanban status movement.

Next.js private reports proof path:

```bash
bun run --filter @betterfeedback/example-next-private-reports dev
bun run --filter @betterfeedback/example-next-private-reports doctor
bun run --filter @betterfeedback/example-next-private-reports test:browser
```

This example uses the same app-owned Next.js, React, Prisma, and shadcn install surface, but configures private reports so authors can see their own reports while moderators keep a separate triage path.

React headless demo:

```bash
bun run --filter @betterfeedback/example-react-headless dev
```

The headless demo uses the React package, Next route factory, core in-memory repository, scoped permissions, seeded feedback, downvotes, and comments. See [examples/react-headless](examples/react-headless).

## Docs

| Need | Start here |
| --- | --- |
| Install the first proof path | [docs/install/quickstart.md](docs/install/quickstart.md) |
| Wire Next.js, Prisma, and shadcn | [docs/install/next-prisma-shadcn.md](docs/install/next-prisma-shadcn.md) |
| Check support levels | [docs/install/compatibility.md](docs/install/compatibility.md) |
| Understand permissions and scope | [docs/security/permissions-and-scope.md](docs/security/permissions-and-scope.md) |
| Review production readiness | [docs/security/production-checklist.md](docs/security/production-checklist.md) |
| Plan upgrades | [docs/install/upgrade.md](docs/install/upgrade.md) and [docs/upgrades.md](docs/upgrades.md) |
| Preview uninstall cleanup | [docs/install/uninstall.md](docs/install/uninstall.md) and [docs/uninstall.md](docs/uninstall.md) |
| Import or export feedback data | [docs/reference/import-export.md](docs/reference/import-export.md) |
| Inspect activity events | [docs/reference/events.md](docs/reference/events.md) |
| Review release criteria | [docs/release-checklist.md](docs/release-checklist.md) |
| Record early tester evidence | [docs/release-evidence/early-tester-template.md](docs/release-evidence/early-tester-template.md) |
| Native UI generation evidence | [docs/release-evidence/native-ui-generation-2026-06-11.md](docs/release-evidence/native-ui-generation-2026-06-11.md) |
| Understand additive feature units | [docs/architecture/feature-units.md](docs/architecture/feature-units.md) |
| Read BetterAuth source inspiration | [docs/research/betterauth-source-notes.md](docs/research/betterauth-source-notes.md) |

## Development

```bash
bun install
bun run check
bun run check:release
```

`bun run check` clears stale TypeScript build info, then runs typecheck, tests, package builds, publint, and example builds.

`bun run check:release` adds example doctor health plus the full browser proof gate before release. It exercises the Next.js feedback board and private reports examples in Chromium desktop and mobile viewports.

## Contributing

This repository uses Bun. Before opening changes, run the narrow test for the package you touched, then run `bun run check` when the change crosses package boundaries. For release-facing work, run `bun run check:release`.

Keep changes additive where possible. Generated app-owned files should preserve local user edits, and compatibility work should include doctor coverage or fixture coverage that proves the upgrade path.

Use GitHub issues for bug reports, feature requests, and integration friction. Include the host framework, package manager, database adapter, UI system, and the relevant `betterfeedback doctor` output when reporting setup problems.

## License

MIT. See [LICENSE](LICENSE).
