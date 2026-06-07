import { expect, test } from "bun:test";
import { existsSync, writeFileSync } from "node:fs";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cliCommands, runCli, terminalUiPrinciples } from "./index";

const parseJson = (stdout: string) => JSON.parse(stdout) as Record<string, unknown>;

test("declares the initial CLI commands", () => {
  expect(cliCommands).toEqual(["init", "doctor", "status", "upgrade", "uninstall"]);
});

test("keeps the CLI terminal UI direction explicit", () => {
  expect(terminalUiPrinciples.style).toBe("react-doctor-inspired");
});

test("renders no-color help", () => {
  const result = runCli(["bun", "betterfeedback", "--help", "--no-color"], "/tmp/project");
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("BetterFeedback v0.0.0");
  expect(result.stdout).toContain("Commands:");
  expect(result.stdout).toContain("betterfeedback [command] [directory] [options]");
  expect(result.stdout).toContain("uninstall");
  expect(result.stdout).toContain("--json");
  expect(result.stdout).not.toContain("\u001b[");
});

test("renders doctor output", () => {
  const result = runCli(["bun", "betterfeedback", "doctor", "--no-color"], "/tmp/missing-project");
  expect(result.exitCode).toBe(1);
  expect(result.stdout).toContain("BetterFeedback Doctor v0.0.0");
  expect(result.stdout).toContain("No package.json found");
  expect(result.stdout).toContain("Agent handoff");
  expect(result.stdout).toContain("Use the BetterFeedback setup prompts");
});

test("reports unknown commands", () => {
  const result = runCli(["bun", "betterfeedback", "wat", "--no-color"], "/tmp/project");
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("Unknown command: wat");
});

test("initializes BetterFeedback files", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  const result = runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("BetterFeedback Init v0.0.0");
  expect(result.stdout).toContain("Copy for your agent");
  expect(result.stdout).toContain("Wire the host app current user");
  expect(existsSync(join(cwd, ".betterfeedback/manifest.json"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/config.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/notifications.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/rate-limit.ts"))).toBe(true);
  expect(readFileSync(join(cwd, "betterfeedback/route-handlers.ts"), "utf8")).toContain(
    "export const PUT = handlers.PUT"
  );
  expect(readFileSync(join(cwd, "betterfeedback/repository.ts"), "utf8")).toContain(
    "async createComment()"
  );
});

test("initializes BetterFeedback files as JSON for agents", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  const result = runCli(["bun", "betterfeedback", "init", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "init",
    version: "0.0.0",
    cwd,
    ok: true
  });
  expect(Array.isArray(body.created)).toBe(true);
  expect((body.created as string[])).toContain(".betterfeedback/manifest.json");
  expect(existsSync(join(cwd, ".betterfeedback/manifest.json"))).toBe(true);
});

test("status reads initialized manifest", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "status", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("Mode: single-scope");
  expect(result.stdout).toContain("Schema prefix: betterfeedback_");
  expect(result.stdout).toContain("Agent handoff");
  expect(result.stdout).toContain(".betterfeedback/prompts/current-user-adapter.md");
});

test("status renders JSON", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "status", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "status",
    version: "0.0.0",
    cwd,
    ok: true,
    summary: {
      mode: "single-scope",
      schemaPrefix: "betterfeedback_"
    }
  });
});

test("doctor passes manifest check after init", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "doctor", "--no-color"], cwd);

  expect(result.stdout).toContain(".betterfeedback/manifest.json is valid");
  expect(result.stdout).toContain("Generated files");
});

test("doctor renders JSON checks", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "doctor", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "doctor",
    version: "0.0.0",
    cwd,
    ok: true
  });
  expect(body.summary).toMatchObject({ fail: 0 });
  expect(Array.isArray(body.checks)).toBe(true);
});

test("init/status/doctor accept a target directory", () => {
  const caller = mkdtempSync(join(tmpdir(), "betterfeedback-caller-"));
  const target = mkdtempSync(join(tmpdir(), "betterfeedback-target-"));
  writeFileSync(join(target, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));

  const init = runCli(["bun", "betterfeedback", "init", target, "--no-color"], caller);
  expect(init.exitCode).toBe(0);
  expect(existsSync(join(target, ".betterfeedback/manifest.json"))).toBe(true);
  expect(existsSync(join(caller, ".betterfeedback/manifest.json"))).toBe(false);

  const status = runCli(["bun", "betterfeedback", "status", target, "--no-color"], caller);
  expect(status.stdout).toContain("Mode: single-scope");

  const doctor = runCli(["bun", "betterfeedback", "doctor", target, "--no-color"], caller);
  expect(doctor.stdout).toContain(".betterfeedback/manifest.json is valid");

  const uninstall = runCli(["bun", "betterfeedback", "uninstall", target, "--no-color"], caller);
  expect(uninstall.stdout).toContain("BetterFeedback Uninstall");
  expect(uninstall.stdout).toContain(".betterfeedback/manifest.json");
});

test("upgrade dry-run reports missing additive files without writing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  rmSync(join(cwd, "betterfeedback/route-handlers.ts"));

  const result = runCli(["bun", "betterfeedback", "upgrade", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("BetterFeedback Upgrade v0.0.0");
  expect(result.stdout).toContain("dry run");
  expect(result.stdout).toContain("Would create:");
  expect(result.stdout).toContain("betterfeedback/route-handlers.ts");
  expect(result.stdout).toContain("Edited generated files:");
  expect(result.stdout).toContain("Agent handoff");
  expect(existsSync(join(cwd, "betterfeedback/route-handlers.ts"))).toBe(false);
});

test("upgrade dry-run reports edited generated files", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  writeFileSync(join(cwd, "betterfeedback/permissions.ts"), "custom permissions");

  const result = runCli(["bun", "betterfeedback", "upgrade", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("edited generated file");
  expect(result.stdout).toContain("betterfeedback/permissions.ts");
});

test("upgrade dry-run renders JSON without writing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  rmSync(join(cwd, "betterfeedback/route-handlers.ts"));

  const result = runCli(["bun", "betterfeedback", "upgrade", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "upgrade",
    version: "0.0.0",
    cwd,
    ok: true,
    applied: false
  });
  expect((body.wouldCreate as string[])).toContain("betterfeedback/route-handlers.ts");
  expect(Array.isArray(body.edited)).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/route-handlers.ts"))).toBe(false);
});

test("upgrade apply creates only missing additive files", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  writeFileSync(join(cwd, "betterfeedback/permissions.ts"), "custom permissions");
  rmSync(join(cwd, "betterfeedback/route-handlers.ts"));

  const result = runCli(["bun", "betterfeedback", "upgrade", "--apply", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("applied");
  expect(result.stdout).toContain("Created:");
  expect(readFileSync(join(cwd, "betterfeedback/permissions.ts"), "utf8")).toBe("custom permissions");
  expect(readFileSync(join(cwd, "betterfeedback/route-handlers.ts"), "utf8")).toContain(
    "export const PUT = handlers.PUT"
  );
});

test("upgrade apply renders JSON", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  rmSync(join(cwd, "betterfeedback/route-handlers.ts"));

  const result = runCli(["bun", "betterfeedback", "upgrade", "--apply", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "upgrade",
    ok: true,
    applied: true
  });
  expect((body.created as string[])).toContain("betterfeedback/route-handlers.ts");
  expect(existsSync(join(cwd, "betterfeedback/route-handlers.ts"))).toBe(true);
});

test("uninstall previews tracked cleanup without deleting files", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "uninstall", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("BetterFeedback Uninstall v0.0.0");
  expect(result.stdout).toContain("Dry run only");
  expect(result.stdout).toContain("No files, database tables, package dependencies, or routes were removed.");
  expect(result.stdout).toContain(".betterfeedback/manifest.json");
  expect(result.stdout).toContain("betterfeedback/config.ts");
  expect(result.stdout).toContain("Manual cleanup:");
  expect(existsSync(join(cwd, "betterfeedback/config.ts"))).toBe(true);
});

test("uninstall renders JSON inventory for agents", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "uninstall", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "uninstall",
    version: "0.0.0",
    cwd,
    ok: true,
    dryRun: true
  });
  expect((body.present as string[])).toContain("betterfeedback/config.ts");
  expect(Array.isArray(body.files)).toBe(true);
  expect(Array.isArray(body.manualSteps)).toBe(true);
});

test("uninstall reports a missing manifest", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));

  const result = runCli(["bun", "betterfeedback", "uninstall", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(1);
  expect(body).toMatchObject({
    command: "uninstall",
    ok: false,
    reason: "missing-manifest"
  });
});
