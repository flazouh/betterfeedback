# Notification Adapter

Notifications are optional and host-owned.

BetterFeedback emits typed notification requests for important feedback events, but writes must not depend on email or provider availability. If the adapter throws, core feedback operations continue.

Current notification events:

- `feedback.created`
- `comment.created`
- `feedback.status_changed`
- `feedback.merged`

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

When email is intentionally off, make that explicit so doctor can distinguish a deliberate disabled
state from unfinished setup:

```ts
import type { NotificationAdapter } from "@betterfeedback/core";

export const notificationsDisabled = true;

export const notifications: NotificationAdapter = {
  async send() {
    return { skipped: true, reason: "notifications-disabled" };
  }
};
```

## Recipient Routing

Provider delivery and recipient selection are separate. Add `notificationRecipients` when the host
app wants configured moderator/admin recipients to receive triage events:

```ts
import type { NotificationRecipientAdapter } from "@betterfeedback/core";

export const notificationRecipients: NotificationRecipientAdapter = async (input) => {
  if (input.event !== "feedback.created") {
    return [];
  }

  const moderators = await db.user.findMany({
    where: {
      role: "moderator",
      organizations: {
        some: {
          id: input.ctx.organizationId
        }
      }
    }
  });

  return moderators.map((user) => ({
    id: user.id,
    email: user.email,
    displayName: user.name
  }));
};
```

Core also adds feedback participants for comment, status-change, and merge events. Configured
recipients are deduped with participants, the actor is excluded by id, and preference filtering runs
before provider delivery.

Production rules:

- Keep provider credentials in the host app's config system.
- Keep unsubscribe and manage-preference routes host-owned.
- Return only recipients the host app has authorized to see the event.
- Do not expose private feedback details unless the recipient is authorized.
- Treat provider errors as non-blocking and observable.

## Preferences And Unsubscribe Links

Add `notificationPreferences` to the BetterFeedback config when the app stores per-recipient
preferences. The adapter runs before provider delivery and can suppress a recipient without blocking
the feedback write:

```ts
import { createRepositoryNotificationPreferenceAdapter } from "@betterfeedback/core";

export const notificationPreferences = createRepositoryNotificationPreferenceAdapter(repository);
```

If the host app already owns preference storage, implement the same adapter directly:

```ts
import type { NotificationPreferenceAdapter } from "@betterfeedback/core";

export const notificationPreferences: NotificationPreferenceAdapter = async (input) =>
  (await canEmailRecipient(input)) ? { allow: true } : { allow: false, reason: "unsubscribed" };
```

Use `signNotificationPreferenceToken`, `verifyNotificationPreferenceToken`, and
`createNotificationPreferenceInputFromToken` for host-owned unsubscribe/manage routes:

```ts
const token = await signNotificationPreferenceToken(
  {
    action: "unsubscribe",
    recipientId: user.id,
    channel: "email",
    boardId: board.id,
    feedbackId: feedback.id,
    expiresAt: expiresAt.toISOString()
  },
  env.BETTERFEEDBACK_NOTIFICATION_SECRET
);
```

Tokens are signed, recipient-bound, and scoped to an item or board. Verifying a token must only
change that recipient's matching item or board preference. Do not render private feedback details
from an unsubscribe link until the host app has authorized the viewer.

For a one-click unsubscribe route, verify the token, apply host rate limits, then derive the exact
repository write from the token. The helper refuses recipient or target mismatches:

```ts
import {
  createNotificationPreferenceInputFromToken,
  verifyNotificationPreferenceToken
} from "@betterfeedback/core";

const verified = await verifyNotificationPreferenceToken(token, env.BETTERFEEDBACK_NOTIFICATION_SECRET);

if (!verified.ok) {
  return new Response("Invalid link", { status: 400 });
}

await rateLimit(`betterfeedback:unsubscribe:${verified.payload.recipientId}`);

const preferenceInput = createNotificationPreferenceInputFromToken(verified.payload, {
  recipientId: verified.payload.recipientId,
  boardId: verified.payload.boardId,
  feedbackId: verified.payload.feedbackId
});

if (!preferenceInput.ok) {
  return new Response("Invalid preference target", { status: 400 });
}

await repository.setNotificationPreference(preferenceInput.input);
```

The generated Next route also exposes a signed-in preference update action through the existing
feedback endpoint:

```ts
await client.setNotificationPreference({
  feedbackId: "feedback_123",
  channel: "email",
  enabled: false
});
```

Host-owned unsubscribe routes can verify a token and call the same repository/service path with
`enabled: false` after applying their own rate limit and authorization rules. Manage links that
change a preference back to enabled should pass an explicit `enabled` value to
`createNotificationPreferenceInputFromToken`.

`betterfeedback doctor` warns when enabled notifications have `notificationPreferences` wired but no
source file appears to verify recipient-bound tokens with `verifyNotificationPreferenceToken` and
derive the write with `createNotificationPreferenceInputFromToken`.
