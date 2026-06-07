# Notification Adapter

Notifications are optional and host-owned.

BetterFeedback emits typed notification requests for important feedback events, but writes must not depend on email or provider availability. If the adapter throws, core feedback operations continue.

Current notification events:

- `feedback.created`
- `comment.created`
- `feedback.status_changed`

The first provider adapter is `@betterfeedback/resend`:

```ts
import { createResendNotificationAdapter } from "@betterfeedback/resend";

export const notifications = createResendNotificationAdapter({
  apiKey: process.env.RESEND_API_KEY,
  from: "feedback@example.com",
  subjectPrefix: "[Feedback]"
});
```

If `apiKey` is missing, the Resend adapter returns `{ skipped: true, reason: "missing-api-key" }`.

Production rules:

- Keep provider credentials in the host app's config system.
- Keep unsubscribe and manage-preference routes host-owned.
- Do not expose private feedback details unless the recipient is authorized.
- Treat provider errors as non-blocking and observable.
