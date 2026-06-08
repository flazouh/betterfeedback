import type { RateLimitAdapter } from "@betterfeedback/core";
import { demoHeader } from "./demo-controls";

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
const windowMs = 60_000;
const limitsByAction = {
  "feedback.create": 20,
  "feedback.vote": 120,
  "feedback.comment": 60,
  "attachment.upload": 20,
  "notification.manage": 60
} as const;

const forwardedFor = (headers: Headers | Record<string, string | string[] | undefined> | undefined): string | null => {
  if (!headers) return null;
  if (headers instanceof Headers) return headers.get("x-forwarded-for");
  const value = headers["x-forwarded-for"];
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
};

export const __resetRateLimitForTests = () => {
  buckets.clear();
};

export const rateLimit: RateLimitAdapter = async (input) => {
  if (demoHeader(input.ctx, "x-betterfeedback-demo-rate-limit") === "deny") {
    return { allow: false, retryAfterSeconds: 60, reason: "demo-rate-limit" };
  }

  const limit = limitsByAction[input.action as keyof typeof limitsByAction];

  if (!limit) {
    return { allow: true, reason: "action-not-rate-limited" };
  }

  const now = input.ctx.now?.getTime() ?? Date.now();
  const actor = input.user?.id ?? forwardedFor(input.ctx.headers) ?? "anonymous";
  const scope = input.resource.scope?.id ?? "global";
  const resource = input.resource.feedbackId ?? input.resource.boardId ?? input.resource.id ?? "new";
  const key = [input.action, actor, scope, resource].join(":");
  const current = buckets.get(key);
  const bucket = current && current.resetAt > now ? current : { count: 0, resetAt: now + windowMs };

  bucket.count += 1;
  buckets.set(key, bucket);

  if (bucket.count > limit) {
    return {
      allow: false,
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
      reason: `${input.action} limit exceeded`
    };
  }

  return { allow: true, reason: "example-window-limit" };
};
