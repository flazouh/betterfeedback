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
import type { ScopeRef, ScopeType } from "./scope";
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
    | "status_board_mismatch"
    | "scope_mismatch"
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
    notificationPreferences: number;
    activity: number;
  };
  scopes: {
    mode: "unscoped" | "scoped";
    values: ScopeRef[];
  };
  redaction: BetterFeedbackExportPayload["redaction"];
  issues: ImportDryRunIssue[];
};

export type ImportApplyPlanCounts = {
  boards: number;
  statuses: number;
  feedback: number;
  comments: number;
  votes: number;
  attachments: number;
  notificationPreferences: number;
  activity: number;
};

export type PlanBetterFeedbackImportOptions = {
  includeAttachmentUrls?: boolean;
};

export type BetterFeedbackImportPlan = {
  ok: boolean;
  report: ImportDryRunReport;
  data: BetterFeedbackData;
  created: ImportApplyPlanCounts;
  skipped: ImportApplyPlanCounts;
};

export type CsvFeedbackImportRow = {
  boardSlug: string;
  title: string;
  description?: string;
  statusKey?: SemanticStatusKey;
  authorId?: string;
  authorDisplayName?: string;
  authorEmail?: string;
  scopeType?: string;
  scopeId?: string;
};

export type CsvImportDryRunIssue = {
  level: "error" | "warning";
  code:
    | "missing_header"
    | "invalid_row"
    | "missing_board"
    | "missing_status"
    | "missing_title"
    | "incomplete_scope";
  message: string;
  row?: number;
  column?: string;
};

export type CsvImportDryRunReport = {
  ok: boolean;
  rows: number;
  validRows: number;
  issues: CsvImportDryRunIssue[];
  preview: CsvFeedbackImportRow[];
};

const defaultExportSnapshotFields = ["id"] as const satisfies readonly UserSnapshotField[];

const validStatusKeys = new Set<SemanticStatusKey>(["under_review", "planned", "in_progress", "shipped", "closed"]);
const validScopeTypes = new Set<ScopeType>([
  "organization",
  "workspace",
  "project",
  "team",
  "product",
  "environment",
  "custom"
]);

const sameScope = (left: ScopeRef | undefined, right: ScopeRef | undefined): boolean => {
  if (!left && !right) return true;
  if (!left || !right) return false;
  return left.type === right.type && left.id === right.id;
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const emptyData = (): BetterFeedbackData => ({
  boards: [],
  statuses: [],
  feedback: [],
  votes: [],
  comments: [],
  attachments: [],
  notificationPreferences: [],
  activity: []
});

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
  const scopedNotificationPreferences = (data.notificationPreferences ?? []).filter(
    (preference) =>
      (!preference.boardId || boardIds.has(preference.boardId)) &&
      (!preference.feedbackId || feedbackIds.has(preference.feedbackId)) &&
      (!options.scope || sameScope(preference.scope, options.scope))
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
    notificationPreferences: clone(scopedNotificationPreferences),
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

const csvIssue = (input: CsvImportDryRunIssue): CsvImportDryRunIssue => input;

const scopesConflict = (left: ScopeRef | undefined, right: ScopeRef | undefined): boolean =>
  Boolean(left && right && !sameScope(left, right));

export const dryRunImportBetterFeedbackData = (
  payload: BetterFeedbackExportPayload,
  existing?: BetterFeedbackData
): ImportDryRunReport => {
  const issues: ImportDryRunIssue[] = [];
  const notificationPreferences = payload.data.notificationPreferences ?? [];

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
  const boardsById = new Map(payload.data.boards.map((board) => [board.id, board]));
  const statusesById = new Map(payload.data.statuses.map((status) => [status.id, status]));
  const feedbackById = new Map(payload.data.feedback.map((item) => [item.id, item]));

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
    const board = boardsById.get(item.boardId);
    const status = statusesById.get(item.statusId);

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

    if (board && scopesConflict(item.scope, board.scope)) {
      issues.push(
        issue({
          level: "error",
          code: "scope_mismatch",
          message: `Feedback '${item.id}' scope does not match its board scope.`,
          path: `data.feedback.${index}.scope`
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

    if (status && status.boardId !== item.boardId) {
      issues.push(
        issue({
          level: "error",
          code: "status_board_mismatch",
          message: `Feedback '${item.id}' references a status from another board.`,
          path: `data.feedback.${index}.statusId`
        })
      );
    }
  });

  payload.data.comments.forEach((comment, index) => {
    const feedback = feedbackById.get(comment.feedbackId);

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

    if (feedback && scopesConflict(comment.scope, feedback.scope)) {
      issues.push(
        issue({
          level: "error",
          code: "scope_mismatch",
          message: `Comment '${comment.id}' scope does not match its feedback scope.`,
          path: `data.comments.${index}.scope`
        })
      );
    }
  });

  payload.data.votes.forEach((vote, index) => {
    const feedback = feedbackById.get(vote.feedbackId);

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

    if (feedback && scopesConflict(vote.scope, feedback.scope)) {
      issues.push(
        issue({
          level: "error",
          code: "scope_mismatch",
          message: `Vote '${vote.id}' scope does not match its feedback scope.`,
          path: `data.votes.${index}.scope`
        })
      );
    }
  });

  payload.data.attachments.forEach((attachment, index) => {
    const feedback = feedbackById.get(attachment.feedbackId);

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

    if (feedback && scopesConflict(attachment.scope, feedback.scope)) {
      issues.push(
        issue({
          level: "error",
          code: "scope_mismatch",
          message: `Attachment '${attachment.id}' scope does not match its feedback scope.`,
          path: `data.attachments.${index}.scope`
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

  notificationPreferences.forEach((preference, index) => {
    const board = preference.boardId ? boardsById.get(preference.boardId) : undefined;
    const feedback = preference.feedbackId ? feedbackById.get(preference.feedbackId) : undefined;

    if (preference.boardId && !board) {
      issues.push(
        issue({
          level: "error",
          code: "missing_board",
          message: `Notification preference '${preference.id}' references a missing board.`,
          path: `data.notificationPreferences.${index}.boardId`
        })
      );
    }

    if (preference.feedbackId && !feedback) {
      issues.push(
        issue({
          level: "error",
          code: "missing_feedback",
          message: `Notification preference '${preference.id}' references missing feedback.`,
          path: `data.notificationPreferences.${index}.feedbackId`
        })
      );
    }

    if (!feedback && board && scopesConflict(preference.scope, board.scope)) {
      issues.push(
        issue({
          level: "error",
          code: "scope_mismatch",
          message: `Notification preference '${preference.id}' scope does not match its board scope.`,
          path: `data.notificationPreferences.${index}.scope`
        })
      );
    }

    if (feedback && scopesConflict(preference.scope, feedback.scope)) {
      issues.push(
        issue({
          level: "error",
          code: "scope_mismatch",
          message: `Notification preference '${preference.id}' scope does not match its feedback scope.`,
          path: `data.notificationPreferences.${index}.scope`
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
    ...notificationPreferences,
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
      notificationPreferences: notificationPreferences.length,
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

const mergeById = <T extends { id: string }>(
  existing: readonly T[],
  incoming: readonly T[],
  options: {
    transform?: (item: T) => T;
  } = {}
): { records: T[]; created: number; skipped: number } => {
  const records = clone<T[]>([...existing]);
  const ids = new Set(records.map((item) => item.id));
  let created = 0;
  let skipped = 0;

  for (const item of incoming) {
    if (ids.has(item.id)) {
      skipped += 1;
      continue;
    }

    records.push(options.transform ? options.transform(item) : clone(item));
    ids.add(item.id);
    created += 1;
  }

  return { records, created, skipped };
};

const stripAttachmentUrls = (attachment: AttachmentRecord): AttachmentRecord => {
  const next = clone(attachment);
  delete next.uploadUrl;
  delete next.accessUrl;
  return next;
};

export const planBetterFeedbackImport = (
  payload: BetterFeedbackExportPayload,
  existing: BetterFeedbackData = emptyData(),
  options: PlanBetterFeedbackImportOptions = {}
): BetterFeedbackImportPlan => {
  const report = dryRunImportBetterFeedbackData(payload, existing);
  const base = clone(existing);
  const zeroCounts: ImportApplyPlanCounts = {
    boards: 0,
    statuses: 0,
    feedback: 0,
    comments: 0,
    votes: 0,
    attachments: 0,
    notificationPreferences: 0,
    activity: 0
  };

  if (!report.ok) {
    return {
      ok: false,
      report,
      data: base,
      created: zeroCounts,
      skipped: zeroCounts
    };
  }

  const boards = mergeById(base.boards, payload.data.boards);
  const statuses = mergeById(base.statuses, payload.data.statuses);
  const feedback = mergeById(base.feedback, payload.data.feedback);
  const comments = mergeById(base.comments, payload.data.comments);
  const votes = mergeById(base.votes, payload.data.votes);
  const attachments = options.includeAttachmentUrls
    ? mergeById(base.attachments, payload.data.attachments)
    : mergeById(base.attachments, payload.data.attachments, { transform: stripAttachmentUrls });
  const notificationPreferences = mergeById(
    base.notificationPreferences ?? [],
    payload.data.notificationPreferences ?? []
  );
  const activity = mergeById(base.activity, payload.data.activity);

  return {
    ok: true,
    report,
    data: {
      boards: boards.records,
      statuses: statuses.records,
      feedback: feedback.records,
      comments: comments.records,
      votes: votes.records,
      attachments: attachments.records,
      notificationPreferences: notificationPreferences.records,
      activity: activity.records
    },
    created: {
      boards: boards.created,
      statuses: statuses.created,
      feedback: feedback.created,
      comments: comments.created,
      votes: votes.created,
      attachments: attachments.created,
      notificationPreferences: notificationPreferences.created,
      activity: activity.created
    },
    skipped: {
      boards: boards.skipped,
      statuses: statuses.skipped,
      feedback: feedback.skipped,
      comments: comments.skipped,
      votes: votes.skipped,
      attachments: attachments.skipped,
      notificationPreferences: notificationPreferences.skipped,
      activity: activity.skipped
    }
  };
};

const parseCsvLine = (line: string): string[] => {
  const cells: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      quoted = !quoted;
      continue;
    }

    if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
};

const parseCsv = (csv: string): { headers: string[]; rows: Record<string, string>[] } => {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);
  const headers = lines[0] ? parseCsvLine(lines[0]).map((header) => header.trim()) : [];
  const rows = lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const row: Record<string, string> = {};

    headers.forEach((header, index) => {
      row[header] = values[index] ?? "";
    });

    return row;
  });

  return { headers, rows };
};

const optional = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

const rowScope = (row: CsvFeedbackImportRow): ScopeRef | undefined =>
  row.scopeType && row.scopeId && validScopeTypes.has(row.scopeType as ScopeType)
    ? { type: row.scopeType as ScopeType, id: row.scopeId }
    : undefined;

export const dryRunImportBetterFeedbackCsv = (
  csv: string,
  target: Pick<BetterFeedbackData, "boards" | "statuses">
): CsvImportDryRunReport => {
  const parsed = parseCsv(csv);
  const issues: CsvImportDryRunIssue[] = [];
  const requiredHeaders = ["boardSlug", "title"];

  for (const header of requiredHeaders) {
    if (!parsed.headers.includes(header)) {
      issues.push(
        csvIssue({
          level: "error",
          code: "missing_header",
          message: `CSV is missing required '${header}' header.`,
          column: header
        })
      );
    }
  }

  const preview: CsvFeedbackImportRow[] = [];
  let validRows = 0;

  parsed.rows.forEach((source, index) => {
    const rowNumber = index + 2;
    const statusKey = optional(source.statusKey ?? "");
    const row: CsvFeedbackImportRow = {
      boardSlug: source.boardSlug ?? "",
      title: source.title ?? ""
    };
    const description = optional(source.description ?? "");
    const authorId = optional(source.authorId ?? "");
    const authorDisplayName = optional(source.authorDisplayName ?? "");
    const authorEmail = optional(source.authorEmail ?? "");
    const scopeType = optional(source.scopeType ?? "");
    const scopeId = optional(source.scopeId ?? "");

    if (description) row.description = description;
    if (statusKey) row.statusKey = statusKey as SemanticStatusKey;
    if (authorId) row.authorId = authorId;
    if (authorDisplayName) row.authorDisplayName = authorDisplayName;
    if (authorEmail) row.authorEmail = authorEmail;
    if (scopeType) row.scopeType = scopeType;
    if (scopeId) row.scopeId = scopeId;
    let rowValid = true;

    if (!row.title.trim()) {
      rowValid = false;
      issues.push(
        csvIssue({
          level: "error",
          code: "missing_title",
          message: "Feedback title is required.",
          row: rowNumber,
          column: "title"
        })
      );
    }

    if ((row.scopeType && !row.scopeId) || (!row.scopeType && row.scopeId)) {
      rowValid = false;
      issues.push(
        csvIssue({
          level: "error",
          code: "incomplete_scope",
          message: "CSV scope requires both scopeType and scopeId.",
          row: rowNumber
        })
      );
    }

    const scope = rowScope(row);
    const board =
      (row.scopeType && !row.scopeId) || (!row.scopeType && row.scopeId)
        ? undefined
        : target.boards.find((item) => item.slug === row.boardSlug && sameScope(item.scope, scope));

    if (!board && !((row.scopeType && !row.scopeId) || (!row.scopeType && row.scopeId))) {
      rowValid = false;
      issues.push(
        csvIssue({
          level: "error",
          code: "missing_board",
          message: `Board '${row.boardSlug}' was not found in the target data.`,
          row: rowNumber,
          column: "boardSlug"
        })
      );
    } else if (board && row.statusKey) {
      const status = target.statuses.find((item) => item.boardId === board.id && item.key === row.statusKey);

      if (!status) {
        rowValid = false;
        issues.push(
          csvIssue({
            level: "error",
            code: "missing_status",
            message: `Status '${row.statusKey}' was not found for board '${row.boardSlug}'.`,
            row: rowNumber,
            column: "statusKey"
          })
        );
      }
    }

    if (statusKey && !validStatusKeys.has(statusKey as SemanticStatusKey)) {
      rowValid = false;
      issues.push(
        csvIssue({
          level: "error",
          code: "invalid_row",
          message: `Status key '${statusKey}' is not a supported BetterFeedback semantic status.`,
          row: rowNumber,
          column: "statusKey"
        })
      );
    }

    if (rowValid) {
      validRows += 1;
    }

    preview.push(row);
  });

  return {
    ok: !issues.some((item) => item.level === "error"),
    rows: parsed.rows.length,
    validRows,
    issues,
    preview: preview.slice(0, 10)
  };
};
