# Godmode Worktree Test - 2026-06-08

## Context

- Host app: `/Users/ace/personal/godmode`
- Test worktree: `/Users/ace/personal/godmode/.worktrees/test-betterfeedback`
- BetterFeedback source: `/Users/ace/Documents/Codex/2026-06-07/files-mentioned-by-the-user-pasted/betterfeedback`
- CLI used: local built `packages/cli/dist/index.mjs`
- Init command:

```bash
bun packages/cli/dist/index.mjs init --mode scoped --schema-prefix lumen_feedback_ --json
```

## What Passed

- Worktree creation succeeded from `origin/main`.
- `betterfeedback init` created the expected manifest, prompts, adapters, React components, Prisma schema artifact, and SQL migration artifact.
- Scoped mode doctor initially failed closed on the generated null scope resolver, as intended.
- After minimal Godmode-specific wiring, `betterfeedback doctor --json` reported `18 pass`, `8 warn`, and `0 fail`.
- A focused generated-file TypeScript check passed:

```bash
bunx tsc -p tsconfig.betterfeedback.json --noEmit
```

## Test Wiring Applied In The Worktree

- `current-user.ts` returns a Luminar dev user snapshot.
- `scope.ts` resolves a stable `product:luminar` scope.
- `permissions.ts` explicitly handles all current BetterFeedback actions.
- `rate-limit.ts` is customized for test-worktree permissive behavior.
- `notifications.ts` exports `notificationsDisabled = true`.
- `repository.ts` points at Godmode's `getPrisma()` through `createPrismaBetterFeedbackRepository`.
- `css-modules.d.ts` was needed because the root TypeScript check did not already know CSS module imports.
- `tsconfig.betterfeedback.json` was added because Godmode's root `tsconfig.json` includes only `packages/*`, so root-level generated files are invisible to normal typecheck.

## Remaining Warnings

These warnings are expected for Godmode's current architecture and should guide future adapter work:

- BetterFeedback package dependencies are not declared in `package.json`.
- Root-level `components.json` is not found, even though Godmode has one in `packages/extension`.
- Next.js route is not mounted because Godmode's backend uses Effect Platform, not Next App Router.
- Root-level Prisma config and schema are not found because Godmode stores them under `packages/backend`.
- Root-level database scripts are not found because Prisma scripts are package-local.
- Production rate limits remain test-permissive.

## Product Friction Found

Attempting to consume unpublished BetterFeedback packages as local `file:` dependencies failed:

```text
error: Workspace dependency "@betterfeedback/core" not found
error: Workspace dependency "@betterfeedback/test-utils" not found
error: @betterfeedback/core@workspace:* failed to resolve
```

This means external-app testing currently needs manual symlinks or packaged tarballs. Before early
tester installs, BetterFeedback should provide a reliable local-consumption path, such as packed
tarballs, rewritten package manifests for prerelease artifacts, or a documented link workflow that
survives `bun install`.

## Takeaway

BetterFeedback can generate and typecheck app-owned glue inside a real Godmode worktree, but the
first generated path remains biased toward root-level Next + Prisma. Godmode exposed two important
future improvements: package-workspace awareness for monorepos and non-Next route adapter support.
