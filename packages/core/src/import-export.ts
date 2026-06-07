import type {
  AttachmentRecord,
  Board,
  CommentRecord,
  FeedbackItem,
  SemanticStatusKey,
  Status,
  VoteRecord
} from "./domain";
import type { ActivityEvent } from "./events";
import type { BetterFeedbackData } from "./repository";
import type { ScopeRef } from "./scope";
import { redactUserSnapshot, type UserSnapshotField } from "./users";

export type BetterFeedbackExportPayload = {
  format: "betterfeedback.export";
  version: 1;
  generatedAt: string;
  data: BetterFeedbackData;
  redaction: {
    snapshotFields: readonly UserSnapshotField[];
    attachmentUrlsIncluded: boolean;
  };
};

export type ExportBetterFeedbackDataOptions = {
  generatedAt?: string;
  scope?: ScopeRef;
  snapshotFields?: readonly UserSnapshotField[];
  includeAttachmentUrls?: boolean;
};

export type ImportDryRunIssue = {
  level: "error" | "warning";
  code:
    | "unsupported_format"
    | "unsupported_version"
    | "duplicate_board_slug"
    | "conflicting_board_slug"
    | "invalid_board_slug"
    | "invalid_status_key"
    | "missing_board"
    | "missing_status"
    | "missing_feedback"
    | "attachment_urls_present";
  message: string;
  path?: string;
};

export type ImportDryRunReport = {
  ok: boolean;
  counts: {
    boards: number;
    statuses: number;
    feedback: number;
    comments: number;
    votes: number;
    attachments: number;
    activity: number;
  };
  scopes: {
    mode: "unscoped" | "scoped";
    values: ScopeRef[];
  };
  redaction: BetterFeedbackExportPayload["redaction"];
  issues: ImportDryRunIssue[];
};

const defaultExportSnapshotFields = ["id"] as const satisfies readonly UserSnapshotField[];

const validStatusKeys = new Set<SemanticStatusKey>(["new", "planned", "in_progress", "done", "closed"]);

const sameScope = (left: ScopeRef | undefined, right: ScopeRef | undefined): boolean => {
  if (!left && !right) return true;
  if (!left || !right) return false;
  return left.type === right.type && left.id === right.id;
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const scopeKey = (scope: ScopeRef) => `${scope.type}:${scope.id}`;

const collectScopes = (records: readonly { scope?: ScopeRef }[]): ScopeRef[] => {
  const byKey = new Map<string, ScopeRef>();

  for (const record of records) {
    if (record.scope) {
      byKey.set(scopeKey(record.scope), record.scope);
    }
  }

  return [...byKey.values()];
};

const includedResourceIds = (data: BetterFeedbackData) => ({
  boards: new Set(data.boards.map((board) => board.id)),
  statuses: new Set(data.statuses.map((status) => status.id)),
  feedback: new Set(data.feedback.map((item) => item.id)),
  comments: new Set(data.comments.map((comment) => comment.id)),
  votes: new Set(data.votes.map((vote) => vote.id)),
  attachments: new Set(data.attachments.map((attachment) => attachment.id))
});

const filterActivity = (events: readonly ActivityEvent[], data: BetterFeedbackData, scope?: ScopeRef): ActivityEvent[] => {
  const ids = includedResourceIds(data);

  return events.filter((event) => {
    if (scope && !sameScope(event.scope, scope)) {
      return false;
    }

    if (event.resource.type === "board") return ids.boards.has(event.resource.id);
    if (event.resource.type === "feedback") return ids.feedback.has(event.resource.id);
    if (event.resource.type === "comment") return ids.comments.has(event.resource.id);
    if (event.resource.type === "vote") return ids.votes.has(event.resource.id);
    if (event.resource.type === "attachment") return ids.attachments.has(event.resource.id);
    return true;
  });
};

const redactFeedback = (item: FeedbackItem, snapshotFields: readonly UserSnapshotField[]): FeedbackItem => {
  const next = clone(item);

  if (next.author) {
    const author = redactUserSnapshot(next.author, snapshotFields);

    if (author) {
      next.author = author;
    }
  }

  return next;
};

const redactVote = (vote: VoteRecord, snapshotFields: readonly UserSnapshotField[]): VoteRecord => {
  const next = clone(vote);

  if (next.voter) {
    const voter = redactUserSnapshot(next.voter, snapshotFields);

    if (voter) {
      next.voter = voter;
    }
  }

  return next;
};

const redactComment = (comment: CommentRecord, snapshotFields: readonly UserSnapshotField[]): CommentRecord => {
  const next = clone(comment);

  if (next.author) {
    const author = redactUserSnapshot(next.author, snapshotFields);

    if (author) {
      next.author = author;
    }
  }

  return next;
};

const redactAttachment = (
  attachment: AttachmentRecord,
  snapshotFields: readonly UserSnapshotField[],
  includeAttachmentUrls: boolean
): AttachmentRecord => {
  const next = clone(attachment);

  if (next.uploader) {
    const uploader = redactUserSnapshot(next.uploader, snapshotFields);

    if (uploader) {
      next.uploader = uploader;
    }
  }

  if (!includeAttachmentUrls) {
    delete next.uploadUrl;
    delete next.accessUrl;
  }

  return next;
};

const redactActivity = (event: ActivityEvent, snapshotFields: readonly UserSnapshotField[]): ActivityEvent => {
  const next = clone(event);

  if (next.actor) {
    const actor = redactUserSnapshot(next.actor, snapshotFields);

    if (actor) {
      next.actor = actor;
    }
  }

  return next;
};

export const exportBetterFeedbackData = (
  data: BetterFeedbackData,
  options: ExportBetterFeedbackDataOptions = {}
): BetterFeedbackExportPayload => {
  const snapshotFields = options.snapshotFields ?? defaultExportSnapshotFields;
  const includeAttachmentUrls = options.includeAttachmentUrls ?? false;
  const scopedBoards = data.boards.filter((board) => !options.scope || sameScope(board.scope, options.scope));
  const boardIds = new Set(scopedBoards.map((board) => board.id));
  const scopedStatuses = data.statuses.filter((status) => boardIds.has(status.boardId));
  const scopedFeedback = data.feedback.filter(
    (item) => boardIds.has(item.boardId) && (!options.scope || sameScope(item.scope, options.scope))
  );
  const feedbackIds = new Set(scopedFeedback.map((item) => item.id));
  const scopedVotes = data.votes.filter(
    (vote) => feedbackIds.has(vote.feedbackId) && (!options.scope || sameScope(vote.scope, options.scope))
  );
  const scopedComments = data.comments.filter(
    (comment) => feedbackIds.has(comment.feedbackId) && (!options.scope || sameScope(comment.scope, options.scope))
  );
  const scopedAttachments = data.attachments.filter(
    (attachment) => feedbackIds.has(attachment.feedbackId) && (!options.scope || sameScope(attachment.scope, options.scope))
  );
  const payloadData: BetterFeedbackData = {
    boards: clone<Board[]>(scopedBoards),
    statuses: clone<Status[]>(scopedStatuses),
    feedback: scopedFeedback.map((item) => redactFeedback(item, snapshotFields)),
    votes: scopedVotes.map((vote) => redactVote(vote, snapshotFields)),
    comments: scopedComments.map((comment) => redactComment(comment, snapshotFields)),
    attachments: scopedAttachments.map((attachment) =>
      redactAttachment(attachment, snapshotFields, includeAttachmentUrls)
    ),
    activity: []
  };

  payloadData.activity = filterActivity(data.activity, payloadData, options.scope).map((event) =>
    redactActivity(event, snapshotFields)
  );

  return {
    format: "betterfeedback.export",
    version: 1,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    data: payloadData,
    redaction: {
      snapshotFields,
      attachmentUrlsIncluded: includeAttachmentUrls
    }
  };
};

const issue = (input: ImportDryRunIssue): ImportDryRunIssue => input;

export const dryRunImportBetterFeedbackData = (
  payload: BetterFeedbackExportPayload,
  existing?: BetterFeedbackData
): ImportDryRunReport => {
  const issues: ImportDryRunIssue[] = [];

  if (payload.format !== "betterfeedback.export") {
    issues.push(issue({ level: "error", code: "unsupported_format", message: "Export format is not supported." }));
  }

  if (payload.version !== 1) {
    issues.push(issue({ level: "error", code: "unsupported_version", message: "Export version is not supported." }));
  }

  const boardSlugs = new Set<string>();
  const existingSlugs = new Set(existing?.boards.map((board) => board.slug) ?? []);

  payload.data.boards.forEach((board, index) => {
    const boardKey = `${board.slug}:${board.scope ? scopeKey(board.scope) : "unscoped"}`;

    if (!board.slug.trim()) {
      issues.push(
        issue({
          level: "error",
          code: "invalid_board_slug",
          message: "Board slug cannot be empty.",
          path: `data.boards.${index}.slug`
        })
      );
    }

    if (boardSlugs.has(boardKey)) {
      issues.push(
        issue({
          level: "error",
          code: "duplicate_board_slug",
          message: `Board slug '${board.slug}' appears more than once in the import.`,
          path: `data.boards.${index}.slug`
        })
      );
    }

    if (existingSlugs.has(board.slug)) {
      issues.push(
        issue({
          level: "warning",
          code: "conflicting_board_slug",
          message: `Board slug '${board.slug}' already exists in the target install.`,
          path: `data.boards.${index}.slug`
        })
      );
    }

    boardSlugs.add(boardKey);
  });

  const boardIds = new Set(payload.data.boards.map((board) => board.id));
  const statusIds = new Set(payload.data.statuses.map((status) => status.id));
  const feedbackIds = new Set(payload.data.feedback.map((item) => item.id));

  payload.data.statuses.forEach((status, index) => {
    if (!boardIds.has(status.boardId)) {
      issues.push(
        issue({
          level: "error",
          code: "missing_board",
          message: `Status '${status.id}' references a missing board.`,
          path: `data.statuses.${index}.boardId`
        })
      );
    }

    if (!validStatusKeys.has(status.key)) {
      issues.push(
        issue({
          level: "error",
          code: "invalid_status_key",
          message: `Status '${status.id}' has an invalid semantic key.`,
          path: `data.statuses.${index}.key`
        })
      );
    }
  });

  payload.data.feedback.forEach((item, index) => {
    if (!boardIds.has(item.boardId)) {
      issues.push(
        issue({
          level: "error",
          code: "missing_board",
          message: `Feedback '${item.id}' references a missing board.`,
          path: `data.feedback.${index}.boardId`
        })
      );
    }

    if (!statusIds.has(item.statusId)) {
      issues.push(
        issue({
          level: "error",
          code: "missing_status",
          message: `Feedback '${item.id}' references a missing status.`,
          path: `data.feedback.${index}.statusId`
        })
      );
    }
  });

  payload.data.comments.forEach((comment, index) => {
    if (!feedbackIds.has(comment.feedbackId)) {
      issues.push(
        issue({
          level: "error",
          code: "missing_feedback",
          message: `Comment '${comment.id}' references missing feedback.`,
          path: `data.comments.${index}.feedbackId`
        })
      );
    }
  });

  payload.data.votes.forEach((vote, index) => {
    if (!feedbackIds.has(vote.feedbackId)) {
      issues.push(
        issue({
          level: "error",
          code: "missing_feedback",
          message: `Vote '${vote.id}' references missing feedback.`,
          path: `data.votes.${index}.feedbackId`
        })
      );
    }
  });

  payload.data.attachments.forEach((attachment, index) => {
    if (!feedbackIds.has(attachment.feedbackId)) {
      issues.push(
        issue({
          level: "error",
          code: "missing_feedback",
          message: `Attachment '${attachment.id}' references missing feedback.`,
          path: `data.attachments.${index}.feedbackId`
        })
      );
    }

    if (attachment.uploadUrl || attachment.accessUrl) {
      issues.push(
        issue({
          level: "warning",
          code: "attachment_urls_present",
          message: `Attachment '${attachment.id}' includes URL data that should only be imported intentionally.`,
          path: `data.attachments.${index}`
        })
      );
    }
  });

  const scopes = collectScopes([
    ...payload.data.boards,
    ...payload.data.feedback,
    ...payload.data.comments,
    ...payload.data.votes,
    ...payload.data.attachments,
    ...payload.data.activity
  ]);

  return {
    ok: !issues.some((item) => item.level === "error"),
    counts: {
      boards: payload.data.boards.length,
      statuses: payload.data.statuses.length,
      feedback: payload.data.feedback.length,
      comments: payload.data.comments.length,
      votes: payload.data.votes.length,
      attachments: payload.data.attachments.length,
      activity: payload.data.activity.length
    },
    scopes: {
      mode: scopes.length > 0 ? "scoped" : "unscoped",
      values: scopes
    },
    redaction: payload.redaction,
    issues
  };
};
