import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { expect, test } from "bun:test";
import { runDoctorChecks } from "./doctor";
import { writeInitialManifest } from "./manifest";

const shadcnButtonSource =
  'import type { ComponentProps } from "react";\nexport const Button = ({ variant, size, className, ...props }: { variant?: string; size?: string } & ComponentProps<"button">) => null;';
const shadcnBadgeSource =
  'import type { ComponentProps } from "react";\nexport const Badge = ({ variant, className, ...props }: { variant?: string } & ComponentProps<"span">) => null;';
const shadcnInputSource =
  'import type { ComponentProps } from "react";\nexport const Input = ({ className, ...props }: ComponentProps<"input">) => null;';
const shadcnTextareaSource =
  'import type { ComponentProps } from "react";\nexport const Textarea = ({ className, ...props }: ComponentProps<"textarea">) => null;';
const shadcnCardSource = [
  'import type { ComponentProps } from "react";',
  'export const Card = ({ className, ...props }: ComponentProps<"div">) => null;',
  'export const CardHeader = ({ className, ...props }: ComponentProps<"div">) => null;',
  'export const CardTitle = ({ className, ...props }: ComponentProps<"div">) => null;',
  'export const CardDescription = ({ className, ...props }: ComponentProps<"div">) => null;',
  'export const CardContent = ({ className, ...props }: ComponentProps<"div">) => null;'
].join("\n");

const writeRootShadcn = (cwd: string) => {
  mkdirSync(join(cwd, "components/ui"), { recursive: true });
  mkdirSync(join(cwd, "lib"), { recursive: true });
  mkdirSync(join(cwd, "app"), { recursive: true });
  writeFileSync(join(cwd, "components/ui/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "components/ui/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "components/ui/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "components/ui/input.tsx"), shadcnInputSource);
  writeFileSync(join(cwd, "components/ui/textarea.tsx"), shadcnTextareaSource);
  writeFileSync(join(cwd, "lib/utils.ts"), "export const cn = (...values: string[]) => values.join(' ');");
  writeFileSync(join(cwd, "app/layout.tsx"), "export default function Layout() { return null; }");
  writeFileSync(join(cwd, "app/globals.css"), "@theme { --radius: 0.5rem; }");
  writeFileSync(
    join(cwd, "components.json"),
    JSON.stringify({
      style: "new-york",
      iconLibrary: "lucide",
      tailwind: {
        css: "app/globals.css",
        cssVariables: true
      },
      aliases: {
        ui: "@/components/ui",
        components: "@/components",
        utils: "@/lib/utils"
      }
    })
  );
};

const betterFeedbackTypePaths = {
  "@betterfeedback/core": ["../packages/core/dist/index.d.mts"],
  "@betterfeedback/http": ["../packages/http/dist/index.d.mts"],
  "@betterfeedback/next": ["../packages/next/dist/index.d.mts"],
  "@betterfeedback/prisma": ["../packages/prisma/dist/index.d.mts"],
  "@betterfeedback/react": ["../packages/react/dist/index.d.mts"]
};

const reactTypePaths = {
  react: ["../packages/react/node_modules/@types/react/index.d.ts"],
  "react/jsx-runtime": ["../packages/react/node_modules/@types/react/jsx-runtime.d.ts"]
};

const typecheckedCompilerOptions = (paths: Record<string, string[]> = betterFeedbackTypePaths) => ({
  strict: true,
  target: "ES2022",
  lib: ["ES2022", "DOM"],
  module: "ESNext",
  moduleResolution: "bundler",
  jsx: "react-jsx",
  types: ["bun"],
  allowSyntheticDefaultImports: true,
  esModuleInterop: true,
  baseUrl: ".",
  paths: {
    ...paths,
    ...reactTypePaths
  }
});

const createTypecheckedProject = (
  options: { betterFeedbackPaths?: boolean; typescriptDependency?: boolean } = {}
) => {
  const { betterFeedbackPaths = true, typescriptDependency = true } = options;
  const cwd = mkdtempSync(join(process.cwd(), ".tmp-betterfeedback-doctor-"));
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      dependencies: {
        "@betterfeedback/core": "workspace:*",
        "@betterfeedback/http": "workspace:*",
        "@betterfeedback/next": "workspace:*",
        "@betterfeedback/prisma": "workspace:*",
        "@betterfeedback/react": "workspace:*",
        react: "^19.2.1",
        ...(typescriptDependency ? { typescript: "^5.9.3" } : {})
      },
      devDependencies: {
        "@types/bun": "^1.3.4",
        "@types/react": "^19.2.7"
      }
    })
  );
  writeFileSync(
    join(cwd, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: typecheckedCompilerOptions(betterFeedbackPaths ? betterFeedbackTypePaths : {})
    })
  );

  return cwd;
};

const writeBetterFeedbackPackageDeclarations = (cwd: string) => {
  const packageNames = ["core", "http", "next", "prisma", "react"];

  for (const packageName of packageNames) {
    const name = `@betterfeedback/${packageName}`;
    const packageDir = join(cwd, "node_modules", "@betterfeedback", packageName);
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      join(packageDir, "package.json"),
      JSON.stringify({
        name,
        exports: {
          ".": {
            types: relative(packageDir, join(process.cwd(), "packages", packageName, "dist/index.d.mts")).replaceAll("\\", "/")
          }
        }
      })
    );
  }
};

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
  expect(checks).toContainEqual({
    status: "pass",
    label: "Workspace",
    message: "single-package app detected",
    detail: "No workspace config found; BetterFeedback supports single-package apps."
  });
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

test("passes generated TypeScript check when manifest-tracked files compile", () => {
  const cwd = createTypecheckedProject();

  try {
    writeInitialManifest({ cwd });

    expect(runDoctorChecks(cwd)).toContainEqual({
      status: "pass",
      label: "Generated TypeScript",
      message: "manifest-tracked TypeScript files compile"
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("passes generated TypeScript check through package declaration resolution", () => {
  const cwd = createTypecheckedProject({ betterFeedbackPaths: false });

  try {
    writeBetterFeedbackPackageDeclarations(cwd);
    writeInitialManifest({ cwd });

    expect(runDoctorChecks(cwd)).toContainEqual({
      status: "pass",
      label: "Generated TypeScript",
      message: "manifest-tracked TypeScript files compile"
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("passes generated TypeScript check from a relative cwd", () => {
  const cwd = createTypecheckedProject();

  try {
    writeInitialManifest({ cwd });

    expect(runDoctorChecks(relative(process.cwd(), cwd))).toContainEqual({
      status: "pass",
      label: "Generated TypeScript",
      message: "manifest-tracked TypeScript files compile"
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("passes generated TypeScript check with hoisted TypeScript", () => {
  const cwd = createTypecheckedProject({ typescriptDependency: false });

  try {
    writeInitialManifest({ cwd });

    const checks = runDoctorChecks(cwd);
    expect(checks).toContainEqual(expect.objectContaining({
      status: "pass",
      label: "TypeScript",
      message: "TypeScript install detected"
    }));
    expect(checks).toContainEqual({
      status: "pass",
      label: "Generated TypeScript",
      message: "manifest-tracked TypeScript files compile"
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("passes generated TypeScript check with inherited aliases and ambient declarations", () => {
  const cwd = createTypecheckedProject({ betterFeedbackPaths: false });

  try {
    writeRootShadcn(cwd);
    writeFileSync(
      join(cwd, "tsconfig.base.json"),
      JSON.stringify({
        compilerOptions: typecheckedCompilerOptions({
          ...betterFeedbackTypePaths,
          "@/*": ["./*"]
        })
      })
    );
    writeFileSync(
      join(cwd, "tsconfig.json"),
      JSON.stringify({
        extends: "./tsconfig.base.json"
      })
    );
    writeFileSync(
      join(cwd, "global.d.ts"),
      `declare global {
  type BetterFeedbackHostUserId = string;
}
export {};
`
    );
    writeInitialManifest({ cwd });

    const currentUserPath = join(cwd, "betterfeedback/current-user.ts");
    const currentUserSource = readFileSync(currentUserPath, "utf8");
    writeFileSync(currentUserPath, `${currentUserSource}\ntype AmbientSmoke = BetterFeedbackHostUserId;\n`);

    expect(runDoctorChecks(cwd)).toContainEqual({
      status: "pass",
      label: "Generated TypeScript",
      message: "manifest-tracked TypeScript files compile"
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("passes generated TypeScript check with inherited aliases when showConfig has no host inputs", () => {
  const cwd = createTypecheckedProject({ betterFeedbackPaths: false });

  try {
    writeFileSync(
      join(cwd, "tsconfig.base.json"),
      JSON.stringify({
        compilerOptions: typecheckedCompilerOptions(betterFeedbackTypePaths)
      })
    );
    writeFileSync(
      join(cwd, "tsconfig.json"),
      JSON.stringify({
        extends: "./tsconfig.base.json",
        include: ["src/**/*.ts"]
      })
    );
    writeInitialManifest({ cwd });

    expect(runDoctorChecks(cwd)).toContainEqual({
      status: "pass",
      label: "Generated TypeScript",
      message: "manifest-tracked TypeScript files compile"
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("passes generated TypeScript check with JSONC tsconfig comments and trailing commas", () => {
  const cwd = createTypecheckedProject();

  try {
    writeFileSync(
      join(cwd, "tsconfig.json"),
      `{
  // Host apps commonly keep JSONC comments and trailing commas in tsconfig.
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "lib": ["ES2022", "DOM",],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["bun",],
    "allowSyntheticDefaultImports": true,
    "esModuleInterop": true,
    "baseUrl": ".",
    "paths": {
      "@betterfeedback/core": ["../packages/core/dist/index.d.mts",],
      "@betterfeedback/http": ["../packages/http/dist/index.d.mts",],
      "@betterfeedback/next": ["../packages/next/dist/index.d.mts",],
      "@betterfeedback/prisma": ["../packages/prisma/dist/index.d.mts",],
      "@betterfeedback/react": ["../packages/react/dist/index.d.mts",],
      "react": ["../packages/react/node_modules/@types/react/index.d.ts",],
      "react/jsx-runtime": ["../packages/react/node_modules/@types/react/jsx-runtime.d.ts",],
    },
  },
}
`
    );
    writeInitialManifest({ cwd });

    expect(runDoctorChecks(cwd)).toContainEqual({
      status: "pass",
      label: "Generated TypeScript",
      message: "manifest-tracked TypeScript files compile"
    });
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("fails generated TypeScript check when generated files drift from package types", () => {
  const cwd = createTypecheckedProject();

  try {
    writeInitialManifest({ cwd });
    const repositoryPath = join(cwd, "betterfeedback/repository.ts");
    const repositorySource = readFileSync(repositoryPath, "utf8");
    writeFileSync(
      repositoryPath,
      repositorySource.replace(
        `  async listVotes() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
`,
        ""
      )
    );

    const checks = runDoctorChecks(cwd);
    const generatedTypeScript = checks.find((check) => check.label === "Generated TypeScript");

    expect(generatedTypeScript).toEqual(
      expect.objectContaining({
        status: "fail",
        label: "Generated TypeScript",
        message: "manifest-tracked TypeScript files do not compile"
      })
    );
    expect(generatedTypeScript?.detail).toContain("listVotes");
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}, 20000);

test("warns when generated setup glue is still stubbed", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "Effect",
    message: "Effect is internal to BetterFeedback",
    detail: "BetterFeedback uses Effect internally; host apps do not need Effect for plain async adapters."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Packages",
    message: "BetterFeedback package dependencies are missing",
    detail: "@betterfeedback/core, @betterfeedback/http, @betterfeedback/next, @betterfeedback/prisma, @betterfeedback/react",
    fix: "Run: bun add @betterfeedback/core @betterfeedback/http @betterfeedback/next @betterfeedback/prisma @betterfeedback/react"
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "shadcn UI",
    message: "components.json not found",
    detail:
      "BetterFeedback will use the Godmode fallback widget until local shadcn primitives are wired. Godmode is Luminar: /Users/ace/personal/godmode is the canonical fallback UI source of truth.",
    fix: "Add shadcn/ui or adapt betterfeedback/components/feedback-widget.tsx to your existing component system."
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "UI profile",
    message: "fallback UI profile metadata is current",
    detail: "components-json-missing"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Native UI fit",
    message: "generated UI uses local fallback primitives",
    detail:
      "fallback files: betterfeedback/lib/utils.ts, betterfeedback/components/ui/godmode-ui.module.css, betterfeedback/components/ui/button.tsx, betterfeedback/components/ui/badge.tsx, betterfeedback/components/ui/card.tsx, betterfeedback/components/ui/input.tsx, betterfeedback/components/ui/textarea.tsx, betterfeedback/components/ui/select.tsx"
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Next route",
    message: "No Next.js app detected for App Router mounting",
    detail: "Next package or next.config.* not found in root/workspace packages",
    fix: "Use .betterfeedback/prompts/route-handler.md to wire the host framework route, or run setup in a Next.js App Router app.",
    promptPath: ".betterfeedback/prompts/route-handler.md"
  });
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
    status: "pass",
    label: "Scope",
    message: "single-scope mode does not require a scope resolver",
    detail: "Scoped installs must replace betterfeedback/scope.ts with a host-owned resolver."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Rate limits",
    message: "rate-limit adapter is still permissive",
    detail: "betterfeedback/rate-limit.ts",
    fix: "Wire host-owned rate limits for feedback.create, feedback.vote, feedback.comment, and attachment.upload."
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Attachments",
    message: "attachments are disabled",
    detail: "Enable both storage and attachments validation in betterfeedback/storage.ts when uploads are needed."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Notifications",
    message: "notification adapter is still disabled",
    detail: "betterfeedback/notifications.ts",
    fix: "Wire createResendNotificationAdapter(...) or your host app notification pipeline, or export notificationsDisabled = true when email is intentionally off."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Repository",
    message: "repository adapter is still the generated stub",
    detail: "betterfeedback/repository.ts",
    fix: "Replace the stub with createPrismaBetterFeedbackRepository(prisma)."
  });
});

test("passes native UI profile fit when generated imports match host shadcn", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeRootShadcn(cwd);
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "UI profile",
    message: "native UI profile metadata is current",
    detail: "components.json"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Native UI fit",
    message: "generated UI imports selected native primitives",
    detail:
      "fallback files: betterfeedback/lib/utils.ts, betterfeedback/components/ui/godmode-ui.module.css, betterfeedback/components/ui/select.tsx"
  });
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    'import { Button } from "@/components/ui/button";'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/kanban-board.tsx"), "utf8")).toContain(
    'import { Button } from "@/components/ui/button";'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    'import { Button } from "@/components/ui/button";'
  );
});

test("warns when UI profile fingerprints are stale", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeRootShadcn(cwd);
  writeInitialManifest({ cwd });
  writeFileSync(join(cwd, "components/ui/button.tsx"), "export const Button = () => 'changed';");

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual(
    expect.objectContaining({
      status: "warn",
      label: "UI profile",
      message: "UI profile metadata is stale",
      detail: "components/ui/button.tsx"
    })
  );
});

test("fails scoped installs that still use the generated null scope resolver", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd, mode: "scoped" });

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Scope",
    message: "scoped mode still uses the generated null resolver",
    detail: "betterfeedback/scope.ts",
    fix: "Return the active organization, workspace, project, team, product, environment, or custom scope from resolveScope."
  });
});

test("passes customized scoped resolver setup", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd, mode: "scoped" });
  writeFileSync(
    join(cwd, "betterfeedback/scope.ts"),
    `import type { ScopeResolver } from "@betterfeedback/core";
export const resolveScope: ScopeResolver = async (ctx) => ({
  type: "workspace",
  id: ctx.headers instanceof Headers ? ctx.headers.get("x-workspace-id") ?? "workspace_default" : "workspace_default"
});
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Scope",
    message: "scoped mode resolver appears customized"
  });
});

test("fails when the scope resolver is not wired into config", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: can
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Scope",
    message: "scope resolver is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import resolveScope from betterfeedback/scope.ts and pass it to betterFeedbackConfig."
  });
});

test("fails when a customized permission adapter is not wired into config", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/permissions.ts"),
    `import type { PermissionAdapter } from "@betterfeedback/core";
const allowedActions = new Set([
  "board.view",
  "feedback.create",
  "feedback.view",
  "feedback.vote",
  "feedback.comment",
  "feedback.moderate",
  "feedback.merge",
  "feedback.delete",
  "comment.moderate",
  "attachment.upload",
  "attachment.read",
  "attachment.delete",
  "notification.manage",
  "export.run",
  "import.run",
  "settings.manage"
]);
export const can: PermissionAdapter = async (_user, action) =>
  allowedActions.has(action) ? { allow: true } : { allow: false, reason: "not-configured" };
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Permissions",
    message: "permission adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import can from betterfeedback/permissions.ts and pass permissions: can to betterFeedbackConfig."
  });
});

test("fails when permission config property is present but does not reference the adapter", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/permissions.ts"),
    `import type { PermissionAdapter } from "@betterfeedback/core";
const allowedActions = new Set([
  "board.view",
  "feedback.create",
  "feedback.view",
  "feedback.vote",
  "feedback.comment",
  "feedback.moderate",
  "feedback.merge",
  "feedback.delete",
  "comment.moderate",
  "attachment.upload",
  "attachment.read",
  "attachment.delete",
  "notification.manage",
  "export.run",
  "import.run",
  "settings.manage"
]);
export const can: PermissionAdapter = async (_user, action) =>
  allowedActions.has(action) ? { allow: true } : { allow: false, reason: "not-configured" };
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: undefined,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Permissions",
    message: "permission adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import can from betterfeedback/permissions.ts and pass permissions: can to betterFeedbackConfig."
  });
});

test("warns when a customized permission adapter omits current actions", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/permissions.ts"),
    `import type { PermissionAdapter } from "@betterfeedback/core";
export const can: PermissionAdapter = async (_user, action) => {
  // import.run
  if (action === "board.view" || action === "feedback.create") return { allow: true };
  return { allow: false, reason: "not-configured" };
};
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Permissions",
    message: "permission adapter may be missing BetterFeedback actions",
    detail:
      "feedback.view, feedback.vote, feedback.comment, feedback.moderate, feedback.merge, feedback.delete, comment.moderate, attachment.upload, attachment.read, attachment.delete, notification.manage, export.run, import.run, settings.manage",
    fix: "Update betterfeedback/permissions.ts to explicitly allow or deny every current BetterFeedback action."
  });
});

test("warns when Prisma execution setup is missing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "warn",
    label: "Prisma CLI",
    message: "Prisma CLI dependency not detected",
    fix: "Run: bun add -d prisma"
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Prisma config",
    message: "Prisma config file not found",
    detail: "prisma.config.ts, prisma.config.mts, prisma.config.cts, prisma.config.js",
    fix: "Add prisma.config.ts pointing at prisma/schema.prisma and the app's DATABASE_URL."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Host Prisma schema",
    message: "host Prisma schema not found",
    detail: "prisma/schema.prisma",
    fix: "Merge .betterfeedback/prisma/schema.prisma into the host Prisma schema before running migrations."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Database scripts",
    message: "Prisma setup scripts are missing",
    detail: "db:validate, db:migrate",
    fix: 'Add package.json scripts: "db:validate": "bun prisma validate", "db:migrate": "bun prisma migrate deploy"'
  });
});

test("uses detected package manager commands in dependency fixes", () => {
  const pnpmCwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(
    join(pnpmCwd, "package.json"),
    JSON.stringify({ packageManager: "pnpm@10.24.0", dependencies: { typescript: "^5.9.3" } })
  );
  writeInitialManifest({ cwd: pnpmCwd });

  const pnpmChecks = runDoctorChecks(pnpmCwd);

  expect(pnpmChecks).toContainEqual({
    status: "warn",
    label: "Packages",
    message: "BetterFeedback package dependencies are missing",
    detail: "@betterfeedback/core, @betterfeedback/http, @betterfeedback/next, @betterfeedback/prisma, @betterfeedback/react",
    fix: "Run: pnpm add @betterfeedback/core @betterfeedback/http @betterfeedback/next @betterfeedback/prisma @betterfeedback/react"
  });
  expect(pnpmChecks).toContainEqual({
    status: "warn",
    label: "Prisma CLI",
    message: "Prisma CLI dependency not detected",
    fix: "Run: pnpm add -D prisma"
  });

  const npmCwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(npmCwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeFileSync(join(npmCwd, "package-lock.json"), "{}");
  writeInitialManifest({ cwd: npmCwd });

  const npmChecks = runDoctorChecks(npmCwd);

  expect(npmChecks).toContainEqual({
    status: "warn",
    label: "Packages",
    message: "BetterFeedback package dependencies are missing",
    detail: "@betterfeedback/core, @betterfeedback/http, @betterfeedback/next, @betterfeedback/prisma, @betterfeedback/react",
    fix: "Run: npm i @betterfeedback/core @betterfeedback/http @betterfeedback/next @betterfeedback/prisma @betterfeedback/react"
  });
  expect(npmChecks).toContainEqual({
    status: "warn",
    label: "Prisma CLI",
    message: "Prisma CLI dependency not detected",
    fix: "Run: npm i -D prisma"
  });

  const yarnCwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(
    join(yarnCwd, "package.json"),
    JSON.stringify({
      devEngines: { packageManager: { name: "yarn", version: "4.12.0" } },
      dependencies: { typescript: "^5.9.3" }
    })
  );
  writeInitialManifest({ cwd: yarnCwd });

  expect(runDoctorChecks(yarnCwd)).toContainEqual({
    status: "warn",
    label: "Prisma CLI",
    message: "Prisma CLI dependency not detected",
    fix: "Run: yarn add -D prisma"
  });
});

test("passes when Prisma execution setup is present", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      scripts: {
        "db:validate": "bun prisma validate",
        "db:migrate": "bun prisma migrate deploy"
      },
      dependencies: { typescript: "^5.9.3" },
      devDependencies: { prisma: "^7.8.0" }
    })
  );
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "prisma.config.ts"),
    `import { defineConfig, env } from "prisma/config";
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: env("DATABASE_URL") }
});
`
  );
  mkdirSync(join(cwd, "prisma"), { recursive: true });
  writeFileSync(join(cwd, "prisma/schema.prisma"), `model BetterFeedbackFeedback {
  id String @id
  @@map("betterfeedback_feedback")
}
`);

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "Prisma CLI",
    message: "Prisma CLI dependency detected"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Prisma config",
    message: "Prisma config points at schema and DATABASE_URL",
    detail: "prisma.config.ts"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Host Prisma schema",
    message: "BetterFeedback models detected in host Prisma schema",
    detail: "prisma/schema.prisma"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Database scripts",
    message: "Prisma validation and migration scripts detected",
    detail: "db:validate, db:migrate"
  });
});

test("detects workspace package-local Prisma and shadcn setup", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      workspaces: ["packages/*"],
      dependencies: {
        typescript: "^5.9.3",
        "@betterfeedback/core": "^0.0.0"
      }
    })
  );
  mkdirSync(join(cwd, "packages/backend/prisma"), { recursive: true });
  mkdirSync(join(cwd, "packages/extension/components/ui"), { recursive: true });
  mkdirSync(join(cwd, "packages/extension/lib"), { recursive: true });
  writeFileSync(
    join(cwd, "packages/backend/package.json"),
    JSON.stringify({
      name: "@app/backend",
      scripts: {
        "db:validate": "bun prisma validate",
        "db:migrate": "bun prisma migrate deploy"
      },
      dependencies: {
        "@betterfeedback/http": "^0.0.0",
        "@betterfeedback/prisma": "^0.0.0",
        prisma: "^7.8.0"
      }
    })
  );
  writeFileSync(
    join(cwd, "packages/extension/package.json"),
    JSON.stringify({
      name: "@app/extension",
      dependencies: {
        "@betterfeedback/next": "^0.0.0",
        "@betterfeedback/react": "^0.0.0"
      }
    })
  );
  writeFileSync(
    join(cwd, "packages/backend/prisma.config.ts"),
    `import { defineConfig, env } from "prisma/config";
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: env("DATABASE_URL") }
});
`
  );
  writeFileSync(join(cwd, "packages/backend/prisma/schema.prisma"), `model BetterFeedbackFeedback {
  id String @id
  @@map("betterfeedback_feedback")
}
`);
  writeFileSync(
    join(cwd, "packages/extension/components.json"),
    JSON.stringify({
      style: "new-york",
      iconLibrary: "lucide",
      tailwind: { css: "src/styles.css", cssVariables: true },
      aliases: {
        ui: "@/components/ui",
        components: "@/components",
        utils: "@/lib/utils"
      }
    })
  );
  writeFileSync(
    join(cwd, "packages/extension/tsconfig.json"),
    JSON.stringify({ compilerOptions: { baseUrl: "." } })
  );
  writeFileSync(join(cwd, "packages/extension/components/ui/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "packages/extension/components/ui/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "packages/extension/components/ui/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "packages/extension/lib/utils.ts"), "export const cn = (...values: string[]) => values.join(' ');");
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "Packages",
    message: "BetterFeedback package dependencies detected",
    detail:
      "@betterfeedback/core, @betterfeedback/http, @betterfeedback/next, @betterfeedback/prisma, @betterfeedback/react across ., packages/extension, packages/backend"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn UI",
    message: "components.json detected",
    detail: "packages/extension/components.json; style: new-york"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn primitives",
    message: "local Button Card Badge and cn files detected"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Prisma CLI",
    message: "Prisma CLI dependency detected",
    detail: "packages/backend"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Prisma config",
    message: "Prisma config points at schema and DATABASE_URL",
    detail: "packages/backend/prisma.config.ts"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Host Prisma schema",
    message: "BetterFeedback models detected in host Prisma schema",
    detail: "packages/backend/prisma/schema.prisma"
  });
});

test("passes when BetterFeedback package dependencies are installed", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      dependencies: {
        typescript: "^5.9.3",
        "@betterfeedback/core": "^0.0.0",
        "@betterfeedback/http": "^0.0.0",
        "@betterfeedback/next": "^0.0.0",
        "@betterfeedback/prisma": "^0.0.0",
        "@betterfeedback/react": "^0.0.0"
      }
    })
  );
  writeInitialManifest({ cwd });

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Packages",
    message: "BetterFeedback package dependencies detected",
    detail: "@betterfeedback/core, @betterfeedback/http, @betterfeedback/next, @betterfeedback/prisma, @betterfeedback/react"
  });
});

test("passes when notifications are explicitly disabled", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter, NotificationRecipientAdapter } from "@betterfeedback/core";
export const notificationsDisabled = true;
export const notifications: NotificationAdapter = {
  async send() {
    return { skipped: true, reason: "notifications-disabled" };
  }
};
export const notificationRecipients: NotificationRecipientAdapter = async () => [];
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Notifications",
    message: "notifications are intentionally disabled",
    detail: "Enable createResendNotificationAdapter(...) or a host notification adapter when email is needed."
  });
});

test("warns when notifications are only disabled in comments", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter, NotificationRecipientAdapter } from "@betterfeedback/core";
// export const notificationsDisabled = true;
export const notifications: NotificationAdapter = {
  async send() {
    throw new Error("BetterFeedback notifications are not wired yet");
  }
};
export const notificationRecipients: NotificationRecipientAdapter = async () => [];
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Notifications",
    message: "notification adapter is still disabled",
    detail: "betterfeedback/notifications.ts",
    fix: "Wire createResendNotificationAdapter(...) or your host app notification pipeline, or export notificationsDisabled = true when email is intentionally off."
  });
});

test("warns when enabled notifications are missing preference filtering", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter } from "@betterfeedback/core";
export const notifications: NotificationAdapter = { async send() { return { id: "email_1" }; } };
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Notification preferences",
    message: "enabled notifications are missing preference filtering",
    detail: "betterfeedback/config.ts",
    fix: "Add notificationPreferences to betterFeedbackConfig, for example createRepositoryNotificationPreferenceAdapter(repository), before sending production email."
  });
});

test("fails when a customized notification adapter is not wired into config", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter } from "@betterfeedback/core";
export const notifications: NotificationAdapter = { async send() { return { id: "email_1" }; } };
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Notifications",
    message: "notification adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import notifications from betterfeedback/notifications.ts and pass notifications to betterFeedbackConfig."
  });
});

test("warns when notification recipients are exported but not wired into config", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter, NotificationRecipientAdapter } from "@betterfeedback/core";
export const notifications: NotificationAdapter = { async send() { return { id: "email_1" }; } };
export const notificationRecipients: NotificationRecipientAdapter = async () => [{ email: "triage@example.com" }];
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { notifications } from "./notifications";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  notifications,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Notification recipients",
    message: "notification recipient adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import notificationRecipients from betterfeedback/notifications.ts and pass notificationRecipients to betterFeedbackConfig."
  });
});

test("warns when enabled notification preferences have no signed manage route", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter } from "@betterfeedback/core";
export const notifications: NotificationAdapter = { async send() { return { id: "email_1" }; } };
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { notifications } from "./notifications";
import { can } from "./permissions";
import { repository } from "./repository";

export const notificationPreferences = async () => ({ allow: true });

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  notifications,
  notificationPreferences,
  permissions: can
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Notification preferences",
    message: "notification preference adapter appears wired",
    detail: "Recipient preferences are checked before provider delivery."
  });
  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Notification manage route",
    message: "notification preferences are wired but no signed manage route was detected",
    detail: "verifyNotificationPreferenceToken + createNotificationPreferenceInputFromToken",
    fix: "Add a host-owned unsubscribe/manage route that verifies recipient-bound tokens, applies host rate limits, and writes only the intended item or board preference."
  });
});

test("passes when enabled notifications wire preference filtering and signed manage route", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter } from "@betterfeedback/core";
export const notifications: NotificationAdapter = { async send() { return { id: "email_1" }; } };
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { notifications } from "./notifications";
import { can } from "./permissions";
import { repository } from "./repository";

export const notificationPreferences = async () => ({ allow: true });

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  notifications,
  notificationPreferences,
  permissions: can
} as const;
`
  );
  mkdirSync(join(cwd, "app/api/betterfeedback/notifications"), { recursive: true });
  writeFileSync(
    join(cwd, "app/api/betterfeedback/notifications/route.ts"),
    `import {
  createNotificationPreferenceInputFromToken,
  verifyNotificationPreferenceToken
} from "@betterfeedback/core";

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const verified = await verifyNotificationPreferenceToken(token, process.env.BETTERFEEDBACK_NOTIFICATION_SECRET ?? "");
  if (!verified.ok) return new Response("Invalid link", { status: 400 });
  const input = createNotificationPreferenceInputFromToken(verified.payload, {
    recipientId: verified.payload.recipientId,
    boardId: verified.payload.boardId,
    feedbackId: verified.payload.feedbackId
  });
  return Response.json(input);
}
`
  );

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "Notification preferences",
    message: "notification preference adapter appears wired",
    detail: "Recipient preferences are checked before provider delivery."
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Notification manage route",
    message: "signed unsubscribe/manage token handling detected",
    detail: "app/api/betterfeedback/notifications/route.ts"
  });
});

test("passes customized current-user adapters with conditional signed-out branches", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/current-user.ts"),
    `import type { CurrentUserAdapter } from "@betterfeedback/core";
export const currentUser: CurrentUserAdapter = async (ctx) => {
  if (ctx.headers instanceof Headers && ctx.headers.get("x-demo-auth") === "signed-out") {
    return null;
  }

  return { id: "user_1" };
};
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Current user",
    message: "current-user adapter appears customized"
  });
});

test("fails when a customized current-user adapter is not wired into config", () => {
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
    join(cwd, "betterfeedback/config.ts"),
    `import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Current user",
    message: "current-user adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import currentUser from betterfeedback/current-user.ts and pass currentUser to betterFeedbackConfig."
  });
});

test("passes when the Next route re-exports BetterFeedback handlers", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { next: "^16.0.0", typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  mkdirSync(join(cwd, "app/api/betterfeedback/feedback"), { recursive: true });
  writeFileSync(
    join(cwd, "app/api/betterfeedback/feedback/route.ts"),
    `export { GET, POST, PUT, PATCH, DELETE, runtime } from "@/betterfeedback/route-handlers";`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Next route",
    message: "BetterFeedback API route is mounted",
    detail: "app/api/betterfeedback/feedback/route.ts"
  });
});

test("passes when the Next route directly exports BetterFeedback handlers", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { next: "^16.0.0", typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  mkdirSync(join(cwd, "app/api/betterfeedback/feedback"), { recursive: true });
  writeFileSync(
    join(cwd, "app/api/betterfeedback/feedback/route.ts"),
    `import { createBetterFeedbackRouteHandlers } from "@/betterfeedback/route-handlers";

const handlers = createBetterFeedbackRouteHandlers();

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const runtime = "nodejs";
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Next route",
    message: "BetterFeedback API route is mounted",
    detail: "app/api/betterfeedback/feedback/route.ts"
  });
});

test("warns when the Next route is present but incomplete", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { next: "^16.0.0", typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  mkdirSync(join(cwd, "src/app/api/betterfeedback/feedback"), { recursive: true });
  writeFileSync(
    join(cwd, "src/app/api/betterfeedback/feedback/route.ts"),
    `export { GET, POST } from "@/betterfeedback/route-handlers";`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Next route",
    message: "BetterFeedback API route is missing exports",
    detail: "src/app/api/betterfeedback/feedback/route.ts: PUT, PATCH, DELETE, runtime",
    fix: "Re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers.",
    promptPath: ".betterfeedback/prompts/route-handler.md"
  });
});

test("warns when the Next route only mentions required exports in comments", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { next: "^16.0.0", typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  mkdirSync(join(cwd, "src/app/api/betterfeedback/feedback"), { recursive: true });
  writeFileSync(
    join(cwd, "src/app/api/betterfeedback/feedback/route.ts"),
    `import "@/betterfeedback/route-handlers";

// TODO: export { GET, POST, PUT, PATCH, DELETE, runtime } from "@/betterfeedback/route-handlers";
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Next route",
    message: "BetterFeedback API route is missing exports",
    detail: "src/app/api/betterfeedback/feedback/route.ts: GET, POST, PUT, PATCH, DELETE, runtime",
    fix: "Re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers.",
    promptPath: ".betterfeedback/prompts/route-handler.md"
  });
});

test("detects Godmode-shaped shadcn UI configuration", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  mkdirSync(join(cwd, "src/components/ui"), { recursive: true });
  mkdirSync(join(cwd, "src/lib"), { recursive: true });
  writeFileSync(join(cwd, "src/components/ui/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "src/components/ui/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "src/components/ui/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "src/lib/utils.ts"), "export const cn = (...inputs: string[]) => inputs.join(' ');");
  writeFileSync(
    join(cwd, "components.json"),
    JSON.stringify({
      style: "new-york",
      rsc: false,
      tsx: true,
      tailwind: {
        css: "src/styles/app.css",
        cssVariables: true
      },
      iconLibrary: "lucide",
      aliases: {
        components: "@/src/components",
        utils: "@/src/lib/utils",
        ui: "@/src/components/ui"
      }
    })
  );
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn UI",
    message: "components.json detected",
    detail: "components.json; style: new-york"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn style",
    message: "new-york style detected"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn CSS",
    message: "Tailwind CSS entry detected",
    detail: "src/styles/app.css"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn tokens",
    message: "CSS variables enabled"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn icons",
    message: "lucide icon library detected"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn aliases",
    message: "component aliases detected",
    detail: "@/src/components/ui, @/src/components, @/src/lib/utils"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "shadcn primitives",
    message: "local Button Card Badge and cn files detected"
  });
});

test("detects shadcn primitives through exact tsconfig path aliases", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  mkdirSync(join(cwd, "app/primitives"), { recursive: true });
  mkdirSync(join(cwd, "app/shared"), { recursive: true });
  writeFileSync(join(cwd, "app/primitives/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "app/primitives/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "app/primitives/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "app/shared/utils.ts"), "export const cn = (...inputs: string[]) => inputs.join(' ');");
  writeFileSync(
    join(cwd, "tsconfig.json"),
    `{
      // Doctor accepts common JSONC-style TypeScript config files.
      "compilerOptions": {
        "baseUrl": ".",
        "paths": {
          "@ui": ["app/primitives"],
          "@utils": ["app/shared/utils"],
        },
      },
    }`
  );
  writeFileSync(
    join(cwd, "components.json"),
    JSON.stringify({
      style: "new-york",
      tailwind: {
        css: "app/globals.css",
        cssVariables: true
      },
      iconLibrary: "lucide",
      aliases: {
        components: "@ui",
        utils: "@utils",
        ui: "@ui"
      }
    })
  );
  writeInitialManifest({ cwd });

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "shadcn primitives",
    message: "local Button Card Badge and cn files detected"
  });
});

test("detects shadcn primitives through wildcard tsconfig path aliases", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  mkdirSync(join(cwd, "src/design"), { recursive: true });
  mkdirSync(join(cwd, "src/lib"), { recursive: true });
  writeFileSync(join(cwd, "src/design/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "src/design/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "src/design/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "src/lib/utils.ts"), "export const cn = (...inputs: string[]) => inputs.join(' ');");
  writeFileSync(
    join(cwd, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        baseUrl: ".",
        paths: {
          "$ui/*": ["src/design/*"],
          "$lib/*": ["src/lib/*"]
        }
      }
    })
  );
  writeFileSync(
    join(cwd, "components.json"),
    JSON.stringify({
      style: "new-york",
      tailwind: {
        css: "app/globals.css",
        cssVariables: true
      },
      iconLibrary: "lucide",
      aliases: {
        components: "$ui",
        utils: "$lib/utils",
        ui: "$ui"
      }
    })
  );
  writeInitialManifest({ cwd });

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "shadcn primitives",
    message: "local Button Card Badge and cn files detected"
  });
});

test("warns when shadcn aliases point to missing primitive files", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  mkdirSync(join(cwd, "components/ui"), { recursive: true });
  mkdirSync(join(cwd, "lib"), { recursive: true });
  writeFileSync(join(cwd, "components/ui/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "lib/utils.ts"), "export const cn = (...inputs: string[]) => inputs.join(' ');");
  writeFileSync(
    join(cwd, "components.json"),
    JSON.stringify({
      style: "new-york",
      tailwind: {
        css: "app/globals.css",
        cssVariables: true
      },
      iconLibrary: "lucide",
      aliases: {
        components: "@/components",
        utils: "@/lib/utils",
        ui: "@/components/ui"
      }
    })
  );
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "warn",
    label: "shadcn primitives",
    message: "local shadcn primitive files are incomplete",
    detail: "Card: components/ui/card, Badge: components/ui/badge",
    fix: "Add the missing local shadcn primitive files or keep BetterFeedback using its generated fallback primitives."
  });
});

test("warns when shadcn config cannot prove local UI fit", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeFileSync(
    join(cwd, "components.json"),
    JSON.stringify({
      style: "default",
      tailwind: {},
      aliases: {}
    })
  );
  writeInitialManifest({ cwd });

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "warn",
    label: "shadcn style",
    message: "shadcn style is not new-york",
    detail: "default",
    fix: "BetterFeedback can still work, but compare generated UI against your local shadcn style before shipping."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "shadcn CSS",
    message: "Tailwind CSS entry is missing from components.json",
    fix: "Set tailwind.css so an agent can place BetterFeedback styles beside the app's shadcn tokens."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "shadcn tokens",
    message: "CSS variables are not enabled",
    fix: "Enable shadcn CSS variables or adapt the BetterFeedback widget to hardcoded local tokens."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "shadcn icons",
    message: "lucide icon library is not declared",
    detail: "missing iconLibrary",
    fix: "Set iconLibrary to lucide in components.json or verify generated BetterFeedback icons against your local icon set."
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "shadcn aliases",
    message: "component aliases are incomplete",
    fix: "Complete components.json aliases so generated UI can import local Button, Card, Badge, and cn utilities."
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
    label: "Moderation UI",
    message: "moderation panel wrapper is present"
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
  expect(checks).toContainEqual({
    status: "pass",
    label: "Seed",
    message: "Postgres seed artifact uses manifest prefix"
  });
});

test("fails when attachment storage is configured without validation", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { StorageAdapter } from "@betterfeedback/core";
export const storage: StorageAdapter = {
  async createUpload() { return { objectKey: "key", uploadUrl: "https://storage.test/upload" }; },
  async getDownloadUrl() { return { url: "https://storage.test/download" }; },
  async deleteObject() {}
};
export const attachments = undefined;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Attachments",
    message: "attachment setup is partial",
    detail: "storage configured without attachment validation",
    fix: "Configure both storage and attachments validation, or set both exports to undefined to keep uploads disabled."
  });
});

test("passes disabled attachments when storage is only mentioned in comments", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";
// Storage later: createUpload, getDownloadUrl, deleteObject.
export const storage: StorageAdapter | undefined = undefined;
export const attachments: AttachmentValidationConfig | undefined = undefined;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Attachments",
    message: "attachments are disabled",
    detail: "Enable both storage and attachments validation in betterfeedback/storage.ts when uploads are needed."
  });
});

test("fails when attachment validation is only mentioned in comments", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";
export const storage: StorageAdapter = {
  async createUpload() { return { objectKey: "key", uploadUrl: "https://storage.test/upload" }; },
  async getDownloadUrl() { return { url: "https://storage.test/download" }; },
  async deleteObject() {}
};
// attachments will need allowedContentTypes, maxByteSize, and maxPerFeedback.
export const attachments: AttachmentValidationConfig | undefined = undefined;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Attachments",
    message: "attachment setup is partial",
    detail: "storage configured without attachment validation",
    fix: "Configure both storage and attachments validation, or set both exports to undefined to keep uploads disabled."
  });
});

test("passes when attachment storage and validation are configured", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";
export const storage: StorageAdapter = {
  async createUpload() { return { objectKey: "key", uploadUrl: "https://storage.test/upload" }; },
  async getDownloadUrl() { return { url: "https://storage.test/download", expiresAt: new Date().toISOString() }; },
  async deleteObject() {}
};
export const attachments: AttachmentValidationConfig = {
  allowedContentTypes: ["image/png"],
  maxByteSize: 1048576,
  maxPerFeedback: 3
};
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Attachments",
    message: "attachment storage and validation appear configured"
  });
});

test("fails when configured attachments are imported but not wired into config", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";
export const storage: StorageAdapter = {
  async createUpload() { return { objectKey: "key", uploadUrl: "https://storage.test/upload" }; },
  async getDownloadUrl() { return { url: "https://storage.test/download", expiresAt: new Date().toISOString() }; },
  async deleteObject() {}
};
export const attachments: AttachmentValidationConfig = {
  allowedContentTypes: ["image/png"],
  maxByteSize: 1048576,
  maxPerFeedback: 3
};
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";
import { attachments, storage } from "./storage";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Attachments",
    message: "attachment config is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import storage and attachments from betterfeedback/storage.ts and pass both to betterFeedbackConfig."
  });
});

test("warns when attachment storage hints at public URLs", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";
export const storage: StorageAdapter = {
  async createUpload() { return { objectKey: "key", uploadUrl: "https://cdn.test/public/upload" }; },
  async getDownloadUrl() { return { url: publicUrl("key") }; },
  async deleteObject() {}
};
export const attachments: AttachmentValidationConfig = {
  allowedContentTypes: ["image/png"],
  maxByteSize: 1048576,
  maxPerFeedback: 3
};
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Attachments",
    message: "attachment storage may expose public URLs",
    detail: "betterfeedback/storage.ts",
    fix: "Use permission-gated or expiring signed URLs for private, internal, or scoped feedback attachments."
  });
});

test("fails unsafe public attachment URLs for scoped installs", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd, mode: "scoped" });
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";
export const storage: StorageAdapter = {
  async createUpload() { return { objectKey: "key", uploadUrl: "https://cdn.test/public/upload" }; },
  async getDownloadUrl() { return { url: publicUrl("key") }; },
  async deleteObject() {}
};
export const attachments: AttachmentValidationConfig = {
  allowedContentTypes: ["image/png"],
  maxByteSize: 1048576,
  maxPerFeedback: 3
};
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Attachments",
    message: "unsafe public attachment URLs are not allowed for private or scoped feedback",
    detail: "scoped install",
    fix: "Replace public attachment URLs with permission-gated access or expiring signed URLs before enabling uploads."
  });
});

test("fails unsafe public attachment URLs for private report boards", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/repository.ts"),
    `export const seedBoards = [{
  id: "board_private",
  slug: "reports",
  submissionMode: "private_report"
}];
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/storage.ts"),
    `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";
export const storage: StorageAdapter = {
  async createUpload() { return { objectKey: "key", uploadUrl: "https://cdn.test/public/upload" }; },
  async getDownloadUrl() { return { url: publicUrl("key") }; },
  async deleteObject() {}
};
export const attachments: AttachmentValidationConfig = {
  allowedContentTypes: ["image/png"],
  maxByteSize: 1048576,
  maxPerFeedback: 3
};
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Attachments",
    message: "unsafe public attachment URLs are not allowed for private or scoped feedback",
    detail: "private report board",
    fix: "Replace public attachment URLs with permission-gated access or expiring signed URLs before enabling uploads."
  });
});

test("fails when a customized rate-limit adapter is not wired into config", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/rate-limit.ts"),
    `import type { RateLimitAdapter } from "@betterfeedback/core";
export const rateLimit: RateLimitAdapter = async () => ({ allow: true });
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { rateLimit } from "./rate-limit";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Rate limits",
    message: "rate-limit adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import rateLimit from betterfeedback/rate-limit.ts and pass it to betterFeedbackConfig."
  });
});

test("warns when broad write surfaces still use a permissive custom limiter", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/rate-limit.ts"),
    `import type { RateLimitAdapter } from "@betterfeedback/core";
export const rateLimit: RateLimitAdapter = async () => ({ allow: true, reason: "observed-only" });
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Production rate limits",
    message: "public or authenticated write surfaces need host rate limits",
    detail: "feedback.create, feedback.vote, feedback.comment, attachment.upload",
    fix: "Wire betterfeedback/rate-limit.ts to a real limiter before exposing broad write surfaces to production users."
  });
});

test("passes production write-surface check when a host limiter is configured", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/rate-limit.ts"),
    `import type { RateLimitAdapter } from "@betterfeedback/core";
export const rateLimit: RateLimitAdapter = async (input) => {
  const allowed = await checkHostLimiter(input.action);
  return allowed ? { allow: true, reason: "ok" } : { allow: false, retryAfterSeconds: 60, reason: "too-fast" };
};
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "pass",
    label: "Production rate limits",
    message: "host rate limits appear enforced for broad write surfaces"
  });
});

test("fails when rate-limit config property is present but does not reference the adapter", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/rate-limit.ts"),
    `import type { RateLimitAdapter } from "@betterfeedback/core";
export const rateLimit: RateLimitAdapter = async () => ({ allow: true });
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { rateLimit } from "./rate-limit";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: can,
  rateLimit: undefined,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Rate limits",
    message: "rate-limit adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import rateLimit from betterfeedback/rate-limit.ts and pass it to betterFeedbackConfig."
  });
});

test("fails when a customized repository adapter is not wired into config", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/repository.ts"),
    `import { createPrismaBetterFeedbackRepository } from "@betterfeedback/prisma";
export const repository = createPrismaBetterFeedbackRepository({} as never);
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  currentUser,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Repository",
    message: "repository adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import repository from betterfeedback/repository.ts and pass repository to betterFeedbackConfig."
  });
});

test("fails when repository config property is present but does not reference the adapter", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/repository.ts"),
    `import { createPrismaBetterFeedbackRepository } from "@betterfeedback/prisma";
export const repository = createPrismaBetterFeedbackRepository({} as never);
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/config.ts"),
    `import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository: undefined,
  currentUser,
  permissions: can,
  scope: resolveScope
} as const;
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "fail",
    label: "Repository",
    message: "repository adapter is not wired into BetterFeedback",
    detail: "betterfeedback/config.ts",
    fix: "Import repository from betterfeedback/repository.ts and pass repository to betterFeedbackConfig."
  });
});

test("warns when a custom repository omits merge data movement support", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/repository.ts"),
    `import type { BetterFeedbackRepository } from "@betterfeedback/core";
export const repository: BetterFeedbackRepository = {
  async listBoards() { return []; },
  async getBoardBySlug() { return null; },
  async getBoardById() { return null; },
  async getDefaultStatus() { return null; },
  async getStatusById() { return null; },
  async listStatusesByBoard() { return []; },
  async getFeedbackById() { return null; },
  async createFeedback() { throw new Error("custom"); },
  async listFeedback() { return []; },
  async updateFeedback() { throw new Error("custom"); },
  async setVote() { throw new Error("custom"); },
  async listVotes() { return []; },
  async createComment() { throw new Error("custom"); },
  async listComments() { return []; },
  async getCommentById() { return null; },
  async updateComment() { throw new Error("custom"); },
  async createAttachment() { throw new Error("custom"); },
  async listAttachments() { return []; },
  async getAttachmentById() { return null; },
  async deleteAttachment() { throw new Error("custom"); },
  async setNotificationPreference() { throw new Error("custom"); },
  async getNotificationPreference() { return null; },
  async listNotificationPreferences() { return []; },
  async recordActivity() {}
};
`
  );

  expect(runDoctorChecks(cwd)).toContainEqual({
    status: "warn",
    label: "Repository merge policies",
    message: "custom repository does not advertise merge data movement",
    detail: "betterfeedback/repository.ts",
    fix: "Implement mergeFeedbackData for explicit copy/move merge policies, or document that this app only supports leave-in-place merges."
  });
});

test("passes in-memory repository adapters that already support merge data movement", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-doctor-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  writeInitialManifest({ cwd });
  writeFileSync(
    join(cwd, "betterfeedback/repository.ts"),
    `import { InMemoryBetterFeedbackRepository } from "@betterfeedback/core";
export const repository = new InMemoryBetterFeedbackRepository();
`
  );

  const checks = runDoctorChecks(cwd);

  expect(checks).toContainEqual({
    status: "pass",
    label: "Repository",
    message: "repository adapter appears customized"
  });
  expect(checks).not.toContainEqual({
    status: "warn",
    label: "Repository merge policies",
    message: "custom repository does not advertise merge data movement",
    detail: "betterfeedback/repository.ts",
    fix: "Implement mergeFeedbackData for explicit copy/move merge policies, or document that this app only supports leave-in-place merges."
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
const allowedActions = new Set([
  "board.view",
  "feedback.create",
  "feedback.view",
  "feedback.vote",
  "feedback.comment",
  "feedback.moderate",
  "feedback.merge",
  "feedback.delete",
  "comment.moderate",
  "attachment.upload",
  "attachment.read",
  "attachment.delete",
  "notification.manage",
  "export.run",
  "import.run",
  "settings.manage"
]);
export const can: PermissionAdapter = async (_user, action) =>
  allowedActions.has(action) ? { allow: true } : { allow: false, reason: "not-configured" };
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/notifications.ts"),
    `import type { NotificationAdapter } from "@betterfeedback/core";
export const notifications: NotificationAdapter = { async send() { return { skipped: true }; } };
`
  );
  writeFileSync(
    join(cwd, "betterfeedback/rate-limit.ts"),
    `import type { RateLimitAdapter } from "@betterfeedback/core";
export const rateLimit: RateLimitAdapter = async () => ({ allow: true });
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
    label: "Rate limits",
    message: "rate-limit adapter appears customized"
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Notifications",
    message: "notification adapter appears customized"
  });
  expect(checks).toContainEqual({
    status: "warn",
    label: "Notification preferences",
    message: "enabled notifications are missing preference filtering",
    detail: "betterfeedback/config.ts",
    fix: "Add notificationPreferences to betterFeedbackConfig, for example createRepositoryNotificationPreferenceAdapter(repository), before sending production email."
  });
  expect(checks).toContainEqual({
    status: "pass",
    label: "Repository",
    message: "repository adapter appears customized"
  });
});
