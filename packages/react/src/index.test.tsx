import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FeedbackWidget,
  betterFeedbackReact,
  createBetterFeedbackClient,
  sortFeedbackForDisplay
} from "./index";
import type { FeedbackItem } from "@betterfeedback/core";

const feedbackItem: FeedbackItem = {
  id: "feedback_1",
  boardId: "board_1",
  statusId: "status_1",
  title: "Add GitHub issue linking",
  visibility: "visible" as const,
  upvotes: 3,
  downvotes: 1,
  score: 2,
  commentCount: 1,
  createdAt: "2026-06-07T00:00:00.000Z",
  updatedAt: "2026-06-07T00:00:00.000Z"
};

test("declares the headless React surface", () => {
  expect(betterFeedbackReact).toEqual({
    surface: "headless-react",
    includes: ["client", "hook", "starter-widget"]
  });
});

test("client lists and creates feedback through the configured endpoint", async () => {
  const calls: { input: RequestInfo | URL; init?: RequestInit }[] = [];
  const client = createBetterFeedbackClient({
    endpoint: "/custom-feedback",
    fetch: async (input, init) => {
      calls.push({
        input,
        ...(init ? { init } : {})
      });

      return new Response(
        JSON.stringify({
          ok: true,
          data:
            init?.method === "PATCH"
              ? {
                  feedback: {
                    ...feedbackItem,
                    downvotes: 1,
                    score: 2,
                    currentUserVote: JSON.parse(String(init.body)).value
                  }
                }
              : init?.method === "POST"
              ? { feedback: feedbackItem }
              : init?.method === "PUT"
              ? {
                  comment: {
                    id: "comment_1",
                    feedbackId: "feedback_1",
                    body: "Exactly this",
                    visibility: "visible",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : String(input).includes("feedbackId=")
              ? {
                  comments: [
                    {
                      id: "comment_1",
                      feedbackId: "feedback_1",
                      body: "Exactly this",
                      visibility: "visible",
                      createdAt: "2026-06-07T00:00:00.000Z",
                      updatedAt: "2026-06-07T00:00:00.000Z"
                    }
                  ]
                }
              : { feedback: [feedbackItem] }
        }),
        { headers: { "content-type": "application/json" } }
      );
    }
  });

  await expect(client.list()).resolves.toMatchObject({
    ok: true,
    data: { feedback: [{ id: "feedback_1" }] }
  });
  await expect(client.create({ title: "Add GitHub issue linking" })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1" } }
  });
  await expect(client.vote({ feedbackId: "feedback_1", value: -1 })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", currentUserVote: -1 } }
  });
  await expect(client.vote({ feedbackId: "feedback_1", value: null })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", currentUserVote: null } }
  });
  await expect(client.comment({ feedbackId: "feedback_1", body: "Exactly this" })).resolves.toMatchObject({
    ok: true,
    data: { comment: { id: "comment_1" } }
  });
  await expect(client.listComments("feedback_1")).resolves.toMatchObject({
    ok: true,
    data: { comments: [{ id: "comment_1" }] }
  });

  expect(calls.map((call) => [call.input, call.init?.method])).toEqual([
    ["/custom-feedback", "GET"],
    ["/custom-feedback", "POST"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PUT"],
    ["/custom-feedback?feedbackId=feedback_1", "GET"]
  ]);
  expect(calls[1]?.init?.body).toBe(JSON.stringify({ title: "Add GitHub issue linking" }));
  expect(calls[2]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", value: -1 }));
  expect(calls[3]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", value: null }));
  expect(calls[4]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", body: "Exactly this" }));
});

test("client returns invalid_request for malformed API JSON", async () => {
  const client = createBetterFeedbackClient({
    fetch: async () => new Response("nope")
  });

  await expect(client.list()).resolves.toMatchObject({
    ok: false,
    state: "invalid_request"
  });
});

test("sorts feedback by score and recency for display", () => {
  expect(
    sortFeedbackForDisplay([
      { ...feedbackItem, id: "older", score: 1, createdAt: "2026-06-01T00:00:00.000Z" },
      { ...feedbackItem, id: "newer", score: 1, createdAt: "2026-06-07T00:00:00.000Z" },
      { ...feedbackItem, id: "top", score: 5, createdAt: "2026-06-02T00:00:00.000Z" }
    ]).map((item: FeedbackItem) => item.id)
  ).toEqual(["top", "newer", "older"]);
});

test("renders the starter widget shell", () => {
  const client = {
    async list() {
      return { ok: true as const, data: { feedback: [] } };
    },
    async create() {
      return { ok: true as const, data: { feedback: feedbackItem } };
    },
    async vote() {
      return {
        ok: true as const,
        data: { feedback: { ...feedbackItem, downvotes: 1, score: -1 } }
      };
    },
    async listComments() {
      return { ok: true as const, data: { comments: [] } };
    },
    async comment() {
      return {
        ok: true as const,
        data: {
          comment: {
            id: "comment_1",
            feedbackId: "feedback_1",
            body: "Looks good",
            visibility: "visible" as const,
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    }
  };

  const html = renderToStaticMarkup(<FeedbackWidget client={client} title="Product feedback" />);

  expect(html).toContain("Product feedback");
  expect(html).toContain("Short title");
  expect(html).toContain("Send feedback");
  expect(html).toContain("var(--card, #fbf9ff)");
  expect(html).toContain("var(--primary, #171719)");
});
