#!/usr/bin/env bun

import { renderBox, renderChecks, renderPill, summarizeChecks } from "./render";
import { createTheme, type ColorMode } from "./theme";
import { runDoctorChecks } from "./doctor";
import { planUninstall, readManifest, upgradeManifest, writeInitialManifest } from "./manifest";

export type BetterFeedbackCliCommand = "init" | "doctor" | "status" | "upgrade" | "uninstall";

export const cliCommands: BetterFeedbackCliCommand[] = ["init", "doctor", "status", "upgrade", "uninstall"];

export const terminalUiPrinciples = {
  style: "react-doctor-inspired",
  color: "tasteful-and-accessible",
  output: "human-and-agent-readable"
} as const;

const version = "0.0.0";

const parseColorMode = (args: readonly string[]): ColorMode => {
  if (args.includes("--color")) return "always";
  if (args.includes("--no-color")) return "never";
  return "auto";
};

const shouldRenderJson = (args: readonly string[]): boolean => args.includes("--json");

const positionalArgs = (args: readonly string[]): string[] => args.filter((arg) => !arg.startsWith("-"));

const targetCwd = (args: readonly string[], fallback: string): string => {
  const positionals = positionalArgs(args);
  return positionals[1] ?? fallback;
};

const shouldApply = (args: readonly string[]): boolean => args.includes("--apply");

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const agentCommand = (cwd: string): string =>
  `Use the BetterFeedback setup prompts in ${cwd}/.betterfeedback/prompts. Wire the host app current user, permission adapter, scope resolver, Prisma repository, Next.js route, and UI placement. Preserve app-owned files, keep adapters fail-closed, then run betterfeedback doctor.`;

const help = (colorMode: ColorMode): string => {
  const theme = createTheme(colorMode);
  return `${theme.brand("BetterFeedback")} ${theme.dim(`v${version}`)}

App-native feedback infrastructure for AI-shipped apps.

${theme.heading("Usage:")}
  betterfeedback [command] [directory] [options]

${theme.heading("Commands:")}
  init       Generate app-owned BetterFeedback files
  doctor     Check install health and production readiness
  status     Show manifest and generated-file status
  upgrade    Preview additive upgrades without overwriting app-owned files
  uninstall  Preview uninstall cleanup without deleting app-owned files
  version    Print the CLI version

${theme.heading("Options:")}
  --color       force colored output
  --no-color    disable colored output, also respects NO_COLOR
  --json        print machine-readable output for agents and CI
  -h, --help    show this help

${theme.heading("Examples:")}
  bunx betterfeedback@latest init
  bunx betterfeedback@latest doctor ./apps/web
  bunx betterfeedback@latest doctor --no-color
`;
};

const renderDoctor = (cwd: string, colorMode: ColorMode): string => {
  const theme = createTheme(colorMode);
  const checks = runDoctorChecks(cwd);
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
  agentCommand(cwd)
])}
`;
};

const runDoctor = (
  cwd: string,
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const checks = runDoctorChecks(cwd);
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

const runInit = (
  cwd: string,
  colorMode: ColorMode,
  asJson: boolean
): { exitCode: number; stdout: string } => {
  const result = writeInitialManifest({ cwd });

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
        manifest: result.manifest,
        next: [
          "Open .betterfeedback/prompts/ with your coding agent.",
          "Wire app-owned adapters in betterfeedback/.",
          "Run betterfeedback doctor."
        ]
      })
    };
  }

  const theme = createTheme(colorMode);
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

const renderStatus = (cwd: string, colorMode: ColorMode): { exitCode: number; stdout: string } => {
  const theme = createTheme(colorMode);
  const result = readManifest(cwd);

  if (!result.ok) {
    const reason = result.reason === "missing" ? "manifest not found" : "manifest invalid";
    const detail = result.reason === "invalid" ? `\n${theme.dim(result.detail)}` : "";
    return {
      exitCode: result.reason === "missing" ? 0 : 1,
      stdout: `${theme.brand("BetterFeedback Status")} ${theme.dim(`v${version}`)}

${theme.warning("!")} ${reason}
${detail}
`
    };
  }

  const manifest = result.manifest;
  return {
    exitCode: 0,
    stdout: `${theme.brand("BetterFeedback Status")} ${theme.dim(`v${version}`)}

${theme.heading("Manifest:")} ${result.path}
${renderBox("Ownership", [
  `${renderPill(theme, "mode", manifest.mode)}   ${renderPill(theme, "schema", manifest.schemaPrefix)}`,
  `${renderPill(theme, "features", manifest.features.length)}   ${renderPill(theme, "prompts", manifest.prompts.length)}   ${renderPill(theme, "files", manifest.generatedFiles.length)}`,
  "Generated files are app-owned after init."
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

      if (result.reason === "invalid") {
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
        manifest: result.manifest,
        summary: {
          mode: result.manifest.mode,
          schemaPrefix: result.manifest.schemaPrefix,
          features: result.manifest.features.length,
          prompts: result.manifest.prompts.length,
          generatedFiles: result.manifest.generatedFiles.length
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
        : "BetterFeedback manifest is invalid";
    const detail = result.reason === "invalid-manifest" && result.detail ? `\n${theme.dim(result.detail)}` : "";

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
        manifestUpdated: result.manifestUpdated,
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
  manifestLine
])}

${theme.heading(result.applied ? "Created:" : "Would create:")}
${additionLines}

${theme.heading("Edited generated files:")}
${editedLines}

${theme.heading("Next:")} ${result.applied ? `Run ${theme.info("betterfeedback doctor")} and review the diff.` : `Run ${theme.info("betterfeedback upgrade --apply")} to create only missing files.`}

${renderBox("Agent handoff", [
  result.applied
    ? "Review created files, wire any new app glue, then rerun doctor."
    : result.edited.length
    ? "Review edited app-owned files before applying additive changes."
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
        : "BetterFeedback manifest is invalid";
    const detail = result.reason === "invalid-manifest" && result.detail ? `\n${theme.dim(result.detail)}` : "";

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
  "Review this inventory before deleting app-owned code."
])}

${theme.heading("Tracked files:")}
${fileLines}

${theme.heading("Manual cleanup:")}
${manualLines}

${renderBox("Agent handoff", [
  "Use this uninstall plan to prepare a reviewed diff. Do not delete database tables without export or backup approval.",
  agentCommand(cwd)
])}
`
  };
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
    return runInit(targetCwd(args, cwd), colorMode, asJson);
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
