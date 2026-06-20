#!/usr/bin/env bun

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import {
  createDefaultBetterFeedbackData,
  type CsvImportDryRunIssue,
  dryRunImportBetterFeedbackCsv,
  dryRunImportBetterFeedbackData,
  exportBetterFeedbackData,
  type BetterFeedbackData,
  type BetterFeedbackExportPayload,
  type ImportDryRunIssue,
  type UserSnapshotField
} from "@betterfeedback/core";
import { renderBox, renderChecks, renderPill, summarizeChecks, type CheckResult } from "./render";
import { createTheme, type ColorMode } from "./theme";
import { runDoctorChecks } from "./doctor";
import { integrationHandoffLines } from "./integrations";
import {
  getGeneratedFileStatus,
  getUiProfileStatus,
  planUninstall,
  readManifest,
  upgradeManifest,
  writeInitialManifest,
  type BetterFeedbackManifest
} from "./manifest";
import { setupBetterFeedback, type SetupActionStatus } from "./setup";
import { detectWorkspacePackages, type PackageJson } from "./ui-profile";

export type BetterFeedbackCliCommand = "init" | "setup" | "doctor" | "status" | "upgrade" | "uninstall" | "export" | "import";

export const cliCommands: BetterFeedbackCliCommand[] = ["init", "setup", "doctor", "status", "upgrade", "uninstall", "export", "import"];

export const terminalUiPrinciples = {
  style: "react-doctor-inspired",
  color: "tasteful-and-accessible",
  output: "human-and-agent-readable"
} as const;

const version = "0.0.0";
const importApplyHelper = "planBetterFeedbackImport";

const parseColorMode = (args: readonly string[]): ColorMode => {
  if (args.includes("--color")) return "always";
  if (args.includes("--no-color")) return "never";
  return "auto";
};

const shouldRenderJson = (args: readonly string[]): boolean => args.includes("--json");

const valueOptions = new Set(["--csv", "--data", "--existing", "--file", "--mode", "--out", "--schema-prefix", "--snapshot-fields"]);

const positionalArgs = (args: readonly string[]): string[] => {
  const positionals: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (!arg) {
      continue;
    }

    if (valueOptions.has(arg)) {
      index += 1;
      continue;
    }

    if (!arg.startsWith("-")) {
      positionals.push(arg);
    }
  }

  return positionals;
};

const targetCwd = (args: readonly string[], fallback: string): string => {
  const positionals = positionalArgs(args);
  return positionals[1] ?? fallback;
};

const shouldApply = (args: readonly string[]): boolean => args.includes("--apply");

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const uiProfileSummary = (
  cwd: string,
  manifest: BetterFeedbackManifest,
  manifestAction: "unchanged" | "would-update" | "updated"
) => {
  const report = getUiProfileStatus(cwd, manifest);
  const profile = report.stored ?? report.current;

  return {
    state: report.state,
    manifestAction,
    strategy: profile.strategy,
    currentStrategy: report.current.strategy,
    verificationStatus: profile.verificationStatus,
    requestedFallback: profile.requestedFallback,
    configPath: profile.configPath,
    nativePrimitives: profile.primitives
      .filter((primitive) => primitive.strategy === "native")
      .map((primitive) => ({
        name: primitive.name,
        importSpecifier: primitive.importSpecifier
      })),
    fallbackPrimitives: profile.primitives
      .filter((primitive) => primitive.strategy !== "native")
      .map((primitive) => ({
        name: primitive.name,
        strategy: primitive.strategy
      })),
    warningCodes: profile.warnings.map((warning) => warning.code),
    changedSourceFingerprints: report.changedSourceFingerprints
  };
};

const optionValue = (args: readonly string[], name: string): string | undefined => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

const resolvePath = (cwd: string, path: string): string => (isAbsolute(path) ? path : join(cwd, path));

const readPackageJson = (cwd: string): PackageJson | null => {
  try {
    return JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as PackageJson;
  } catch {
    return null;
  }
};

type InitMode = "single-scope" | "scoped";
type InitOptions = { mode?: InitMode; schemaPrefix?: string };

const parseInitOptions = (args: readonly string[]): { ok: true; options: InitOptions } | { ok: false; message: string } => {
  const mode = optionValue(args, "--mode");
  const schemaPrefix = optionValue(args, "--schema-prefix");

  if (mode && mode !== "single-scope" && mode !== "scoped") {
    return { ok: false, message: "Invalid --mode. Use single-scope or scoped." };
  }

  if (schemaPrefix !== undefined && !/^[a-z][a-z0-9_]*$/u.test(schemaPrefix)) {
    return {
      ok: false,
      message: "Invalid --schema-prefix. Use lowercase letters, numbers, and underscores, starting with a letter."
    };
  }

  return {
    ok: true,
    options: {
      ...(mode ? { mode: mode as InitMode } : {}),
      ...(schemaPrefix ? { schemaPrefix } : {})
    }
  };
};

const snapshotFieldValues = ["id", "displayName", "email", "imageUrl", "customer"] as const satisfies readonly UserSnapshotField[];

const upgradeSafety = {
  manifestVersionCheck: "upgrade reads and validates .betterfeedback/manifest.json before planning changes",
  schemaMigrationPreflight:
    "upgrade reports generated Prisma schema and migration artifacts but never applies database migrations",
  forwardOnlyLabel: "generated SQL artifacts are treated as app-owned forward migrations",
  backupGuidance: "export or back up app-owned BetterFeedback data before applying database changes",
  failureRecovery:
    "if an upgrade is interrupted, rerun betterfeedback upgrade, review the git diff, then rerun betterfeedback doctor",
  dataIntegrity:
    "run doctor plus app-owned import/export or repository checks before exposing upgraded production write surfaces"
} as const;

const parseSnapshotFields = (value: string | undefined): UserSnapshotField[] | undefined => {
  if (!value) {
    return undefined;
  }

  const fields = value
    .split(",")
    .map((field) => field.trim())
    .filter(Boolean);

  if (fields.length === 0) {
    return undefined;
  }

  for (const field of fields) {
    if (!snapshotFieldValues.includes(field as UserSnapshotField)) {
      throw new Error(`Unknown snapshot field '${field}'. Use one of: ${snapshotFieldValues.join(", ")}.`);
    }
  }

  return fields as UserSnapshotField[];
};

const frameworkHandoffLines = (cwd: string): string[] => {
  const pkg = readPackageJson(cwd);

  if (!pkg) {
    return ["Route: Use .betterfeedback/prompts/route-handler.md to mount /api/betterfeedback/feedback in the host server framework."];
  }

  return integrationHandoffLines({
    cwd,
    pkg,
    packages: detectWorkspacePackages(cwd, pkg)
  });
};

const setupPromptHandoffLines = (cwd: string): string[] => [
  `Use the BetterFeedback setup prompts in ${cwd}/.betterfeedback/prompts.`,
  "Wire the host app current user, permissions, scope, Prisma repository, user widget, and moderator panel.",
  ...frameworkHandoffLines(cwd),
  "Preserve app-owned files, keep adapters fail-closed, then run betterfeedback doctor."
];

const agentCommand = (cwd: string): string => setupPromptHandoffLines(cwd).join(" ");

const help = (colorMode: ColorMode): string => {
  const theme = createTheme(colorMode);
  return `${theme.brand("BetterFeedback")} ${theme.dim(`v${version}`)}

App-native feedback infrastructure for AI-shipped apps.

${theme.heading("Usage:")}
  betterfeedback [command] [directory] [options]

${theme.heading("Commands:")}
  init       Generate app-owned BetterFeedback files
  setup      Apply high-confidence route, Prisma, and repository glue
  doctor     Check install health and production readiness
  status     Show manifest and generated-file status
  upgrade    Preview additive upgrades without overwriting app-owned files
  uninstall  Preview uninstall cleanup without deleting app-owned files
  export     Write a redacted JSON export payload from BetterFeedbackData
  import     Dry-run validate a JSON export payload
  version    Print the CLI version

${theme.heading("Options:")}
  --color       force colored output
  --no-color    disable colored output, also respects NO_COLOR
  --json        print machine-readable output for agents and CI
  --mode MODE   init scope mode: single-scope or scoped
  --schema-prefix PREFIX
               init database table prefix, for example betterfeedback_
  --data FILE   BetterFeedbackData JSON source for export
  --file FILE   BetterFeedback export payload for import dry-run
  --csv FILE    CSV feedback rows for import dry-run
  --out FILE    write export payload to a file instead of stdout
  -h, --help    show this help

${theme.heading("Examples:")}
  bunx betterfeedback@latest init
  bunx betterfeedback@latest init --mode scoped --schema-prefix acme_feedback_
  bunx betterfeedback@latest setup --apply
  bunx betterfeedback@latest doctor ./apps/web
  bunx betterfeedback@latest export --data ./betterfeedback-data.json --out ./betterfeedback-export.json
  bunx betterfeedback@latest import --file ./betterfeedback-export.json
  bunx betterfeedback@latest import --csv ./feedback.csv --existing ./betterfeedback-data.json
  bunx betterfeedback@latest doctor --no-color
`;
};

const renderDoctor = (cwd: string, colorMode: ColorMode): string => {
  const theme = createTheme(colorMode);
  const checks = withDoctorPromptPaths(runDoctorChecks(cwd));
  const summary = summarizeChecks(checks);
  const headline =
    summary.fail > 0
      ? theme.error("Action needed before shipping.")
      : summary.warn > 0
      ? theme.warning("Almost ready. Finish the glue.")
      : theme.success("Ready to collect feedback.");

  return `${theme.brand("BetterFeedback Doctor")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("Health", [
  headline,
  `${renderPill(theme, "pass", summary.pass)}   ${renderPill(theme, "warn", summary.warn)}   ${renderPill(theme, "fail", summary.fail)}`,
  "Checks are readable by humans and coding agents."
])}

${renderChecks(theme, checks)}

${renderBox("Agent handoff", [
  summary.fail > 0
    ? "Fix failed checks, then rerun doctor."
    : summary.warn > 0
    ? "Wire the remaining adapters, then rerun doctor."
    : "Ship the widget where users already work.",
  ...setupPromptHandoffLines(cwd)
])}
`;
};

const runDoctor = (
  cwd: string,
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const checks = withDoctorPromptPaths(runDoctorChecks(cwd));
  const summary = summarizeChecks(checks);
  const exitCode = summary.fail > 0 ? 1 : 0;

  if (asJson) {
    return {
      exitCode,
      stdout: json({
        command: "doctor",
        version,
        cwd,
        ok: summary.fail === 0,
        summary,
        checks
      })
    };
  }

  return { exitCode, stdout: renderDoctor(cwd, colorMode) };
};

const promptPathByDoctorLabel: Record<string, string> = {
  "Generated files": ".betterfeedback/prompts/doctor-fixes.md",
  Manifest: ".betterfeedback/prompts/doctor-fixes.md",
  Packages: ".betterfeedback/prompts/doctor-fixes.md",
  "shadcn UI": ".betterfeedback/prompts/ui-component.md",
  "shadcn style": ".betterfeedback/prompts/ui-component.md",
  "shadcn CSS": ".betterfeedback/prompts/ui-component.md",
  "shadcn tokens": ".betterfeedback/prompts/ui-component.md",
  "shadcn icons": ".betterfeedback/prompts/ui-component.md",
  "shadcn aliases": ".betterfeedback/prompts/ui-component.md",
  "shadcn primitives": ".betterfeedback/prompts/ui-component.md",
  "UI profile": ".betterfeedback/prompts/ui-component.md",
  "Native UI fit": ".betterfeedback/prompts/ui-component.md",
  "Next route": ".betterfeedback/prompts/route-handler.md",
  "Prisma CLI": ".betterfeedback/prompts/route-handler.md",
  "Prisma config": ".betterfeedback/prompts/route-handler.md",
  "Host Prisma schema": ".betterfeedback/prompts/route-handler.md",
  "Database scripts": ".betterfeedback/prompts/route-handler.md",
  "Current user": ".betterfeedback/prompts/current-user-adapter.md",
  Scope: ".betterfeedback/prompts/scope-resolver.md",
  Permissions: ".betterfeedback/prompts/permission-adapter.md",
  "Rate limits": ".betterfeedback/prompts/rate-limit-adapter.md",
  "Production rate limits": ".betterfeedback/prompts/rate-limit-adapter.md",
  Attachments: ".betterfeedback/prompts/storage-adapter.md",
  Notifications: ".betterfeedback/prompts/notification-adapter.md",
  "Notification recipients": ".betterfeedback/prompts/notification-adapter.md",
  "Notification preferences": ".betterfeedback/prompts/notification-adapter.md",
  "Notification manage route": ".betterfeedback/prompts/notification-adapter.md",
  Repository: ".betterfeedback/prompts/route-handler.md",
  "Route handlers": ".betterfeedback/prompts/route-handler.md",
  "Feedback UI": ".betterfeedback/prompts/ui-component.md",
  "Moderation UI": ".betterfeedback/prompts/ui-component.md",
  "Prisma schema": ".betterfeedback/prompts/route-handler.md",
  Migration: ".betterfeedback/prompts/route-handler.md"
};

const withDoctorPromptPaths = (checks: readonly CheckResult[]): CheckResult[] =>
  checks.map((check) => {
    if (check.status === "pass" || check.promptPath) {
      return check;
    }

    const promptPath = promptPathByDoctorLabel[check.label];
    return promptPath ? { ...check, promptPath } : check;
  });

const runInit = (
  cwd: string,
  args: readonly string[],
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const parsed = parseInitOptions(args);
  const theme = createTheme(colorMode);

  if (!parsed.ok) {
    return {
      exitCode: 1,
      stdout: asJson
        ? json({ command: "init", version, cwd, ok: false, reason: "invalid-options", message: parsed.message })
        : `${theme.brand("BetterFeedback Init")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${parsed.message}
`
    };
  }

  const result = writeInitialManifest({ cwd, ...parsed.options });

  if (asJson) {
    return {
      exitCode: 0,
      stdout: json({
        command: "init",
        version,
        cwd,
        ok: true,
        created: result.created,
        preserved: result.preserved,
        uiProfile: uiProfileSummary(cwd, result.manifest, "updated"),
        manifest: result.manifest,
        next: [
          "Open .betterfeedback/prompts/ with your coding agent.",
          "Wire app-owned adapters in betterfeedback/.",
          "Run betterfeedback doctor."
        ]
      })
    };
  }

  const created = result.created.length
    ? result.created.map((path) => `  ${theme.success("+")} ${path}`).join("\n")
    : `  ${theme.dim("No new files created.")}`;

  const preserved = result.preserved.length
    ? `\n\n${theme.heading("Preserved:")}\n${result.preserved.map((path) => `  ${theme.info("•")} ${path}`).join("\n")}`
    : "";

  return {
    exitCode: 0,
    stdout: `${theme.brand("BetterFeedback Init")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("Install story", [
  `${theme.success("Own")} schema, routes, adapters, prompts, and UI`,
  `${theme.info("Wire")} auth, permissions, scope, and Prisma in your app`,
  `${theme.warning("Fail closed")} until production glue is finished`
])}

${theme.heading("Created:")}
${created}${preserved}

${theme.heading("Next:")}
  1. Open ${theme.info(".betterfeedback/prompts/")} with your coding agent.
  2. Wire the app-owned adapters in ${theme.info("betterfeedback/")}.
  3. Run ${theme.info("betterfeedback doctor")} until only intentional warnings remain.

${renderBox("Copy for your agent", [agentCommand(cwd)])}
`
  };
};

const setupStatusMarker = (theme: ReturnType<typeof createTheme>, status: SetupActionStatus): string => {
  if (status === "applied" || status === "ready") return theme.success("✓");
  if (status === "planned") return theme.info("+");
  return theme.warning("!");
};

const runSetup = (
  cwd: string,
  colorMode: ColorMode,
  apply: boolean,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const theme = createTheme(colorMode);
  const result = setupBetterFeedback(cwd, apply);

  if (!result.ok) {
    if (asJson) {
      return {
        exitCode: 1,
        stdout: json({
          command: "setup",
          version,
          cwd,
          ok: false,
          reason: result.reason,
          path: result.path,
          ...(result.detail ? { detail: result.detail } : {})
        })
      };
    }

    const message =
      result.reason === "missing-manifest"
        ? "BetterFeedback manifest not found"
        : result.reason === "missing-package-json"
        ? "package.json not found"
        : result.reason === "unsupported-manifest-version"
        ? "BetterFeedback manifest version is unsupported"
        : "BetterFeedback manifest is invalid";
    const detail = result.detail ? `\n${theme.dim(result.detail)}` : "";

    return {
      exitCode: 1,
      stdout: `${theme.brand("BetterFeedback Setup")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${message}
${theme.dim(result.path)}${detail}

${theme.heading("Next:")} Run ${theme.info("betterfeedback init")} before setup automation.
`
    };
  }

  if (asJson) {
    return {
      exitCode: 0,
      stdout: json({
        command: "setup",
        version,
        cwd,
        ok: true,
        applied: result.applied,
        summary: result.summary,
        actions: result.actions
      })
    };
  }

  const actionLines = result.actions
    .map((action) => {
      const suffix = [action.path, action.detail, action.promptPath ? `prompt: ${action.promptPath}` : null]
        .filter(Boolean)
        .join(" · ");
      return `  ${setupStatusMarker(theme, action.status)} ${action.label}: ${action.message}${suffix ? ` ${theme.dim(`(${suffix})`)}` : ""}`;
    })
    .join("\n");
  const mode = result.applied ? theme.success("applied") : theme.info("dry run");
  const next =
    result.applied
      ? `Run ${theme.info("betterfeedback doctor")} and review the diff.`
      : `Run ${theme.info("betterfeedback setup --apply")} to apply only the planned high-confidence glue.`;

  return {
    exitCode: 0,
    stdout: `${theme.brand("BetterFeedback Setup")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("Mechanical glue", [
  `${renderPill(theme, "mode", mode)}   ${renderPill(theme, "ready", result.summary.ready)}   ${renderPill(theme, result.applied ? "applied" : "planned", result.applied ? result.summary.applied : result.summary.planned)}   ${renderPill(theme, "blocked", result.summary.blocked)}`,
  "Only high-confidence app-owned edits are automated.",
  "Auth, permissions, rate limits, notifications, and ambiguous files stay prompt-driven."
])}

${theme.heading("Actions:")}
${actionLines}

${theme.heading("Next:")} ${next}

${renderBox("Agent handoff", [
  "Use setup output for safe mechanical glue; use prompts for framework-specific or app-owned decisions.",
  ...setupPromptHandoffLines(cwd)
])}
`
  };
};

const renderStatus = (cwd: string, colorMode: ColorMode): { exitCode: number; stdout: string } => {
  const theme = createTheme(colorMode);
  const result = readManifest(cwd);

  if (!result.ok) {
    const reason =
      result.reason === "missing"
        ? "manifest not found"
        : result.reason === "unsupported-version"
        ? "manifest version unsupported"
        : "manifest invalid";
    const detail = result.reason === "missing" ? "" : `\n${theme.dim(result.detail)}`;
    return {
      exitCode: result.reason === "missing" ? 0 : 1,
      stdout: `${theme.brand("BetterFeedback Status")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${reason}
${detail}
`
    };
  }

  const manifest = result.manifest;
  const fileStatus = getGeneratedFileStatus(cwd, manifest);
  const uiProfile = uiProfileSummary(cwd, manifest, "unchanged");
  return {
    exitCode: 0,
    stdout: `${theme.brand("BetterFeedback Status")} ${theme.dim(`v${version}`)}

${theme.heading("Manifest:")} ${result.path}
${renderBox("Ownership", [
  `${renderPill(theme, "mode", manifest.mode)}   ${renderPill(theme, "schema", manifest.schemaPrefix)}`,
  `${renderPill(theme, "features", manifest.features.length)}   ${renderPill(theme, "prompts", manifest.prompts.length)}   ${renderPill(theme, "files", manifest.generatedFiles.length)}`,
  "Generated files are app-owned after init."
])}

${renderBox("Generated files", [
  `${renderPill(theme, "present", fileStatus.present.length)}   ${renderPill(theme, "missing", fileStatus.missing.length)}   ${renderPill(theme, "edited", fileStatus.edited.length)}`,
  fileStatus.missing.length > 0
    ? `Missing: ${fileStatus.missing.join(", ")}`
    : "All manifest-tracked files are present.",
  fileStatus.edited.length > 0
    ? `Edited: ${fileStatus.edited.join(", ")}`
    : "No manifest-hash drift detected."
])}

${renderBox("UI profile", [
  `${renderPill(theme, "state", uiProfile.state)}   ${renderPill(theme, "strategy", uiProfile.strategy)}`,
  `Verification: ${uiProfile.verificationStatus}`,
  uiProfile.configPath ? `Config: ${uiProfile.configPath}` : "Config: fallback primitives",
  uiProfile.warningCodes.length ? `Warnings: ${uiProfile.warningCodes.join(", ")}` : "No UI profile warnings."
])}

${theme.heading("Mode:")} ${manifest.mode}
${theme.heading("Schema prefix:")} ${manifest.schemaPrefix}
${theme.heading("Features:")} ${manifest.features.join(", ")}

${renderBox("Agent handoff", [
  `Prompts: ${manifest.prompts.map((prompt) => prompt.path).join(", ")}`,
  "Use these prompts to finish the app-specific glue, then run betterfeedback doctor."
])}
`
  };
};

const runStatus = (
  cwd: string,
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const result = readManifest(cwd);

  if (asJson) {
    if (!result.ok) {
      const body: Record<string, unknown> = {
        command: "status",
        version,
        cwd,
        ok: false,
        reason: result.reason,
        path: result.path
      };

      if (result.reason !== "missing") {
        body.detail = result.detail;
      }

      return {
        exitCode: result.reason === "missing" ? 0 : 1,
        stdout: json(body)
      };
    }

    return {
      exitCode: 0,
      stdout: json({
        command: "status",
        version,
        cwd,
        ok: true,
        path: result.path,
        uiProfile: uiProfileSummary(cwd, result.manifest, "unchanged"),
        manifest: result.manifest,
        generatedFiles: getGeneratedFileStatus(cwd, result.manifest),
        summary: {
          mode: result.manifest.mode,
          schemaPrefix: result.manifest.schemaPrefix,
          features: result.manifest.features.length,
          prompts: result.manifest.prompts.length,
          generatedFiles: result.manifest.generatedFiles.length,
          uiProfile: uiProfileSummary(cwd, result.manifest, "unchanged")
        }
      })
    };
  }

  return renderStatus(cwd, colorMode);
};

const runUpgrade = (
  cwd: string,
  colorMode: ColorMode,
  apply: boolean,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const theme = createTheme(colorMode);
  const result = upgradeManifest({ cwd, apply });

  if (!result.ok) {
    if (asJson) {
      const body: Record<string, unknown> = {
        command: "upgrade",
        version,
        cwd,
        ok: false,
        reason: result.reason,
        path: result.path
      };

      if (result.detail) {
        body.detail = result.detail;
      }

      return { exitCode: 1, stdout: json(body) };
    }

    const message =
      result.reason === "missing-manifest"
        ? "BetterFeedback manifest not found"
        : result.reason === "unsupported-manifest-version"
        ? "BetterFeedback manifest version is unsupported"
        : "BetterFeedback manifest is invalid";
    const detail = result.detail ? `\n${theme.dim(result.detail)}` : "";

    return {
      exitCode: 1,
      stdout: `${theme.brand("BetterFeedback Upgrade")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${message}
${theme.dim(result.path)}${detail}

${theme.heading("Next:")} Run ${theme.info("betterfeedback init")} before additive upgrades.
`
    };
  }

  const pending = result.wouldCreate.length;
  const created = result.created.length;
  const mode = result.applied ? theme.success("applied") : theme.info("dry run");
  const additions = result.applied ? result.created : result.wouldCreate;
  const additionLines = additions.length
    ? additions.map((path) => `  ${result.applied ? theme.success("+") : theme.info("+")} ${path}`).join("\n")
    : `  ${theme.dim("No missing additive files.")}`;
  const preservedLine = `${result.preserved.length} existing app-owned file${result.preserved.length === 1 ? "" : "s"} preserved`;
  const editedLine = result.edited.length
    ? `${result.edited.length} edited generated file${result.edited.length === 1 ? "" : "s"} detected`
    : "no edited generated files detected";
  const editedLines = result.edited.length
    ? result.edited.map((path) => `  ${theme.warning("!")} ${path}`).join("\n")
    : `  ${theme.dim("No edited generated files detected.")}`;
  const nativeUiCandidateLine = result.nativeUiCandidates.length
    ? `${result.nativeUiCandidates.length} native UI candidate${result.nativeUiCandidates.length === 1 ? "" : "s"} available`
    : "no native UI candidates needed";
  const nativeUiCandidateLines = result.nativeUiCandidates.length
    ? result.nativeUiCandidates
        .map((candidate) => `  ${theme.info("~")} ${candidate.sourcePath} -> ${candidate.candidatePath}`)
        .join("\n")
    : `  ${theme.dim("No native UI candidate files needed.")}`;
  const manifestLine = result.manifestUpdated
    ? result.applied
      ? "manifest updated with current required files"
      : "manifest would be updated with current required files"
    : "manifest already tracks current required files";

  if (asJson) {
    return {
      exitCode: 0,
      stdout: json({
        command: "upgrade",
        version,
        cwd,
        ok: true,
        applied: result.applied,
        wouldCreate: result.wouldCreate,
        created: result.created,
        preserved: result.preserved,
        edited: result.edited,
        nativeUiCandidates: result.nativeUiCandidates,
        manifestUpdated: result.manifestUpdated,
        uiProfile: uiProfileSummary(cwd, result.manifest, result.applied ? "updated" : result.manifestUpdated ? "would-update" : "unchanged"),
        safety: upgradeSafety,
        schemaPreflight: result.schemaPreflight,
        manifest: result.manifest
      })
    };
  }

  return {
    exitCode: 0,
    stdout: `${theme.brand("BetterFeedback Upgrade")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("Additive upgrade", [
  `${renderPill(theme, "mode", mode)}   ${renderPill(theme, result.applied ? "created" : "would create", result.applied ? created : pending)}`,
  preservedLine,
  editedLine,
  nativeUiCandidateLine,
  manifestLine
])}

${theme.heading(result.applied ? "Created:" : "Would create:")}
${additionLines}

${theme.heading("Edited generated files:")}
${editedLines}

${theme.heading("Native UI candidates:")}
${nativeUiCandidateLines}

${renderBox("Migration safety", [
  "No database migrations were applied by this command.",
  `Schema preflight: ${result.schemaPreflight.status} for ${result.schemaPreflight.schemaPath} and ${result.schemaPreflight.migrationPath}.`,
  "Seed artifact: .betterfeedback/prisma/seed.sql.",
  `Table prefix: ${result.schemaPreflight.schemaPrefix}.`,
  "Generated SQL is a forward migration artifact owned by the app.",
  "Export or back up BetterFeedback data before applying database changes.",
  "If interrupted, rerun upgrade, review the git diff, then run doctor."
])}

${renderBox("Data integrity checks", result.schemaPreflight.dataIntegrityChecks)}

${theme.heading("Next:")} ${result.applied ? `Run ${theme.info("betterfeedback doctor")} and review the diff.` : `Run ${theme.info("betterfeedback upgrade --apply")} to create only missing files.`}

${renderBox("Agent handoff", [
  result.applied
    ? result.nativeUiCandidates.length
      ? "Review created files and native UI candidates, wire any new app glue, then rerun doctor."
      : "Review created files, wire any new app glue, then rerun doctor."
    : result.edited.length && result.nativeUiCandidates.length
    ? "Review edited app-owned files; applying writes native UI candidates without overwriting them."
    : result.edited.length
    ? "Review edited app-owned files before applying additive changes."
    : result.nativeUiCandidates.length
    ? "Apply the upgrade to write native UI candidates without overwriting app-owned surfaces."
    : "Preview is clean. Apply when you want BetterFeedback to create only missing files.",
  agentCommand(cwd)
])}
`
  };
};

const runUninstall = (
  cwd: string,
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const theme = createTheme(colorMode);
  const result = planUninstall(cwd);

  if (!result.ok) {
    if (asJson) {
      const body: Record<string, unknown> = {
        command: "uninstall",
        version,
        cwd,
        ok: false,
        reason: result.reason,
        path: result.path
      };

      if (result.detail) {
        body.detail = result.detail;
      }

      return { exitCode: 1, stdout: json(body) };
    }

    const message =
      result.reason === "missing-manifest"
        ? "BetterFeedback manifest not found"
        : result.reason === "unsupported-manifest-version"
        ? "BetterFeedback manifest version is unsupported"
        : "BetterFeedback manifest is invalid";
    const detail = result.detail ? `\n${theme.dim(result.detail)}` : "";

    return {
      exitCode: 1,
      stdout: `${theme.brand("BetterFeedback Uninstall")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${message}
${theme.dim(result.path)}${detail}

${theme.heading("Next:")} Run ${theme.info("betterfeedback status")} in an initialized project.
`
    };
  }

  if (asJson) {
    return {
      exitCode: 0,
      stdout: json({
        command: "uninstall",
        version,
        cwd,
        ok: true,
        dryRun: true,
        files: result.files,
        present: result.present,
        missing: result.missing,
        safety: result.safety,
        dataRetention: result.dataRetention,
        manualSteps: result.manualSteps,
        manifest: result.manifest
      })
    };
  }

  const fileLines = result.files.length
    ? result.files
        .map((file) => {
          const marker = file.exists ? theme.warning("!") : theme.dim("-");
          const state = file.exists ? "present" : "missing";
          return `  ${marker} ${file.path} ${theme.dim(`(${state}, ${file.owner}, ${file.kind})`)}`;
        })
        .join("\n")
    : `  ${theme.dim("No tracked files found.")}`;
  const manualLines = result.manualSteps.map((step, index) => `  ${index + 1}. ${step}`).join("\n");

  return {
    exitCode: 0,
    stdout: `${theme.brand("BetterFeedback Uninstall")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("Dry run only", [
  `${renderPill(theme, "present", result.present.length)}   ${renderPill(theme, "missing", result.missing.length)}`,
  "No files, database tables, package dependencies, or routes were removed.",
  "Review this inventory before deleting app-owned code.",
  result.safety.requiresExportOrBackupBeforeDataDeletion
    ? "Export or back up BetterFeedback data before deleting rows or dropping tables."
    : "Data deletion requires separate review."
])}

${theme.heading("Tracked files:")}
${fileLines}

${renderBox("Data retention", [
  `Schema prefix: ${result.dataRetention.schemaPrefix}`,
  `Tracked data: ${result.dataRetention.trackedDataSurfaces.join(", ")}`,
  `Backup: ${result.dataRetention.exportCommand}`,
  `Restore dry-run: ${result.dataRetention.importDryRunCommand}`
])}

${theme.heading("Manual cleanup:")}
${manualLines}

${renderBox("Agent handoff", [
  "Use this uninstall plan to prepare a reviewed diff. Do not delete database tables without export or backup approval.",
  "Preserve app-owned files until imports, routes, package usage, and retained data have been reviewed.",
  agentCommand(cwd)
])}
`
  };
};

const readJsonFile = <T>(cwd: string, path: string): T => {
  const absolutePath = resolvePath(cwd, path);
  return JSON.parse(readFileSync(absolutePath, "utf8")) as T;
};

const runExport = (
  cwd: string,
  args: readonly string[],
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const theme = createTheme(colorMode);
  const dataPath = optionValue(args, "--data");
  const outPath = optionValue(args, "--out");

  if (!dataPath) {
    const message = "Export needs --data pointing to a BetterFeedbackData JSON file.";

    if (asJson) {
      return {
        exitCode: 1,
        stdout: json({
          command: "export",
          version,
          cwd,
          ok: false,
          reason: "missing-data",
          message
        })
      };
    }

    return {
      exitCode: 1,
      stdout: `${theme.brand("BetterFeedback Export")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${message}

${theme.heading("Next:")} Dump your app-owned BetterFeedback repository data to JSON, then run ${theme.info("betterfeedback export --data ./betterfeedback-data.json")}.
`
    };
  }

  try {
    const data = readJsonFile<BetterFeedbackData>(cwd, dataPath);
    const snapshotFields = parseSnapshotFields(optionValue(args, "--snapshot-fields"));
    const payload = exportBetterFeedbackData(data, {
      ...(snapshotFields ? { snapshotFields } : {}),
      includeAttachmentUrls: args.includes("--include-attachment-urls")
    });

    if (outPath) {
      const absoluteOutPath = resolvePath(cwd, outPath);
      mkdirSync(dirname(absoluteOutPath), { recursive: true });
      writeFileSync(absoluteOutPath, JSON.stringify(payload, null, 2));
    }

    if (asJson || !outPath) {
      return {
        exitCode: 0,
        stdout: json({
          command: "export",
          version,
          cwd,
          ok: true,
          out: outPath ? resolvePath(cwd, outPath) : null,
          payload
        })
      };
    }

    return {
      exitCode: 0,
      stdout: `${theme.brand("BetterFeedback Export")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("Export written", [
  `${renderPill(theme, "boards", payload.data.boards.length)}   ${renderPill(theme, "feedback", payload.data.feedback.length)}   ${renderPill(theme, "attachments", payload.data.attachments.length)}`,
  `Output: ${resolvePath(cwd, outPath)}`,
  `Snapshot fields: ${payload.redaction.snapshotFields.join(", ")}`,
  payload.redaction.attachmentUrlsIncluded ? "Attachment URLs included by explicit flag." : "Attachment URLs removed by default."
])}

${theme.heading("Next:")} Run ${theme.info(`betterfeedback import --file ${outPath}`)} to validate the payload before applying it anywhere.
`
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    return {
      exitCode: 1,
      stdout: asJson
        ? json({ command: "export", version, cwd, ok: false, reason: "export-failed", message })
        : `${theme.brand("BetterFeedback Export")} ${theme.dim(`v${version}`)}

${theme.warning("!")} Export failed
${theme.dim(message)}
`
    };
  }
};

const runImport = (
  cwd: string,
  args: readonly string[],
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const theme = createTheme(colorMode);
  const filePath = optionValue(args, "--file");
  const csvPath = optionValue(args, "--csv");

  if (csvPath) {
    try {
      const csv = readFileSync(resolvePath(cwd, csvPath), "utf8");
      const existingPath = optionValue(args, "--existing");
      const existing = existingPath ? readJsonFile<BetterFeedbackData>(cwd, existingPath) : createDefaultBetterFeedbackData();
      const report = dryRunImportBetterFeedbackCsv(csv, existing);
      const exitCode = report.ok ? 0 : 1;

      if (asJson) {
        return {
          exitCode,
          stdout: json({
            command: "import",
            version,
            cwd,
            ok: report.ok,
            dryRun: true,
            format: "csv",
            file: resolvePath(cwd, csvPath),
            report
          })
        };
      }

      const issueLines = report.issues.length
        ? report.issues
            .map((item: CsvImportDryRunIssue) => {
              const marker = item.level === "error" ? theme.error("x") : theme.warning("!");
              const location = item.row ? `row ${item.row}${item.column ? `:${item.column}` : ""}` : item.column ?? "";
              return `  ${marker} ${item.code} ${theme.dim(location)} ${item.message}`;
            })
            .join("\n")
        : `  ${theme.success("ok")} No CSV import issues found.`;

      return {
        exitCode,
        stdout: `${theme.brand("BetterFeedback Import")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("CSV dry-run report", [
  `${renderPill(theme, "rows", report.rows)}   ${renderPill(theme, "valid", report.validRows)}   ${renderPill(theme, "issues", report.issues.length)}`,
  "CSV imports create feedback drafts only. Votes, comments, attachments, and moderation history stay JSON-only.",
  existingPath ? `Validated against: ${resolvePath(cwd, existingPath)}` : "Validated against the default BetterFeedback board."
])}

${theme.heading("Issues:")}
${issueLines}

${theme.heading("Next:")} ${report.ok ? "Review the dry-run report before applying through app-owned repository code." : "Fix CSV errors, then rerun import dry-run."}
`
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      return {
        exitCode: 1,
        stdout: asJson
          ? json({ command: "import", version, cwd, ok: false, reason: "csv-import-failed", message })
          : `${theme.brand("BetterFeedback Import")} ${theme.dim(`v${version}`)}

${theme.warning("!")} CSV import dry-run failed
${theme.dim(message)}
`
      };
    }
  }

  if (!filePath) {
    const message = "Import dry-run needs --file pointing to a BetterFeedback export payload.";

    if (asJson) {
      return {
        exitCode: 1,
        stdout: json({
          command: "import",
          version,
          cwd,
          ok: false,
          reason: "missing-file",
          message
        })
      };
    }

    return {
      exitCode: 1,
      stdout: `${theme.brand("BetterFeedback Import")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${message}

${theme.heading("Next:")} Run ${theme.info("betterfeedback import --file ./betterfeedback-export.json")} before applying imported data.
`
    };
  }

  try {
    const payload = readJsonFile<BetterFeedbackExportPayload>(cwd, filePath);
    const existingPath = optionValue(args, "--existing");
    const existing = existingPath ? readJsonFile<BetterFeedbackData>(cwd, existingPath) : undefined;
    const report = dryRunImportBetterFeedbackData(payload, existing);
    const exitCode = report.ok ? 0 : 1;

    if (asJson) {
      return {
        exitCode,
        stdout: json({
          command: "import",
          version,
          cwd,
          ok: report.ok,
          dryRun: true,
          file: resolvePath(cwd, filePath),
          applyHelper: importApplyHelper,
          report
        })
      };
    }

    const issueLines = report.issues.length
      ? report.issues
          .map((item: ImportDryRunIssue) => {
            const marker = item.level === "error" ? theme.error("x") : theme.warning("!");
            return `  ${marker} ${item.code} ${theme.dim(item.path ?? "")} ${item.message}`;
          })
          .join("\n")
      : `  ${theme.success("ok")} No import issues found.`;

    return {
      exitCode,
      stdout: `${theme.brand("BetterFeedback Import")} ${theme.dim(`v${version}`)}

${theme.dim(cwd)}

${renderBox("Dry-run report", [
  `${renderPill(theme, "boards", report.counts.boards)}   ${renderPill(theme, "feedback", report.counts.feedback)}   ${renderPill(theme, "attachments", report.counts.attachments)}`,
  `${renderPill(theme, "scope", report.scopes.mode)}   ${renderPill(theme, "issues", report.issues.length)}`,
  `Snapshot fields: ${report.redaction.snapshotFields.join(", ")}`,
  report.redaction.attachmentUrlsIncluded ? "Attachment URL data is present." : "Attachment URLs are redacted."
])}

${theme.heading("Issues:")}
${issueLines}

${theme.heading("Next:")} ${
        report.ok
          ? `Review the dry-run report, then apply append-only through ${theme.info(`${importApplyHelper}(payload, existingData)`)} in app-owned repository code.`
          : "Fix errors, then rerun import dry-run."
      }
`
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    return {
      exitCode: 1,
      stdout: asJson
        ? json({ command: "import", version, cwd, ok: false, reason: "import-failed", message })
        : `${theme.brand("BetterFeedback Import")} ${theme.dim(`v${version}`)}

${theme.warning("!")} Import dry-run failed
${theme.dim(message)}
`
    };
  }
};

export const runCli = (argv: readonly string[], cwd = process.cwd()): { exitCode: number; stdout: string; stderr?: string } => {
  const args = argv.slice(2);
  const colorMode = parseColorMode(args);
  const asJson = shouldRenderJson(args);
  const command = positionalArgs(args)[0] ?? "help";

  if (command === "help" || command === "-h" || command === "--help") {
    return { exitCode: 0, stdout: help(colorMode) };
  }

  if (command === "version" || command === "-v" || command === "--version") {
    return { exitCode: 0, stdout: `${version}\n` };
  }

  if (command === "doctor") {
    return runDoctor(targetCwd(args, cwd), colorMode, asJson);
  }

  if (command === "init") {
    return runInit(targetCwd(args, cwd), args, colorMode, asJson);
  }

  if (command === "setup") {
    return runSetup(targetCwd(args, cwd), colorMode, shouldApply(args), asJson);
  }

  if (command === "status") {
    return runStatus(targetCwd(args, cwd), colorMode, asJson);
  }

  if (command === "upgrade") {
    return runUpgrade(targetCwd(args, cwd), colorMode, shouldApply(args), asJson);
  }

  if (command === "uninstall") {
    return runUninstall(targetCwd(args, cwd), colorMode, asJson);
  }

  if (command === "export") {
    return runExport(targetCwd(args, cwd), args, colorMode, asJson);
  }

  if (command === "import") {
    return runImport(targetCwd(args, cwd), args, colorMode, asJson);
  }

  return {
    exitCode: 1,
    stdout: "",
    stderr: `Unknown command: ${command}\n\n${help(colorMode)}`
  };
};

if (import.meta.main) {
  const result = runCli(process.argv);
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  process.exitCode = result.exitCode;
}
