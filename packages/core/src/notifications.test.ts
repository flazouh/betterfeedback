import { expect, test } from "bun:test";
import { signNotificationPreferenceToken, verifyNotificationPreferenceToken } from "./notifications";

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
