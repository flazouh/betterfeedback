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

Native UI profile changes follow the same rule. The CLI can backfill `uiProfile` metadata, report
selected native imports, warn when profile fingerprints are stale, and add missing surfaces such as
`betterfeedback/components/kanban-board.tsx`; it does not overwrite edited app-owned components to
force a new design-system choice.

Future features should be planned as internal additive feature units before they become installable.
Each unit declares its schema artifacts, generated files, prompts, doctor checks, docs, tests, and
upgrade recovery policy. See [docs/architecture/feature-units.md](architecture/feature-units.md).

Every upgrade output includes a migration-safety reminder: BetterFeedback does not apply database
migrations, generated SQL is an app-owned forward migration artifact, and production teams should
export or back up BetterFeedback data before applying database changes. Use `--json` when an agent or
CI job needs the same result as structured data, including `schemaPreflight` with the schema path,
migration path, schema prefix, forward-only label, backup/review guidance, and concrete
`dataIntegrityChecks` and `failureRecovery` steps.

`uninstall` is a dry-run inventory command for removing BetterFeedback from an app through a reviewed diff. It does not delete files, dependencies, routes, database tables, or data.

## What Upgrade Does Today

- Reads `.betterfeedback/manifest.json`.
- Fails if the manifest is missing or invalid.
- Fails closed if the manifest version is newer or unsupported by the current CLI.
- Computes the current required prompt files, app glue files, Prisma schema artifact, and migration artifact.
- Reports files that would be created.
- Reports app-owned generated files that differ from their manifest hash.
- Reports native UI profile state, selected imports, stale fingerprints, and native-fit checks.
- Reports a structured `schemaPreflight` for the generated Prisma schema and SQL migration artifacts.
- With `--apply`, creates only those missing files.
- Preserves all existing app-owned files.
- Updates the manifest when required file tracking changes.
- Emits structured safety guidance covering manifest validation, schema migration preflight,
  forward-only labels, backup/export guidance, failure recovery, and data-integrity checks.

## Data Integrity Checks

Every upgrade report includes a concrete checklist for the human or agent running the upgrade:

- Run `betterfeedback doctor` after applying additive files.
- Run `betterfeedback export --data ./betterfeedback-data.json` before host-owned database migrations.
- Run `betterfeedback import --file ./betterfeedback-backup.json` as a dry-run before restoring or moving data.
- Run the host app's repository or route smoke tests for create, list, vote, comment, attachment, moderation, notification preference, and export/import paths.

## Failure Recovery

Every upgrade report includes structured `failureRecovery` steps for humans, agents, and CI:

- If `upgrade --apply` is interrupted, rerun `betterfeedback upgrade` before rerunning `betterfeedback upgrade --apply`.
- Review `git diff` before applying database migrations or wiring newly created files.
- Restore from `./betterfeedback-backup.json` only after `betterfeedback import --file ./betterfeedback-backup.json` reports a valid dry-run.
- Run `betterfeedback doctor` after recovery and keep any failed checks blocking.

## Permission Adapter Additions

When a release adds a permission action, existing installs should update their app-owned
`betterfeedback/permissions.ts` adapter explicitly. BetterFeedback will not overwrite that file.

- Add `import.run` separately from `export.run` when enabling import dry-runs, restores, or
  app-owned apply flows.
- Keep unknown actions denied by default until the host app intentionally maps them.
- Rerun `betterfeedback doctor` and the host permission contract tests after updating the adapter.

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
betterfeedback export --data ./betterfeedback-data.json --out ./betterfeedback-backup.json
betterfeedback upgrade --apply
betterfeedback doctor
```

Then review the diff in the host app. New generated files should be inspected before exposing production write surfaces. Apply Prisma/database migrations only through the host app's normal reviewed migration process.

If an upgrade is interrupted, rerun `betterfeedback upgrade`, review the git diff, and rerun
`betterfeedback doctor`. Because `upgrade --apply` only creates missing files and preserves existing
app-owned files, reruns should converge without silently replacing local edits.

## Why This Matters

BetterFeedback's moat is not just speed. It is that the app owns the code, schema, components, route glue, adapters, configuration, data, and upgrade path.

Forward compatibility should be additive wherever possible:

- New feature glue appears through internal feature units as new app-owned files or explicit manifest entries.
- Existing files are never overwritten without an explicit future diff/regeneration flow.
- Edited generated files are surfaced during upgrade so agents and humans can preserve local intent.
- UI profile adoption is reviewable: native imports, fallback intent, and stale metadata are visible before any app-owned UI merge.
- Unsupported future manifest versions are refused until the CLI is upgraded.
- Schema changes are generated as reviewable artifacts before they touch the database.
- Doctor explains incomplete setup instead of hiding risk.
