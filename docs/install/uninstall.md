# Uninstall Guide

BetterFeedback uninstall is a dry-run inventory, not a destructive cleanup command.

The installed feedback surface is app-owned code, schema, data, route glue, prompts, and UI. Removing
it should happen through a reviewed application diff and a separate database/data decision.

## Commands

```bash
bunx betterfeedback@latest uninstall
bunx betterfeedback@latest uninstall --json
```

The command reports:

- tracked files that are present
- tracked files that are already missing
- prompt files
- manual cleanup steps for imports, routes, dependencies, database tables, and data

It does not delete files, drop tables, remove packages, edit routes, or delete feedback data.

## Recommended Removal Flow

```bash
bunx betterfeedback@latest uninstall --json
```

Give the JSON output to a coding agent and ask for a reviewed removal diff:

```text
Use the BetterFeedback uninstall JSON inventory.
Prepare a reviewed removal diff for app-owned BetterFeedback code, route mounting, imports, and UI placement.
Do not delete database tables or feedback data.
Leave database/data cleanup as a separate explicit migration or maintenance step.
```

For the detailed policy, see `docs/uninstall.md`.
