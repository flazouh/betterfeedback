import { expect, test } from "bun:test";
import { getExampleRepositoryData } from "../betterfeedback/repository";
import { DELETE, GET, PATCH, POST, PUT } from "../betterfeedback/route-handlers";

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

  const attached = await PUT(
    request("PUT", {
      feedbackId,
      fileName: "private-report.png",
      contentType: "image/png",
      byteSize: 512
    })
  );
  const attachedBody = await attached.json();

  expect(attached.status).toBe(200);
  expect(attachedBody).toMatchObject({
    ok: true,
    data: {
      attachment: {
        feedbackId,
        fileName: "private-report.png",
        uploadUrl: `https://storage.example.test/upload/private-reports/${feedbackId}/private-report.png`
      }
    }
  });

  const attachmentId = attachedBody.data.attachment.id;
  const attachments = await GET(
    new Request(`http://betterfeedback.test/api/betterfeedback/feedback?feedbackId=${feedbackId}&attachments=1`)
  );
  const attachmentsBody = await attachments.json();

  expect(attachments.status).toBe(200);
  expect(attachmentsBody).toMatchObject({
    ok: true,
    data: {
      attachments: [{ id: attachmentId, feedbackId, fileName: "private-report.png" }]
    }
  });
  expect(attachmentsBody.data.attachments[0]).not.toHaveProperty("uploadUrl");
  expect(attachmentsBody.data.attachments[0]).not.toHaveProperty("accessUrl");

  const attachmentAccess = await GET(
    new Request(`http://betterfeedback.test/api/betterfeedback/feedback?attachmentId=${attachmentId}`)
  );
  const attachmentAccessBody = await attachmentAccess.json();

  expect(attachmentAccess.status).toBe(200);
  expect(attachmentAccessBody).toMatchObject({
    ok: true,
    data: {
      attachment: {
        id: attachmentId,
        accessUrl: `https://storage.example.test/download/private-reports/${feedbackId}/private-report.png?expires=300`
      }
    }
  });

  const deletedAttachment = await DELETE(
    new Request(`http://betterfeedback.test/api/betterfeedback/feedback?attachmentId=${attachmentId}`, {
      method: "DELETE"
    })
  );
  const deletedAttachmentBody = await deletedAttachment.json();
  const attachmentsAfterDelete = await GET(
    new Request(`http://betterfeedback.test/api/betterfeedback/feedback?feedbackId=${feedbackId}&attachments=1`)
  );
  const attachmentsAfterDeleteBody = await attachmentsAfterDelete.json();

  expect(deletedAttachment.status).toBe(200);
  expect(deletedAttachmentBody).toMatchObject({
    ok: true,
    data: { attachment: { id: attachmentId, visibility: "deleted" } }
  });
  expect(attachmentsAfterDeleteBody).toMatchObject({
    ok: true,
    data: { attachments: [] }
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
    "attachment.created",
    "attachment.deleted",
    "feedback.status_changed"
  ]);
  expect(activity.every((event) => event.actor?.id === "demo-founder")).toBe(true);
});
