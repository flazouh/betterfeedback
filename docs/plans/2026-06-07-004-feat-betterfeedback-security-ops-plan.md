---
title: "feat: BetterFeedback security and operations"
type: feat
status: active
date: 2026-06-07
origin: docs/brainstorms/2026-06-07-betterfeedback-requirements.md
parent: docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md
---

# feat: BetterFeedback security and operations

## Summary

This subplan covers the operational trust surfaces: storage adapters, attachment authorization, notifications, unsubscribe tokens, abuse hooks, privacy/redaction, examples, validation harnesses, documentation, and release readiness.

---

## Requirements

- R1. Attachments are metadata-owned by BetterFeedback and storage-owned by the host app.
- R2. Private/internal attachment access must be permission-gated or signed/expiring.
- R3. Notifications are event-based, optional, non-blocking, and preference-aware.
- R4. Public/authenticated write surfaces require configured abuse controls or doctor warnings.
- R5. Privacy lifecycle covers snapshots, metadata, exports, audit logs, notification preferences, and attachment metadata.
- R6. Examples and docs prove the MVP against origin success criteria.
- R7. Future background-agent and GitHub automation must inherit host-owned permissions, scope checks, privacy rules, and auditability.

---

## Implementation Units

### U1. Storage And Attachment Access

**Goal:** Implement attachment metadata, validation, host-owned storage contracts, and safe access behavior.

**Requirements:** Master U6, origin R38-R42.

**Dependencies:** Foundation U1-U2, Product U1.

**Files:**
- Create: `packages/core/src/storage/*`
- Test: `packages/core/src/storage/**/*.test.ts`

**Approach:**
- Storage adapter receives user, resource, permission, and scope context for read/download/upload/delete operations.
- Private/internal boards require permission-gated or expiring signed URL behavior.
- Doctor flags unsafe public URL setup when scoped/private modes are enabled.

**Test scenarios:**
- Permitted user can access private report attachment.
- Same-scope non-author cannot access another user's private report attachment by default.
- Unsafe public URL storage setup fails production doctor check.
- File type/size/count validation blocks metadata creation.

**Verification:**
- Attachment access cannot bypass feedback item visibility and permission checks.

---

### U2. Notifications And Unsubscribe

**Goal:** Implement event-based notifications, Resend adapter, preferences, and safe unsubscribe/manage links.

**Requirements:** Master U6, origin R45-R50.

**Dependencies:** Foundation U1-U2, Product U1.

**Files:**
- Create: `packages/core/src/notifications/*`
- Create: `packages/resend/src/index.ts`
- Test: `packages/core/src/notifications/**/*.test.ts`
- Test: `packages/resend/src/**/*.test.ts`

**Approach:**
- Notification participants include authors, commenters, voters, and configured moderator/admin recipients, filtered by permission, visibility, preferences, and host eligibility.
- Resend adapter is optional; missing provider disables email without blocking core writes.
- Unsubscribe/manage links use signed recipient-bound tokens and avoid exposing private item details before authorization.

**Test scenarios:**
- Status change notifies author/voters/commenters when configured.
- Missing Resend key does not fail feedback creation.
- Unsubscribe token cannot modify another user's preference.
- Private item unsubscribe link does not reveal item detail before authorization.

**Verification:**
- Notification failures are non-blocking and observable.

---

### U3. Abuse Hooks And Privacy Controls

**Goal:** Implement rate-limit hooks, privacy defaults, redaction/anonymization, export redaction, and metadata visibility rules.

**Requirements:** Master U6, origin R43-R44, R64, R66-R67.

**Dependencies:** U1, U2.

**Files:**
- Create: `packages/core/src/rate-limit/*`
- Create: `packages/core/src/privacy/*`
- Test: `packages/core/src/rate-limit/**/*.test.ts`
- Test: `packages/core/src/privacy/**/*.test.ts`

**Approach:**
- Rate-limit hooks cover feedback creation, comments, votes, notification-triggering actions, and attachment uploads.
- Doctor flags public/authenticated write surfaces without configured controls.
- Snapshot allowlists default conservative; customer metadata is admin-only unless configured otherwise.
- Redaction/anonymization affects UI, exports, notifications, and audit logs according to explicit rules.
- Future automation consumers must receive the same redacted, permission-filtered view as equivalent human/API callers.

**Test scenarios:**
- Public board without create limiter is reported incomplete for production.
- Redacted author snapshot no longer exposes email/name in public UI or export.
- Admin-only customer metadata is hidden from public/headless responses.
- Export redaction changes output based on caller capability.

**Verification:**
- Privacy controls are enforced at API state-envelope boundaries, not only UI rendering.

---

### U4. Examples, Docs, And Release Readiness

**Goal:** Prove the MVP through example apps and release/operations documentation.

**Requirements:** Master U7-U8, origin success criteria.

**Dependencies:** Foundation, Product, and Security U1-U3.

**Files:**
- Create: `examples/next-prisma-betterauth/*`
- Create: `examples/next-drizzle-generic-auth/*`
- Create: `examples/react-headless/*`
- Create: `docs/install/*`
- Create: `docs/adapters/*`
- Create: `docs/security/*`
- Create: `docs/reference/*`
- Test: `examples/**/*.test.ts`
- Test: `packages/cli/src/release-readiness.test.ts`

**Approach:**
- Treat examples as integration tests.
- First example demonstrates the most popular stack and generated path.
- Second example demonstrates adapter boundaries.
- Headless example demonstrates custom UI parity.
- Docs cover install, doctor, permissions/scope, storage, notifications, rate limits, privacy, import/export, upgrade, uninstall, and compatibility.

**Test scenarios:**
- First example reaches visible board through documented quickstart.
- Multi-scope fixture blocks cross-scope access.
- Private report with attachment works through host-owned storage.
- Upgrade dry-run detects edited generated UI and schema preflight risks.
- Compatibility docs match actual package support levels.

**Verification:**
- Early tester checklist can be run without maintainer help.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| Host storage exposes private files | Require permission/scope context and signed/permission-gated URLs |
| Email links leak private item existence | Recipient-bound signed tokens and no detail before authorization |
| Public boards become spam surfaces | Doctor warnings/failures for missing abuse hooks |
| Privacy obligations are hand-waved | Snapshot allowlists, redaction, anonymization, and export controls are core behavior |

---

## Sources & References

- **Parent plan:** [docs/plans/2026-06-07-001-feat-betterfeedback-mvp-master-plan.md](2026-06-07-001-feat-betterfeedback-mvp-master-plan.md)
- **Origin document:** [docs/brainstorms/2026-06-07-betterfeedback-requirements.md](../brainstorms/2026-06-07-betterfeedback-requirements.md)
