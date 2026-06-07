# Next.js + Prisma + shadcn Example

Runnable first proof path for a BetterFeedback install inside a Next.js App Router app.

This example includes the generated app-owned install surface:

- `.betterfeedback/manifest.json`
- `.betterfeedback/prompts/*.md`
- `.betterfeedback/prisma/schema.prisma`
- `.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql`
- `betterfeedback/*` adapter, route, scope, and UI files
- `app/api/betterfeedback/feedback/route.ts`
- `components.json` with shadcn `new-york` settings
- a user feedback widget and moderator triage panel

The runtime uses an in-memory repository seeded with feedback and moderation capabilities so the app
can run without a Postgres service. The Prisma schema and migration artifacts are still present
because they are the app-owned database handoff for production installs.

Run it:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn dev
```

Check the install:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn doctor
```

Build it:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn build
```

For the full production install path, see [../../docs/install/next-prisma-shadcn.md](../../docs/install/next-prisma-shadcn.md).
