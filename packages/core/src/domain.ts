import type { ScopeRef } from "./scope";
import type { UserSnapshot } from "./users";

export type BoardVisibility = "public" | "authenticated" | "private" | "internal";

export type SubmissionMode = "public_post" | "private_report" | "moderated_post";

export type VotingMode = "upvote_downvote" | "upvote_only" | "disabled";

export type SemanticStatusKey = "new" | "planned" | "in_progress" | "done" | "closed";

export type Board = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  visibility: BoardVisibility;
  submissionMode: SubmissionMode;
  votingMode: VotingMode;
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

export type CreateFeedbackInput = {
  boardSlug: string;
  title: string;
  description?: string | null;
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
};

export type ChangeFeedbackStatusInput = {
  feedbackId: string;
  statusId: string;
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

export type MergeFeedbackInput = {
  feedbackId: string;
  targetFeedbackId: string;
};
