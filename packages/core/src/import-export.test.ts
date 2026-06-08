import { expect, test } from "bun:test";
import type { BetterFeedbackData } from "./repository";
import {
  dryRunImportBetterFeedbackCsv,
  dryRunImportBetterFeedbackData,
  exportBetterFeedbackData,
  planBetterFeedbackImport,
  type BetterFeedbackExportPayload
} from "./import-export";

const now = "2026-06-08T00:00:00.000Z";

const data = (): BetterFeedbackData => ({
  boards: [
    {
      id: "board_a",
      slug: "feedback",
      name: "Feedback",
      icon: "message-square",
      color: "#2563eb",
      metadata: { category: "product" },
      visibility: "authenticated",
      submissionMode: "public_post",
      votingMode: "upvote_downvote",
      votePresentation: "net_score",
      defaultStatusId: "status_a_new",
      scope: { type: "workspace", id: "team_a" },
      createdAt: now,
      updatedAt: now
    },
    {
      id: "board_b",
      slug: "feedback",
      name: "Feedback",
      visibility: "authenticated",
      submissionMode: "public_post",
      votingMode: "upvote_downvote",
      votePresentation: "net_score",
      defaultStatusId: "status_b_new",
      scope: { type: "workspace", id: "team_b" },
      createdAt: now,
      updatedAt: now
    }
  ],
  statuses: [
    {
      id: "status_a_new",
      boardId: "board_a",
      name: "New",
      key: "under_review",
      color: "#f59e0b",
      icon: "circle-dot",
      visibility: "public",
      behavior: { startsReview: true },
      position: 0,
      isDefault: true,
      createdAt: now,
      updatedAt: now
    },
    {
      id: "status_b_new",
      boardId: "board_b",
      name: "New",
      key: "under_review",
      position: 0,
      isDefault: true,
      createdAt: now,
      updatedAt: now
    }
  ],
  feedback: [
    {
      id: "feedback_a",
      boardId: "board_a",
      statusId: "status_a_new",
      title: "Team A idea",
      author: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com",
        customer: { plan: "enterprise" }
      },
      scope: { type: "workspace", id: "team_a" },
      visibility: "visible",
      upvotes: 1,
      downvotes: 0,
      score: 1,
      commentCount: 1,
      createdAt: now,
      updatedAt: now
    },
    {
      id: "feedback_b",
      boardId: "board_b",
      statusId: "status_b_new",
      title: "Team B idea",
      scope: { type: "workspace", id: "team_b" },
      visibility: "visible",
      upvotes: 0,
      downvotes: 0,
      score: 0,
      commentCount: 0,
      createdAt: now,
      updatedAt: now
    }
  ],
  votes: [
    {
      id: "vote_a",
      feedbackId: "feedback_a",
      voterId: "user_1",
      voter: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com"
      },
      value: 1,
      scope: { type: "workspace", id: "team_a" },
      createdAt: now,
      updatedAt: now
    }
  ],
  comments: [
    {
      id: "comment_a",
      feedbackId: "feedback_a",
      body: "Same here.",
      author: {
        id: "user_2",
        displayName: "Grace",
        email: "grace@example.com"
      },
      visibility: "visible",
      scope: { type: "workspace", id: "team_a" },
      createdAt: now,
      updatedAt: now
    }
  ],
  attachments: [
    {
      id: "attachment_a",
      feedbackId: "feedback_a",
      objectKey: "feedback/feedback_a/screen.png",
      fileName: "screen.png",
      contentType: "image/png",
      byteSize: 1200,
      uploader: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com"
      },
      visibility: "visible",
      scope: { type: "workspace", id: "team_a" },
      uploadUrl: "https://storage.test/upload",
      accessUrl: "https://storage.test/download",
      createdAt: now,
      updatedAt: now
    }
  ],
  notificationPreferences: [
    {
      id: "preference_a",
      userId: "user_1",
      channel: "email",
      enabled: false,
      boardId: "board_a",
      feedbackId: "feedback_a",
      scope: { type: "workspace", id: "team_a" },
      createdAt: now,
      updatedAt: now
    },
    {
      id: "preference_b",
      userId: "user_2",
      channel: "email",
      enabled: false,
      boardId: "board_b",
      scope: { type: "workspace", id: "team_b" },
      createdAt: now,
      updatedAt: now
    }
  ],
  activity: [
    {
      id: "event_a",
      name: "feedback.created",
      actor: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com"
      },
      resource: { type: "feedback", id: "feedback_a" },
      scope: { type: "workspace", id: "team_a" },
      createdAt: now
    },
    {
      id: "event_b",
      name: "feedback.created",
      resource: { type: "feedback", id: "feedback_b" },
      scope: { type: "workspace", id: "team_b" },
      createdAt: now
    }
  ]
});

test("exports scoped JSON with redacted snapshots and attachment URLs removed by default", () => {
  const payload = exportBetterFeedbackData(data(), {
    generatedAt: now,
    scope: { type: "workspace", id: "team_a" }
  });

  expect(payload).toMatchObject({
    format: "betterfeedback.export",
    version: 1,
    generatedAt: now,
    redaction: {
      snapshotFields: ["id"],
      attachmentUrlsIncluded: false
    }
  });
  expect(payload.data.boards.map((board) => board.id)).toEqual(["board_a"]);
  expect(payload.data.boards[0]).toMatchObject({
    icon: "message-square",
    color: "#2563eb",
    metadata: { category: "product" }
  });
  expect(payload.data.statuses[0]).toMatchObject({
    color: "#f59e0b",
    icon: "circle-dot",
    visibility: "public",
    behavior: { startsReview: true }
  });
  expect(payload.data.feedback.map((item) => item.id)).toEqual(["feedback_a"]);
  expect(payload.data.notificationPreferences.map((preference) => preference.id)).toEqual(["preference_a"]);
  expect(payload.data.activity.map((event) => event.id)).toEqual(["event_a"]);
  expect(payload.data.feedback[0]?.author).toEqual({ id: "user_1" });
  expect(payload.data.comments[0]?.author).toEqual({ id: "user_2" });
  expect(payload.data.votes[0]?.voter).toEqual({ id: "user_1" });
  expect(payload.data.attachments[0]?.uploader).toEqual({ id: "user_1" });
  expect(payload.data.attachments[0]).not.toHaveProperty("uploadUrl");
  expect(payload.data.attachments[0]).not.toHaveProperty("accessUrl");
});

test("exports selected snapshot fields and attachment URLs only when explicitly requested", () => {
  const payload = exportBetterFeedbackData(data(), {
    generatedAt: now,
    snapshotFields: ["id", "displayName"],
    includeAttachmentUrls: true
  });

  expect(payload.redaction).toEqual({
    snapshotFields: ["id", "displayName"],
    attachmentUrlsIncluded: true
  });
  expect(payload.data.feedback[0]?.author).toEqual({ id: "user_1", displayName: "Ada" });
  expect(payload.data.feedback[0]?.author).not.toHaveProperty("email");
  expect(payload.data.feedback[0]?.author).not.toHaveProperty("customer");
  expect(payload.data.attachments[0]).toMatchObject({
    uploadUrl: "https://storage.test/upload",
    accessUrl: "https://storage.test/download"
  });
});

test("dry-run import reports counts scopes redaction and non-fatal conflicts", () => {
  const payload = exportBetterFeedbackData(data(), { generatedAt: now });
  const { scope: _scope, ...existingBoard } = data().boards[0]!;
  const report = dryRunImportBetterFeedbackData(payload, {
    ...data(),
    boards: [existingBoard]
  });

  expect(report.ok).toBe(true);
  expect(report.counts).toEqual({
    boards: 2,
    statuses: 2,
    feedback: 2,
    comments: 1,
    votes: 1,
    attachments: 1,
    notificationPreferences: 2,
    activity: 2
  });
  expect(report.scopes).toEqual({
    mode: "scoped",
    values: [
      { type: "workspace", id: "team_a" },
      { type: "workspace", id: "team_b" }
    ]
  });
  expect(report.redaction.snapshotFields).toEqual(["id"]);
  expect(report.issues).toEqual([
    expect.objectContaining({
      level: "warning",
      code: "conflicting_board_slug"
    }),
    expect.objectContaining({
      level: "warning",
      code: "conflicting_board_slug"
    })
  ]);
});

test("plans append-only JSON import without overwriting existing records", () => {
  const payload = exportBetterFeedbackData(data(), { generatedAt: now });
  const existing = {
    ...data(),
    boards: [{ ...data().boards[0]!, name: "Existing feedback" }],
    statuses: [],
    feedback: [],
    comments: [],
    votes: [],
    attachments: [],
    notificationPreferences: [],
    activity: []
  };
  const plan = planBetterFeedbackImport(payload, existing);

  expect(plan.ok).toBe(true);
  expect(plan.created).toEqual({
    boards: 1,
    statuses: 2,
    feedback: 2,
    comments: 1,
    votes: 1,
    attachments: 1,
    notificationPreferences: 2,
    activity: 2
  });
  expect(plan.skipped).toEqual({
    boards: 1,
    statuses: 0,
    feedback: 0,
    comments: 0,
    votes: 0,
    attachments: 0,
    notificationPreferences: 0,
    activity: 0
  });
  expect(plan.data.boards.find((board) => board.id === "board_a")?.name).toBe("Existing feedback");
  expect(plan.data.boards.find((board) => board.id === "board_b")?.name).toBe("Feedback");
});

test("plans import with attachment URLs stripped unless explicitly allowed", () => {
  const payload = exportBetterFeedbackData(data(), {
    generatedAt: now,
    includeAttachmentUrls: true
  });
  const stripped = planBetterFeedbackImport(payload);
  const preserved = planBetterFeedbackImport(payload, undefined, { includeAttachmentUrls: true });

  expect(stripped.ok).toBe(true);
  expect(stripped.data.attachments[0]).not.toHaveProperty("uploadUrl");
  expect(stripped.data.attachments[0]).not.toHaveProperty("accessUrl");
  expect(preserved.ok).toBe(true);
  expect(preserved.data.attachments[0]).toMatchObject({
    uploadUrl: "https://storage.test/upload",
    accessUrl: "https://storage.test/download"
  });
});

test("plans invalid import as a non-mutating failed plan", () => {
  const payload = exportBetterFeedbackData(data(), { generatedAt: now });
  const invalidPayload: BetterFeedbackExportPayload = {
    ...payload,
    data: {
      ...payload.data,
      feedback: [{ ...payload.data.feedback[0]!, statusId: "missing_status" }]
    }
  };
  const existing = data();
  const plan = planBetterFeedbackImport(invalidPayload, existing);

  expect(plan.ok).toBe(false);
  expect(plan.created.feedback).toBe(0);
  expect(plan.data).toEqual(existing);
  expect(plan.report.issues).toContainEqual(
    expect.objectContaining({
      level: "error",
      code: "missing_status"
    })
  );
});

test("dry-run import reports invalid relationships and attachment URL risk without mutating payload", () => {
  const payload = exportBetterFeedbackData(data(), {
    generatedAt: now,
    includeAttachmentUrls: true
  });
  const invalidPayload: BetterFeedbackExportPayload = {
    ...payload,
    data: {
      ...payload.data,
      boards: [{ ...payload.data.boards[0]!, slug: "" }, { ...payload.data.boards[0]! }],
      statuses: [{ ...payload.data.statuses[0]!, boardId: "missing_board", key: "later" as never }],
      feedback: [{ ...payload.data.feedback[0]!, statusId: "missing_status" }],
      comments: [{ ...payload.data.comments[0]!, feedbackId: "missing_feedback" }],
      votes: [{ ...payload.data.votes[0]!, feedbackId: "missing_feedback" }],
      attachments: [{ ...payload.data.attachments[0]!, feedbackId: "missing_feedback" }]
    }
  };
  const report = dryRunImportBetterFeedbackData(invalidPayload);

  expect(report.ok).toBe(false);
  expect(report.issues.map((item) => item.code)).toEqual([
    "invalid_board_slug",
    "missing_board",
    "invalid_status_key",
    "missing_status",
    "missing_feedback",
    "missing_feedback",
    "missing_feedback",
    "attachment_urls_present",
    "missing_board"
  ]);
  expect(invalidPayload.data.attachments[0]).toHaveProperty("uploadUrl");
});

test("dry-run import reports cross-board statuses and cross-scope child records", () => {
  const payload = exportBetterFeedbackData(data(), { generatedAt: now });
  const invalidPayload: BetterFeedbackExportPayload = {
    ...payload,
    data: {
      ...payload.data,
      feedback: [
        {
          ...payload.data.feedback[0]!,
          statusId: "status_b_new"
        }
      ],
      comments: [
        {
          ...payload.data.comments[0]!,
          scope: { type: "workspace", id: "team_b" }
        }
      ],
      votes: [
        {
          ...payload.data.votes[0]!,
          scope: { type: "workspace", id: "team_b" }
        }
      ],
      attachments: [
        {
          ...payload.data.attachments[0]!,
          scope: { type: "workspace", id: "team_b" }
        }
      ],
      notificationPreferences: [
        {
          ...payload.data.notificationPreferences[0]!,
          scope: { type: "workspace", id: "team_b" }
        }
      ]
    }
  };
  const report = dryRunImportBetterFeedbackData(invalidPayload);

  expect(report.ok).toBe(false);
  expect(report.issues).toEqual([
    expect.objectContaining({
      level: "error",
      code: "status_board_mismatch",
      path: "data.feedback.0.statusId"
    }),
    expect.objectContaining({
      level: "error",
      code: "scope_mismatch",
      path: "data.comments.0.scope"
    }),
    expect.objectContaining({
      level: "error",
      code: "scope_mismatch",
      path: "data.votes.0.scope"
    }),
    expect.objectContaining({
      level: "error",
      code: "scope_mismatch",
      path: "data.attachments.0.scope"
    }),
    expect.objectContaining({
      level: "error",
      code: "scope_mismatch",
      path: "data.notificationPreferences.0.scope"
    })
  ]);
});

test("dry-run CSV import validates feedback rows against target boards and statuses", () => {
  const csv = [
    "boardSlug,title,description,statusKey,authorId,authorDisplayName,authorEmail,scopeType,scopeId",
    'feedback,"Quoted, title",Please import this,under_review,user_1,Ada,ada@example.com,workspace,team_a',
    "feedback,Missing target board,,under_review,,,,workspace,team_c",
    "feedback,Missing status,,shipped,,,,workspace,team_a",
    "feedback,,,,,,,workspace,"
  ].join("\n");
  const report = dryRunImportBetterFeedbackCsv(csv, data());

  expect(report.ok).toBe(false);
  expect(report.rows).toBe(4);
  expect(report.validRows).toBe(1);
  expect(report.preview[0]).toEqual({
    boardSlug: "feedback",
    title: "Quoted, title",
    description: "Please import this",
    statusKey: "under_review",
    authorId: "user_1",
    authorDisplayName: "Ada",
    authorEmail: "ada@example.com",
    scopeType: "workspace",
    scopeId: "team_a"
  });
  expect(report.issues.map((issue) => issue.code)).toEqual([
    "missing_board",
    "missing_status",
    "missing_title",
    "incomplete_scope"
  ]);
});

test("dry-run CSV import reports missing required headers", () => {
  const report = dryRunImportBetterFeedbackCsv("title\nNo board", data());

  expect(report.ok).toBe(false);
  expect(report.issues).toEqual([
    {
      level: "error",
      code: "missing_header",
      message: "CSV is missing required 'boardSlug' header.",
      column: "boardSlug"
    },
    {
      level: "error",
      code: "missing_board",
      message: "Board '' was not found in the target data.",
      row: 2,
      column: "boardSlug"
    }
  ]);
});
