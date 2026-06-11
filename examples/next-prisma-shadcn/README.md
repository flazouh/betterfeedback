# Next.js + Prisma + shadcn Example

Runnable first proof path for a BetterFeedback install inside a Next.js App Router app.

This example includes the generated app-owned install surface:

- `.betterfeedback/manifest.json`
- `.betterfeedback/prompts/*.md`
- `.betterfeedback/prisma/schema.prisma`
- `.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql`
- `prisma/schema.prisma`
- `prisma/migrations/0001_betterfeedback_init/migration.sql`
- `prisma/seed.sql`
- `prisma.config.ts`
- `betterfeedback/*` adapter, route, scope, and UI files
- `app/api/betterfeedback/feedback/route.ts`
- `components.json` with shadcn `new-york` settings
- a user feedback widget and moderator triage panel

The runtime uses an in-memory repository seeded with feedback and moderation capabilities so the app
can run without a Postgres service. The Prisma schema and migration artifacts are still present
because they are the app-owned database handoff for production installs.

To exercise the database handoff against a Postgres database, set `DATABASE_URL`, then run:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn db:setup
```

That applies the BetterFeedback migration and seeds the default Bug Reports and Feature Requests
boards plus their MVP semantic statuses: under review, planned, in progress, shipped, and closed.

The page exercises the user loop: submit feedback, view scoped feedback, upvote, downvote, clear a
vote, comment, and see semantic status labels. The moderator panel exposes status changes,
hide/show, lock/unlock, soft delete, duplicate marking, and merge choices with explicit comment,
vote, and attachment policies.

Run it:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn dev
```

Check the install:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn doctor
```

A healthy example reports no failures or warnings. Rate limits are wired through the app-owned
adapter, and notifications are explicitly disabled with `notificationsDisabled = true` so doctor can
distinguish intentional local policy from unfinished provider glue.

Build it:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn build
```

Run the route smoke tests:

```bash
bun test examples/next-prisma-shadcn/src/route-smoke.test.ts
```

Run the browser proof:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn test:browser
```

For the full production install path, see [../../docs/install/next-prisma-shadcn.md](../../docs/install/next-prisma-shadcn.md).
