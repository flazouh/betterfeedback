import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "../../..");
const read = (path: string): string => readFileSync(join(root, path), "utf8");

test("quickstart documents the first generated proof path", () => {
  const quickstartPath = "docs/install/quickstart.md";
  const quickstart = read(quickstartPath);

  expect(existsSync(join(root, quickstartPath))).toBe(true);
  expect(quickstart).toContain("Next.js App Router");
  expect(quickstart).toContain("Prisma");
  expect(quickstart).toContain("Postgres");
  expect(quickstart).toContain("React");
  expect(quickstart).toContain("shadcn-style UI");
  expect(quickstart).toContain("Bun");
  expect(quickstart).toContain("bunx betterfeedback@latest init");
  expect(quickstart).toContain("bun add @betterfeedback/core @betterfeedback/next @betterfeedback/prisma @betterfeedback/react");
  expect(quickstart).toContain("Use the BetterFeedback prompt files in .betterfeedback/prompts/.");
  expect(quickstart).toContain("createPrismaBetterFeedbackRepository(prisma)");
  expect(quickstart).toContain("@/betterfeedback/route-handlers");
  expect(quickstart).toContain("BetterFeedbackWidget");
  expect(quickstart).toContain("bunx betterfeedback@latest doctor");
  expect(quickstart).toContain("betterfeedback upgrade --apply");
});

test("docs keep generated fallback UI inventory aligned", () => {
  const readme = read("README.md");
  const install = read("docs/install/next-prisma-shadcn.md");
  const quickstart = read("docs/install/quickstart.md");
  const expected = [
    "betterfeedback/components/ui/button.tsx",
    "betterfeedback/components/ui/badge.tsx",
    "betterfeedback/components/ui/card.tsx",
    "betterfeedback/components/ui/godmode-ui.module.css"
  ];

  for (const file of expected) {
    expect(readme).toContain(file);
    expect(install).toContain(file);
    expect(quickstart).toContain(file);
  }

  expect(install).toContain("/Users/ace/personal/godmode");
  expect(quickstart).toContain("Generated files become app-owned.");
  expect(quickstart).toContain("only missing files and preserves existing edits");
});
