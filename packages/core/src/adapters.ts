import type { RequestContext } from "./context";
import type { PermissionAdapter } from "./permissions";
import type { ScopeResolver } from "./scope";
import type { CurrentUser } from "./users";

export type CurrentUserAdapter = (ctx: RequestContext) => Promise<CurrentUser | null>;

export type StorageAdapter = {
  createUpload(input: unknown): Promise<unknown>;
  getDownloadUrl(input: unknown): Promise<unknown>;
  deleteObject(input: unknown): Promise<void>;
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

