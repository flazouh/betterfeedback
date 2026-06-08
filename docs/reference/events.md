# Events

BetterFeedback records activity events for auditability, notification routing, import/export, and
future feedback-to-work automation. Event names are intentionally stable enough for GitHub issue
linking, background agents, changelogs, webhooks, analytics, and migration tooling to consume later
without reworking core behavior.

## Event Shape

```ts
type ActivityEvent = {
  id: string;
  name: ActivityEventName;
  actor?: UserSnapshot;
  resource: {
    type: "board" | "feedback" | "vote" | "comment" | "attachment" | "notification" | "export" | "import";
    id: string;
  };
  scope?: ScopeRef;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
  createdAt: string;
};
```

Rules:

- `actor` is a BetterFeedback user snapshot, not a foreign key to the host app user table.
- `scope` is included when the event belongs to an organization, workspace, project, product, or
  other scoped install boundary.
- `before` and `after` should be present for meaningful state changes where comparing values helps
  moderators, auditors, or future agents.
- `metadata` carries event-specific context, such as merge policies, duplicate targets, vote values,
  or notification preference targets.
- Events are append-only audit records. Do not edit existing event names in place; add a new event
  and keep old import/export behavior readable.

## Activity Event Names

| Event | Resource | Emitted when |
|---|---|---|
| `board.created` | `board` | A board is created by setup, import, or future board-management flows. |
| `feedback.created` | `feedback` | A user submits feedback, a private report, or a moderated post. |
| `feedback.status_changed` | `feedback` | A moderator changes a feedback item's semantic status. |
| `feedback.hidden` | `feedback` | A moderator hides or shows a feedback item. |
| `feedback.locked` | `feedback` | A moderator locks or unlocks comments on feedback. |
| `feedback.deleted` | `feedback` | A moderator soft-deletes feedback. |
| `feedback.duplicate_marked` | `feedback` | A moderator links a duplicate item to its canonical feedback item. |
| `feedback.merged` | `feedback` | A moderator explicitly merges feedback with chosen source-state and data policies. |
| `feedback.triage_updated` | `feedback` | A moderator updates manual priority or app-owned triage metadata. |
| `vote.created` | `vote` | A signed-in user creates their first vote on a feedback item. |
| `vote.updated` | `vote` | A signed-in user changes an existing vote. |
| `vote.cleared` | `vote` | A signed-in user clears their vote. |
| `comment.created` | `comment` | A signed-in user adds a comment to unlocked feedback. |
| `comment.hidden` | `comment` | A moderator hides or shows a comment. |
| `comment.deleted` | `comment` | A moderator soft-deletes a comment. |
| `attachment.created` | `attachment` | Attachment metadata is created after validation and storage adapter setup. |
| `attachment.deleted` | `attachment` | Attachment metadata is soft-deleted after the host storage adapter deletes the object. |
| `notification.preference_changed` | `notification` | A user changes an item or board notification preference. |
| `export.created` | `export` | An app-owned export flow creates an export payload. |
| `import.dry_run` | `import` | An app-owned import flow validates an export payload before applying data anywhere. |

## Semantic Status Keys

Status display fields are app-owned. A board can rename `shipped` to `Done`, `Released`,
`Completed`, or another product-specific label, but BetterFeedback still treats the semantic key as
the stable behavior contract.

Supported semantic keys:

- `under_review`
- `planned`
- `in_progress`
- `shipped`
- `closed`

When a moderator changes status, `feedback.status_changed` records the status id and semantic key in
activity metadata:

```json
{
  "statusId": "status_done",
  "statusKey": "shipped"
}
```

Notification routing, future changelog foundations, GitHub issue linking, and background agents
should use `statusKey`, not the mutable display label, when they need to know whether feedback was
shipped or closed.

## Notification Events

Notification delivery is separate from the activity log, but notification adapters currently receive
the same event names for user-facing email flows:

- `feedback.created`
- `comment.created`
- `feedback.status_changed`
- `feedback.merged`

Provider failures must not block feedback writes or moderation actions. Recipient selection remains
host-owned through the notification recipient adapter and notification preference checks.

## Automation Contract

Future GitHub issue linking and background agents should consume events through the same production
boundaries as request-time code:

- Resolve current user or service identity through the host app.
- Check capability permissions for the action and resource.
- Resolve scope before reading or mutating feedback.
- Record any meaningful state change as a new event.
- Preserve notification preferences and privacy redaction rules.
- Never write BetterFeedback tables directly from an agent without going through the repository and
  service contracts.
