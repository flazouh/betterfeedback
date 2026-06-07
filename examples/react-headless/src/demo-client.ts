import {
  InMemoryBetterFeedbackRepository,
  createDefaultBetterFeedbackData,
  createStaticPermissionAdapter,
  createStaticScopeResolver,
  createStaticUserAdapter,
  type FeedbackServiceConfig
} from "@betterfeedback/core";
import { createBetterFeedbackRouteHandlers } from "@betterfeedback/next";
import { createBetterFeedbackClient } from "@betterfeedback/react";

const demoScope = { type: "workspace" as const, id: "demo_workspace", label: "Demo workspace" };
const demoData = createDefaultBetterFeedbackData();
demoData.boards = demoData.boards.map((board) => ({ ...board, scope: demoScope }));
demoData.feedback = [
  {
    id: "feedback_seed_1",
    boardId: "board_default",
    statusId: "status_new",
    title: "Link this report to a GitHub issue",
    description: "When a bug gets enough signal, send it to the repo with context.",
    author: {
      id: "customer_1",
      displayName: "Maya",
      email: "maya@example.com",
      imageUrl: null
    },
    scope: demoScope,
    visibility: "visible",
    upvotes: 18,
    downvotes: 2,
    score: 16,
    commentCount: 1,
    createdAt: "2026-06-07T08:00:00.000Z",
    updatedAt: "2026-06-07T08:18:00.000Z"
  },
  {
    id: "feedback_seed_2",
    boardId: "board_default",
    statusId: "status_new",
    title: "Let users downvote confusing ideas",
    description: "Negative signal helps us avoid shipping the loudest request by default.",
    author: {
      id: "customer_2",
      displayName: "Noah",
      email: "noah@example.com",
      imageUrl: null
    },
    scope: demoScope,
    visibility: "visible",
    upvotes: 9,
    downvotes: 1,
    score: 8,
    commentCount: 1,
    createdAt: "2026-06-07T07:35:00.000Z",
    updatedAt: "2026-06-07T08:05:00.000Z"
  }
];
demoData.comments = [
  {
    id: "comment_seed_1",
    feedbackId: "feedback_seed_1",
    body: "This is where the background agent should pick up reproduction steps.",
    author: {
      id: "demo_user_1",
      displayName: "Avery Founder",
      email: "avery@example.com",
      imageUrl: null
    },
    scope: demoScope,
    visibility: "visible",
    createdAt: "2026-06-07T08:12:00.000Z",
    updatedAt: "2026-06-07T08:12:00.000Z"
  },
  {
    id: "comment_seed_2",
    feedbackId: "feedback_seed_2",
    body: "Useful for roadmap hygiene, especially when AI ships more variants.",
    author: {
      id: "customer_3",
      displayName: "Iris",
      email: "iris@example.com",
      imageUrl: null
    },
    scope: demoScope,
    visibility: "visible",
    createdAt: "2026-06-07T08:02:00.000Z",
    updatedAt: "2026-06-07T08:02:00.000Z"
  }
];

const repository = new InMemoryBetterFeedbackRepository(demoData);

const config: FeedbackServiceConfig = {
  mode: "scoped",
  repository,
  currentUser: createStaticUserAdapter({
    id: "demo_user_1",
    displayName: "Avery Founder",
    email: "avery@example.com"
  }),
  permissions: createStaticPermissionAdapter({ allow: true }),
  scope: createStaticScopeResolver(demoScope)
};

const handlers = createBetterFeedbackRouteHandlers(config);

const callRoute = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = typeof input === "string" ? input : input.toString();
  const origin =
    typeof window === "undefined" ? "http://betterfeedback.example" : window.location.origin;
  const request = new Request(new URL(url, origin), init);

  const method = (init?.method ?? "GET").toUpperCase();

  if (method === "PATCH") {
    return handlers.PATCH(request);
  }

  if (method === "PUT") {
    return handlers.PUT(request);
  }

  if (method === "POST") {
    return handlers.POST(request);
  }

  return handlers.GET(request);
};

export const demoClient = createBetterFeedbackClient({
  endpoint: "/api/betterfeedback/feedback",
  fetch: callRoute
});
