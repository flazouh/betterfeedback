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

Exports cover boards, statuses, feedback, votes, comments, attachment metadata, notification
preferences, and activity.

Board and status display metadata, including icon, color, board metadata, status visibility, and
status behavior flags, is preserved because those fields are app-owned customization state rather
than derived UI.

## Defaults

`runBetterFeedbackExport(config, { data }, ctx)` is the production boundary for app routes and
agents. It resolves scope, checks `export.run`, emits `export.created` activity, then returns the
same JSON payload shape as the lower-level helper.

`exportBetterFeedbackData(data)` redacts user snapshots down to `id` and removes attachment
`uploadUrl` and `accessUrl` fields. This is intentionally stricter than runtime snapshot storage.

Callers may opt into additional snapshot fields or attachment URLs only when the host app has
already checked an explicit export permission:

```ts
await runBetterFeedbackExport(config, {
  data,
  snapshotFields: ["id", "displayName"],
  includeAttachmentUrls: true
}, ctx);
```

## Scope Filtering

Pass `scope` to export only one tenant/workspace/project scope. The export includes matching
boards, statuses for those boards, feedback in that scope, related votes/comments/attachments,
matching notification preferences, and matching activity.

## Dry Run

`runBetterFeedbackImportDryRun(config, { payload, existing }, ctx)` is the production boundary for
import validation. It resolves scope, checks `import.run` for the import dry-run operation, records
`import.dry_run` activity, then validates without mutating data.

`dryRunImportBetterFeedbackData(payload, existingData)` is the lower-level pure helper. It reports:

- counts for boards, statuses, feedback, comments, votes, attachments, notification preferences, and activity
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
imported, but applying data remains app-owned repository code. Route or agent flows should call the
service wrapper so import permission and audit behavior are not skipped.

For app-owned apply flows, use `planBetterFeedbackImport(payload, existingData)` after a successful
dry run. It returns a non-mutating append-only plan with:

- merged `data`
- per-table `created` counts
- per-table `skipped` counts for existing ids
- the dry-run `report`

Existing records are preserved. Attachment `uploadUrl` and `accessUrl` values are stripped from the
planned data unless the caller passes `{ includeAttachmentUrls: true }` after an explicit storage and
privacy review.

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
