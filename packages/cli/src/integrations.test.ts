import { expect, test } from "bun:test";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  detectCliIntegrations,
  integrationHandoffLines,
  integrationDoctorChecks,
  nextRouteCandidatePaths,
  setupIntegrationActions
} from "./integrations";
import { detectWorkspacePackages, type PackageJson } from "./ui-profile";

const createFixture = (pkg: PackageJson) => {
  const cwd = mkdtempSync(join(tmpdir(), "betterfeedback-integrations-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify(pkg));
  return cwd;
};

const contextFor = (cwd: string) => {
  const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as PackageJson;
  return {
    cwd,
    pkg,
    packages: detectWorkspacePackages(cwd, pkg)
  };
};

test("detects Next App Router only from Next signals", () => {
  const cwd = createFixture({
    dependencies: {
      next: "^16.0.0"
    }
  });

  try {
    mkdirSync(join(cwd, "app"), { recursive: true });
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "next-app-router",
        detected: true,
        detail: "."
      })
    );
    expect(nextRouteCandidatePaths(context)).toContain("app/api/betterfeedback/feedback/route.ts");
    expect(setupIntegrationActions(context, false)).toContainEqual(
      expect.objectContaining({
        key: "next-route",
        status: "planned",
        path: "app/api/betterfeedback/feedback/route.ts"
      })
    );
    expect(integrationHandoffLines(context)).toContain(
      "Route: Next App Router (.) target app/api/betterfeedback/feedback/route.ts; setup can mount the generated handler when one App Router root is unambiguous."
    );
    mkdirSync(join(cwd, "app/api/betterfeedback/feedback"), { recursive: true });
    writeFileSync(join(cwd, "app/api/betterfeedback/feedback/route.ts"), "export const GET = () => new Response();");
    expect(integrationHandoffLines(contextFor(cwd))).toContain(
      "Route: Next App Router (.) target app/api/betterfeedback/feedback/route.ts; keep it re-exporting the generated handler."
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("does not infer Next from a Vite TanStack Router src/app folder", () => {
  const cwd = createFixture({
    dependencies: {
      "@tanstack/react-router": "^1.95.0",
      "@vitejs/plugin-react": "^4.3.0",
      vite: "^6.0.0"
    }
  });

  try {
    mkdirSync(join(cwd, "src/app"), { recursive: true });
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "next-app-router",
        detected: false
      })
    );
    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "tanstack-router-spa",
        detected: true,
        detail: "."
      })
    );
    expect(nextRouteCandidatePaths(context)).toEqual([]);
    expect(setupIntegrationActions(context, true)).toContainEqual(
      expect.objectContaining({
        key: "next-route",
        status: "blocked",
        message: "no Next.js App Router root found"
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("detects TanStack Start separately from Router-only SPA installs", () => {
  const cwd = createFixture({
    dependencies: {
      "@tanstack/react-router": "^1.95.0",
      "@tanstack/react-start": "^1.95.0"
    }
  });

  try {
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "tanstack-start",
        detected: true,
        detail: "."
      })
    );
    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "tanstack-router-spa",
        detected: false
      })
    );
    expect(integrationDoctorChecks(context)).toContainEqual(
      expect.objectContaining({
        status: "warn",
        label: "TanStack Start",
        message: "TanStack Start detected; BetterFeedback route automation is not implemented yet",
        promptPath: ".betterfeedback/prompts/route-handler.md"
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("renders handoff lines from detected integrations", () => {
  const cwd = createFixture({
    workspaces: ["packages/*"]
  });

  try {
    mkdirSync(join(cwd, "packages/start"), { recursive: true });
    mkdirSync(join(cwd, "packages/backend/src"), { recursive: true });
    writeFileSync(
      join(cwd, "packages/start/package.json"),
      JSON.stringify({
        name: "@fixture/start",
        dependencies: {
          "@tanstack/react-start": "^1.95.0"
        }
      })
    );
    writeFileSync(
      join(cwd, "packages/backend/package.json"),
      JSON.stringify({
        name: "@fixture/backend",
        dependencies: {
          "@effect/platform": "^0.90.0"
        }
      })
    );
    writeFileSync(
      join(cwd, "packages/backend/src/server.ts"),
      `import { HttpApiBuilder } from "@effect/platform";
export const ApiLayer = HttpApiBuilder.api({} as never);
`
    );

    expect(integrationHandoffLines(contextFor(cwd))).toEqual([
      "Route: TanStack Start (packages/start) target /api/betterfeedback/feedback; wire it with createBetterFeedbackRequestHandler from @betterfeedback/http.",
      "Route: Effect HttpApi (packages/backend/src/server.ts) target /api/betterfeedback/feedback; extend the HttpApi contract and bridge it to createBetterFeedbackRequestHandler."
    ]);
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("detects Router-only SPA packages in mixed TanStack monorepos", () => {
  const cwd = createFixture({
    workspaces: ["packages/*"]
  });

  try {
    mkdirSync(join(cwd, "packages/start"), { recursive: true });
    mkdirSync(join(cwd, "packages/landing"), { recursive: true });
    writeFileSync(
      join(cwd, "packages/start/package.json"),
      JSON.stringify({
        name: "@fixture/start",
        dependencies: {
          "@tanstack/react-router": "^1.95.0",
          "@tanstack/react-start": "^1.95.0"
        }
      })
    );
    writeFileSync(
      join(cwd, "packages/landing/package.json"),
      JSON.stringify({
        name: "@fixture/landing",
        dependencies: {
          "@tanstack/react-router": "^1.95.0"
        }
      })
    );
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "tanstack-start",
        detected: true,
        detail: "packages/start"
      })
    );
    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "tanstack-router-spa",
        detected: true,
        detail: "packages/landing"
      })
    );
    expect(integrationDoctorChecks(context)).toContainEqual(
      expect.objectContaining({
        status: "warn",
        label: "TanStack Router",
        promptPath: ".betterfeedback/prompts/ui-component.md"
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("detects Effect HttpApi backends from platform dependency and HttpApi files", () => {
  const cwd = createFixture({
    dependencies: {
      "@effect/platform": "^0.90.0",
      effect: "^3.21.0"
    }
  });

  try {
    mkdirSync(join(cwd, "src"), { recursive: true });
    writeFileSync(
      join(cwd, "src/server.ts"),
      `import { HttpApiBuilder } from "@effect/platform";
export const ApiLayer = HttpApiBuilder.api({} as never);
`
    );
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "effect-httpapi",
        detected: true,
        detail: "src/server.ts"
      })
    );
    expect(integrationDoctorChecks(context)).toContainEqual(
      expect.objectContaining({
        status: "warn",
        label: "Effect HttpApi",
        message: "Effect HttpApi backend detected; BetterFeedback route automation is not implemented yet"
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("prefers Effect HttpApi builder files over comment-only contract hints", () => {
  const cwd = createFixture({
    workspaces: ["packages/*"]
  });

  try {
    mkdirSync(join(cwd, "packages/contract/src"), { recursive: true });
    mkdirSync(join(cwd, "packages/backend/src"), { recursive: true });
    writeFileSync(
      join(cwd, "packages/contract/package.json"),
      JSON.stringify({
        name: "@fixture/contract"
      })
    );
    writeFileSync(
      join(cwd, "packages/backend/package.json"),
      JSON.stringify({
        name: "@fixture/backend",
        dependencies: {
          "@effect/platform": "^0.90.0"
        }
      })
    );
    writeFileSync(
      join(cwd, "packages/contract/src/index.ts"),
      `// The server uses HttpApiBuilder.
import { HttpApi } from "@effect/platform";
export const Api = HttpApi.make("fixture");
`
    );
    writeFileSync(
      join(cwd, "packages/backend/src/api.ts"),
      `// Re-export the contract the server builds from.
export * from "@fixture/contract";
`
    );
    writeFileSync(
      join(cwd, "packages/backend/src/server.ts"),
      `import { HttpApiBuilder } from "@effect/platform";
export const ApiLayer = HttpApiBuilder.api({} as never);
`
    );
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "effect-httpapi",
        detected: true,
        detail: "packages/backend/src/server.ts"
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("does not detect Effect HttpApi from string literals", () => {
  const cwd = createFixture({
    dependencies: {
      "@effect/platform": "^0.90.0"
    }
  });

  try {
    mkdirSync(join(cwd, "src"), { recursive: true });
    writeFileSync(
      join(cwd, "src/server.ts"),
      `export const docs = "HttpApiBuilder";
`
    );
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "effect-httpapi",
        detected: false
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});

test("detects Effect HttpApi in common nonstandard entrypoints", () => {
  const cwd = createFixture({
    dependencies: {
      "@effect/platform": "^0.90.0"
    }
  });

  try {
    mkdirSync(join(cwd, "src"), { recursive: true });
    writeFileSync(
      join(cwd, "src/http.ts"),
      `import { HttpApiBuilder } from "@effect/platform";
export const ApiLayer = HttpApiBuilder.api({} as never);
`
    );
    const context = contextFor(cwd);

    expect(detectCliIntegrations(context)).toContainEqual(
      expect.objectContaining({
        id: "effect-httpapi",
        detected: true,
        detail: "src/http.ts",
        promptPath: ".betterfeedback/prompts/route-handler.md"
      })
    );
    expect(integrationDoctorChecks(context)).toContainEqual(
      expect.objectContaining({
        label: "Effect HttpApi",
        promptPath: ".betterfeedback/prompts/route-handler.md"
      })
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
});
