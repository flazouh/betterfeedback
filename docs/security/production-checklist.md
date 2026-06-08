# Production Checklist

Run this before exposing BetterFeedback write surfaces to real users.
For release or early-tester handoff, also run the evidence map in
[docs/release-checklist.md](../release-checklist.md).

## Required

- `betterfeedback doctor` has no failed checks.
- `betterfeedback/current-user.ts` uses the host app's real session/auth lookup.
- `betterfeedback/permissions.ts` denies by default and explicitly handles every current action: `board.view`, `feedback.create`, `feedback.view`, `feedback.vote`, `feedback.comment`, `feedback.moderate`, `feedback.merge`, `feedback.delete`, `comment.moderate`, `attachment.upload`, `attachment.read`, `attachment.delete`, `notification.manage`, `export.run`, `import.run`, and `settings.manage`.
- Scoped installs have a real `betterfeedback/scope.ts` resolver and scoped repository queries.
- `betterfeedback/repository.ts` uses the host app's Prisma client through `createPrismaBetterFeedbackRepository`.
- Prisma schema and migration artifacts have been reviewed before applying.
- Route handlers run on the Node.js runtime for database-backed installs.
- Public/authenticated write surfaces have host rate limits or abuse controls.
- Attachment uploads are either disabled or have host-owned storage, explicit validation config, and permission-gated or expiring access URLs. Scoped installs and private report boards must not use permanent public attachment URLs.
- BetterFeedback writes go through one app-owned service path: route handlers or server actions call the BetterFeedback core service, which calls the host-owned repository. Client components, background jobs, and agents do not write BetterFeedback tables directly.
- Background jobs or agents that act on feedback use the same current-user, permission, scope, rate-limit, repository, and activity/audit boundaries as request-time code.
- Enabled email notifications have `notificationPreferences` wired in `betterFeedbackConfig`.
- Enabled email notification preferences have a host-owned unsubscribe/manage route that verifies signed recipient-bound tokens, applies host rate limits, and changes only the intended item or board preference.

## Strongly Recommended

- Add request-level tests for signed-in create/list/comment/vote flows.
- Add denied-permission tests for representative user, moderator, attachment, notification preference, export, and import actions.
- Add a rate-limited test for feedback creation, voting, commenting, or attachment upload when the write surface is public or broadly authenticated.
- Add a notification-provider-failure test when email notifications are enabled.
- Add a cross-scope isolation test for scoped installs.
- Keep generated prompts and app-owned glue in version control.
- Review `betterfeedback upgrade` output before running `betterfeedback upgrade --apply`.
- Run `betterfeedback doctor` after every BetterFeedback upgrade.
- Treat `betterfeedback uninstall` as an inventory for a reviewed removal diff, not as permission to drop feedback data.

## Ownership Boundaries

BetterFeedback installs code and schema into the host app, but the host app remains the production
owner of the security boundary:

- Auth: the host app resolves the current user and decides whether anonymous access is allowed.
- Permissions: the host app grants capabilities for each action and resource; missing or malformed
  decisions deny.
- Scope: the host app resolves organization, workspace, project, or single-scope context before
  reads and writes.
- Storage: the host app owns file bytes, object keys, signed URLs, CDN policy, and deletion.
- Rate limits: the host app owns limiter storage, keys, quotas, and fail-open/fail-closed policy.
- Database: BetterFeedback tables are app-owned application tables. Treat BetterFeedback core plus
  the repository adapter as the single writer, and treat generated SQL as reviewed forward migration
  artifacts rather than package-owned migrations.

If GitHub issue linking, status sync, or background agents are added later, they should create work
through this same boundary instead of bypassing permissions, scope, activity, or notification
preferences.

## Not Yet Automated By Doctor

- Request-level behavior coverage for host unsubscribe/manage-link routes.
- UI fit against the host design system.
- GitHub issue linking or background agent permissions.

Those should become doctor checks as the corresponding features graduate from adapter boundary to runtime feature.
