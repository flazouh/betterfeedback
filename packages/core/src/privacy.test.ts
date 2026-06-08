import { expect, test } from "bun:test";
import type { BetterFeedbackData } from "./repository";
import { anonymizeBetterFeedbackUser } from "./privacy";

const now = "2026-06-08T00:00:00.000Z";

const data = (): BetterFeedbackData => ({
  boards: [
    {
      id: "board_1",
      slug: "feedback",
      name: "Feedback",
      visibility: "authenticated",
      submissionMode: "public_post",
      votingMode: "upvote_downvote",
      votePresentation: "net_score",
      defaultStatusId: "status_1",
      createdAt: now,
      updatedAt: now
    }
  ],
  statuses: [
    {
      id: "status_1",
      boardId: "board_1",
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
      id: "feedback_1",
      boardId: "board_1",
      statusId: "status_1",
      title: "Export privacy controls",
      author: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com",
        imageUrl: "https://example.com/ada.png",
        customer: { plan: "enterprise" }
      },
      visibility: "visible",
      upvotes: 1,
      downvotes: 0,
      score: 1,
      commentCount: 1,
      createdAt: now,
      updatedAt: now
    }
  ],
  votes: [
    {
      id: "vote_1",
      feedbackId: "feedback_1",
      voterId: "user_1",
      voter: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com"
      },
      value: 1,
      createdAt: now,
      updatedAt: now
    }
  ],
  comments: [
    {
      id: "comment_1",
      feedbackId: "feedback_1",
      body: "Please ship this.",
      author: {
        id: "user_2",
        displayName: "Grace",
        email: "grace@example.com"
      },
      visibility: "visible",
      createdAt: now,
      updatedAt: now
    }
  ],
  attachments: [
    {
      id: "attachment_1",
      feedbackId: "feedback_1",
      objectKey: "feedback/feedback_1/screen.png",
      fileName: "screen.png",
      contentType: "image/png",
      byteSize: 1200,
      uploader: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com"
      },
      visibility: "visible",
      createdAt: now,
      updatedAt: now
    }
  ],
  notificationPreferences: [
    {
      id: "preference_1",
      userId: "user_1",
      channel: "email",
      enabled: false,
      feedbackId: "feedback_1",
      createdAt: now,
      updatedAt: now
    }
  ],
  activity: [
    {
      id: "event_1",
      name: "feedback.created",
      actor: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com"
      },
      resource: { type: "feedback", id: "feedback_1" },
      after: {
        author: {
          id: "user_1",
          displayName: "Ada",
          email: "ada@example.com"
        },
        reviewer: {
          id: "user_2",
          displayName: "Grace",
          email: "grace@example.com"
        }
      },
      metadata: {
        submitter: {
          id: "user_1",
          displayName: "Ada",
          email: "ada@example.com"
        }
      },
      createdAt: now
    }
  ]
});

test("anonymizes snapshots for one user without rewriting ownership ids", () => {
  const original = data();
  const anonymized = anonymizeBetterFeedbackUser(original, "user_1");

  expect(anonymized.feedback[0]?.author).toEqual({
    id: "user_1",
    displayName: "Deleted user",
    email: null,
    imageUrl: null
  });
  expect(anonymized.votes[0]?.voter).toEqual({
    id: "user_1",
    displayName: "Deleted user",
    email: null,
    imageUrl: null
  });
  expect(anonymized.attachments[0]?.uploader).toEqual({
    id: "user_1",
    displayName: "Deleted user",
    email: null,
    imageUrl: null
  });
  expect(anonymized.votes[0]?.voterId).toBe("user_1");
  expect(anonymized.notificationPreferences[0]?.userId).toBe("user_1");
  expect(anonymized.comments[0]?.author).toEqual({
    id: "user_2",
    displayName: "Grace",
    email: "grace@example.com"
  });
  expect(original.feedback[0]?.author).toMatchObject({
    displayName: "Ada",
    email: "ada@example.com",
    customer: { plan: "enterprise" }
  });
});

test("anonymizes audit actor and nested snapshot-shaped activity payloads", () => {
  const anonymized = anonymizeBetterFeedbackUser(data(), "user_1", {
    replacement: {
      displayName: "Former teammate"
    }
  });

  expect(anonymized.activity[0]?.actor).toEqual({
    id: "user_1",
    displayName: "Former teammate",
    email: null,
    imageUrl: null
  });
  expect(anonymized.activity[0]?.after).toEqual({
    author: {
      id: "user_1",
      displayName: "Former teammate",
      email: null,
      imageUrl: null
    },
    reviewer: {
      id: "user_2",
      displayName: "Grace",
      email: "grace@example.com"
    }
  });
  expect(anonymized.activity[0]?.metadata).toEqual({
    submitter: {
      id: "user_1",
      displayName: "Former teammate",
      email: null,
      imageUrl: null
    }
  });
});
