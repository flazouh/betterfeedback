import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import type { CheckResult } from "./render";
import type { SetupAction } from "./setup";
import type { PackageJson, WorkspacePackage } from "./ui-profile";

export type IntegrationId = "next-app-router" | "tanstack-start" | "tanstack-router-spa" | "effect-httpapi";

export type IntegrationDetection = {
  id: IntegrationId;
  label: string;
  detected: boolean;
  detail?: string;
  promptPath?: string;
};

export type IntegrationContext = {
  cwd: string;
  pkg: PackageJson;
  packages: WorkspacePackage[];
};

export type IntegrationAdapter = {
  id: IntegrationId;
  label: string;
  detect(context: IntegrationContext): IntegrationDetection;
  handoffLines?(context: IntegrationContext): string[];
  setupActions?(context: IntegrationContext, apply: boolean): SetupAction[];
  doctorChecks?(context: IntegrationContext): CheckResult[];
};

const routePromptPath = ".betterfeedback/prompts/route-handler.md";
const uiPromptPath = ".betterfeedback/prompts/ui-component.md";
const feedbackEndpointPath = "/api/betterfeedback/feedback";

const unique = <T>(values: T[]): T[] => [...new Set(values)];

const packageScopes = (context: IntegrationContext): Array<{ path: string; packageJson: PackageJson }> => [
  { path: "", packageJson: context.pkg },
  ...context.packages.map((workspacePackage) => ({
    path: workspacePackage.path,
    packageJson: workspacePackage.packageJson
  }))
];

const hasDependency = (pkg: PackageJson, dependencyName: string): boolean =>
  Boolean(pkg.dependencies?.[dependencyName] ?? pkg.devDependencies?.[dependencyName]);

const hasAnyDependency = (pkg: PackageJson, dependencyNames: string[]): boolean =>
  dependencyNames.some((dependencyName) => hasDependency(pkg, dependencyName));

const packageWithDependency = (
  context: IntegrationContext,
  dependencyNames: string[]
): Array<{ path: string; packageJson: PackageJson }> =>
  packageScopes(context).filter((scope) => hasAnyDependency(scope.packageJson, dependencyNames));

const nextConfigCandidates = ["next.config.js", "next.config.mjs", "next.config.ts", "next.config.mts"];

const hasNextConfig = (cwd: string, packagePath = ""): boolean =>
  nextConfigCandidates.some((path) => existsSync(join(cwd, packagePath, path)));

const nextPackageScopes = (context: IntegrationContext): Array<{ path: string; packageJson: PackageJson }> =>
  packageScopes(context).filter((scope) => hasDependency(scope.packageJson, "next") || hasNextConfig(context.cwd, scope.path));

const typeScriptPathCandidates = (path: string): string[] =>
  /\.[cm]?[tj]sx?$/u.test(path)
    ? [path]
    : [`${path}.ts`, `${path}.tsx`, `${path}.mts`, `${path}.cts`, `${path}/index.ts`, `${path}/index.tsx`];

const fileCandidates = (packagePath: string, paths: string[]): string[] =>
  paths.map((path) => (packagePath ? join(packagePath, path) : path));

const existingFileCandidates = (context: IntegrationContext, paths: string[]): string[] =>
  unique(packageScopes(context).flatMap((scope) => fileCandidates(scope.path, paths))).filter((path) =>
    existsSync(join(context.cwd, path))
  );

const existingFileCandidatesForScopes = (
  context: IntegrationContext,
  scopes: Array<{ path: string; packageJson: PackageJson }>,
  paths: string[]
): string[] =>
  unique(scopes.flatMap((scope) => fileCandidates(scope.path, paths))).filter((path) => existsSync(join(context.cwd, path)));

const readIfExists = (cwd: string, path: string): string | null => {
  const absolutePath = join(cwd, path);
  if (!existsSync(absolutePath)) return null;
  return readFileSync(absolutePath, "utf8");
};

const withoutComments = (body: string): string =>
  body
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const withoutStringLiterals = (body: string): string =>
  body.replace(/(["'`])(?:\\[\s\S]|(?!\1)[^\\])*\1/g, "");

const sourceCodeText = (body: string): string => withoutStringLiterals(withoutComments(body));

const withoutExtension = (path: string): string => path.replace(/\.[cm]?[tj]sx?$/u, "");

const relativeImport = (fromDir: string, toPath: string): string => {
  const value = withoutExtension(relative(fromDir, toPath).replaceAll("\\", "/"));
  return value.startsWith(".") ? value : `./${value}`;
};

const detectionLabel = (detection: IntegrationDetection): string =>
  `${detection.label}${detection.detail ? ` (${detection.detail})` : ""}`;

const routeExportsName = (body: string, name: string): boolean => {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const statementBoundary = "(?:^|[;\\n])\\s*";
  const directExport = new RegExp(`${statementBoundary}export\\s+(?:const|async\\s+function|function)\\s+${escapedName}\\b`);

  if (directExport.test(body)) return true;

  const exportBlocks = body.matchAll(/(?:^|[;\n])\s*export\s*\{([^}]+)\}/g);
  for (const block of exportBlocks) {
    const specifiers = block[1]?.split(",").map((specifier) => specifier.trim()) ?? [];
    if (
      specifiers.some((specifier) => {
        const [localName, exportedName = localName] = specifier.split(/\s+as\s+/).map((part) => part.trim());
        return localName === name || exportedName === name;
      })
    ) {
      return true;
    }
  }

  return false;
};

const nextRouteRoots = (context: IntegrationContext): string[] =>
  unique(
    nextPackageScopes(context).flatMap((scope) =>
      fileCandidates(scope.path, ["app", "src/app"])
    )
  );

export const nextRouteCandidatePaths = (context: IntegrationContext): string[] =>
  unique(
    nextRouteRoots(context).flatMap((root) => [
      join(root, "api/betterfeedback/feedback/route.ts"),
      join(root, "api/betterfeedback/feedback/route.tsx")
    ])
  );

const routePathForRoot = (root: string): string => join(root, "api/betterfeedback/feedback/route.ts");

const routeBody = (cwd: string, routePath: string): string => {
  const routeDir = dirname(join(cwd, routePath));
  const routeHandlersPath = join(cwd, "betterfeedback/route-handlers.ts");
  return `export { DELETE, GET, PATCH, POST, PUT, runtime } from "${relativeImport(routeDir, routeHandlersPath)}";
`;
};

const planNextRoute = (context: IntegrationContext, apply: boolean): SetupAction => {
  const candidates = nextRouteCandidatePaths(context);
  const existing = candidates
    .map((path) => ({ path, body: readIfExists(context.cwd, path) }))
    .find((candidate): candidate is { path: string; body: string } => candidate.body !== null);

  if (existing) {
    return existing.body.includes("betterfeedback/route-handlers")
      ? {
          key: "next-route",
          label: "Next route",
          status: "ready",
          path: existing.path,
          message: "BetterFeedback route is already mounted"
        }
      : {
          key: "next-route",
          label: "Next route",
          status: "blocked",
          path: existing.path,
          message: "existing route needs review before BetterFeedback can edit it",
          promptPath: routePromptPath
        };
  }

  const roots = nextRouteRoots(context).filter((path) => existsSync(join(context.cwd, path)));
  if (roots.length !== 1) {
    return {
      key: "next-route",
      label: "Next route",
      status: "blocked",
      message: roots.length === 0 ? "no Next.js App Router root found" : "multiple App Router roots found",
      detail: roots.length > 0 ? roots.join(", ") : "Next package or next.config.* not detected in root/workspace packages",
      promptPath: routePromptPath
    };
  }

  const root = roots[0];
  if (!root) {
    return {
      key: "next-route",
      label: "Next route",
      status: "blocked",
      message: "no Next.js App Router root found",
      detail: "Next package or next.config.* not detected in root/workspace packages",
      promptPath: routePromptPath
    };
  }

  const path = routePathForRoot(root);
  if (apply) {
    mkdirSync(dirname(join(context.cwd, path)), { recursive: true });
    writeFileSync(join(context.cwd, path), routeBody(context.cwd, path));
  }

  return {
    key: "next-route",
    label: "Next route",
    status: apply ? "applied" : "planned",
    path,
    message: apply ? "mounted BetterFeedback route" : "would mount BetterFeedback route"
  };
};

const nextRouteChecks = (context: IntegrationContext): CheckResult[] => {
  const candidates = nextRouteCandidatePaths(context);

  if (candidates.length === 0) {
    return [
      {
        status: "warn",
        label: "Next route",
        message: "No Next.js app detected for App Router mounting",
        detail: "Next package or next.config.* not found in root/workspace packages",
        fix: "Use .betterfeedback/prompts/route-handler.md to wire the host framework route, or run setup in a Next.js App Router app.",
        promptPath: routePromptPath
      }
    ];
  }

  const found = candidates
    .map((path) => ({ path, body: readIfExists(context.cwd, path) }))
    .find((candidate): candidate is { path: string; body: string } => candidate.body !== null);

  if (!found) {
    return [
      {
        status: "warn",
        label: "Next route",
        message: "BetterFeedback API route is not mounted",
        detail: candidates.join(", "),
        fix: "Create app/api/betterfeedback/feedback/route.ts and re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers.",
        promptPath: routePromptPath
      }
    ];
  }

  const requiredExports = ["GET", "POST", "PUT", "PATCH", "DELETE", "runtime"];
  const missingExports = requiredExports.filter((name) => !routeExportsName(found.body, name));

  if (!found.body.includes("betterfeedback/route-handlers") && !found.body.includes("betterfeedback/route-handlers.ts")) {
    return [
      {
        status: "warn",
        label: "Next route",
        message: "BetterFeedback API route does not reference route-handlers",
        detail: found.path,
        fix: "Re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers.",
        promptPath: routePromptPath
      }
    ];
  }

  if (missingExports.length > 0) {
    return [
      {
        status: "warn",
        label: "Next route",
        message: "BetterFeedback API route is missing exports",
        detail: `${found.path}: ${missingExports.join(", ")}`,
        fix: "Re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers.",
        promptPath: routePromptPath
      }
    ];
  }

  return [
    {
      status: "pass",
      label: "Next route",
      message: "BetterFeedback API route is mounted",
      detail: found.path
    }
  ];
};

const nextAppRouterIntegration: IntegrationAdapter = {
  id: "next-app-router",
  label: "Next App Router",
  detect(context) {
    const scopes = nextPackageScopes(context);
    return {
      id: "next-app-router",
      label: "Next App Router",
      detected: scopes.length > 0,
      ...(scopes.length > 0 ? { detail: scopes.map((scope) => scope.path || ".").join(", ") } : {}),
      promptPath: routePromptPath
    };
  },
  handoffLines(context) {
    const detection = this.detect(context);
    if (!detection.detected) return [];

    const routeTargets = nextRouteCandidatePaths(context);
    const mountedRouteTarget = routeTargets.find((path) => existsSync(join(context.cwd, path)));
    const routeTarget =
      mountedRouteTarget ??
      routeTargets.find((path) => path.endsWith("/route.ts")) ??
      "app/api/betterfeedback/feedback/route.ts";
    const routeGuidance = mountedRouteTarget
      ? "keep it re-exporting the generated handler."
      : "setup can mount the generated handler when one App Router root is unambiguous.";
    return [
      `Route: ${detectionLabel(detection)} target ${routeTarget}; ${routeGuidance}`
    ];
  },
  setupActions(context, apply) {
    return [planNextRoute(context, apply)];
  },
  doctorChecks(context) {
    return nextRouteChecks(context);
  }
};

const tanStackStartIntegration: IntegrationAdapter = {
  id: "tanstack-start",
  label: "TanStack Start",
  detect(context) {
    const scopes = packageWithDependency(context, ["@tanstack/react-start", "@tanstack/start"]);
    return {
      id: "tanstack-start",
      label: "TanStack Start",
      detected: scopes.length > 0,
      ...(scopes.length > 0 ? { detail: scopes.map((scope) => scope.path || ".").join(", ") } : {}),
      promptPath: routePromptPath
    };
  },
  handoffLines(context) {
    const detection = this.detect(context);
    if (!detection.detected) return [];

    return [
      `Route: ${detectionLabel(detection)} target ${feedbackEndpointPath}; wire it with createBetterFeedbackRequestHandler from @betterfeedback/http.`
    ];
  },
  doctorChecks(context) {
    const detection = this.detect(context);
    if (!detection.detected) return [];
    return [
      {
        status: "warn",
        label: "TanStack Start",
        message: "TanStack Start detected; BetterFeedback route automation is not implemented yet",
        ...(detection.detail ? { detail: detection.detail } : {}),
        fix: "Use createBetterFeedbackRequestHandler from @betterfeedback/http in a TanStack Start server route until the adapter can apply this automatically.",
        promptPath: routePromptPath
      }
    ];
  }
};

const tanStackRouterSpaIntegration: IntegrationAdapter = {
  id: "tanstack-router-spa",
  label: "TanStack Router SPA",
  detect(context) {
    const routerScopes = packageWithDependency(context, ["@tanstack/react-router"]);
    const scopes = routerScopes.filter((scope) => !hasAnyDependency(scope.packageJson, ["@tanstack/react-start", "@tanstack/start"]));
    return {
      id: "tanstack-router-spa",
      label: "TanStack Router SPA",
      detected: scopes.length > 0,
      ...(scopes.length > 0 ? { detail: scopes.map((scope) => scope.path || ".").join(", ") } : {}),
      promptPath: uiPromptPath
    };
  },
  handoffLines(context) {
    const detection = this.detect(context);
    if (!detection.detected) return [];

    return [
      `UI: ${detectionLabel(detection)} should mount BetterFeedbackWidget and BetterFeedbackKanbanBoard in the route tree; the backend endpoint still lives at ${feedbackEndpointPath} in the server framework.`
    ];
  },
  doctorChecks(context) {
    const detection = this.detect(context);
    if (!detection.detected) return [];
    return [
      {
        status: "warn",
        label: "TanStack Router",
        message: "TanStack Router SPA detected; UI placement is separate from backend route mounting",
        ...(detection.detail ? { detail: detection.detail } : {}),
        fix: "Mount the generated BetterFeedback board in the TanStack route tree, and wire the backend route through the app's server framework.",
        promptPath: uiPromptPath
      }
    ];
  }
};

const effectHttpApiCandidatePaths = [
  "server.ts",
  "api.ts",
  "index.ts",
  "src/server.ts",
  "src/api.ts",
  "src/index.ts",
  "src/http.ts",
  "src/http-api.ts",
  "src/routes.ts"
];

const effectHttpApiIntegration: IntegrationAdapter = {
  id: "effect-httpapi",
  label: "Effect HttpApi",
  detect(context) {
    const effectScopes = packageWithDependency(context, ["@effect/platform"]);
    const searchScopes = effectScopes.some((scope) => scope.path === "") ? packageScopes(context) : effectScopes;
    const files = existingFileCandidatesForScopes(context, searchScopes, effectHttpApiCandidatePaths).map((path) => {
      const body = readIfExists(context.cwd, path) ?? "";
      return { path, body: sourceCodeText(body) };
    });
    const builderCandidates = files.filter((file) => /\bHttpApiBuilder\b/.test(file.body)).map((file) => file.path);
    const contractCandidates = files
      .filter((file) => /\bHttpApi\.make\b/.test(file.body) || /\bHttpApiGroup\b/.test(file.body))
      .map((file) => file.path);
    const candidates = builderCandidates.length > 0 ? builderCandidates : contractCandidates;
    return {
      id: "effect-httpapi",
      label: "Effect HttpApi",
      detected: effectScopes.length > 0 && candidates.length > 0,
      ...(candidates.length > 0 ? { detail: candidates.join(", ") } : {}),
      promptPath: routePromptPath
    };
  },
  handoffLines(context) {
    const detection = this.detect(context);
    if (!detection.detected) return [];

    return [
      `Route: ${detectionLabel(detection)} target ${feedbackEndpointPath}; extend the HttpApi contract and bridge it to createBetterFeedbackRequestHandler.`
    ];
  },
  doctorChecks(context) {
    const detection = this.detect(context);
    if (!detection.detected) return [];
    return [
      {
        status: "warn",
        label: "Effect HttpApi",
        message: "Effect HttpApi backend detected; BetterFeedback route automation is not implemented yet",
        ...(detection.detail ? { detail: detection.detail } : {}),
        fix: "Bridge createBetterFeedbackRequestHandler from @betterfeedback/http into the host HttpApi contract, preserving the app's auth middleware and route tests.",
        promptPath: routePromptPath
      }
    ];
  }
};

export const integrationAdapters: IntegrationAdapter[] = [
  nextAppRouterIntegration,
  tanStackStartIntegration,
  tanStackRouterSpaIntegration,
  effectHttpApiIntegration
];

export const detectCliIntegrations = (context: IntegrationContext): IntegrationDetection[] =>
  integrationAdapters.map((adapter) => adapter.detect(context));

export const integrationHandoffLines = (context: IntegrationContext): string[] => {
  const lines = integrationAdapters.flatMap((adapter) => adapter.handoffLines?.(context) ?? []);

  return lines.length
    ? lines
    : [
        `Route: Mount ${feedbackEndpointPath} with the host server framework using ${routePromptPath}.`
      ];
};

export const setupIntegrationActions = (context: IntegrationContext, apply: boolean): SetupAction[] =>
  integrationAdapters.flatMap((adapter) => adapter.setupActions?.(context, apply) ?? []);

export const integrationDoctorChecks = (context: IntegrationContext): CheckResult[] =>
  integrationAdapters.flatMap((adapter) => adapter.doctorChecks?.(context) ?? []);
