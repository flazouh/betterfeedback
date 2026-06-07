export type { CurrentUserAdapter, BetterFeedbackAdapters, EventSink, NotificationAdapter, RateLimitAdapter, StorageAdapter } from "./adapters";
export type { BetterFeedbackConfig, PrivacyConfig } from "./config";
export { ScopeModeSchema, validateScopeMode } from "./config";
export type { RequestContext } from "./context";
export type {
  Board,
  BoardVisibility,
  ChangeFeedbackStatusInput,
  CommentRecord,
  CommentVisibility,
  CreateCommentInput,
  CreateFeedbackInput,
  FeedbackItem,
  FeedbackVisibility,
  ListFeedbackInput,
  ListCommentsInput,
  MarkFeedbackDuplicateInput,
  MergeFeedbackInput,
  ModerateFeedbackAction,
  ModerateFeedbackInput,
  SemanticStatusKey,
  Status,
  SubmissionMode,
  VoteFeedbackInput,
  VoteRecord,
  VoteValue,
  VotingMode
} from "./domain";
export type { ActivityEvent, ActivityEventName, ActivityResourceRef } from "./events";
export type {
  CreateFeedbackResult,
  CreateCommentResult,
  FeedbackServiceConfig,
  FeedbackServiceFailure,
  ListCommentsResult,
  ListFeedbackResult,
  ModerateFeedbackResult,
  VoteFeedbackResult
} from "./feedback-service";
export {
  changeFeedbackStatus,
  createComment,
  createFeedback,
  listComments,
  listFeedback,
  markFeedbackDuplicate,
  mergeFeedback,
  moderateFeedback,
  voteFeedback
} from "./feedback-service";
export type {
  BetterFeedbackApiError,
  BetterFeedbackApiErrorState,
  BetterFeedbackApiResponse,
  BetterFeedbackApiSuccess,
  CreateFeedbackBody,
  ChangeFeedbackStatusBody,
  FeedbackCommentPayload,
  FeedbackCommentsPayload,
  FeedbackCreatePayload,
  FeedbackListPayload,
  FeedbackModerationPayload,
  MarkFeedbackDuplicateBody,
  MergeFeedbackBody,
  ModerateFeedbackBody,
  FeedbackVotePayload
} from "./http";
export {
  ChangeFeedbackStatusBodySchema,
  CreateFeedbackBodySchema,
  CreateCommentBodySchema,
  MarkFeedbackDuplicateBodySchema,
  MergeFeedbackBodySchema,
  ModerateFeedbackBodySchema,
  VoteFeedbackBodySchema,
  createAuthRequired,
  createInvalidRequest,
  createListFeedbackInput,
  createListCommentsInput,
  decodeCreateCommentInput,
  decodeCreateFeedbackInput,
  decodeChangeFeedbackStatusInput,
  decodeMarkFeedbackDuplicateInput,
  decodeMergeFeedbackInput,
  decodeModerateFeedbackInput,
  decodeVoteFeedbackInput,
  mapModerateFeedbackResult,
  mapCreateFeedbackResult,
  mapCreateCommentResult,
  mapFeedbackFailure,
  mapListCommentsResult,
  mapListFeedbackResult,
  mapVoteFeedbackResult
} from "./http";
export { createDefaultBetterFeedbackData, InMemoryBetterFeedbackRepository } from "./memory-repository";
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
  CommentCreateRecord,
  CommentListQuery,
  FeedbackCreateRecord,
  FeedbackListQuery,
  VoteSetRecord
} from "./repository";
export type { ScopeMode, ScopeRef, ScopeResolution, ScopeResolver, ScopeType } from "./scope";
export { resolveScope } from "./scope";
export type { CurrentUser, UserSnapshot } from "./users";
export { snapshotUser } from "./users";
export { createStaticPermissionAdapter, createStaticScopeResolver, createStaticUserAdapter } from "./testing";

export type BetterFeedbackPackage = {
  name: "@betterfeedback/core";
  role: "domain-contracts";
};

export const betterFeedbackCore: BetterFeedbackPackage = {
  name: "@betterfeedback/core",
  role: "domain-contracts"
};
