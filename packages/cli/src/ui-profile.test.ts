import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { detectUiProfile, detectWorkspacePackages } from "./ui-profile";

const shadcnButtonSource =
  'export const Button = ({ variant, size, className, ...props }: { variant?: string; size?: string; className?: string } & Record<string, unknown>) => null;';
const shadcnBadgeSource =
  'export const Badge = ({ variant, className, ...props }: { variant?: string; className?: string } & Record<string, unknown>) => null;';
const shadcnInputSource =
  'export const Input = ({ className, ...props }: { className?: string } & Record<string, unknown>) => null;';
const shadcnTextareaSource =
  'export const Textarea = ({ className, ...props }: { className?: string } & Record<string, unknown>) => null;';
const shadcnCardSource = [
  'export const Card = ({ className, ...props }: { className?: string } & Record<string, unknown>) => null;',
  'export const CardHeader = ({ className, ...props }: { className?: string } & Record<string, unknown>) => null;',
  'export const CardTitle = ({ className, ...props }: { className?: string } & Record<string, unknown>) => null;',
  'export const CardDescription = ({ className, ...props }: { className?: string } & Record<string, unknown>) => null;',
  'export const CardContent = ({ className, ...props }: { className?: string } & Record<string, unknown>) => null;'
].join("\n");

const createRootPackage = (cwd: string, extra: Record<string, unknown> = {}) => {
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      dependencies: {
        typescript: "^5.9.3"
      },
      ...extra
    })
  );
};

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

test("detects native root shadcn UI profile with fingerprints and shell hints", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  writeRootShadcn(cwd);

  const profile = detectUiProfile({ cwd });

  expect(profile.strategy).toBe("native");
  expect(profile.requestedFallback).toBe(false);
  expect(profile.config).toMatchObject({
    path: "components.json",
    root: ".",
    style: "new-york",
    iconLibrary: "lucide",
    tailwindCss: "app/globals.css",
    cssVariables: true,
    aliases: {
      ui: "@/components/ui",
      components: "@/components",
      utils: "@/lib/utils"
    }
  });
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      importSpecifier: "@/components/ui/button",
      existingPaths: ["components/ui/button.tsx"],
      strategy: "native"
    })
  );
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "cn",
      importSpecifier: "@/lib/utils",
      existingPaths: ["lib/utils.ts"],
      strategy: "native"
    })
  );
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("components.json");
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("components/ui/button.tsx");
  expect(profile.hostShell).toMatchObject({
    layoutCandidates: ["app/layout.tsx"],
    cssCandidates: ["app/globals.css"]
  });
});

test("does not treat type-only primitive exports as native", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  writeRootShadcn(cwd);
  writeFileSync(join(cwd, "components/ui/button.tsx"), "export type Button = () => null;");

  const profile = detectUiProfile({ cwd });

  expect(profile.strategy).toBe("native-with-warnings");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      existingPaths: [],
      missingExports: ["Button"],
      strategy: "unsupported"
    })
  );
  expect(profile.warnings).toContainEqual(
    expect.objectContaining({
      code: "primitive-exports-incomplete",
      message: "local shadcn primitive exports are incomplete"
    })
  );
});

test("does not treat exported-but-incompatible primitives as native", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  writeRootShadcn(cwd);
  writeFileSync(join(cwd, "components/ui/button.tsx"), "export const Button = () => null;");

  const profile = detectUiProfile({ cwd });

  expect(profile.strategy).toBe("native-with-warnings");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      existingPaths: [],
      missingContracts: ["variant prop", "size prop", "button props"],
      strategy: "unsupported"
    })
  );
  expect(profile.warnings).toContainEqual(
    expect.objectContaining({
      code: "primitive-contract-incomplete",
      message: "local shadcn primitive contracts are incomplete"
    })
  );
});

test("detects native primitives through tsconfig path aliases", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  mkdirSync(join(cwd, "src/design/ui"), { recursive: true });
  mkdirSync(join(cwd, "src/lib"), { recursive: true });
  mkdirSync(join(cwd, "app"), { recursive: true });
  writeFileSync(join(cwd, "src/design/ui/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "src/design/ui/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "src/design/ui/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "src/design/ui/input.tsx"), shadcnInputSource);
  writeFileSync(join(cwd, "src/design/ui/textarea.tsx"), shadcnTextareaSource);
  writeFileSync(join(cwd, "src/lib/utils.ts"), "export const cn = (...values: string[]) => values.join(' ');");
  writeFileSync(join(cwd, "app/globals.css"), "@theme { --radius: 0.5rem; }");
  writeFileSync(
    join(cwd, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        baseUrl: ".",
        paths: {
          "@ui/*": ["src/design/ui/*"],
          "@components/*": ["src/design/*"],
          "@utils": ["src/lib/utils"]
        }
      }
    })
  );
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
        ui: "@ui",
        components: "@components",
        utils: "@utils"
      }
    })
  );

  const profile = detectUiProfile({ cwd });

  expect(profile.strategy).toBe("native");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      importSpecifier: "@ui/button",
      existingPaths: ["src/design/ui/button.tsx"],
      strategy: "native"
    })
  );
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "cn",
      importSpecifier: "@utils",
      existingPaths: ["src/lib/utils.ts"],
      strategy: "native"
    })
  );
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("tsconfig.json");
});

test("detects workspace package import candidates for package-owned primitives", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd, {
    workspaces: ["packages/*"]
  });
  mkdirSync(join(cwd, "packages/app"), { recursive: true });
  mkdirSync(join(cwd, "packages/ui/src"), { recursive: true });
  writeFileSync(join(cwd, "packages/app/package.json"), JSON.stringify({ name: "@acme/app" }));
  writeFileSync(join(cwd, "packages/ui/src/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "packages/ui/src/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "packages/ui/src/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "packages/ui/src/index.ts"), "export const cn = (...values: string[]) => values.join(' ');");
  writeFileSync(
    join(cwd, "packages/ui/package.json"),
    JSON.stringify({
      name: "@acme/ui",
      exports: {
        "./button": "./src/button.tsx",
        "./card": "./src/card.tsx",
        "./badge": "./src/badge.tsx",
        ".": "./src/index.ts"
      }
    })
  );
  writeFileSync(
    join(cwd, "packages/app/components.json"),
    JSON.stringify({
      style: "new-york",
      iconLibrary: "lucide",
      tailwind: {
        css: "src/styles.css",
        cssVariables: true
      },
      aliases: {
        ui: "@acme/ui",
        components: "@acme/ui",
        utils: "@acme/ui"
      }
    })
  );

  const packages = detectWorkspacePackages(cwd, JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")));
  const profile = detectUiProfile({ cwd, packages });

  expect(profile.strategy).toBe("native");
  expect(profile.config?.path).toBe("packages/app/components.json");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      importSpecifier: "@acme/ui/button",
      existingPaths: ["../ui/src/button.tsx"],
      strategy: "native"
    })
  );
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "cn",
      importSpecifier: "@acme/ui",
      existingPaths: ["../ui/src/index.ts"],
      strategy: "native"
    })
  );
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("packages/ui/package.json");
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("packages/ui/src/button.tsx");
});

test("does not treat types-only package exports as native runtime primitives", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd, {
    workspaces: ["packages/*"]
  });
  mkdirSync(join(cwd, "packages/app"), { recursive: true });
  mkdirSync(join(cwd, "packages/ui/src"), { recursive: true });
  writeFileSync(join(cwd, "packages/app/package.json"), JSON.stringify({ name: "@acme/app" }));
  writeFileSync(join(cwd, "packages/ui/src/button.d.ts"), "export type Button = () => null;");
  writeFileSync(join(cwd, "packages/ui/src/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "packages/ui/src/badge.tsx"), shadcnBadgeSource);
  writeFileSync(join(cwd, "packages/ui/src/index.ts"), "export const cn = (...values: string[]) => values.join(' ');");
  writeFileSync(
    join(cwd, "packages/ui/package.json"),
    JSON.stringify({
      name: "@acme/ui",
      exports: {
        "./button": { types: "./src/button.d.ts" },
        "./card": "./src/card.tsx",
        "./badge": "./src/badge.tsx",
        ".": "./src/index.ts"
      }
    })
  );
  writeFileSync(
    join(cwd, "packages/app/components.json"),
    JSON.stringify({
      style: "new-york",
      iconLibrary: "lucide",
      tailwind: {
        css: "src/styles.css",
        cssVariables: true
      },
      aliases: {
        ui: "@acme/ui",
        components: "@acme/ui",
        utils: "@acme/ui"
      }
    })
  );

  const packages = detectWorkspacePackages(cwd, JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")));
  const profile = detectUiProfile({ cwd, packages });

  expect(profile.strategy).toBe("native-with-warnings");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      importSpecifier: "@acme/ui/button",
      existingPaths: [],
      strategy: "unsupported"
    })
  );
});

test("returns fallback instead of picking a workspace components.json ambiguously", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd, {
    workspaces: ["apps/*"]
  });
  mkdirSync(join(cwd, "apps/admin"), { recursive: true });
  mkdirSync(join(cwd, "apps/web"), { recursive: true });
  writeFileSync(join(cwd, "apps/admin/package.json"), JSON.stringify({ name: "@acme/admin" }));
  writeFileSync(join(cwd, "apps/web/package.json"), JSON.stringify({ name: "@acme/web" }));
  writeFileSync(join(cwd, "apps/admin/components.json"), JSON.stringify({ aliases: { ui: "@/components/ui" } }));
  writeFileSync(join(cwd, "apps/web/components.json"), JSON.stringify({ aliases: { ui: "@/components/ui" } }));

  const packages = detectWorkspacePackages(cwd, JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")));
  const profile = detectUiProfile({ cwd, packages });

  expect(profile.strategy).toBe("fallback");
  expect(profile.config).toBe(null);
  expect(profile.primitives).toEqual([]);
  expect(profile.warnings).toContainEqual(
    expect.objectContaining({
      code: "components-json-ambiguous",
      message: "multiple workspace components.json files found"
    })
  );
  expect(profile.warnings[0]?.detail).toContain("apps/admin/components.json");
  expect(profile.warnings[0]?.detail).toContain("apps/web/components.json");
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path).sort()).toEqual([
    "apps/admin/components.json",
    "apps/web/components.json"
  ]);
});

test("does not mark package primitives native when exported files are missing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd, {
    workspaces: ["packages/*"]
  });
  mkdirSync(join(cwd, "packages/app"), { recursive: true });
  mkdirSync(join(cwd, "packages/ui"), { recursive: true });
  writeFileSync(join(cwd, "packages/app/package.json"), JSON.stringify({ name: "@acme/app" }));
  writeFileSync(
    join(cwd, "packages/ui/package.json"),
    JSON.stringify({
      name: "@acme/ui",
      exports: {
        "./button": "./src/button.tsx",
        "./card": "./src/card.tsx",
        "./badge": "./src/badge.tsx",
        ".": "./src/index.ts"
      }
    })
  );
  writeFileSync(
    join(cwd, "packages/app/components.json"),
    JSON.stringify({
      style: "new-york",
      iconLibrary: "lucide",
      tailwind: {
        css: "src/styles.css",
        cssVariables: true
      },
      aliases: {
        ui: "@acme/ui",
        components: "@acme/ui",
        utils: "@acme/ui"
      }
    })
  );

  const packages = detectWorkspacePackages(cwd, JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")));
  const profile = detectUiProfile({ cwd, packages });

  expect(profile.strategy).toBe("native-with-warnings");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      candidatePaths: ["../ui/src/button.tsx"],
      existingPaths: [],
      strategy: "unsupported"
    })
  );
});

test("does not mark package primitives native when package exports are missing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd, {
    workspaces: ["packages/*"]
  });
  mkdirSync(join(cwd, "packages/app"), { recursive: true });
  mkdirSync(join(cwd, "packages/ui"), { recursive: true });
  writeFileSync(join(cwd, "packages/app/package.json"), JSON.stringify({ name: "@acme/app" }));
  writeFileSync(join(cwd, "packages/ui/package.json"), JSON.stringify({ name: "@acme/ui", exports: {} }));
  writeFileSync(
    join(cwd, "packages/app/components.json"),
    JSON.stringify({
      style: "new-york",
      iconLibrary: "lucide",
      tailwind: {
        css: "src/styles.css",
        cssVariables: true
      },
      aliases: {
        ui: "@acme/ui",
        components: "@acme/ui",
        utils: "@acme/ui"
      }
    })
  );

  const packages = detectWorkspacePackages(cwd, JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")));
  const profile = detectUiProfile({ cwd, packages });

  expect(profile.strategy).toBe("native-with-warnings");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      importSpecifier: "@acme/ui/button",
      strategy: "unsupported"
    })
  );
});

test("detects pnpm workspace package patterns", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  writeFileSync(
    join(cwd, "pnpm-workspace.yaml"),
    ["packages:", "  - apps/*", "  - packages/ui", "  - packages/*/*"].join("\n")
  );
  mkdirSync(join(cwd, "apps/web"), { recursive: true });
  mkdirSync(join(cwd, "packages/ui"), { recursive: true });
  mkdirSync(join(cwd, "packages/extensions/browser"), { recursive: true });
  writeFileSync(join(cwd, "apps/web/package.json"), JSON.stringify({ name: "@acme/web" }));
  writeFileSync(join(cwd, "packages/ui/package.json"), JSON.stringify({ name: "@acme/ui" }));
  writeFileSync(join(cwd, "packages/extensions/browser/package.json"), JSON.stringify({ name: "@acme/browser" }));

  const packages = detectWorkspacePackages(cwd, JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")));

  expect(packages.map((workspacePackage) => workspacePackage.path).sort()).toEqual([
    "apps/web",
    "packages/extensions/browser",
    "packages/ui"
  ]);
});

test("detects pnpm workspace package patterns without a root package.json", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  writeFileSync(join(cwd, "pnpm-workspace.yaml"), ["packages:", "  - apps/*"].join("\n"));
  mkdirSync(join(cwd, "apps/web"), { recursive: true });
  writeFileSync(join(cwd, "apps/web/package.json"), JSON.stringify({ name: "@acme/web" }));

  const packages = detectWorkspacePackages(cwd, {});

  expect(packages.map((workspacePackage) => workspacePackage.path)).toEqual(["apps/web"]);
});

test("detects native UI workspace fixture through package exports", () => {
  const cwd = join(import.meta.dir, "../test-fixtures/native-ui-workspace");
  const rootPackage = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8"));
  const packages = detectWorkspacePackages(cwd, rootPackage);

  const profile = detectUiProfile({ cwd, packages });

  expect(profile.strategy).toBe("native");
  expect(profile.config?.path).toBe("packages/app/components.json");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      importSpecifier: "@fixture/ui/button",
      strategy: "native"
    })
  );
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "cn",
      importSpecifier: "@fixture/ui",
      strategy: "native"
    })
  );
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("packages/ui/package.json");
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("packages/ui/src/button.tsx");
  expect(profile.sourceFingerprints.map((fingerprint) => fingerprint.path)).toContain("packages/app/src/styles.css");
  expect(profile.hostShell.cssCandidates).toContain("packages/app/src/styles.css");
});

test("records intentional fallback separately from detection failure", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  writeRootShadcn(cwd);

  const profile = detectUiProfile({ cwd, requestedFallback: true });

  expect(profile.strategy).toBe("fallback");
  expect(profile.requestedFallback).toBe(true);
  expect(profile.warnings).toContainEqual({
    code: "fallback-requested",
    message: "fallback UI was requested explicitly"
  });
  expect(profile.primitives.every((primitive) => primitive.strategy === "intentional-fallback")).toBe(true);
});

test("returns fallback profile when components.json is missing", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);

  const profile = detectUiProfile({ cwd });

  expect(profile).toMatchObject({
    strategy: "fallback",
    requestedFallback: false,
    config: null,
    primitives: [],
    warnings: [
      {
        code: "components-json-missing",
        message: "components.json not found"
      }
    ]
  });
});

test("returns fallback profile when components.json is malformed", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  writeFileSync(join(cwd, "components.json"), "{ nope");

  const profile = detectUiProfile({ cwd });

  expect(profile.strategy).toBe("fallback");
  expect(profile.config).toBe(null);
  expect(profile.sourceFingerprints[0]?.path).toBe("components.json");
  expect(profile.warnings[0]).toEqual(
    expect.objectContaining({
      code: "components-json-invalid",
      message: "components.json could not be parsed"
    })
  );
});

test("marks incomplete primitive capabilities as native with warnings", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd);
  mkdirSync(join(cwd, "components/ui"), { recursive: true });
  mkdirSync(join(cwd, "lib"), { recursive: true });
  writeFileSync(join(cwd, "components/ui/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "lib/utils.ts"), "export const cn = (...values: string[]) => values.join(' ');");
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

  const profile = detectUiProfile({ cwd });

  expect(profile.strategy).toBe("native-with-warnings");
  expect(profile.primitives).toContainEqual(
    expect.objectContaining({
      name: "Card",
      candidatePaths: ["components/ui/card"],
      strategy: "unsupported"
    })
  );
  expect(profile.warnings).toContainEqual(
    expect.objectContaining({
      code: "primitives-incomplete",
      message: "local shadcn primitive files are incomplete"
    })
  );
});
