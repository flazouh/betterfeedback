import { expect, test } from "bun:test";
import { shouldUseColor } from "./theme";

test("respects NO_COLOR", () => {
  expect(shouldUseColor("auto", { NO_COLOR: "1" }, { isTTY: true })).toBe(false);
});

test("can force color", () => {
  expect(shouldUseColor("always", { NO_COLOR: "1" }, { isTTY: false })).toBe(true);
});

test("can force no color", () => {
  expect(shouldUseColor("never", { FORCE_COLOR: "1" }, { isTTY: true })).toBe(false);
});

