import type { ScopeRef } from "./scope";
import type { UserSnapshot } from "./users";

export type BoardVisibility = "public" | "authenticated" | "private" | "internal";

export type SubmissionMode = "public_post" | "private_report" | "moderated_post";

export type VotingMode = "upvote_downvote" | "upvote_only" | "disabled";

export type VotePresentation = "supporter_count" | "net_score" | "separate_counts" | "current_user_only";

export type SemanticStatusKey = "under_review" | "planned" | "in_progress" | "shipped" | "closed";

export type StatusVisibility = "public" | "internal";

export type StatusBehaviorFlags = Record<string, boolean>;

export type Board = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  metadata?: Record<string, unknown>;
  visibility: BoardVisibility;
  submissionMode: SubmissionMode;
  votingMode: VotingMode;
  votePresentation: VotePresentation;
  commentsEnabled?: boolean;
  defaultStatusId: string;
  scope?: ScopeRef;
  createdAt: string;
  updatedAt: string;
};

export type Status = {
  id: string;
  boardId: string;
  name: string;
  key: SemanticStatusKey;
  color?: string | null;
  icon?: string | null;
  visibility?: StatusVisibility;
  behavior?: StatusBehaviorFlags;
  position: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FeedbackVisibility = "visible" | "hidden" | "deleted";

export type FeedbackItem = {
  id: string;
  boardId: string;
  statusId: string;
  title: string;
  description?: string | null;
  metadata?: Record<string, unknown>;
  priority?: number | null;
  author?: UserSnapshot;
  scope?: ScopeRef;
  visibility: FeedbackVisibility;
  upvotes: number;
  downvotes: number;
  score: number;
  commentCount: number;
  currentUserVote?: VoteValue | null;
  lockedAt?: string | null;
  duplicateOfId?: string | null;
  mergedIntoId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type VoteValue = 1 | -1;

export type VoteRecord = {
  id: string;
  feedbackId: string;
  voterId: string;
  voter?: UserSnapshot;
  value: VoteValue;
  scope?: ScopeRef;
  createdAt: string;
  updatedAt: string;
};

export type CommentVisibility = "visible" | "hidden" | "deleted";

export type CommentRecord = {
  id: string;
  feedbackId: string;
  body: string;
  author?: UserSnapshot;
  visibility: CommentVisibility;
  scope?: ScopeRef;
  createdAt: string;
  updatedAt: string;
};

export type AttachmentVisibility = "visible" | "deleted";

export type AttachmentRecord = {
  id: string;
  feedbackId: string;
  objectKey: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  uploader?: UserSnapshot;
  visibility: AttachmentVisibility;
  scope?: ScopeRef;
  uploadUrl?: string;
  accessUrl?: string;
  createdAt: string;
  updatedAt: string;
};

export type NotificationPreferenceRecord = {
  id: string;
  userId: string;
  channel: "email";
  enabled: boolean;
  boardId?: string | null;
  feedbackId?: string | null;
  scope?: ScopeRef;
  createdAt: string;
  updatedAt: string;
};

export type CreateFeedbackInput = {
  boardSlug: string;
  title: string;
  description?: string | null;
};

export type ListBoardsInput = Record<string, never>;

export type GetBoardInput = {
  boardSlug: string;
};

export type ListFeedbackInput = {
  boardSlug: string;
  includeModerated?: boolean;
};

export type VoteFeedbackInput = {
  feedbackId: string;
  value: VoteValue | null;
};

export type CreateCommentInput = {
  feedbackId: string;
  body: string;
};

export type ListCommentsInput = {
  feedbackId: string;
  includeModerated?: boolean;
};

export type ModerateCommentAction = "hide" | "show" | "delete";

export type ModerateCommentInput = {
  commentId: string;
  action: ModerateCommentAction;
};

export type CreateAttachmentInput = {
  feedbackId: string;
  fileName: string;
  contentType: string;
  byteSize: number;
};

export type ListAttachmentsInput = {
  feedbackId: string;
};

export type GetAttachmentAccessInput = {
  attachmentId: string;
};

export type DeleteAttachmentInput = {
  attachmentId: string;
};

export type ChangeFeedbackStatusInput = {
  feedbackId: string;
  statusId: string;
};

export type UpdateFeedbackTriageInput = {
  feedbackId: string;
  priority?: number | null;
  metadata?: Record<string, unknown>;
};

export type ModerateFeedbackAction = "hide" | "show" | "lock" | "unlock" | "delete";

export type ModerateFeedbackInput = {
  feedbackId: string;
  action: ModerateFeedbackAction;
};

export type MarkFeedbackDuplicateInput = {
  feedbackId: string;
  duplicateOfId: string;
};

export type MergeSourceState = "soft_delete" | "hide" | "lock" | "leave_visible";

export type MergeDataPolicy = "leave" | "copy" | "move";

export type MergeFeedbackInput = {
  feedbackId: string;
  targetFeedbackId: string;
  sourceState?: MergeSourceState;
  votes?: MergeDataPolicy;
  comments?: MergeDataPolicy;
  attachments?: MergeDataPolicy;
};

export type SetNotificationPreferenceTargetInput =
  | {
      boardSlug: string;
      feedbackId?: undefined;
    }
  | {
      feedbackId: string;
      boardSlug?: string;
    };

export type SetNotificationPreferenceInput = SetNotificationPreferenceTargetInput & {
  channel: NotificationPreferenceRecord["channel"];
  enabled: boolean;
};
