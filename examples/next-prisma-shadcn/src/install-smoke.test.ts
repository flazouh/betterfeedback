import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runCli } from "../../../packages/cli/src/index";

const exampleRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(exampleRoot, ".betterfeedback/manifest.json");
const parseJson = (stdout: string) => JSON.parse(stdout) as Record<string, any>;

test("Next example install health and upgrade dry-run stay stable", () => {
  const manifestBefore = readFileSync(manifestPath, "utf8");
  const doctor = runCli(["bun", "betterfeedback", "doctor", "--json"], exampleRoot);
  const doctorBody = parseJson(doctor.stdout);

  expect(doctor.exitCode).toBe(0);
  expect(doctorBody).toMatchObject({
    command: "doctor",
    ok: true,
    summary: {
      pass: 21,
      warn: 2,
      fail: 0
    }
  });
  expect(
    doctorBody.checks
      .filter((check: { status: string }) => check.status === "warn")
      .map((check: { label: string }) => check.label)
  ).toEqual(["Rate limits", "Notifications"]);

  const upgrade = runCli(["bun", "betterfeedback", "upgrade", "--json"], exampleRoot);
  const upgradeBody = parseJson(upgrade.stdout);

  expect(upgrade.exitCode).toBe(0);
  expect(upgradeBody).toMatchObject({
    command: "upgrade",
    ok: true,
    applied: false,
    wouldCreate: [],
    created: [],
    manifestUpdated: false
  });
  expect(upgradeBody.preserved).toContain("betterfeedback/route-handlers.ts");
  expect(upgradeBody.edited).toContain("betterfeedback/components/feedback-widget.tsx");
  expect(readFileSync(manifestPath, "utf8")).toBe(manifestBefore);
});
