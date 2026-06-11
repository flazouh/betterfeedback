import type {
  ActivityEvent,
  AttachmentCreateRecord,
  AttachmentDeleteRecord,
  AttachmentListQuery,
  AttachmentRecord,
  BetterFeedbackRepository,
  Board,
  BoardListQuery,
  CommentCreateRecord,
  CommentListQuery,
  CommentRecord,
  CommentUpdateRecord,
  CommentVisibility,
  FeedbackCreateRecord,
  FeedbackItem,
  FeedbackListQuery,
  FeedbackMergeDataRecord,
  FeedbackVisibility,
  NotificationPreferenceListQuery,
  NotificationPreferenceQuery,
  NotificationPreferenceRecord,
  NotificationPreferenceSetRecord,
  ScopeRef,
  Status,
  UserSnapshot,
  VoteListQuery,
  VoteRecord,
  VoteSetRecord
} from "@betterfeedback/core";

type JsonValue = unknown;

type PrismaBoardRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon?: string | null;
  color?: string | null;
  visibility: string;
  submissionMode: string;
  votingMode: string;
  votePresentation: string;
  commentsEnabled?: boolean | null;
  defaultStatusId: string | null;
  scope: JsonValue | null;
  metadata?: JsonValue | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type PrismaStatusRow = {
  id: string;
  boardId: string;
  name: string;
  key: string;
  color?: string | null;
  icon?: string | null;
  visibility?: string | null;
  behavior?: JsonValue | null;
  position: number;
  isDefault: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type PrismaFeedbackRow = {
  id: string;
  boardId: string;
  statusId: string;
  title: string;
  description: string | null;
  metadata?: JsonValue | null;
  priority?: number | null;
  authorSnapshot: JsonValue | null;
  scope: JsonValue | null;
  visibility: string;
  moderation: JsonValue | null;
  upvotes: number;
  downvotes: number;
  score: number;
  _count?: {
    comments?: number;
  };
  createdAt: Date | string;
  updatedAt: Date | string;
};

type PrismaCommentRow = {
  id: string;
  feedbackId: string;
  body: string;
  authorSnapshot: JsonValue | null;
  scope: JsonValue | null;
  visibility: string;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type PrismaVoteRow = {
  id: string;
  feedbackId: string;
  voterId: string;
  voterSnapshot: JsonValue | null;
  value: number;
  scope: JsonValue | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type PrismaAttachmentRow = {
  id: string;
  feedbackId: string;
  objectKey: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  uploaderSnapshot: JsonValue | null;
  scope: JsonValue | null;
  visibility: string;
  uploadUrl?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type PrismaNotificationPreferenceRow = {
  id: string;
  userId: string;
  boardId: string | null;
  feedbackId: string | null;
  channel: string;
  enabled: boolean;
  scope: JsonValue | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type Delegate<T> = {
  findFirst(args: unknown): Promise<T | null>;
};

type BoardDelegate = Delegate<PrismaBoardRow> & {
  findMany(args: unknown): Promise<PrismaBoardRow[]>;
};

type StatusDelegate = Delegate<PrismaStatusRow> & {
  findMany(args: unknown): Promise<PrismaStatusRow[]>;
};

type FeedbackDelegate = Delegate<PrismaFeedbackRow> & {
  create(args: unknown): Promise<PrismaFeedbackRow>;
  findMany(args: unknown): Promise<PrismaFeedbackRow[]>;
  update(args: unknown): Promise<PrismaFeedbackRow>;
};

type VoteDelegate = {
  upsert(args: unknown): Promise<unknown>;
  deleteMany(args: unknown): Promise<unknown>;
  findMany(args: unknown): Promise<PrismaVoteRow[]>;
};

type CommentDelegate = {
  create(args: unknown): Promise<PrismaCommentRow>;
  findFirst(args: unknown): Promise<PrismaCommentRow | null>;
  findMany(args: unknown): Promise<PrismaCommentRow[]>;
  update(args: unknown): Promise<PrismaCommentRow>;
};

type AttachmentDelegate = Delegate<PrismaAttachmentRow> & {
  create(args: unknown): Promise<PrismaAttachmentRow>;
  findMany(args: unknown): Promise<PrismaAttachmentRow[]>;
  update(args: unknown): Promise<PrismaAttachmentRow>;
};

type NotificationPreferenceDelegate = Delegate<PrismaNotificationPreferenceRow> & {
  create(args: unknown): Promise<PrismaNotificationPreferenceRow>;
  findMany(args: unknown): Promise<PrismaNotificationPreferenceRow[]>;
  update(args: unknown): Promise<PrismaNotificationPreferenceRow>;
};

export type BetterFeedbackPrismaClient = {
  betterFeedbackBoard: BoardDelegate;
  betterFeedbackStatus: StatusDelegate;
  betterFeedbackFeedback: FeedbackDelegate;
  betterFeedbackVote: VoteDelegate;
  betterFeedbackComment: CommentDelegate;
  betterFeedbackAttachment: AttachmentDelegate;
  betterFeedbackNotificationPreference: NotificationPreferenceDelegate;
  betterFeedbackActivity: {
    create(args: unknown): Promise<unknown>;
  };
  $transaction?<T>(callback: (tx: BetterFeedbackPrismaClient) => Promise<T>): Promise<T>;
};

export type PrismaBetterFeedbackRepositoryOptions = {
  scopeJsonEquals?: "json" | "stringified";
};

const toIso = (value: Date | string): string =>
  value instanceof Date ? value.toISOString() : value;

const oneOf = <T extends string>(value: string | null | undefined, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const boardVisibility = (value: string): Board["visibility"] =>
  oneOf(value, ["public", "authenticated", "internal", "private"] as const, "authenticated");

const submissionMode = (value: string): Board["submissionMode"] =>
  oneOf(value, ["public_post", "moderated_post", "private_report"] as const, "public_post");

const votingMode = (value: string): Board["votingMode"] =>
  oneOf(value, ["upvote_downvote", "upvote_only", "disabled"] as const, "upvote_downvote");

const votePresentation = (value: string): Board["votePresentation"] =>
  oneOf(value, ["supporter_count", "net_score", "separate_counts", "current_user_only"] as const, "net_score");

const statusVisibility = (value: string | null | undefined): NonNullable<Status["visibility"]> =>
  oneOf(value, ["public", "internal"] as const, "public");

const feedbackVisibility = (value: string): FeedbackVisibility =>
  oneOf(value, ["visible", "hidden", "deleted"] as const, "visible");

const commentVisibility = (value: string): CommentVisibility =>
  oneOf(value, ["visible", "hidden", "deleted"] as const, "visible");

const attachmentVisibility = (value: string): AttachmentRecord["visibility"] =>
  oneOf(value, ["visible", "deleted"] as const, "visible");

const notificationChannel = (value: string): NotificationPreferenceRecord["channel"] =>
  oneOf(value, ["email"] as const, "email");

const voteValue = (value: number): VoteRecord["value"] => (value < 0 ? -1 : 1);

const isScopeRef = (value: unknown): value is ScopeRef => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { type?: unknown; id?: unknown };
  return typeof candidate.type === "string" && typeof candidate.id === "string";
};

const isMetadataRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const isStatusBehaviorFlags = (value: unknown): value is NonNullable<Status["behavior"]> =>
  Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.values(value).every((flag) => typeof flag === "boolean")
  );

const isUserSnapshot = (value: unknown): value is UserSnapshot => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { id?: unknown };
  return typeof candidate.id === "string";
};

const isFeedbackModeration = (
  value: unknown
): value is { lockedAt?: string | null; duplicateOfId?: string | null; mergedIntoId?: string | null } => {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    (candidate.lockedAt === undefined || candidate.lockedAt === null || typeof candidate.lockedAt === "string") &&
    (candidate.duplicateOfId === undefined ||
      candidate.duplicateOfId === null ||
      typeof candidate.duplicateOfId === "string") &&
    (candidate.mergedIntoId === undefined ||
      candidate.mergedIntoId === null ||
      typeof candidate.mergedIntoId === "string")
  );
};

const scopeWhereClause = (
  scope: ScopeRef | undefined,
  mode: PrismaBetterFeedbackRepositoryOptions["scopeJsonEquals"]
): Record<string, unknown> => {
  if (!scope) return { scope: null };
  if (mode === "stringified") return { scope: { equals: JSON.stringify(scope) } };

  return {
    AND: [
      { scope: { path: ["type"], equals: scope.type } },
      { scope: { path: ["id"], equals: scope.id } }
    ]
  };
};

const mapBoard = (row: PrismaBoardRow): Board => {
  const board: Board = {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    icon: row.icon ?? null,
    color: row.color ?? null,
    visibility: boardVisibility(row.visibility),
    submissionMode: submissionMode(row.submissionMode),
    votingMode: votingMode(row.votingMode),
    votePresentation: votePresentation(row.votePresentation),
    commentsEnabled: row.commentsEnabled ?? true,
    defaultStatusId: row.defaultStatusId ?? "",
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };

  if (isMetadataRecord(row.metadata)) {
    board.metadata = row.metadata;
  }

  if (isScopeRef(row.scope)) {
    board.scope = row.scope;
  }

  return board;
};

const mapStatus = (row: PrismaStatusRow): Status => ({
  id: row.id,
  boardId: row.boardId,
  name: row.name,
  key: oneOf(row.key, ["under_review", "planned", "in_progress", "shipped", "closed"] as const, "under_review"),
  color: row.color ?? null,
  icon: row.icon ?? null,
  visibility: statusVisibility(row.visibility),
  ...(isStatusBehaviorFlags(row.behavior) ? { behavior: row.behavior } : {}),
  position: row.position,
  isDefault: row.isDefault,
  createdAt: toIso(row.createdAt),
  updatedAt: toIso(row.updatedAt)
});

const mapFeedback = (row: PrismaFeedbackRow): FeedbackItem => {
  const item: FeedbackItem = {
    id: row.id,
    boardId: row.boardId,
    statusId: row.statusId,
    title: row.title,
    description: row.description,
    visibility: feedbackVisibility(row.visibility),
    upvotes: row.upvotes,
    downvotes: row.downvotes,
    score: row.score,
    commentCount: row._count?.comments ?? 0,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };

  if (isMetadataRecord(row.metadata)) {
    item.metadata = row.metadata;
  }

  if (row.priority !== undefined) {
    item.priority = row.priority;
  }

  if (isUserSnapshot(row.authorSnapshot)) {
    item.author = row.authorSnapshot;
  }

  if (isScopeRef(row.scope)) {
    item.scope = row.scope;
  }

  if (isFeedbackModeration(row.moderation)) {
    if (row.moderation.lockedAt !== undefined) {
      item.lockedAt = row.moderation.lockedAt;
    }

    if (row.moderation.duplicateOfId !== undefined) {
      item.duplicateOfId = row.moderation.duplicateOfId;
    }

    if (row.moderation.mergedIntoId !== undefined) {
      item.mergedIntoId = row.moderation.mergedIntoId;
    }
  }

  return item;
};

const moderationFromFeedback = (
  item: FeedbackItem,
  updates: {
    lockedAt?: string | null;
    duplicateOfId?: string | null;
    mergedIntoId?: string | null;
  }
): Record<string, unknown> => ({
  ...(item.lockedAt !== undefined ? { lockedAt: item.lockedAt } : {}),
  ...(item.duplicateOfId !== undefined ? { duplicateOfId: item.duplicateOfId } : {}),
  ...(item.mergedIntoId !== undefined ? { mergedIntoId: item.mergedIntoId } : {}),
  ...updates
});

const mapComment = (row: PrismaCommentRow): CommentRecord => {
  const comment: CommentRecord = {
    id: row.id,
    feedbackId: row.feedbackId,
    body: row.body,
    visibility: commentVisibility(row.visibility),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };

  if (isUserSnapshot(row.authorSnapshot)) {
    comment.author = row.authorSnapshot;
  }

  if (isScopeRef(row.scope)) {
    comment.scope = row.scope;
  }

  return comment;
};

const mapVote = (row: PrismaVoteRow): VoteRecord => {
  const vote: VoteRecord = {
    id: row.id,
    feedbackId: row.feedbackId,
    voterId: row.voterId,
    value: voteValue(row.value),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };

  if (isUserSnapshot(row.voterSnapshot)) {
    vote.voter = row.voterSnapshot;
  }

  if (isScopeRef(row.scope)) {
    vote.scope = row.scope;
  }

  return vote;
};

const mapAttachment = (row: PrismaAttachmentRow): AttachmentRecord => {
  const attachment: AttachmentRecord = {
    id: row.id,
    feedbackId: row.feedbackId,
    objectKey: row.objectKey,
    fileName: row.fileName,
    contentType: row.contentType,
    byteSize: row.byteSize,
    visibility: attachmentVisibility(row.visibility),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };

  if (isUserSnapshot(row.uploaderSnapshot)) {
    attachment.uploader = row.uploaderSnapshot;
  }

  if (isScopeRef(row.scope)) {
    attachment.scope = row.scope;
  }

  if (row.uploadUrl) {
    attachment.uploadUrl = row.uploadUrl;
  }

  return attachment;
};

const mapNotificationPreference = (row: PrismaNotificationPreferenceRow): NotificationPreferenceRecord => {
  const preference: NotificationPreferenceRecord = {
    id: row.id,
    userId: row.userId,
    channel: notificationChannel(row.channel),
    enabled: row.enabled,
    boardId: row.boardId,
    feedbackId: row.feedbackId,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };

  if (isScopeRef(row.scope)) {
    preference.scope = row.scope;
  }

  return preference;
};

const notificationPreferenceWhere = (
  input: NotificationPreferenceQuery | NotificationPreferenceSetRecord | NotificationPreferenceListQuery,
  mode: PrismaBetterFeedbackRepositoryOptions["scopeJsonEquals"]
): Record<string, unknown> => ({
  ...(input.userId !== undefined ? { userId: input.userId } : {}),
  ...(input.boardId !== undefined ? { boardId: input.boardId } : {}),
  ...(input.feedbackId !== undefined ? { feedbackId: input.feedbackId } : {}),
  ...("channel" in input ? { channel: input.channel } : {}),
  ...scopeWhereClause(input.scope, mode)
});

export const createPrismaBetterFeedbackRepository = (
  prisma: BetterFeedbackPrismaClient,
  options: PrismaBetterFeedbackRepositoryOptions = {}
): BetterFeedbackRepository => ({
  async listBoards(query: BoardListQuery = {}) {
    const rows = await prisma.betterFeedbackBoard.findMany({
      where: {
        ...scopeWhereClause(query.scope, options.scopeJsonEquals)
      },
      orderBy: [{ createdAt: "desc" }]
    });

    return rows.map(mapBoard);
  },

  async getBoardBySlug(slug, scope) {
    const row = await prisma.betterFeedbackBoard.findFirst({
      where: {
        slug,
        ...scopeWhereClause(scope ?? undefined, options.scopeJsonEquals)
      }
    });

    return row ? mapBoard(row) : null;
  },

  async getBoardById(id, scope) {
    const row = await prisma.betterFeedbackBoard.findFirst({
      where: {
        id,
        ...scopeWhereClause(scope ?? undefined, options.scopeJsonEquals)
      }
    });

    return row ? mapBoard(row) : null;
  },

  async getDefaultStatus(boardId) {
    const row = await prisma.betterFeedbackStatus.findFirst({
      where: {
        boardId,
        isDefault: true
      }
    });

    return row ? mapStatus(row) : null;
  },

  async getStatusById(id) {
    const row = await prisma.betterFeedbackStatus.findFirst({
      where: { id }
    });

    return row ? mapStatus(row) : null;
  },

  async listStatusesByBoard(boardId) {
    const rows = await prisma.betterFeedbackStatus.findMany({
      where: { boardId },
      orderBy: [{ position: "asc" }]
    });

    return rows.map(mapStatus);
  },

  async createFeedback(input: FeedbackCreateRecord) {
    const row = await prisma.betterFeedbackFeedback.create({
      data: {
        boardId: input.boardId,
        statusId: input.statusId,
        title: input.title,
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        ...(input.author
          ? {
              authorId: input.author.id,
              authorSnapshot: input.author
            }
          : {}),
        ...(input.scope ? { scope: input.scope } : {})
      },
      include: { _count: { select: { comments: true } } }
    });

    return mapFeedback(row);
  },

  async getFeedbackById(id, scope, getOptions) {
    const row = await prisma.betterFeedbackFeedback.findFirst({
      where: {
        id,
        ...(getOptions?.includeModerated ? {} : { visibility: "visible" }),
        ...scopeWhereClause(scope ?? undefined, options.scopeJsonEquals)
      },
      include: { _count: { select: { comments: true } } }
    });

    return row ? mapFeedback(row) : null;
  },

  async listFeedback(query: FeedbackListQuery) {
    const rows = await prisma.betterFeedbackFeedback.findMany({
      where: {
        boardId: query.boardId,
        ...(query.includeModerated ? {} : { visibility: "visible" }),
        ...scopeWhereClause(query.scope, options.scopeJsonEquals)
      },
      orderBy: query.includeModerated ? [{ priority: "desc" }, { score: "desc" }] : [{ score: "desc" }],
      include: { _count: { select: { comments: true } } }
    });

    const feedback = rows.map(mapFeedback);

    if (!query.voterId) {
      return feedback;
    }

    return Promise.all(
      feedback.map(async (item) => {
        const votes = await prisma.betterFeedbackVote.findMany({
          where: {
            feedbackId: item.id,
            voterId: query.voterId,
            ...scopeWhereClause(query.scope, options.scopeJsonEquals)
          }
        });

        return {
          ...item,
          currentUserVote: votes[0] ? voteValue(votes[0].value) : null
        };
      })
    );
  },

  async updateFeedback(input) {
    const existingRow = await prisma.betterFeedbackFeedback.findFirst({
      where: {
        id: input.feedbackId,
        ...scopeWhereClause(input.scope, options.scopeJsonEquals)
      },
      include: { _count: { select: { comments: true } } }
    });
    const existing = existingRow ? mapFeedback(existingRow) : null;

    if (!existing) {
      throw new Error("Feedback item not found");
    }

    const row = await prisma.betterFeedbackFeedback.update({
      where: { id: input.feedbackId },
      data: {
        ...(input.statusId !== undefined ? { statusId: input.statusId } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.lockedAt !== undefined ||
        input.duplicateOfId !== undefined ||
        input.mergedIntoId !== undefined
          ? {
              moderation: moderationFromFeedback(existing, {
                ...(input.lockedAt !== undefined ? { lockedAt: input.lockedAt } : {}),
                ...(input.duplicateOfId !== undefined ? { duplicateOfId: input.duplicateOfId } : {}),
                ...(input.mergedIntoId !== undefined ? { mergedIntoId: input.mergedIntoId } : {})
              })
            }
          : {})
      },
      include: { _count: { select: { comments: true } } }
    });

    return mapFeedback(row);
  },

  async mergeFeedbackData(input: FeedbackMergeDataRecord) {
    const run = async (tx: BetterFeedbackPrismaClient): Promise<void> => {
      const scope = scopeWhereClause(input.scope, options.scopeJsonEquals);

      if (input.votes === "copy" || input.votes === "move") {
        const sourceVotes = await tx.betterFeedbackVote.findMany({
          where: {
            feedbackId: input.sourceFeedbackId,
            ...scope
          }
        });

        for (const vote of sourceVotes) {
          const targetVotes = await tx.betterFeedbackVote.findMany({
            where: {
              feedbackId: input.targetFeedbackId,
              voterId: vote.voterId
            }
          });

          if (targetVotes.length > 0) {
            if (input.votes === "move") {
              await tx.betterFeedbackVote.deleteMany({
                where: {
                  feedbackId: input.sourceFeedbackId,
                  voterId: vote.voterId
                }
              });
            }
            continue;
          }

          if (input.votes === "move") {
            await tx.betterFeedbackVote.deleteMany({
              where: {
                feedbackId: input.sourceFeedbackId,
                voterId: vote.voterId
              }
            });
          }

          await tx.betterFeedbackVote.upsert({
            where: {
              feedbackId_voterId: {
                feedbackId: input.targetFeedbackId,
                voterId: vote.voterId
              }
            },
            create: {
              feedbackId: input.targetFeedbackId,
              voterId: vote.voterId,
              value: vote.value,
              ...(vote.voterSnapshot ? { voterSnapshot: vote.voterSnapshot } : {}),
              ...(input.scope ? { scope: input.scope } : {})
            },
            update: {
              value: vote.value,
              ...(vote.voterSnapshot ? { voterSnapshot: vote.voterSnapshot } : {}),
              ...(input.scope ? { scope: input.scope } : {})
            }
          });
        }

        for (const feedbackId of [input.sourceFeedbackId, input.targetFeedbackId]) {
          const votes = await tx.betterFeedbackVote.findMany({ where: { feedbackId } });
          const upvotes = votes.filter((vote) => vote.value === 1).length;
          const downvotes = votes.filter((vote) => vote.value === -1).length;
          await tx.betterFeedbackFeedback.update({
            where: { id: feedbackId },
            data: {
              upvotes,
              downvotes,
              score: upvotes - downvotes
            },
            include: { _count: { select: { comments: true } } }
          });
        }
      }

      if (input.comments === "copy" || input.comments === "move") {
        const sourceComments = await tx.betterFeedbackComment.findMany({
          where: {
            feedbackId: input.sourceFeedbackId,
            visibility: { not: "deleted" },
            ...scope
          }
        });

        for (const comment of sourceComments) {
          if (input.comments === "move") {
            await tx.betterFeedbackComment.update({
              where: { id: comment.id },
              data: {
                feedbackId: input.targetFeedbackId,
                updatedAt: new Date()
              }
            });
          } else {
            await tx.betterFeedbackComment.create({
              data: {
                feedbackId: input.targetFeedbackId,
                body: comment.body,
                ...(comment.authorSnapshot ? { authorSnapshot: comment.authorSnapshot } : {}),
                visibility: comment.visibility,
                ...(input.scope ? { scope: input.scope } : {})
              }
            });
          }
        }
      }

      if (input.attachments === "copy" || input.attachments === "move") {
        const sourceAttachments = await tx.betterFeedbackAttachment.findMany({
          where: {
            feedbackId: input.sourceFeedbackId,
            visibility: "visible",
            ...scope
          }
        });

        for (const attachment of sourceAttachments) {
          if (input.attachments === "move") {
            await tx.betterFeedbackAttachment.update({
              where: { id: attachment.id },
              data: {
                feedbackId: input.targetFeedbackId,
                updatedAt: new Date()
              }
            });
          } else {
            await tx.betterFeedbackAttachment.create({
              data: {
                feedbackId: input.targetFeedbackId,
                objectKey: attachment.objectKey,
                fileName: attachment.fileName,
                contentType: attachment.contentType,
                byteSize: attachment.byteSize,
                ...(attachment.uploaderSnapshot ? { uploaderSnapshot: attachment.uploaderSnapshot } : {}),
                ...(attachment.uploadUrl ? { uploadUrl: attachment.uploadUrl } : {}),
                ...(input.scope ? { scope: input.scope } : {})
              }
            });
          }
        }
      }
    };

    return prisma.$transaction ? prisma.$transaction(run) : run(prisma);
  },

  async setVote(input: VoteSetRecord) {
    const run = async (tx: BetterFeedbackPrismaClient): Promise<FeedbackItem> => {
      if (input.value === null) {
        await tx.betterFeedbackVote.deleteMany({
          where: {
            feedbackId: input.feedbackId,
            voterId: input.voterId
          }
        });
      } else {
        await tx.betterFeedbackVote.upsert({
          where: {
            feedbackId_voterId: {
              feedbackId: input.feedbackId,
              voterId: input.voterId
            }
          },
          create: {
            feedbackId: input.feedbackId,
            voterId: input.voterId,
            value: input.value,
            ...(input.voter ? { voterSnapshot: input.voter } : {}),
            ...(input.scope ? { scope: input.scope } : {})
          },
          update: {
            value: input.value,
            ...(input.voter ? { voterSnapshot: input.voter } : {}),
            ...(input.scope ? { scope: input.scope } : {})
          }
        });
      }

      const votes = await tx.betterFeedbackVote.findMany({
        where: { feedbackId: input.feedbackId }
      });
      const upvotes = votes.filter((vote) => vote.value === 1).length;
      const downvotes = votes.filter((vote) => vote.value === -1).length;

      const row = await tx.betterFeedbackFeedback.update({
        where: { id: input.feedbackId },
        data: {
          upvotes,
          downvotes,
          score: upvotes - downvotes
        },
        include: { _count: { select: { comments: true } } }
      });

      return {
        ...mapFeedback(row),
        currentUserVote: input.value
      };
    };

    return prisma.$transaction ? prisma.$transaction(run) : run(prisma);
  },

  async listVotes(query: VoteListQuery) {
    const rows = await prisma.betterFeedbackVote.findMany({
      where: {
        feedbackId: query.feedbackId,
        ...scopeWhereClause(query.scope, options.scopeJsonEquals)
      },
      orderBy: [{ createdAt: "asc" }]
    });

    return rows.map(mapVote);
  },

  async createComment(input: CommentCreateRecord) {
    const row = await prisma.betterFeedbackComment.create({
      data: {
        feedbackId: input.feedbackId,
        body: input.body,
        ...(input.author
          ? {
              authorId: input.author.id,
              authorSnapshot: input.author
            }
          : {}),
        ...(input.scope ? { scope: input.scope } : {})
      }
    });

    return mapComment(row);
  },

  async listComments(query: CommentListQuery) {
    const rows = await prisma.betterFeedbackComment.findMany({
      where: {
        feedbackId: query.feedbackId,
        visibility: query.includeModerated ? { not: "deleted" } : "visible",
        ...scopeWhereClause(query.scope, options.scopeJsonEquals)
      },
      orderBy: [{ createdAt: "asc" }]
    });

    return rows.map(mapComment);
  },

  async getCommentById(id, scope) {
    const row = await prisma.betterFeedbackComment.findFirst({
      where: {
        id,
        visibility: { not: "deleted" },
        ...scopeWhereClause(scope ?? undefined, options.scopeJsonEquals)
      }
    });

    return row ? mapComment(row) : null;
  },

  async updateComment(input: CommentUpdateRecord) {
    const row = await prisma.betterFeedbackComment.update({
      where: { id: input.commentId },
      data: {
        ...(input.visibility ? { visibility: input.visibility } : {}),
        updatedAt: new Date()
      }
    });

    return mapComment(row);
  },

  async createAttachment(input: AttachmentCreateRecord) {
    const row = await prisma.betterFeedbackAttachment.create({
      data: {
        feedbackId: input.feedbackId,
        objectKey: input.objectKey,
        fileName: input.fileName,
        contentType: input.contentType,
        byteSize: input.byteSize,
        ...(input.uploader
          ? {
              uploaderId: input.uploader.id,
              uploaderSnapshot: input.uploader
            }
          : {}),
        ...(input.uploadUrl ? { uploadUrl: input.uploadUrl } : {}),
        ...(input.scope ? { scope: input.scope } : {})
      }
    });

    return mapAttachment(row);
  },

  async listAttachments(query: AttachmentListQuery) {
    const rows = await prisma.betterFeedbackAttachment.findMany({
      where: {
        feedbackId: query.feedbackId,
        visibility: "visible",
        ...scopeWhereClause(query.scope, options.scopeJsonEquals)
      },
      orderBy: [{ createdAt: "asc" }]
    });

    return rows.map(mapAttachment);
  },

  async getAttachmentById(id, scope) {
    const row = await prisma.betterFeedbackAttachment.findFirst({
      where: {
        id,
        visibility: "visible",
        ...scopeWhereClause(scope ?? undefined, options.scopeJsonEquals)
      }
    });

    return row ? mapAttachment(row) : null;
  },

  async deleteAttachment(input: AttachmentDeleteRecord) {
    const row = await prisma.betterFeedbackAttachment.update({
      where: { id: input.attachmentId },
      data: {
        visibility: "deleted",
        updatedAt: new Date()
      }
    });

    return mapAttachment(row);
  },

  async setNotificationPreference(input: NotificationPreferenceSetRecord) {
    const existing = await prisma.betterFeedbackNotificationPreference.findFirst({
      where: notificationPreferenceWhere(input, options.scopeJsonEquals)
    });

    const data = {
      userId: input.userId,
      channel: input.channel,
      enabled: input.enabled,
      ...(input.boardId !== undefined ? { boardId: input.boardId } : {}),
      ...(input.feedbackId !== undefined ? { feedbackId: input.feedbackId } : {}),
      ...(input.scope ? { scope: input.scope } : {})
    };

    const row = existing
      ? await prisma.betterFeedbackNotificationPreference.update({
          where: { id: existing.id },
          data
        })
      : await prisma.betterFeedbackNotificationPreference.create({ data });

    return mapNotificationPreference(row);
  },

  async getNotificationPreference(query: NotificationPreferenceQuery) {
    const row = await prisma.betterFeedbackNotificationPreference.findFirst({
      where: notificationPreferenceWhere(query, options.scopeJsonEquals)
    });

    return row ? mapNotificationPreference(row) : null;
  },

  async listNotificationPreferences(query: NotificationPreferenceListQuery = {}) {
    const rows = await prisma.betterFeedbackNotificationPreference.findMany({
      where: notificationPreferenceWhere(query, options.scopeJsonEquals),
      orderBy: [{ createdAt: "asc" }]
    });

    return rows.map(mapNotificationPreference);
  },

  async recordActivity(event: ActivityEvent) {
    await prisma.betterFeedbackActivity.create({
      data: {
        id: event.id,
        name: event.name,
        ...(event.actor ? { actor: event.actor } : {}),
        resource: event.resource,
        ...(event.scope ? { scope: event.scope } : {}),
        ...(event.before !== undefined ? { before: event.before } : {}),
        ...(event.after !== undefined ? { after: event.after } : {}),
        ...(event.metadata ? { metadata: event.metadata } : {}),
        createdAt: event.createdAt
      }
    });
  }
});
