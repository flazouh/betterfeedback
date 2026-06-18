import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { readManifest } from "./manifest";
import { detectWorkspacePackages, workspaceFileCandidates, type PackageJson, type WorkspacePackage } from "./ui-profile";

export type SetupActionStatus = "ready" | "planned" | "applied" | "blocked";
export type SetupActionKey = "next-route" | "prisma-schema" | "repository";

export type SetupAction = {
  key: SetupActionKey;
  label: string;
  status: SetupActionStatus;
  message: string;
  path?: string;
  detail?: string;
  promptPath?: string;
};

export type SetupResult =
  | {
      ok: true;
      applied: boolean;
      actions: SetupAction[];
      summary: Record<SetupActionStatus, number>;
    }
  | {
      ok: false;
      reason: "missing-manifest" | "invalid-manifest" | "unsupported-manifest-version" | "missing-package-json";
      path: string;
      detail?: string;
    };

const readPackageJson = (cwd: string): PackageJson | null => {
  const path = join(cwd, "package.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
};

const readIfExists = (cwd: string, path: string): string | null => {
  const absolutePath = join(cwd, path);
  if (!existsSync(absolutePath)) return null;
  return readFileSync(absolutePath, "utf8");
};

const unique = <T>(values: T[]): T[] => [...new Set(values)];

const withoutComments = (body: string): string => body.replace(/\/\/.*$/gmu, "").replace(/\/\*[\s\S]*?\*\//gu, "");

const withoutExtension = (path: string): string => path.replace(/\.[cm]?[tj]sx?$/u, "");

const relativeImport = (fromDir: string, toPath: string): string => {
  const value = withoutExtension(relative(fromDir, toPath).replaceAll("\\", "/"));
  return value.startsWith(".") ? value : `./${value}`;
};

const hasDependency = (pkg: PackageJson, dependencyName: string): boolean =>
  Boolean(pkg.dependencies?.[dependencyName] ?? pkg.devDependencies?.[dependencyName]);

const nextConfigCandidates = ["next.config.js", "next.config.mjs", "next.config.ts", "next.config.mts"];

const hasNextConfig = (cwd: string, packagePath = ""): boolean =>
  nextConfigCandidates.some((path) => existsSync(join(cwd, packagePath, path)));

const isNextPackage = (cwd: string, pkg: PackageJson, packagePath = ""): boolean =>
  hasDependency(pkg, "next") || hasNextConfig(cwd, packagePath);

const routeRootCandidates = (cwd: string, pkg: PackageJson, packages: WorkspacePackage[]): string[] =>
  unique([
    ...(isNextPackage(cwd, pkg) ? ["app", "src/app"] : []),
    ...packages.flatMap((workspacePackage) => {
      if (!isNextPackage(cwd, workspacePackage.packageJson, workspacePackage.path)) return [];
      return [join(workspacePackage.path, "app"), join(workspacePackage.path, "src/app")];
    })
  ]);

export const nextRouteCandidatePaths = (cwd: string, pkg: PackageJson, packages: WorkspacePackage[] = []): string[] =>
  unique(
    routeRootCandidates(cwd, pkg, packages).flatMap((root) => [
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

const planNextRoute = (cwd: string, pkg: PackageJson, packages: WorkspacePackage[], apply: boolean): SetupAction => {
  const candidates = nextRouteCandidatePaths(cwd, pkg, packages);
  const existing = candidates
    .map((path) => ({ path, body: readIfExists(cwd, path) }))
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
          promptPath: ".betterfeedback/prompts/route-handler.md"
        };
  }

  const roots = routeRootCandidates(cwd, pkg, packages).filter((path) => existsSync(join(cwd, path)));
  if (roots.length !== 1) {
    return {
      key: "next-route",
      label: "Next route",
      status: "blocked",
      message: roots.length === 0 ? "no Next.js App Router root found" : "multiple App Router roots found",
      detail: roots.length > 0 ? roots.join(", ") : "Next package or next.config.* not detected in root/workspace packages",
      promptPath: ".betterfeedback/prompts/route-handler.md"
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
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  const path = routePathForRoot(root);
  if (apply) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), routeBody(cwd, path));
  }

  return {
    key: "next-route",
    label: "Next route",
    status: apply ? "applied" : "planned",
    path,
    message: apply ? "mounted BetterFeedback route" : "would mount BetterFeedback route"
  };
};

const planPrismaSchema = (cwd: string, packages: WorkspacePackage[], schemaPrefix: string, apply: boolean): SetupAction => {
  const generatedPath = ".betterfeedback/prisma/schema.prisma";
  const generated = readIfExists(cwd, generatedPath);
  const hostSchemas = workspaceFileCandidates(["prisma/schema.prisma"], packages).filter((path) => existsSync(join(cwd, path)));

  if (hostSchemas.length !== 1) {
    return {
      key: "prisma-schema",
      label: "Prisma schema",
      status: "blocked",
      message: hostSchemas.length === 0 ? "no host Prisma schema found" : "multiple host Prisma schemas found",
      detail: hostSchemas.length > 0 ? hostSchemas.join(", ") : workspaceFileCandidates(["prisma/schema.prisma"], packages).join(", "),
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  const path = hostSchemas[0];
  if (!path) {
    return {
      key: "prisma-schema",
      label: "Prisma schema",
      status: "blocked",
      message: "no host Prisma schema found",
      detail: workspaceFileCandidates(["prisma/schema.prisma"], packages).join(", "),
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  const hostSchema = readFileSync(join(cwd, path), "utf8");
  if (hostSchema.includes(`@@map("${schemaPrefix}feedback")`)) {
    return {
      key: "prisma-schema",
      label: "Prisma schema",
      status: "ready",
      path,
      message: "BetterFeedback models are already merged"
    };
  }

  if (!generated) {
    return {
      key: "prisma-schema",
      label: "Prisma schema",
      status: "blocked",
      path: generatedPath,
      message: "generated Prisma schema artifact is missing",
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  if (apply) {
    writeFileSync(join(cwd, path), `${hostSchema.trimEnd()}\n\n${generated.trim()}\n`);
  }

  return {
    key: "prisma-schema",
    label: "Prisma schema",
    status: apply ? "applied" : "planned",
    path,
    detail: generatedPath,
    message: apply ? "merged BetterFeedback Prisma models" : "would merge BetterFeedback Prisma models"
  };
};

type PrismaClientCandidate = {
  path: string;
  importName: string;
  importKind: "named" | "default";
  expression: string;
  ready: boolean;
};

const prismaClientRelativeCandidates = [
  "lib/prisma.ts",
  "src/lib/prisma.ts",
  "server/prisma.ts",
  "src/server/prisma.ts",
  "db/prisma.ts",
  "src/db/prisma.ts",
  "src/prisma.ts",
  "src/db.ts",
  "prisma/client.ts"
];

const prismaClientCandidatePaths = (packages: WorkspacePackage[]): string[] =>
  unique([
    ...prismaClientRelativeCandidates,
    ...packages.flatMap((workspacePackage) =>
      prismaClientRelativeCandidates.map((path) => join(workspacePackage.path, path))
    )
  ]);

const typeScriptPathCandidates = (path: string): string[] =>
  /\.[cm]?[tj]sx?$/u.test(path)
    ? [path]
    : [`${path}.ts`, `${path}.tsx`, `${path}.d.ts`, `${path}/index.ts`, `${path}/index.d.ts`];

const hasBetterFeedbackPrismaDelegates = (body: string): boolean =>
  body.includes("betterFeedbackBoard") && body.includes("betterFeedbackFeedback");

const importedRelativeSpecifiers = (body: string): string[] =>
  [...body.matchAll(/\bfrom\s+["']([^"']+)["']/gu)]
    .map((match) => match[1])
    .filter((specifier): specifier is string => Boolean(specifier?.startsWith(".")));

type TypeScriptFile = {
  path: string;
  body: string;
};

const importedTypeScriptFiles = (cwd: string, fromPath: string, body: string): TypeScriptFile[] =>
  importedRelativeSpecifiers(body).flatMap((specifier) => {
    const base = join(cwd, dirname(fromPath), specifier);
    const found = typeScriptPathCandidates(base).find((candidate) => existsSync(candidate));
    return found
      ? [
          {
            path: relative(cwd, found).replaceAll("\\", "/"),
            body: readFileSync(found, "utf8")
          }
        ]
      : [];
  });

const prismaClientHasBetterFeedbackDelegates = (
  cwd: string,
  path: string,
  body: string,
  depth = 3,
  seen = new Set<string>()
): boolean => {
  if (hasBetterFeedbackPrismaDelegates(body)) return true;
  if (depth <= 0 || seen.has(path)) return false;

  seen.add(path);
  return importedTypeScriptFiles(cwd, path, body).some((file) =>
    prismaClientHasBetterFeedbackDelegates(cwd, file.path, file.body, depth - 1, seen)
  );
};

const prismaClientCandidateFrom = (cwd: string, path: string, body: string): PrismaClientCandidate | null => {
  if (!body.includes("PrismaClient") || path.includes("/generated/")) return null;
  const ready = prismaClientHasBetterFeedbackDelegates(cwd, path, body);

  const exportedFunction = body.match(/\bexport\s+function\s+(getPrisma|getDb|getPrismaClient)\b/u);
  if (exportedFunction?.[1]) {
    return {
      path,
      importName: exportedFunction[1],
      importKind: "named",
      expression: `${exportedFunction[1]}()`,
      ready
    };
  }

  const exportedConst = body.match(/\bexport\s+const\s+(prisma|db)\b/u);
  if (exportedConst?.[1]) {
    return {
      path,
      importName: exportedConst[1],
      importKind: "named",
      expression: exportedConst[1],
      ready
    };
  }

  if (/\bexport\s+default\b/u.test(body)) {
    return {
      path,
      importName: "prisma",
      importKind: "default",
      expression: "prisma",
      ready
    };
  }

  return null;
};

const findPrismaClientCandidates = (cwd: string, packages: WorkspacePackage[]): PrismaClientCandidate[] =>
  prismaClientCandidatePaths(packages).flatMap((path) => {
    const body = readIfExists(cwd, path);
    const candidate = body ? prismaClientCandidateFrom(cwd, path, body) : null;
    return candidate ? [candidate] : [];
  });

const repositoryBody = (cwd: string, candidate: PrismaClientCandidate): string => {
  const repositoryDir = join(cwd, "betterfeedback");
  const clientPath = join(cwd, candidate.path);
  const clientImport = relativeImport(repositoryDir, clientPath);
  const importLine =
    candidate.importKind === "default"
      ? `import ${candidate.importName} from "${clientImport}";`
      : `import { ${candidate.importName} } from "${clientImport}";`;

  return `import { createPrismaBetterFeedbackRepository } from "@betterfeedback/prisma";
${importLine}

export const repository = createPrismaBetterFeedbackRepository(${candidate.expression});
`;
};

const planRepository = (cwd: string, packages: WorkspacePackage[], apply: boolean): SetupAction => {
  const path = "betterfeedback/repository.ts";
  const current = readIfExists(cwd, path);

  if (!current) {
    return {
      key: "repository",
      label: "Repository",
      status: "blocked",
      path,
      message: "repository adapter file is missing",
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  const currentCode = withoutComments(current);

  if (currentCode.includes("createPrismaBetterFeedbackRepository")) {
    return {
      key: "repository",
      label: "Repository",
      status: "ready",
      path,
      message: "Prisma repository is already wired"
    };
  }

  if (!currentCode.includes("BetterFeedback repository is not wired yet")) {
    return {
      key: "repository",
      label: "Repository",
      status: "blocked",
      path,
      message: "repository has been edited; setup will not overwrite it",
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  const candidates = findPrismaClientCandidates(cwd, packages);
  if (candidates.length !== 1) {
    return {
      key: "repository",
      label: "Repository",
      status: "blocked",
      path,
      message: candidates.length === 0 ? "no obvious exported Prisma client found" : "multiple exported Prisma clients found",
      detail: candidates.map((candidate) => candidate.path).join(", "),
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  const candidate = candidates[0];
  if (!candidate) {
    return {
      key: "repository",
      label: "Repository",
      status: "blocked",
      path,
      message: "no obvious exported Prisma client found",
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  if (!candidate.ready) {
    return {
      key: "repository",
      label: "Repository",
      status: "blocked",
      path,
      detail: `${candidate.path}; run Prisma generate after the schema merge, then rerun betterfeedback setup --apply`,
      message: "Prisma client does not expose BetterFeedback models yet",
      promptPath: ".betterfeedback/prompts/route-handler.md"
    };
  }

  if (apply) {
    writeFileSync(join(cwd, path), repositoryBody(cwd, candidate));
  }

  return {
    key: "repository",
    label: "Repository",
    status: apply ? "applied" : "planned",
    path,
    detail: candidate.path,
    message: apply ? "wired Prisma repository" : "would wire Prisma repository"
  };
};

const summarize = (actions: SetupAction[]): Record<SetupActionStatus, number> => ({
  ready: actions.filter((action) => action.status === "ready").length,
  planned: actions.filter((action) => action.status === "planned").length,
  applied: actions.filter((action) => action.status === "applied").length,
  blocked: actions.filter((action) => action.status === "blocked").length
});

export const setupBetterFeedback = (cwd: string, apply = false): SetupResult => {
  const manifest = readManifest(cwd);

  if (!manifest.ok) {
    return {
      ok: false,
      reason:
        manifest.reason === "missing"
          ? "missing-manifest"
          : manifest.reason === "unsupported-version"
          ? "unsupported-manifest-version"
          : "invalid-manifest",
      path: manifest.path,
      ...(manifest.reason !== "missing" ? { detail: manifest.detail } : {})
    };
  }

  const pkg = readPackageJson(cwd);
  if (!pkg) {
    return {
      ok: false,
      reason: "missing-package-json",
      path: join(cwd, "package.json")
    };
  }

  const packages = detectWorkspacePackages(cwd, pkg);
  const actions = [
    planNextRoute(cwd, pkg, packages, apply),
    planPrismaSchema(cwd, packages, manifest.manifest.schemaPrefix, apply),
    planRepository(cwd, packages, apply)
  ];

  return {
    ok: true,
    applied: apply,
    actions,
    summary: summarize(actions)
  };
};
