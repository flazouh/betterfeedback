import { expect, test } from "bun:test";
import { evaluatePermission } from "./permissions";
import { createStaticPermissionAdapter } from "./testing";

const resource = { type: "feedback" as const, id: "feedback_1" };
const ctx = {};

test("denies when the permission adapter is missing", async () => {
  await expect(evaluatePermission(undefined, null, "feedback.view", resource, ctx)).resolves.toEqual({
    allow: false,
    reason: "permission_adapter_missing"
  });
});

test("allows explicit positive decisions", async () => {
  await expect(
    evaluatePermission(
      createStaticPermissionAdapter({ allow: true, reason: "fixture" }),
      { id: "user_1" },
      "feedback.view",
      resource,
      ctx
    )
  ).resolves.toEqual({ allow: true, reason: "fixture" });
});

test("denies explicit negative decisions", async () => {
  await expect(
    evaluatePermission(
      createStaticPermissionAdapter({ allow: false, reason: "not-owner" }),
      { id: "user_1" },
      "feedback.view",
      resource,
      ctx
    )
  ).resolves.toEqual({ allow: false, reason: "permission_denied", detail: "not-owner" });
});

test("denies when the permission adapter throws", async () => {
  const result = await evaluatePermission(
    async () => {
      throw new Error("boom");
    },
    { id: "user_1" },
    "feedback.view",
    resource,
    ctx
  );

  expect(result).toEqual({ allow: false, reason: "permission_adapter_error", detail: "boom" });
});

test("denies malformed permission decisions", async () => {
  const result = await evaluatePermission(
    async () => ({ nope: true } as never),
    { id: "user_1" },
    "feedback.view",
    resource,
    ctx
  );

  expect(result).toEqual({ allow: false, reason: "permission_decision_malformed" });
});

test("denies when the permission adapter times out", async () => {
  const result = await evaluatePermission(
    () => new Promise((resolve) => setTimeout(() => resolve({ allow: true }), 100)),
    { id: "user_1" },
    "feedback.view",
    resource,
    ctx,
    { timeoutMs: 1 }
  );

  expect(result).toEqual({ allow: false, reason: "permission_adapter_timeout" });
});

