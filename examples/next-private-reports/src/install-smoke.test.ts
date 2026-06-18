import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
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
      pass: 36,
      warn: 0,
      fail: 0
    }
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "Generated TypeScript",
    message: "manifest-tracked TypeScript files compile"
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "UI profile",
    message: "native UI profile metadata is current",
    detail: "components.json"
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "Native UI fit",
    message: "generated UI imports selected native primitives",
    detail:
      "fallback files: betterfeedback/lib/utils.ts, betterfeedback/components/ui/godmode-ui.module.css, betterfeedback/components/ui/input.tsx, betterfeedback/components/ui/textarea.tsx, betterfeedback/components/ui/select.tsx"
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "shadcn icons",
    message: "lucide icon library detected"
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "shadcn primitives",
    message: "local Button Card Badge and cn files detected"
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "Scope",
    message: "single-scope mode does not require a scope resolver",
    detail: "Scoped installs must replace betterfeedback/scope.ts with a host-owned resolver."
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "Production rate limits",
    message: "host rate limits appear enforced for broad write surfaces"
  });
  expect(doctorBody.checks).toContainEqual({
    status: "pass",
    label: "Seed",
    message: "Postgres seed artifact uses manifest prefix"
  });
  expect(
    doctorBody.checks
      .filter((check: { status: string }) => check.status === "warn")
      .map((check: { label: string }) => check.label)
  ).toEqual([]);

  const upgrade = runCli(["bun", "betterfeedback", "upgrade", "--json"], exampleRoot);
  const upgradeBody = parseJson(upgrade.stdout);

  expect(upgrade.exitCode).toBe(0);
  expect(upgradeBody).toMatchObject({
    command: "upgrade",
    ok: true,
    applied: false,
    wouldCreate: [],
    created: [],
    manifestUpdated: false,
    uiProfile: {
      state: "current",
      manifestAction: "unchanged",
      strategy: "native",
      currentStrategy: "native",
      configPath: "components.json"
    }
  });
  expect(upgradeBody.preserved).toContain("betterfeedback/route-handlers.ts");
  expect(upgradeBody.preserved).toContain("betterfeedback/components/kanban-board.tsx");
  expect(upgradeBody.edited).toContain("betterfeedback/components/feedback-widget.tsx");
  expect(upgradeBody.edited).toContain("betterfeedback/components/kanban-board.tsx");
  expect(upgradeBody.edited).toContain("betterfeedback/components/moderation-panel.tsx");
  expect(upgradeBody.nativeUiCandidates).toContainEqual({
    sourcePath: "betterfeedback/components/feedback-widget.tsx",
    candidatePath: ".betterfeedback/native-ui-candidates/betterfeedback__components__feedback-widget.tsx"
  });
  expect(upgradeBody.nativeUiCandidates).toContainEqual({
    sourcePath: "betterfeedback/components/kanban-board.tsx",
    candidatePath: ".betterfeedback/native-ui-candidates/betterfeedback__components__kanban-board.tsx"
  });
  expect(upgradeBody.nativeUiCandidates).toContainEqual({
    sourcePath: "betterfeedback/components/moderation-panel.tsx",
    candidatePath: ".betterfeedback/native-ui-candidates/betterfeedback__components__moderation-panel.tsx"
  });
  expect(readFileSync(manifestPath, "utf8")).toBe(manifestBefore);
}, 15000);

test("Next example exposes executable Prisma setup artifacts", () => {
  const packageJson = parseJson(readFileSync(join(exampleRoot, "package.json"), "utf8"));
  const configPath = join(exampleRoot, "prisma.config.ts");
  const schemaPath = join(exampleRoot, "prisma/schema.prisma");
  const migrationPath = join(exampleRoot, "prisma/migrations/0001_betterfeedback_init/migration.sql");
  const seedPath = join(exampleRoot, "prisma/seed.sql");
  const config = readFileSync(configPath, "utf8");
  const schema = readFileSync(schemaPath, "utf8");
  const migration = readFileSync(migrationPath, "utf8");
  const seed = readFileSync(seedPath, "utf8");

  expect(existsSync(configPath)).toBe(true);
  expect(existsSync(schemaPath)).toBe(true);
  expect(existsSync(migrationPath)).toBe(true);
  expect(existsSync(seedPath)).toBe(true);
  expect(packageJson.scripts).toMatchObject({
    "db:validate": "bun prisma validate",
    "db:migrate": "bun prisma migrate deploy",
    "db:seed": "bun prisma db execute --file prisma/seed.sql",
    "db:setup": "bun run db:migrate && bun run db:seed"
  });
  expect(config).toContain('schema: "prisma/schema.prisma"');
  expect(config).toContain('url: env("DATABASE_URL")');
  expect(schema).toContain('provider = "postgresql"');
  expect(schema).not.toContain("DATABASE_URL");
  expect(schema).toContain('@@map("betterfeedback_boards")');
  expect(schema).toContain('votePresentation String   @default("net_score")');
  expect(migration).toContain('CREATE TABLE "betterfeedback_boards"');
  expect(migration).toContain('"votePresentation" text NOT NULL DEFAULT \'net_score\'');
  expect(migration).toContain('CREATE TABLE "betterfeedback_activity"');
  expect(seed).toContain("'board_bug_reports'");
  expect(seed).toContain("'bug-reports'");
  expect(seed).toContain("'board_feature_requests'");
  expect(seed).toContain("'feature-requests'");
  expect(seed).toContain("'under_review'");
  expect(seed).toContain("'planned'");
  expect(seed).toContain("'in_progress'");
  expect(seed).toContain("'shipped'");
  expect(seed).toContain("'closed'");
});
