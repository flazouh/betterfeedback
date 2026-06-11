# Release Checklist

Use this before tagging a BetterFeedback v0.1 release or handing the project to an early tester.
The checklist maps the origin requirements and success criteria to evidence a maintainer, tester,
or coding agent can actually verify.

## Repo Proof

Run these from the repo root:

```bash
bun run check:release
```

`bun run check:release` runs `bun run check`, `bun run check:doctor`, and
`bun run test:browser:all`. That clears stale TypeScript build info, then covers typecheck, Bun
tests, package builds, publint, example builds, example doctor health, and the public feedback
board plus private reports browser proof in Chromium desktop and mobile viewports.

To inspect the example install health directly:

```bash
bun run --filter @betterfeedback/example-next-prisma-shadcn doctor
bun run --filter @betterfeedback/example-next-private-reports doctor
```

Both example doctors should report no failures and no warnings.

## Origin Acceptance Map

| Origin acceptance | Evidence to collect |
|---|---|
| AE1 init is idempotent and non-destructive | `bun test packages/cli/src/manifest.test.ts`; confirm `init is idempotent` and `upgrade` tests pass. |
| AE2 current-user prompt avoids app-user foreign keys | `bun test packages/cli/src/manifest.test.ts`; generated `.betterfeedback/prompts/current-user-adapter.md` must mention host user ids, snapshots, and avoiding app-user foreign keys. |
| AE3 user snapshots survive host user changes | `bun test packages/core/src/users.test.ts packages/core/src/privacy.test.ts`. |
| AE4 permission and scope deny cross-scope access | `bun test packages/core/src/permissions.test.ts packages/core/src/feedback-service.test.ts`. |
| AE5 scoped mode fails closed without a resolver | `bun test packages/core/src/scope.test.ts packages/cli/src/doctor.test.ts`. |
| AE6 private reports hide other authors from normal views | `bun test examples/next-private-reports/src/route-smoke.test.ts` and `bun run --filter @betterfeedback/example-next-private-reports test:browser`. |
| AE7 semantic status keys drive shipped/status behavior | `bun test packages/core/src/feedback-service.test.ts packages/cli/src/release-readiness.test.ts`; status-change activity must record semantic `statusKey` even when the app renames the display label. |
| AE8 voting supports upvote, downvote, clear vote, and presentation | `bun test packages/core/src/feedback-service.test.ts packages/react/src/index.test.tsx` and the public board browser proof. |
| AE9 duplicate and explicit merge are audited with policy choices | `bun test packages/core/src/feedback-service.test.ts packages/prisma/src/index.test.ts` and the public board browser proof. |
| AE10 attachments require storage plus validation | `bun test packages/core/src/feedback-service.test.ts packages/cli/src/doctor.test.ts`; doctor must fail unsafe public attachment URLs for scoped installs or private report boards, and private reports browser proof must show configured attachment metadata access. |
| AE11 notifications are optional and preferences use signed tokens | `bun test packages/core/src/notifications.test.ts packages/resend/src/index.test.ts packages/core/src/feedback-service.test.ts`; notification hook payloads must use public snapshot redaction before recipient selection, preference filtering, or provider delivery. |
| AE12 upgrades preserve edited generated files | `bun test packages/cli/src/manifest.test.ts examples/next-prisma-shadcn/src/install-smoke.test.ts`. |
| AE13 import/export dry-runs validate relationships and redaction | `bun test packages/core/src/import-export.test.ts packages/cli/src/index.test.ts`. |
| AE14 headless APIs expose the generated UI state envelope | `bun test packages/react/src/index.test.tsx examples/react-headless/src/demo-client.test.ts`. |
| AE15 generated prompts require contract checks for glue | `bun test packages/cli/src/manifest.test.ts packages/cli/src/release-readiness.test.ts`. |

## Early Tester Evidence

The repo can prove the generated path. The following success criteria require real app evidence and
must not be claimed until recorded. Use
[docs/release-evidence/early-tester-template.md](release-evidence/early-tester-template.md) for each
real host app install.

External app trials:

- [Luminar HTTP worktree test - 2026-06-11](release-evidence/luminar-http-worktree-2026-06-11.md)
- [Godmode worktree test - 2026-06-08](release-evidence/godmode-worktree-2026-06-08.md)

| Success criterion | Evidence to record |
|---|---|
| Median init-to-visible-board time under 15 minutes | Three timed installs with start/end timestamps, app stack, scope mode, and unresolved warnings. |
| At least three real apps install without founder assistance | App names or anonymized identifiers, commit/PR links, doctor output, and whether generated prompts were sufficient. |
| At least one multi-tenant app installs without cross-scope exposure | Scoped install config, cross-scope denial test, and reviewer sign-off. |
| At least one app enables private reports with attachments | Host storage adapter, attachment validation config, private report browser or route proof, and signed/permission-gated URL policy. |
| At least one app upgrades without data loss or silent overwrites | Before/after manifest, upgrade dry-run output, backup/export command, and post-upgrade doctor output. |

## Release Notes Guardrails

- Do not describe Drizzle, tRPC, TanStack Start, NestJS, Hono, or Elysia as generated-and-tested.
- Do not claim hosted BetterFeedback, managed auth, managed tenancy, managed storage, or managed rate limiting.
- Do not claim GitHub issue linking or background agents are implemented; describe them as the next strategic layer supported by stable events, permissions, scope, and audit history.
- Do not claim external success criteria until the early tester evidence above exists.
