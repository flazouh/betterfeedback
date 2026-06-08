# Permissions And Scope

BetterFeedback does not ship a built-in normal/admin role model. Production authorization belongs to
the host app through two explicit contracts:

- a capability-based `PermissionAdapter`
- an install mode plus optional `ScopeResolver`

This is the core safety rule: BetterFeedback may provide the feedback engine, route handlers, UI, and
schema artifacts, but the host app owns who can see or mutate feedback in a given tenant, workspace,
project, product, or environment.

## Permission Actions

The current core permission action contract is:

| Action | Typical use |
|---|---|
| `board.view` | List or inspect boards. |
| `feedback.create` | Submit feedback, private reports, or moderated posts. |
| `feedback.view` | Read a feedback item or list feedback. |
| `feedback.vote` | Upvote, downvote, or clear a vote. |
| `feedback.comment` | Add or list comments on feedback. |
| `feedback.moderate` | Change status, hide/show, lock/unlock, or otherwise triage feedback. |
| `feedback.merge` | Mark duplicates and merge feedback explicitly. |
| `feedback.delete` | Soft-delete feedback through moderation flows. |
| `comment.moderate` | Hide, show, or soft-delete comments on feedback where allowed. |
| `attachment.upload` | Create attachment metadata and host-owned upload instructions. |
| `attachment.read` | Read attachment metadata or request a download URL. |
| `attachment.delete` | Soft-delete attachment metadata after the host storage adapter deletes the object. |
| `notification.manage` | Change item or board notification preferences. |
| `export.run` | Export app-owned BetterFeedback data. |
| `import.run` | Validate or apply inbound BetterFeedback data through app-owned import flows. |
| `settings.manage` | Future board/settings management surfaces. |

Adapters should deny by default and allow only the actions the host app has intentionally mapped.

## Permission Resources

Permission checks receive a resource descriptor with the fields BetterFeedback knows at that point:

```ts
type PermissionResource = {
  type: "board" | "feedback" | "comment" | "attachment" | "notification" | "export" | "import" | "settings";
  id?: string;
  boardId?: string;
  feedbackId?: string;
  visibility?: "public" | "authenticated" | "private" | "internal";
  submissionMode?: "public_post" | "private_report" | "moderated_post";
  scope?: ScopeRef | null;
  metadata?: Record<string, unknown>;
};
```

Use these fields in the host adapter. For example, private reports should usually allow the author
and authorized reviewers, while moderated public posts may allow the author to see their pending item
and moderators to review hidden items.

## Fail-Closed Behavior

`evaluatePermission` denies protected actions when:

- the permission adapter is missing
- the adapter throws
- the adapter times out
- the adapter returns malformed data
- the adapter explicitly returns `{ allow: false }`

The normalized denial reasons are:

- `permission_adapter_missing`
- `permission_adapter_error`
- `permission_adapter_timeout`
- `permission_decision_malformed`
- `permission_denied`

This behavior is intentional. A broken permission adapter should not accidentally expose private
reports, cross-scope feedback, attachments, export data, or moderator actions.

## Scope Modes

Every install is explicit:

| Mode | Meaning |
|---|---|
| `single-scope` | One global feedback scope for the app. No resolver is required and resolved scope is `null`. |
| `scoped` | Feedback is isolated by a resolved organization, workspace, project, team, product, environment, or custom scope. |

Supported scope types are:

- `organization`
- `workspace`
- `project`
- `team`
- `product`
- `environment`
- `custom`

In `scoped` mode, the resolver is required and must return a valid `{ type, id }` scope for every
protected request.

## Scope Failures

Scoped mode fails closed when:

- the resolver is missing: `scope_resolver_missing`
- the resolver returns `null`: `scope_missing`
- the resolver returns an invalid object: `scope_invalid`

Repository reads and writes receive the resolved scope. Host-owned repositories and adapters must not
drop that scope when querying boards, statuses, feedback, votes, comments, attachments, notification
preferences, activity, export data, or future automation tasks.

## Agent And Background Work

Coding agents, GitHub issue linking, background triage, and future implementation agents must use
the same boundaries as request-time code:

- resolve a host-owned current user or service identity
- resolve scope before reading or mutating feedback
- check capability permissions for the exact action and resource
- run rate limits when the action is write-heavy or user-triggered
- record meaningful activity events
- preserve notification preferences and privacy redaction rules

Do not let agents write BetterFeedback tables directly or bypass permission/scope checks for
convenience. The app-owned codebase is the moat only if the installed code keeps the app's production
security model intact.
