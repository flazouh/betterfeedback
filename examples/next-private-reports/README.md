# Next.js Private Reports Example

Runnable second full-stack BetterFeedback example for a private bug-reporting surface inside a
Next.js App Router app.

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
- a private report widget and moderator triage panel

The runtime uses an in-memory repository seeded with feedback and moderation capabilities so the app
can run without a Postgres service. The Prisma schema and migration artifacts are still present
because they are the app-owned database handoff for production installs.

To exercise the database handoff against a Postgres database, set `DATABASE_URL`, then run:

```bash
bun run --filter @betterfeedback/example-next-private-reports db:setup
```

That applies the BetterFeedback migration and seeds the default Bug Reports and Feature Requests
boards plus their MVP semantic statuses: under review, planned, in progress, shipped, and closed.

The page exercises a private reports loop: submit a report, see only the signed-in user's own
reports in the normal view, comment on the report, and keep moderator review separate through the
moderation endpoint. This example exists to prove a different integration surface than the public
feedback board in `examples/next-prisma-shadcn`.

Run it:

```bash
bun run --filter @betterfeedback/example-next-private-reports dev
```

Check the install:

```bash
bun run --filter @betterfeedback/example-next-private-reports doctor
```

A healthy example reports no failures or warnings. Rate limits are wired through the app-owned
adapter, and notifications are explicitly disabled with `notificationsDisabled = true` so doctor can
distinguish intentional local policy from unfinished provider glue.

Build it:

```bash
bun run --filter @betterfeedback/example-next-private-reports build
```

Run the route smoke tests:

```bash
bun test examples/next-private-reports/src/route-smoke.test.ts
```

For the full production install path, see [../../docs/install/next-prisma-shadcn.md](../../docs/install/next-prisma-shadcn.md).
