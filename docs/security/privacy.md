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
    snapshotFields: ["id", "displayName", "customer"]
  }
};
```

The `id` field is always retained for ownership, audit, voting, and permission checks, even if it
is omitted from the configured list.

## Redaction

Use `redactUserSnapshot(snapshot, fields)` when rendering, exporting, or responding to privacy
requests. It applies the same allowlist rules as snapshot creation and preserves the user id.

Deleted-user anonymization should be handled as an app-owned migration or maintenance job that
rewrites existing BetterFeedback snapshot columns according to the app's legal policy.
