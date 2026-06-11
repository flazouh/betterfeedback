import {
  createDefaultBetterFeedbackData,
  InMemoryBetterFeedbackRepository,
  type BetterFeedbackRepository
} from "@betterfeedback/core";

declare global {
  var betterFeedbackExampleRepository: BetterFeedbackRepository | undefined;
}

const createSeededRepository = (): BetterFeedbackRepository => {
  const data = createDefaultBetterFeedbackData("2026-06-07T00:00:00.000Z");
  data.boards[0] = {
    ...data.boards[0]!,
    id: "board_bug_reports",
    slug: "bug-reports",
    name: "Bug Reports",
    description: "Broken flows, regressions, and product issues",
    defaultStatusId: "status_new"
  };
  data.boards.push({
    ...data.boards[0]!,
    id: "board_feature_requests",
    slug: "feature-requests",
    name: "Feature Requests",
    description: "Product ideas, improvements, and user requests",
    defaultStatusId: "status_feature_requested"
  });
  data.statuses[0] = {
    ...data.statuses[0]!,
    boardId: "board_bug_reports",
    name: "Under review"
  };
  data.statuses.push(
    {
      id: "status_planned",
      boardId: "board_bug_reports",
      name: "Planned",
      key: "planned",
      position: 1,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_in_progress",
      boardId: "board_bug_reports",
      name: "In progress",
      key: "in_progress",
      position: 2,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_shipped",
      boardId: "board_bug_reports",
      name: "Shipped",
      key: "shipped",
      position: 3,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_closed",
      boardId: "board_bug_reports",
      name: "Closed",
      key: "closed",
      position: 4,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_feature_requested",
      boardId: "board_feature_requests",
      name: "Requested",
      key: "under_review",
      position: 0,
      isDefault: true,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_feature_planned",
      boardId: "board_feature_requests",
      name: "Planned",
      key: "planned",
      position: 1,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_feature_in_progress",
      boardId: "board_feature_requests",
      name: "In progress",
      key: "in_progress",
      position: 2,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_feature_shipped",
      boardId: "board_feature_requests",
      name: "Shipped",
      key: "shipped",
      position: 3,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_feature_closed",
      boardId: "board_feature_requests",
      name: "Closed",
      key: "closed",
      position: 4,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    }
  );
  data.feedback.push({
    id: "feedback_seed_1",
    boardId: "board_bug_reports",
    statusId: "status_new",
    title: "Link in-app reports to GitHub issues",
    description: "When enough users upvote a bug, create a draft issue with the activity trail attached.",
    author: {
      id: "customer-1",
      displayName: "Avery Chen",
      email: "avery@example.com",
      imageUrl: null
    },
    visibility: "visible",
    upvotes: 4,
    downvotes: 1,
    score: 3,
    commentCount: 1,
    createdAt: "2026-06-07T09:00:00.000Z",
    updatedAt: "2026-06-07T09:20:00.000Z"
  });
  data.comments.push({
    id: "comment_seed_1",
    feedbackId: "feedback_seed_1",
    body: "This is exactly the handoff a background agent should be able to pick up.",
    author: {
      id: "demo-founder",
      displayName: "Demo Founder",
      email: "founder@example.com",
      imageUrl: null
    },
    visibility: "visible",
    createdAt: "2026-06-07T09:20:00.000Z",
    updatedAt: "2026-06-07T09:20:00.000Z"
  });

  return new InMemoryBetterFeedbackRepository(data);
};

export const repository: BetterFeedbackRepository =
  globalThis.betterFeedbackExampleRepository ?? createSeededRepository();

if (!globalThis.betterFeedbackExampleRepository) {
  globalThis.betterFeedbackExampleRepository = repository;
}

export const getExampleRepositoryData = () =>
  (repository as InMemoryBetterFeedbackRepository).data;
