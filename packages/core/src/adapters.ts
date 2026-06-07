import type { RequestContext } from "./context";
import type { AttachmentRecord } from "./domain";
import type { PermissionAdapter } from "./permissions";
import type { ScopeResolver } from "./scope";
import type { CurrentUser } from "./users";

export type CurrentUserAdapter = (ctx: RequestContext) => Promise<CurrentUser | null>;

export type StorageUploadRequest = {
  feedbackId: string;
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
  deleteObject(input: { attachment: AttachmentRecord; ctx: RequestContext }): Promise<void>;
};

export type NotificationAdapter = {
  send(input: unknown): Promise<{ id?: string; skipped?: boolean }>;
};

export type RateLimitAdapter = (
  input: unknown
) => Promise<{ allow: true } | { allow: false; retryAfterSeconds?: number; reason?: string }>;

export type EventSink = {
  record(input: unknown): Promise<void>;
};

export type BetterFeedbackAdapters = {
  currentUser: CurrentUserAdapter;
  permissions: PermissionAdapter;
  scope?: ScopeResolver;
  storage?: StorageAdapter;
  notifications?: NotificationAdapter;
  rateLimit?: RateLimitAdapter;
  events?: EventSink;
};
