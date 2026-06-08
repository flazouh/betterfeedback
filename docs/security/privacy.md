# Privacy Defaults

BetterFeedback stores host user ids and snapshots instead of foreign keys to the app's user table.
That keeps feedback portable across app-owned schemas while avoiding a hard dependency on auth
internals.

## User Snapshots

By default, snapshots include:

- `id`
- `displayName`
- `email`
- `imageUrl`

Customer metadata is not stored by default. Apps that need customer metadata for admin triage must
opt in through `privacy.snapshotFields`:

```ts
export const betterFeedbackConfig = {
  // ...
  privacy: {
    snapshotFields: ["id", "displayName", "email", "customer"]
  }
};
```

The `id` field is always retained for ownership, audit, voting, and permission checks, even if it
is omitted from the configured list.

Runtime API responses use a separate public allowlist. By default, normal user-facing responses keep
`id`, `displayName`, and `imageUrl`, while `email` and `customer` stay out of public/headless UI
payloads. Notification recipient lists may include delivery email/display fields, but notification
hook payload snapshots use the same public snapshot allowlist before recipient selection,
preference filtering, or provider delivery. Moderator responses, audit records, and exports still
follow their own permission and redaction boundaries.

Generated moderation UI may render voter email and compact customer metadata when those fields are
present in moderator-only snapshots. Normal user-facing UI continues to use the public snapshot
allowlist.

```ts
export const betterFeedbackConfig = {
  // ...
  privacy: {
    snapshotFields: ["id", "displayName", "email", "customer"],
    publicSnapshotFields: ["id", "displayName"]
  }
};
```

## Redaction

Use `redactUserSnapshot(snapshot, fields)` when rendering, exporting, or responding to privacy
requests. It applies the same allowlist rules as snapshot creation and preserves the user id.

For deleted-user anonymization or privacy requests, use `anonymizeBetterFeedbackUser(data, userId)`
inside an app-owned migration or maintenance job. It rewrites stored snapshot copies across feedback,
votes, comments, attachments, audit actors, and nested audit `before`/`after` payloads while keeping
ownership ids such as `voterId` and notification preference `userId` intact for permissions,
deduplication, and audit continuity.

```ts
import { anonymizeBetterFeedbackUser } from "@betterfeedback/core";

const nextData = anonymizeBetterFeedbackUser(currentData, deletedUserId, {
  replacement: {
    displayName: "Deleted user"
  }
});
```

Persist `nextData` through the host app's repository, migration, or admin job. BetterFeedback keeps
this as a pure helper so the app still owns the database, retention policy, backups, and legal
approval flow.
