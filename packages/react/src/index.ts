export type {
  BetterFeedbackClient,
  BetterFeedbackAttachmentRequest,
  BetterFeedbackClientOptions,
  BetterFeedbackCommentModerationRequest,
  BetterFeedbackCommentRequest,
  BetterFeedbackCreateRequest,
  BetterFeedbackDuplicateRequest,
  BetterFeedbackFetch,
  BetterFeedbackMergeRequest,
  BetterFeedbackModerationRequest,
  BetterFeedbackNotificationPreferenceRequest,
  BetterFeedbackNotificationPreferenceTargetRequest,
  BetterFeedbackStatusRequest,
  BetterFeedbackTriageRequest,
  BetterFeedbackVoteRequest,
  FeedbackVisibilityDisplay,
  FeedbackErrorDisplay,
  FeedbackSubmitState,
  AdminUserSnapshotDisplay,
  MergePolicyOption,
  VotePresentationDisplay
} from "./client";
export {
  createBetterFeedbackClient,
  formatAdminUserSnapshot,
  formatFeedbackError,
  formatFeedbackVisibility,
  formatVotePresentation,
  getFeedbackSubmitState,
  supportedMergePolicyOptions,
  sortFeedbackForDisplay
} from "./client";
export type { FeedbackWidgetProps } from "./components";
export { FeedbackWidget } from "./components";
export type { UseBetterFeedbackOptions, UseBetterFeedbackState } from "./hooks";
export { useBetterFeedback } from "./hooks";

export type BetterFeedbackReactClient = {
  surface: "headless-react";
  includes: readonly ["client", "hook", "starter-widget"];
};

export const betterFeedbackReact: BetterFeedbackReactClient = {
  surface: "headless-react",
  includes: ["client", "hook", "starter-widget"]
};
