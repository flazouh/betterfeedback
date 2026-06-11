import { Schema } from "effect";
import type {
  AttachmentRecord,
  Board,
  ChangeFeedbackStatusInput,
  CommentRecord,
  CreateAttachmentInput,
  CreateCommentInput,
  CreateFeedbackInput,
  DeleteAttachmentInput,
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
import type {
  CreateAttachmentResult,
  CreateCommentResult,
  CreateFeedbackResult,
  DeleteAttachmentResult,
  FeedbackServiceFailure,
  GetBoardResult,
  GetAttachmentAccessResult,
  ListAttachmentsResult,
  ListBoardsResult,
  ListCommentsResult,
  ListFeedbackResult,
  ModerateCommentResult,
  ModerateFeedbackResult,
  SetNotificationPreferenceResult,
  UpdateFeedbackTriageResult,
  VoteFeedbackResult
} from "./feedback-service";

const MetadataBodySchema = Schema.Record({ key: Schema.String, value: Schema.Unknown });

export const CreateFeedbackBodySchema = Schema.Struct({
  title: Schema.NonEmptyString,
  description: Schema.optional(Schema.NullOr(Schema.String)),
  boardSlug: Schema.optional(Schema.NonEmptyString)
});

export const VoteFeedbackBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  value: Schema.NullOr(Schema.Literal(1, -1))
});

export const CreateCommentBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  body: Schema.NonEmptyString
});

export const CreateAttachmentBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  fileName: Schema.NonEmptyString,
  contentType: Schema.NonEmptyString,
  byteSize: Schema.Number
});

export const DeleteAttachmentBodySchema = Schema.Struct({
  attachmentId: Schema.NonEmptyString
});

export const ChangeFeedbackStatusBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  statusId: Schema.NonEmptyString
});

export const ModerateFeedbackBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  action: Schema.Literal("hide", "show", "lock", "unlock", "delete")
});

export const UpdateFeedbackTriageBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  triage: Schema.Literal(true),
  priority: Schema.optional(Schema.NullOr(Schema.Number)),
  metadata: Schema.optional(MetadataBodySchema)
});

export const ModerateCommentBodySchema = Schema.Struct({
  commentId: Schema.NonEmptyString,
  action: Schema.Literal("hide", "show", "delete")
});

export const MarkFeedbackDuplicateBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  duplicateOfId: Schema.NonEmptyString
});

export const MergeFeedbackBodySchema = Schema.Struct({
  feedbackId: Schema.NonEmptyString,
  targetFeedbackId: Schema.NonEmptyString,
  sourceState: Schema.optional(Schema.Literal("soft_delete", "hide", "lock", "leave_visible")),
  votes: Schema.optional(Schema.Literal("leave", "copy", "move")),
  comments: Schema.optional(Schema.Literal("leave", "copy", "move")),
  attachments: Schema.optional(Schema.Literal("leave", "copy", "move"))
});

export const SetNotificationPreferenceBodySchema = Schema.Struct({
  notificationPreference: Schema.Literal(true),
  feedbackId: Schema.optional(Schema.NonEmptyString),
  channel: Schema.Literal("email"),
  enabled: Schema.Boolean,
  boardSlug: Schema.optional(Schema.NonEmptyString)
});

export type CreateFeedbackBody = Schema.Schema.Type<typeof CreateFeedbackBodySchema>;
export type CreateAttachmentBody = Schema.Schema.Type<typeof CreateAttachmentBodySchema>;
export type DeleteAttachmentBody = Schema.Schema.Type<typeof DeleteAttachmentBodySchema>;
export type ChangeFeedbackStatusBody = Schema.Schema.Type<typeof ChangeFeedbackStatusBodySchema>;
export type ModerateCommentBody = Schema.Schema.Type<typeof ModerateCommentBodySchema>;
export type ModerateFeedbackBody = Schema.Schema.Type<typeof ModerateFeedbackBodySchema>;
export type UpdateFeedbackTriageBody = Schema.Schema.Type<typeof UpdateFeedbackTriageBodySchema>;
export type MarkFeedbackDuplicateBody = Schema.Schema.Type<typeof MarkFeedbackDuplicateBodySchema>;
export type MergeFeedbackBody = Schema.Schema.Type<typeof MergeFeedbackBodySchema>;
export type SetNotificationPreferenceBody = Schema.Schema.Type<typeof SetNotificationPreferenceBodySchema>;

export type BetterFeedbackApiErrorState =
  | "invalid_request"
  | "auth_required"
  | "board_not_found"
  | "feedback_not_found"
  | "comment_not_found"
  | "attachment_not_found"
  | "status_not_found"
  | "merge_target_not_found"
  | "default_status_missing"
  | "permission_denied"
  | "scope_required"
  | "voting_disabled"
  | "comments_disabled"
  | "feedback_locked"
  | "storage_required"
  | "rate_limited"
  | "server_error";

export type BetterFeedbackApiError = {
  ok: false;
  state: BetterFeedbackApiErrorState;
  message: string;
  reason?: string;
  detail?: unknown;
};

export type BetterFeedbackApiSuccess<T> = {
  ok: true;
  data: T;
};

export type BetterFeedbackApiResponse<T> = BetterFeedbackApiSuccess<T> | BetterFeedbackApiError;

export type FeedbackListPayload = {
  feedback: FeedbackItem[];
  statuses?: Status[];
  votesByFeedbackId?: Record<string, VoteRecord[]>;
};

export type BoardListPayload = {
  boards: Board[];
};

export type BoardPayload = {
  board: Board;
};

export type FeedbackCreatePayload = {
  feedback: FeedbackItem;
};

export type FeedbackVotePayload = {
  feedback: FeedbackItem;
};

export type FeedbackCommentPayload = {
  comment: CommentRecord;
};

export type FeedbackCommentsPayload = {
  comments: CommentRecord[];
};

export type FeedbackAttachmentPayload = {
  attachment: AttachmentRecord;
};

export type FeedbackAttachmentsPayload = {
  attachments: AttachmentRecord[];
};

export type FeedbackModerationPayload = {
  feedback: FeedbackItem;
};

export type NotificationPreferencePayload = {
  preference: NotificationPreferenceRecord;
};

export const createInvalidRequest = (detail?: unknown): BetterFeedbackApiError => ({
  ok: false,
  state: "invalid_request",
  message: "The request body is not valid BetterFeedback input.",
  ...(detail !== undefined ? { detail } : {})
});

export const createServerError = (detail?: unknown): BetterFeedbackApiError => ({
  ok: false,
  state: "server_error",
  message: "BetterFeedback hit an unexpected server error.",
  reason: "unexpected_exception",
  ...(detail !== undefined ? { detail } : {})
});

export const createAuthRequired = (): BetterFeedbackApiError => ({
  ok: false,
  state: "auth_required",
  message: "Sign in before using BetterFeedback."
});

const messageForFailure = (failure: FeedbackServiceFailure): string => {
  switch (failure.reason) {
    case "board_not_found":
      return "The requested feedback board was not found.";
    case "feedback_not_found":
      return "The requested feedback item was not found.";
    case "comment_not_found":
      return "The requested comment was not found.";
    case "attachment_not_found":
      return "The requested attachment was not found.";
    case "default_status_missing":
      return "The requested feedback board is missing its default status.";
    case "status_not_found":
      return "The requested feedback status was not found.";
    case "merge_target_not_found":
      return "The requested merge or duplicate target was not found.";
    case "invalid_merge_policy":
      return "This BetterFeedback merge policy is not supported by the current repository adapter.";
    case "current_user_required":
      return "Sign in before using BetterFeedback.";
    case "permission_denied":
      return "You do not have permission to perform this BetterFeedback action.";
    case "scope_resolution_failed":
      return "BetterFeedback could not resolve the active scope.";
    case "voting_disabled":
      return "Voting is disabled for this feedback board.";
    case "comments_disabled":
      return "Comments are disabled for this feedback board.";
    case "feedback_locked":
      return "This feedback item is locked.";
    case "storage_adapter_missing":
      return "BetterFeedback storage is not configured for attachments.";
    case "attachment_validation_failed":
      return failure.detail.message;
    case "rate_limited":
      return "Too many BetterFeedback requests. Try again later.";
  }
};

export const mapFeedbackFailure = (failure: FeedbackServiceFailure): BetterFeedbackApiError => {
  if (failure.reason === "scope_resolution_failed") {
    const error: BetterFeedbackApiError = {
      ok: false,
      state: "scope_required",
      message: messageForFailure(failure),
      detail: failure.detail
    };

    if (!failure.detail.ok) {
      error.reason = failure.detail.reason;
    }

    return error;
  }

  if (failure.reason === "permission_denied") {
    const error: BetterFeedbackApiError = {
      ok: false,
      state: "permission_denied",
      message: messageForFailure(failure),
      detail: failure.detail
    };

    if (!failure.detail.allow) {
      error.reason = failure.detail.reason;
    }

    return error;
  }

  if (failure.reason === "current_user_required") {
    return {
      ok: false,
      state: "auth_required",
      message: messageForFailure(failure)
    };
  }

  if (failure.reason === "invalid_merge_policy") {
    return {
      ok: false,
      state: "invalid_request",
      message: messageForFailure(failure),
      detail: failure.detail
    };
  }

  if (failure.reason === "attachment_validation_failed") {
    return {
      ok: false,
      state: "invalid_request",
      message: messageForFailure(failure),
      detail: failure.detail
    };
  }

  if (failure.reason === "storage_adapter_missing") {
    return {
      ok: false,
      state: "storage_required",
      message: messageForFailure(failure)
    };
  }

  if (failure.reason === "rate_limited") {
    return {
      ok: false,
      state: "rate_limited",
      message: messageForFailure(failure),
      ...(failure.detail.reason ? { reason: failure.detail.reason } : {}),
      detail: failure.detail
    };
  }

  return {
    ok: false,
    state: failure.reason,
    message: messageForFailure(failure)
  };
};

export const mapCreateFeedbackResult = (
  result: CreateFeedbackResult
): BetterFeedbackApiResponse<FeedbackCreatePayload> =>
  result.ok ? { ok: true, data: { feedback: result.feedback } } : mapFeedbackFailure(result);

export const mapListFeedbackResult = (
  result: ListFeedbackResult
): BetterFeedbackApiResponse<FeedbackListPayload> =>
  result.ok
    ? {
        ok: true,
        data: {
          feedback: result.feedback,
          ...(result.statuses ? { statuses: result.statuses } : {}),
          ...(result.votesByFeedbackId ? { votesByFeedbackId: result.votesByFeedbackId } : {})
        }
      }
    : mapFeedbackFailure(result);

export const mapListBoardsResult = (
  result: ListBoardsResult
): BetterFeedbackApiResponse<BoardListPayload> =>
  result.ok ? { ok: true, data: { boards: result.boards } } : mapFeedbackFailure(result);

export const mapGetBoardResult = (
  result: GetBoardResult
): BetterFeedbackApiResponse<BoardPayload> =>
  result.ok ? { ok: true, data: { board: result.board } } : mapFeedbackFailure(result);

export const mapVoteFeedbackResult = (
  result: VoteFeedbackResult
): BetterFeedbackApiResponse<FeedbackVotePayload> =>
  result.ok ? { ok: true, data: { feedback: result.feedback } } : mapFeedbackFailure(result);

export const mapCreateCommentResult = (
  result: CreateCommentResult
): BetterFeedbackApiResponse<FeedbackCommentPayload> =>
  result.ok ? { ok: true, data: { comment: result.comment } } : mapFeedbackFailure(result);

export const mapModerateCommentResult = (
  result: ModerateCommentResult
): BetterFeedbackApiResponse<FeedbackCommentPayload> =>
  result.ok ? { ok: true, data: { comment: result.comment } } : mapFeedbackFailure(result);

export const mapCreateAttachmentResult = (
  result: CreateAttachmentResult
): BetterFeedbackApiResponse<FeedbackAttachmentPayload> =>
  result.ok ? { ok: true, data: { attachment: result.attachment } } : mapFeedbackFailure(result);

export const mapListCommentsResult = (
  result: ListCommentsResult
): BetterFeedbackApiResponse<FeedbackCommentsPayload> =>
  result.ok ? { ok: true, data: { comments: result.comments } } : mapFeedbackFailure(result);

export const mapListAttachmentsResult = (
  result: ListAttachmentsResult
): BetterFeedbackApiResponse<FeedbackAttachmentsPayload> =>
  result.ok ? { ok: true, data: { attachments: result.attachments } } : mapFeedbackFailure(result);

export const mapGetAttachmentAccessResult = (
  result: GetAttachmentAccessResult
): BetterFeedbackApiResponse<FeedbackAttachmentPayload> =>
  result.ok ? { ok: true, data: { attachment: result.attachment } } : mapFeedbackFailure(result);

export const mapDeleteAttachmentResult = (
  result: DeleteAttachmentResult
): BetterFeedbackApiResponse<FeedbackAttachmentPayload> =>
  result.ok ? { ok: true, data: { attachment: result.attachment } } : mapFeedbackFailure(result);

export const mapModerateFeedbackResult = (
  result: ModerateFeedbackResult
): BetterFeedbackApiResponse<FeedbackModerationPayload> =>
  result.ok ? { ok: true, data: { feedback: result.feedback } } : mapFeedbackFailure(result);

export const mapUpdateFeedbackTriageResult = (
  result: UpdateFeedbackTriageResult
): BetterFeedbackApiResponse<FeedbackModerationPayload> =>
  result.ok ? { ok: true, data: { feedback: result.feedback } } : mapFeedbackFailure(result);

export const mapSetNotificationPreferenceResult = (
  result: SetNotificationPreferenceResult
): BetterFeedbackApiResponse<NotificationPreferencePayload> =>
  result.ok ? { ok: true, data: { preference: result.preference } } : mapFeedbackFailure(result);

export const decodeCreateFeedbackInput = (
  value: unknown,
  fallbackBoardSlug: string
): CreateFeedbackInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(CreateFeedbackBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return {
    title: decoded.right.title,
    boardSlug: decoded.right.boardSlug ?? fallbackBoardSlug,
    ...(decoded.right.description !== undefined ? { description: decoded.right.description } : {})
  };
};

export const createListFeedbackInput = (boardSlug: string, includeModerated = false): ListFeedbackInput => ({
  boardSlug,
  ...(includeModerated ? { includeModerated: true } : {})
});

export const createListBoardsInput = (): ListBoardsInput => ({});

export const createGetBoardInput = (boardSlug: string): GetBoardInput => ({ boardSlug });

export const decodeVoteFeedbackInput = (value: unknown): VoteFeedbackInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(VoteFeedbackBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const decodeCreateCommentInput = (value: unknown): CreateCommentInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(CreateCommentBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const decodeCreateAttachmentInput = (value: unknown): CreateAttachmentInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(CreateAttachmentBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const createListCommentsInput = (feedbackId: string, includeModerated = false): ListCommentsInput => ({
  feedbackId,
  ...(includeModerated ? { includeModerated: true } : {})
});

export const createListAttachmentsInput = (feedbackId: string): ListAttachmentsInput => ({ feedbackId });

export const createGetAttachmentAccessInput = (attachmentId: string): GetAttachmentAccessInput => ({ attachmentId });

export const createDeleteAttachmentInput = (attachmentId: string): DeleteAttachmentInput => ({ attachmentId });

export const decodeDeleteAttachmentInput = (value: unknown): DeleteAttachmentInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(DeleteAttachmentBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const decodeChangeFeedbackStatusInput = (
  value: unknown
): ChangeFeedbackStatusInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(ChangeFeedbackStatusBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const decodeModerateFeedbackInput = (value: unknown): ModerateFeedbackInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(ModerateFeedbackBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const decodeUpdateFeedbackTriageInput = (
  value: unknown
): UpdateFeedbackTriageInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(UpdateFeedbackTriageBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return {
    feedbackId: decoded.right.feedbackId,
    ...(decoded.right.priority !== undefined ? { priority: decoded.right.priority } : {}),
    ...(decoded.right.metadata !== undefined ? { metadata: decoded.right.metadata } : {})
  };
};

export const decodeModerateCommentInput = (value: unknown): ModerateCommentInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(ModerateCommentBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const decodeMarkFeedbackDuplicateInput = (
  value: unknown
): MarkFeedbackDuplicateInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(MarkFeedbackDuplicateBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return decoded.right;
};

export const decodeMergeFeedbackInput = (value: unknown): MergeFeedbackInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(MergeFeedbackBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  return {
    feedbackId: decoded.right.feedbackId,
    targetFeedbackId: decoded.right.targetFeedbackId,
    ...(decoded.right.sourceState !== undefined ? { sourceState: decoded.right.sourceState } : {}),
    ...(decoded.right.votes !== undefined ? { votes: decoded.right.votes } : {}),
    ...(decoded.right.comments !== undefined ? { comments: decoded.right.comments } : {}),
    ...(decoded.right.attachments !== undefined ? { attachments: decoded.right.attachments } : {})
  };
};

export const decodeSetNotificationPreferenceInput = (
  value: unknown,
  fallbackBoardSlug: string
): SetNotificationPreferenceInput | BetterFeedbackApiError => {
  const decoded = Schema.decodeUnknownEither(SetNotificationPreferenceBodySchema)(value);

  if (decoded._tag === "Left") {
    return createInvalidRequest(String(decoded.left));
  }

  const boardSlug = decoded.right.boardSlug ?? (decoded.right.feedbackId ? undefined : fallbackBoardSlug);

  return {
    ...(boardSlug ? { boardSlug } : {}),
    channel: decoded.right.channel,
    enabled: decoded.right.enabled,
    ...(decoded.right.feedbackId ? { feedbackId: decoded.right.feedbackId } : {})
  };
};
