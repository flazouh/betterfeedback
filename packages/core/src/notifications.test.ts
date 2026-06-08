import { expect, test } from "bun:test";
import { InMemoryBetterFeedbackRepository } from "./memory-repository";
import {
  createNotificationPreferenceInputFromToken,
  createRepositoryNotificationPreferenceAdapter,
  signNotificationPreferenceToken,
  verifyNotificationPreferenceToken
} from "./notifications";

const payload = {
  action: "unsubscribe" as const,
  recipientId: "user_1",
  channel: "email" as const,
  boardId: "board_1",
  feedbackId: "feedback_1",
  expiresAt: "2026-06-09T00:00:00.000Z"
};

test("signs and verifies recipient-bound notification preference tokens", async () => {
  const token = await signNotificationPreferenceToken(payload, "secret_1");
  const verified = await verifyNotificationPreferenceToken(token, "secret_1", new Date("2026-06-08T00:00:00.000Z"));

  expect(verified).toEqual({ ok: true, payload });
});

test("rejects tampered or expired notification preference tokens", async () => {
  const token = await signNotificationPreferenceToken(payload, "secret_1");
  const [body, signature] = token.split(".");
  const tampered = `${body?.slice(0, -1)}x.${signature}`;

  await expect(verifyNotificationPreferenceToken(tampered, "secret_1")).resolves.toEqual({
    ok: false,
    reason: "invalid"
  });
  await expect(verifyNotificationPreferenceToken(token, "secret_2")).resolves.toEqual({
    ok: false,
    reason: "invalid"
  });
  await expect(verifyNotificationPreferenceToken(token, "secret_1", new Date("2026-06-10T00:00:00.000Z"))).resolves.toEqual({
    ok: false,
    reason: "expired"
  });
});

test("creates only recipient-bound notification preference inputs from tokens", () => {
  expect(createNotificationPreferenceInputFromToken(payload, { recipientId: "user_1" })).toEqual({
    ok: true,
    input: {
      userId: "user_1",
      channel: "email",
      enabled: false,
      boardId: "board_1",
      feedbackId: "feedback_1"
    }
  });

  expect(createNotificationPreferenceInputFromToken(payload, { recipientId: "user_2" })).toEqual({
    ok: false,
    reason: "recipient_mismatch"
  });
});

test("preference token inputs cannot be replayed onto another board or feedback item", () => {
  expect(createNotificationPreferenceInputFromToken(payload, { boardId: "board_2" })).toEqual({
    ok: false,
    reason: "target_mismatch"
  });
  expect(createNotificationPreferenceInputFromToken(payload, { feedbackId: "feedback_2" })).toEqual({
    ok: false,
    reason: "target_mismatch"
  });
  expect(
    createNotificationPreferenceInputFromToken({
      action: "unsubscribe",
      recipientId: "user_1",
      channel: "email"
    })
  ).toEqual({
    ok: false,
    reason: "target_missing"
  });
});

test("manage token inputs require an explicit preference value", () => {
  const managePayload = {
    ...payload,
    action: "manage" as const
  };

  expect(createNotificationPreferenceInputFromToken(managePayload)).toEqual({
    ok: false,
    reason: "enabled_required"
  });
  expect(createNotificationPreferenceInputFromToken(managePayload, { enabled: true })).toEqual({
    ok: true,
    input: {
      userId: "user_1",
      channel: "email",
      enabled: true,
      boardId: "board_1",
      feedbackId: "feedback_1"
    }
  });
});

test("repository-backed preference adapter suppresses item and board email", async () => {
  const repository = new InMemoryBetterFeedbackRepository();
  const adapter = createRepositoryNotificationPreferenceAdapter(repository);
  const board = repository.data.boards[0]!;
  const feedback = await repository.createFeedback({
    boardId: board.id,
    statusId: board.defaultStatusId,
    title: "Preference adapter"
  });
  const request = {
    channel: "email" as const,
    event: "feedback.status_changed" as const,
    board,
    feedback,
    recipient: { id: "user_1", email: "ada@example.com" },
    ctx: {}
  };

  await expect(adapter(request)).resolves.toEqual({ allow: true });

  await repository.setNotificationPreference({
    userId: "user_1",
    channel: "email",
    enabled: false,
    boardId: board.id
  });

  await expect(adapter(request)).resolves.toEqual({ allow: false, reason: "board-unsubscribed" });

  await repository.setNotificationPreference({
    userId: "user_1",
    channel: "email",
    enabled: true,
    boardId: board.id
  });
  await repository.setNotificationPreference({
    userId: "user_1",
    channel: "email",
    enabled: false,
    boardId: board.id,
    feedbackId: feedback.id
  });

  await expect(adapter(request)).resolves.toEqual({ allow: false, reason: "feedback-unsubscribed" });
});
