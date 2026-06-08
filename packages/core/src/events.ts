import type { ScopeRef } from "./scope";
import type { UserSnapshot } from "./users";

export type ActivityEventName =
  | "board.created"
  | "feedback.created"
  | "feedback.status_changed"
  | "feedback.triage_updated"
  | "feedback.hidden"
  | "feedback.locked"
  | "feedback.deleted"
  | "feedback.duplicate_marked"
  | "feedback.merged"
  | "vote.created"
  | "vote.updated"
  | "vote.cleared"
  | "comment.created"
  | "comment.hidden"
  | "comment.deleted"
  | "attachment.created"
  | "attachment.deleted"
  | "notification.preference_changed"
  | "export.created"
  | "import.dry_run";

export type ActivityResourceRef = {
  type: "board" | "feedback" | "vote" | "comment" | "attachment" | "notification" | "export" | "import";
  id: string;
};

export type ActivityEvent = {
  id: string;
  name: ActivityEventName;
  actor?: UserSnapshot;
  resource: ActivityResourceRef;
  scope?: ScopeRef;
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
  createdAt: string;
};
