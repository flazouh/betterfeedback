import { expect, test } from "bun:test";
import { betterFeedbackDrizzle } from "./index";

test("keeps Drizzle as a future-compatible adapter boundary", () => {
  expect(betterFeedbackDrizzle.status).toBe("future-compatible");
});

