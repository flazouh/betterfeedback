import { expect, test } from "bun:test";
import { getExampleRepositoryData } from "../betterfeedback/repository";
import { GET, PATCH, POST, PUT } from "../betterfeedback/route-handlers";

const request = (method: string, body?: unknown): Request =>
  new Request("http://betterfeedback.test/api/betterfeedback/feedback", {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body)
        })
  });

test("Next example route handlers cover user and moderation feedback flows", async () => {
  const activityStart = getExampleRepositoryData().activity.length;
  const created = await POST(
    request("POST", {
      title: "Example route smoke test",
      description: "Proves the Next example route glue is executable."
    })
  );
  const createdBody = await created.json();

  expect(created.status).toBe(200);
  expect(createdBody.ok).toBe(true);

  const feedbackId = createdBody.data.feedback.id;
  const voted = await PATCH(request("PATCH", { feedbackId, value: 1 }));
  const votedBody = await voted.json();

  expect(voted.status).toBe(200);
  expect(votedBody.ok).toBe(true);
  expect(votedBody.data.feedback.upvotes).toBe(1);

  const clearedVote = await PATCH(request("PATCH", { feedbackId, value: null }));
  const clearedVoteBody = await clearedVote.json();

  expect(clearedVote.status).toBe(200);
  expect(clearedVoteBody).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, upvotes: 0, downvotes: 0, score: 0, currentUserVote: null } }
  });

  const downvoted = await PATCH(request("PATCH", { feedbackId, value: -1 }));
  const downvotedBody = await downvoted.json();
  const moderationList = await GET(
    new Request("http://betterfeedback.test/api/betterfeedback/feedback?moderation=1")
  );
  const moderationListBody = await moderationList.json();

  expect(downvoted.status).toBe(200);
  expect(downvotedBody).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, upvotes: 0, downvotes: 1, score: -1, currentUserVote: -1 } }
  });
  expect(moderationList.status).toBe(200);
  expect(moderationListBody).toMatchObject({
    ok: true,
    data: {
      votesByFeedbackId: {
        [feedbackId]: [
          {
            voterId: "demo-founder",
            value: -1,
            voter: { displayName: "Demo Founder", email: "founder@example.com" }
          }
        ]
      }
    }
  });

  const commented = await PUT(request("PUT", { feedbackId, body: "Confirmed in the example smoke test." }));
  const commentedBody = await commented.json();
  const muted = await PATCH(
    request("PATCH", { notificationPreference: true, feedbackId, channel: "email", enabled: false })
  );
  const mutedBody = await muted.json();
  const statusChanged = await PATCH(request("PATCH", { feedbackId, statusId: "status_shipped" }));
  const statusChangedBody = await statusChanged.json();
  const hidden = await PATCH(request("PATCH", { feedbackId, action: "hide" }));
  const hiddenBody = await hidden.json();

  expect(commented.status).toBe(200);
  expect(commentedBody.ok).toBe(true);
  expect(commentedBody.data.comment).toMatchObject({
    feedbackId,
    body: "Confirmed in the example smoke test."
  });
  expect(muted.status).toBe(200);
  expect(mutedBody).toMatchObject({
    ok: true,
    data: { preference: { feedbackId, channel: "email", enabled: false } }
  });
  expect(statusChanged.status).toBe(200);
  expect(statusChangedBody).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, statusId: "status_shipped" } }
  });

  const canonical = await POST(
    request("POST", {
      title: "Canonical example request",
      description: "Merge targets stay explicit in the example."
    })
  );
  const canonicalBody = await canonical.json();

  expect(canonical.status).toBe(200);
  expect(canonicalBody.ok).toBe(true);

  const canonicalId = canonicalBody.data.feedback.id;
  const duplicate = await PATCH(request("PATCH", { feedbackId, duplicateOfId: canonicalId }));
  const duplicateBody = await duplicate.json();

  expect(duplicate.status).toBe(200);
  expect(duplicateBody).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, duplicateOfId: canonicalId } }
  });

  const merged = await PATCH(
    request("PATCH", {
      feedbackId,
      targetFeedbackId: canonicalId,
      sourceState: "soft_delete",
      votes: "leave",
      comments: "leave",
      attachments: "leave"
    })
  );
  const mergedBody = await merged.json();

  expect(merged.status).toBe(200);
  expect(mergedBody).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, mergedIntoId: canonicalId, visibility: "deleted" } }
  });

  expect(hidden.status).toBe(200);
  expect(hiddenBody).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, visibility: "hidden" } }
  });

  const listed = await GET(request("GET"));
  const listedBody = await listed.json();

  expect(listed.status).toBe(200);
  expect(listedBody.ok).toBe(true);
  expect(listedBody.data.feedback.some((item: { id: string }) => item.id === feedbackId)).toBe(false);

  const activity = getExampleRepositoryData().activity.slice(activityStart);
  const activityNames = activity.map((event) => event.name);

  expect(activityNames).toEqual([
    "feedback.created",
    "vote.created",
    "vote.cleared",
    "vote.created",
    "comment.created",
    "notification.preference_changed",
    "feedback.status_changed",
    "feedback.hidden",
    "feedback.created",
    "feedback.duplicate_marked",
    "feedback.merged"
  ]);
  expect(activity.every((event) => event.id && event.createdAt && event.resource.id)).toBe(true);
  expect(activity.every((event) => !Number.isNaN(Date.parse(event.createdAt)))).toBe(true);
  expect(activity.find((event) => event.name === "feedback.created")).toMatchObject({
    actor: {
      id: "demo-founder",
      displayName: "Demo Founder",
      email: "founder@example.com"
    },
    resource: {
      type: "feedback",
      id: feedbackId
    }
  });
  expect(activity.find((event) => event.name === "feedback.status_changed")).toMatchObject({
    resource: {
      type: "feedback",
      id: feedbackId
    },
    metadata: {
      statusId: "status_shipped"
    }
  });
  expect(activity.find((event) => event.name === "feedback.merged")?.metadata).toEqual({
    targetFeedbackId: canonicalId,
    sourceState: "soft_delete",
    votes: "leave",
    comments: "leave",
    attachments: "leave"
  });
});
