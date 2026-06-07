import { expect, test } from "bun:test";
import { validateScopeMode } from "./config";

test("validates supported scope modes with Effect Schema", () => {
  expect(validateScopeMode("single-scope")).toBe("single-scope");
  expect(validateScopeMode("scoped")).toBe("scoped");
});

test("rejects unknown scope modes", () => {
  expect(() => validateScopeMode("global")).toThrow();
});

