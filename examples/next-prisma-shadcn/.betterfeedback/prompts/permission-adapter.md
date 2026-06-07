# BetterFeedback Setup Prompt

Wire the host app capability-based permission adapter.

Use the host app's existing auth, permissions, scope, storage, and route conventions.

Constraints:

- Keep generated files app-owned after creation.
- Preserve plain async adapter APIs for host glue.
- Fail closed for missing, errored, malformed, or incomplete permission/scope decisions.
- Run `betterfeedback doctor` after making changes.
