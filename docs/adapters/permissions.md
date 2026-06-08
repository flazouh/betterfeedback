# Permission Adapter

BetterFeedback uses capability checks, not hard-coded normal/admin roles.

```ts
import type { PermissionAdapter } from "@betterfeedback/core";

export const can: PermissionAdapter = async (user, action, resource, ctx) => {
  if (!user) {
    return { allow: false, reason: "sign-in-required" };
  }

  if (action === "board.view") {
    return { allow: true };
  }

  if (action === "feedback.create" || action === "feedback.vote" || action === "feedback.comment") {
    return await isWorkspaceMember(user.id, ctx.scope?.id)
      ? { allow: true }
      : { allow: false, reason: "workspace-member-required" };
  }

  return { allow: false, reason: "not-configured" };
};
```

Current runtime actions include board reads, feedback creation/listing/voting/commenting,
moderation, merge/delete, comment moderation, attachments, notification preferences, and data
operations:

- `board.view`
- `feedback.create`
- `feedback.view`
- `feedback.vote`
- `feedback.comment`
- `feedback.moderate`
- `feedback.merge`
- `feedback.delete`
- `comment.moderate`
- `attachment.upload`
- `attachment.read`
- `attachment.delete`
- `notification.manage`
- `export.run`
- `import.run`

Future-facing settings actions already exist in the type contract as `settings.manage`.

Existing installs that previously allowed import dry-runs through `export.run` should add an
explicit `import.run` branch. Keep export and import separate when the app wants backup/export
access to differ from inbound data validation or restore access.

Safety behavior:

- Missing permission adapter denies.
- Thrown adapter denies.
- Timeout denies.
- Malformed decision denies.
- Explicit `{ allow: false }` denies.

This is intentional. Production trust beats convenience on permission boundaries.
