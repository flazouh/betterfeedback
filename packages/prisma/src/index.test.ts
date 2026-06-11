import { expect, test } from "bun:test";
import {
  changeFeedbackStatus,
  createAttachment,
  createComment,
  createFeedback,
  deleteAttachment,
  createRepositoryNotificationPreferenceAdapter,
  createStaticPermissionAdapter,
  createStaticScopeResolver,
  createStaticUserAdapter,
  getAttachmentAccess,
  listAttachments,
  listComments,
  listFeedback,
  markFeedbackDuplicate,
  mergeFeedback,
  moderateComment,
  moderateFeedback,
  updateFeedbackTriage,
  voteFeedback,
  type ScopeRef,
  type ActivityEvent,
  type BetterFeedbackRepository,
  type StorageAccessRequest,
  type StorageUploadRequest
} from "@betterfeedback/core";
import { runRepositoryContractSuite } from "@betterfeedback/test-utils";
import {
  betterFeedbackPrisma,
  createPostgresMigrationSql,
  createPostgresSeedSql,
  createPrismaBetterFeedbackRepository,
  createPrismaSchema,
  type BetterFeedbackPrismaClient
} from "./index";

type BoardRow = Awaited<ReturnType<BetterFeedbackPrismaClient["betterFeedbackBoard"]["findFirst"]>>;
type StatusRow = Awaited<ReturnType<BetterFeedbackPrismaClient["betterFeedbackStatus"]["findFirst"]>>;
type FeedbackRow = Awaited<ReturnType<BetterFeedbackPrismaClient["betterFeedbackFeedback"]["create"]>>;
type CommentRow = Awaited<ReturnType<BetterFeedbackPrismaClient["betterFeedbackComment"]["create"]>>;
type AttachmentRow = Awaited<ReturnType<BetterFeedbackPrismaClient["betterFeedbackAttachment"]["create"]>>;
type NotificationPreferenceRow = Awaited<
  ReturnType<BetterFeedbackPrismaClient["betterFeedbackNotificationPreference"]["create"]>
>;

const createdAt = new Date("2026-06-07T00:00:00.000Z");

const equalJson = (left: unknown, right: unknown): boolean =>
  JSON.stringify(left ?? null) === JSON.stringify(right ?? null);

const jsonFilterValue = (value: unknown): unknown =>
  value && typeof value === "object" && "equals" in value ? (value as { equals: unknown }).equals : value;

const equalJsonFilter = (left: unknown, right: unknown): boolean => equalJson(left, jsonFilterValue(right));

type FakeWhere = {
  scope?: unknown;
  AND?: FakeWhere[];
};

const jsonPathValue = (value: unknown, path: string[]): unknown => {
  let current = value;

  for (const part of path) {
    if (!current || typeof current !== "object" || Array.isArray(current)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }

  return current;
};

const matchesScopeField = (left: unknown, filter: unknown): boolean => {
  if (filter && typeof filter === "object" && "path" in filter && Array.isArray((filter as { path?: unknown }).path)) {
    const scopedFilter = filter as { path: string[]; equals?: unknown };
    return equalJson(jsonPathValue(left, scopedFilter.path), scopedFilter.equals);
  }

  return equalJsonFilter(left, filter);
};

const matchesScopeWhere = (left: unknown, where: FakeWhere): boolean => {
  if (where.AND?.some((clause) => !matchesScopeWhere(left, clause))) return false;
  if (Object.prototype.hasOwnProperty.call(where, "scope")) return matchesScopeField(left, where.scope);
  return true;
};

const createFakePrisma = (): BetterFeedbackPrismaClient & {
  activity: unknown[];
  attachments: AttachmentRow[];
  boards: NonNullable<BoardRow>[];
  comments: CommentRow[];
  feedback: NonNullable<FeedbackRow>[];
  notificationPreferences: NotificationPreferenceRow[];
  votes: { feedbackId: string; voterId: string; value: 1 | -1 }[];
} => {
  const scope: ScopeRef = { type: "team", id: "team_a" };
  const boards: NonNullable<BoardRow>[] = [
    {
      id: "board_1",
      slug: "feedback",
      name: "Feedback",
      description: "Product feedback",
      icon: "message-square",
      color: "#2563eb",
      visibility: "authenticated",
      submissionMode: "public_post",
      votingMode: "upvote_downvote",
      votePresentation: "net_score",
      commentsEnabled: true,
      defaultStatusId: "status_1",
      scope,
      metadata: { category: "product" },
      createdAt,
      updatedAt: createdAt
    }
  ];
  const statuses: NonNullable<StatusRow>[] = [
    {
      id: "status_1",
      boardId: "board_1",
      name: "New",
      key: "under_review",
      color: "#f59e0b",
      icon: "circle-dot",
      visibility: "public",
      behavior: { startsReview: true },
      position: 0,
      isDefault: true,
      createdAt,
      updatedAt: createdAt
    }
  ];
  const feedback: NonNullable<FeedbackRow>[] = [];
  const comments: CommentRow[] = [];
  const attachments: AttachmentRow[] = [];
  const notificationPreferences: NotificationPreferenceRow[] = [];
  const votes: {
    id: string;
    feedbackId: string;
    voterId: string;
    voterSnapshot: unknown | null;
    value: 1 | -1;
    scope: unknown | null;
    createdAt: Date;
    updatedAt: Date;
  }[] = [];
  const activity: unknown[] = [];
  const withCommentCount = <T extends NonNullable<FeedbackRow>>(item: T): T => ({
    ...item,
    _count: {
      comments: comments.filter(
        (comment) =>
          comment.feedbackId === item.id &&
          comment.visibility === "visible" &&
          equalJson(comment.scope, item.scope)
      ).length
    }
  });

  return {
    activity,
    attachments,
    boards,
    comments,
    feedback,
    notificationPreferences,
    votes,
    betterFeedbackBoard: {
      async findMany(args) {
        const where = (args as { where: FakeWhere }).where;
        return boards.filter((board) => matchesScopeWhere(board.scope, where));
      },
      async findFirst(args) {
        const where = (args as { where: { id?: string; slug?: string } & FakeWhere }).where;
        return (
          boards.find(
            (board) =>
              (!where.id || board.id === where.id) &&
              (!where.slug || board.slug === where.slug) &&
              matchesScopeWhere(board.scope, where)
          ) ?? null
        );
      }
    },
    betterFeedbackStatus: {
      async findMany(args) {
        const where = (args as { where: { boardId?: string } }).where;
        return statuses
          .filter((status) => !where.boardId || status.boardId === where.boardId)
          .sort((left, right) => left.position - right.position);
      },
      async findFirst(args) {
        const where = (args as { where: { id?: string; boardId?: string; isDefault?: boolean } }).where;
        return (
          statuses.find(
            (status) =>
              (!where.id || status.id === where.id) &&
              (!where.boardId || status.boardId === where.boardId) &&
              (where.isDefault === undefined || status.isDefault === where.isDefault)
          ) ??
          null
        );
      }
    },
    betterFeedbackFeedback: {
      async findFirst(args) {
        const where = (args as { where?: { id?: string; visibility?: string } & FakeWhere }).where;

        if (!where?.id) return null;

        const row =
          feedback.find(
            (item) =>
              item.id === where.id &&
              (!where.visibility || item.visibility === where.visibility) &&
              matchesScopeWhere(item.scope, where)
          ) ?? null;

        return row ? withCommentCount(row) : null;
      },
      async create(args) {
        const data = (args as { data: Record<string, unknown> }).data;
        const row: NonNullable<FeedbackRow> = {
          id: `feedback_${feedback.length + 1}`,
          boardId: data.boardId as string,
          statusId: data.statusId as string,
          title: data.title as string,
          description: (data.description as string | null | undefined) ?? null,
          metadata: data.metadata ?? null,
          priority: (data.priority as number | null | undefined) ?? null,
          authorSnapshot: data.authorSnapshot ?? null,
          scope: data.scope ?? null,
          visibility: (data.visibility as FeedbackRow["visibility"] | undefined) ?? "visible",
          moderation: null,
          upvotes: 0,
          downvotes: 0,
          score: 0,
          createdAt,
          updatedAt: createdAt
        };
        feedback.push(row);
        return withCommentCount(row);
      },
      async findMany(args) {
        const where = (args as { where: { boardId: string; visibility?: string } & FakeWhere }).where;
        return feedback
          .filter(
            (item) =>
              item.boardId === where.boardId &&
              (where.visibility === undefined || item.visibility === where.visibility) &&
              matchesScopeWhere(item.scope, where)
          )
          .map(withCommentCount);
      },
      async update(args) {
        const input = args as {
          where: { id: string };
          data: {
            statusId?: string;
            visibility?: FeedbackRow["visibility"];
            moderation?: unknown;
            metadata?: unknown;
            priority?: number | null;
            upvotes?: number;
            downvotes?: number;
            score?: number;
          };
        };
        const row = feedback.find((item) => item.id === input.where.id);

        if (!row) {
          throw new Error("Feedback item not found");
        }

        if (input.data.statusId !== undefined) row.statusId = input.data.statusId;
        if (input.data.visibility !== undefined) row.visibility = input.data.visibility;
        if (input.data.moderation !== undefined) row.moderation = input.data.moderation;
        if (input.data.metadata !== undefined) row.metadata = input.data.metadata;
        if (input.data.priority !== undefined) row.priority = input.data.priority;
        if (input.data.upvotes !== undefined) row.upvotes = input.data.upvotes;
        if (input.data.downvotes !== undefined) row.downvotes = input.data.downvotes;
        if (input.data.score !== undefined) row.score = input.data.score;
        return withCommentCount(row);
      }
    },
    betterFeedbackVote: {
      async upsert(args) {
        const input = args as {
          where: { feedbackId_voterId: { feedbackId: string; voterId: string } };
          create: { feedbackId: string; voterId: string; value: 1 | -1; voterSnapshot?: unknown; scope?: unknown };
          update: { value: 1 | -1; voterSnapshot?: unknown; scope?: unknown };
        };
        const existing = votes.find(
          (vote) =>
            vote.feedbackId === input.where.feedbackId_voterId.feedbackId &&
            vote.voterId === input.where.feedbackId_voterId.voterId
        );

        if (existing) {
          existing.value = input.update.value;
          existing.voterSnapshot = input.update.voterSnapshot ?? existing.voterSnapshot;
          existing.scope = input.update.scope ?? existing.scope;
          existing.updatedAt = new Date();
        } else {
          votes.push({
            id: `vote_${votes.length + 1}`,
            feedbackId: input.create.feedbackId,
            voterId: input.create.voterId,
            voterSnapshot: input.create.voterSnapshot ?? null,
            value: input.create.value,
            scope: input.create.scope ?? null,
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }

        return {};
      },
      async deleteMany(args) {
        const where = (args as { where: { feedbackId: string; voterId: string } }).where;
        const index = votes.findIndex(
          (vote) => vote.feedbackId === where.feedbackId && vote.voterId === where.voterId
        );

        if (index >= 0) {
          votes.splice(index, 1);
        }

        return {};
      },
      async findMany(args) {
        const where = (args as { where: { feedbackId: string; voterId?: string } & FakeWhere }).where;
        return votes.filter(
          (vote) =>
            vote.feedbackId === where.feedbackId &&
            (!where.voterId || vote.voterId === where.voterId) &&
            matchesScopeWhere(vote.scope, where)
        );
      }
    },
    betterFeedbackComment: {
      async create(args) {
        const data = (args as { data: Record<string, unknown> }).data;
        const row: CommentRow = {
          id: `comment_${comments.length + 1}`,
          feedbackId: data.feedbackId as string,
          body: data.body as string,
          authorSnapshot: data.authorSnapshot ?? null,
          scope: data.scope ?? null,
          visibility: (data.visibility as CommentRow["visibility"] | undefined) ?? "visible",
          createdAt,
          updatedAt: createdAt
        };
        comments.push(row);
        return row;
      },
      async findFirst(args) {
        const where = (args as {
          where: { id?: string; visibility?: string | { not: string } } & FakeWhere;
        }).where;
        return (
          comments.find((comment) => {
            const visibilityMatches =
              typeof where.visibility === "string"
                ? comment.visibility === where.visibility
                : where.visibility
                  ? comment.visibility !== where.visibility.not
                  : true;
            return (
              (!where.id || comment.id === where.id) &&
              visibilityMatches &&
              matchesScopeWhere(comment.scope, where)
            );
          }) ?? null
        );
      },
      async findMany(args) {
        const where = (args as { where: { feedbackId: string; visibility: string | { not: string } } & FakeWhere }).where;
        return comments.filter(
          (comment) => {
            const visibilityMatches =
              typeof where.visibility === "string"
                ? comment.visibility === where.visibility
                : comment.visibility !== where.visibility.not;
            return comment.feedbackId === where.feedbackId && visibilityMatches && matchesScopeWhere(comment.scope, where);
          }
        );
      },
      async update(args) {
        const input = args as { where: { id: string }; data: { feedbackId?: string; visibility?: string; updatedAt?: Date } };
        const row = comments.find((comment) => comment.id === input.where.id);

        if (!row) {
          throw new Error("Comment not found");
        }

        if (input.data.feedbackId) row.feedbackId = input.data.feedbackId;
        if (input.data.visibility) row.visibility = input.data.visibility as CommentRow["visibility"];
        if (input.data.updatedAt) row.updatedAt = input.data.updatedAt;
        return row;
      }
    },
    betterFeedbackAttachment: {
      async findFirst(args) {
        const where = (args as { where: { id?: string; visibility?: string } & FakeWhere }).where;
        return (
          attachments.find(
            (attachment) =>
              (!where.id || attachment.id === where.id) &&
              (!where.visibility || attachment.visibility === where.visibility) &&
              matchesScopeWhere(attachment.scope, where)
          ) ?? null
        );
      },
      async create(args) {
        const data = (args as { data: Record<string, unknown> }).data;
        const row: AttachmentRow = {
          id: `attachment_${attachments.length + 1}`,
          feedbackId: data.feedbackId as string,
          objectKey: data.objectKey as string,
          fileName: data.fileName as string,
          contentType: data.contentType as string,
          byteSize: data.byteSize as number,
          uploaderSnapshot: data.uploaderSnapshot ?? null,
          scope: data.scope ?? null,
          visibility: "visible",
          uploadUrl: (data.uploadUrl as string | undefined) ?? null,
          createdAt,
          updatedAt: createdAt
        };
        attachments.push(row);
        return row;
      },
      async findMany(args) {
        const where = (args as { where: { feedbackId: string; visibility: string } & FakeWhere }).where;
        return attachments.filter(
          (attachment) =>
            attachment.feedbackId === where.feedbackId &&
            attachment.visibility === where.visibility &&
            matchesScopeWhere(attachment.scope, where)
        );
      },
      async update(args) {
        const input = args as { where: { id: string }; data: { feedbackId?: string; visibility?: string; updatedAt?: Date } };
        const row = attachments.find((attachment) => attachment.id === input.where.id);

        if (!row) {
          throw new Error("Attachment not found");
        }

        if (input.data.feedbackId) row.feedbackId = input.data.feedbackId;
        if (input.data.visibility) row.visibility = input.data.visibility as AttachmentRow["visibility"];
        if (input.data.updatedAt) row.updatedAt = input.data.updatedAt;
        return row;
      }
    },
    betterFeedbackNotificationPreference: {
      async findFirst(args) {
        const where = (args as {
          where: {
            id?: string;
            userId?: string;
            boardId?: string | null;
            feedbackId?: string | null;
            channel?: string;
          } & FakeWhere;
        }).where;

        return (
          notificationPreferences.find(
            (preference) =>
              (!where.id || preference.id === where.id) &&
              (!where.userId || preference.userId === where.userId) &&
              (where.boardId === undefined || preference.boardId === where.boardId) &&
              (where.feedbackId === undefined || preference.feedbackId === where.feedbackId) &&
              (!where.channel || preference.channel === where.channel) &&
              matchesScopeWhere(preference.scope, where)
          ) ?? null
        );
      },
      async create(args) {
        const data = (args as { data: Record<string, unknown> }).data;
        const row: NotificationPreferenceRow = {
          id: `preference_${notificationPreferences.length + 1}`,
          userId: data.userId as string,
          boardId: (data.boardId as string | null | undefined) ?? null,
          feedbackId: (data.feedbackId as string | null | undefined) ?? null,
          channel: data.channel as NotificationPreferenceRow["channel"],
          enabled: data.enabled as boolean,
          scope: data.scope ?? null,
          createdAt,
          updatedAt: createdAt
        };
        notificationPreferences.push(row);
        return row;
      },
      async findMany(args) {
        const where = (args as {
          where: {
            userId?: string;
            boardId?: string | null;
            feedbackId?: string | null;
          } & FakeWhere;
        }).where;

        return notificationPreferences.filter(
          (preference) =>
            (!where.userId || preference.userId === where.userId) &&
            (where.boardId === undefined || preference.boardId === where.boardId) &&
            (where.feedbackId === undefined || preference.feedbackId === where.feedbackId) &&
            matchesScopeWhere(preference.scope, where)
        );
      },
      async update(args) {
        const input = args as { where: { id: string }; data: { enabled?: boolean } };
        const row = notificationPreferences.find((preference) => preference.id === input.where.id);

        if (!row) {
          throw new Error("Notification preference not found");
        }

        if (input.data.enabled !== undefined) row.enabled = input.data.enabled;
        row.updatedAt = new Date();
        return row;
      }
    },
    betterFeedbackActivity: {
      async create(args) {
        activity.push(args);
        return args;
      }
    }
  };
};

test("declares the Prisma adapter as the first proof path", () => {
  expect(betterFeedbackPrisma).toEqual({
    adapter: "prisma-postgres",
    status: "first-proof-path"
  });
});

test("passes the shared repository contract suite", async () => {
  const scope: ScopeRef = { type: "team", id: "team_a" };
  const clientsByRepository = new WeakMap<BetterFeedbackRepository, ReturnType<typeof createFakePrisma>>();

  const result = await runRepositoryContractSuite({
    createRepository: () => {
      const prisma = createFakePrisma();
      const repository = createPrismaBetterFeedbackRepository(prisma);
      clientsByRepository.set(repository, prisma);
      return repository;
    },
    scope,
    listActivityEvents: (repository) =>
      clientsByRepository
        .get(repository)
        ?.activity.map((entry) => (entry as { data: ActivityEvent }).data) ?? []
  });

  expect(result.scenarios).toContain("feedback CRUD and scope isolation");
  expect(result.scenarios).toContain("vote counts and current user vote state");
  expect(result.scenarios).toContain("attachments and soft deletion");
});

test("generates app-owned Prisma schema with default and custom prefixes", () => {
  const schema = createPrismaSchema();
  const customSchema = createPrismaSchema({ tablePrefix: "acme_feedback_" });

  expect(schema).toContain("@@map(\"betterfeedback_boards\")");
  expect(schema).toContain("model BetterFeedbackFeedback");
  expect(schema).toContain("model BetterFeedbackVote");
  expect(schema).toContain("model BetterFeedbackAttachment");
  expect(schema).toContain("model BetterFeedbackNotificationPreference");
  expect(schema).toContain('votePresentation String   @default("net_score")');
  expect(schema).toContain("commentsEnabled Boolean  @default(true)");
  expect(schema).toContain("icon            String?");
  expect(schema).toContain("color           String?");
  expect(schema).toContain('visibility String   @default("public")');
  expect(schema).toContain("behavior  Json?");
  expect(schema).toContain("feedbackId  String?");
  expect(schema).toContain("uploadUrl      String?");
  expect(schema).toContain("visibility     String   @default(\"visible\")");
  expect(schema).toContain("authorSnapshot Json?");
  expect(schema).toContain("metadata       Json?");
  expect(schema).toContain("priority       Int?");
  expect(customSchema).toContain("@@map(\"acme_feedback_feedback\")");
});

test("generates Postgres migration SQL for the MVP persistence surface", () => {
  const sql = createPostgresMigrationSql({ tablePrefix: "acme_feedback_" });

  expect(sql).toContain("CREATE TABLE \"acme_feedback_boards\"");
  expect(sql).toContain("\"icon\" text");
  expect(sql).toContain("\"color\" text");
  expect(sql).toContain("\"votePresentation\" text NOT NULL DEFAULT 'net_score'");
  expect(sql).toContain("\"commentsEnabled\" boolean NOT NULL DEFAULT true");
  expect(sql).toContain("\"behavior\" jsonb");
  expect(sql).toContain("CREATE TABLE \"acme_feedback_feedback\"");
  expect(sql).toContain("CREATE TABLE \"acme_feedback_notification_preferences\"");
  expect(sql).toContain("CREATE TABLE \"acme_feedback_activity\"");
  expect(sql).toContain("\"feedbackId\" text");
  expect(sql).toContain("\"authorSnapshot\" jsonb");
  expect(sql).toContain("\"metadata\" jsonb");
  expect(sql).toContain("\"priority\" integer");
  expect(sql).toContain("\"uploadUrl\" text");
  expect(sql).toContain("\"visibility\" text NOT NULL DEFAULT 'visible'");
  expect(sql).toContain("\"scope\" jsonb");
  expect(sql).toContain("CREATE INDEX \"acme_feedback_feedback_board_priority_idx\"");
});

test("generates idempotent Postgres seed SQL for the default board bootstrap", () => {
  const sql = createPostgresSeedSql({ tablePrefix: "acme_feedback_" });

  expect(sql).toContain('INSERT INTO "acme_feedback_boards"');
  expect(sql).toContain('INSERT INTO "acme_feedback_statuses"');
  expect(sql).toContain("ON CONFLICT (\"id\") DO UPDATE SET");
  expect(sql).toContain("'board_bug_reports'");
  expect(sql).toContain("'bug-reports'");
  expect(sql).toContain("'board_feature_requests'");
  expect(sql).toContain("'feature-requests'");
  expect(sql).toContain("'status_bug_reported'");
  expect(sql).toContain("'status_feature_requested'");
});

test("persists feedback through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };

  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Link GitHub issues from feedback"
  });
  const listed = await listFeedback(config, { boardSlug: "feedback" });

  expect(created.ok).toBe(true);
  expect(listed.ok).toBe(true);

  if (!created.ok || !listed.ok) return;

  expect(created.feedback).toMatchObject({
    id: "feedback_1",
    title: "Link GitHub issues from feedback",
    author: {
      id: "user_1",
      displayName: "Ada",
      imageUrl: null
    },
    scope: { type: "team", id: "team_a" }
  });
  expect(prisma.feedback[0]?.authorSnapshot).toMatchObject({
    id: "user_1",
    displayName: "Ada",
    email: "ada@example.com",
    imageUrl: null
  });
  expect(listed.feedback.map((item) => item.title)).toEqual(["Link GitHub issues from feedback"]);
  expect(prisma.activity).toHaveLength(1);
});

test("persists moderated submissions as hidden through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  prisma.boards[0] = {
    ...prisma.boards[0]!,
    submissionMode: "moderated_post"
  };
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };

  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Hold this for review"
  });
  const listed = await listFeedback(config, { boardSlug: "feedback" });

  expect(created).toMatchObject({
    ok: true,
    feedback: {
      title: "Hold this for review",
      visibility: "hidden"
    }
  });
  expect(listed.ok && listed.feedback.map((item) => item.title)).toEqual(["Hold this for review"]);
  expect(prisma.feedback[0]?.visibility).toBe("hidden");
  const shown = created.ok ? await moderateFeedback(config, { feedbackId: created.feedback.id, action: "show" }) : created;
  expect(shown).toMatchObject({
    ok: true,
    feedback: {
      title: "Hold this for review",
      visibility: "visible"
    }
  });
});

test("lists boards through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const boards = await repository.listBoards({ scope: { type: "team", id: "team_a" } });
  const statuses = await repository.listStatusesByBoard("board_1");

  expect(boards).toMatchObject([
    {
      id: "board_1",
      slug: "feedback",
      icon: "message-square",
      color: "#2563eb",
      metadata: { category: "product" },
      scope: { type: "team", id: "team_a" }
    }
  ]);
  expect(statuses).toMatchObject([
    {
      id: "status_1",
      color: "#f59e0b",
      icon: "circle-dot",
      visibility: "public",
      behavior: { startsReview: true }
    }
  ]);
});

test("persists votes through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };

  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Vote from Prisma"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const upvoted = await voteFeedback(config, { feedbackId: created.feedback.id, value: 1 });
  const listedAfterUpvote = await listFeedback(config, { boardSlug: "feedback" });
  const downvoted = await voteFeedback(config, { feedbackId: created.feedback.id, value: -1 });
  const cleared = await voteFeedback(config, { feedbackId: created.feedback.id, value: null });

  expect(upvoted).toMatchObject({
    ok: true,
    feedback: { upvotes: 1, downvotes: 0, score: 1, currentUserVote: 1 }
  });
  expect(listedAfterUpvote).toMatchObject({
    ok: true,
    feedback: [{ currentUserVote: 1 }]
  });
  expect(downvoted).toMatchObject({
    ok: true,
    feedback: { upvotes: 0, downvotes: 1, score: -1, currentUserVote: -1 }
  });
  expect(cleared).toMatchObject({
    ok: true,
    feedback: { upvotes: 0, downvotes: 0, score: 0, currentUserVote: null }
  });
  expect(prisma.votes).toEqual([]);
});

test("persists comments through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };

  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Comment from Prisma"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const commented = await createComment(config, {
    feedbackId: created.feedback.id,
    body: "This needs a screenshot and a reproduction."
  });
  const listed = await listComments(config, { feedbackId: created.feedback.id });
  const hidden = commented.ok
    ? await moderateComment(config, { commentId: commented.comment.id, action: "hide" })
    : commented;
  const listedAfterHide = await listComments(config, { feedbackId: created.feedback.id });
  const moderationListedAfterHide = await listComments(config, {
    feedbackId: created.feedback.id,
    includeModerated: true
  });
  const deleted = commented.ok
    ? await moderateComment(config, { commentId: commented.comment.id, action: "delete" })
    : commented;
  const listedAfterDelete = await listComments(config, { feedbackId: created.feedback.id });
  const feedback = await listFeedback(config, { boardSlug: "feedback" });

  expect(commented).toMatchObject({
    ok: true,
    comment: {
      id: "comment_1",
      feedbackId: "feedback_1",
      body: "This needs a screenshot and a reproduction.",
      author: { id: "user_1", displayName: "Ada" },
      scope: { type: "team", id: "team_a" }
    }
  });
  expect(listed.ok && listed.comments.map((comment) => comment.body)).toEqual([
    "This needs a screenshot and a reproduction."
  ]);
  expect(hidden).toMatchObject({
    ok: true,
    comment: { id: "comment_1", visibility: "hidden" }
  });
  expect(listedAfterHide).toMatchObject({
    ok: true,
    comments: []
  });
  expect(moderationListedAfterHide).toMatchObject({
    ok: true,
    comments: [{ id: "comment_1", visibility: "hidden" }]
  });
  expect(deleted).toMatchObject({
    ok: true,
    comment: { id: "comment_1", visibility: "deleted" }
  });
  expect(listedAfterDelete).toMatchObject({
    ok: true,
    comments: []
  });
  expect(feedback).toMatchObject({
    ok: true,
    feedback: [{ id: "feedback_1", commentCount: 0 }]
  });
  expect(prisma.comments).toHaveLength(1);
  expect(prisma.comments[0]).toMatchObject({ visibility: "deleted" });
});

test("persists attachments through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true }),
    attachments: {
      allowedContentTypes: ["image/png"],
      maxByteSize: 1024,
      maxPerFeedback: 2
    },
    storage: {
      async createUpload(input: StorageUploadRequest) {
        return {
          objectKey: `feedback/${input.feedbackId}/${input.fileName}`,
          uploadUrl: `https://storage.test/upload/${input.fileName}`
        };
      },
      async getDownloadUrl(input: StorageAccessRequest) {
        return { url: `https://storage.test/download/${input.attachment.objectKey}` };
      },
      async deleteObject() {}
    }
  };
  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Attachment from Prisma"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const attached = await createAttachment(config, {
    feedbackId: created.feedback.id,
    fileName: "bug.png",
    contentType: "image/png",
    byteSize: 42
  });
  const listed = await listAttachments(config, { feedbackId: created.feedback.id });
  const access = await getAttachmentAccess(config, { attachmentId: "attachment_1" });
  const deleted = await deleteAttachment(config, { attachmentId: "attachment_1" });
  const listedAfterDelete = await listAttachments(config, { feedbackId: created.feedback.id });

  expect(attached).toMatchObject({
    ok: true,
    attachment: {
      id: "attachment_1",
      fileName: "bug.png",
      uploadUrl: "https://storage.test/upload/bug.png",
      scope: { type: "team", id: "team_a" }
    }
  });
  expect(listed.ok && listed.attachments.map((attachment) => attachment.fileName)).toEqual(["bug.png"]);
  expect(access).toMatchObject({
    ok: true,
    attachment: { accessUrl: "https://storage.test/download/feedback/feedback_1/bug.png" }
  });
  expect(deleted).toMatchObject({
    ok: true,
    attachment: { id: "attachment_1", visibility: "deleted" }
  });
  expect(listedAfterDelete.ok && listedAfterDelete.attachments).toEqual([]);
  expect(prisma.attachments).toHaveLength(1);
});

test("persists notification preferences through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };
  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Preference from Prisma"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const boardPreference = await repository.setNotificationPreference({
    userId: "user_1",
    channel: "email",
    enabled: false,
    boardId: "board_1",
    scope: { type: "team", id: "team_a" }
  });
  const updatedBoardPreference = await repository.setNotificationPreference({
    userId: "user_1",
    channel: "email",
    enabled: true,
    boardId: "board_1",
    scope: { type: "team", id: "team_a" }
  });
  const itemPreference = await repository.setNotificationPreference({
    userId: "user_1",
    channel: "email",
    enabled: false,
    boardId: "board_1",
    feedbackId: created.feedback.id,
    scope: { type: "team", id: "team_a" }
  });
  const listed = await repository.listNotificationPreferences({
    userId: "user_1",
    scope: { type: "team", id: "team_a" }
  });
  const decision = await createRepositoryNotificationPreferenceAdapter(repository)({
    channel: "email",
    event: "feedback.status_changed",
    board: {
      id: "board_1",
      slug: "feedback",
      name: "Feedback",
      description: "Product feedback",
      visibility: "authenticated",
      submissionMode: "public_post",
      votingMode: "upvote_downvote",
      votePresentation: "net_score",
      defaultStatusId: "status_1",
      scope: { type: "team", id: "team_a" },
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString()
    },
    feedback: created.feedback,
    recipient: { id: "user_1", email: "ada@example.com" },
    ctx: {}
  });

  expect(boardPreference).toMatchObject({ id: "preference_1", enabled: false, boardId: "board_1" });
  expect(updatedBoardPreference).toMatchObject({ id: "preference_1", enabled: true });
  expect(itemPreference).toMatchObject({ id: "preference_2", enabled: false, feedbackId: created.feedback.id });
  expect(listed.map((preference) => preference.id)).toEqual(["preference_1", "preference_2"]);
  expect(decision).toEqual({ allow: false, reason: "feedback-unsubscribed" });
  expect(prisma.notificationPreferences).toHaveLength(2);
});

test("persists moderation state through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };

  const source = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Duplicate Prisma feedback"
  });
  const target = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Canonical Prisma feedback"
  });

  expect(source.ok).toBe(true);
  expect(target.ok).toBe(true);
  if (!source.ok || !target.ok) return;

  const statusChanged = await changeFeedbackStatus(config, {
    feedbackId: source.feedback.id,
    statusId: "status_1"
  });
  const locked = await moderateFeedback(config, { feedbackId: source.feedback.id, action: "lock" });
  const duplicate = await markFeedbackDuplicate(config, {
    feedbackId: source.feedback.id,
    duplicateOfId: target.feedback.id
  });
  const merged = await mergeFeedback(config, {
    feedbackId: source.feedback.id,
    targetFeedbackId: target.feedback.id
  });

  expect(statusChanged).toMatchObject({ ok: true, feedback: { statusId: "status_1" } });
  expect(locked.ok && typeof locked.feedback.lockedAt).toBe("string");
  expect(duplicate).toMatchObject({ ok: true, feedback: { duplicateOfId: target.feedback.id } });
  expect(merged).toMatchObject({
    ok: true,
    feedback: { mergedIntoId: target.feedback.id, visibility: "deleted" }
  });
  expect(prisma.feedback[0]?.moderation).toMatchObject({
    duplicateOfId: target.feedback.id,
    mergedIntoId: target.feedback.id
  });
});

test("persists explicit merge data movement through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };
  const source = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Duplicate with data"
  });
  const target = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Canonical with data"
  });

  expect(source.ok).toBe(true);
  expect(target.ok).toBe(true);
  if (!source.ok || !target.ok) return;

  await voteFeedback(config, { feedbackId: source.feedback.id, value: -1 });
  await createComment(config, { feedbackId: source.feedback.id, body: "Move me to canonical." });
  await repository.createAttachment({
    feedbackId: source.feedback.id,
    objectKey: "feedback/source/error.log",
    fileName: "error.log",
    contentType: "text/plain",
    byteSize: 128,
    scope: { type: "team", id: "team_a" }
  });

  const moved = await mergeFeedback(config, {
    feedbackId: source.feedback.id,
    targetFeedbackId: target.feedback.id,
    votes: "move",
    comments: "move",
    attachments: "move"
  });

  expect(moved).toMatchObject({ ok: true, feedback: { mergedIntoId: target.feedback.id } });
  expect(prisma.votes.filter((vote) => vote.feedbackId === source.feedback.id)).toHaveLength(0);
  expect(prisma.votes.filter((vote) => vote.feedbackId === target.feedback.id)).toHaveLength(1);
  expect(prisma.comments.filter((comment) => comment.feedbackId === source.feedback.id)).toHaveLength(0);
  expect(prisma.comments.filter((comment) => comment.feedbackId === target.feedback.id)).toHaveLength(1);
  expect(prisma.attachments.filter((attachment) => attachment.feedbackId === source.feedback.id)).toHaveLength(0);
  expect(prisma.attachments.filter((attachment) => attachment.feedbackId === target.feedback.id)).toHaveLength(1);
  expect(prisma.feedback.find((item) => item.id === source.feedback.id)).toMatchObject({
    upvotes: 0,
    downvotes: 0,
    score: 0
  });
  expect(prisma.feedback.find((item) => item.id === target.feedback.id)).toMatchObject({
    upvotes: 0,
    downvotes: 1,
    score: -1
  });
  expect(prisma.activity.at(-1)).toMatchObject({
    data: {
    name: "feedback.merged",
    metadata: {
      targetFeedbackId: target.feedback.id,
      votes: "move",
      comments: "move",
      attachments: "move"
    }
    }
  });
});

test("persists triage metadata and manual priority through the Prisma repository contract", async () => {
  const prisma = createFakePrisma();
  const repository = createPrismaBetterFeedbackRepository(prisma);
  const config = {
    mode: "scoped" as const,
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" }),
    currentUser: createStaticUserAdapter({
      id: "user_1",
      displayName: "Ada",
      email: "ada@example.com"
    }),
    permissions: createStaticPermissionAdapter({ allow: true })
  };

  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Prioritize this from Prisma"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const triaged = await updateFeedbackTriage(config, {
    feedbackId: created.feedback.id,
    priority: 90,
    metadata: { severity: "high", source: "admin" }
  });
  const listed = await listFeedback(config, { boardSlug: "feedback", includeModerated: true });

  expect(triaged).toMatchObject({
    ok: true,
    feedback: {
      id: created.feedback.id,
      priority: 90,
      metadata: { severity: "high", source: "admin" }
    }
  });
  expect(listed).toMatchObject({
    ok: true,
    feedback: [{ priority: 90, metadata: { severity: "high", source: "admin" } }]
  });
  expect(prisma.feedback[0]).toMatchObject({
    priority: 90,
    metadata: { severity: "high", source: "admin" }
  });
});
