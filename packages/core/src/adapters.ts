import type { RequestContext } from "./context";
import type { ActivityEventName } from "./events";
import type { AttachmentRecord, Board, CommentRecord, FeedbackItem } from "./domain";
import type { PermissionAction, PermissionAdapter, PermissionResource } from "./permissions";
import type { ScopeRef, ScopeResolver } from "./scope";
import type { CurrentUser } from "./users";

export type CurrentUserAdapter = (ctx: RequestContext) => Promise<CurrentUser | null>;

export type StorageUploadRequest = {
  feedbackId: string;
  feedback?: FeedbackItem;
  board?: Board;
  scope?: ScopeRef;
  fileName: string;
  contentType: string;
  byteSize: number;
  user: CurrentUser;
  ctx: RequestContext;
};

export type StorageUploadResult = {
  objectKey: string;
  uploadUrl: string;
  headers?: Record<string, string>;
};

export type StorageAccessRequest = {
  attachment: AttachmentRecord;
  feedback?: FeedbackItem;
  board?: Board;
  scope?: ScopeRef;
  user: CurrentUser | null;
  ctx: RequestContext;
};

export type StorageAccessResult = {
  url: string;
  expiresAt?: string;
};

export type StorageAdapter = {
  createUpload(input: StorageUploadRequest): Promise<StorageUploadResult>;
  getDownloadUrl(input: StorageAccessRequest): Promise<StorageAccessResult>;
  deleteObject(input: {
    attachment: AttachmentRecord;
    feedback?: FeedbackItem;
    board?: Board;
    scope?: ScopeRef;
    ctx: RequestContext;
  }): Promise<void>;
};

export type NotificationRecipient = {
  id?: string;
  email: string;
  displayName?: string | null;
};

export type NotificationRequest = {
  event: Extract<
    ActivityEventName,
    "feedback.created" | "comment.created" | "feedback.status_changed" | "feedback.merged"
  >;
  board: Board;
  feedback: FeedbackItem;
  actor?: CurrentUser | null;
  comment?: CommentRecord;
  recipients: NotificationRecipient[];
  ctx: RequestContext;
};

export type NotificationRecipientRequest = Omit<NotificationRequest, "recipients">;

export type NotificationRecipientAdapter = (
  input: NotificationRecipientRequest
) => Promise<NotificationRecipient[]>;

export type NotificationResult = {
  id?: string;
  skipped?: boolean;
  reason?: string;
};

export type NotificationAdapter = {
  send(input: NotificationRequest): Promise<NotificationResult>;
};

export type NotificationChannel = "email";

export type NotificationPreferenceRequest = {
  channel: NotificationChannel;
  event: NotificationRequest["event"];
  board: Board;
  feedback: FeedbackItem;
  recipient: NotificationRecipient;
  ctx: RequestContext;
};

export type NotificationPreferenceDecision =
  | { allow: true; reason?: string }
  | { allow: false; reason?: string };

export type NotificationPreferenceAdapter = (
  input: NotificationPreferenceRequest
) => Promise<NotificationPreferenceDecision>;

export type RateLimitRequest = {
  action: PermissionAction;
  resource: PermissionResource;
  user: CurrentUser | null;
  ctx: RequestContext;
};

export type RateLimitDecision =
  | { allow: true; reason?: string }
  | { allow: false; retryAfterSeconds?: number; reason?: string };

export type RateLimitAdapter = (input: RateLimitRequest) => Promise<RateLimitDecision>;

export type EventSink = {
  record(input: unknown): Promise<void>;
};

export type BetterFeedbackAdapters = {
  currentUser: CurrentUserAdapter;
  permissions: PermissionAdapter;
  scope?: ScopeResolver;
  storage?: StorageAdapter;
  notifications?: NotificationAdapter;
  notificationRecipients?: NotificationRecipientAdapter;
  notificationPreferences?: NotificationPreferenceAdapter;
  rateLimit?: RateLimitAdapter;
  events?: EventSink;
};
