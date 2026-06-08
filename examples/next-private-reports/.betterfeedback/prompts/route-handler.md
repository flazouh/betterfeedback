# BetterFeedback Route Handler Setup Prompt

Wire BetterFeedback into this app's Next.js App Router and Prisma client.

Agent task:

1. Replace `betterfeedback/repository.ts` with `createPrismaBetterFeedbackRepository(prisma)` using the app's existing Prisma client.
2. Create `app/api/betterfeedback/feedback/route.ts` or the nearest equivalent route file.
3. Re-export `GET`, `POST`, `PUT`, `PATCH`, and `runtime` from `betterfeedback/route-handlers.ts`.
4. Paste or merge `.betterfeedback/prisma/schema.prisma` into the app's Prisma schema.
5. Review `.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql` before running Prisma Migrate.
6. Run `betterfeedback doctor` and add a small request-level test for signed-in create/list/comment/vote feedback.

Constraints:

- Keep the generated schema and route glue app-owned and reviewable.
- Do not add foreign keys to the app's user table; use user snapshots and host user ids.
- Keep route handlers on the Node.js runtime for database-backed flows.
- Fail closed when current user, permissions, or scope cannot be resolved.
