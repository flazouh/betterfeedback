import { expect, test } from "bun:test";
import { betterFeedbackResend, createResendNotificationAdapter } from "./index";
import type { NotificationRequest } from "@betterfeedback/core";

test("declares Resend as optional", () => {
  expect(betterFeedbackResend.optional).toBe(true);
});

const notification: NotificationRequest = {
  event: "feedback.status_changed",
  board: {
    id: "board_1",
    slug: "feedback",
    name: "Feedback",
    visibility: "authenticated",
    submissionMode: "public_post",
    votingMode: "upvote_downvote",
    votePresentation: "net_score",
    defaultStatusId: "status_1",
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  },
  feedback: {
    id: "feedback_1",
    boardId: "board_1",
    statusId: "status_1",
    title: "Add status emails",
    visibility: "visible",
    upvotes: 0,
    downvotes: 0,
    score: 0,
    commentCount: 0,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  },
  recipients: [{ id: "user_1", email: "ada@example.com", displayName: "Ada" }],
  ctx: { requestId: "req_1" }
};

test("skips email when Resend API key is missing", async () => {
  const adapter = createResendNotificationAdapter({ apiKey: null, from: "feedback@example.com" });

  await expect(adapter.send(notification)).resolves.toEqual({
    skipped: true,
    reason: "missing-api-key"
  });
});

test("sends notification payload through Resend", async () => {
  const calls: { input: string | URL; init?: RequestInit }[] = [];
  const adapter = createResendNotificationAdapter({
    apiKey: "re_test",
    from: "feedback@example.com",
    subjectPrefix: "[BetterFeedback]",
    fetch: async (input, init) => {
      calls.push({
        input,
        ...(init ? { init } : {})
      });
      return new Response(JSON.stringify({ id: "email_1" }), {
        headers: { "content-type": "application/json" }
      });
    }
  });

  await expect(adapter.send(notification)).resolves.toEqual({ id: "email_1" });

  expect(calls[0]?.input).toBe("https://api.resend.com/emails");
  expect(calls[0]?.init?.headers).toMatchObject({
    authorization: "Bearer re_test",
    "content-type": "application/json"
  });
  expect(JSON.parse(String(calls[0]?.init?.body))).toMatchObject({
    from: "feedback@example.com",
    to: ["ada@example.com"],
    subject: "[BetterFeedback] Feedback status updated: Add status emails"
  });
});
