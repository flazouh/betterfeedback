import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { detectUiProfile, detectWorkspacePackages } from "./ui-profile";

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
  writeFileSync(join(cwd, "components/ui/button.tsx"), "export const Button = () => null;");
  writeFileSync(
    join(cwd, "components/ui/card.tsx"),
    [
      "export const Card = () => null;",
      "export const CardHeader = () => null;",
      "export const CardTitle = () => null;",
      "export const CardDescription = () => null;",
      "export const CardContent = () => null;"
    ].join("\n")
  );
  writeFileSync(join(cwd, "components/ui/badge.tsx"), "export const Badge = () => null;");
  writeFileSync(join(cwd, "components/ui/input.tsx"), "export const Input = () => null;");
  writeFileSync(join(cwd, "components/ui/textarea.tsx"), "export const Textarea = () => null;");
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

test("detects workspace package import candidates for package-owned primitives", () => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-ui-profile-"));
  createRootPackage(cwd, {
    workspaces: ["packages/*"]
  });
  mkdirSync(join(cwd, "packages/app"), { recursive: true });
  mkdirSync(join(cwd, "packages/ui/src"), { recursive: true });
  writeFileSync(join(cwd, "packages/app/package.json"), JSON.stringify({ name: "@acme/app" }));
  writeFileSync(join(cwd, "packages/ui/src/button.tsx"), "export const Button = () => null;");
  writeFileSync(
    join(cwd, "packages/ui/src/card.tsx"),
    [
      "export const Card = () => null;",
      "export const CardHeader = () => null;",
      "export const CardTitle = () => null;",
      "export const CardDescription = () => null;",
      "export const CardContent = () => null;"
    ].join("\n")
  );
  writeFileSync(join(cwd, "packages/ui/src/badge.tsx"), "export const Badge = () => null;");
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
  writeFileSync(join(cwd, "components/ui/button.tsx"), "export const Button = () => null;");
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
