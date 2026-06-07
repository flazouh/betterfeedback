import type { NotificationChannel, NotificationPreferenceAdapter } from "./adapters";
import type { BetterFeedbackRepository } from "./repository";

export type NotificationPreferenceTokenPayload = {
  action: "unsubscribe" | "manage";
  recipientId: string;
  channel: NotificationChannel;
  boardId?: string;
  feedbackId?: string;
  expiresAt?: string;
};

export type VerifyNotificationPreferenceTokenResult =
  | { ok: true; payload: NotificationPreferenceTokenPayload }
  | { ok: false; reason: "invalid" | "expired" };

const encoder = new TextEncoder();

const base64UrlEncode = (value: string | Uint8Array): string => {
  const buffer = typeof value === "string" ? Buffer.from(value, "utf8") : Buffer.from(value);
  return buffer.toString("base64url");
};

const base64UrlDecode = (value: string): string => Buffer.from(value, "base64url").toString("utf8");

const canonicalPayload = (payload: NotificationPreferenceTokenPayload): NotificationPreferenceTokenPayload => {
  const next: NotificationPreferenceTokenPayload = {
    action: payload.action,
    recipientId: payload.recipientId,
    channel: payload.channel
  };

  if (payload.boardId !== undefined) {
    next.boardId = payload.boardId;
  }

  if (payload.feedbackId !== undefined) {
    next.feedbackId = payload.feedbackId;
  }

  if (payload.expiresAt !== undefined) {
    next.expiresAt = payload.expiresAt;
  }

  return next;
};

const hmac = async (body: string, secret: string): Promise<string> => {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(body));
  return base64UrlEncode(new Uint8Array(signature));
};

const timingSafeEqual = (left: string, right: string): boolean => {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);

  if (leftBytes.length !== rightBytes.length) {
    return false;
  }

  let diff = 0;

  for (let index = 0; index < leftBytes.length; index += 1) {
    diff |= leftBytes[index]! ^ rightBytes[index]!;
  }

  return diff === 0;
};

export const signNotificationPreferenceToken = async (
  payload: NotificationPreferenceTokenPayload,
  secret: string
): Promise<string> => {
  const body = base64UrlEncode(JSON.stringify(canonicalPayload(payload)));
  const signature = await hmac(body, secret);
  return `${body}.${signature}`;
};

export const verifyNotificationPreferenceToken = async (
  token: string,
  secret: string,
  now = new Date()
): Promise<VerifyNotificationPreferenceTokenResult> => {
  const [body, signature, extra] = token.split(".");

  if (!body || !signature || extra !== undefined) {
    return { ok: false, reason: "invalid" };
  }

  const expected = await hmac(body, secret);

  if (!timingSafeEqual(signature, expected)) {
    return { ok: false, reason: "invalid" };
  }

  try {
    const payload = JSON.parse(base64UrlDecode(body)) as NotificationPreferenceTokenPayload;
    const canonical = canonicalPayload(payload);

    if (!canonical.recipientId || canonical.channel !== "email") {
      return { ok: false, reason: "invalid" };
    }

    if (canonical.action !== "unsubscribe" && canonical.action !== "manage") {
      return { ok: false, reason: "invalid" };
    }

    if (canonical.expiresAt && Date.parse(canonical.expiresAt) <= now.getTime()) {
      return { ok: false, reason: "expired" };
    }

    return { ok: true, payload: canonical };
  } catch {
    return { ok: false, reason: "invalid" };
  }
};

export const createRepositoryNotificationPreferenceAdapter = (
  repository: Pick<BetterFeedbackRepository, "getNotificationPreference">
): NotificationPreferenceAdapter => async (input) => {
  if (!input.recipient.id) {
    return { allow: true };
  }

  const scope = input.feedback.scope ?? input.board.scope;
  const itemPreference = await repository.getNotificationPreference({
    userId: input.recipient.id,
    channel: input.channel,
    boardId: input.board.id,
    feedbackId: input.feedback.id,
    ...(scope ? { scope } : {})
  });

  if (itemPreference?.enabled === false) {
    return { allow: false, reason: "feedback-unsubscribed" };
  }

  const boardPreference = await repository.getNotificationPreference({
    userId: input.recipient.id,
    channel: input.channel,
    boardId: input.board.id,
    ...(scope ? { scope } : {})
  });

  return boardPreference?.enabled === false ? { allow: false, reason: "board-unsubscribed" } : { allow: true };
};
