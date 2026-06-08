import { expect, test } from "bun:test";
import { renderBox } from "./render";

const visibleLength = (input: string): number => input.replace(/\u001b\[[0-9;]*m/g, "").length;

test("renderBox wraps long guidance lines to terminal-friendly width", () => {
  const output = renderBox("Agent handoff", [
    "Use the BetterFeedback setup prompts in ./.betterfeedback/prompts. Wire the host app current user, permission adapter, scope resolver, Prisma repository, Next.js route, user widget, and moderator panel. Preserve app-owned files, keep adapters fail-closed, then run betterfeedback doctor."
  ]);

  const lines = output.split("\n");

  expect(lines.length).toBeGreaterThan(4);
  expect(Math.max(...lines.map(visibleLength))).toBeLessThanOrEqual(80);
});
