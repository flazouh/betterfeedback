# BetterFeedback Feature Units

Feature units are BetterFeedback's internal upgrade shape. They are not a public plugin ecosystem.

The goal is to keep future features additive: existing installs should be able to adopt new files,
schema artifacts, prompts, and checks without silently rewriting app-owned code.

## Contract

Every feature unit must declare:

- `id`: stable internal unit id.
- `featureNames`: string names stored in `.betterfeedback/manifest.json` for backward-compatible install state.
- `schemaArtifacts`: reviewable app-owned database artifacts, or an intentionally empty list when the feature has no database surface.
- `generatedFiles`: app-owned or BetterFeedback-owned files the CLI can create additively.
- `prompts`: agent-ready setup prompts for host-owned glue.
- `doctorChecks`: install health checks that prove risky glue, not only file presence.
- `docs`: user-facing docs that explain setup, security, and upgrade expectations.
- `tests`: repo tests that prove the unit's runtime and install behavior.
- `upgradePolicy`: additive policy, app-owned file preservation, database review requirements, and recovery steps.

## Current Unit

`core-feedback` covers the v0.1 generated-and-tested path: Next.js App Router, Prisma/Postgres,
React, shadcn-style UI, setup prompts, doctor checks, import/export, notifications, storage,
permissions, scope, and app-owned upgrade behavior.

The manifest still records simple feature names such as `cli`, `doctor`, `prompts`, and `prisma`.
Those names are now derived from the internal unit contract so old installs remain compatible while
new units can be added deliberately.

## Future Units

GitHub issue linking, background-agent triage, changelog generation, or provider-specific
integrations should land as feature units before they become public-facing capabilities.

Do not add those features as ad hoc files. A new unit should define its schema, generated files,
prompts, doctor checks, docs, tests, and additive upgrade behavior in one place before the feature is
advertised as installable.
