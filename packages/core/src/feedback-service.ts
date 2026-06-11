import type { BetterFeedbackConfig } from "./config";
import type { NotificationRequest, NotificationRecipient, NotificationRecipientRequest, RateLimitDecision } from "./adapters";
import type {
  AttachmentRecord,
  Board,
  ChangeFeedbackStatusInput,
  CommentRecord,
  CreateAttachmentInput,
  CreateCommentInput,
  DeleteAttachmentInput,
  CreateFeedbackInput,
  FeedbackItem,
  GetAttachmentAccessInput,
  GetBoardInput,
  ListAttachmentsInput,
  ListBoardsInput,
  ListCommentsInput,
  ListFeedbackInput,
  MarkFeedbackDuplicateInput,
  MergeFeedbackInput,
  ModerateCommentInput,
  ModerateFeedbackInput,
  NotificationPreferenceRecord,
  SetNotificationPreferenceInput,
  Status,
  UpdateFeedbackTriageInput,
  VoteRecord,
  VoteFeedbackInput
} from "./domain";
import type { PermissionAction, PermissionEvaluation, PermissionResource } from "./permissions";
import { evaluatePermission } from "./permissions";
import type { BetterFeedbackData, BetterFeedbackRepository } from "./repository";
import type { RequestContext } from "./context";
import type { ScopeRef, ScopeResolution } from "./scope";
import { resolveScope } from "./scope";
import type { ActivityEventName } from "./events";
import type { CurrentUser } from "./users";
import { redactUserSnapshot, snapshotUser, type UserSnapshotField } from "./users";
import {
  dryRunImportBetterFeedbackData,
  exportBetterFeedbackData,
  type BetterFeedbackExportPayload,
  type ExportBetterFeedbackDataOptions,
  type ImportDryRunReport
} from "./import-export";

export type FeedbackServiceConfig = BetterFeedbackConfig & {
  repository: BetterFeedbackRepository;
};

export type AttachmentValidationFailureCode =
  | "attachment_validation_missing"
  | "attachment_content_type_not_allowed"
  | "attachment_too_large"
  | "attachment_limit_exceeded"
  | "attachment_size_invalid";

export type FeedbackServiceFailure =
  | { ok: false; reason: "board_not_found" }
  | { ok: false; reason: "feedback_not_found" }
  | { ok: false; reason: "default_status_missing" }
  | { ok: false; reason: "current_user_required" }
  | { ok: false; reason: "voting_disabled" }
  | { ok: false; reason: "comments_disabled" }
  | { ok: false; reason: "comment_not_found" }
  | { ok: false; reason: "feedback_locked" }
  | { ok: false; reason: "storage_adapter_missing" }
  | { ok: false; reason: "attachment_not_found" }
  | {
      ok: false;
      reason: "attachment_validation_failed";
      detail: { code: AttachmentValidationFailureCode; message: string };
    }
  | { ok: false; reason: "rate_limited"; detail: Extract<RateLimitDecision, { allow: false }> }
  | { ok: false; reason: "status_not_found" }
  | { ok: false; reason: "merge_target_not_found" }
  | {
      ok: false;
      reason: "invalid_merge_policy";
      detail: {
        votes: MergeFeedbackInput["votes"];
        comments: MergeFeedbackInput["comments"];
        attachments: MergeFeedbackInput["attachments"];
      };
    }
  | { ok: false; reason: "scope_resolution_failed"; detail: ScopeResolution }
  | { ok: false; reason: "permission_denied"; detail: PermissionEvaluation };

export type CreateFeedbackResult = { ok: true; feedback: FeedbackItem } | FeedbackServiceFailure;

export type ListBoardsResult =
  | { ok: true; boards: Board[] }
  | Extract<FeedbackServiceFailure, { reason: "scope_resolution_failed" }>;

export type GetBoardResult =
  | { ok: true; board: Board }
  | Extract<
      FeedbackServiceFailure,
      { reason: "board_not_found" | "current_user_required" | "scope_resolution_failed" | "permission_denied" }
    >;

export type ListFeedbackResult =
  | { ok: true; feedback: FeedbackItem[]; statuses?: Status[]; votesByFeedbackId?: Record<string, VoteRecord[]> }
  | Extract<
      FeedbackServiceFailure,
      { reason: "board_not_found" | "current_user_required" | "scope_resolution_failed" | "permission_denied" }
    >;

export type VoteFeedbackResult =
  | { ok: true; feedback: FeedbackItem }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "rate_limited"
          | "feedback_not_found"
          | "board_not_found"
          | "current_user_required"
          | "voting_disabled"
          | "scope_resolution_failed"
          | "permission_denied";
      }
    >;

export type CreateCommentResult =
  | { ok: true; comment: CommentRecord }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "rate_limited"
          | "feedback_not_found"
          | "board_not_found"
          | "current_user_required"
          | "comments_disabled"
          | "feedback_locked"
          | "scope_resolution_failed"
          | "permission_denied";
      }
    >;

export type ListCommentsResult =
  | { ok: true; comments: CommentRecord[] }
  | Extract<
      FeedbackServiceFailure,
      { reason: "feedback_not_found" | "board_not_found" | "scope_resolution_failed" | "permission_denied" }
    >;

export type ModerateCommentResult =
  | { ok: true; comment: CommentRecord }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "comment_not_found"
          | "feedback_not_found"
          | "board_not_found"
          | "current_user_required"
          | "scope_resolution_failed"
          | "permission_denied";
      }
    >;

export type CreateAttachmentResult =
  | { ok: true; attachment: AttachmentRecord }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "rate_limited"
          | "feedback_not_found"
          | "board_not_found"
          | "current_user_required"
          | "feedback_locked"
          | "storage_adapter_missing"
          | "attachment_validation_failed"
          | "scope_resolution_failed"
          | "permission_denied";
      }
    >;

export type ListAttachmentsResult =
  | { ok: true; attachments: AttachmentRecord[] }
  | Extract<
      FeedbackServiceFailure,
      { reason: "feedback_not_found" | "board_not_found" | "scope_resolution_failed" | "permission_denied" }
    >;

export type GetAttachmentAccessResult =
  | { ok: true; attachment: AttachmentRecord }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "attachment_not_found"
          | "feedback_not_found"
          | "board_not_found"
          | "scope_resolution_failed"
          | "permission_denied"
          | "storage_adapter_missing";
      }
    >;

export type DeleteAttachmentResult =
  | { ok: true; attachment: AttachmentRecord }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "attachment_not_found"
          | "feedback_not_found"
          | "board_not_found"
          | "current_user_required"
          | "scope_resolution_failed"
          | "permission_denied"
          | "storage_adapter_missing";
      }
    >;

export type ModerateFeedbackResult =
  | { ok: true; feedback: FeedbackItem }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "feedback_not_found"
          | "board_not_found"
          | "status_not_found"
          | "merge_target_not_found"
          | "invalid_merge_policy"
          | "current_user_required"
          | "scope_resolution_failed"
          | "permission_denied";
      }
    >;

export type UpdateFeedbackTriageResult = ModerateFeedbackResult;

export type SetNotificationPreferenceResult =
  | { ok: true; preference: NotificationPreferenceRecord }
  | Extract<
      FeedbackServiceFailure,
      {
        reason:
          | "board_not_found"
          | "feedback_not_found"
          | "current_user_required"
          | "scope_resolution_failed"
          | "permission_denied"
          | "rate_limited";
      }
    >;

export type RunBetterFeedbackExportInput = ExportBetterFeedbackDataOptions & {
  data: BetterFeedbackData;
};

export type RunBetterFeedbackExportResult =
  | { ok: true; payload: BetterFeedbackExportPayload }
  | Extract<FeedbackServiceFailure, { reason: "scope_resolution_failed" | "permission_denied" }>;

export type RunBetterFeedbackImportDryRunInput = {
  payload: BetterFeedbackExportPayload;
  existing?: BetterFeedbackData;
  scope?: ScopeRef;
};

export type RunBetterFeedbackImportDryRunResult =
  | { ok: true; report: ImportDryRunReport }
  | Extract<FeedbackServiceFailure, { reason: "scope_resolution_failed" | "permission_denied" }>;

const eventId = () => `event_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const snapshotFor = (config: FeedbackServiceConfig, user: CurrentUser) =>
  snapshotUser(user, config.privacy?.snapshotFields);

const defaultPublicSnapshotFields = ["id", "displayName", "imageUrl"] as const satisfies readonly UserSnapshotField[];

const publicSnapshotFieldsFor = (config: FeedbackServiceConfig): readonly UserSnapshotField[] =>
  config.privacy?.publicSnapshotFields ?? defaultPublicSnapshotFields;

const redactFeedbackForPublic = (config: FeedbackServiceConfig, feedback: FeedbackItem): FeedbackItem => {
  const author = redactUserSnapshot(feedback.author, publicSnapshotFieldsFor(config));
  const { author: _author, ...redacted } = feedback;
  return author ? { ...redacted, author } : redacted;
};

const redactCommentForPublic = (config: FeedbackServiceConfig, comment: CommentRecord): CommentRecord => {
  const author = redactUserSnapshot(comment.author, publicSnapshotFieldsFor(config));
  const { author: _author, ...redacted } = comment;
  return author ? { ...redacted, author } : redacted;
};

const redactAttachmentForPublic = (
  config: FeedbackServiceConfig,
  attachment: AttachmentRecord,
  options: { includeUrls?: boolean } = {}
): AttachmentRecord => {
  const uploader = redactUserSnapshot(attachment.uploader, publicSnapshotFieldsFor(config));
  const { uploader: _uploader, uploadUrl: _uploadUrl, accessUrl: _accessUrl, ...metadata } = attachment;
  const redacted = options.includeUrls ? attachment : metadata;
  return uploader ? { ...redacted, uploader } : redacted;
};

const redactNotificationRequest = <T extends { feedback: FeedbackItem; comment?: CommentRecord }>(
  config: FeedbackServiceConfig,
  input: T
): T => ({
  ...input,
  feedback: redactFeedbackForPublic(config, input.feedback),
  ...(input.comment ? { comment: redactCommentForPublic(config, input.comment) } : {})
});

const resourceForBoard = (
  board: Pick<Board, "id" | "visibility" | "submissionMode">,
  scope: PermissionResource["scope"]
): PermissionResource => {
  const resource: PermissionResource = {
    type: "board",
    id: board.id,
    boardId: board.id,
    visibility: board.visibility,
    submissionMode: board.submissionMode
  };

  if (scope) {
    resource.scope = scope;
  }

  return resource;
};

const resourceForFeedback = (
  feedback: Pick<FeedbackItem, "id" | "boardId" | "scope">,
  board: Pick<Board, "visibility" | "submissionMode">,
  scope: PermissionResource["scope"]
): PermissionResource => {
  const resource: PermissionResource = {
    type: "feedback",
    id: feedback.id,
    boardId: feedback.boardId,
    feedbackId: feedback.id,
    visibility: board.visibility,
    submissionMode: board.submissionMode
  };

  if (scope) {
    resource.scope = scope;
  }

  return resource;
};

const resourceForAttachment = (
  attachment: Pick<AttachmentRecord, "id" | "feedbackId" | "scope">,
  feedback: Pick<FeedbackItem, "boardId">,
  board: Pick<Board, "visibility" | "submissionMode">,
  scope: PermissionResource["scope"]
): PermissionResource => {
  const resource: PermissionResource = {
    type: "attachment",
    id: attachment.id,
    boardId: feedback.boardId,
    feedbackId: attachment.feedbackId,
    visibility: board.visibility,
    submissionMode: board.submissionMode
  };

  if (scope) {
    resource.scope = scope;
  }

  return resource;
};

const resourceForComment = (
  comment: Pick<CommentRecord, "id" | "feedbackId" | "scope">,
  feedback: Pick<FeedbackItem, "boardId">,
  board: Pick<Board, "visibility" | "submissionMode">,
  scope: PermissionResource["scope"]
): PermissionResource => {
  const resource: PermissionResource = {
    type: "comment",
    id: comment.id,
    boardId: feedback.boardId,
    feedbackId: comment.feedbackId,
    visibility: board.visibility,
    submissionMode: board.submissionMode
  };

  if (scope) {
    resource.scope = scope;
  }

  return resource;
};

const resourceForDataOperation = (
  resourceType: "export" | "import",
  operation: "export" | "import_dry_run",
  scope: PermissionResource["scope"],
  metadata?: Record<string, unknown>
): PermissionResource => {
  const resource: PermissionResource = {
    type: resourceType,
    id: operation,
    metadata: {
      operation,
      ...(metadata ?? {})
    }
  };

  if (scope) {
    resource.scope = scope;
  }

  return resource;
};

const checkRateLimit = async (
  config: FeedbackServiceConfig,
  user: CurrentUser | null,
  action: PermissionAction,
  resource: PermissionResource,
  ctx: RequestContext
): Promise<{ ok: true } | Extract<FeedbackServiceFailure, { reason: "rate_limited" }>> => {
  if (!config.rateLimit) {
    return { ok: true };
  }

  const decision = await config.rateLimit({ action, resource, user, ctx });

  if (decision.allow) {
    return { ok: true };
  }

  return { ok: false, reason: "rate_limited", detail: decision };
};

const contentTypeAllowed = (allowed: readonly string[], contentType: string): boolean => {
  const normalized = contentType.toLowerCase();

  return allowed.some((candidate) => {
    const allowedType = candidate.toLowerCase();
    if (allowedType === normalized) return true;
    if (!allowedType.endsWith("/*")) return false;
    return normalized.startsWith(`${allowedType.slice(0, -2)}/`);
  });
};

const initialFeedbackVisibility = (board: Pick<Board, "submissionMode">): FeedbackItem["visibility"] =>
  board.submissionMode === "moderated_post" ? "hidden" : "visible";

const boardRequiresUser = (board: Pick<Board, "visibility">): boolean => board.visibility !== "public";

const shouldListFeedbackForUser = (
  board: Pick<Board, "submissionMode">,
  item: FeedbackItem,
  user: CurrentUser | null
): boolean => {
  if (board.submissionMode === "private_report") {
    return Boolean(user && item.author?.id === user.id);
  }

  if (board.submissionMode === "moderated_post") {
    return item.visibility === "visible" || Boolean(user && item.author?.id === user.id);
  }

  return item.visibility === "visible";
};

const recipientFromSnapshot = (user: FeedbackItem["author"]): NotificationRecipient | null => {
  if (!user?.email) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    ...(user.displayName !== undefined ? { displayName: user.displayName } : {})
  };
};

const uniqueRecipients = (recipients: readonly (NotificationRecipient | null)[]): NotificationRecipient[] => {
  const seen = new Set<string>();
  const unique: NotificationRecipient[] = [];

  for (const recipient of recipients) {
    if (!recipient) {
      continue;
    }

    const key = recipient.id ? `id:${recipient.id}` : `email:${recipient.email.toLowerCase()}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    unique.push(recipient);
  }

  return unique;
};

const participantRecipients = async (
  config: FeedbackServiceConfig,
  feedback: FeedbackItem,
  scope: ScopeResolution & { ok: true },
  actor?: CurrentUser | null
): Promise<NotificationRecipient[]> => {
  const [votes, comments] = await Promise.all([
    config.repository.listVotes({
      feedbackId: feedback.id,
      ...(scope.scope ? { scope: scope.scope } : {})
    }),
    config.repository.listComments({
      feedbackId: feedback.id,
      ...(scope.scope ? { scope: scope.scope } : {})
    })
  ]);
  const actorId = actor?.id;

  return uniqueRecipients([
    recipientFromSnapshot(feedback.author),
    ...votes.map((vote) => recipientFromSnapshot(vote.voter)),
    ...comments.map((comment) => recipientFromSnapshot(comment.author))
  ]).filter((recipient) => !actorId || recipient.id !== actorId);
};

const configuredRecipients = async (
  config: FeedbackServiceConfig,
  input: NotificationRecipientRequest,
  actor?: CurrentUser | null
): Promise<NotificationRecipient[]> => {
  if (!config.notificationRecipients) {
    return [];
  }

  try {
    const actorId = actor?.id;
    return uniqueRecipients(await config.notificationRecipients(redactNotificationRequest(config, input))).filter(
      (recipient) => !actorId || recipient.id !== actorId
    );
  } catch {
    return [];
  }
};

const notify = async (
  config: FeedbackServiceConfig,
  input: Omit<NotificationRequest, "ctx">,
  ctx: RequestContext
): Promise<void> => {
  if (!config.notifications) {
    return;
  }

  const safeInput = redactNotificationRequest(config, input);

  try {
    const recipients = config.notificationPreferences
      ? (
          await Promise.all(
            input.recipients.map(async (recipient) => {
              try {
                const decision = await config.notificationPreferences?.({
                  channel: "email",
                  event: safeInput.event,
                  board: safeInput.board,
                  feedback: safeInput.feedback,
                  recipient,
                  ctx
                });

                return decision?.allow === false ? null : recipient;
              } catch {
                return null;
              }
            })
          )
        ).filter((recipient): recipient is NotificationRecipient => recipient !== null)
      : input.recipients;

    if (recipients.length === 0) {
      return;
    }

    await config.notifications.send({ ...safeInput, recipients, ctx });
  } catch {
    // Notifications must never block feedback writes.
  }
};

export const runBetterFeedbackExport = async (
  config: FeedbackServiceConfig,
  input: RunBetterFeedbackExportInput,
  ctx: RequestContext = {}
): Promise<RunBetterFeedbackExportResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const exportScope = input.scope ?? scope.scope ?? undefined;
  const user = await config.currentUser(ctx);
  const resource = resourceForDataOperation("export", "export", exportScope, {
    includeAttachmentUrls: input.includeAttachmentUrls ?? false,
    snapshotFields: input.snapshotFields ?? ["id"]
  });
  const permission = await evaluatePermission(
    config.permissions,
    user,
    "export.run",
    resource,
    { ...ctx, ...(exportScope ? { scope: exportScope } : {}) }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const payload = exportBetterFeedbackData(input.data, {
    ...(input.generatedAt ? { generatedAt: input.generatedAt } : {}),
    ...(exportScope ? { scope: exportScope } : {}),
    ...(input.snapshotFields ? { snapshotFields: input.snapshotFields } : {}),
    ...(input.includeAttachmentUrls !== undefined ? { includeAttachmentUrls: input.includeAttachmentUrls } : {})
  });
  const event = eventId();

  await config.repository.recordActivity({
    id: event,
    name: "export.created",
    ...(user ? { actor: snapshotFor(config, user) } : {}),
    resource: { type: "export", id: event },
    ...(exportScope ? { scope: exportScope } : {}),
    after: {
      counts: {
        boards: payload.data.boards.length,
        statuses: payload.data.statuses.length,
        feedback: payload.data.feedback.length,
        comments: payload.data.comments.length,
        votes: payload.data.votes.length,
        attachments: payload.data.attachments.length,
        notificationPreferences: payload.data.notificationPreferences.length,
        activity: payload.data.activity.length
      },
      redaction: payload.redaction
    },
    createdAt: payload.generatedAt
  });

  return { ok: true, payload };
};

export const runBetterFeedbackImportDryRun = async (
  config: FeedbackServiceConfig,
  input: RunBetterFeedbackImportDryRunInput,
  ctx: RequestContext = {}
): Promise<RunBetterFeedbackImportDryRunResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const importScope = input.scope ?? scope.scope ?? undefined;
  const user = await config.currentUser(ctx);
  const resource = resourceForDataOperation("import", "import_dry_run", importScope, {
    attachmentUrlsIncluded: input.payload.redaction.attachmentUrlsIncluded,
    snapshotFields: input.payload.redaction.snapshotFields
  });
  const permission = await evaluatePermission(
    config.permissions,
    user,
    "import.run",
    resource,
    { ...ctx, ...(importScope ? { scope: importScope } : {}) }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const report = dryRunImportBetterFeedbackData(input.payload, input.existing);
  const event = eventId();

  await config.repository.recordActivity({
    id: event,
    name: "import.dry_run",
    ...(user ? { actor: snapshotFor(config, user) } : {}),
    resource: { type: "import", id: event },
    ...(importScope ? { scope: importScope } : {}),
    after: {
      ok: report.ok,
      counts: report.counts,
      scopes: report.scopes,
      redaction: report.redaction,
      issues: report.issues.map((issue) => ({
        level: issue.level,
        code: issue.code,
        path: issue.path
      }))
    },
    createdAt: new Date().toISOString()
  });

  return { ok: true, report };
};

export const createFeedback = async (
  config: FeedbackServiceConfig,
  input: CreateFeedbackInput,
  ctx: RequestContext = {}
): Promise<CreateFeedbackResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const board = await config.repository.getBoardBySlug(input.boardSlug, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  const user = await config.currentUser(ctx);

  if (boardRequiresUser(board) && !user) {
    return { ok: false, reason: "current_user_required" };
  }

  const resource = resourceForBoard(board, scope.scope);
  const permission = await evaluatePermission(
    config.permissions,
    user,
    "feedback.create",
    resource,
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const rateLimit = await checkRateLimit(config, user, "feedback.create", resource, ctx);

  if (!rateLimit.ok) {
    return rateLimit;
  }

  const status = await config.repository.getDefaultStatus(board.id);

  if (!status) {
    return { ok: false, reason: "default_status_missing" };
  }

  const feedback = await config.repository.createFeedback({
    boardId: board.id,
    statusId: status.id,
    title: input.title,
    ...(input.description !== undefined ? { description: input.description } : {}),
    visibility: initialFeedbackVisibility(board),
    ...(user ? { author: snapshotFor(config, user) } : {}),
    ...(scope.scope ? { scope: scope.scope } : {})
  });

  await config.repository.recordActivity({
    id: eventId(),
    name: "feedback.created",
    ...(user ? { actor: snapshotFor(config, user) } : {}),
    resource: { type: "feedback", id: feedback.id },
    ...(scope.scope ? { scope: scope.scope } : {}),
    after: feedback,
    createdAt: feedback.createdAt
  });

  await config.events?.record({
    name: "feedback.created",
    feedbackId: feedback.id,
    boardId: board.id,
    scope: scope.scope
  });
  const createNotification = {
    event: "feedback.created" as const,
    board,
    feedback,
    actor: user,
    ctx
  };
  await notify(
    config,
    {
      ...createNotification,
      recipients: await configuredRecipients(config, createNotification, user)
    },
    ctx
  );

  return { ok: true, feedback: redactFeedbackForPublic(config, feedback) };
};

export const listBoards = async (
  config: FeedbackServiceConfig,
  _input: ListBoardsInput = {},
  ctx: RequestContext = {}
): Promise<ListBoardsResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const user = await config.currentUser(ctx);
  const boards = await config.repository.listBoards(scope.scope ? { scope: scope.scope } : {});
  const allowedBoards = await Promise.all(
    boards.map(async (board) => {
      if (boardRequiresUser(board) && !user) {
        return null;
      }

      const permission = await evaluatePermission(
        config.permissions,
        user,
        "board.view",
        resourceForBoard(board, scope.scope),
        { ...ctx, scope: scope.scope }
      );

      return permission.allow ? board : null;
    })
  );

  return { ok: true, boards: allowedBoards.filter((board): board is Board => board !== null) };
};

export const getBoard = async (
  config: FeedbackServiceConfig,
  input: GetBoardInput,
  ctx: RequestContext = {}
): Promise<GetBoardResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const board = await config.repository.getBoardBySlug(input.boardSlug, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  const user = await config.currentUser(ctx);

  if (boardRequiresUser(board) && !user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    "board.view",
    resourceForBoard(board, scope.scope),
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  return { ok: true, board };
};

export const listFeedback = async (
  config: FeedbackServiceConfig,
  input: ListFeedbackInput,
  ctx: RequestContext = {}
): Promise<ListFeedbackResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const board = await config.repository.getBoardBySlug(input.boardSlug, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  const user = await config.currentUser(ctx);

  if (boardRequiresUser(board) && !user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    input.includeModerated ? "feedback.moderate" : "board.view",
    resourceForBoard(board, scope.scope),
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const needsSubmissionModeFiltering = board.submissionMode !== "public_post";
  const statuses = await config.repository.listStatusesByBoard(board.id);
  const feedback = await config.repository.listFeedback({
    boardId: board.id,
    ...(user ? { voterId: user.id } : {}),
    ...(input.includeModerated || needsSubmissionModeFiltering ? { includeModerated: true } : {}),
    ...(scope.scope ? { scope: scope.scope } : {})
  });

  if (!input.includeModerated) {
    return {
      ok: true,
      feedback: feedback
        .filter((item) => shouldListFeedbackForUser(board, item, user))
        .map((item) => redactFeedbackForPublic(config, item)),
      statuses
    };
  }

  const votesByFeedbackId = Object.fromEntries(
    await Promise.all(
      feedback.map(async (item) => [
        item.id,
        await config.repository.listVotes({
          feedbackId: item.id,
          ...(scope.scope ? { scope: scope.scope } : {})
        })
      ])
    )
  );

  return {
    ok: true,
    feedback,
    statuses,
    votesByFeedbackId
  };
};

export const voteFeedback = async (
  config: FeedbackServiceConfig,
  input: VoteFeedbackInput,
  ctx: RequestContext = {}
): Promise<VoteFeedbackResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const feedback = await config.repository.getFeedbackById(input.feedbackId, scope.scope);

  if (!feedback) {
    return { ok: false, reason: "feedback_not_found" };
  }

  const board = await config.repository.getBoardById(feedback.boardId, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  if (board.votingMode === "disabled" || (board.votingMode === "upvote_only" && input.value === -1)) {
    return { ok: false, reason: "voting_disabled" };
  }

  const user = await config.currentUser(ctx);

  if (!user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    "feedback.vote",
    resourceForFeedback(feedback, board, scope.scope),
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const rateLimit = await checkRateLimit(
    config,
    user,
    "feedback.vote",
    resourceForFeedback(feedback, board, scope.scope),
    ctx
  );

  if (!rateLimit.ok) {
    return rateLimit;
  }

  const existingVote = (await config.repository.listVotes({
    feedbackId: feedback.id,
    ...(scope.scope ? { scope: scope.scope } : {})
  })).find((vote) => vote.voterId === user.id);
  const previousValue = existingVote?.value ?? null;
  const activityName = input.value === null ? "vote.cleared" : existingVote ? "vote.updated" : "vote.created";
  const nextFeedback = await config.repository.setVote({
    feedbackId: feedback.id,
    voterId: user.id,
    value: input.value,
    ...(input.value === null ? {} : { voter: snapshotFor(config, user) }),
    ...(scope.scope ? { scope: scope.scope } : {})
  });

  await config.repository.recordActivity({
    id: eventId(),
    name: activityName,
    actor: snapshotFor(config, user),
    resource: { type: "vote", id: `${feedback.id}:${user.id}` },
    ...(scope.scope ? { scope: scope.scope } : {}),
    before: feedback,
    after: nextFeedback,
    metadata: {
      previousValue,
      value: input.value
    },
    createdAt: nextFeedback.updatedAt
  });

  return { ok: true, feedback: redactFeedbackForPublic(config, nextFeedback) };
};

const requireCurrentUser = async (
  config: FeedbackServiceConfig,
  ctx: RequestContext
): Promise<CurrentUser | null> => config.currentUser(ctx);

const resolveFeedbackResource = async (
  config: FeedbackServiceConfig,
  feedbackId: string,
  ctx: RequestContext,
  options: { includeModerated?: boolean } = {}
): Promise<
  | { ok: true; scope: ScopeResolution & { ok: true }; feedback: FeedbackItem; board: Board }
  | Extract<FeedbackServiceFailure, { reason: "scope_resolution_failed" | "feedback_not_found" | "board_not_found" }>
> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const feedback = await config.repository.getFeedbackById(feedbackId, scope.scope, options);

  if (!feedback) {
    return { ok: false, reason: "feedback_not_found" };
  }

  const board = await config.repository.getBoardById(feedback.boardId, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  return { ok: true, scope, feedback, board };
};

export const createComment = async (
  config: FeedbackServiceConfig,
  input: CreateCommentInput,
  ctx: RequestContext = {}
): Promise<CreateCommentResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx);

  if (!resolved.ok) {
    return resolved;
  }

  if (resolved.board.commentsEnabled === false) {
    return { ok: false, reason: "comments_disabled" };
  }

  if (resolved.feedback.lockedAt) {
    return { ok: false, reason: "feedback_locked" };
  }

  const user = await config.currentUser(ctx);

  if (!user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    "feedback.comment",
    resourceForFeedback(resolved.feedback, resolved.board, resolved.scope.scope),
    { ...ctx, scope: resolved.scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const rateLimit = await checkRateLimit(
    config,
    user,
    "feedback.comment",
    resourceForFeedback(resolved.feedback, resolved.board, resolved.scope.scope),
    ctx
  );

  if (!rateLimit.ok) {
    return rateLimit;
  }

  const comment = await config.repository.createComment({
    feedbackId: resolved.feedback.id,
    body: input.body,
    author: snapshotFor(config, user),
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });

  await config.repository.recordActivity({
    id: eventId(),
    name: "comment.created",
    actor: snapshotFor(config, user),
    resource: { type: "comment", id: comment.id },
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {}),
    after: comment,
    createdAt: comment.createdAt
  });
  const commentNotification = {
    event: "comment.created" as const,
    board: resolved.board,
    feedback: resolved.feedback,
    actor: user,
    comment,
    ctx
  };
  await notify(
    config,
    {
      ...commentNotification,
      recipients: uniqueRecipients([
        ...(await participantRecipients(config, resolved.feedback, resolved.scope, user)),
        ...(await configuredRecipients(config, commentNotification, user))
      ])
    },
    ctx
  );

  return { ok: true, comment: redactCommentForPublic(config, comment) };
};

const moderateFeedbackResource = async (
  config: FeedbackServiceConfig,
  feedback: FeedbackItem,
  board: Board,
  scope: ScopeResolution & { ok: true },
  ctx: RequestContext,
  action: "feedback.moderate" | "feedback.merge" | "feedback.delete"
): Promise<
  | { ok: true; user: CurrentUser }
  | Extract<FeedbackServiceFailure, { reason: "current_user_required" | "permission_denied" }>
> => {
  const user = await requireCurrentUser(config, ctx);

  if (!user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    action,
    resourceForFeedback(feedback, board, scope.scope),
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  return { ok: true, user };
};

const recordFeedbackActivity = async (
  config: FeedbackServiceConfig,
  name: ActivityEventName,
  user: CurrentUser,
  before: FeedbackItem,
  after: FeedbackItem,
  scope: ScopeResolution & { ok: true },
  metadata?: Record<string, unknown>
): Promise<void> => {
  await config.repository.recordActivity({
    id: eventId(),
    name,
    actor: snapshotFor(config, user),
    resource: { type: "feedback", id: after.id },
    ...(scope.scope ? { scope: scope.scope } : {}),
    before,
    after,
    ...(metadata ? { metadata } : {}),
    createdAt: after.updatedAt
  });
};

export const changeFeedbackStatus = async (
  config: FeedbackServiceConfig,
  input: ChangeFeedbackStatusInput,
  ctx: RequestContext = {}
): Promise<ModerateFeedbackResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx, { includeModerated: true });

  if (!resolved.ok) {
    return resolved;
  }

  const status = await config.repository.getStatusById(input.statusId);

  if (!status || status.boardId !== resolved.board.id) {
    return { ok: false, reason: "status_not_found" };
  }

  const allowed = await moderateFeedbackResource(
    config,
    resolved.feedback,
    resolved.board,
    resolved.scope,
    ctx,
    "feedback.moderate"
  );

  if (!allowed.ok) {
    return allowed;
  }

  const nextFeedback = await config.repository.updateFeedback({
    feedbackId: resolved.feedback.id,
    statusId: status.id,
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });

  await recordFeedbackActivity(
    config,
    "feedback.status_changed",
    allowed.user,
    resolved.feedback,
    nextFeedback,
    resolved.scope,
    { statusId: status.id, statusKey: status.key }
  );
  const statusNotification = {
    event: "feedback.status_changed" as const,
    board: resolved.board,
    feedback: nextFeedback,
    actor: allowed.user,
    ctx
  };
  await notify(
    config,
    {
      ...statusNotification,
      recipients: uniqueRecipients([
        ...(await participantRecipients(config, nextFeedback, resolved.scope, allowed.user)),
        ...(await configuredRecipients(config, statusNotification, allowed.user))
      ])
    },
    ctx
  );

  return { ok: true, feedback: nextFeedback };
};

export const moderateFeedback = async (
  config: FeedbackServiceConfig,
  input: ModerateFeedbackInput,
  ctx: RequestContext = {}
): Promise<ModerateFeedbackResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx, { includeModerated: true });

  if (!resolved.ok) {
    return resolved;
  }

  const action = input.action === "delete" ? "feedback.delete" : "feedback.moderate";
  const allowed = await moderateFeedbackResource(
    config,
    resolved.feedback,
    resolved.board,
    resolved.scope,
    ctx,
    action
  );

  if (!allowed.ok) {
    return allowed;
  }

  const lockedAt = input.action === "lock" ? new Date().toISOString() : input.action === "unlock" ? null : undefined;
  const visibility =
    input.action === "hide" ? "hidden" : input.action === "show" ? "visible" : input.action === "delete" ? "deleted" : undefined;
  const nextFeedback = await config.repository.updateFeedback({
    feedbackId: resolved.feedback.id,
    ...(visibility ? { visibility } : {}),
    ...(lockedAt !== undefined ? { lockedAt } : {}),
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });
  const eventName =
    input.action === "delete"
      ? "feedback.deleted"
      : input.action === "lock" || input.action === "unlock"
      ? "feedback.locked"
      : "feedback.hidden";

  await recordFeedbackActivity(config, eventName, allowed.user, resolved.feedback, nextFeedback, resolved.scope, {
    action: input.action
  });

  return { ok: true, feedback: nextFeedback };
};

export const updateFeedbackTriage = async (
  config: FeedbackServiceConfig,
  input: UpdateFeedbackTriageInput,
  ctx: RequestContext = {}
): Promise<UpdateFeedbackTriageResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx, { includeModerated: true });

  if (!resolved.ok) {
    return resolved;
  }

  const allowed = await moderateFeedbackResource(
    config,
    resolved.feedback,
    resolved.board,
    resolved.scope,
    ctx,
    "feedback.moderate"
  );

  if (!allowed.ok) {
    return allowed;
  }

  const nextFeedback = await config.repository.updateFeedback({
    feedbackId: resolved.feedback.id,
    ...(input.priority !== undefined ? { priority: input.priority } : {}),
    ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });

  await recordFeedbackActivity(
    config,
    "feedback.triage_updated",
    allowed.user,
    resolved.feedback,
    nextFeedback,
    resolved.scope,
    {
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.metadata !== undefined ? { metadataKeys: Object.keys(input.metadata) } : {})
    }
  );

  return { ok: true, feedback: nextFeedback };
};

export const markFeedbackDuplicate = async (
  config: FeedbackServiceConfig,
  input: MarkFeedbackDuplicateInput,
  ctx: RequestContext = {}
): Promise<ModerateFeedbackResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx, { includeModerated: true });

  if (!resolved.ok) {
    return resolved;
  }

  const duplicateOf = await config.repository.getFeedbackById(input.duplicateOfId, resolved.scope.scope, {
    includeModerated: true
  });

  if (!duplicateOf) {
    return { ok: false, reason: "merge_target_not_found" };
  }

  if (duplicateOf.boardId !== resolved.board.id) {
    return { ok: false, reason: "merge_target_not_found" };
  }

  const allowed = await moderateFeedbackResource(
    config,
    resolved.feedback,
    resolved.board,
    resolved.scope,
    ctx,
    "feedback.moderate"
  );

  if (!allowed.ok) {
    return allowed;
  }

  const nextFeedback = await config.repository.updateFeedback({
    feedbackId: resolved.feedback.id,
    duplicateOfId: duplicateOf.id,
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });

  await recordFeedbackActivity(config, "feedback.duplicate_marked", allowed.user, resolved.feedback, nextFeedback, resolved.scope, {
    duplicateOfId: duplicateOf.id
  });

  return { ok: true, feedback: nextFeedback };
};

export const mergeFeedback = async (
  config: FeedbackServiceConfig,
  input: MergeFeedbackInput,
  ctx: RequestContext = {}
): Promise<ModerateFeedbackResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx, { includeModerated: true });

  if (!resolved.ok) {
    return resolved;
  }

  const target = await config.repository.getFeedbackById(input.targetFeedbackId, resolved.scope.scope, {
    includeModerated: true
  });

  if (!target) {
    return { ok: false, reason: "merge_target_not_found" };
  }

  if (target.boardId !== resolved.board.id) {
    return { ok: false, reason: "merge_target_not_found" };
  }

  const allowed = await moderateFeedbackResource(
    config,
    resolved.feedback,
    resolved.board,
    resolved.scope,
    ctx,
    "feedback.merge"
  );

  if (!allowed.ok) {
    return allowed;
  }

  const votes = input.votes ?? "leave";
  const comments = input.comments ?? "leave";
  const attachments = input.attachments ?? "leave";

  const movesMergeData = votes !== "leave" || comments !== "leave" || attachments !== "leave";

  if (movesMergeData && !config.repository.mergeFeedbackData) {
    return {
      ok: false,
      reason: "invalid_merge_policy",
      detail: {
        votes,
        comments,
        attachments
      }
    };
  }

  const sourceState = input.sourceState ?? "soft_delete";
  const now = new Date().toISOString();

  if (movesMergeData) {
    await config.repository.mergeFeedbackData?.({
      sourceFeedbackId: resolved.feedback.id,
      targetFeedbackId: target.id,
      ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {}),
      votes,
      comments,
      attachments
    });
  }

  const nextFeedback = await config.repository.updateFeedback({
    feedbackId: resolved.feedback.id,
    mergedIntoId: target.id,
    ...(sourceState === "soft_delete" ? { visibility: "deleted" as const } : {}),
    ...(sourceState === "hide" ? { visibility: "hidden" as const } : {}),
    ...(sourceState === "lock" ? { lockedAt: now } : {}),
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });

  await recordFeedbackActivity(config, "feedback.merged", allowed.user, resolved.feedback, nextFeedback, resolved.scope, {
    targetFeedbackId: target.id,
    sourceState,
    votes,
    comments,
    attachments
  });
  const mergeNotification = {
    event: "feedback.merged" as const,
    board: resolved.board,
    feedback: nextFeedback,
    actor: allowed.user,
    ctx
  };
  await notify(
    config,
    {
      ...mergeNotification,
      recipients: uniqueRecipients([
        ...(await participantRecipients(config, resolved.feedback, resolved.scope, allowed.user)),
        ...(await participantRecipients(config, target, resolved.scope, allowed.user)),
        ...(await configuredRecipients(config, mergeNotification, allowed.user))
      ])
    },
    ctx
  );

  return { ok: true, feedback: nextFeedback };
};

export const setNotificationPreference = async (
  config: FeedbackServiceConfig,
  input: SetNotificationPreferenceInput,
  ctx: RequestContext = {}
): Promise<SetNotificationPreferenceResult> => {
  const user = await requireCurrentUser(config, ctx);

  if (!user) {
    return { ok: false, reason: "current_user_required" };
  }

  const resolved = input.feedbackId
    ? await resolveFeedbackResource(config, input.feedbackId, ctx)
    : null;

  if (resolved && !resolved.ok) {
    return resolved;
  }

  const scope = resolved?.scope ?? (await resolveScope(config.mode, config.scope, ctx));

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const board = resolved?.board ?? (input.boardSlug ? await config.repository.getBoardBySlug(input.boardSlug, scope.scope) : null);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  if (resolved?.feedback && input.boardSlug && board.slug !== input.boardSlug) {
    return { ok: false, reason: "feedback_not_found" };
  }

  const resource: PermissionResource = {
    type: "notification",
    boardId: board.id,
    ...(resolved?.feedback ? { feedbackId: resolved.feedback.id } : {}),
    visibility: board.visibility,
    submissionMode: board.submissionMode,
    ...(scope.scope ? { scope: scope.scope } : {})
  };
  const permission = await evaluatePermission(
    config.permissions,
    user,
    "notification.manage",
    resource,
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const rateLimit = await checkRateLimit(config, user, "notification.manage", resource, ctx);

  if (!rateLimit.ok) {
    return rateLimit;
  }

  const preference = await config.repository.setNotificationPreference({
    userId: user.id,
    channel: input.channel,
    enabled: input.enabled,
    boardId: board.id,
    ...(resolved?.feedback ? { feedbackId: resolved.feedback.id } : {}),
    ...(scope.scope ? { scope: scope.scope } : {})
  });

  await config.repository.recordActivity({
    id: eventId(),
    name: "notification.preference_changed",
    actor: snapshotFor(config, user),
    resource: { type: "notification", id: preference.id },
    ...(scope.scope ? { scope: scope.scope } : {}),
    after: preference,
    createdAt: preference.updatedAt
  });

  return { ok: true, preference };
};

export const listComments = async (
  config: FeedbackServiceConfig,
  input: ListCommentsInput,
  ctx: RequestContext = {}
): Promise<ListCommentsResult> => {
  const resolved = await resolveFeedbackResource(
    config,
    input.feedbackId,
    ctx,
    input.includeModerated ? { includeModerated: true } : {}
  );

  if (!resolved.ok) {
    return resolved;
  }

  const user = await config.currentUser(ctx);
  const permission = await evaluatePermission(
    config.permissions,
    user,
    input.includeModerated ? "comment.moderate" : "feedback.view",
    resourceForFeedback(resolved.feedback, resolved.board, resolved.scope.scope),
    { ...ctx, scope: resolved.scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  return {
    ok: true,
    comments: (await config.repository.listComments({
      feedbackId: resolved.feedback.id,
      ...(input.includeModerated ? { includeModerated: true } : {}),
      ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
    })).map((comment) => (input.includeModerated ? comment : redactCommentForPublic(config, comment)))
  };
};

export const moderateComment = async (
  config: FeedbackServiceConfig,
  input: ModerateCommentInput,
  ctx: RequestContext = {}
): Promise<ModerateCommentResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const comment = await config.repository.getCommentById(input.commentId, scope.scope);

  if (!comment) {
    return { ok: false, reason: "comment_not_found" };
  }

  const feedback = await config.repository.getFeedbackById(comment.feedbackId, scope.scope, {
    includeModerated: true
  });

  if (!feedback) {
    return { ok: false, reason: "feedback_not_found" };
  }

  const board = await config.repository.getBoardById(feedback.boardId, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  const user = await config.currentUser(ctx);

  if (!user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    "comment.moderate",
    resourceForComment(comment, feedback, board, scope.scope),
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const visibility = input.action === "show" ? "visible" : input.action === "hide" ? "hidden" : "deleted";
  const nextComment = await config.repository.updateComment({
    commentId: comment.id,
    visibility,
    ...(scope.scope ? { scope: scope.scope } : {})
  });

  await config.repository.recordActivity({
    id: eventId(),
    name: input.action === "delete" ? "comment.deleted" : "comment.hidden",
    actor: snapshotFor(config, user),
    resource: { type: "comment", id: nextComment.id },
    ...(scope.scope ? { scope: scope.scope } : {}),
    before: comment,
    after: nextComment,
    metadata: { action: input.action },
    createdAt: nextComment.updatedAt
  });

  return { ok: true, comment: nextComment };
};

export const createAttachment = async (
  config: FeedbackServiceConfig,
  input: CreateAttachmentInput,
  ctx: RequestContext = {}
): Promise<CreateAttachmentResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx);

  if (!resolved.ok) {
    return resolved;
  }

  if (resolved.feedback.lockedAt) {
    return { ok: false, reason: "feedback_locked" };
  }

  if (!config.storage) {
    return { ok: false, reason: "storage_adapter_missing" };
  }

  const user = await config.currentUser(ctx);

  if (!user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    "attachment.upload",
    resourceForFeedback(resolved.feedback, resolved.board, resolved.scope.scope),
    { ...ctx, scope: resolved.scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  if (!config.attachments) {
    return {
      ok: false,
      reason: "attachment_validation_failed",
      detail: {
        code: "attachment_validation_missing",
        message: "Attachment validation config is required before uploads are enabled."
      }
    };
  }

  if (!Number.isFinite(input.byteSize) || input.byteSize <= 0) {
    return {
      ok: false,
      reason: "attachment_validation_failed",
      detail: {
        code: "attachment_size_invalid",
        message: "Attachment byte size must be a positive number."
      }
    };
  }

  if (input.byteSize > config.attachments.maxByteSize) {
    return {
      ok: false,
      reason: "attachment_validation_failed",
      detail: {
        code: "attachment_too_large",
        message: `Attachment exceeds the ${config.attachments.maxByteSize} byte limit.`
      }
    };
  }

  if (!contentTypeAllowed(config.attachments.allowedContentTypes, input.contentType)) {
    return {
      ok: false,
      reason: "attachment_validation_failed",
      detail: {
        code: "attachment_content_type_not_allowed",
        message: `Attachment content type '${input.contentType}' is not allowed.`
      }
    };
  }

  const existingAttachments = await config.repository.listAttachments({
    feedbackId: resolved.feedback.id,
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });

  if (existingAttachments.length >= config.attachments.maxPerFeedback) {
    return {
      ok: false,
      reason: "attachment_validation_failed",
      detail: {
        code: "attachment_limit_exceeded",
        message: `Feedback already has the maximum of ${config.attachments.maxPerFeedback} attachment(s).`
      }
    };
  }

  const rateLimit = await checkRateLimit(
    config,
    user,
    "attachment.upload",
    resourceForFeedback(resolved.feedback, resolved.board, resolved.scope.scope),
    ctx
  );

  if (!rateLimit.ok) {
    return rateLimit;
  }

  const upload = await config.storage.createUpload({
    feedbackId: resolved.feedback.id,
    feedback: resolved.feedback,
    board: resolved.board,
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {}),
    fileName: input.fileName,
    contentType: input.contentType,
    byteSize: input.byteSize,
    user,
    ctx
  });
  const attachment = await config.repository.createAttachment({
    feedbackId: resolved.feedback.id,
    fileName: input.fileName,
    contentType: input.contentType,
    byteSize: input.byteSize,
    objectKey: upload.objectKey,
    uploadUrl: upload.uploadUrl,
    uploader: snapshotFor(config, user),
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
  });

  await config.repository.recordActivity({
    id: eventId(),
    name: "attachment.created",
    actor: snapshotFor(config, user),
    resource: { type: "attachment", id: attachment.id },
    ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {}),
    after: attachment,
    createdAt: attachment.createdAt
  });

  return { ok: true, attachment: redactAttachmentForPublic(config, attachment, { includeUrls: true }) };
};

export const listAttachments = async (
  config: FeedbackServiceConfig,
  input: ListAttachmentsInput,
  ctx: RequestContext = {}
): Promise<ListAttachmentsResult> => {
  const resolved = await resolveFeedbackResource(config, input.feedbackId, ctx);

  if (!resolved.ok) {
    return resolved;
  }

  const user = await config.currentUser(ctx);
  const permission = await evaluatePermission(
    config.permissions,
    user,
    "feedback.view",
    resourceForFeedback(resolved.feedback, resolved.board, resolved.scope.scope),
    { ...ctx, scope: resolved.scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  return {
    ok: true,
    attachments: (await config.repository.listAttachments({
      feedbackId: resolved.feedback.id,
      ...(resolved.scope.scope ? { scope: resolved.scope.scope } : {})
    })).map((attachment) => redactAttachmentForPublic(config, attachment))
  };
};

export const getAttachmentAccess = async (
  config: FeedbackServiceConfig,
  input: GetAttachmentAccessInput,
  ctx: RequestContext = {}
): Promise<GetAttachmentAccessResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const attachment = await config.repository.getAttachmentById(input.attachmentId, scope.scope);

  if (!attachment) {
    return { ok: false, reason: "attachment_not_found" };
  }

  const feedback = await config.repository.getFeedbackById(attachment.feedbackId, scope.scope);

  if (!feedback) {
    return { ok: false, reason: "feedback_not_found" };
  }

  const board = await config.repository.getBoardById(feedback.boardId, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  if (!config.storage) {
    return { ok: false, reason: "storage_adapter_missing" };
  }

  const user = await config.currentUser(ctx);
  const permission = await evaluatePermission(
    config.permissions,
    user,
    "attachment.read",
    resourceForAttachment(attachment, feedback, board, scope.scope),
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  const access = await config.storage.getDownloadUrl({
    attachment,
    feedback,
    board,
    ...(scope.scope ? { scope: scope.scope } : {}),
    user,
    ctx
  });

  return {
    ok: true,
    attachment: redactAttachmentForPublic(config, {
      ...attachment,
      accessUrl: access.url
    }, { includeUrls: true })
  };
};

export const deleteAttachment = async (
  config: FeedbackServiceConfig,
  input: DeleteAttachmentInput,
  ctx: RequestContext = {}
): Promise<DeleteAttachmentResult> => {
  const scope = await resolveScope(config.mode, config.scope, ctx);

  if (!scope.ok) {
    return { ok: false, reason: "scope_resolution_failed", detail: scope };
  }

  const attachment = await config.repository.getAttachmentById(input.attachmentId, scope.scope);

  if (!attachment) {
    return { ok: false, reason: "attachment_not_found" };
  }

  const feedback = await config.repository.getFeedbackById(attachment.feedbackId, scope.scope, {
    includeModerated: true
  });

  if (!feedback) {
    return { ok: false, reason: "feedback_not_found" };
  }

  const board = await config.repository.getBoardById(feedback.boardId, scope.scope);

  if (!board) {
    return { ok: false, reason: "board_not_found" };
  }

  if (!config.storage) {
    return { ok: false, reason: "storage_adapter_missing" };
  }

  const user = await config.currentUser(ctx);

  if (!user) {
    return { ok: false, reason: "current_user_required" };
  }

  const permission = await evaluatePermission(
    config.permissions,
    user,
    "attachment.delete",
    resourceForAttachment(attachment, feedback, board, scope.scope),
    { ...ctx, scope: scope.scope }
  );

  if (!permission.allow) {
    return { ok: false, reason: "permission_denied", detail: permission };
  }

  await config.storage.deleteObject({
    attachment,
    feedback,
    board,
    ...(scope.scope ? { scope: scope.scope } : {}),
    ctx
  });

  const deleted = await config.repository.deleteAttachment({
    attachmentId: attachment.id,
    ...(scope.scope ? { scope: scope.scope } : {})
  });

  await config.repository.recordActivity({
    id: eventId(),
    name: "attachment.deleted",
    actor: snapshotFor(config, user),
    resource: { type: "attachment", id: deleted.id },
    ...(scope.scope ? { scope: scope.scope } : {}),
    before: attachment,
    after: deleted,
    createdAt: deleted.updatedAt
  });

  return { ok: true, attachment: deleted };
};
