import type { ActivityEvent } from "./events";
import type {
  AttachmentRecord,
  Board,
  CommentRecord,
  FeedbackItem,
  MergeDataPolicy,
  NotificationPreferenceRecord,
  Status,
  VoteRecord,
  VoteValue
} from "./domain";
import type { ScopeRef } from "./scope";

export type FeedbackCreateRecord = {
  boardId: string;
  statusId: string;
  title: string;
  description?: string | null;
  metadata?: FeedbackItem["metadata"];
  priority?: FeedbackItem["priority"];
  author?: FeedbackItem["author"];
  visibility?: FeedbackItem["visibility"];
  scope?: ScopeRef;
};

export type FeedbackListQuery = {
  boardId: string;
  voterId?: string;
  scope?: ScopeRef;
  includeModerated?: boolean;
};

export type FeedbackGetOptions = {
  includeModerated?: boolean;
};

export type BoardListQuery = {
  scope?: ScopeRef;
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
  includeModerated?: boolean;
  scope?: ScopeRef;
};

export type CommentUpdateRecord = {
  commentId: string;
  visibility?: CommentRecord["visibility"];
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

export type AttachmentDeleteRecord = {
  attachmentId: string;
  scope?: ScopeRef;
};

export type NotificationPreferenceSetRecord = {
  userId: string;
  channel: NotificationPreferenceRecord["channel"];
  enabled: boolean;
  boardId?: string | null;
  feedbackId?: string | null;
  scope?: ScopeRef;
};

export type NotificationPreferenceQuery = {
  userId: string;
  channel: NotificationPreferenceRecord["channel"];
  boardId?: string | null;
  feedbackId?: string | null;
  scope?: ScopeRef;
};

export type NotificationPreferenceListQuery = {
  userId?: string;
  boardId?: string | null;
  feedbackId?: string | null;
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
  metadata?: FeedbackItem["metadata"];
  priority?: FeedbackItem["priority"];
};

export type FeedbackMergeDataRecord = {
  sourceFeedbackId: string;
  targetFeedbackId: string;
  scope?: ScopeRef;
  votes: MergeDataPolicy;
  comments: MergeDataPolicy;
  attachments: MergeDataPolicy;
};

export type BetterFeedbackRepository = {
  listBoards(query?: BoardListQuery): Promise<Board[]>;
  getBoardBySlug(slug: string, scope?: ScopeRef | null): Promise<Board | null>;
  getBoardById(id: string, scope?: ScopeRef | null): Promise<Board | null>;
  getDefaultStatus(boardId: string): Promise<Status | null>;
  getStatusById(id: string): Promise<Status | null>;
  listStatusesByBoard(boardId: string): Promise<Status[]>;
  getFeedbackById(id: string, scope?: ScopeRef | null, options?: FeedbackGetOptions): Promise<FeedbackItem | null>;
  createFeedback(input: FeedbackCreateRecord): Promise<FeedbackItem>;
  listFeedback(query: FeedbackListQuery): Promise<FeedbackItem[]>;
  updateFeedback(input: FeedbackUpdateRecord): Promise<FeedbackItem>;
  mergeFeedbackData?(input: FeedbackMergeDataRecord): Promise<void>;
  setVote(input: VoteSetRecord): Promise<FeedbackItem>;
  listVotes(query: VoteListQuery): Promise<VoteRecord[]>;
  createComment(input: CommentCreateRecord): Promise<CommentRecord>;
  listComments(query: CommentListQuery): Promise<CommentRecord[]>;
  getCommentById(id: string, scope?: ScopeRef | null): Promise<CommentRecord | null>;
  updateComment(input: CommentUpdateRecord): Promise<CommentRecord>;
  createAttachment(input: AttachmentCreateRecord): Promise<AttachmentRecord>;
  listAttachments(query: AttachmentListQuery): Promise<AttachmentRecord[]>;
  getAttachmentById(id: string, scope?: ScopeRef | null): Promise<AttachmentRecord | null>;
  deleteAttachment(input: AttachmentDeleteRecord): Promise<AttachmentRecord>;
  setNotificationPreference(input: NotificationPreferenceSetRecord): Promise<NotificationPreferenceRecord>;
  getNotificationPreference(query: NotificationPreferenceQuery): Promise<NotificationPreferenceRecord | null>;
  listNotificationPreferences(query?: NotificationPreferenceListQuery): Promise<NotificationPreferenceRecord[]>;
  recordActivity(event: ActivityEvent): Promise<void>;
};

export type BetterFeedbackData = {
  boards: Board[];
  statuses: Status[];
  feedback: FeedbackItem[];
  votes: VoteRecord[];
  comments: CommentRecord[];
  attachments: AttachmentRecord[];
  notificationPreferences: NotificationPreferenceRecord[];
  activity: ActivityEvent[];
};
