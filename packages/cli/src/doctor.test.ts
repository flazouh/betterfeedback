import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { runDoctorChecks } from "./doctor";
import { writeInitialManifest } from "./manifest";

test("reports a missing package.json as a failure", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Project",
    message: "No package.json found",
    detail: cwd,
    fix: "Run BetterFeedback from a JavaScript/TypeScript app root."
  });
});

test("detects package-level project features", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({ dependencies: { typescript: "^5.9.3", effect: "^3.21.3" } })
  );

  const checks = runDoctorChecks(cwd);
  expect(checks).toContainEqual({ status: "pass", label: "Project", message: "package.json found" });
  expect(checks).toContainEqual({ status: "pass", label: "TypeScript", message: "TypeScript dependency detected" });
  expect(checks).toContainEqual({ status: "pass", label: "Effect", message: "Effect dependency detected", detail: "BetterFeedback uses Effect internally; host apps do not need Effect for plain async adapters." });
});

test("fails when manifest-tracked generated files are missing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  rmSync(join(cwd, "betterfeedback/permissions.ts"));

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Generated files",
    message: "1 tracked file missing",
    detail: "betterfeedback/permissions.ts",
    fix: "Restore the missing app-owned files or rerun betterfeedback init and review the diff."
  });
});

test("warns when generated setup glue is still stubbed", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "warn",
    label: "Current user",
    message: "current-user adapter is still the generated stub",
    detail: "betterfeedback/current-user.ts",
    fix: "Wire this file to the host app auth/session lookup."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Permissions",
    message: "permission adapter is still fail-closed",
    detail: "betterfeedback/permissions.ts",
    fix: "Wire capability checks for board.view, feedback.create, feedback.vote, and feedback.comment."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Repository",
    message: "repository adapter is still the generated stub",
    detail: "betterfeedback/repository.ts",
    fix: "Replace the stub with createPrismaBetterFeedbackRepository(prisma)."
  });
});

test("passes generated route ui schema and migration checks", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd, schemaPrefix: "acme_feedback_" });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "Route handlers",
    message: "route handler glue is present"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Feedback UI",
    message: "feedback widget wrapper is present"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Prisma schema",
    message: "Prisma schema artifact uses manifest prefix"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Migration",
    message: "Postgres migration artifact uses manifest prefix"
  });
});

test("passes customized setup glue checks", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });

  writeFileSync(
    join(cwd, "betterfeedback/current-user.ts"),
    `import type { CurrentUserAdapter } from "@betterfeedback/core";
export const currentUser: CurrentUserAdapter = async () => ({ id: "user_1" });
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/permissions.ts"),
    `import type { PermissionAdapter } from "@betterfeedback/core";
export const can: PermissionAdapter = async () => ({ allow: true });
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/repository.ts"),
    `import { createPrismaBetterFeedbackRepository } from "@betterfeedback/prisma";
export const repository = createPrismaBetterFeedbackRepository({} as never);
`
  );

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "Current user",
    message: "current-user adapter appears customized"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Permissions",
    message: "permission adapter appears customized"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Repository",
    message: "repository adapter appears customized"
  });
});
