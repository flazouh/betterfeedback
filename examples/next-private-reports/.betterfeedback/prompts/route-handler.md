# BetterFeedback Route Handler Setup Prompt

Wire BetterFeedback into this app's server framework and Prisma client.

Detected route integrations:
- Next App Router: .

Agent task:

1. Replace `betterfeedback/repository.ts` with `createPrismaBetterFeedbackRepository(prisma)` using the app's existing Prisma client.
2. Paste or merge `.betterfeedback/prisma/schema.prisma` into the app's Prisma schema.
3. Review `.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql` before running Prisma Migrate.
4. Review and adapt `.betterfeedback/prisma/seed.sql`, then run it after migrations so the default boards and statuses exist.
5. If this app uses a custom repository, implement `mergeFeedbackData` for explicit copy/move merge policies or keep it unavailable so copy/move requests fail instead of silently moving votes, comments, or attachments.
6. Mount one HTTP endpoint at `/api/betterfeedback/feedback` that forwards `GET`, `POST`, `PUT`, `PATCH`, and `DELETE` to BetterFeedback.
7. Add route wiring contract checks that prove all supported methods reach the generated BetterFeedback handler instead of bypassing the core service.
8. Run `betterfeedback doctor` and add a small request-level test for signed-in create/list/comment/vote feedback.

Next.js App Router path:

1. Keep `betterfeedback/route-handlers.ts` as the shared app-owned handler module.
2. Create `app/api/betterfeedback/feedback/route.ts`, `src/app/api/betterfeedback/feedback/route.ts`, or the matching package-local App Router path.
3. Re-export `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `runtime` from `betterfeedback/route-handlers.ts`.

Fetch-compatible server path:

1. Import `createBetterFeedbackRequestHandler` from `@betterfeedback/http`.
2. Create a host-owned route module that builds `const handleBetterFeedback = createBetterFeedbackRequestHandler(betterFeedbackConfig, { boardSlug: "bug-reports" })`.
3. Convert the host framework's incoming request into a standard `Request` without dropping method, URL, headers, or body.
4. Return the resulting standard `Response`, preserving status, headers, and body.

TanStack Start path:

1. Add a server route for `/api/betterfeedback/feedback` using TanStack Start's server route API.
2. Delegate every method to `createBetterFeedbackRequestHandler(betterFeedbackConfig, { boardSlug: "bug-reports" })`.
3. Keep the UI route placement separate: TanStack Router SPA packages should mount `BetterFeedbackWidget` and `BetterFeedbackKanbanBoard` in the route tree, while the backend endpoint lives in the server package.

Effect HttpApi path:

1. Extend the host HttpApi contract with a BetterFeedback group or endpoint for `/api/betterfeedback/feedback`.
2. Implement that endpoint by calling `createBetterFeedbackRequestHandler(betterFeedbackConfig, { boardSlug: "bug-reports" })`.
3. Bridge Effect's request/response types to standard `Request` and `Response` while preserving the app's auth middleware, CORS policy, error handling, and route tests.
4. Do not bypass the existing HttpApi contract or mount an untyped side-channel route unless the app already has a reviewed escape hatch for raw Fetch handlers.

Constraints:

- Keep the generated schema and route glue app-owned and reviewable.
- Do not add foreign keys to the app's user table; use user snapshots and host user ids.
- Keep Next route handlers on the Node.js runtime for database-backed flows.
- Fail closed when current user, permissions, or scope cannot be resolved.
- Contract checks should cover signed-in create/list, signed-out auth-required, denied permission, scoped list isolation when scoped mode is enabled, explicit merge copy/move policy behavior, and malformed payloads returning `invalid_request`.
