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

test("private reports show the author their own reports and keep other reports out of the normal list", async () => {
  const activityStart = getExampleRepositoryData().activity.length;
  const created = await POST(
    request("POST", {
      title: "Private report smoke test",
      description: "Only the submitting user should see this report in the normal view."
    })
  );
  const createdBody = await created.json();

  expect(created.status).toBe(200);
  expect(createdBody).toMatchObject({
    ok: true,
    data: {
      feedback: {
        title: "Private report smoke test",
        author: { id: "demo-founder" },
        visibility: "visible"
      }
    }
  });

  const feedbackId = createdBody.data.feedback.id;
  const listed = await GET(request("GET"));
  const listedBody = await listed.json();

  expect(listed.status).toBe(200);
  expect(listedBody.ok).toBe(true);
  expect(listedBody.data.feedback.map((item: { id: string }) => item.id)).toContain(feedbackId);
  expect(listedBody.data.feedback.map((item: { id: string }) => item.id)).not.toContain(
    "feedback_seed_other_author"
  );

  const commented = await PUT(request("PUT", { feedbackId, body: "Private report comment." }));
  const commentedBody = await commented.json();

  expect(commented.status).toBe(200);
  expect(commentedBody).toMatchObject({
    ok: true,
    data: {
      comment: {
        feedbackId,
        body: "Private report comment.",
        author: { id: "demo-founder" }
      }
    }
  });

  const moderationList = await GET(
    new Request("http://betterfeedback.test/api/betterfeedback/feedback?moderation=1")
  );
  const moderationListBody = await moderationList.json();

  expect(moderationList.status).toBe(200);
  expect(moderationListBody.ok).toBe(true);
  expect(moderationListBody.data.feedback.map((item: { id: string }) => item.id)).toContain(feedbackId);
  expect(moderationListBody.data.feedback.map((item: { id: string }) => item.id)).toContain(
    "feedback_seed_other_author"
  );

  const statusChanged = await PATCH(request("PATCH", { feedbackId, statusId: "status_in_progress" }));
  const statusChangedBody = await statusChanged.json();

  expect(statusChanged.status).toBe(200);
  expect(statusChangedBody).toMatchObject({
    ok: true,
    data: { feedback: { id: feedbackId, statusId: "status_in_progress" } }
  });

  const activity = getExampleRepositoryData().activity.slice(activityStart);
  expect(activity.map((event) => event.name)).toEqual([
    "feedback.created",
    "comment.created",
    "feedback.status_changed"
  ]);
  expect(activity.every((event) => event.actor?.id === "demo-founder")).toBe(true);
});
