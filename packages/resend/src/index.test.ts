import { expect, test } from "bun:test";
import { betterFeedbackResend } from "./index";

test("declares Resend as optional", () => {
  expect(betterFeedbackResend.optional).toBe(true);
});

