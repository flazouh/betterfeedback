import { expect, test } from "bun:test";
import { __resetRateLimitForTests, rateLimit } from "../betterfeedback/rate-limit";

test("Next example rate limit adapter denies repeated writes", async () => {
  __resetRateLimitForTests();

  const input = {
    action: "feedback.create" as const,
    user: {
      id: "demo-founder",
      displayName: "Demo Founder",
      email: "founder@example.com"
    },
    resource: {
      type: "board" as const,
      id: "board_default",
      scope: null
    },
    ctx: {
      now: new Date("2026-06-08T00:00:00.000Z")
    }
  };

  for (let index = 0; index < 20; index += 1) {
    expect(await rateLimit(input)).toMatchObject({ allow: true });
  }

  expect(await rateLimit(input)).toMatchObject({
    allow: false,
    retryAfterSeconds: 60,
    reason: "feedback.create limit exceeded"
  });
});
