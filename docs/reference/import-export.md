# Import And Export

BetterFeedback uses a generic JSON export shape for v0.1:

```ts
type BetterFeedbackExportPayload = {
  format: "betterfeedback.export";
  version: 1;
  generatedAt: string;
  data: BetterFeedbackData;
  redaction: {
    snapshotFields: readonly UserSnapshotField[];
    attachmentUrlsIncluded: boolean;
  };
};
```

Exports cover boards, statuses, feedback, votes, comments, attachment metadata, and activity.
Notification preferences should be added to this shape when the runtime preference store lands.

## Defaults

`exportBetterFeedbackData(data)` redacts user snapshots down to `id` and removes attachment
`uploadUrl` and `accessUrl` fields. This is intentionally stricter than runtime snapshot storage.

Callers may opt into additional snapshot fields or attachment URLs only when the host app has
already checked an explicit export permission:

```ts
exportBetterFeedbackData(data, {
  snapshotFields: ["id", "displayName"],
  includeAttachmentUrls: true
});
```

## Scope Filtering

Pass `scope` to export only one tenant/workspace/project scope. The export includes matching
boards, statuses for those boards, feedback in that scope, related votes/comments/attachments, and
matching activity.

## Dry Run

`dryRunImportBetterFeedbackData(payload, existingData)` validates without mutating data. It reports:

- counts for boards, statuses, feedback, comments, votes, attachments, and activity
- scoped versus unscoped payload shape
- redaction behavior from the payload
- duplicate or conflicting board slugs
- invalid status keys
- missing board, status, or feedback relationships
- attachment URL data that should only be imported intentionally

## CLI

The CLI can work with JSON files produced by app-owned repository code:

```bash
betterfeedback export --data ./betterfeedback-data.json --out ./betterfeedback-export.json
betterfeedback import --file ./betterfeedback-export.json
betterfeedback import --csv ./feedback.csv --existing ./betterfeedback-data.json
```

`betterfeedback export` redacts snapshots and attachment URLs by default. Use
`--snapshot-fields id,displayName` or `--include-attachment-urls` only after the host app has
checked the caller's export permission.

`betterfeedback import` is dry-run only in v0.1. It validates the payload and reports what would be
imported, but applying data remains app-owned repository code.

## CSV

Basic CSV import is supported for feedback rows only. Use JSON for full-fidelity moves that include
votes, comments, attachment metadata, moderation state, activity, or notification preferences.

CSV headers:

- `boardSlug`
- `title`
- `description`
- `statusKey`
- `authorId`
- `authorDisplayName`
- `authorEmail`
- `scopeType`
- `scopeId`

`boardSlug` and `title` are required. `statusKey` must match a semantic BetterFeedback status on
the target board when provided. Scoped imports must provide both `scopeType` and `scopeId`.

Persistence-specific apply flows are separate adapter/CLI layers on top of this core contract.
