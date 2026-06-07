import { expect, test } from "bun:test";
import {
  createAuthRequired,
  decodeCreateCommentInput,
  decodeCreateFeedbackInput,
  decodeVoteFeedbackInput,
  mapCreateCommentResult,
  mapCreateFeedbackResult,
  mapFeedbackFailure,
  mapListCommentsResult,
  mapVoteFeedbackResult
} from "./http";

test("decodes create feedback input with a fallback board slug", () => {
  expect(
    decodeCreateFeedbackInput(
      {
        title: "Add screenshots",
        description: "Bug reports need attachments."
      },
      "feedback"
    )
  ).toEqual({
    boardSlug: "feedback",
    title: "Add screenshots",
    description: "Bug reports need attachments."
  });
});

test("rejects invalid create feedback input", () => {
  const result = decodeCreateFeedbackInput({ description: "Missing title" }, "feedback");

  expect("ok" in result && result.ok).toBe(false);
  expect(result).toMatchObject({
    ok: false,
    state: "invalid_request"
  });
});

test("maps service failures to UI-facing API states", () => {
  expect(
    mapFeedbackFailure({
      ok: false,
      reason: "scope_resolution_failed",
      detail: { ok: false, reason: "scope_missing" }
    })
  ).toMatchObject({
    ok: false,
    state: "scope_required",
    reason: "scope_missing"
  });

  expect(
    mapFeedbackFailure({
      ok: false,
      reason: "permission_denied",
      detail: { allow: false, reason: "permission_denied", detail: "customers-only" }
    })
  ).toMatchObject({
    ok: false,
    state: "permission_denied",
    reason: "permission_denied"
  });
});

test("maps successful create feedback results", () => {
  expect(
    mapCreateFeedbackResult({
      ok: true,
      feedback: {
        id: "feedback_1",
        boardId: "board_1",
        statusId: "status_1",
        title: "Roadmap view",
        visibility: "visible",
        upvotes: 0,
        downvotes: 0,
        score: 0,
        commentCount: 0,
        createdAt: "2026-06-07T00:00:00.000Z",
        updatedAt: "2026-06-07T00:00:00.000Z"
      }
    })
  ).toMatchObject({
    ok: true,
    data: {
      feedback: {
        id: "feedback_1",
        title: "Roadmap view"
      }
    }
  });
});

test("creates an auth-required response state", () => {
  expect(createAuthRequired()).toEqual({
    ok: false,
    state: "auth_required",
    message: "Sign in before using BetterFeedback."
  });
});

test("decodes vote feedback input", () => {
  expect(decodeVoteFeedbackInput({ feedbackId: "feedback_1", value: -1 })).toEqual({
    feedbackId: "feedback_1",
    value: -1
  });
  expect(decodeVoteFeedbackInput({ feedbackId: "feedback_1", value: null })).toEqual({
    feedbackId: "feedback_1",
    value: null
  });
  expect(decodeVoteFeedbackInput({ feedbackId: "feedback_1", value: 0 })).toMatchObject({
    ok: false,
    state: "invalid_request"
  });
});

test("maps successful vote feedback results", () => {
  expect(
    mapVoteFeedbackResult({
      ok: true,
      feedback: {
        id: "feedback_1",
        boardId: "board_1",
        statusId: "status_1",
        title: "Voting",
        visibility: "visible",
        upvotes: 0,
        downvotes: 1,
        score: -1,
        commentCount: 0,
        createdAt: "2026-06-07T00:00:00.000Z",
        updatedAt: "2026-06-07T00:00:00.000Z"
      }
    })
  ).toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", score: -1 } }
  });
});

test("decodes and maps comment responses", () => {
  expect(decodeCreateCommentInput({ feedbackId: "feedback_1", body: "Needs repro steps" })).toEqual({
    feedbackId: "feedback_1",
    body: "Needs repro steps"
  });
  expect(decodeCreateCommentInput({ feedbackId: "feedback_1", body: "" })).toMatchObject({
    ok: false,
    state: "invalid_request"
  });

  const comment = {
    id: "comment_1",
    feedbackId: "feedback_1",
    body: "Needs repro steps",
    visibility: "visible" as const,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  };

  expect(mapCreateCommentResult({ ok: true, comment })).toMatchObject({
    ok: true,
    data: { comment: { id: "comment_1", body: "Needs repro steps" } }
  });
  expect(mapListCommentsResult({ ok: true, comments: [comment] })).toMatchObject({
    ok: true,
    data: { comments: [{ id: "comment_1", body: "Needs repro steps" }] }
  });
});
