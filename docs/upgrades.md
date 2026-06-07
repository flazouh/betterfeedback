# Upgrades

BetterFeedback upgrades are designed around one rule: app-owned files must not be silently overwritten.

The CLI can add missing BetterFeedback artifacts and update the install manifest, but once a file is generated into the host app, the host app owns it.

## Commands

```bash
betterfeedback upgrade
betterfeedback upgrade --apply
betterfeedback upgrade --json
betterfeedback uninstall
```

`upgrade` is a dry run. It reports missing additive files, edited generated files, and whether the manifest already tracks the current required files.

`upgrade --apply` creates only missing files. Existing files are preserved, including edited prompts, route glue, UI wrappers, adapters, Prisma schema artifacts, and migration artifacts.

Use `--json` when an agent or CI job needs the same result as structured data.

`uninstall` is a dry-run inventory command for removing BetterFeedback from an app through a reviewed diff. It does not delete files, dependencies, routes, database tables, or data.

## What Upgrade Does Today

- Reads `.betterfeedback/manifest.json`.
- Fails if the manifest is missing or invalid.
- Computes the current required prompt files, app glue files, Prisma schema artifact, and migration artifact.
- Reports files that would be created.
- Reports app-owned generated files that differ from their manifest hash.
- With `--apply`, creates only those missing files.
- Preserves all existing app-owned files.
- Updates the manifest when required file tracking changes.

## What Upgrade Does Not Do Yet

- It does not modify existing app-owned files.
- It does not apply database migrations.
- It does not merge Prisma schema changes into the host schema.
- It does not generate conflict patches for customized UI.
- It does not perform data migrations.
- `uninstall` does not remove files or data; it only reports tracked cleanup targets.

Those behaviors should remain explicit and reviewable when added.

## Recommended Flow

```bash
betterfeedback upgrade
betterfeedback upgrade --apply
betterfeedback doctor
```

Then review the diff in the host app. New generated files should be inspected before exposing production write surfaces.

## Why This Matters

BetterFeedback's moat is not just speed. It is that the app owns the code, schema, components, route glue, adapters, configuration, data, and upgrade path.

Forward compatibility should be additive wherever possible:

- New feature glue appears as new app-owned files or explicit manifest entries.
- Existing files are never overwritten without an explicit future diff/regeneration flow.
- Edited generated files are surfaced during upgrade so agents and humans can preserve local intent.
- Schema changes are generated as reviewable artifacts before they touch the database.
- Doctor explains incomplete setup instead of hiding risk.
