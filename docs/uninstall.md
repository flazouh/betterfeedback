# Uninstall

BetterFeedback uninstall is intentionally a dry run.

The installed feedback surface is app-owned code, schema, data, route glue, prompts, and UI. Removing it should happen through a reviewed app diff, not a package command that silently deletes product code or database tables.

## Command

```bash
betterfeedback uninstall
betterfeedback uninstall --json
```

`uninstall` reads `.betterfeedback/manifest.json` and reports:

- tracked files that are present
- tracked files that are already missing
- generated setup prompts
- `safety` fields proving no files, tables, packages, routes, or data were removed
- `dataRetention` fields for schema prefix, data surfaces, backup command, and import dry-run command
- manual cleanup steps for imports, routes, dependencies, database tables, and data

## What It Does Not Do

- It does not delete files.
- It does not drop database tables.
- It does not remove package dependencies.
- It does not edit routes, layouts, or rendered widgets.
- It does not delete feedback data.

## Recommended Flow

```bash
betterfeedback uninstall --json
```

Give the JSON output to a coding agent and ask it to prepare a reviewed removal diff. Database cleanup should require a separate export, backup, and approval step.

The JSON output includes:

- `safety.requiresReviewedDiff: true`
- `safety.requiresExportOrBackupBeforeDataDeletion: true`
- `dataRetention.exportCommand`
- `dataRetention.importDryRunCommand`
- `dataRetention.trackedDataSurfaces`
