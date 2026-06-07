import type { RateLimitAdapter } from "@betterfeedback/core";

export const rateLimit: RateLimitAdapter = async () => {
  // Replace this with your app's abuse controls for write-heavy actions.
  return { allow: true, reason: "BetterFeedback rate limits are not wired yet" };
};
