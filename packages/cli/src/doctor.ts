import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readManifest } from "./manifest";
import type { CheckResult } from "./render";

type PackageJson = {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  workspaces?: unknown;
};

const readPackageJson = (cwd: string): PackageJson | null => {
  const path = join(cwd, "package.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
};

const hasDependency = (pkg: PackageJson, name: string): boolean =>
  Boolean(pkg.dependencies?.[name] || pkg.devDependencies?.[name]);

const readIfExists = (cwd: string, path: string): string | null => {
  const absolutePath = join(cwd, path);
  if (!existsSync(absolutePath)) return null;
  return readFileSync(absolutePath, "utf8");
};

const checkFileContains = (
  cwd: string,
  path: string,
  label: string,
  needle: string,
  passMessage: string,
  missingMessage: string,
  fix: string
): CheckResult => {
  const body = readIfExists(cwd, path);

  if (!body) {
    return {
      status: "fail",
      label,
      message: missingMessage,
      detail: path,
      fix
    };
  }

  if (!body.includes(needle)) {
    return {
      status: "warn",
      label,
      message: missingMessage,
      detail: path,
      fix
    };
  }

  return {
    status: "pass",
    label,
    message: passMessage
  };
};

const checkStub = (
  cwd: string,
  path: string,
  label: string,
  stubNeedle: string,
  wiredMessage: string,
  stubMessage: string,
  fix: string
): CheckResult => {
  const body = readIfExists(cwd, path);

  if (!body) {
    return {
      status: "fail",
      label,
      message: "required generated file is missing",
      detail: path,
      fix: "Restore the missing file or rerun betterfeedback init and review the diff."
    };
  }

  if (body.includes(stubNeedle)) {
    return {
      status: "warn",
      label,
      message: stubMessage,
      detail: path,
      fix
    };
  }

  return {
    status: "pass",
    label,
    message: wiredMessage
  };
};

export const runDoctorChecks = (cwd: string): CheckResult[] => {
  const pkg = readPackageJson(cwd);

  if (!pkg) {
    return [
      {
        status: "fail",
        label: "Project",
        message: "No package.json found",
        detail: cwd,
        fix: "Run BetterFeedback from a JavaScript/TypeScript app root."
      }
    ];
  }

  const workspaceCheck: CheckResult = pkg.workspaces
    ? {
        status: "pass",
        label: "Workspace",
        message: "workspace config detected"
      }
    : {
        status: "warn",
        label: "Workspace",
        message: "no workspace config detected",
        detail: "Single-package apps are supported; monorepos get richer detection later."
      };

  const typescriptCheck: CheckResult = hasDependency(pkg, "typescript")
    ? {
        status: "pass",
        label: "TypeScript",
        message: "TypeScript dependency detected"
      }
    : {
        status: "warn",
        label: "TypeScript",
        message: "TypeScript dependency not detected",
        fix: "Add TypeScript before generating typed BetterFeedback adapters."
      };

  const checks: CheckResult[] = [
    {
      status: "pass",
      label: "Project",
      message: "package.json found"
    },
    workspaceCheck,
    typescriptCheck,
    {
      status: hasDependency(pkg, "effect") ? "pass" : "warn",
      label: "Effect",
      message: hasDependency(pkg, "effect") ? "Effect dependency detected" : "Effect dependency not detected",
      detail: "BetterFeedback uses Effect internally; host apps do not need Effect for plain async adapters."
    }
  ];

  const manifest = readManifest(cwd);

  if (manifest.ok) {
    checks.push({
      status: "pass",
      label: "Manifest",
      message: ".betterfeedback/manifest.json is valid",
      detail: `mode: ${manifest.manifest.mode}, schema prefix: ${manifest.manifest.schemaPrefix}`
    });

    const missingGeneratedFiles = manifest.manifest.generatedFiles
      .filter((file) => !existsSync(join(cwd, file.path)))
      .map((file) => file.path);

    if (missingGeneratedFiles.length === 0) {
      checks.push({
        status: "pass",
        label: "Generated files",
        message: `${manifest.manifest.generatedFiles.length} tracked file${manifest.manifest.generatedFiles.length === 1 ? "" : "s"} present`
      });
    } else {
      checks.push({
        status: "fail",
        label: "Generated files",
        message: `${missingGeneratedFiles.length} tracked file${missingGeneratedFiles.length === 1 ? "" : "s"} missing`,
        detail: missingGeneratedFiles.join(", "),
        fix: "Restore the missing app-owned files or rerun betterfeedback init and review the diff."
      });
    }

    checks.push(
      checkStub(
        cwd,
        "betterfeedback/current-user.ts",
        "Current user",
        "return null",
        "current-user adapter appears customized",
        "current-user adapter is still the generated stub",
        "Wire this file to the host app auth/session lookup."
      ),
      checkStub(
        cwd,
        "betterfeedback/permissions.ts",
        "Permissions",
        "BetterFeedback permissions are not wired yet",
        "permission adapter appears customized",
        "permission adapter is still fail-closed",
        "Wire capability checks for board.view, feedback.create, feedback.vote, and feedback.comment."
      ),
      checkStub(
        cwd,
        "betterfeedback/repository.ts",
        "Repository",
        "BetterFeedback repository is not wired yet",
        "repository adapter appears customized",
        "repository adapter is still the generated stub",
        "Replace the stub with createPrismaBetterFeedbackRepository(prisma)."
      ),
      checkFileContains(
        cwd,
        "betterfeedback/route-handlers.ts",
        "Route handlers",
        "createBetterFeedbackRouteHandlers",
        "route handler glue is present",
        "route handler glue is missing or edited away",
        "Restore createBetterFeedbackRouteHandlers wiring or rerun init and review the diff."
      ),
      checkFileContains(
        cwd,
        "betterfeedback/components/feedback-widget.tsx",
        "Feedback UI",
        "BetterFeedbackWidget",
        "feedback widget wrapper is present",
        "feedback widget wrapper is missing or edited away",
        "Restore the app-owned widget wrapper or render an equivalent component."
      ),
      checkFileContains(
        cwd,
        ".betterfeedback/prisma/schema.prisma",
        "Prisma schema",
        `@@map("${manifest.manifest.schemaPrefix}feedback")`,
        "Prisma schema artifact uses manifest prefix",
        "Prisma schema artifact does not match manifest prefix",
        "Regenerate or update the schema artifact before running migrations."
      ),
      checkFileContains(
        cwd,
        ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
        "Migration",
        `CREATE TABLE "${manifest.manifest.schemaPrefix}feedback"`,
        "Postgres migration artifact uses manifest prefix",
        "Postgres migration artifact does not match manifest prefix",
        "Review or regenerate the migration artifact before applying it."
      )
    );
  } else if (manifest.reason === "invalid") {
    checks.push({
      status: "fail",
      label: "Manifest",
      message: ".betterfeedback/manifest.json is invalid",
      detail: manifest.detail,
      fix: "Run betterfeedback init after backing up local BetterFeedback files."
    });
  } else {
    checks.push({
      status: "warn",
      label: "Manifest",
      message: "BetterFeedback manifest not found",
      fix: "Run betterfeedback init."
    });
  }

  return checks;
};
