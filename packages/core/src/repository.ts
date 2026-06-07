import type { ActivityEvent } from "./events";
import type { Board, CommentRecord, FeedbackItem, Status, VoteRecord, VoteValue } from "./domain";
import type { ScopeRef } from "./scope";

export type FeedbackCreateRecord = {
  boardId: string;
  statusId: string;
  title: string;
  description?: string | null;
  author?: FeedbackItem["author"];
  scope?: ScopeRef;
};

export type FeedbackListQuery = {
  boardId: string;
  voterId?: string;
  scope?: ScopeRef;
  includeModerated?: boolean;
};

export type VoteSetRecord = {
  feedbackId: string;
  voterId: string;
  value: VoteValue | null;
  voter?: VoteRecord["voter"];
  scope?: ScopeRef;
};

export type CommentCreateRecord = {
  feedbackId: string;
  body: string;
  author?: CommentRecord["author"];
  scope?: ScopeRef;
};

export type CommentListQuery = {
  feedbackId: string;
  scope?: ScopeRef;
};

export type FeedbackUpdateRecord = {
  feedbackId: string;
  scope?: ScopeRef;
  statusId?: string;
  visibility?: FeedbackItem["visibility"];
  lockedAt?: string | null;
  duplicateOfId?: string | null;
  mergedIntoId?: string | null;
};

export type BetterFeedbackRepository = {
  getBoardBySlug(slug: string, scope?: ScopeRef | null): Promise<Board | null>;
  getBoardById(id: string, scope?: ScopeRef | null): Promise<Board | null>;
  getDefaultStatus(boardId: string): Promise<Status | null>;
  getStatusById(id: string): Promise<Status | null>;
  getFeedbackById(id: string, scope?: ScopeRef | null): Promise<FeedbackItem | null>;
  createFeedback(input: FeedbackCreateRecord): Promise<FeedbackItem>;
  listFeedback(query: FeedbackListQuery): Promise<FeedbackItem[]>;
  updateFeedback(input: FeedbackUpdateRecord): Promise<FeedbackItem>;
  setVote(input: VoteSetRecord): Promise<FeedbackItem>;
  createComment(input: CommentCreateRecord): Promise<CommentRecord>;
  listComments(query: CommentListQuery): Promise<CommentRecord[]>;
  recordActivity(event: ActivityEvent): Promise<void>;
};

export type BetterFeedbackData = {
  boards: Board[];
  statuses: Status[];
  feedback: FeedbackItem[];
  votes: VoteRecord[];
  comments: CommentRecord[];
  activity: ActivityEvent[];
};
