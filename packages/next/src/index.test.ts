import { expect, test } from "bun:test";
import {
  InMemoryBetterFeedbackRepository,
  createStaticPermissionAdapter,
  createStaticScopeResolver,
  createStaticUserAdapter,
  type FeedbackServiceConfig,
  type PermissionAdapter,
  type StorageAccessRequest,
  type StorageUploadRequest
} from "@betterfeedback/core";
import { betterFeedbackNext, createBetterFeedbackRouteHandlers, runtime } from "./index";

const createConfig = (overrides: Partial<FeedbackServiceConfig> = {}): FeedbackServiceConfig => ({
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

const json = async (response: Response) => response.json() as Promise<Record<string, unknown>>;

test("declares the Next.js App Router runtime", () => {
  expect(betterFeedbackNext).toEqual({
    runtime: "next-app-router",
    routeRuntime: "nodejs"
  });
  expect(runtime).toBe("nodejs");
});

test("POST creates feedback through the core service", async () => {
  const handlers = createBetterFeedbackRouteHandlers(createConfig());
  const response = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      headers: { "content-type": "application/json", "x-request-id": "req_1" },
      body: JSON.stringify({ title: "Let users downvote" })
    })
  );
  const body = await json(response);

  expect(response.status).toBe(200);
  expect(body).toMatchObject({
    ok: true,
    data: {
      feedback: {
        id: "feedback_1",
        title: "Let users downvote",
        author: { id: "user_1", displayName: "Ada" }
      }
    }
  });
});

test("GET lists feedback through the core service", async () => {
  const config = createConfig();
  const handlers = createBetterFeedbackRouteHandlers(config);

  await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Public roadmap" })
    })
  );

  const response = await handlers.GET(new Request("https://app.test/api/betterfeedback/feedback"));
  const body = await json(response);

  expect(response.status).toBe(200);
  expect(body).toMatchObject({
    ok: true,
    data: {
      feedback: [{ title: "Public roadmap" }]
    }
  });
});

test("GET lists feedback for the requested board slug", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards.push({
    id: "board_bugs",
    slug: "bugs",
    name: "Bugs",
    visibility: "authenticated",
    submissionMode: "public_post",
    votingMode: "upvote_downvote",
    votePresentation: "net_score",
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
  const handlers = createBetterFeedbackRouteHandlers(createConfig({ repository }));

  await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Roadmap request" })
    })
  );
  await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ boardSlug: "bugs", title: "Crash on settings page" })
    })
  );

  const defaultResponse = await handlers.GET(new Request("https://app.test/api/betterfeedback/feedback"));
  const bugsResponse = await handlers.GET(
    new Request("https://app.test/api/betterfeedback/feedback?boardSlug=bugs&feedback=1")
  );
  const getBoardResponse = await handlers.GET(new Request("https://app.test/api/betterfeedback/feedback?boardSlug=bugs"));

  expect(await json(defaultResponse)).toMatchObject({
    ok: true,
    data: { feedback: [{ title: "Roadmap request" }] }
  });
  expect(await json(bugsResponse)).toMatchObject({
    ok: true,
    data: {
      feedback: [{ title: "Crash on settings page" }],
      statuses: [{ id: "status_bugs_new", key: "under_review", name: "New" }]
    }
  });
  expect(await json(getBoardResponse)).toMatchObject({
    ok: true,
    data: { board: { slug: "bugs" } }
  });
});

test("GET lists and gets boards through the core service", async () => {
  const handlers = createBetterFeedbackRouteHandlers(createConfig());
  const listResponse = await handlers.GET(new Request("https://app.test/api/betterfeedback/feedback?boards=1"));
  const getResponse = await handlers.GET(new Request("https://app.test/api/betterfeedback/feedback?boardSlug=feedback"));

  expect(listResponse.status).toBe(200);
  expect(await json(listResponse)).toMatchObject({
    ok: true,
    data: { boards: [{ id: "board_default", slug: "feedback" }] }
  });
  expect(getResponse.status).toBe(200);
  expect(await json(getResponse)).toMatchObject({
    ok: true,
    data: { board: { id: "board_default", slug: "feedback" } }
  });
});

test("PATCH votes on feedback through the core service", async () => {
  const config = createConfig();
  const handlers = createBetterFeedbackRouteHandlers(config);

  const createdResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Vote from route" })
    })
  );
  const created = await json(createdResponse);
  const feedbackId = ((created.data as { feedback: { id: string } }).feedback.id);

  const response = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId, value: -1 })
    })
  );
  const clearedResponse = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId, value: null })
    })
  );

  expect(response.status).toBe(200);
  expect(await json(response)).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, downvotes: 1, score: -1 } }
  });
  expect(clearedResponse.status).toBe(200);
  expect(await json(clearedResponse)).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, downvotes: 0, score: 0 } }
  });
});

test("PATCH stores notification preferences through the core service", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  repository.data.boards.push({
    id: "board_bugs",
    slug: "bugs",
    name: "Bugs",
    visibility: "authenticated",
    submissionMode: "public_post",
    votingMode: "upvote_downvote",
    votePresentation: "net_score",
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
  const handlers = createBetterFeedbackRouteHandlers(config);

  const createdResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Notification route" })
    })
  );
  const created = await json(createdResponse);
  const feedbackId = (created.data as { feedback: { id: string } }).feedback.id;
  const bugsCreatedResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ boardSlug: "bugs", title: "Bug notification route" })
    })
  );
  const bugsCreated = await json(bugsCreatedResponse);
  const bugsFeedbackId = (bugsCreated.data as { feedback: { id: string } }).feedback.id;
  const response = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({
        notificationPreference: true,
        feedbackId,
        channel: "email",
        enabled: false
      })
    })
  );
  const feedbackScopedResponse = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({
        notificationPreference: true,
        feedbackId: bugsFeedbackId,
        channel: "email",
        enabled: false
      })
    })
  );
  const boardResponse = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({
        notificationPreference: true,
        boardSlug: "feedback",
        channel: "email",
        enabled: false
      })
    })
  );
  const mismatchedResponse = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({
        notificationPreference: true,
        feedbackId: bugsFeedbackId,
        boardSlug: "feedback",
        channel: "email",
        enabled: true
      })
    })
  );

  expect(response.status).toBe(200);
  expect(await json(response)).toMatchObject({
    ok: true,
    data: { preference: { userId: "user_1", boardId: "board_default", feedbackId, enabled: false } }
  });
  expect(feedbackScopedResponse.status).toBe(200);
  expect(await json(feedbackScopedResponse)).toMatchObject({
    ok: true,
    data: { preference: { userId: "user_1", boardId: "board_bugs", feedbackId: bugsFeedbackId, enabled: false } }
  });
  expect(boardResponse.status).toBe(200);
  expect(await json(boardResponse)).toMatchObject({
    ok: true,
    data: { preference: { userId: "user_1", boardId: "board_default", enabled: false } }
  });
  expect(mismatchedResponse.status).toBe(404);
  expect(await json(mismatchedResponse)).toMatchObject({
    ok: false,
    state: "feedback_not_found"
  });
  expect(repository.data.notificationPreferences).toHaveLength(3);
  expect(repository.data.activity.map((event) => event.name)).toContain("notification.preference_changed");
});

test("PATCH moderates feedback through the core service", async () => {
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
  const handlers = createBetterFeedbackRouteHandlers(createConfig({ repository }));
  const sourceResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Duplicate route request" })
    })
  );
  const targetResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Canonical route request" })
    })
  );
  const source = await json(sourceResponse);
  const target = await json(targetResponse);
  const feedbackId = (source.data as { feedback: { id: string } }).feedback.id;
  const targetFeedbackId = (target.data as { feedback: { id: string } }).feedback.id;

  const statusChanged = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId, statusId: "status_planned" })
    })
  );
  const triaged = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId, triage: true, priority: 42, metadata: { severity: "high" } })
    })
  );
  const hidden = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId, action: "hide" })
    })
  );
  const publicListAfterHide = await handlers.GET(new Request("https://app.test/api/betterfeedback/feedback"));
  const moderationListAfterHide = await handlers.GET(
    new Request("https://app.test/api/betterfeedback/feedback?moderation=1")
  );
  const duplicate = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId, duplicateOfId: targetFeedbackId })
    })
  );
  const merged = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId, targetFeedbackId })
    })
  );

  expect(statusChanged.status).toBe(200);
  expect(await json(statusChanged)).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, statusId: "status_planned" } }
  });
  expect(triaged.status).toBe(200);
  expect(await json(triaged)).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, priority: 42, metadata: { severity: "high" } } }
  });
  expect(hidden.status).toBe(200);
  expect(await json(hidden)).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, visibility: "hidden" } }
  });
  expect(await json(publicListAfterHide)).toMatchObject({
    ok: true,
    data: { feedback: [{ id: targetFeedbackId }] }
  });
  expect(await json(moderationListAfterHide)).toMatchObject({
    ok: true,
    data: { feedback: [{ id: feedbackId }, { id: targetFeedbackId }] }
  });
  expect(duplicate.status).toBe(200);
  expect(await json(duplicate)).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, duplicateOfId: targetFeedbackId } }
  });
  expect(merged.status).toBe(200);
  expect(await json(merged)).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, mergedIntoId: targetFeedbackId, visibility: "deleted" } }
  });
});

test("PUT creates comments and GET lists comments for feedback", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const config = createConfig({ repository });
  const handlers = createBetterFeedbackRouteHandlers(config);

  const createdResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Comments from route" })
    })
  );
  const created = await json(createdResponse);
  const feedbackId = (created.data as { feedback: { id: string } }).feedback.id;

  const commentResponse = await handlers.PUT(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PUT",
      body: JSON.stringify({ feedbackId, body: "Please link this to an issue." })
    })
  );
  const commentsResponse = await handlers.GET(
    new Request(`https://app.test/api/betterfeedback/feedback?feedbackId=${feedbackId}`)
  );

  expect(commentResponse.status).toBe(200);
  expect(await json(commentResponse)).toMatchObject({
    ok: true,
    data: {
      comment: {
        feedbackId,
        body: "Please link this to an issue.",
        author: { id: "user_1", displayName: "Ada" }
      }
    }
  });
  expect(await json(commentsResponse)).toMatchObject({
    ok: true,
    data: { comments: [{ feedbackId, body: "Please link this to an issue." }] }
  });

  repository.data.boards[0] = { ...repository.data.boards[0]!, commentsEnabled: false };
  const disabledResponse = await handlers.PUT(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PUT",
      body: JSON.stringify({ feedbackId, body: "This should be disabled." })
    })
  );

  expect(disabledResponse.status).toBe(409);
  expect(await json(disabledResponse)).toMatchObject({
    ok: false,
    state: "comments_disabled",
    message: "Comments are disabled for this feedback board."
  });
});

test("PATCH moderates comments through the core service", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const config = createConfig({ repository });
  const handlers = createBetterFeedbackRouteHandlers(config);

  const createdResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Moderate route comments" })
    })
  );
  const created = await json(createdResponse);
  const feedbackId = (created.data as { feedback: { id: string } }).feedback.id;
  const commentResponse = await handlers.PUT(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PUT",
      body: JSON.stringify({ feedbackId, body: "Hide this until reviewed." })
    })
  );
  const comment = await json(commentResponse);
  const commentId = (comment.data as { comment: { id: string } }).comment.id;

  const hidden = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ commentId, action: "hide" })
    })
  );
  const listedAfterHide = await handlers.GET(
    new Request(`https://app.test/api/betterfeedback/feedback?feedbackId=${feedbackId}`)
  );
  const moderationListedAfterHide = await handlers.GET(
    new Request(`https://app.test/api/betterfeedback/feedback?feedbackId=${feedbackId}&moderation=1`)
  );
  const deleted = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ commentId, action: "delete" })
    })
  );
  const deleteAgain = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ commentId, action: "delete" })
    })
  );

  expect(hidden.status).toBe(200);
  expect(await json(hidden)).toMatchObject({
    ok: true,
    data: { comment: { id: commentId, visibility: "hidden" } }
  });
  expect(await json(listedAfterHide)).toMatchObject({
    ok: true,
    data: { comments: [] }
  });
  expect(await json(moderationListedAfterHide)).toMatchObject({
    ok: true,
    data: { comments: [{ id: commentId, visibility: "hidden" }] }
  });
  expect(deleted.status).toBe(200);
  expect(await json(deleted)).toMatchObject({
    ok: true,
    data: { comment: { id: commentId, visibility: "deleted" } }
  });
  expect(deleteAgain.status).toBe(404);
  expect(await json(deleteAgain)).toMatchObject({
    ok: false,
    state: "comment_not_found"
  });
  expect(repository.data.activity.map((event) => event.name)).toContain("comment.hidden");
  expect(repository.data.activity.map((event) => event.name)).toContain("comment.deleted");
});

test("PUT creates attachments GET lists access and DELETE removes through storage", async () => {
  const storageCalls: unknown[] = [];
  const config = createConfig({
    attachments: {
      allowedContentTypes: ["image/png"],
      maxByteSize: 1024,
      maxPerFeedback: 2
    },
    storage: {
      async createUpload(input: StorageUploadRequest) {
        storageCalls.push(input);
        return {
          objectKey: `feedback/${input.feedbackId}/${input.fileName}`,
          uploadUrl: `https://storage.test/upload/${input.fileName}`
        };
      },
      async getDownloadUrl(input: StorageAccessRequest) {
        storageCalls.push(input);
        return { url: `https://storage.test/download/${input.attachment.objectKey}` };
      },
      async deleteObject(input) {
        storageCalls.push(input);
      }
    }
  });
  const handlers = createBetterFeedbackRouteHandlers(config);
  const createdResponse = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Screenshots from route" })
    })
  );
  const created = await json(createdResponse);
  const feedbackId = (created.data as { feedback: { id: string } }).feedback.id;

  const attachmentResponse = await handlers.PUT(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PUT",
      body: JSON.stringify({
        feedbackId,
        fileName: "bug.png",
        contentType: "image/png",
        byteSize: 42
      })
    })
  );
  const attachmentBody = await json(attachmentResponse);
  const attachmentId = ((attachmentBody.data as { attachment: { id: string } }).attachment.id);
  const listResponse = await handlers.GET(
    new Request(`https://app.test/api/betterfeedback/feedback?feedbackId=${feedbackId}&attachments=1`)
  );
  const accessResponse = await handlers.GET(
    new Request(`https://app.test/api/betterfeedback/feedback?attachmentId=${attachmentId}`)
  );
  const deleteResponse = await handlers.DELETE(
    new Request(`https://app.test/api/betterfeedback/feedback?attachmentId=${attachmentId}`, {
      method: "DELETE"
    })
  );
  const listAfterDeleteResponse = await handlers.GET(
    new Request(`https://app.test/api/betterfeedback/feedback?feedbackId=${feedbackId}&attachments=1`)
  );

  expect(attachmentResponse.status).toBe(200);
  expect(attachmentBody).toMatchObject({
    ok: true,
    data: {
      attachment: {
        feedbackId,
        fileName: "bug.png",
        uploadUrl: "https://storage.test/upload/bug.png"
      }
    }
  });
  expect(await json(listResponse)).toMatchObject({
    ok: true,
    data: { attachments: [{ id: attachmentId, fileName: "bug.png" }] }
  });
  expect(await json(accessResponse)).toMatchObject({
    ok: true,
    data: { attachment: { id: attachmentId, accessUrl: "https://storage.test/download/feedback/feedback_1/bug.png" } }
  });
  expect(deleteResponse.status).toBe(200);
  expect(await json(deleteResponse)).toMatchObject({
    ok: true,
    data: { attachment: { id: attachmentId, visibility: "deleted" } }
  });
  expect(await json(listAfterDeleteResponse)).toMatchObject({
    ok: true,
    data: { attachments: [] }
  });
  expect(storageCalls).toMatchObject([
    { feedbackId },
    { attachment: { id: attachmentId } },
    { attachment: { id: attachmentId } }
  ]);
});

test("POST returns auth-required before creating feedback when user is missing", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const handlers = createBetterFeedbackRouteHandlers(
    createConfig({
      repository,
      currentUser: createStaticUserAdapter(null)
    })
  );

  const response = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "No anonymous writes" })
    })
  );

  expect(response.status).toBe(401);
  expect(await json(response)).toMatchObject({
    ok: false,
    state: "auth_required"
  });
  expect(repository.data.feedback).toHaveLength(0);
});

test("POST returns invalid-request for malformed bodies", async () => {
  const handlers = createBetterFeedbackRouteHandlers(createConfig());
  const response = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ description: "title is required" })
    })
  );

  expect(response.status).toBe(400);
  expect(await json(response)).toMatchObject({
    ok: false,
    state: "invalid_request"
  });
});

test("PATCH returns invalid-request for malformed votes", async () => {
  const handlers = createBetterFeedbackRouteHandlers(createConfig());
  const response = await handlers.PATCH(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "PATCH",
      body: JSON.stringify({ feedbackId: "feedback_1", value: 0 })
    })
  );

  expect(response.status).toBe(400);
  expect(await json(response)).toMatchObject({
    ok: false,
    state: "invalid_request"
  });
});

test("permission denial returns a typed UI state", async () => {
  const permissions: PermissionAdapter = async () => ({ allow: false, reason: "customers-only" });
  const handlers = createBetterFeedbackRouteHandlers(createConfig({ permissions }));

  const response = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Private beta feedback" })
    })
  );

  expect(response.status).toBe(403);
  expect(await json(response)).toMatchObject({
    ok: false,
    state: "permission_denied"
  });
});

test("rate-limit denial returns a typed UI state", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const handlers = createBetterFeedbackRouteHandlers(
    createConfig({
      repository,
      rateLimit: async () => ({ allow: false, retryAfterSeconds: 60, reason: "too-fast" })
    })
  );

  const response = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Too many reports" })
    })
  );

  expect(response.status).toBe(429);
  expect(await json(response)).toMatchObject({
    ok: false,
    state: "rate_limited",
    reason: "too-fast"
  });
  expect(repository.data.feedback).toHaveLength(0);
});

test("scoped mode without scope fails closed", async () => {
  const handlers = createBetterFeedbackRouteHandlers(
    createConfig({
      mode: "scoped",
      scope: createStaticScopeResolver(null)
    })
  );

  const response = await handlers.POST(
    new Request("https://app.test/api/betterfeedback/feedback", {
      method: "POST",
      body: JSON.stringify({ title: "Scoped board" })
    })
  );

  expect(response.status).toBe(409);
  expect(await json(response)).toMatchObject({
    ok: false,
    state: "scope_required",
    reason: "scope_missing"
  });
});
