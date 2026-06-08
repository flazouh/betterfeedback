import {
  createDefaultBetterFeedbackData,
  InMemoryBetterFeedbackRepository,
  type BetterFeedbackRepository
} from "@betterfeedback/core";

declare global {
  var betterFeedbackPrivateReportsRepository: BetterFeedbackRepository | undefined;
}

const createSeededRepository = (): BetterFeedbackRepository => {
  const data = createDefaultBetterFeedbackData("2026-06-07T00:00:00.000Z");
  data.boards[0] = {
    ...data.boards[0]!,
    name: "Private bug reports",
    description: "Private reports visible to the author and moderators",
    submissionMode: "private_report",
    votingMode: "disabled",
    votePresentation: "current_user_only"
  };
  data.statuses[0] = {
    ...data.statuses[0]!,
    name: "Under review"
  };
  data.statuses.push(
    {
      id: "status_planned",
      boardId: "board_default",
      name: "Planned",
      key: "planned",
      position: 1,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_in_progress",
      boardId: "board_default",
      name: "In progress",
      key: "in_progress",
      position: 2,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_shipped",
      boardId: "board_default",
      name: "Shipped",
      key: "shipped",
      position: 3,
      isDefault: false,
      createdAt: "2026-06-07T00:00:00.000Z",
      updatedAt: "2026-06-07T00:00:00.000Z"
    },
    {
      id: "status_closed",
      boardId: "board_default",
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
    boardId: "board_default",
    statusId: "status_new",
    title: "Checkout invoice export fails",
    description: "The CSV export fails only for this account's billing workspace.",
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
  data.feedback.push({
    id: "feedback_seed_other_author",
    boardId: "board_default",
    statusId: "status_new",
    title: "Other account cannot load exports",
    description: "This seeded report belongs to another author and should stay out of the normal user list.",
    author: {
      id: "other-customer",
      displayName: "Other Customer",
      email: "other@example.com",
      imageUrl: null
    },
    visibility: "visible",
    upvotes: 0,
    downvotes: 0,
    score: 0,
    commentCount: 0,
    createdAt: "2026-06-07T10:00:00.000Z",
    updatedAt: "2026-06-07T10:00:00.000Z"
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
  globalThis.betterFeedbackPrivateReportsRepository ?? createSeededRepository();

if (!globalThis.betterFeedbackPrivateReportsRepository) {
  globalThis.betterFeedbackPrivateReportsRepository = repository;
}

export const getExampleRepositoryData = () =>
  (repository as InMemoryBetterFeedbackRepository).data;
