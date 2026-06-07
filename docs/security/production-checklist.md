# Production Checklist

Run this before exposing BetterFeedback write surfaces to real users.

## Required

- `betterfeedback doctor` has no failed checks.
- `betterfeedback/current-user.ts` uses the host app's real session/auth lookup.
- `betterfeedback/permissions.ts` denies by default and explicitly allows `board.view`, `feedback.create`, `feedback.vote`, and `feedback.comment`.
- Scoped installs have a real `betterfeedback/scope.ts` resolver and scoped repository queries.
- `betterfeedback/repository.ts` uses the host app's Prisma client through `createPrismaBetterFeedbackRepository`.
- Prisma schema and migration artifacts have been reviewed before applying.
- Route handlers run on the Node.js runtime for database-backed installs.
- Public/authenticated write surfaces have host rate limits or abuse controls.
- Attachment uploads are either disabled or have host-owned storage, explicit validation config, and permission-gated or expiring access URLs.

## Strongly Recommended

- Add request-level tests for signed-in create/list/comment/vote flows.
- Add a denied-permission test for feedback creation, voting, and commenting.
- Add a rate-limited test for feedback creation, voting, commenting, or attachment upload when the write surface is public or broadly authenticated.
- Add a notification-provider-failure test when email notifications are enabled.
- Add a cross-scope isolation test for scoped installs.
- Keep generated prompts and app-owned glue in version control.
- Review `betterfeedback upgrade` output before running `betterfeedback upgrade --apply`.
- Run `betterfeedback doctor` after every BetterFeedback upgrade.
- Treat `betterfeedback uninstall` as an inventory for a reviewed removal diff, not as permission to drop feedback data.

## Not Yet Automated By Doctor

- Unsubscribe/manage-link behavior for enabled email notifications.
- UI fit against the host design system.
- GitHub issue linking or background agent permissions.

Those should become doctor checks as the corresponding features graduate from adapter boundary to runtime feature.
