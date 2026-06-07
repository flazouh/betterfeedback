import type { ActivityEvent } from "./events";
import type { AttachmentRecord, Board, CommentRecord, FeedbackItem, Status, VoteRecord, VoteValue } from "./domain";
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

export type VoteListQuery = {
  feedbackId: string;
  scope?: ScopeRef;
};

export type AttachmentCreateRecord = {
  feedbackId: string;
  objectKey: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  uploader?: AttachmentRecord["uploader"];
  uploadUrl?: string;
  scope?: ScopeRef;
};

export type AttachmentListQuery = {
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
  listVotes(query: VoteListQuery): Promise<VoteRecord[]>;
  createComment(input: CommentCreateRecord): Promise<CommentRecord>;
  listComments(query: CommentListQuery): Promise<CommentRecord[]>;
  createAttachment(input: AttachmentCreateRecord): Promise<AttachmentRecord>;
  listAttachments(query: AttachmentListQuery): Promise<AttachmentRecord[]>;
  getAttachmentById(id: string, scope?: ScopeRef | null): Promise<AttachmentRecord | null>;
  recordActivity(event: ActivityEvent): Promise<void>;
};

export type BetterFeedbackData = {
  boards: Board[];
  statuses: Status[];
  feedback: FeedbackItem[];
  votes: VoteRecord[];
  comments: CommentRecord[];
  attachments: AttachmentRecord[];
  activity: ActivityEvent[];
};
