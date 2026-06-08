# BetterAuth Source Notes

Source pass performed against `better-auth/better-auth` on 2026-06-08.

BetterAuth is useful inspiration because it proves a large open-source, framework-agnostic TypeScript product can grow through a core package, adapter packages, integrations, CLI generators, examples, e2e tests, and docs without becoming a hosted-only SaaS. BetterFeedback should not copy its auth-specific internals, but it should borrow several structural moves.

## Patterns To Borrow

- **Adapter conformance package.** BetterAuth has `@better-auth/test-utils` with reusable adapter suites for CRUD, joins, transactions, ID modes, and edge behavior. BetterFeedback now starts this path with `@betterfeedback/test-utils`, whose repository contract suite checks boards/statuses, feedback CRUD, scope isolation, votes including downvotes and clears, comments, attachments, notification preferences, and activity writes. Keep expanding it before adding more repository, storage, notification, or rate-limit adapters.
- **Generator API exports.** BetterAuth's CLI exports schema generator APIs from `packages/cli/src/api.ts`, not only command-line behavior. BetterFeedback should keep CLI internals reusable for agents and tests, especially manifest planning, Prisma artifacts, import/export dry-runs, and setup prompt generation.
- **Schema generate/apply split.** BetterAuth separates schema generation from migration application. BetterFeedback already leans this way with generated Prisma artifacts, dry-run upgrades, and manifest hashes; keep strengthening that boundary so users review DB changes before applying them.
- **Composable feature schema.** BetterAuth plugins can contribute table and field schema that core merges before adapters generate concrete ORM output. BetterFeedback should adapt that into additive feature units: each new shipped feature should declare its tables, generated files, prompts, doctor checks, docs, and upgrade behavior so existing installs can opt in without rewrites.
- **Optional peer dependency packages.** BetterAuth packages adapters and integrations separately with optional peer dependencies. BetterFeedback's future Drizzle, TanStack Start, NestJS, tRPC, Resend-like providers, and storage adapters should follow that shape rather than bloating core.
- **Config/path discovery.** BetterAuth searches many likely config paths and resolves TypeScript path aliases from tsconfig/jsconfig. BetterFeedback doctor now resolves shadcn primitive paths through `components.json` plus `tsconfig.json`/`jsconfig.json`; keep extending that approach for future host app imports.
- **Postmortems for recurring integration traps.** BetterAuth stores postmortems for repeated framework mistakes, such as client/server import boundaries and TanStack Start server imports. BetterFeedback should start a similar `docs/postmortems/` or `docs/solutions/` track when integration bugs recur.
- **Real-app boundary tests.** BetterAuth postmortems explicitly call out mocks that failed to model real Next.js behavior. BetterFeedback should keep adding real Next.js example tests for route handlers, UI, scope, shadcn fit, and generated file ownership instead of trusting unit mocks alone.
- **Package export discipline.** BetterAuth exposes explicit subpaths for client, server, plugins, adapters, and test utilities. BetterFeedback should preserve clear subpaths for `core`, `react`, `next`, adapters, future test utilities, and any agent-facing APIs.

## Patterns To Adapt Carefully

- **Telemetry.** BetterAuth has a telemetry package and CLI events. BetterFeedback can learn from their redaction posture, but should not add telemetry until there is a clear opt-in story. Our moat is ownership and trust; surprise telemetry would cut against that.
- **Plugin ecosystem.** BetterAuth's plugin ecosystem is a strength, but BetterFeedback should avoid introducing a public plugin abstraction before the first production path is boringly reliable. Internal feature units are useful now; third-party plugins can wait until adapter contracts, generated app-owned code, and upgrade recovery are boring.
- **Interactive CLI complexity.** BetterAuth's init flow is rich. BetterFeedback should keep the setup experience sexy, but agent-ready prompts and deterministic `--json` output matter more than many nested prompts.

## Immediate BetterFeedback Follow-Ups

- Extend tsconfig/jsconfig-aware alias resolution beyond shadcn primitives when future doctor checks need to inspect generated imports.
- Expand `@betterfeedback/test-utils` beyond the first repository contract suite before adding more repository/storage adapters.
- Define an internal feature-unit manifest shape before adding GitHub issue linking or background-agent automation, so those features ship as additive upgrades instead of ad hoc files.
- Add a server/client import-boundary check once BetterFeedback has distinct server-only and client-safe subpaths beyond the current package split.
- Keep documenting recurring mistakes as named postmortems instead of letting fixes live only in PR memory.
