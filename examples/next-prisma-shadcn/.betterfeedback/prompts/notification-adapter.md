# BetterFeedback Notification Setup Prompt

Wire BetterFeedback events into this app's notification pipeline.

Agent task:

1. Replace `betterfeedback/notifications.ts` with `createResendNotificationAdapter(...)` from `@betterfeedback/resend` or the host app's notification adapter.
2. Implement `notificationRecipients` so `feedback.created` reaches the app's authorized moderator/admin triage recipients.
3. Keep missing provider credentials non-blocking; feedback writes must still succeed when email is disabled.
4. Verify create/comment/status/merge notifications only go to intended recipients.
5. If email is enabled, add `notificationPreferences: createRepositoryNotificationPreferenceAdapter(repository)` or a host-owned adapter that suppresses unsubscribed recipients before provider delivery.
6. Build host-owned unsubscribe/manage routes with `signNotificationPreferenceToken` and `verifyNotificationPreferenceToken` from `@betterfeedback/core`.
7. Add a small test proving notification provider failures do not block feedback creation or moderation, and that an unsubscribed recipient does not receive email.
8. Rerun `betterfeedback doctor`.

Constraints:

- Do not expose private feedback details in email before the host app has authorized recipients.
- Keep unsubscribe/manage-link routing host-owned and recipient-bound.
- Keep secrets in the app's existing environment/config system.
