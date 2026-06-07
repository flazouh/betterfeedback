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

Current runtime actions include:

- `board.view`
- `feedback.create`
- `feedback.view`
- `feedback.vote`
- `feedback.comment`

Future-facing actions already exist in the type contract for moderation, merge/delete, attachments, notification preferences, export, and settings.

Safety behavior:

- Missing permission adapter denies.
- Thrown adapter denies.
- Timeout denies.
- Malformed decision denies.
- Explicit `{ allow: false }` denies.

This is intentional. Production trust beats convenience on permission boundaries.

