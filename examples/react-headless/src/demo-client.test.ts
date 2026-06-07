import { expect, test } from "bun:test";
import { demoClient } from "./demo-client";

test("demo client submits and lists feedback through local route handlers", async () => {
  const created = await demoClient.create({
    title: "Screenshot-ready demo",
    description: "The example should prove the package loop works."
  });
  const voted = created.ok
    ? await demoClient.vote({ feedbackId: created.data.feedback.id, value: -1 })
    : created;
  const clearedVote = created.ok
    ? await demoClient.vote({ feedbackId: created.data.feedback.id, value: null })
    : created;
  const commented = created.ok
    ? await demoClient.comment({
        feedbackId: created.data.feedback.id,
        body: "This is the loop we want in the first demo."
      })
    : created;
  const comments = created.ok ? await demoClient.listComments(created.data.feedback.id) : created;
  const listed = await demoClient.list();

  expect(created).toMatchObject({
    ok: true,
    data: {
      feedback: {
        title: "Screenshot-ready demo",
        author: { id: "demo_user_1", displayName: "Avery Founder" },
        scope: { type: "workspace", id: "demo_workspace" }
      }
    }
  });
  expect(listed.ok && listed.data.feedback.some((item) => item.title === "Screenshot-ready demo")).toBe(
    true
  );
  expect(voted).toMatchObject({
    ok: true,
    data: { feedback: { downvotes: 1, score: -1, currentUserVote: -1 } }
  });
  expect(clearedVote).toMatchObject({
    ok: true,
    data: { feedback: { downvotes: 0, score: 0, currentUserVote: null } }
  });
  expect(commented).toMatchObject({
    ok: true,
    data: {
      comment: {
        body: "This is the loop we want in the first demo.",
        author: { id: "demo_user_1", displayName: "Avery Founder" },
        scope: { type: "workspace", id: "demo_workspace" }
      }
    }
  });
  expect(comments.ok && comments.data.comments.map((comment) => comment.body)).toEqual([
    "This is the loop we want in the first demo."
  ]);
  expect(
    listed.ok &&
      listed.data.feedback.find((item) => item.title === "Screenshot-ready demo")?.commentCount
  ).toBe(1);
});
