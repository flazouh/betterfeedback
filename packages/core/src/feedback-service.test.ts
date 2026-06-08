import { expect, test } from "bun:test";
import {
  createAttachment,
  changeFeedbackStatus,
  createComment,
  createFeedback,
  deleteAttachment,
  getAttachmentAccess,
  getBoard,
  listAttachments,
  listBoards,
  listComments,
  listFeedback,
  markFeedbackDuplicate,
  mergeFeedback,
  moderateComment,
  moderateFeedback,
  runBetterFeedbackExport,
  runBetterFeedbackImportDryRun,
  setNotificationPreference,
  updateFeedbackTriage,
  voteFeedback,
  type FeedbackServiceConfig
} from "./feedback-service";
import { InMemoryBetterFeedbackRepository } from "./memory-repository";
import {
  createStaticPermissionAdapter,
  createStaticScopeResolver,
  createStaticUserAdapter
} from "./testing";

const createConfig = (
  overrides: Partial<FeedbackServiceConfig> = {}
): FeedbackServiceConfig => ({
  mode: "single-scope",
  repository: new InMemoryBetterFeedbackRepository(),
  currentUser: createStaticUserAdapter({
    id: "user_1",
    displayName: "Ada",
    email: "ada@example.com"
  }),
  permissions: createStaticPermissionAdapter({ allow: true }),
  ...overrides
});

test("runs exports through permission checks and records audit activity", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const permissionCalls: unknown[] = [];
  const result = await runBetterFeedbackExport(
    createConfig({
      repository,
      permissions: async (user, action, resource, ctx) => {
        permissionCalls.push({ user, action, resource, ctx });
        return { allow: true };
      }
    }),
    {
      data: repository.data,
      generatedAt: "2026-06-08T01:00:00.000Z",
      includeAttachmentUrls: true,
      snapshotFields: ["id", "displayName"]
    },
    { requestId: "req_export" }
  );

  expect(result.ok).toBe(true);
  expect(permissionCalls).toMatchObject([
    {
      action: "export.run",
      resource: {
        type: "export",
        id: "export",
        metadata: {
          operation: "export",
          includeAttachmentUrls: true,
          snapshotFields: ["id", "displayName"]
        }
      },
      ctx: {
        requestId: "req_export"
      }
    }
  ]);

  if (!result.ok) return;

  expect(result.payload).toMatchObject({
    format: "betterfeedback.export",
    generatedAt: "2026-06-08T01:00:00.000Z",
    redaction: {
      snapshotFields: ["id", "displayName"],
      attachmentUrlsIncluded: true
    }
  });
  expect(repository.data.activity).toHaveLength(1);
  expect(repository.data.activity[0]).toMatchObject({
    name: "export.created",
    resource: { type: "export" },
    actor: { id: "user_1", displayName: "Ada", email: "ada@example.com" },
    after: {
      counts: expect.objectContaining({ boards: 1, statuses: 1 }),
      redaction: {
        snapshotFields: ["id", "displayName"],
        attachmentUrlsIncluded: true
      }
    }
  });
});

test("fails closed when export permission is denied", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const result = await runBetterFeedbackExport(
    createConfig({
      repository,
      permissions: createStaticPermissionAdapter({ allow: false, reason: "auditors-only" })
    }),
    { data: repository.data }
  );

  expect(result).toMatchObject({
    ok: false,
    reason: "permission_denied",
    detail: { allow: false, reason: "permission_denied", detail: "auditors-only" }
  });
  expect(repository.data.activity).toEqual([]);
});

test("runs import dry-runs through permission checks and records audit activity", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const exported = await runBetterFeedbackExport(
    createConfig({ repository }),
    { data: repository.data, generatedAt: "2026-06-08T01:00:00.000Z" }
  );

  expect(exported.ok).toBe(true);
  if (!exported.ok) return;

  const importRepository = new InMemoryBetterFeedbackRepository();
  const permissionCalls: unknown[] = [];
  const result = await runBetterFeedbackImportDryRun(
    createConfig({
      repository: importRepository,
      permissions: async (user, action, resource, ctx) => {
        permissionCalls.push({ user, action, resource, ctx });
        return { allow: true };
      }
    }),
    {
      payload: exported.payload,
      existing: importRepository.data
    },
    { requestId: "req_import" }
  );

  expect(result.ok).toBe(true);
  expect(permissionCalls).toMatchObject([
    {
      action: "import.run",
      resource: {
        type: "import",
        id: "import_dry_run",
        metadata: {
          operation: "import_dry_run",
          attachmentUrlsIncluded: false,
          snapshotFields: ["id"]
        }
      },
      ctx: {
        requestId: "req_import"
      }
    }
  ]);

  if (!result.ok) return;

  expect(result.report.counts.boards).toBe(1);
  expect(importRepository.data.activity).toHaveLength(1);
  expect(importRepository.data.activity[0]).toMatchObject({
    name: "import.dry_run",
    resource: { type: "import" },
    actor: { id: "user_1" },
    after: {
      ok: true,
      counts: expect.objectContaining({ boards: 1, statuses: 1 }),
      redaction: {
        snapshotFields: ["id"],
        attachmentUrlsIncluded: false
      }
    }
  });
});

test("import dry-run permission is separate from export permission", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const exported = await runBetterFeedbackExport(
    createConfig({
      repository,
      permissions: async (_user, action) =>
        action === "export.run" ? { allow: true } : { allow: false, reason: "imports-disabled" }
    }),
    { data: repository.data }
  );

  expect(exported.ok).toBe(true);
  if (!exported.ok) return;

  const importRepository = new InMemoryBetterFeedbackRepository();
  const result = await runBetterFeedbackImportDryRun(
    createConfig({
      repository: importRepository,
      permissions: async (_user, action) =>
        action === "export.run" ? { allow: true } : { allow: false, reason: "imports-disabled" }
    }),
    {
      payload: exported.payload,
      existing: importRepository.data
    }
  );

  expect(result).toMatchObject({
    ok: false,
    reason: "permission_denied",
    detail: { allow: false, reason: "permission_denied", detail: "imports-disabled" }
  });
  expect(importRepository.data.activity).toEqual([]);
});

test("creates feedback with an author snapshot and activity event", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const result = await createFeedback(
    createConfig({ repository }),
    {
      boardSlug: "feedback",
      title: "Ship dark mode",
      description: "The settings page gets bright at night."
    },
    { requestId: "req_1" }
  );

  expect(result.ok).toBe(true);

  if (!result.ok) return;

  expect(result.feedback).toMatchObject({
    id: "feedback_1",
    boardId: "board_default",
    statusId: "status_new",
    title: "Ship dark mode",
    description: "The settings page gets bright at night.",
    author: {
      id: "user_1",
      displayName: "Ada",
      imageUrl: null
    },
    upvotes: 0,
    downvotes: 0,
    score: 0,
    commentCount: 0
  });

  expect(repository.data.activity).toHaveLength(1);
  expect(repository.data.feedback[0]?.author).toMatchObject({
    id: "user_1",
    displayName: "Ada",
    email: "ada@example.com",
    imageUrl: null
  });
  expect(repository.data.activity[0]).toMatchObject({
    name: "feedback.created",
    resource: { type: "feedback", id: "feedback_1" },
    actor: { id: "user_1" }
  });
});

test("applies privacy snapshot fields when creating feedback", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const result = await createFeedback(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com",
        customer: {
          plan: "pro"
        }
      }),
      privacy: {
        snapshotFields: ["id", "displayName", "email", "customer"],
        publicSnapshotFields: ["id", "displayName"]
      }
    }),
    {
      boardSlug: "feedback",
      title: "Keep customer metadata intentional"
    }
  );

  expect(result.ok).toBe(true);

  if (!result.ok) return;

  expect(result.feedback.author).toEqual({
    id: "user_1",
    displayName: "Ada"
  });
  expect(repository.data.feedback[0]?.author).toEqual({
    id: "user_1",
    displayName: "Ada",
    email: "ada@example.com",
    customer: {
      plan: "pro"
    }
  });
  expect(repository.data.activity[0]?.actor).toEqual(repository.data.feedback[0]?.author);
});

test("redacts rich customer snapshots from public responses while preserving moderation context", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const privacy = {
    snapshotFields: ["id", "displayName", "email", "customer"] as const,
    publicSnapshotFields: ["id", "displayName"] as const
  };
  const authorConfig = createConfig({
    repository,
    privacy,
    currentUser: createStaticUserAdapter({
      id: "author_1",
      displayName: "Ada",
      email: "ada@example.com",
      customer: { plan: "enterprise" }
    })
  });
  const voterConfig = createConfig({
    repository,
    privacy,
    currentUser: createStaticUserAdapter({
      id: "voter_1",
      displayName: "Grace",
      email: "grace@example.com",
      customer: { plan: "team" }
    })
  });
  const moderatorConfig = createConfig({
    repository,
    privacy,
    currentUser: createStaticUserAdapter({
      id: "moderator_1",
      displayName: "Moderator",
      email: "moderator@example.com"
    })
  });

  const created = await createFeedback(authorConfig, {
    boardSlug: "feedback",
    title: "Keep runtime privacy tight"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  await voteFeedback(voterConfig, { feedbackId: created.feedback.id, value: 1 });

  const publicList = await listFeedback(authorConfig, { boardSlug: "feedback" });
  const moderationList = await listFeedback(moderatorConfig, { boardSlug: "feedback", includeModerated: true });

  expect(publicList).toMatchObject({
    ok: true,
    feedback: [
      {
        author: {
          id: "author_1",
          displayName: "Ada"
        }
      }
    ]
  });
  expect(publicList.ok && publicList.feedback[0]?.author).not.toHaveProperty("email");
  expect(publicList.ok && publicList.feedback[0]?.author).not.toHaveProperty("customer");
  expect(moderationList).toMatchObject({
    ok: true,
    feedback: [
      {
        author: {
          id: "author_1",
          email: "ada@example.com",
          customer: { plan: "enterprise" }
        }
      }
    ],
    votesByFeedbackId: {
      [created.feedback.id]: [
        {
          voter: {
            id: "voter_1",
            email: "grace@example.com",
            customer: { plan: "team" }
          }
        }
      ]
    }
  });
});

test("omits email and customer metadata from public snapshots by default", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const result = await createFeedback(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com",
        customer: {
          plan: "pro"
        }
      })
    }),
    {
      boardSlug: "feedback",
      title: "Default snapshots stay conservative"
    }
  );

  expect(result.ok).toBe(true);

  if (!result.ok) return;

  expect(result.feedback.author).toMatchObject({
    id: "user_1",
    displayName: "Ada"
  });
  expect(result.feedback.author).not.toHaveProperty("email");
  expect(result.feedback.author).not.toHaveProperty("customer");
  expect(repository.data.feedback[0]?.author).toMatchObject({
    id: "user_1",
    displayName: "Ada",
    email: "ada@example.com"
  });
  expect(repository.data.feedback[0]?.author).not.toHaveProperty("customer");
});

test("does not block feedback creation when notifications fail", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const result = await createFeedback(
    createConfig({
      repository,
      notifications: {
        async send() {
          throw new Error("email provider unavailable");
        }
      }
    }),
    { boardSlug: "feedback", title: "Still create when email fails" }
  );

  expect(result).toMatchObject({
    ok: true,
    feedback: { title: "Still create when email fails" }
  });
  expect(repository.data.feedback).toHaveLength(1);
});

test("sends feedback-created notification to configured triage recipients", async () => {
  const notifications: unknown[] = [];
  const recipientRequests: unknown[] = [];
  const result = await createFeedback(
    createConfig({
      notifications: {
        async send(input) {
          notifications.push(input);
          return { id: "email_1" };
        }
      },
      notificationRecipients: async (input) => {
        recipientRequests.push(input);
        return [
          { id: "moderator_1", email: "mod@example.com", displayName: "Moderator" },
          { id: "moderator_1", email: "mod@example.com", displayName: "Duplicate Moderator" },
          { email: "triage@example.com", displayName: "Triage" }
        ];
      }
    }),
    { boardSlug: "feedback", title: "Route new feedback to triage" },
    { requestId: "req_notify_create" }
  );

  expect(result).toMatchObject({ ok: true, feedback: { title: "Route new feedback to triage" } });
  expect(recipientRequests).toMatchObject([
    {
      event: "feedback.created",
      board: { id: "board_default" },
      feedback: { title: "Route new feedback to triage" },
      actor: { id: "user_1" },
      ctx: { requestId: "req_notify_create" }
    }
  ]);
  expect(notifications).toMatchObject([
    {
      event: "feedback.created",
      recipients: [
        { id: "moderator_1", email: "mod@example.com", displayName: "Moderator" },
        { email: "triage@example.com", displayName: "Triage" }
      ]
    }
  ]);
});

test("redacts notification payload snapshots before recipient preference and provider hooks", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const notifications: unknown[] = [];
  const recipientRequests: unknown[] = [];
  const preferenceRequests: unknown[] = [];
  const result = await createFeedback(
    createConfig({
      repository,
      privacy: {
        snapshotFields: ["id", "displayName", "email", "customer"]
      },
      currentUser: createStaticUserAdapter({
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com",
        customer: { plan: "enterprise", arr: 120000 }
      }),
      notifications: {
        async send(input) {
          notifications.push(input);
          return { id: "email_1" };
        }
      },
      notificationRecipients: async (input) => {
        recipientRequests.push(input);
        return [{ id: "moderator_1", email: "mod@example.com", displayName: "Moderator" }];
      },
      notificationPreferences: async (input) => {
        preferenceRequests.push(input);
        return { allow: true };
      }
    }),
    { boardSlug: "feedback", title: "Keep notification payloads public-safe" }
  );

  expect(result).toMatchObject({ ok: true });
  expect(repository.data.feedback[0]?.author).toMatchObject({
    id: "user_1",
    displayName: "Ada",
    email: "ada@example.com",
    customer: { plan: "enterprise", arr: 120000 }
  });
  expect(recipientRequests).toMatchObject([
    {
      feedback: {
        author: {
          id: "user_1",
          displayName: "Ada"
        }
      }
    }
  ]);
  expect(preferenceRequests).toMatchObject([
    {
      feedback: {
        author: {
          id: "user_1",
          displayName: "Ada"
        }
      }
    }
  ]);
  expect(notifications).toMatchObject([
    {
      feedback: {
        author: {
          id: "user_1",
          displayName: "Ada"
        }
      }
    }
  ]);
  expect(recipientRequests[0]).not.toHaveProperty("feedback.author.email");
  expect(preferenceRequests[0]).not.toHaveProperty("feedback.author.customer");
  expect(notifications[0]).not.toHaveProperty("feedback.author.email");
  expect(notifications[0]).not.toHaveProperty("feedback.author.customer");
});

test("fails closed when feedback creation is denied", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const result = await createFeedback(
    createConfig({
      repository,
      permissions: createStaticPermissionAdapter({ allow: false, reason: "customers-only" })
    }),
    { boardSlug: "feedback", title: "Import Linear comments" }
  );

  expect(result).toEqual({
    ok: false,
    reason: "permission_denied",
    detail: {
      allow: false,
      reason: "permission_denied",
      detail: "customers-only"
    }
  });
  expect(repository.data.feedback).toHaveLength(0);
});

test("authenticated boards require a current user even when permissions are permissive", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const permissionCalls: string[] = [];
  const config = createConfig({
    repository,
    currentUser: createStaticUserAdapter(null),
    permissions: async (_user, action) => {
      permissionCalls.push(action);
      return { allow: true };
    }
  });

  const createResult = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Anonymous should not create on authenticated boards"
  });
  const boardResult = await getBoard(config, { boardSlug: "feedback" });
  const listResult = await listFeedback(config, { boardSlug: "feedback" });
  const boardsResult = await listBoards(config);

  expect(createResult).toEqual({ ok: false, reason: "current_user_required" });
  expect(boardResult).toEqual({ ok: false, reason: "current_user_required" });
  expect(listResult).toEqual({ ok: false, reason: "current_user_required" });
  expect(boardsResult).toEqual({ ok: true, boards: [] });
  expect(permissionCalls).toEqual([]);
  expect(repository.data.feedback).toHaveLength(0);
});

test("public boards can be used anonymously when the host permission adapter allows it", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards[0] = {
    ...repository.data.boards[0]!,
    visibility: "public"
  };
  const config = createConfig({
    repository,
    currentUser: createStaticUserAdapter(null),
    permissions: createStaticPermissionAdapter({ allow: true })
  });

  const created = await createFeedback(config, {
    boardSlug: "feedback",
    title: "Anonymous public idea"
  });
  const board = await getBoard(config, { boardSlug: "feedback" });
  const listed = await listFeedback(config, { boardSlug: "feedback" });
  const boards = await listBoards(config);

  expect(created).toMatchObject({
    ok: true,
    feedback: {
      title: "Anonymous public idea"
    }
  });
  expect(created.ok && created.feedback.author).toBeUndefined();
  expect(board).toMatchObject({ ok: true, board: { visibility: "public" } });
  expect(listed.ok && listed.feedback.map((item) => item.title)).toEqual(["Anonymous public idea"]);
  expect(boards.ok && boards.boards.map((item) => item.slug)).toEqual(["feedback"]);
});

test("rate limits write actions before mutating data", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const config = createConfig({
    repository,
    rateLimit: async () => ({ allow: false, retryAfterSeconds: 60, reason: "too-fast" })
  });
  const result = await createFeedback(config, { boardSlug: "feedback", title: "Slow down" });

  expect(result).toEqual({
    ok: false,
    reason: "rate_limited",
    detail: { allow: false, retryAfterSeconds: 60, reason: "too-fast" }
  });
  expect(repository.data.feedback).toHaveLength(0);
});

test("scoped mode requires a valid scope before creating feedback", async () => {
  const result = await createFeedback(
    createConfig({
      mode: "scoped",
      scope: createStaticScopeResolver(null)
    }),
    { boardSlug: "feedback", title: "Per workspace boards" }
  );

  expect(result).toEqual({
    ok: false,
    reason: "scope_resolution_failed",
    detail: { ok: false, reason: "scope_missing" }
  });
});

test("lists feedback after checking board view permission", async () => {
  const config = createConfig();

  await createFeedback(config, { boardSlug: "feedback", title: "Add downvotes" });
  await createFeedback(config, { boardSlug: "feedback", title: "Add screenshots" });

  const result = await listFeedback(config, { boardSlug: "feedback" });

  expect(result.ok).toBe(true);

  if (!result.ok) return;

  expect(result.feedback.map((item) => item.title)).toEqual(["Add downvotes", "Add screenshots"]);
});

test("private report boards list only the submitter's own reports by default", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards[0] = {
    ...repository.data.boards[0]!,
    submissionMode: "private_report",
    votingMode: "disabled"
  };
  const adaConfig = createConfig({ repository });
  const graceConfig = createConfig({
    repository,
    currentUser: createStaticUserAdapter({
      id: "user_2",
      displayName: "Grace",
      email: "grace@example.com"
    })
  });

  const adaReport = await createFeedback(adaConfig, {
    boardSlug: "feedback",
    title: "Billing bug includes private details"
  });
  const graceReport = await createFeedback(graceConfig, {
    boardSlug: "feedback",
    title: "Invoice PDF is wrong"
  });
  const adaList = await listFeedback(adaConfig, { boardSlug: "feedback" });
  const graceList = await listFeedback(graceConfig, { boardSlug: "feedback" });
  const moderatorList = await listFeedback(graceConfig, { boardSlug: "feedback", includeModerated: true });

  expect(adaReport).toMatchObject({ ok: true, feedback: { visibility: "visible" } });
  expect(graceReport).toMatchObject({ ok: true, feedback: { visibility: "visible" } });
  expect(adaList.ok && adaList.feedback.map((item) => item.title)).toEqual(["Billing bug includes private details"]);
  expect(graceList.ok && graceList.feedback.map((item) => item.title)).toEqual(["Invoice PDF is wrong"]);
  expect(moderatorList.ok && moderatorList.feedback.map((item) => item.title).sort()).toEqual([
    "Billing bug includes private details",
    "Invoice PDF is wrong"
  ]);
});

test("moderated post boards create hidden submissions visible to the author and moderators", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards[0] = {
    ...repository.data.boards[0]!,
    submissionMode: "moderated_post"
  };
  const authorConfig = createConfig({ repository });
  const otherUserConfig = createConfig({
    repository,
    currentUser: createStaticUserAdapter({
      id: "user_2",
      displayName: "Grace",
      email: "grace@example.com"
    })
  });

  const created = await createFeedback(authorConfig, {
    boardSlug: "feedback",
    title: "Needs moderation before public listing"
  });
  const authorList = await listFeedback(authorConfig, { boardSlug: "feedback" });
  const otherList = await listFeedback(otherUserConfig, { boardSlug: "feedback" });
  const moderatorList = await listFeedback(otherUserConfig, { boardSlug: "feedback", includeModerated: true });

  expect(created).toMatchObject({
    ok: true,
    feedback: {
      title: "Needs moderation before public listing",
      visibility: "hidden"
    }
  });
  expect(authorList.ok && authorList.feedback.map((item) => item.title)).toEqual([
    "Needs moderation before public listing"
  ]);
  expect(otherList.ok && otherList.feedback).toEqual([]);
  expect(moderatorList.ok && moderatorList.feedback.map((item) => item.title)).toEqual([
    "Needs moderation before public listing"
  ]);
});

test("lists and gets boards after checking board view permission", async () => {
  const createdAt = "2026-06-07T00:00:00.000Z";
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards.push({
    id: "board_private",
    slug: "private",
    name: "Private",
    visibility: "private",
    submissionMode: "private_report",
    votingMode: "disabled",
    votePresentation: "current_user_only",
    defaultStatusId: "status_new",
    createdAt,
    updatedAt: createdAt
  });
  const config = createConfig({
    repository,
    permissions: async (_user, _action, resource) =>
      resource.boardId === "board_private" ? { allow: false, reason: "private" } : { allow: true }
  });

  const listed = await listBoards(config);
  const board = await getBoard(config, { boardSlug: "feedback" });
  const denied = await getBoard(config, { boardSlug: "private" });

  expect(listed).toMatchObject({
    ok: true,
    boards: [{ id: "board_default", slug: "feedback" }]
  });
  expect(listed.ok && listed.boards.map((item) => item.slug)).toEqual(["feedback"]);
  expect(board).toMatchObject({ ok: true, board: { id: "board_default", slug: "feedback" } });
  expect(denied).toMatchObject({ ok: false, reason: "permission_denied" });
});

test("scoped feedback is isolated by resolved scope", async () => {
  const createdAt = "2026-06-07T00:00:00.000Z";
  const repository = new InMemoryBetterFeedbackRepository({
    boards: [
      {
        id: "board_a",
        slug: "feedback",
        name: "Team A Feedback",
        visibility: "authenticated",
        submissionMode: "public_post",
        votingMode: "upvote_downvote",
        votePresentation: "net_score",
        defaultStatusId: "status_a",
        scope: { type: "team", id: "team_a" },
        createdAt,
        updatedAt: createdAt
      },
      {
        id: "board_b",
        slug: "feedback",
        name: "Team B Feedback",
        visibility: "authenticated",
        submissionMode: "public_post",
        votingMode: "upvote_downvote",
        votePresentation: "net_score",
        defaultStatusId: "status_b",
        scope: { type: "team", id: "team_b" },
        createdAt,
        updatedAt: createdAt
      }
    ],
    statuses: [
      {
        id: "status_a",
        boardId: "board_a",
        name: "New",
        key: "under_review",
        position: 0,
        isDefault: true,
        createdAt,
        updatedAt: createdAt
      },
      {
        id: "status_b",
        boardId: "board_b",
        name: "New",
        key: "under_review",
        position: 0,
        isDefault: true,
        createdAt,
        updatedAt: createdAt
      }
    ],
    feedback: [],
    votes: [],
    comments: [],
    attachments: [],
    notificationPreferences: [],
    activity: []
  });

  const teamAConfig = createConfig({
    mode: "scoped",
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_a" })
  });
  const teamBConfig = createConfig({
    mode: "scoped",
    repository,
    scope: createStaticScopeResolver({ type: "team", id: "team_b" })
  });

  await createFeedback(teamAConfig, { boardSlug: "feedback", title: "Team A request" });
  await createFeedback(teamBConfig, { boardSlug: "feedback", title: "Team B request" });

  const teamAList = await listFeedback(teamAConfig, { boardSlug: "feedback" });
  const teamBList = await listFeedback(teamBConfig, { boardSlug: "feedback" });

  expect(teamAList.ok && teamAList.feedback.map((item) => item.title)).toEqual(["Team A request"]);
  expect(teamBList.ok && teamBList.feedback.map((item) => item.title)).toEqual(["Team B request"]);
});

test("votes on feedback with upvote and downvote counts", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const config = createConfig({ repository });
  const created = await createFeedback(config, { boardSlug: "feedback", title: "Add voting" });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const upvoted = await voteFeedback(config, { feedbackId: created.feedback.id, value: 1 });
  expect(upvoted).toMatchObject({
    ok: true,
    feedback: { upvotes: 1, downvotes: 0, score: 1, currentUserVote: 1 }
  });

  const listedAfterUpvote = await listFeedback(config, { boardSlug: "feedback" });
  expect(listedAfterUpvote).toMatchObject({
    ok: true,
    feedback: [{ upvotes: 1, downvotes: 0, score: 1, currentUserVote: 1 }]
  });

  const downvoted = await voteFeedback(config, { feedbackId: created.feedback.id, value: -1 });

  expect(downvoted).toMatchObject({
    ok: true,
    feedback: { upvotes: 0, downvotes: 1, score: -1, currentUserVote: -1 }
  });

  const cleared = await voteFeedback(config, { feedbackId: created.feedback.id, value: null });

  expect(cleared).toMatchObject({
    ok: true,
    feedback: { upvotes: 0, downvotes: 0, score: 0, currentUserVote: null }
  });
  expect(repository.data.activity.map((event) => event.name)).toEqual([
    "feedback.created",
    "vote.created",
    "vote.updated",
    "vote.cleared"
  ]);
  expect(repository.data.activity.find((event) => event.name === "vote.updated")?.metadata).toEqual({
    previousValue: 1,
    value: -1
  });
  expect(repository.data.activity.find((event) => event.name === "vote.cleared")?.metadata).toEqual({
    previousValue: -1,
    value: null
  });
});

test("fails closed when voting permission is denied", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const createConfigAllowed = createConfig({ repository });
  const created = await createFeedback(createConfigAllowed, {
    boardSlug: "feedback",
    title: "Vote permissions"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const denied = await voteFeedback(
    createConfig({
      repository,
      permissions: createStaticPermissionAdapter({ allow: false, reason: "read-only" })
    }),
    { feedbackId: created.feedback.id, value: 1 }
  );

  expect(denied).toEqual({
    ok: false,
    reason: "permission_denied",
    detail: { allow: false, reason: "permission_denied", detail: "read-only" }
  });
});

test("creates and lists comments on feedback", async () => {
  const config = createConfig();
  const created = await createFeedback(config, { boardSlug: "feedback", title: "Comment threads" });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const comment = await createComment(config, {
    feedbackId: created.feedback.id,
    body: "This should connect to GitHub issues next."
  });
  const listed = await listComments(config, { feedbackId: created.feedback.id });

  expect(comment).toMatchObject({
    ok: true,
    comment: {
      id: "comment_1",
      feedbackId: "feedback_1",
      body: "This should connect to GitHub issues next.",
      author: { id: "user_1", displayName: "Ada" }
    }
  });
  expect(listed.ok && listed.comments.map((item) => item.body)).toEqual([
    "This should connect to GitHub issues next."
  ]);

  const feedback = await listFeedback(config, { boardSlug: "feedback" });
  expect(feedback).toMatchObject({
    ok: true,
    feedback: [{ id: "feedback_1", commentCount: 1 }]
  });
});

test("moderates comments with hide show and soft delete", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const permissionCalls: unknown[] = [];
  const config = createConfig({
    repository,
    permissions: async (user, action, resource) => {
      permissionCalls.push({ user, action, resource });
      return { allow: true };
    }
  });
  const created = await createFeedback(config, { boardSlug: "feedback", title: "Moderate comments" });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const comment = await createComment(config, {
    feedbackId: created.feedback.id,
    body: "Needs moderation"
  });

  expect(comment.ok).toBe(true);
  if (!comment.ok) return;

  const hidden = await moderateComment(config, { commentId: comment.comment.id, action: "hide" });
  expect(hidden).toMatchObject({ ok: true, comment: { id: comment.comment.id, visibility: "hidden" } });
  const hiddenList = await listComments(config, { feedbackId: created.feedback.id });
  const moderationListAfterHide = await listComments(config, {
    feedbackId: created.feedback.id,
    includeModerated: true
  });
  expect(moderationListAfterHide).toMatchObject({
    ok: true,
    comments: [{ id: comment.comment.id, visibility: "hidden" }]
  });
  const shown = await moderateComment(config, { commentId: comment.comment.id, action: "show" });
  expect(shown).toMatchObject({ ok: true, comment: { id: comment.comment.id, visibility: "visible" } });
  const shownList = await listComments(config, { feedbackId: created.feedback.id });
  const deleted = await moderateComment(config, { commentId: comment.comment.id, action: "delete" });
  expect(deleted).toMatchObject({ ok: true, comment: { id: comment.comment.id, visibility: "deleted" } });
  const deletedList = await listComments(config, { feedbackId: created.feedback.id });
  const deleteAgain = await moderateComment(config, { commentId: comment.comment.id, action: "delete" });
  const feedback = await listFeedback(config, { boardSlug: "feedback" });

  expect(hiddenList.ok && hiddenList.comments).toEqual([]);
  expect(shownList.ok && shownList.comments).toHaveLength(1);
  expect(deletedList.ok && deletedList.comments).toEqual([]);
  expect(deleteAgain).toEqual({ ok: false, reason: "comment_not_found" });
  expect(feedback).toMatchObject({ ok: true, feedback: [{ id: created.feedback.id, commentCount: 0 }] });
  expect(permissionCalls).toContainEqual(
    expect.objectContaining({
      action: "comment.moderate",
      resource: expect.objectContaining({
        type: "comment",
        id: comment.comment.id,
        boardId: "board_default",
        feedbackId: created.feedback.id
      }),
      user: { id: "user_1", displayName: "Ada", email: "ada@example.com" }
    })
  );
  expect(repository.data.activity.map((event) => event.name)).toContain("comment.hidden");
  expect(repository.data.activity.map((event) => event.name)).toContain("comment.deleted");
});

test("fails closed when commenting permission is denied", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Comment permissions"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const denied = await createComment(
    createConfig({
      repository,
      permissions: createStaticPermissionAdapter({ allow: false, reason: "read-only" })
    }),
    { feedbackId: created.feedback.id, body: "Denied comment" }
  );

  expect(denied).toEqual({
    ok: false,
    reason: "permission_denied",
    detail: { allow: false, reason: "permission_denied", detail: "read-only" }
  });
  expect(repository.data.comments).toHaveLength(0);
});

test("fails closed when board comments are disabled", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards[0] = { ...repository.data.boards[0]!, commentsEnabled: false };
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Comments disabled"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const denied = await createComment(createConfig({ repository }), {
    feedbackId: created.feedback.id,
    body: "This should not be stored"
  });

  expect(denied).toEqual({ ok: false, reason: "comments_disabled" });
  expect(repository.data.comments).toHaveLength(0);
});

test("creates lists and authorizes attachment access through host storage", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const storageCalls: unknown[] = [];
  const config = createConfig({
    repository,
    attachments: {
      allowedContentTypes: ["image/*", "text/plain"],
      maxByteSize: 1024,
      maxPerFeedback: 2
    },
    storage: {
      async createUpload(input) {
        storageCalls.push(input);
        return {
          objectKey: `feedback/${input.feedbackId}/${input.fileName}`,
          uploadUrl: `https://storage.test/upload/${input.fileName}`
        };
      },
      async getDownloadUrl(input) {
        storageCalls.push(input);
        return { url: `https://storage.test/download/${input.attachment.objectKey}` };
      },
      async deleteObject(input) {
        storageCalls.push(input);
      }
    }
  });
  const created = await createFeedback(config, { boardSlug: "feedback", title: "Screenshots on bugs" });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const attachment = await createAttachment(config, {
    feedbackId: created.feedback.id,
    fileName: "bug.png",
    contentType: "image/png",
    byteSize: 42
  });

  expect(attachment).toMatchObject({
    ok: true,
    attachment: {
      id: "attachment_1",
      feedbackId: created.feedback.id,
      fileName: "bug.png",
      contentType: "image/png",
      byteSize: 42,
      uploadUrl: "https://storage.test/upload/bug.png",
      uploader: { id: "user_1", displayName: "Ada" }
    }
  });

  const listed = await listAttachments(config, { feedbackId: created.feedback.id });
  expect(listed.ok && listed.attachments.map((item) => item.fileName)).toEqual(["bug.png"]);
  expect(listed.ok && listed.attachments[0]).not.toHaveProperty("uploadUrl");
  expect(listed.ok && listed.attachments[0]).not.toHaveProperty("accessUrl");

  const access = await getAttachmentAccess(config, { attachmentId: "attachment_1" });
  expect(access).toMatchObject({
    ok: true,
    attachment: { accessUrl: "https://storage.test/download/feedback/feedback_1/bug.png" }
  });
  const deleted = await deleteAttachment(config, { attachmentId: "attachment_1" });
  const listedAfterDelete = await listAttachments(config, { feedbackId: created.feedback.id });

  expect(deleted).toMatchObject({
    ok: true,
    attachment: { id: "attachment_1", visibility: "deleted" }
  });
  expect(listedAfterDelete.ok && listedAfterDelete.attachments).toEqual([]);
  expect(repository.data.activity.map((event) => event.name)).toContain("attachment.created");
  expect(repository.data.activity.map((event) => event.name)).toContain("attachment.deleted");
  expect(storageCalls).toHaveLength(3);
  expect(storageCalls).toMatchObject([
    {
      feedbackId: created.feedback.id,
      feedback: { id: created.feedback.id, boardId: "board_default" },
      board: { id: "board_default", slug: "feedback" }
    },
    {
      attachment: { id: "attachment_1", feedbackId: created.feedback.id },
      feedback: { id: created.feedback.id, boardId: "board_default" },
      board: { id: "board_default", slug: "feedback" }
    },
    {
      attachment: { id: "attachment_1", feedbackId: created.feedback.id },
      feedback: { id: created.feedback.id, boardId: "board_default" },
      board: { id: "board_default", slug: "feedback" }
    }
  ]);
});

test("fails closed when attachment storage or permissions are missing", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Attachment safety"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const withoutStorage = await createAttachment(createConfig({ repository }), {
    feedbackId: created.feedback.id,
    fileName: "trace.txt",
    contentType: "text/plain",
    byteSize: 100
  });
  expect(withoutStorage).toEqual({ ok: false, reason: "storage_adapter_missing" });

  const denied = await createAttachment(
    createConfig({
      repository,
      attachments: {
        allowedContentTypes: ["text/plain"],
        maxByteSize: 1024,
        maxPerFeedback: 1
      },
      storage: {
        async createUpload() {
          throw new Error("should not be called");
        },
        async getDownloadUrl() {
          throw new Error("should not be called");
        },
        async deleteObject() {}
      },
      permissions: createStaticPermissionAdapter({ allow: false, reason: "uploads-disabled" })
    }),
    {
      feedbackId: created.feedback.id,
      fileName: "trace.txt",
      contentType: "text/plain",
      byteSize: 100
    }
  );

  expect(denied).toEqual({
    ok: false,
    reason: "permission_denied",
    detail: { allow: false, reason: "permission_denied", detail: "uploads-disabled" }
  });
  expect(repository.data.attachments).toHaveLength(0);
});

test("validates attachment content type size and per-feedback limit before creating uploads", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const storageCalls: unknown[] = [];
  const config = createConfig({
    repository,
    attachments: {
      allowedContentTypes: ["image/png"],
      maxByteSize: 100,
      maxPerFeedback: 1
    },
    storage: {
      async createUpload(input) {
        storageCalls.push(input);
        return {
          objectKey: `feedback/${input.feedbackId}/${input.fileName}`,
          uploadUrl: `https://storage.test/upload/${input.fileName}`
        };
      },
      async getDownloadUrl() {
        throw new Error("should not be called");
      },
      async deleteObject() {}
    }
  });
  const created = await createFeedback(config, { boardSlug: "feedback", title: "Validate uploads" });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const missingValidation = await createAttachment(
    createConfig({
      repository,
      storage: {
        async createUpload() {
          throw new Error("should not be called");
        },
        async getDownloadUrl() {
          throw new Error("should not be called");
        },
        async deleteObject() {}
      }
    }),
    {
      feedbackId: created.feedback.id,
      fileName: "bug.png",
      contentType: "image/png",
      byteSize: 42
    }
  );
  const invalidSize = await createAttachment(config, {
    feedbackId: created.feedback.id,
    fileName: "empty.png",
    contentType: "image/png",
    byteSize: 0
  });
  const tooLarge = await createAttachment(config, {
    feedbackId: created.feedback.id,
    fileName: "huge.png",
    contentType: "image/png",
    byteSize: 101
  });
  const badType = await createAttachment(config, {
    feedbackId: created.feedback.id,
    fileName: "trace.txt",
    contentType: "text/plain",
    byteSize: 42
  });
  const accepted = await createAttachment(config, {
    feedbackId: created.feedback.id,
    fileName: "bug.png",
    contentType: "image/png",
    byteSize: 42
  });
  const overLimit = await createAttachment(config, {
    feedbackId: created.feedback.id,
    fileName: "second.png",
    contentType: "image/png",
    byteSize: 42
  });

  expect(missingValidation).toEqual({
    ok: false,
    reason: "attachment_validation_failed",
    detail: {
      code: "attachment_validation_missing",
      message: "Attachment validation config is required before uploads are enabled."
    }
  });
  expect(invalidSize).toMatchObject({
    ok: false,
    reason: "attachment_validation_failed",
    detail: { code: "attachment_size_invalid" }
  });
  expect(tooLarge).toMatchObject({
    ok: false,
    reason: "attachment_validation_failed",
    detail: { code: "attachment_too_large" }
  });
  expect(badType).toMatchObject({
    ok: false,
    reason: "attachment_validation_failed",
    detail: { code: "attachment_content_type_not_allowed" }
  });
  expect(accepted).toMatchObject({ ok: true, attachment: { fileName: "bug.png" } });
  expect(overLimit).toMatchObject({
    ok: false,
    reason: "attachment_validation_failed",
    detail: { code: "attachment_limit_exceeded" }
  });
  expect(storageCalls).toHaveLength(1);
});

test("moderates feedback status visibility lock duplicate and merge with activity", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.statuses.push({
    id: "status_done",
    boardId: "board_default",
    name: "Done",
    key: "shipped",
    behavior: { closesLoop: true },
    position: 1,
    isDefault: false,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  const config = createConfig({ repository });
  const source = await createFeedback(config, { boardSlug: "feedback", title: "Duplicate request" });
  const target = await createFeedback(config, { boardSlug: "feedback", title: "Canonical request" });

  expect(source.ok).toBe(true);
  expect(target.ok).toBe(true);
  if (!source.ok || !target.ok) return;

  const statusChanged = await changeFeedbackStatus(config, {
    feedbackId: source.feedback.id,
    statusId: "status_done"
  });
  const hidden = await moderateFeedback(config, { feedbackId: source.feedback.id, action: "hide" });
  const listedAfterHide = await listFeedback(config, { boardSlug: "feedback" });
  const moderationListAfterHide = await listFeedback(config, { boardSlug: "feedback", includeModerated: true });
  const shown = await moderateFeedback(config, { feedbackId: source.feedback.id, action: "show" });
  const locked = await moderateFeedback(config, { feedbackId: source.feedback.id, action: "lock" });
  const commentOnLocked = await createComment(config, {
    feedbackId: source.feedback.id,
    body: "This should wait until unlocked."
  });
  const unlocked = await moderateFeedback(config, { feedbackId: source.feedback.id, action: "unlock" });
  const duplicate = await markFeedbackDuplicate(config, {
    feedbackId: source.feedback.id,
    duplicateOfId: target.feedback.id
  });
  const merged = await mergeFeedback(config, {
    feedbackId: source.feedback.id,
    targetFeedbackId: target.feedback.id,
    sourceState: "soft_delete",
    votes: "leave",
    comments: "leave",
    attachments: "leave"
  });
  (repository as unknown as { mergeFeedbackData?: undefined }).mergeFeedbackData = undefined;
  const unsupportedMerge = await mergeFeedback(config, {
    feedbackId: target.feedback.id,
    targetFeedbackId: source.feedback.id,
    votes: "move",
    comments: "leave",
    attachments: "leave"
  });

  expect(statusChanged).toMatchObject({ ok: true, feedback: { statusId: "status_done" } });
  expect(hidden).toMatchObject({ ok: true, feedback: { visibility: "hidden" } });
  expect(listedAfterHide.ok && listedAfterHide.feedback.map((item) => item.id)).toEqual([target.feedback.id]);
  expect(moderationListAfterHide.ok && moderationListAfterHide.feedback.map((item) => item.id)).toContain(
    source.feedback.id
  );
  expect(shown).toMatchObject({ ok: true, feedback: { visibility: "visible" } });
  expect(locked.ok && typeof locked.feedback.lockedAt).toBe("string");
  expect(commentOnLocked).toEqual({ ok: false, reason: "feedback_locked" });
  expect(unlocked).toMatchObject({ ok: true, feedback: { lockedAt: null } });
  expect(duplicate).toMatchObject({ ok: true, feedback: { duplicateOfId: target.feedback.id } });
  expect(merged).toMatchObject({
    ok: true,
    feedback: { mergedIntoId: target.feedback.id, visibility: "deleted" }
  });
  expect(unsupportedMerge).toEqual({
    ok: false,
    reason: "invalid_merge_policy",
    detail: { votes: "move", comments: "leave", attachments: "leave" }
  });
  const statusChangedEvent = repository.data.activity.find((event) => event.name === "feedback.status_changed");
  expect(statusChangedEvent).toMatchObject({
    metadata: {
      statusId: "status_done",
      statusKey: "shipped"
    },
    after: {
      statusId: "status_done"
    }
  });
  expect(repository.data.activity.map((event) => event.name)).toContain("feedback.hidden");
  expect(repository.data.activity.map((event) => event.name)).toContain("feedback.locked");
  expect(repository.data.activity.map((event) => event.name)).toContain("feedback.duplicate_marked");
  expect(repository.data.activity.map((event) => event.name)).toContain("feedback.merged");
  expect(repository.data.activity.find((event) => event.name === "feedback.merged")?.metadata).toEqual({
    targetFeedbackId: target.feedback.id,
    sourceState: "soft_delete",
    votes: "leave",
    comments: "leave",
    attachments: "leave"
  });
});

test("merge can copy or move source votes comments and attachment metadata", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const sourceConfig = createConfig({ repository });
  const targetConfig = createConfig({
    repository,
    currentUser: createStaticUserAdapter({
      id: "target_author",
      displayName: "Target Author",
      email: "target@example.com"
    })
  });
  const source = await createFeedback(sourceConfig, { boardSlug: "feedback", title: "Source request" });
  const target = await createFeedback(targetConfig, { boardSlug: "feedback", title: "Target request" });

  expect(source.ok).toBe(true);
  expect(target.ok).toBe(true);
  if (!source.ok || !target.ok) return;

  await voteFeedback(sourceConfig, { feedbackId: source.feedback.id, value: 1 });
  await createComment(sourceConfig, { feedbackId: source.feedback.id, body: "Move this comment." });
  await repository.createAttachment({
    feedbackId: source.feedback.id,
    fileName: "trace.txt",
    contentType: "text/plain",
    objectKey: "feedback/source/trace.txt",
    byteSize: 42
  });

  const copied = await mergeFeedback(sourceConfig, {
    feedbackId: source.feedback.id,
    targetFeedbackId: target.feedback.id,
    sourceState: "hide",
    votes: "copy",
    comments: "copy",
    attachments: "copy"
  });

  expect(copied).toMatchObject({ ok: true, feedback: { visibility: "hidden", mergedIntoId: target.feedback.id } });
  expect(repository.data.votes.filter((vote) => vote.feedbackId === source.feedback.id)).toHaveLength(1);
  expect(repository.data.votes.filter((vote) => vote.feedbackId === target.feedback.id)).toHaveLength(1);
  expect(repository.data.comments.filter((comment) => comment.feedbackId === source.feedback.id)).toHaveLength(1);
  expect(repository.data.comments.filter((comment) => comment.feedbackId === target.feedback.id)).toHaveLength(1);
  expect(repository.data.attachments.filter((attachment) => attachment.feedbackId === source.feedback.id)).toHaveLength(1);
  expect(repository.data.attachments.filter((attachment) => attachment.feedbackId === target.feedback.id)).toHaveLength(1);
  expect(repository.data.feedback.find((item) => item.id === target.feedback.id)).toMatchObject({
    upvotes: 1,
    downvotes: 0,
    score: 1,
    commentCount: 1
  });

  const moveSource = await createFeedback(sourceConfig, { boardSlug: "feedback", title: "Move source" });
  const moveTarget = await createFeedback(targetConfig, { boardSlug: "feedback", title: "Move target" });
  expect(moveSource.ok).toBe(true);
  expect(moveTarget.ok).toBe(true);
  if (!moveSource.ok || !moveTarget.ok) return;

  await voteFeedback(sourceConfig, { feedbackId: moveSource.feedback.id, value: -1 });
  await createComment(sourceConfig, { feedbackId: moveSource.feedback.id, body: "Actually move this." });
  await repository.createAttachment({
    feedbackId: moveSource.feedback.id,
    fileName: "movie.mov",
    contentType: "video/quicktime",
    objectKey: "feedback/source/movie.mov",
    byteSize: 123
  });

  const moved = await mergeFeedback(sourceConfig, {
    feedbackId: moveSource.feedback.id,
    targetFeedbackId: moveTarget.feedback.id,
    sourceState: "lock",
    votes: "move",
    comments: "move",
    attachments: "move"
  });

  expect(moved.ok && typeof moved.feedback.lockedAt).toBe("string");
  expect(repository.data.votes.filter((vote) => vote.feedbackId === moveSource.feedback.id)).toHaveLength(0);
  expect(repository.data.votes.filter((vote) => vote.feedbackId === moveTarget.feedback.id)).toHaveLength(1);
  expect(repository.data.comments.filter((comment) => comment.feedbackId === moveSource.feedback.id)).toHaveLength(0);
  expect(repository.data.comments.filter((comment) => comment.feedbackId === moveTarget.feedback.id)).toHaveLength(1);
  expect(repository.data.attachments.filter((attachment) => attachment.feedbackId === moveSource.feedback.id)).toHaveLength(0);
  expect(repository.data.attachments.filter((attachment) => attachment.feedbackId === moveTarget.feedback.id)).toHaveLength(1);
  expect(repository.data.feedback.find((item) => item.id === moveSource.feedback.id)).toMatchObject({
    upvotes: 0,
    downvotes: 0,
    score: 0,
    commentCount: 0
  });
  expect(repository.data.feedback.find((item) => item.id === moveTarget.feedback.id)).toMatchObject({
    upvotes: 0,
    downvotes: 1,
    score: -1,
    commentCount: 1
  });
  expect(repository.data.activity.filter((event) => event.name === "feedback.merged").at(-1)?.metadata).toEqual({
    targetFeedbackId: moveTarget.feedback.id,
    sourceState: "lock",
    votes: "move",
    comments: "move",
    attachments: "move"
  });
});

test("updates feedback triage metadata and manual priority", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const config = createConfig({ repository });
  const lower = await createFeedback(config, { boardSlug: "feedback", title: "Lower priority" });
  const higher = await createFeedback(config, { boardSlug: "feedback", title: "Higher priority" });

  expect(lower.ok).toBe(true);
  expect(higher.ok).toBe(true);
  if (!lower.ok || !higher.ok) return;

  const updated = await updateFeedbackTriage(config, {
    feedbackId: higher.feedback.id,
    priority: 80,
    metadata: { source: "admin", severity: "high" }
  });
  const listed = await listFeedback(config, { boardSlug: "feedback", includeModerated: true });

  expect(updated).toMatchObject({
    ok: true,
    feedback: {
      id: higher.feedback.id,
      priority: 80,
      metadata: { source: "admin", severity: "high" }
    }
  });
  expect(listed.ok && listed.feedback.map((item) => item.id)).toEqual([higher.feedback.id, lower.feedback.id]);
  expect(repository.data.activity.find((event) => event.name === "feedback.triage_updated")).toMatchObject({
    metadata: {
      priority: 80,
      metadataKeys: ["source", "severity"]
    }
  });
});

test("moderation paths can resolve hidden feedback while normal item actions cannot", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.statuses.push({
    id: "status_planned",
    boardId: "board_default",
    name: "Planned",
    key: "planned",
    position: 1,
    isDefault: false,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  const config = createConfig({ repository });
  const created = await createFeedback(config, { boardSlug: "feedback", title: "Hidden but reviewable" });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const hidden = await moderateFeedback(config, { feedbackId: created.feedback.id, action: "hide" });
  const deniedComment = await createComment(config, {
    feedbackId: created.feedback.id,
    body: "Normal users should not reach hidden feedback."
  });
  const statusChanged = await changeFeedbackStatus(config, {
    feedbackId: created.feedback.id,
    statusId: "status_planned"
  });
  const shown = await moderateFeedback(config, { feedbackId: created.feedback.id, action: "show" });

  expect(hidden).toMatchObject({ ok: true, feedback: { visibility: "hidden" } });
  expect(deniedComment).toEqual({ ok: false, reason: "feedback_not_found" });
  expect(statusChanged).toMatchObject({
    ok: true,
    feedback: {
      id: created.feedback.id,
      statusId: "status_planned",
      visibility: "hidden"
    }
  });
  expect(shown).toMatchObject({ ok: true, feedback: { visibility: "visible" } });
});

test("duplicate and merge targets must belong to the same board", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards.push({
    id: "board_bugs",
    slug: "bugs",
    name: "Bugs",
    visibility: "authenticated",
    submissionMode: "private_report",
    votingMode: "disabled",
    votePresentation: "current_user_only",
    commentsEnabled: true,
    defaultStatusId: "status_bugs_new",
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  repository.data.statuses.push({
    id: "status_bugs_new",
    boardId: "board_bugs",
    name: "New",
    key: "under_review",
    position: 0,
    isDefault: true,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  const config = createConfig({ repository });
  const feedback = await createFeedback(config, { boardSlug: "feedback", title: "Normal feedback" });
  const bug = await createFeedback(config, { boardSlug: "bugs", title: "Bug report" });

  expect(feedback.ok).toBe(true);
  expect(bug.ok).toBe(true);
  if (!feedback.ok || !bug.ok) return;

  const duplicate = await markFeedbackDuplicate(config, {
    feedbackId: feedback.feedback.id,
    duplicateOfId: bug.feedback.id
  });
  const merged = await mergeFeedback(config, {
    feedbackId: feedback.feedback.id,
    targetFeedbackId: bug.feedback.id
  });

  expect(duplicate).toEqual({ ok: false, reason: "merge_target_not_found" });
  expect(merged).toEqual({ ok: false, reason: "merge_target_not_found" });
  const unchanged = repository.data.feedback.find((item) => item.id === feedback.feedback.id);
  expect(unchanged).toMatchObject({ visibility: "visible" });
  expect(unchanged).not.toHaveProperty("duplicateOfId");
  expect(unchanged).not.toHaveProperty("mergedIntoId");
});

test("sends status-change notification to the feedback author without blocking moderation", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.statuses.push({
    id: "status_planned",
    boardId: "board_default",
    name: "Planned",
    key: "planned",
    position: 1,
    isDefault: false,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  const notifications: unknown[] = [];
  const authorConfig = createConfig({ repository });
  const created = await createFeedback(authorConfig, {
    boardSlug: "feedback",
    title: "Tell me when this ships"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const moderatorConfig = createConfig({
    repository,
    currentUser: createStaticUserAdapter({
      id: "moderator_1",
      displayName: "Moderator",
      email: "mod@example.com"
    }),
    notifications: {
      async send(input) {
        notifications.push(input);
        return { id: "email_1" };
      }
    }
  });
  const statusChanged = await changeFeedbackStatus(moderatorConfig, {
    feedbackId: created.feedback.id,
    statusId: "status_planned"
  });

  expect(statusChanged).toMatchObject({ ok: true, feedback: { statusId: "status_planned" } });
  expect(notifications).toMatchObject([
    {
      event: "feedback.status_changed",
      recipients: [{ id: "user_1", email: "ada@example.com", displayName: "Ada" }]
    }
  ]);
});

test("sends status-change notification to author voters and commenters", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.statuses.push({
    id: "status_planned",
    boardId: "board_default",
    name: "Planned",
    key: "planned",
    position: 1,
    isDefault: false,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Notify everyone involved"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  await voteFeedback(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "voter_1",
        displayName: "Voter",
        email: "voter@example.com"
      })
    }),
    { feedbackId: created.feedback.id, value: 1 }
  );
  await createComment(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "commenter_1",
        displayName: "Commenter",
        email: "commenter@example.com"
      })
    }),
    { feedbackId: created.feedback.id, body: "Following this." }
  );

  const notifications: unknown[] = [];
  const statusChanged = await changeFeedbackStatus(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "moderator_1",
        displayName: "Moderator",
        email: "mod@example.com"
      }),
      notifications: {
        async send(input) {
          notifications.push(input);
          return { id: "email_1" };
        }
      }
    }),
    { feedbackId: created.feedback.id, statusId: "status_planned" }
  );

  expect(statusChanged).toMatchObject({ ok: true, feedback: { statusId: "status_planned" } });
  expect(notifications).toMatchObject([
    {
      event: "feedback.status_changed",
      recipients: [
        { id: "user_1", email: "ada@example.com", displayName: "Ada" },
        { id: "voter_1", email: "voter@example.com", displayName: "Voter" },
        { id: "commenter_1", email: "commenter@example.com", displayName: "Commenter" }
      ]
    }
  ]);
});

test("sends comment notification to participants and configured recipients", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Keep the thread warm"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  await voteFeedback(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "voter_1",
        displayName: "Voter",
        email: "voter@example.com"
      })
    }),
    { feedbackId: created.feedback.id, value: 1 }
  );

  const notifications: unknown[] = [];
  const commented = await createComment(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "commenter_1",
        displayName: "Commenter",
        email: "commenter@example.com"
      }),
      notifications: {
        async send(input) {
          notifications.push(input);
          return { id: "email_1" };
        }
      },
      notificationRecipients: async () => [
        { id: "moderator_1", email: "mod@example.com", displayName: "Moderator" },
        { id: "commenter_1", email: "commenter@example.com", displayName: "Commenter" }
      ]
    }),
    { feedbackId: created.feedback.id, body: "Any update?" }
  );

  expect(commented).toMatchObject({ ok: true, comment: { body: "Any update?" } });
  expect(notifications).toMatchObject([
    {
      event: "comment.created",
      recipients: [
        { id: "user_1", email: "ada@example.com", displayName: "Ada" },
        { id: "voter_1", email: "voter@example.com", displayName: "Voter" },
        { id: "moderator_1", email: "mod@example.com", displayName: "Moderator" }
      ]
    }
  ]);
});

test("sends merge notification to participants from both affected feedback items", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const source = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Source idea"
  });
  const target = await createFeedback(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "target_author",
        displayName: "Target Author",
        email: "target@example.com"
      })
    }),
    { boardSlug: "feedback", title: "Target idea" }
  );

  expect(source.ok).toBe(true);
  expect(target.ok).toBe(true);
  if (!source.ok || !target.ok) return;

  await createComment(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "commenter_1",
        displayName: "Commenter",
        email: "commenter@example.com"
      })
    }),
    { feedbackId: source.feedback.id, body: "This should merge." }
  );
  await voteFeedback(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "target_voter",
        displayName: "Target Voter",
        email: "target-voter@example.com"
      })
    }),
    { feedbackId: target.feedback.id, value: 1 }
  );

  const notifications: unknown[] = [];
  const merged = await mergeFeedback(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "moderator_1",
        displayName: "Moderator",
        email: "mod@example.com"
      }),
      notifications: {
        async send(input) {
          notifications.push(input);
          return { id: "email_1" };
        }
      }
    }),
    { feedbackId: source.feedback.id, targetFeedbackId: target.feedback.id }
  );

  expect(merged).toMatchObject({ ok: true, feedback: { mergedIntoId: target.feedback.id } });
  expect(notifications).toMatchObject([
    {
      event: "feedback.merged",
      recipients: [
        { id: "user_1", email: "ada@example.com", displayName: "Ada" },
        { id: "commenter_1", email: "commenter@example.com", displayName: "Commenter" },
        { id: "target_author", email: "target@example.com", displayName: "Target Author" },
        { id: "target_voter", email: "target-voter@example.com", displayName: "Target Voter" }
      ]
    }
  ]);
});

test("filters notification recipients through preference adapter", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.statuses.push({
    id: "status_planned",
    boardId: "board_default",
    name: "Planned",
    key: "planned",
    position: 1,
    isDefault: false,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  const notifications: unknown[] = [];
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Respect unsubscribe"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const statusChanged = await changeFeedbackStatus(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter({
        id: "moderator_1",
        displayName: "Moderator",
        email: "mod@example.com"
      }),
      notifications: {
        async send(input) {
          notifications.push(input);
          return { id: "email_1" };
        }
      },
      notificationPreferences: async (input) =>
        input.recipient.id === "user_1" ? { allow: false, reason: "unsubscribed" } : { allow: true }
    }),
    {
      feedbackId: created.feedback.id,
      statusId: "status_planned"
    }
  );

  expect(statusChanged).toMatchObject({ ok: true, feedback: { statusId: "status_planned" } });
  expect(notifications).toEqual([]);
});

test("sets notification preferences with permission rate limit and activity", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const permissionCalls: unknown[] = [];
  const rateLimitCalls: unknown[] = [];
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Manage notifications"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const result = await setNotificationPreference(
    createConfig({
      repository,
      permissions: async (user, action, resource) => {
        permissionCalls.push({ user, action, resource });
        return { allow: true };
      },
      rateLimit: async (input) => {
        rateLimitCalls.push(input);
        return { allow: true };
      }
    }),
    {
      boardSlug: "feedback",
      feedbackId: created.feedback.id,
      channel: "email",
      enabled: false
    }
  );

  expect(result).toMatchObject({
    ok: true,
    preference: {
      userId: "user_1",
      boardId: "board_default",
      feedbackId: created.feedback.id,
      channel: "email",
      enabled: false
    }
  });
  expect(permissionCalls).toMatchObject([
    {
      action: "notification.manage",
      resource: { type: "notification", boardId: "board_default", feedbackId: created.feedback.id }
    }
  ]);
  expect(rateLimitCalls).toMatchObject([{ action: "notification.manage" }]);
  expect(repository.data.activity.map((event) => event.name)).toContain("notification.preference_changed");
});

test("sets board notification preferences without a feedback target", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const permissionCalls: unknown[] = [];
  const result = await setNotificationPreference(
    createConfig({
      repository,
      permissions: async (user, action, resource) => {
        permissionCalls.push({ user, action, resource });
        return { allow: true };
      }
    }),
    {
      boardSlug: "feedback",
      channel: "email",
      enabled: false
    }
  );

  expect(result).toMatchObject({
    ok: true,
    preference: {
      userId: "user_1",
      boardId: "board_default",
      channel: "email",
      enabled: false
    }
  });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.preference.feedbackId).toBeUndefined();
  expect(permissionCalls).toMatchObject([
    {
      action: "notification.manage",
      resource: { type: "notification", boardId: "board_default" }
    }
  ]);
});

test("notification preference feedback targets must belong to the requested board", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards.push({
    id: "board_bugs",
    slug: "bugs",
    name: "Bugs",
    visibility: "authenticated",
    submissionMode: "private_report",
    votingMode: "disabled",
    votePresentation: "current_user_only",
    commentsEnabled: true,
    defaultStatusId: "status_bugs_new",
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  repository.data.statuses.push({
    id: "status_bugs_new",
    boardId: "board_bugs",
    name: "New",
    key: "under_review",
    position: 0,
    isDefault: true,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  });
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Manage notifications"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const result = await setNotificationPreference(createConfig({ repository }), {
    boardSlug: "bugs",
    feedbackId: created.feedback.id,
    channel: "email",
    enabled: false
  });

  expect(result).toEqual({ ok: false, reason: "feedback_not_found" });
  expect(repository.data.notificationPreferences).toEqual([]);
  expect(repository.data.activity.map((event) => event.name)).not.toContain(
    "notification.preference_changed"
  );
});

test("fails closed when moderation permission is denied", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const created = await createFeedback(createConfig({ repository }), {
    boardSlug: "feedback",
    title: "Moderation permissions"
  });

  expect(created.ok).toBe(true);
  if (!created.ok) return;

  const denied = await moderateFeedback(
    createConfig({
      repository,
      permissions: createStaticPermissionAdapter({ allow: false, reason: "moderators-only" })
    }),
    { feedbackId: created.feedback.id, action: "hide" }
  );

  expect(denied).toEqual({
    ok: false,
    reason: "permission_denied",
    detail: { allow: false, reason: "permission_denied", detail: "moderators-only" }
  });
  expect(repository.data.feedback[0]?.visibility).toBe("visible");
});
