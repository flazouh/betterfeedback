import { expect, test } from "bun:test";
import { betterFeedbackCore } from "./index";

test("identifies the core package role", () => {
  expect(betterFeedbackCore).toEqual({
    name: "@betterfeedback/core",
    role: "domain-contracts"
  });
});

