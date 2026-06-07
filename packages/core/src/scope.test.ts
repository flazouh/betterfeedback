import { expect, test } from "bun:test";
import { resolveScope } from "./scope";
import { createStaticScopeResolver } from "./testing";

test("single-scope mode resolves without a resolver", async () => {
  await expect(resolveScope("single-scope", undefined, {})).resolves.toEqual({
    ok: true,
    mode: "single-scope",
    scope: null
  });
});

test("scoped mode fails closed when resolver is missing", async () => {
  await expect(resolveScope("scoped", undefined, {})).resolves.toEqual({
    ok: false,
    reason: "scope_resolver_missing"
  });
});

test("scoped mode fails closed when resolver returns no scope", async () => {
  await expect(resolveScope("scoped", createStaticScopeResolver(null), {})).resolves.toEqual({
    ok: false,
    reason: "scope_missing"
  });
});

test("scoped mode resolves explicit scope", async () => {
  await expect(
    resolveScope(
      "scoped",
      createStaticScopeResolver({ type: "workspace", id: "workspace_1" }),
      {}
    )
  ).resolves.toEqual({
    ok: true,
    mode: "scoped",
    scope: { type: "workspace", id: "workspace_1" }
  });
});

