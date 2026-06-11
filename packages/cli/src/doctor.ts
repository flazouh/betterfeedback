import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { resolveCommand } from "package-manager-detector/commands";
import { readManifest } from "./manifest";
import type { CheckResult } from "./render";

type PackageManagerAgent = "npm" | "yarn" | "yarn@berry" | "pnpm" | "pnpm@6" | "bun" | "deno";

type PackageJson = {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  packageManager?: unknown;
  devEngines?: {
    packageManager?: unknown;
  };
  workspaces?: unknown;
};

type ComponentsJson = {
  style?: unknown;
  iconLibrary?: unknown;
  tailwind?: {
    css?: unknown;
    cssVariables?: unknown;
  };
  aliases?: {
    ui?: unknown;
    components?: unknown;
    utils?: unknown;
  };
};

type ProjectConfigJson = {
  compilerOptions?: {
    baseUrl?: unknown;
    paths?: unknown;
  };
};

const readPackageJson = (cwd: string): PackageJson | null => {
  const path = join(cwd, "package.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
};

type WorkspacePackage = {
  path: string;
  packageJson: PackageJson;
  name?: string;
};

const workspacePatterns = (pkg: PackageJson): string[] => {
  if (Array.isArray(pkg.workspaces)) {
    return pkg.workspaces.filter((workspace): workspace is string => typeof workspace === "string");
  }

  if (
    pkg.workspaces &&
    typeof pkg.workspaces === "object" &&
    "packages" in pkg.workspaces &&
    Array.isArray((pkg.workspaces as { packages?: unknown }).packages)
  ) {
    return (pkg.workspaces as { packages: unknown[] }).packages.filter(
      (workspace): workspace is string => typeof workspace === "string"
    );
  }

  return [];
};

const workspacePackageDirs = (cwd: string, pkg: PackageJson): string[] => {
  const dirs: string[] = [];

  for (const pattern of workspacePatterns(pkg)) {
    if (!pattern.endsWith("/*")) continue;

    const root = pattern.slice(0, -2);
    const absoluteRoot = join(cwd, root);
    if (!existsSync(absoluteRoot)) continue;

    for (const entry of readdirSync(absoluteRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;

      const packagePath = join(root, entry.name);
      if (existsSync(join(cwd, packagePath, "package.json"))) {
        dirs.push(packagePath);
      }
    }
  }

  return unique(dirs);
};

const workspacePackages = (cwd: string, rootPkg: PackageJson): WorkspacePackage[] =>
  workspacePackageDirs(cwd, rootPkg)
    .map((path) => {
      const packageJson = readPackageJson(join(cwd, path));
      if (!packageJson) return null;
      const name =
        typeof (packageJson as PackageJson & { name?: unknown }).name === "string"
          ? (packageJson as PackageJson & { name: string }).name
          : undefined;

      return {
        path,
        packageJson,
        ...(name ? { name } : {})
      };
    })
    .filter((workspacePackage): workspacePackage is WorkspacePackage => workspacePackage !== null);

const hasDependency = (pkg: PackageJson, name: string): boolean =>
  Boolean(pkg.dependencies?.[name] || pkg.devDependencies?.[name]);

const packageManagerFromSpec = (spec: unknown): PackageManagerAgent | null => {
  if (typeof spec === "object" && spec !== null && "name" in spec) {
    const namedSpec = spec as { name?: unknown; version?: unknown };
    if (typeof namedSpec.name !== "string") return null;
    const version = typeof namedSpec.version === "string" ? namedSpec.version : "";
    return packageManagerFromSpec(version ? `${namedSpec.name}@${version}` : namedSpec.name);
  }

  if (typeof spec !== "string") return null;

  const [name, version] = spec.split("@");
  const major = version ? Number.parseInt(version, 10) : Number.NaN;

  if (name === "bun" || name === "npm" || name === "deno") return name;
  if (name === "yarn") return Number.isFinite(major) && major >= 2 ? "yarn@berry" : "yarn";
  if (name === "pnpm") return Number.isFinite(major) && major <= 6 ? "pnpm@6" : "pnpm";
  return null;
};

const packageManagerFor = (cwd: string, pkg: PackageJson): PackageManagerAgent => {
  const fromPackageJson = packageManagerFromSpec(pkg.packageManager) ?? packageManagerFromSpec(pkg.devEngines?.packageManager);
  if (fromPackageJson) return fromPackageJson;

  if (existsSync(join(cwd, "bun.lock")) || existsSync(join(cwd, "bun.lockb"))) return "bun";
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (existsSync(join(cwd, "yarn.lock"))) return "yarn";
  if (existsSync(join(cwd, "package-lock.json")) || existsSync(join(cwd, "npm-shrinkwrap.json"))) return "npm";
  return "bun";
};

const commandToString = (command: { command: string; args: string[] } | null): string | null =>
  command ? [command.command, ...command.args].join(" ") : null;

const addDependencyCommand = (cwd: string, pkg: PackageJson, names: string[]): string => {
  const command = resolveCommand(packageManagerFor(cwd, pkg), "add", names);
  return commandToString(command) ?? `bun add ${names.join(" ")}`;
};

const addDevDependencyCommand = (cwd: string, pkg: PackageJson, name: string): string => {
  const agent = packageManagerFor(cwd, pkg);
  const devArgsByAgent: Record<PackageManagerAgent, string[]> = {
    npm: ["-D", name],
    yarn: ["-D", name],
    "yarn@berry": ["-D", name],
    pnpm: ["-D", name],
    "pnpm@6": ["-D", name],
    bun: ["-d", name],
    deno: ["--dev", name]
  };
  const command = resolveCommand(agent, "add", devArgsByAgent[agent]);
  return commandToString(command) ?? `bun add -d ${name}`;
};

const betterFeedbackDependencyChecks = (
  cwd: string,
  pkg: PackageJson,
  packages: WorkspacePackage[] = []
): CheckResult[] => {
  const required = [
    "@betterfeedback/core",
    "@betterfeedback/http",
    "@betterfeedback/next",
    "@betterfeedback/prisma",
    "@betterfeedback/react"
  ];
  const allPackageJsons = [pkg, ...packages.map((workspacePackage) => workspacePackage.packageJson)];
  const missing = required.filter((name) => !allPackageJsons.some((packageJson) => hasDependency(packageJson, name)));
  const packageDetails = packages.length > 0 ? ` across ${[".", ...packages.map((item) => item.path)].join(", ")}` : "";

  if (missing.length === 0) {
    return [
      {
        status: "pass",
        label: "Packages",
        message: "BetterFeedback package dependencies detected",
        detail: `${required.join(", ")}${packageDetails}`
      }
    ];
  }

  return [
    {
      status: "warn",
      label: "Packages",
      message: "BetterFeedback package dependencies are missing",
      detail: missing.join(", "),
      fix: `Run: ${addDependencyCommand(cwd, pkg, missing)}`
    }
  ];
};

const readIfExists = (cwd: string, path: string): string | null => {
  const absolutePath = join(cwd, path);
  if (!existsSync(absolutePath)) return null;
  return readFileSync(absolutePath, "utf8");
};

const requiredPermissionActions = [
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
];

const readComponentsJson = (cwd: string): ComponentsJson | null => {
  const body = readIfExists(cwd, "components.json");
  if (!body) return null;
  return JSON.parse(body) as ComponentsJson;
};

const findFirstExistingFile = (
  cwd: string,
  paths: string[]
): { path: string; body: string } | null => {
  for (const path of paths) {
    const body = readIfExists(cwd, path);
    if (body !== null) return { path, body };
  }

  return null;
};

const workspaceFileCandidates = (paths: string[], packages: WorkspacePackage[]): string[] =>
  unique([...paths, ...packages.flatMap((workspacePackage) => paths.map((path) => join(workspacePackage.path, path)))]);

const stripJsonComments = (body: string): string =>
  body
    .replace(/\\"|"(?:\\"|[^"])*"|(\/\/.*|\/\*[\s\S]*?\*\/)/g, (match, comment) => (comment ? "" : match))
    .replace(/,(?=\s*[}\]])/g, "");

const readProjectConfig = (cwd: string): ProjectConfigJson | null => {
  const body = readIfExists(cwd, "tsconfig.json") ?? readIfExists(cwd, "jsconfig.json");
  if (!body) return null;
  try {
    return JSON.parse(stripJsonComments(body)) as ProjectConfigJson;
  } catch {
    return null;
  }
};

const aliasToRelativePath = (alias: string): string | null => {
  if (alias.startsWith("@/")) return alias.slice(2);
  if (alias.startsWith("~/")) return alias.slice(2);
  if (alias.startsWith("./")) return alias.slice(2);
  if (alias.startsWith("/")) return alias.slice(1);
  return null;
};

const resolvePathAlias = (specifier: string, projectConfig: ProjectConfigJson | null): string[] => {
  const compilerOptions = projectConfig?.compilerOptions;
  const paths = compilerOptions?.paths;
  if (!paths || typeof paths !== "object" || Array.isArray(paths)) {
    return [];
  }

  const baseUrl = typeof compilerOptions?.baseUrl === "string" ? compilerOptions.baseUrl : ".";
  const resolved: string[] = [];

  for (const [pattern, targets] of Object.entries(paths)) {
    if (!Array.isArray(targets)) continue;
    const starIndex = pattern.indexOf("*");
    const match =
      starIndex === -1
        ? pattern === specifier
          ? ""
          : null
        : specifier.startsWith(pattern.slice(0, starIndex)) && specifier.endsWith(pattern.slice(starIndex + 1))
          ? specifier.slice(pattern.slice(0, starIndex).length, specifier.length - pattern.slice(starIndex + 1).length)
          : null;

    if (match === null) continue;

    for (const target of targets) {
      if (typeof target !== "string") continue;
      resolved.push(join(baseUrl, starIndex === -1 ? target : target.replace("*", match)));
    }
  }

  return resolved;
};

const aliasToCandidatePaths = (alias: string, projectConfig: ProjectConfigJson | null): string[] => {
  const resolved = resolvePathAlias(alias, projectConfig);
  if (resolved.length > 0) return resolved;

  const relativePath = aliasToRelativePath(alias);
  return relativePath ? [relativePath] : [];
};

const unique = <T>(values: T[]): T[] => [...new Set(values)];

const fileExistsWithTypeScriptExtension = (cwd: string, relativePath: string): boolean => {
  const candidates = relativePath.match(/\.[cm]?[tj]sx?$/)
    ? [relativePath]
    : [`${relativePath}.tsx`, `${relativePath}.ts`, `${relativePath}/index.tsx`, `${relativePath}/index.ts`];

  return candidates.some((candidate) => existsSync(join(cwd, candidate)));
};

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

const exportsBooleanConst = (body: string, name: string, value: boolean): boolean => {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedValue = value ? "true" : "false";
  return new RegExp(
    `(?:^|[;\\n])\\s*export\\s+const\\s+${escapedName}(?:\\s*:\\s*boolean)?\\s*=\\s*${escapedValue}\\s*(?:[;\\n]|$)`
  ).test(body);
};

const shadcnChecks = (cwd: string, packages: WorkspacePackage[] = []): CheckResult[] => {
  const found = findFirstExistingFile(cwd, workspaceFileCandidates(["components.json"], packages));
  const components = found ? (JSON.parse(found.body) as ComponentsJson) : null;
  const configRoot = found ? dirname(found.path) : ".";
  const configCwd = join(cwd, configRoot);
  const projectConfig = readProjectConfig(configCwd);

  if (!components) {
    return [
      {
        status: "warn",
        label: "shadcn UI",
        message: "components.json not found",
        detail:
          "BetterFeedback will use the Godmode fallback widget until local shadcn primitives are wired. Godmode is Luminar: /Users/ace/personal/godmode is the canonical fallback UI source of truth.",
        fix: "Add shadcn/ui or adapt betterfeedback/components/feedback-widget.tsx to your existing component system."
      }
    ];
  }

  const checks: CheckResult[] = [
    {
      status: "pass",
      label: "shadcn UI",
      message: "components.json detected",
      detail: `${found?.path ?? "components.json"}; style: ${typeof components.style === "string" ? components.style : "unknown"}`
    }
  ];

  if (components.style === "new-york") {
    checks.push({
      status: "pass",
      label: "shadcn style",
      message: "new-york style detected"
    });
  } else {
    checks.push({
      status: "warn",
      label: "shadcn style",
      message: "shadcn style is not new-york",
      detail: typeof components.style === "string" ? components.style : "missing style",
      fix: "BetterFeedback can still work, but compare generated UI against your local shadcn style before shipping."
    });
  }

  if (typeof components.tailwind?.css === "string" && components.tailwind.css.length > 0) {
    checks.push({
      status: "pass",
      label: "shadcn CSS",
      message: "Tailwind CSS entry detected",
      detail: components.tailwind.css
    });
  } else {
    checks.push({
      status: "warn",
      label: "shadcn CSS",
      message: "Tailwind CSS entry is missing from components.json",
      fix: "Set tailwind.css so an agent can place BetterFeedback styles beside the app's shadcn tokens."
    });
  }

  if (components.tailwind?.cssVariables === true) {
    checks.push({
      status: "pass",
      label: "shadcn tokens",
      message: "CSS variables enabled"
    });
  } else {
    checks.push({
      status: "warn",
      label: "shadcn tokens",
      message: "CSS variables are not enabled",
      fix: "Enable shadcn CSS variables or adapt the BetterFeedback widget to hardcoded local tokens."
    });
  }

  if (components.iconLibrary === "lucide") {
    checks.push({
      status: "pass",
      label: "shadcn icons",
      message: "lucide icon library detected"
    });
  } else {
    checks.push({
      status: "warn",
      label: "shadcn icons",
      message: "lucide icon library is not declared",
      detail: typeof components.iconLibrary === "string" ? components.iconLibrary : "missing iconLibrary",
      fix: "Set iconLibrary to lucide in components.json or verify generated BetterFeedback icons against your local icon set."
    });
  }

  const aliases = components.aliases;
  if (
    typeof aliases?.ui === "string" &&
    typeof aliases.components === "string" &&
    typeof aliases.utils === "string"
  ) {
    checks.push({
      status: "pass",
      label: "shadcn aliases",
      message: "component aliases detected",
      detail: `${aliases.ui}, ${aliases.components}, ${aliases.utils}`
    });
  } else {
    checks.push({
      status: "warn",
      label: "shadcn aliases",
      message: "component aliases are incomplete",
      fix: "Complete components.json aliases so generated UI can import local Button, Card, Badge, and cn utilities."
    });
  }

  if (typeof aliases?.ui === "string" && typeof aliases.utils === "string") {
    const uiRoots = aliasToCandidatePaths(aliases.ui, projectConfig);
    const utilsPaths = aliasToCandidatePaths(aliases.utils, projectConfig);
    const primitivePaths = (name: string): string[] =>
      unique([
        ...aliasToCandidatePaths(`${aliases.ui}/${name}`, projectConfig),
        ...uiRoots.map((uiRoot) => `${uiRoot}/${name}`)
      ]);
    const required = [
      {
        name: "Button",
        paths: primitivePaths("button")
      },
      {
        name: "Card",
        paths: primitivePaths("card")
      },
      {
        name: "Badge",
        paths: primitivePaths("badge")
      },
      { name: "cn", paths: unique(utilsPaths) }
    ];

    if (required.every((item) => item.paths.length > 0)) {
      const missing = required.filter((item) =>
        item.paths.every((candidate) => !fileExistsWithTypeScriptExtension(configCwd, candidate))
      );

      if (missing.length === 0) {
        checks.push({
          status: "pass",
          label: "shadcn primitives",
          message: "local Button Card Badge and cn files detected"
        });
      } else {
        checks.push({
          status: "warn",
          label: "shadcn primitives",
          message: "local shadcn primitive files are incomplete",
          detail: missing.map((item) => `${item.name}: ${item.paths.join(" or ")}`).join(", "),
          fix: "Add the missing local shadcn primitive files or keep BetterFeedback using its generated fallback primitives."
        });
      }
    } else {
      checks.push({
        status: "warn",
        label: "shadcn primitives",
        message: "shadcn aliases cannot be resolved to local files",
        detail: `${aliases.ui}, ${aliases.utils}`,
        fix: "Use local file aliases such as @/components/ui and @/lib/utils, or adapt generated imports manually."
      });
    }
  }

  return checks;
};

const nextRouteChecks = (cwd: string): CheckResult[] => {
  const candidates = [
    "app/api/betterfeedback/feedback/route.ts",
    "app/api/betterfeedback/feedback/route.tsx",
    "src/app/api/betterfeedback/feedback/route.ts",
    "src/app/api/betterfeedback/feedback/route.tsx"
  ];
  const found = candidates
    .map((path) => ({ path, body: readIfExists(cwd, path) }))
    .find((candidate): candidate is { path: string; body: string } => candidate.body !== null);

  if (!found) {
    return [
      {
        status: "warn",
        label: "Next route",
        message: "BetterFeedback API route is not mounted",
        detail: candidates.join(", "),
        fix: "Create app/api/betterfeedback/feedback/route.ts and re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers."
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
        fix: "Re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers."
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
        fix: "Re-export GET, POST, PUT, PATCH, DELETE, and runtime from betterfeedback/route-handlers."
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

const prismaConfigCandidates = ["prisma.config.ts", "prisma.config.mts", "prisma.config.cts", "prisma.config.js"];

const prismaSetupChecks = (
  cwd: string,
  pkg: PackageJson,
  schemaPrefix: string,
  packages: WorkspacePackage[] = []
): CheckResult[] => {
  const checks: CheckResult[] = [];
  const prismaConfig = findFirstExistingFile(cwd, workspaceFileCandidates(prismaConfigCandidates, packages));
  const hostSchema = findFirstExistingFile(cwd, workspaceFileCandidates(["prisma/schema.prisma"], packages));
  const prismaPackage =
    packages.find((workspacePackage) => hasDependency(workspacePackage.packageJson, "prisma")) ?? null;
  const scriptPackage =
    [pkg, ...packages.map((workspacePackage) => workspacePackage.packageJson)].find((packageJson) => {
      const scripts = packageJson.scripts ?? {};
      return typeof scripts["db:validate"] === "string" || typeof scripts["db:migrate"] === "string";
    }) ?? pkg;
  const scripts = scriptPackage.scripts ?? {};
  const requiredScripts = ["db:validate", "db:migrate"];
  const missingScripts = requiredScripts.filter((name) => typeof scripts[name] !== "string");

  checks.push(
    hasDependency(pkg, "prisma") || prismaPackage
      ? {
          status: "pass",
          label: "Prisma CLI",
          message: "Prisma CLI dependency detected",
          ...(prismaPackage ? { detail: prismaPackage.path } : {})
        }
      : {
          status: "warn",
          label: "Prisma CLI",
          message: "Prisma CLI dependency not detected",
          fix: `Run: ${addDevDependencyCommand(cwd, pkg, "prisma")}`
        }
  );

  if (!prismaConfig) {
    checks.push({
      status: "warn",
      label: "Prisma config",
      message: "Prisma config file not found",
      detail: workspaceFileCandidates(prismaConfigCandidates, packages).join(", "),
      fix: "Add prisma.config.ts pointing at prisma/schema.prisma and the app's DATABASE_URL."
    });
  } else {
    const hasSchemaPath = prismaConfig.body.includes("prisma/schema.prisma");
    const hasDatabaseUrl = prismaConfig.body.includes("DATABASE_URL");

    checks.push(
      hasSchemaPath && hasDatabaseUrl
        ? {
            status: "pass",
            label: "Prisma config",
            message: "Prisma config points at schema and DATABASE_URL",
            detail: prismaConfig.path
          }
        : {
            status: "warn",
            label: "Prisma config",
            message: "Prisma config may not point at the BetterFeedback schema path",
            detail: prismaConfig.path,
            fix: "Configure Prisma with schema: prisma/schema.prisma and datasource.url from DATABASE_URL."
          }
    );
  }

  if (!hostSchema) {
    checks.push({
      status: "warn",
      label: "Host Prisma schema",
      message: "host Prisma schema not found",
      detail: workspaceFileCandidates(["prisma/schema.prisma"], packages).join(", "),
      fix: "Merge .betterfeedback/prisma/schema.prisma into the host Prisma schema before running migrations."
    });
  } else if (!hostSchema.body.includes(`@@map("${schemaPrefix}feedback")`)) {
    checks.push({
      status: "warn",
      label: "Host Prisma schema",
      message: "BetterFeedback models are not merged into the host schema",
      detail: hostSchema.path,
      fix: `Merge the generated BetterFeedback models into ${hostSchema.path} and review table prefixes before migrating.`
    });
  } else {
    checks.push({
      status: "pass",
      label: "Host Prisma schema",
      message: "BetterFeedback models detected in host Prisma schema",
      detail: hostSchema.path
    });
  }

  checks.push(
    missingScripts.length === 0
      ? {
          status: "pass",
          label: "Database scripts",
          message: "Prisma validation and migration scripts detected",
          detail: requiredScripts.join(", ")
        }
      : {
          status: "warn",
          label: "Database scripts",
          message: "Prisma setup scripts are missing",
          detail: missingScripts.join(", "),
          fix: 'Add package.json scripts: "db:validate": "bun prisma validate", "db:migrate": "bun prisma migrate deploy"'
        }
  );

  return checks;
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

const currentUserSetupCheck = (cwd: string): CheckResult => {
  const body = readIfExists(cwd, "betterfeedback/current-user.ts");

  if (!body) {
    return {
      status: "fail",
      label: "Current user",
      message: "required generated file is missing",
      detail: "betterfeedback/current-user.ts",
      fix: "Restore the missing file or rerun betterfeedback init and review the diff."
    };
  }

  if (body.includes("Replace this with your app's auth/session lookup.") && body.includes("return null")) {
    return {
      status: "warn",
      label: "Current user",
      message: "current-user adapter is still the generated stub",
      detail: "betterfeedback/current-user.ts",
      fix: "Wire this file to the host app auth/session lookup."
    };
  }

  const config = readIfExists(cwd, "betterfeedback/config.ts");

  if (!configReferencesAdapter(config, "currentUser")) {
    return {
      status: "fail",
      label: "Current user",
      message: "current-user adapter is not wired into BetterFeedback",
      detail: "betterfeedback/config.ts",
      fix: "Import currentUser from betterfeedback/current-user.ts and pass currentUser to betterFeedbackConfig."
    };
  }

  return {
    status: "pass",
    label: "Current user",
    message: "current-user adapter appears customized"
  };
};

const repositorySetupChecks = (cwd: string): CheckResult[] => {
  const checked = checkStub(
    cwd,
    "betterfeedback/repository.ts",
    "Repository",
    "BetterFeedback repository is not wired yet",
    "repository adapter appears customized",
    "repository adapter is still the generated stub",
    "Replace the stub with createPrismaBetterFeedbackRepository(prisma)."
  );

  if (checked.status !== "pass") {
    return [checked];
  }

  const config = readIfExists(cwd, "betterfeedback/config.ts");

  if (!configReferencesAdapter(config, "repository")) {
    return [
      {
        status: "fail",
        label: "Repository",
        message: "repository adapter is not wired into BetterFeedback",
        detail: "betterfeedback/config.ts",
        fix: "Import repository from betterfeedback/repository.ts and pass repository to betterFeedbackConfig."
      }
    ];
  }

  const repositoryBody = readIfExists(cwd, "betterfeedback/repository.ts") ?? "";
  const repositoryCode = withoutComments(repositoryBody);
  const usesKnownMergeCapableAdapter =
    repositoryCode.includes("createPrismaBetterFeedbackRepository") ||
    repositoryCode.includes("InMemoryBetterFeedbackRepository");
  const supportsMergeData = /\bmergeFeedbackData\b/.test(repositoryCode);

  if (!usesKnownMergeCapableAdapter && !supportsMergeData) {
    return [
      checked,
      {
        status: "warn",
        label: "Repository merge policies",
        message: "custom repository does not advertise merge data movement",
        detail: "betterfeedback/repository.ts",
        fix: "Implement mergeFeedbackData for explicit copy/move merge policies, or document that this app only supports leave-in-place merges."
      }
    ];
  }

  return [checked];
};

const rateLimitSetupCheck = (cwd: string): CheckResult => {
  const checked = checkStub(
    cwd,
    "betterfeedback/rate-limit.ts",
    "Rate limits",
    "BetterFeedback rate limits are not wired yet",
    "rate-limit adapter appears customized",
    "rate-limit adapter is still permissive",
    "Wire host-owned rate limits for feedback.create, feedback.vote, feedback.comment, and attachment.upload."
  );

  if (checked.status !== "pass") {
    return checked;
  }

  const config = readIfExists(cwd, "betterfeedback/config.ts");

  if (!configReferencesAdapter(config, "rateLimit")) {
    return {
      status: "fail",
      label: "Rate limits",
      message: "rate-limit adapter is not wired into BetterFeedback",
      detail: "betterfeedback/config.ts",
      fix: "Import rateLimit from betterfeedback/rate-limit.ts and pass it to betterFeedbackConfig."
    };
  }

  return checked;
};

const hasBroadWriteSurface = (cwd: string): boolean => {
  const bodies = [
    "betterfeedback/repository.ts",
    "prisma/seed.sql",
    "prisma/schema.prisma",
    ".betterfeedback/prisma/schema.prisma",
    ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
    ".betterfeedback/prisma/seed.sql"
  ]
    .map((path) => readIfExists(cwd, path))
    .filter((body): body is string => body !== null)
    .join("\n");

  if (!bodies) return false;

  const hasBroadVisibility =
    /\bvisibility\s*:\s*["'](?:public|authenticated)["']/.test(bodies) ||
    /"visibility"\s+text\s+NOT NULL\s+DEFAULT\s+'(?:public|authenticated)'/.test(bodies) ||
    /visibility\s+String\s+@default\("(?:public|authenticated)"\)/.test(bodies);
  const hasWriteSubmissionMode =
    /\bsubmissionMode\s*:\s*["'](?:public_post|moderated_post|private_report)["']/.test(bodies) ||
    /"submissionMode"\s+text\s+NOT NULL\s+DEFAULT\s+'(?:public_post|moderated_post|private_report)'/.test(bodies) ||
    /submissionMode\s+String\s+@default\("(?:public_post|moderated_post|private_report)"\)/.test(bodies);

  return hasBroadVisibility && hasWriteSubmissionMode;
};

const generatedDataBodies = (cwd: string): string =>
  [
    "betterfeedback/repository.ts",
    "prisma/seed.sql",
    "prisma/schema.prisma",
    ".betterfeedback/prisma/schema.prisma",
    ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
    ".betterfeedback/prisma/seed.sql"
  ]
    .map((path) => readIfExists(cwd, path))
    .filter((body): body is string => body !== null)
    .join("\n");

const hasPrivateReportBoard = (cwd: string): boolean => {
  const bodies = generatedDataBodies(cwd);
  return (
    /\bsubmissionMode\s*:\s*["']private_report["']/.test(bodies) ||
    /"submissionMode"\s+text\s+NOT NULL\s+DEFAULT\s+'private_report'/.test(bodies) ||
    /submissionMode\s+String\s+@default\("private_report"\)/.test(bodies)
  );
};

const rateLimitAppearsEnforced = (cwd: string): boolean => {
  const body = readIfExists(cwd, "betterfeedback/rate-limit.ts");
  const config = readIfExists(cwd, "betterfeedback/config.ts");

  if (!body || !configReferencesAdapter(config, "rateLimit")) {
    return false;
  }

  if (body.includes("BetterFeedback rate limits are not wired yet")) {
    return false;
  }

  return /allow\s*:\s*false/.test(body) || body.includes("retryAfterSeconds") || body.includes("checkHostLimiter");
};

const productionRateLimitCheck = (cwd: string): CheckResult => {
  if (!hasBroadWriteSurface(cwd)) {
    return {
      status: "pass",
      label: "Production rate limits",
      message: "no public or authenticated write surface detected"
    };
  }

  if (rateLimitAppearsEnforced(cwd)) {
    return {
      status: "pass",
      label: "Production rate limits",
      message: "host rate limits appear enforced for broad write surfaces"
    };
  }

  return {
    status: "warn",
    label: "Production rate limits",
    message: "public or authenticated write surfaces need host rate limits",
    detail: "feedback.create, feedback.vote, feedback.comment, attachment.upload",
    fix: "Wire betterfeedback/rate-limit.ts to a real limiter before exposing broad write surfaces to production users."
  };
};

const permissionSetupCheck = (cwd: string): CheckResult => {
  const body = readIfExists(cwd, "betterfeedback/permissions.ts");
  const checked = checkStub(
    cwd,
    "betterfeedback/permissions.ts",
    "Permissions",
    "BetterFeedback permissions are not wired yet",
    "permission adapter appears customized",
    "permission adapter is still fail-closed",
    "Wire capability checks for board.view, feedback.create, feedback.vote, and feedback.comment."
  );

  if (checked.status !== "pass") {
    return checked;
  }

  const config = readIfExists(cwd, "betterfeedback/config.ts");

  if (!configReferencesPropertyValue(config, "permissions", "can")) {
    return {
      status: "fail",
      label: "Permissions",
      message: "permission adapter is not wired into BetterFeedback",
      detail: "betterfeedback/config.ts",
      fix: "Import can from betterfeedback/permissions.ts and pass permissions: can to betterFeedbackConfig."
    };
  }

  const permissionBody = withoutComments(body ?? "");
  const missingActions = requiredPermissionActions.filter((action) => !permissionBody.includes(action));

  if (missingActions.length > 0) {
    return {
      status: "warn",
      label: "Permissions",
      message: "permission adapter may be missing BetterFeedback actions",
      detail: missingActions.join(", "),
      fix: "Update betterfeedback/permissions.ts to explicitly allow or deny every current BetterFeedback action."
    };
  }

  return checked;
};

const notificationSetupChecks = (cwd: string): CheckResult[] => {
  const body = readIfExists(cwd, "betterfeedback/notifications.ts");
  const config = readIfExists(cwd, "betterfeedback/config.ts");

  if (!body) {
    return [
      {
        status: "fail",
        label: "Notifications",
        message: "required generated file is missing",
        detail: "betterfeedback/notifications.ts",
        fix: "Restore the missing file or rerun betterfeedback init and review the diff."
      }
    ];
  }

  if (exportsBooleanConst(body, "notificationsDisabled", true)) {
    return [
      {
        status: "pass",
        label: "Notifications",
        message: "notifications are intentionally disabled",
        detail: "Enable createResendNotificationAdapter(...) or a host notification adapter when email is needed."
      }
    ];
  }

  if (body.includes("BetterFeedback notifications are not wired yet")) {
    return [
      {
        status: "warn",
        label: "Notifications",
        message: "notification adapter is still disabled",
        detail: "betterfeedback/notifications.ts",
        fix: "Wire createResendNotificationAdapter(...) or your host app notification pipeline, or export notificationsDisabled = true when email is intentionally off."
      }
    ];
  }

  const checks: CheckResult[] = [
    {
      status: "pass",
      label: "Notifications",
      message: "notification adapter appears customized"
    }
  ];

  if (!configReferencesAdapter(config, "notifications")) {
    checks.push({
      status: "fail",
      label: "Notifications",
      message: "notification adapter is not wired into BetterFeedback",
      detail: "betterfeedback/config.ts",
      fix: "Import notifications from betterfeedback/notifications.ts and pass notifications to betterFeedbackConfig."
    });
  }

  if (body.includes("notificationRecipients") && !configReferencesAdapter(config, "notificationRecipients")) {
    checks.push({
      status: "warn",
      label: "Notification recipients",
      message: "notification recipient adapter is not wired into BetterFeedback",
      detail: "betterfeedback/config.ts",
      fix: "Import notificationRecipients from betterfeedback/notifications.ts and pass notificationRecipients to betterFeedbackConfig."
    });
  }

  checks.push(
    configReferencesAdapter(config, "notificationPreferences")
      ? {
          status: "pass",
          label: "Notification preferences",
          message: "notification preference adapter appears wired",
          detail: "Recipient preferences are checked before provider delivery."
        }
      : {
          status: "warn",
          label: "Notification preferences",
          message: "enabled notifications are missing preference filtering",
          detail: "betterfeedback/config.ts",
          fix: "Add notificationPreferences to betterFeedbackConfig, for example createRepositoryNotificationPreferenceAdapter(repository), before sending production email."
        }
  );

  if (configReferencesAdapter(config, "notificationPreferences")) {
    checks.push(notificationManageRouteCheck(cwd));
  }

  return checks;
};

const sourceRoots = ["app", "src/app", "pages", "src/pages", "betterfeedback"] as const;
const sourceExtensions = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts"] as const;

const sourceFiles = (cwd: string): string[] => {
  const files: string[] = [];

  const visit = (relativePath: string): void => {
    const absolutePath = join(cwd, relativePath);
    if (!existsSync(absolutePath)) return;

    for (const entry of readdirSync(absolutePath, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "dist") {
        continue;
      }

      const child = join(relativePath, entry.name);

      if (entry.isDirectory()) {
        visit(child);
        continue;
      }

      if (entry.isFile() && sourceExtensions.some((extension) => child.endsWith(extension))) {
        files.push(child);
      }
    }
  };

  for (const root of sourceRoots) {
    visit(root);
  }

  return [...new Set(files)];
};

const notificationManageRouteCheck = (cwd: string): CheckResult => {
  const found = sourceFiles(cwd)
    .map((path) => ({ path, body: readIfExists(cwd, path) }))
    .find(
      (candidate): candidate is { path: string; body: string } =>
        candidate.body !== null &&
        candidate.body.includes("verifyNotificationPreferenceToken") &&
        candidate.body.includes("createNotificationPreferenceInputFromToken")
    );

  if (found) {
    return {
      status: "pass",
      label: "Notification manage route",
      message: "signed unsubscribe/manage token handling detected",
      detail: found.path
    };
  }

  return {
    status: "warn",
    label: "Notification manage route",
    message: "notification preferences are wired but no signed manage route was detected",
    detail: "verifyNotificationPreferenceToken + createNotificationPreferenceInputFromToken",
    fix: "Add a host-owned unsubscribe/manage route that verifies recipient-bound tokens, applies host rate limits, and writes only the intended item or board preference."
  };
};

const scopeSetupCheck = (cwd: string, mode: "single-scope" | "scoped"): CheckResult => {
  const body = readIfExists(cwd, "betterfeedback/scope.ts");
  const config = readIfExists(cwd, "betterfeedback/config.ts");

  if (!body) {
    return {
      status: "fail",
      label: "Scope",
      message: "required generated file is missing",
      detail: "betterfeedback/scope.ts",
      fix: "Restore the missing file or rerun betterfeedback init and review the diff."
    };
  }

  if (!configReferencesAdapter(config, "resolveScope")) {
    return {
      status: "fail",
      label: "Scope",
      message: "scope resolver is not wired into BetterFeedback",
      detail: "betterfeedback/config.ts",
      fix: "Import resolveScope from betterfeedback/scope.ts and pass it to betterFeedbackConfig."
    };
  }

  if (mode === "single-scope") {
    return {
      status: "pass",
      label: "Scope",
      message: "single-scope mode does not require a scope resolver",
      detail: "Scoped installs must replace betterfeedback/scope.ts with a host-owned resolver."
    };
  }

  if (
    body.includes("Single-scope apps may keep returning null.") &&
    body.includes("Scoped apps should return the active organization/workspace/project.") &&
    body.includes("return null")
  ) {
    return {
      status: "fail",
      label: "Scope",
      message: "scoped mode still uses the generated null resolver",
      detail: "betterfeedback/scope.ts",
      fix: "Return the active organization, workspace, project, team, product, environment, or custom scope from resolveScope."
    };
  }

  return {
    status: "pass",
    label: "Scope",
    message: "scoped mode resolver appears customized"
  };
};

const referencesIdentifier = (body: string | null, identifier: string): boolean =>
  Boolean(body?.includes(identifier));

const configReferencesAdapter = (body: string | null, identifier: string): boolean => {
  if (!body) return false;

  const configStart = body.indexOf("betterFeedbackConfig");
  const configBody = configStart >= 0 ? body.slice(configStart) : body;

  return new RegExp(`(?:\\b${identifier}\\s*(?:,|})|:\\s*${identifier}\\b)`).test(configBody);
};

const configReferencesPropertyValue = (body: string | null, property: string, value: string): boolean => {
  if (!body) return false;

  const configStart = body.indexOf("betterFeedbackConfig");
  const configBody = configStart >= 0 ? body.slice(configStart) : body;

  return new RegExp(`\\b${property}\\s*:\\s*${value}\\b`).test(configBody);
};

const withoutComments = (body: string): string =>
  body
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const storageIsConfigured = (body: string): boolean => {
  const code = withoutComments(body);
  return (
    /(?:^|[;\n])\s*export\s+const\s+storage(?:\s*:[^=]+)?\s*=\s*\{/.test(code) &&
    /\bcreateUpload\b/.test(code) &&
    /\bgetDownloadUrl\b/.test(code) &&
    /\bdeleteObject\b/.test(code)
  );
};

const attachmentValidationIsConfigured = (body: string): boolean => {
  const code = withoutComments(body);
  return (
    /(?:^|[;\n])\s*export\s+const\s+attachments(?:\s*:[^=]+)?\s*=\s*\{/.test(code) &&
    /\ballowedContentTypes\b/.test(code) &&
    /\bmaxByteSize\b/.test(code) &&
    /\bmaxPerFeedback\b/.test(code)
  );
};

const hasUnsafePublicStorageHint = (body: string): boolean =>
  /public-read|acl:\s*["']public|permanent public|publicUrl|NEXT_PUBLIC_.*BUCKET/i.test(body);

const attachmentSetupChecks = (
  cwd: string,
  mode: "single-scope" | "scoped" = "single-scope"
): CheckResult[] => {
  const config = readIfExists(cwd, "betterfeedback/config.ts");
  const storage = readIfExists(cwd, "betterfeedback/storage.ts");

  if (!storage) {
    return [
      {
        status: "warn",
        label: "Attachments",
        message: "attachment storage glue is missing",
        detail: "betterfeedback/storage.ts",
        fix: "Run betterfeedback upgrade --apply, then review betterfeedback/storage.ts before enabling uploads."
      }
    ];
  }

  const configReferencesStorage = configReferencesAdapter(config, "storage");
  const configReferencesAttachments = configReferencesAdapter(config, "attachments");
  const hasStorage = storageIsConfigured(storage);
  const hasValidation = attachmentValidationIsConfigured(storage);

  if (!hasStorage && !hasValidation) {
    return [
      {
        status: "pass",
        label: "Attachments",
        message: "attachments are disabled",
        detail: "Enable both storage and attachments validation in betterfeedback/storage.ts when uploads are needed."
      }
    ];
  }

  if (hasStorage !== hasValidation) {
    return [
      {
        status: "fail",
        label: "Attachments",
        message: "attachment setup is partial",
        detail: hasStorage ? "storage configured without attachment validation" : "attachment validation configured without storage",
        fix: "Configure both storage and attachments validation, or set both exports to undefined to keep uploads disabled."
      }
    ];
  }

  if (!configReferencesStorage || !configReferencesAttachments) {
    return [
      {
        status: "fail",
        label: "Attachments",
        message: "attachment config is not wired into BetterFeedback",
        detail: "betterfeedback/config.ts",
        fix: "Import storage and attachments from betterfeedback/storage.ts and pass both to betterFeedbackConfig."
      }
    ];
  }

  if (hasUnsafePublicStorageHint(storage)) {
    const hasSensitiveAttachmentContext = mode === "scoped" || hasPrivateReportBoard(cwd);

    if (hasSensitiveAttachmentContext) {
      return [
        {
          status: "fail",
          label: "Attachments",
          message: "unsafe public attachment URLs are not allowed for private or scoped feedback",
          detail: mode === "scoped" ? "scoped install" : "private report board",
          fix: "Replace public attachment URLs with permission-gated access or expiring signed URLs before enabling uploads."
        }
      ];
    }

    return [
      {
        status: "warn",
        label: "Attachments",
        message: "attachment storage may expose public URLs",
        detail: "betterfeedback/storage.ts",
        fix: "Use permission-gated or expiring signed URLs for private, internal, or scoped feedback attachments."
      }
    ];
  }

  return [
    {
      status: "pass",
      label: "Attachments",
      message: "attachment storage and validation appear configured"
    }
  ];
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
        status: "pass",
        label: "Workspace",
        message: "single-package app detected",
        detail: "No workspace config found; BetterFeedback supports single-package apps."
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
      status: "pass",
      label: "Effect",
      message: hasDependency(pkg, "effect") ? "Effect dependency detected" : "Effect is internal to BetterFeedback",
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

    const packages = workspacePackages(cwd, pkg);
    checks.push(...betterFeedbackDependencyChecks(cwd, pkg, packages));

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
      ...shadcnChecks(cwd, packages),
      ...nextRouteChecks(cwd),
      ...prismaSetupChecks(cwd, pkg, manifest.manifest.schemaPrefix, packages),
      currentUserSetupCheck(cwd),
      scopeSetupCheck(cwd, manifest.manifest.mode),
      permissionSetupCheck(cwd),
      rateLimitSetupCheck(cwd),
      productionRateLimitCheck(cwd),
      ...attachmentSetupChecks(cwd, manifest.manifest.mode),
      ...notificationSetupChecks(cwd),
      ...repositorySetupChecks(cwd),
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
        "betterfeedback/components/moderation-panel.tsx",
        "Moderation UI",
        "BetterFeedbackModerationPanel",
        "moderation panel wrapper is present",
        "moderation panel wrapper is missing or edited away",
        "Restore the app-owned moderation panel or render an equivalent permission-gated component."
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
      ),
      checkFileContains(
        cwd,
        ".betterfeedback/prisma/seed.sql",
        "Seed",
        `INSERT INTO "${manifest.manifest.schemaPrefix}boards"`,
        "Postgres seed artifact uses manifest prefix",
        "Postgres seed artifact is missing or does not match manifest prefix",
        "Review .betterfeedback/prisma/seed.sql, adapt board scope/name, and run it after migrations."
      )
    );
  } else if (manifest.reason === "unsupported-version") {
    checks.push({
      status: "fail",
      label: "Manifest",
      message: ".betterfeedback/manifest.json uses an unsupported version",
      detail: manifest.detail,
      fix: "Upgrade the BetterFeedback CLI before changing this install."
    });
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
