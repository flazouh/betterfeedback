# Luminar HTTP Worktree Test - 2026-06-11

## Context

- Host app: `/Users/ace/personal/godmode`
- Test worktree: `/Users/ace/personal/godmode/.worktrees/test-betterfeedback`
- Base commit: `b9a991b` (`origin/main`)
- BetterFeedback source: `/Users/ace/Documents/Codex/2026-06-07/files-mentioned-by-the-user-pasted/betterfeedback`
- Local website URL: `http://127.0.0.1:5179/feedback`
- Backend URL: `http://localhost:8091`

## What Passed

- Deleted the stale `test-betterfeedback` worktree and recreated it from current Luminar `origin/main`.
- Ran BetterFeedback `init --mode scoped --schema-prefix lumen_feedback_`.
- Wired a scoped Luminar feedback board with app-owned generated files.
- Mounted the feedback endpoint in Luminar's Effect backend at `/api/betterfeedback/feedback`.
- Rendered the board in the Luminar Vite/TanStack Router website at `/feedback`.
- `betterfeedback doctor --json` reported `18 pass`, `8 warn`, and `0 fail`.
- Luminar checks passed:

```bash
bun run typecheck
bun run --filter @lumen/landing build
bun run --filter @lumen/backend test
```

- Browser proof passed:
  - `GET /api/betterfeedback/feedback` returned `200`.
  - `GET /api/betterfeedback/feedback?boards=1` returned `200`.
  - `POST /api/betterfeedback/feedback` returned `200`.
  - Submitted item appeared on the page: `HTTP adapter proof from Luminar`.

Screenshot artifact in the host worktree:

```text
/Users/ace/personal/godmode/.worktrees/test-betterfeedback/.tmp-betterfeedback-http-submitted.png
```

## Architecture Issues Found And Addressed

- The route logic was framework-neutral but lived in `@betterfeedback/next`.
- Luminar should not need to import a Next package to mount a standard Fetch `Request -> Response` handler.
- BetterFeedback now has `@betterfeedback/http`, with `@betterfeedback/next` as a compatibility wrapper.
- The generated widget did not accept a custom `endpoint`, even though real apps commonly mount APIs under host-specific paths. The generator now preserves an `endpoint?: string` prop.

## Remaining Trial Shortcuts

- The Luminar trial uses an in-memory BetterFeedback repository so the board can open without applying DB migrations.
- BetterFeedback package consumption used local symlinks in this worktree. Future unpublished trials
  should use `bun run pack:local` so the host app consumes package tarballs instead of symlinked source.
- Luminar's backend requires local product env (`DATABASE_URL`, `OPENROUTER_API_KEY`) even for a feedback-only route, because all backend services boot together.
- Doctor still warns about root-level Next/Prisma/shadcn assumptions in monorepos where Prisma and `components.json` live under packages.

## Product Takeaway

The board can run inside a real Luminar website, but the test proved BetterFeedback needs package-aware
doctor checks and first-class non-Next setup guidance. `@betterfeedback/http` is the first step: it
separates the durable HTTP contract from the first generated Next.js path.
