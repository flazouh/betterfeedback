import { expect, test } from "bun:test";
import {
  createAuthRequired,
  createGetBoardInput,
  createListCommentsInput,
  createListBoardsInput,
  decodeCreateAttachmentInput,
  decodeChangeFeedbackStatusInput,
  decodeCreateCommentInput,
  decodeCreateFeedbackInput,
  decodeMarkFeedbackDuplicateInput,
  decodeMergeFeedbackInput,
  decodeModerateCommentInput,
  decodeModerateFeedbackInput,
  decodeSetNotificationPreferenceInput,
  decodeUpdateFeedbackTriageInput,
  decodeVoteFeedbackInput,
  mapCreateAttachmentResult,
  mapCreateCommentResult,
  mapCreateFeedbackResult,
  mapFeedbackFailure,
  mapGetBoardResult,
  mapGetAttachmentAccessResult,
  mapListBoardsResult,
  mapListAttachmentsResult,
  mapListCommentsResult,
  mapModerateCommentResult,
  mapModerateFeedbackResult,
  mapSetNotificationPreferenceResult,
  mapUpdateFeedbackTriageResult,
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

  expect(
    mapFeedbackFailure({
      ok: false,
      reason: "current_user_required"
    })
  ).toMatchObject({
    ok: false,
    state: "auth_required",
    message: "Sign in before using BetterFeedback."
  });

  expect(
    mapFeedbackFailure({
      ok: false,
      reason: "rate_limited",
      detail: { allow: false, retryAfterSeconds: 60, reason: "too-fast" }
    })
  ).toMatchObject({
    ok: false,
    state: "rate_limited",
    reason: "too-fast",
    detail: { retryAfterSeconds: 60 }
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

test("creates and maps board list/detail responses", () => {
  const board = {
    id: "board_1",
    slug: "feedback",
    name: "Feedback",
    visibility: "authenticated" as const,
    submissionMode: "public_post" as const,
    votingMode: "upvote_downvote" as const,
    votePresentation: "net_score" as const,
    defaultStatusId: "status_1",
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  };

  expect(createListBoardsInput()).toEqual({});
  expect(createGetBoardInput("feedback")).toEqual({ boardSlug: "feedback" });
  expect(createListCommentsInput("feedback_1", true)).toEqual({
    feedbackId: "feedback_1",
    includeModerated: true
  });
  expect(mapListBoardsResult({ ok: true, boards: [board] })).toMatchObject({
    ok: true,
    data: { boards: [{ id: "board_1", slug: "feedback", votePresentation: "net_score" }] }
  });
  expect(mapGetBoardResult({ ok: true, board })).toMatchObject({
    ok: true,
    data: { board: { id: "board_1", slug: "feedback", votePresentation: "net_score" } }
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

test("decodes and maps notification preference responses", () => {
  expect(
    decodeSetNotificationPreferenceInput(
      { notificationPreference: true, feedbackId: "feedback_1", channel: "email", enabled: false },
      "feedback"
    )
  ).toEqual({
    boardSlug: "feedback",
    feedbackId: "feedback_1",
    channel: "email",
    enabled: false
  });
  expect(
    decodeSetNotificationPreferenceInput(
      { notificationPreference: true, channel: "email", enabled: true, boardSlug: "roadmap" },
      "feedback"
    )
  ).toEqual({
    boardSlug: "roadmap",
    channel: "email",
    enabled: true
  });
  expect(decodeSetNotificationPreferenceInput({ notificationPreference: true, enabled: false }, "feedback")).toMatchObject({
    ok: false,
    state: "invalid_request"
  });

  expect(
    mapSetNotificationPreferenceResult({
      ok: true,
      preference: {
        id: "preference_1",
        userId: "user_1",
        channel: "email",
        enabled: false,
        boardId: "board_1",
        feedbackId: "feedback_1",
        createdAt: "2026-06-07T00:00:00.000Z",
        updatedAt: "2026-06-07T00:00:00.000Z"
      }
    })
  ).toMatchObject({
    ok: true,
    data: { preference: { id: "preference_1", enabled: false, feedbackId: "feedback_1" } }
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
  expect(mapFeedbackFailure({ ok: false, reason: "comments_disabled" })).toEqual({
    ok: false,
    state: "comments_disabled",
    message: "Comments are disabled for this feedback board."
  });
});

test("decodes and maps attachment responses", () => {
  expect(
    decodeCreateAttachmentInput({
      feedbackId: "feedback_1",
      fileName: "bug.png",
      contentType: "image/png",
      byteSize: 42
    })
  ).toEqual({
    feedbackId: "feedback_1",
    fileName: "bug.png",
    contentType: "image/png",
    byteSize: 42
  });

  const attachment = {
    id: "attachment_1",
    feedbackId: "feedback_1",
    objectKey: "feedback/feedback_1/bug.png",
    fileName: "bug.png",
    contentType: "image/png",
    byteSize: 42,
    visibility: "visible" as const,
    uploadUrl: "https://storage.test/upload/bug.png",
    accessUrl: "https://storage.test/download/bug.png",
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  };

  expect(mapCreateAttachmentResult({ ok: true, attachment })).toMatchObject({
    ok: true,
    data: { attachment: { id: "attachment_1", uploadUrl: "https://storage.test/upload/bug.png" } }
  });
  expect(mapListAttachmentsResult({ ok: true, attachments: [attachment] })).toMatchObject({
    ok: true,
    data: { attachments: [{ id: "attachment_1", fileName: "bug.png" }] }
  });
  expect(mapGetAttachmentAccessResult({ ok: true, attachment })).toMatchObject({
    ok: true,
    data: { attachment: { id: "attachment_1", accessUrl: "https://storage.test/download/bug.png" } }
  });
  expect(mapFeedbackFailure({ ok: false, reason: "storage_adapter_missing" })).toEqual({
    ok: false,
    state: "storage_required",
    message: "BetterFeedback storage is not configured for attachments."
  });
  expect(
    mapFeedbackFailure({
      ok: false,
      reason: "attachment_validation_failed",
      detail: {
        code: "attachment_too_large",
        message: "Attachment exceeds the configured byte limit."
      }
    })
  ).toEqual({
    ok: false,
    state: "invalid_request",
    message: "Attachment exceeds the configured byte limit.",
    detail: {
      code: "attachment_too_large",
      message: "Attachment exceeds the configured byte limit."
    }
  });
});

test("decodes and maps moderation responses", () => {
  expect(decodeChangeFeedbackStatusInput({ feedbackId: "feedback_1", statusId: "status_planned" })).toEqual({
    feedbackId: "feedback_1",
    statusId: "status_planned"
  });
  expect(decodeModerateFeedbackInput({ feedbackId: "feedback_1", action: "lock" })).toEqual({
    feedbackId: "feedback_1",
    action: "lock"
  });
  expect(decodeUpdateFeedbackTriageInput({ feedbackId: "feedback_1", triage: true, priority: 10 })).toEqual({
    feedbackId: "feedback_1",
    priority: 10
  });
  expect(
    decodeUpdateFeedbackTriageInput({
      feedbackId: "feedback_1",
      triage: true,
      priority: null,
      metadata: { severity: "high" }
    })
  ).toEqual({
    feedbackId: "feedback_1",
    priority: null,
    metadata: { severity: "high" }
  });
  expect(decodeModerateCommentInput({ commentId: "comment_1", action: "hide" })).toEqual({
    commentId: "comment_1",
    action: "hide"
  });
  expect(decodeModerateCommentInput({ commentId: "comment_1", action: "lock" })).toMatchObject({
    ok: false,
    state: "invalid_request"
  });
  expect(decodeMarkFeedbackDuplicateInput({ feedbackId: "feedback_1", duplicateOfId: "feedback_2" })).toEqual({
    feedbackId: "feedback_1",
    duplicateOfId: "feedback_2"
  });
  expect(decodeMergeFeedbackInput({ feedbackId: "feedback_1", targetFeedbackId: "feedback_2" })).toEqual({
    feedbackId: "feedback_1",
    targetFeedbackId: "feedback_2"
  });
  expect(
    decodeMergeFeedbackInput({
      feedbackId: "feedback_1",
      targetFeedbackId: "feedback_2",
      sourceState: "hide",
      votes: "leave",
      comments: "leave",
      attachments: "leave"
    })
  ).toEqual({
    feedbackId: "feedback_1",
    targetFeedbackId: "feedback_2",
    sourceState: "hide",
    votes: "leave",
    comments: "leave",
    attachments: "leave"
  });
  expect(
    mapFeedbackFailure({
      ok: false,
      reason: "invalid_merge_policy",
      detail: { votes: "move", comments: "leave", attachments: "leave" }
    })
  ).toEqual({
    ok: false,
    state: "invalid_request",
    message: "This BetterFeedback merge policy is not supported by the current repository adapter.",
    detail: { votes: "move", comments: "leave", attachments: "leave" }
  });

  const feedback = {
    id: "feedback_1",
    boardId: "board_1",
    statusId: "status_1",
    title: "Moderate this",
    visibility: "hidden" as const,
    upvotes: 0,
    downvotes: 0,
    score: 0,
    commentCount: 0,
    createdAt: "2026-06-07T00:00:00.000Z",
    updatedAt: "2026-06-07T00:00:00.000Z"
  };

  expect(mapModerateFeedbackResult({ ok: true, feedback })).toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", visibility: "hidden" } }
  });
  expect(mapUpdateFeedbackTriageResult({ ok: true, feedback: { ...feedback, priority: 10 } })).toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", priority: 10 } }
  });
  expect(
    mapModerateCommentResult({
      ok: true,
      comment: {
        id: "comment_1",
        feedbackId: "feedback_1",
        body: "Moderated",
        visibility: "hidden",
        createdAt: "2026-06-07T00:00:00.000Z",
        updatedAt: "2026-06-07T00:00:00.000Z"
      }
    })
  ).toMatchObject({
    ok: true,
    data: { comment: { id: "comment_1", visibility: "hidden" } }
  });
  expect(mapFeedbackFailure({ ok: false, reason: "comment_not_found" })).toEqual({
    ok: false,
    state: "comment_not_found",
    message: "The requested comment was not found."
  });
  expect(mapFeedbackFailure({ ok: false, reason: "feedback_locked" })).toEqual({
    ok: false,
    state: "feedback_locked",
    message: "This feedback item is locked."
  });
});
