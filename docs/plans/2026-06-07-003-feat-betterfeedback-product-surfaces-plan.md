---
title: "feat: BetterFeedback product surfaces"
type: feat
status: active
date: 2026-06-07
origin: docs/brainstorms/2026-06-07-betterfeedback-requirements.md
parent: docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md
---

# feat: BetterFeedback product surfaces

## Summary

This subplan covers the user-facing and admin-facing product surfaces: Next.js adapter, typed API, headless React, generated shadcn UI, boards, submissions, votes/downvotes, comments, moderation, and admin workflows.

---

## Requirements

- R1. Generate the first Next.js App Router route-handler path against core services.
- R2. Expose typed state envelopes for generated UI and headless React APIs.
- R3. Implement board visibility and submission-mode behavior.
- R4. Implement voting/downvotes, comments, moderation, duplicates, and explicit merge flows.
- R5. Generate shadcn-style UI that respects host app component configuration and covers required states.

---

## Implementation Units

### U1. Next.js Adapter And Typed Client

**Goal:** Connect host apps to core services through the first generated framework adapter.

**Requirements:** Master U4, origin R45-R58.

**Dependencies:** Foundation U1-U3.

**Files:**
- Create: `packages/next/src/route-handlers/*`
- Create: `packages/next/src/runtime/*`
- Create: `packages/core/src/http/*`
- Test: `packages/next/src/**/*.test.ts`
- Test: `packages/core/src/http/**/*.test.ts`

**Approach:**
- Use App Router route handlers as the first generated server boundary.
- Assume/declare Node runtime for database-backed flows.
- Normalize API responses into typed states consumed by React/headless clients.

**Test scenarios:**
- Signed-in scoped user can submit feedback.
- Missing auth returns auth-required state.
- Permission denial returns permission-denied state.
- Scoped mode without scope fails closed.
- Status change emits activity and notification events.

**Verification:**
- Next adapter does not leak into core package dependencies.

---

### U2. Headless React Client

**Goal:** Provide the stateful React API underneath generated UI.

**Requirements:** Master U5, origin R51-R54.

**Dependencies:** U1.

**Files:**
- Create: `packages/react/src/client/*`
- Create: `packages/react/src/hooks/*`
- Test: `packages/react/src/**/*.test.tsx`

**Approach:**
- Hooks expose board list/detail, create feedback, vote, comment, attach, notification preference, and admin moderation operations.
- State envelopes include permission, visibility, loading, error, rate-limit, pending, locked, disabled, and validation states.

**Test scenarios:**
- Headless client receives pending-moderation state after moderated submission.
- Private report hides same-scope non-author content.
- Locked feedback disables comments and votes.
- Attachment failure propagates validation state.

**Verification:**
- Generated UI can be implemented entirely on top of headless APIs.

---

### U3. Generated shadcn UI

**Goal:** Generate editable UI for the first proof path.

**Requirements:** Master U5, origin R51-R59.

**Dependencies:** U2.

**Files:**
- Create: `packages/react/src/components/*`
- Create: `packages/cli/src/generators/react-shadcn/*`
- Test: `packages/react/src/**/*.test.tsx`
- Test: `packages/cli/src/generators/react-shadcn/**/*.test.ts`

**Approach:**
- Detect or ask for shadcn `components.json`, aliases, theme tokens, CSS variables, dark mode, primitives, and route conventions.
- Generate board, detail, submission, roadmap/status, admin triage, board settings, and notification preference components.
- Treat generated UI as user-owned after generation.

**Test scenarios:**
- Generated UI renders empty, loading, failure, auth-required, permission-denied, pending, locked, disabled, and upload-failure states.
- Generated components use configured aliases and do not hardcode component paths.
- Upgrade dry-run does not overwrite edited generated UI.

**Verification:**
- First example app compiles generated UI without manual alias fixes.

---

### U4. Moderation And Admin Workflows

**Goal:** Implement admin surfaces and behavior for keeping boards safe and useful.

**Requirements:** Master U5, origin R25-R37.

**Dependencies:** U1, U2.

**Files:**
- Create: `packages/react/src/components/admin/*`
- Create: `packages/core/src/moderation/*`
- Test: `packages/core/src/moderation/**/*.test.ts`
- Test: `packages/react/src/components/admin/**/*.test.tsx`

**Approach:**
- Admin views include moderation queue/list, feedback detail, filters by board/status/hidden/locked/duplicate state, voter/customer context, confirmation flows, and merge choices.
- Merge requires explicit source-item and data-movement decisions.

**Test scenarios:**
- Moderator can hide, lock, soft-delete, mark duplicate, and explicitly merge.
- Merge cannot silently move votes/comments/attachments.
- Non-moderator direct mutation is denied.
- Admin view shows permitted voter/customer metadata only.

**Verification:**
- Admin workflow is usable for public_post, private_report, and moderated_post boards.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| Visibility/submission combinations diverge across UI and API | Headless state envelopes are the single source for generated UI |
| Downvotes feel hostile publicly | Board-configurable vote presentation controls public display |
| Admin merge loses trust | Require explicit choices and activity events for every merge |

---

## Sources & References

- **Parent plan:** [docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md](2026-06-07-001-feat-betterfeedback-mvp-master-plan.md)
- **Origin document:** [docs/brainstorms/2026-06-07-betterfeedback-requirements.md](../brainstorms/2026-06-07-betterfeedback-requirements.md)
