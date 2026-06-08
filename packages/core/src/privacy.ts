import type { ActivityEvent } from "./events";
import type { BetterFeedbackData } from "./repository";
import type { UserSnapshot } from "./users";

export type AnonymizeBetterFeedbackUserOptions = {
  replacement?: Partial<Omit<UserSnapshot, "id">>;
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const deletedUserSnapshot = (
  userId: string,
  replacement: Partial<Omit<UserSnapshot, "id">> = {}
): UserSnapshot => {
  const snapshot: UserSnapshot = {
    id: userId,
    displayName: replacement.displayName ?? "Deleted user",
    email: replacement.email ?? null,
    imageUrl: replacement.imageUrl ?? null
  };

  if (replacement.customer) {
    snapshot.customer = replacement.customer;
  }

  return snapshot;
};

const isSnapshotShape = (value: Record<string, unknown>, userId: string): boolean =>
  value.id === userId &&
  ("displayName" in value || "email" in value || "imageUrl" in value || "customer" in value);

const anonymizeUnknownSnapshots = (
  value: unknown,
  userId: string,
  replacement: Partial<Omit<UserSnapshot, "id">>
): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => anonymizeUnknownSnapshots(item, userId, replacement));
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  const record = value as Record<string, unknown>;

  if (isSnapshotShape(record, userId)) {
    return deletedUserSnapshot(userId, replacement);
  }

  return Object.fromEntries(
    Object.entries(record).map(([key, entry]) => [key, anonymizeUnknownSnapshots(entry, userId, replacement)])
  );
};

const anonymizeSnapshot = (
  snapshot: UserSnapshot | undefined,
  userId: string,
  replacement: Partial<Omit<UserSnapshot, "id">>
): UserSnapshot | undefined => {
  if (!snapshot || snapshot.id !== userId) {
    return snapshot;
  }

  return deletedUserSnapshot(userId, replacement);
};

const anonymizeActivity = (
  event: ActivityEvent,
  userId: string,
  replacement: Partial<Omit<UserSnapshot, "id">>
): ActivityEvent => {
  const next = clone(event);
  const actor = anonymizeSnapshot(next.actor, userId, replacement);

  if (actor) {
    next.actor = actor;
  }

  if ("before" in next) {
    next.before = anonymizeUnknownSnapshots(next.before, userId, replacement);
  }

  if ("after" in next) {
    next.after = anonymizeUnknownSnapshots(next.after, userId, replacement);
  }

  if (next.metadata) {
    next.metadata = anonymizeUnknownSnapshots(next.metadata, userId, replacement) as Record<string, unknown>;
  }

  return next;
};

export const anonymizeBetterFeedbackUser = (
  data: BetterFeedbackData,
  userId: string,
  options: AnonymizeBetterFeedbackUserOptions = {}
): BetterFeedbackData => {
  const replacement = options.replacement ?? {};

  return {
    boards: clone(data.boards),
    statuses: clone(data.statuses),
    feedback: data.feedback.map((item) => {
      const next = clone(item);
      const author = anonymizeSnapshot(next.author, userId, replacement);

      if (author) {
        next.author = author;
      }

      return next;
    }),
    votes: data.votes.map((vote) => {
      const next = clone(vote);
      const voter = anonymizeSnapshot(next.voter, userId, replacement);

      if (voter) {
        next.voter = voter;
      }

      return next;
    }),
    comments: data.comments.map((comment) => {
      const next = clone(comment);
      const author = anonymizeSnapshot(next.author, userId, replacement);

      if (author) {
        next.author = author;
      }

      return next;
    }),
    attachments: data.attachments.map((attachment) => {
      const next = clone(attachment);
      const uploader = anonymizeSnapshot(next.uploader, userId, replacement);

      if (uploader) {
        next.uploader = uploader;
      }

      return next;
    }),
    notificationPreferences: clone(data.notificationPreferences),
    activity: data.activity.map((event) => anonymizeActivity(event, userId, replacement))
  };
};
