export type {
  CurrentUserAdapter,
  BetterFeedbackAdapters,
  EventSink,
  NotificationAdapter,
  NotificationChannel,
  NotificationPreferenceAdapter,
  NotificationPreferenceDecision,
  NotificationPreferenceRequest,
  NotificationRecipientAdapter,
  NotificationRecipient,
  NotificationRecipientRequest,
  NotificationRequest,
  NotificationResult,
  RateLimitAdapter,
  RateLimitDecision,
  RateLimitRequest,
  StorageAdapter
} from "./adapters";
export type { StorageAccessRequest, StorageAccessResult, StorageUploadRequest, StorageUploadResult } from "./adapters";
export type { AttachmentValidationConfig, BetterFeedbackConfig, PrivacyConfig } from "./config";
export { ScopeModeSchema, validateScopeMode } from "./config";
export type { RequestContext } from "./context";
export type {
  Board,
  BoardVisibility,
  AttachmentRecord,
  AttachmentVisibility,
  ChangeFeedbackStatusInput,
  CommentRecord,
  CommentVisibility,
  CreateAttachmentInput,
  CreateCommentInput,
  CreateFeedbackInput,
  DeleteAttachmentInput,
  GetBoardInput,
  GetAttachmentAccessInput,
  FeedbackItem,
  FeedbackVisibility,
  ListAttachmentsInput,
  ListBoardsInput,
  ListFeedbackInput,
  ListCommentsInput,
  MarkFeedbackDuplicateInput,
  MergeDataPolicy,
  MergeFeedbackInput,
  ModerateCommentAction,
  ModerateCommentInput,
  MergeSourceState,
  ModerateFeedbackAction,
  ModerateFeedbackInput,
  NotificationPreferenceRecord,
  SemanticStatusKey,
  SetNotificationPreferenceInput,
  SetNotificationPreferenceTargetInput,
  Status,
  SubmissionMode,
  UpdateFeedbackTriageInput,
  VotePresentation,
  VoteFeedbackInput,
  VoteRecord,
  VoteValue,
  VotingMode
} from "./domain";
export type { ActivityEvent, ActivityEventName, ActivityResourceRef } from "./events";
export type {
  CreateFeedbackResult,
  CreateAttachmentResult,
  CreateCommentResult,
  DeleteAttachmentResult,
  FeedbackServiceConfig,
  FeedbackServiceFailure,
  GetAttachmentAccessResult,
  GetBoardResult,
  ListAttachmentsResult,
  ListBoardsResult,
  ListCommentsResult,
  ListFeedbackResult,
  ModerateCommentResult,
  ModerateFeedbackResult,
  RunBetterFeedbackExportInput,
  RunBetterFeedbackExportResult,
  RunBetterFeedbackImportDryRunInput,
  RunBetterFeedbackImportDryRunResult,
  SetNotificationPreferenceResult,
  UpdateFeedbackTriageResult,
  VoteFeedbackResult
} from "./feedback-service";
export {
  createAttachment,
  changeFeedbackStatus,
  createComment,
  createFeedback,
  deleteAttachment,
  getBoard,
  getAttachmentAccess,
  listAttachments,
  listBoards,
  listComments,
  listFeedback,
  markFeedbackDuplicate,
  mergeFeedback,
  moderateComment,
  moderateFeedback,
  runBetterFeedbackExport,
  runBetterFeedbackImportDryRun,
  setNotificationPreference,
  updateFeedbackTriage,
  voteFeedback
} from "./feedback-service";
export type {
  BetterFeedbackApiError,
  BetterFeedbackApiErrorState,
  BetterFeedbackApiResponse,
  BetterFeedbackApiSuccess,
  BoardListPayload,
  BoardPayload,
  CreateAttachmentBody,
  DeleteAttachmentBody,
  CreateFeedbackBody,
  ChangeFeedbackStatusBody,
  FeedbackAttachmentPayload,
  FeedbackAttachmentsPayload,
  FeedbackCommentPayload,
  FeedbackCommentsPayload,
  FeedbackCreatePayload,
  FeedbackListPayload,
  FeedbackModerationPayload,
  MarkFeedbackDuplicateBody,
  MergeFeedbackBody,
  ModerateCommentBody,
  ModerateFeedbackBody,
  NotificationPreferencePayload,
  SetNotificationPreferenceBody,
  UpdateFeedbackTriageBody,
  FeedbackVotePayload
} from "./http";
export {
  ChangeFeedbackStatusBodySchema,
  CreateAttachmentBodySchema,
  DeleteAttachmentBodySchema,
  CreateFeedbackBodySchema,
  CreateCommentBodySchema,
  MarkFeedbackDuplicateBodySchema,
  MergeFeedbackBodySchema,
  ModerateCommentBodySchema,
  ModerateFeedbackBodySchema,
  SetNotificationPreferenceBodySchema,
  UpdateFeedbackTriageBodySchema,
  VoteFeedbackBodySchema,
  createDeleteAttachmentInput,
  createGetAttachmentAccessInput,
  createGetBoardInput,
  createAuthRequired,
  createInvalidRequest,
  createServerError,
  createListBoardsInput,
  createListAttachmentsInput,
  createListFeedbackInput,
  createListCommentsInput,
  decodeCreateAttachmentInput,
  decodeCreateCommentInput,
  decodeCreateFeedbackInput,
  decodeDeleteAttachmentInput,
  decodeChangeFeedbackStatusInput,
  decodeMarkFeedbackDuplicateInput,
  decodeMergeFeedbackInput,
  decodeModerateCommentInput,
  decodeModerateFeedbackInput,
  decodeSetNotificationPreferenceInput,
  decodeUpdateFeedbackTriageInput,
  decodeVoteFeedbackInput,
  mapCreateAttachmentResult,
  mapDeleteAttachmentResult,
  mapModerateFeedbackResult,
  mapSetNotificationPreferenceResult,
  mapUpdateFeedbackTriageResult,
  mapCreateFeedbackResult,
  mapGetBoardResult,
  mapCreateCommentResult,
  mapFeedbackFailure,
  mapGetAttachmentAccessResult,
  mapListBoardsResult,
  mapListAttachmentsResult,
  mapListCommentsResult,
  mapListFeedbackResult,
  mapModerateCommentResult,
  mapVoteFeedbackResult
} from "./http";
export type {
  BetterFeedbackExportPayload,
  CsvFeedbackImportRow,
  CsvImportDryRunIssue,
  CsvImportDryRunReport,
  ExportBetterFeedbackDataOptions,
  BetterFeedbackImportPlan,
  ImportApplyPlanCounts,
  ImportDryRunIssue,
  ImportDryRunReport,
  PlanBetterFeedbackImportOptions
} from "./import-export";
export {
  dryRunImportBetterFeedbackCsv,
  dryRunImportBetterFeedbackData,
  exportBetterFeedbackData,
  planBetterFeedbackImport
} from "./import-export";
export { createDefaultBetterFeedbackData, InMemoryBetterFeedbackRepository } from "./memory-repository";
export type {
  NotificationPreferenceTokenApplyOptions,
  NotificationPreferenceTokenApplyResult,
  NotificationPreferenceTokenPayload,
  VerifyNotificationPreferenceTokenResult
} from "./notifications";
export {
  createNotificationPreferenceInputFromToken,
  createRepositoryNotificationPreferenceAdapter,
  signNotificationPreferenceToken,
  verifyNotificationPreferenceToken
} from "./notifications";
export type {
  PermissionAction,
  PermissionAdapter,
  PermissionContext,
  PermissionDecision,
  PermissionEvaluation,
  PermissionResource
} from "./permissions";
export { evaluatePermission } from "./permissions";
export type {
  BetterFeedbackData,
  BetterFeedbackRepository,
  AttachmentCreateRecord,
  AttachmentDeleteRecord,
  AttachmentListQuery,
  BoardListQuery,
  CommentCreateRecord,
  CommentListQuery,
  CommentUpdateRecord,
  FeedbackCreateRecord,
  FeedbackListQuery,
  FeedbackMergeDataRecord,
  NotificationPreferenceListQuery,
  NotificationPreferenceQuery,
  NotificationPreferenceSetRecord,
  VoteListQuery,
  VoteSetRecord
} from "./repository";
export type { ScopeMode, ScopeRef, ScopeResolution, ScopeResolver, ScopeType } from "./scope";
export { resolveScope } from "./scope";
export type { CurrentUser, UserSnapshot, UserSnapshotField } from "./users";
export { redactUserSnapshot, snapshotUser } from "./users";
export type { AnonymizeBetterFeedbackUserOptions } from "./privacy";
export { anonymizeBetterFeedbackUser } from "./privacy";
export { createStaticPermissionAdapter, createStaticScopeResolver, createStaticUserAdapter } from "./testing";

export type BetterFeedbackPackage = {
  name: "@betterfeedback/core";
  role: "domain-contracts";
};

export const betterFeedbackCore: BetterFeedbackPackage = {
  name: "@betterfeedback/core",
  role: "domain-contracts"
};
