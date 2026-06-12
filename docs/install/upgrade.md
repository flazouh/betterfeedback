# Upgrade Guide

BetterFeedback upgrades are additive and review-first. Once files are generated into the host app,
they are app-owned and must not be silently overwritten.

## Commands

```bash
bunx betterfeedback@latest upgrade
bunx betterfeedback@latest upgrade --apply
bunx betterfeedback@latest doctor
```

`upgrade` is a dry run. It reports:

- missing additive files
- edited generated files
- manifest tracking changes
- UI profile state, native import selections, stale profile warnings, and fallback intent
- migration safety guidance and structured `schemaPreflight`
- data integrity checks for doctor, export backup, import dry-run validation, and host smoke tests
- failure recovery steps for interrupted upgrades, diff review, restore dry-runs, and post-recovery doctor checks

`upgrade --apply` creates only missing files and updates the manifest when required file tracking
changes. It preserves existing app-owned files, including prompts, adapters, route glue, Prisma
schema artifacts, migration artifacts, and UI components.

Native UI adoption is also additive. Existing edited components are preserved; the CLI records the
current UI profile, reports stale profile metadata, creates only missing UI surfaces such as the
kanban board, and leaves local component merges to a reviewed app-owned diff.

If the install manifest was written by a newer BetterFeedback version, older CLIs fail closed with
an unsupported manifest version error instead of rewriting files they may not understand.

## Recommended Production Flow

```bash
bunx betterfeedback@latest upgrade
bunx betterfeedback@latest export --data ./betterfeedback-data.json --out ./betterfeedback-backup.json
bunx betterfeedback@latest upgrade --apply
bunx betterfeedback@latest doctor
```

Then review the git diff and apply database migrations only through the host app's normal migration
process. BetterFeedback does not apply database migrations for you.

Before exposing upgraded production write surfaces, run the integrity checks from the upgrade
output: doctor, export backup, import dry-run validation when restoring or moving data, and the host
app's repository or route smoke tests.

If an upgrade is interrupted, rerun `betterfeedback upgrade`, review `git diff`, and keep
`betterfeedback doctor` failures blocking before applying migrations or exposing write surfaces.

## Agent Handoff

Use this prompt when asking an agent to help with an upgrade:

```text
Review the BetterFeedback upgrade output and git diff.
Create only missing additive files or wire newly generated files into the host app.
Do not overwrite app-owned edits.
Preserve current auth, permissions, scope, route, repository, storage, notification, and UI decisions.
Use the manifest UI profile and .betterfeedback/prompts/ui-component.md before changing UI imports.
When new permission actions appear, add explicit branches to the app-owned permission adapter.
For this version, make `import.run` distinct from `export.run` if import dry-runs or restore flows are enabled.
Run betterfeedback doctor and report any failed checks.
```

For the detailed policy, see `docs/upgrades.md`.
