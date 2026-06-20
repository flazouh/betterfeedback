import { expect, test } from "bun:test";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cliCommands, runCli, terminalUiPrinciples } from "./index";

const parseJson = (stdout: string) => JSON.parse(stdout) as Record<string, unknown>;

type StatusGeneratedFilesJson = {
  present: string[];
  missing: string[];
  edited: string[];
  files: Array<{
    path: string;
    owner: string;
    kind: string;
    exists: boolean;
    edited: boolean;
  }>;
};

const setManifestVersion = (cwd: string, manifestVersion: string) => {
  const path = join(cwd, ".betterfeedback/manifest.json");
  const manifest = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  writeFileSync(path, `${JSON.stringify({ ...manifest, version: manifestVersion }, null, 2)}\n`);
};

test("declares the initial CLI commands", () => {
  expect(cliCommands).toEqual(["init", "setup", "doctor", "status", "upgrade", "uninstall", "export", "import"]);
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
  expect(result.stdout).toContain("setup");
  expect(result.stdout).toContain("uninstall");
  expect(result.stdout).toContain("export");
  expect(result.stdout).toContain("import");
  expect(result.stdout).toContain("--json");
  expect(result.stdout).toContain("--mode MODE");
  expect(result.stdout).toContain("--schema-prefix PREFIX");
  expect(result.stdout).not.toContain("\u001b[");
});

const createSetupFixture = (options: { generatedClientReady?: boolean; next?: boolean } = {}) => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      dependencies: {
        typescript: "^5.9.3",
        effect: "^3.21.3"
      },
      workspaces: ["packages/*"]
    })
  );
  mkdirSync(join(cwd, "packages/landing/src/app"), { recursive: true });
  mkdirSync(join(cwd, "packages/backend/src"), { recursive: true });
  mkdirSync(join(cwd, "packages/backend/prisma"), { recursive: true });
  if (options.generatedClientReady) {
    mkdirSync(join(cwd, "packages/backend/generated/prisma/internal"), { recursive: true });
    writeFileSync(
      join(cwd, "packages/backend/generated/prisma/client.ts"),
      `import { PrismaClientImpl } from "./internal/class";

export const PrismaClient = PrismaClientImpl;
export type PrismaClient = PrismaClientImpl;
`
    );
    writeFileSync(
      join(cwd, "packages/backend/generated/prisma/internal/class.ts"),
      `export class PrismaClientImpl {
  get betterFeedbackBoard() {
    return {};
  }

  get betterFeedbackFeedback() {
    return {};
  }
}
`
    );
  }
  writeFileSync(
    join(cwd, "packages/landing/package.json"),
    JSON.stringify({
      name: "@fixture/landing",
      dependencies: options.next === false ? { react: "^19.0.0" } : { next: "^16.0.0" }
    })
  );
  writeFileSync(
    join(cwd, "packages/backend/package.json"),
    JSON.stringify({
      name: "@fixture/backend",
      dependencies: {
        prisma: "^6.19.0"
      }
    })
  );
  writeFileSync(
    join(cwd, "packages/backend/prisma/schema.prisma"),
    `generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
`
  );
  writeFileSync(
    join(cwd, "packages/backend/src/prisma.ts"),
    `import { PrismaClient } from "../generated/prisma/client";

let client: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  client ??= new PrismaClient();
  return client;
}
`
  );
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  return cwd;
};

const betterFeedbackData = () => ({
  boards: [
    {
      id: "board_1",
      slug: "feedback",
      name: "Feedback",
      visibility: "authenticated",
      submissionMode: "public_post",
      votingMode: "upvote_downvote",
      defaultStatusId: "status_1",
      createdAt: "2026-06-08T00:00:00.000Z",
      updatedAt: "2026-06-08T00:00:00.000Z"
    }
  ],
  statuses: [
    {
      id: "status_1",
      boardId: "board_1",
      name: "New",
      key: "under_review",
      position: 0,
      isDefault: true,
      createdAt: "2026-06-08T00:00:00.000Z",
      updatedAt: "2026-06-08T00:00:00.000Z"
    }
  ],
  feedback: [
    {
      id: "feedback_1",
      boardId: "board_1",
      statusId: "status_1",
      title: "Ship import/export",
      author: {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com"
      },
      visibility: "visible",
      upvotes: 0,
      downvotes: 0,
      score: 0,
      commentCount: 0,
      createdAt: "2026-06-08T00:00:00.000Z",
      updatedAt: "2026-06-08T00:00:00.000Z"
    }
  ],
  votes: [],
  comments: [],
  attachments: [
    {
      id: "attachment_1",
      feedbackId: "feedback_1",
      objectKey: "feedback/feedback_1/screen.png",
      fileName: "screen.png",
      contentType: "image/png",
      byteSize: 1200,
      visibility: "visible",
      uploadUrl: "https://storage.test/upload",
      accessUrl: "https://storage.test/download",
      createdAt: "2026-06-08T00:00:00.000Z",
      updatedAt: "2026-06-08T00:00:00.000Z"
    }
  ],
  notificationPreferences: [],
  activity: []
});

test("export writes a redacted payload file from BetterFeedbackData", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "data.json"), JSON.stringify(betterFeedbackData()));

  const result = runCli(
    ["bun", "betterfeedback", "export", "--data", "data.json", "--out", "export.json", "--no-color"],
    cwd
  );
  const payload = JSON.parse(readFileSync(join(cwd, "export.json"), "utf8")) as Record<string, any>;

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("BetterFeedback Export v0.0.0");
  expect(result.stdout).toContain("Attachment URLs removed by default");
  expect(payload).toMatchObject({
    format: "betterfeedback.export",
    version: 1,
    redaction: {
      snapshotFields: ["id"],
      attachmentUrlsIncluded: false
    }
  });
  expect(payload.data.feedback[0].author).toEqual({ id: "user_1" });
  expect(payload.data.attachments[0]).not.toHaveProperty("uploadUrl");
});

test("export renders JSON when no output file is requested", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "data.json"), JSON.stringify(betterFeedbackData()));

  const result = runCli(
    ["bun", "betterfeedback", "export", "--data", "data.json", "--snapshot-fields", "id,displayName", "--json"],
    cwd
  );
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "export",
    ok: true,
    cwd
  });
  expect((body.payload as any).data.feedback[0].author).toEqual({ id: "user_1", displayName: "Ada" });
});

test("import dry-run validates an export payload", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "data.json"), JSON.stringify(betterFeedbackData()));
  runCli(["bun", "betterfeedback", "export", "--data", "data.json", "--out", "export.json"], cwd);

  const result = runCli(["bun", "betterfeedback", "import", "--file", "export.json", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "import",
    ok: true,
    dryRun: true,
    applyHelper: "planBetterFeedbackImport"
  });
  expect((body.report as any).counts).toMatchObject({
    boards: 1,
    feedback: 1,
    attachments: 1
  });
});

test("import dry-run names the append-only apply helper", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "data.json"), JSON.stringify(betterFeedbackData()));
  runCli(["bun", "betterfeedback", "export", "--data", "data.json", "--out", "export.json"], cwd);

  const result = runCli(["bun", "betterfeedback", "import", "--file", "export.json", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("planBetterFeedbackImport(payload, existingData)");
  expect(result.stdout).toContain("append-only");
});

test("import dry-run validates CSV feedback rows", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "data.json"), JSON.stringify(betterFeedbackData()));
  writeFileSync(
    join(cwd, "feedback.csv"),
    ["boardSlug,title,description,statusKey", "feedback,CSV idea,From a spreadsheet,under_review"].join("\n")
  );

  const result = runCli(
    ["bun", "betterfeedback", "import", "--csv", "feedback.csv", "--existing", "data.json", "--json"],
    cwd
  );
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "import",
    ok: true,
    dryRun: true,
    format: "csv"
  });
  expect((body.report as any)).toMatchObject({
    rows: 1,
    validRows: 1,
    issues: []
  });
});

test("import dry-run reports CSV validation errors", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "feedback.csv"), ["boardSlug,title", "missing,"].join("\n"));

  const result = runCli(["bun", "betterfeedback", "import", "--csv", "feedback.csv", "--no-color"], cwd);

  expect(result.exitCode).toBe(1);
  expect(result.stdout).toContain("CSV dry-run report");
  expect(result.stdout).toContain("missing_title");
  expect(result.stdout).toContain("missing_board");
});

test("renders doctor output", () => {
  const result = runCli(["bun", "betterfeedback", "doctor", "--no-color"], "/tmp/missing-project");
  expect(result.exitCode).toBe(1);
  expect(result.stdout).toContain("BetterFeedback Doctor v0.0.0");
  expect(result.stdout).toContain("No package.json found");
  expect(result.stdout).toContain("Agent handoff");
  expect(result.stdout).toContain("Use the BetterFeedback setup prompts");
});

test("doctor and setup handoffs name detected route integration targets", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      dependencies: {
        "@effect/platform": "^0.90.0",
        "@tanstack/react-start": "^1.95.0",
        typescript: "^5.9.3"
      }
    })
  );
  mkdirSync(join(cwd, "src"), { recursive: true });
  writeFileSync(
    join(cwd, "src/server.ts"),
    `import { HttpApiBuilder } from "@effect/platform";
export const ApiLayer = HttpApiBuilder.api({} as never);
`
  );

  try {
    runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

    const doctor = runCli(["bun", "betterfeedback", "doctor", "--no-color"], cwd);
    expect(doctor.stdout).toContain("Route: TanStack Start (.) target /api/betterfeedback/feedback");
    expect(doctor.stdout).toContain("Route: Effect HttpApi (src/server.ts) target /api/betterfeedback/feedback");
    expect(doctor.stdout).toContain("createBetterFeedbackRequestHandler");

    const setup = runCli(["bun", "betterfeedback", "setup", "--no-color"], cwd);
    expect(setup.stdout).toContain("Agent handoff");
    expect(setup.stdout).toContain("Route: TanStack Start (.) target /api/betterfeedback/feedback");
    expect(setup.stdout).toContain("Route: Effect HttpApi (src/server.ts) target /api/betterfeedback/feedback");
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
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
  expect(result.stdout).toContain("moderator panel");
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
  expect(body.uiProfile).toMatchObject({
    state: "current",
    manifestAction: "updated",
    strategy: "fallback",
    verificationStatus: "not-verified",
    warningCodes: ["components-json-missing"]
  });
  expect(existsSync(join(cwd, ".betterfeedback/manifest.json"))).toBe(true);
});

test("setup dry-run plans high-confidence mechanical glue without writing", () => {
  const cwd = createSetupFixture();
  const routePath = "packages/landing/src/app/api/betterfeedback/feedback/route.ts";
  const schemaPath = "packages/backend/prisma/schema.prisma";

  try {
    const result = runCli(["bun", "betterfeedback", "setup", "--json"], cwd);
    const body = parseJson(result.stdout);

    expect(result.exitCode).toBe(0);
    expect(body).toMatchObject({
      command: "setup",
      ok: true,
      applied: false,
      summary: {
        planned: 2,
        blocked: 1
      }
    });
    expect(body.actions).toContainEqual(
      expect.objectContaining({
        key: "next-route",
        status: "planned",
        path: routePath
      })
    );
    expect(body.actions).toContainEqual(
      expect.objectContaining({
        key: "repository",
        status: "blocked",
        message: "Prisma client does not expose BetterFeedback models yet"
      })
    );
    expect(existsSync(join(cwd, routePath))).toBe(false);
    expect(readFileSync(join(cwd, schemaPath), "utf8")).not.toContain("model BetterFeedbackBoard");
    expect(readFileSync(join(cwd, "betterfeedback/repository.ts"), "utf8")).toContain(
      "BetterFeedback repository is not wired yet"
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("setup apply wires route and Prisma schema before repository when Prisma client is stale", () => {
  const cwd = createSetupFixture();
  const routePath = "packages/landing/src/app/api/betterfeedback/feedback/route.ts";
  const schemaPath = "packages/backend/prisma/schema.prisma";

  try {
    const result = runCli(["bun", "betterfeedback", "setup", "--apply", "--json"], cwd);
    const body = parseJson(result.stdout);

    expect(result.exitCode).toBe(0);
    expect(body).toMatchObject({
      command: "setup",
      ok: true,
      applied: true,
      summary: {
        applied: 2,
        blocked: 1
      }
    });
    expect(readFileSync(join(cwd, routePath), "utf8")).toContain("betterfeedback/route-handlers");
    expect(readFileSync(join(cwd, schemaPath), "utf8")).toContain("model BetterFeedbackBoard");
    expect(readFileSync(join(cwd, "betterfeedback/repository.ts"), "utf8")).toContain(
      "BetterFeedback repository is not wired yet"
    );

    const doctor = runCli(["bun", "betterfeedback", "doctor", "--json"], cwd);
    const doctorBody = parseJson(doctor.stdout);
    expect(doctorBody.summary).toMatchObject({ fail: 0 });
    expect(doctorBody.checks).toContainEqual(
      expect.objectContaining({
        status: "pass",
        label: "Next route",
        detail: routePath
      })
    );
    expect(doctorBody.checks).toContainEqual(
      expect.objectContaining({
        status: "pass",
        label: "Host Prisma schema",
        detail: schemaPath
      })
    );
    expect(doctorBody.checks).toContainEqual(
      expect.objectContaining({
        status: "warn",
        label: "Repository",
        message: "repository adapter is still the generated stub"
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("setup apply wires repository when Prisma client already exposes BetterFeedback models", () => {
  const cwd = createSetupFixture({ generatedClientReady: true });

  try {
    const result = runCli(["bun", "betterfeedback", "setup", "--apply", "--json"], cwd);
    const body = parseJson(result.stdout);

    expect(result.exitCode).toBe(0);
    expect(body).toMatchObject({
      command: "setup",
      ok: true,
      applied: true,
      summary: {
        applied: 3,
        blocked: 0
      }
    });
    expect(readFileSync(join(cwd, "betterfeedback/repository.ts"), "utf8")).toContain(
      "createPrismaBetterFeedbackRepository(getPrisma())"
    );
    expect(readFileSync(join(cwd, "betterfeedback/repository.ts"), "utf8")).toContain(
      'import { getPrisma } from "../packages/backend/src/prisma";'
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("setup apply does not mistake a Vite src/app folder for Next App Router", () => {
  const cwd = createSetupFixture({ next: false });
  const routePath = "packages/landing/src/app/api/betterfeedback/feedback/route.ts";

  try {
    const result = runCli(["bun", "betterfeedback", "setup", "--apply", "--json"], cwd);
    const body = parseJson(result.stdout);

    expect(result.exitCode).toBe(0);
    expect(body).toMatchObject({
      command: "setup",
      ok: true,
      applied: true,
      summary: {
        applied: 1,
        blocked: 2
      }
    });
    expect(body.actions).toContainEqual(
      expect.objectContaining({
        key: "next-route",
        status: "blocked",
        message: "no Next.js App Router root found",
        detail: "Next package or next.config.* not detected in root/workspace packages"
      })
    );
    expect(existsSync(join(cwd, routePath))).toBe(false);
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("init accepts scoped mode and custom schema prefixes", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  const result = runCli(["bun", "betterfeedback", "init", "--mode", "scoped", "--schema-prefix", "acme_feedback_", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "init",
    ok: true,
    manifest: {
      mode: "scoped",
      schemaPrefix: "acme_feedback_"
    }
  });
  expect(readFileSync(join(cwd, "betterfeedback/config.ts"), "utf8")).toContain('mode: "scoped"');
  expect(readFileSync(join(cwd, ".betterfeedback/prisma/schema.prisma"), "utf8")).toContain(
    '@@map("acme_feedback_feedback")'
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prisma/seed.sql"), "utf8")).toContain(
    'INSERT INTO "acme_feedback_boards"'
  );
});

test("init rejects invalid scope mode and schema prefixes", () => {
  const modeCwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  const modeResult = runCli(["bun", "betterfeedback", "init", "--mode", "workspace", "--json"], modeCwd);
  const modeBody = parseJson(modeResult.stdout);

  expect(modeResult.exitCode).toBe(1);
  expect(modeBody).toMatchObject({
    command: "init",
    ok: false,
    reason: "invalid-options",
    message: "Invalid --mode. Use single-scope or scoped."
  });
  expect(existsSync(join(modeCwd, ".betterfeedback/manifest.json"))).toBe(false);

  const prefixCwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  const prefixResult = runCli(["bun", "betterfeedback", "init", "--schema-prefix", "Bad-Prefix", "--no-color"], prefixCwd);

  expect(prefixResult.exitCode).toBe(1);
  expect(prefixResult.stdout).toContain("Invalid --schema-prefix");
  expect(existsSync(join(prefixCwd, ".betterfeedback/manifest.json"))).toBe(false);
});

test("status reads initialized manifest", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "status", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("Generated files");
  expect(result.stdout).toContain("All manifest-tracked files are present.");
  expect(result.stdout).toContain("No manifest-hash drift detected.");
  expect(result.stdout).toContain("Mode: single-scope");
  expect(result.stdout).toContain("Schema prefix: betterfeedback_");
  expect(result.stdout).toContain("Agent handoff");
  expect(result.stdout).toContain(".betterfeedback/prompts/current-user-adapter.md");
});

test("status reports edited generated files", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  writeFileSync(join(cwd, "betterfeedback/permissions.ts"), "export const can = async () => ({ allow: true });\n");

  const result = runCli(["bun", "betterfeedback", "status", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("Edited: betterfeedback/permissions.ts");
});

test("status renders JSON", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  writeFileSync(join(cwd, "betterfeedback/permissions.ts"), "export const can = async () => ({ allow: true });\n");

  const result = runCli(["bun", "betterfeedback", "status", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body).toMatchObject({
    command: "status",
    version: "0.0.0",
    cwd,
    ok: true,
    uiProfile: {
      state: "current",
      manifestAction: "unchanged",
      strategy: "fallback",
      verificationStatus: "not-verified",
      warningCodes: ["components-json-missing"]
    },
    summary: {
      mode: "single-scope",
      schemaPrefix: "betterfeedback_",
      uiProfile: {
        state: "current",
        strategy: "fallback"
      }
    }
  });
  const generatedFiles = body.generatedFiles as StatusGeneratedFilesJson;
  expect(generatedFiles.present).toContain("betterfeedback/permissions.ts");
  expect(generatedFiles.missing).toEqual([]);
  expect(generatedFiles.edited).toContain("betterfeedback/permissions.ts");
  expect(generatedFiles.files).toContainEqual({
    path: "betterfeedback/permissions.ts",
    owner: "app",
    kind: "permission-adapter",
    exists: true,
    edited: true
  });
});

test("status JSON reports missing UI profile metadata for older manifests", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  const manifestPath = join(cwd, ".betterfeedback/manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
  const { uiProfile: _uiProfile, ...legacyManifest } = manifest;
  writeFileSync(manifestPath, `${JSON.stringify(legacyManifest, null, 2)}\n`);

  const result = runCli(["bun", "betterfeedback", "status", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body.uiProfile).toMatchObject({
    state: "missing",
    manifestAction: "unchanged",
    strategy: "fallback",
    currentStrategy: "fallback",
    verificationStatus: "not-verified",
    warningCodes: ["components-json-missing"]
  });
});

test("status reports unsupported manifest versions for agents", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  setManifestVersion(cwd, "9.0.0");

  const result = runCli(["bun", "betterfeedback", "status", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(1);
  expect(body).toMatchObject({
    command: "status",
    ok: false,
    reason: "unsupported-version",
    path: join(cwd, ".betterfeedback/manifest.json")
  });
  expect(String(body.detail)).toContain("Manifest version 9.0.0 is not supported");
});

test("doctor passes manifest check after init", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);

  const result = runCli(["bun", "betterfeedback", "doctor", "--no-color"], cwd);

  expect(result.stdout).toContain(".betterfeedback/manifest.json is valid");
  expect(result.stdout).toContain("Generated files");
  expect(result.stdout).toContain("Agent prompt: .betterfeedback/prompts/current-user-adapter.md");
  expect(result.stdout).toContain("Agent prompt: .betterfeedback/prompts/permission-adapter.md");
});

test("doctor fails unsupported manifest versions", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  setManifestVersion(cwd, "9.0.0");

  const result = runCli(["bun", "betterfeedback", "doctor", "--no-color"], cwd);

  expect(result.exitCode).toBe(1);
  expect(result.stdout).toContain(".betterfeedback/manifest.json uses an unsupported version");
  expect(result.stdout).toContain("Manifest version 9.0.0 is not supported");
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
  expect(body.checks).toContainEqual(
    expect.objectContaining({
      status: "warn",
      label: "Current user",
      promptPath: ".betterfeedback/prompts/current-user-adapter.md"
    })
  );
  expect(body.checks).toContainEqual(
    expect.objectContaining({
      status: "warn",
      label: "Permissions",
      promptPath: ".betterfeedback/prompts/permission-adapter.md"
    })
  );
  expect(body.checks).toContainEqual(
    expect.objectContaining({
      status: "warn",
      label: "Next route",
      promptPath: ".betterfeedback/prompts/route-handler.md"
    })
  );
  expect((body.checks as Array<{ status: string; label: string; promptPath?: string }>).filter((check) => check.status !== "pass" && !check.promptPath)).toEqual([]);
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
  expect(result.stdout).toContain("Migration safety");
  expect(result.stdout).toContain("Schema preflight: review-required");
  expect(result.stdout).toContain(".betterfeedback/prisma/schema.prisma");
  expect(result.stdout).toContain(".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql");
  expect(result.stdout).toContain(".betterfeedback/prisma/seed.sql");
  expect(result.stdout).toContain("No database migrations were applied by this command.");
  expect(result.stdout).toContain("Export or back up BetterFeedback data");
  expect(result.stdout).toContain("Data integrity checks");
  expect(result.stdout).toContain("betterfeedback export --data ./betterfeedback-data.json");
  expect(result.stdout).toContain("Agent handoff");
  expect(existsSync(join(cwd, "betterfeedback/route-handlers.ts"))).toBe(false);
});

test("upgrade dry-run reports edited generated files", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  writeFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "custom widget");

  const result = runCli(["bun", "betterfeedback", "upgrade", "--no-color"], cwd);

  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("edited generated file");
  expect(result.stdout).toContain("betterfeedback/components/feedback-widget.tsx");
  expect(result.stdout).toContain("Native UI candidates");
  expect(result.stdout).toContain(".betterfeedback/native-ui-candidates/betterfeedback__components__feedback-widget.tsx");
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
    applied: false,
    uiProfile: {
      state: "current",
      manifestAction: "unchanged",
      strategy: "fallback",
      verificationStatus: "not-verified"
    }
  });
  expect((body.wouldCreate as string[])).toContain("betterfeedback/route-handlers.ts");
  expect(Array.isArray(body.edited)).toBe(true);
  expect(body.nativeUiCandidates).toEqual([]);
  expect(body.safety).toMatchObject({
    forwardOnlyLabel: "generated SQL artifacts are treated as app-owned forward migrations",
    backupGuidance: "export or back up app-owned BetterFeedback data before applying database changes"
  });
  expect(body.schemaPreflight).toEqual({
    status: "review-required",
    schemaPath: ".betterfeedback/prisma/schema.prisma",
    migrationPath: ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
    schemaPrefix: "betterfeedback_",
    forwardOnly: true,
    databaseMigrationApplied: false,
    dataIntegrityChecks: [
      "Run betterfeedback doctor after applying additive files.",
      "Run betterfeedback export --data ./betterfeedback-data.json before host-owned database migrations.",
      "Run betterfeedback import --file ./betterfeedback-backup.json as a dry-run before restoring or moving data.",
      "Run the host app's repository or route smoke tests for create, list, vote, comment, attachment, moderation, notification preference, and export/import paths."
    ],
    failureRecovery: [
      "If upgrade --apply is interrupted, rerun betterfeedback upgrade before rerunning upgrade --apply.",
      "Review git diff before applying database migrations or wiring newly created files.",
      "Restore from ./betterfeedback-backup.json only after betterfeedback import --file ./betterfeedback-backup.json reports a valid dry-run.",
      "Run betterfeedback doctor after recovery and keep any failed checks blocking."
    ],
    guidance: [
      "Review generated Prisma schema and SQL before applying database changes.",
      "Review and apply .betterfeedback/prisma/seed.sql after migrations so the default boards and statuses exist.",
      "Export or back up BetterFeedback data before running host-owned migrations.",
      "Apply migrations only through the host app's reviewed migration process."
    ]
  });
  expect(existsSync(join(cwd, "betterfeedback/route-handlers.ts"))).toBe(false);
});

test("upgrade JSON reports native UI candidates for edited app-owned surfaces", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  writeFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "custom widget");

  const result = runCli(["bun", "betterfeedback", "upgrade", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(0);
  expect(body.nativeUiCandidates).toContainEqual({
    sourcePath: "betterfeedback/components/feedback-widget.tsx",
    candidatePath: ".betterfeedback/native-ui-candidates/betterfeedback__components__feedback-widget.tsx"
  });
});

test("upgrade refuses unsupported manifest versions without writing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  setManifestVersion(cwd, "9.0.0");

  const result = runCli(["bun", "betterfeedback", "upgrade", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(1);
  expect(body).toMatchObject({
    command: "upgrade",
    ok: false,
    reason: "unsupported-manifest-version",
    path: join(cwd, ".betterfeedback/manifest.json")
  });
  expect(String(body.detail)).toContain("Manifest version 9.0.0 is not supported");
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
  expect(result.stdout).toContain("Export or back up BetterFeedback data");
  expect(result.stdout).toContain("before deleting rows or dropping");
  expect(result.stdout).toContain("Data retention");
  expect(result.stdout).toContain("betterfeedback export --data ./betterfeedback-data.json --out");
  expect(result.stdout).toContain("./betterfeedback-backup.json");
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
  expect(body.safety).toMatchObject({
    destructiveActions: false,
    removesFiles: false,
    dropsTables: false,
    removesPackages: false,
    editsRoutes: false,
    requiresReviewedDiff: true,
    requiresExportOrBackupBeforeDataDeletion: true
  });
  expect(body.dataRetention).toMatchObject({
    schemaPrefix: "betterfeedback_",
    exportCommand: "betterfeedback export --data ./betterfeedback-data.json --out ./betterfeedback-backup.json",
    importDryRunCommand: "betterfeedback import --file ./betterfeedback-backup.json"
  });
  expect((body.dataRetention as { trackedDataSurfaces: string[] }).trackedDataSurfaces).toContain("notification preferences");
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

test("uninstall refuses unsupported manifest versions", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-cli-"));
  runCli(["bun", "betterfeedback", "init", "--no-color"], cwd);
  setManifestVersion(cwd, "9.0.0");

  const result = runCli(["bun", "betterfeedback", "uninstall", "--json"], cwd);
  const body = parseJson(result.stdout);

  expect(result.exitCode).toBe(1);
  expect(body).toMatchObject({
    command: "uninstall",
    ok: false,
    reason: "unsupported-manifest-version",
    path: join(cwd, ".betterfeedback/manifest.json")
  });
  expect(String(body.detail)).toContain("Manifest version 9.0.0 is not supported");
});
