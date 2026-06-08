# Early Tester Evidence Template

Use one copy of this template per real host app install before claiming external BetterFeedback
success criteria. Keep app names anonymized when needed, but keep enough detail for a maintainer to
verify the result.

## Install Summary

- Evidence date:
- Tester:
- App identifier:
- App stack:
- BetterFeedback commit or package version:
- Scope mode: `single-scope` or `scoped`
- Schema prefix:
- Start timestamp:
- Visible-board timestamp:
- Init-to-visible-board duration:
- Founder assistance required: `yes` or `no`
- Unresolved doctor warnings:
- Unresolved doctor failures:

## Required Artifacts

- Install commit or PR:
- `betterfeedback init` command:
- Final `betterfeedback doctor --json` output path or paste:
- Route or page where the user widget is mounted:
- Route or page where the moderator panel is mounted:
- Generated prompt files used:
- Host current-user adapter file:
- Host permission adapter file:
- Host repository adapter file:
- Host rate-limit adapter file:

## Scoped Install Evidence

Fill this section when `scope mode` is `scoped`.

- Scope resolver file:
- Scope model, for example organization/workspace/project/team:
- Cross-scope denial test command:
- Cross-scope denial result:
- Reviewer sign-off:

## Private Reports And Attachments Evidence

Fill this section when the app enables private reports or attachments.

- Private report board slug:
- Host storage adapter file:
- Attachment validation config:
- Attachment access policy: signed URL, permission-gated route, or other:
- Private report browser or route proof command:
- Proof that another normal user cannot see the report:
- Proof that permanent public attachment URLs are not used:

## Upgrade Evidence

Fill this section when the app upgrades an existing BetterFeedback install.

- Before manifest path or paste:
- `betterfeedback upgrade --json` output path or paste:
- Backup/export command:
- Backup/export output path:
- `betterfeedback upgrade --apply` output path or paste:
- Post-upgrade `betterfeedback doctor --json` output path or paste:
- Data-loss check performed:
- Edited app-owned files preserved:

## Outcome

- Counts toward median init-to-visible-board time: `yes` or `no`
- Counts as installed without founder assistance: `yes` or `no`
- Counts as scoped install evidence: `yes` or `no`
- Counts as private reports with attachments evidence: `yes` or `no`
- Counts as upgrade without data loss or silent overwrite evidence: `yes` or `no`
- Notes:
