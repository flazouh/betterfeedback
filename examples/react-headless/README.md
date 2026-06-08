# BetterFeedback React Demo

Runnable app-style demo for the BetterFeedback React surface.

The demo uses the Godmode visual system from `/Users/ace/personal/godmode`. Godmode is Luminar:
that repo root is the canonical Luminar design source of truth. It provides shadcn `new-york` geometry from `packages/extension/components.json`,
the injected product surface from `packages/extension/src/styles/app.css`, primitive geometry from `packages/ui/src/components/{button,card,badge}.tsx`, shared tokens from
`packages/ui/src/styles/tokens.css`, landing typography from `packages/landing/src/styles.css` and
`packages/landing/public/fonts/Matter-*.woff2`, borderless surfaces, tight controls, and iris
accents. This is the intended starter/fallback style when a host app does not already provide a
shadcn component set.

It shows the current working product loop:

- seeded feedback
- upvotes and downvotes
- clear vote
- comments
- scoped in-memory data
- host-user snapshots
- permission adapter approval
- route handlers exercised through a local Web Request/Response bridge

Run it:

```bash
bun run --filter @betterfeedback/example-react-headless dev
```

Then open the printed local URL. You can submit new feedback, vote an item up or down, clear your vote, and add comments without a backend server because the demo bridges the client to the Next route factory in memory.

The screenshot-worthy story this demo should communicate:

```text
Users report bugs and requests inside the product.
The app owns the feedback code, route glue, schema path, permissions, scope, and data.
GitHub linking and background agents are the next layer on top of the same activity trail.
```
