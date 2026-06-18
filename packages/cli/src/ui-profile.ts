import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { Schema } from "effect";

export type PackageJson = {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  packageManager?: unknown;
  devEngines?: {
    packageManager?: unknown;
  };
  workspaces?: unknown;
  name?: unknown;
  exports?: unknown;
};

export type WorkspacePackage = {
  path: string;
  packageJson: PackageJson;
  name?: string;
};

const ComponentsJsonSchema = Schema.Struct({
  style: Schema.optional(Schema.Unknown),
  iconLibrary: Schema.optional(Schema.Unknown),
  tailwind: Schema.optional(
    Schema.Struct({
      css: Schema.optional(Schema.Unknown),
      cssVariables: Schema.optional(Schema.Unknown)
    })
  ),
  aliases: Schema.optional(
    Schema.Struct({
      ui: Schema.optional(Schema.Unknown),
      components: Schema.optional(Schema.Unknown),
      utils: Schema.optional(Schema.Unknown)
    })
  )
});

type ComponentsJson = Schema.Schema.Type<typeof ComponentsJsonSchema>;

type ProjectConfigJson = {
  compilerOptions?: {
    baseUrl?: unknown;
    paths?: unknown;
  };
};

export type UiProfileStrategy = "native" | "native-with-warnings" | "fallback";
export type PrimitiveStrategy = "native" | "local-fallback" | "intentional-fallback" | "unsupported";
export type UiPrimitiveName =
  | "Button"
  | "Card"
  | "Badge"
  | "DropdownMenu"
  | "Input"
  | "Textarea"
  | "Select"
  | "cn";

export type UiPrimitiveProfile = {
  name: UiPrimitiveName;
  importSpecifier: string | null;
  candidatePaths: string[];
  existingPaths: string[];
  missingPaths: string[];
  missingExports: string[];
  missingContracts: string[];
  strategy: PrimitiveStrategy;
};

export type UiProfileSourceFingerprint = {
  path: string;
  sha256: string;
};

export type UiProfileHostShell = {
  routeCandidates: string[];
  layoutCandidates: string[];
  cssCandidates: string[];
};

export type UiProfileConfig = {
  path: string;
  root: string;
  style: string | null;
  iconLibrary: string | null;
  tailwindCss: string | null;
  cssVariables: boolean;
  aliases: {
    ui: string | null;
    components: string | null;
    utils: string | null;
  };
};

export type UiProfileWarningCode =
  | "components-json-missing"
  | "components-json-invalid"
  | "components-json-ambiguous"
  | "style-not-new-york"
  | "tailwind-css-missing"
  | "css-variables-disabled"
  | "icon-library-not-lucide"
  | "aliases-incomplete"
  | "aliases-unresolved"
  | "primitives-incomplete"
  | "primitive-exports-incomplete"
  | "primitive-contract-incomplete"
  | "fallback-requested";

export type UiProfileWarning = {
  code: UiProfileWarningCode;
  message: string;
  detail?: string;
};

export type UiProfile = {
  strategy: UiProfileStrategy;
  requestedFallback: boolean;
  config: UiProfileConfig | null;
  primitives: UiPrimitiveProfile[];
  warnings: UiProfileWarning[];
  sourceFingerprints: UiProfileSourceFingerprint[];
  hostShell: UiProfileHostShell;
};

export type DetectUiProfileOptions = {
  cwd: string;
  packages?: WorkspacePackage[];
  requestedFallback?: boolean;
};

const primaryPrimitiveNames = ["Button", "Card", "Badge", "cn"] as const satisfies readonly UiPrimitiveName[];
const plannedPrimitiveNames = [
  "Button",
  "Card",
  "Badge",
  "DropdownMenu",
  "Input",
  "Textarea",
  "Select",
  "cn"
] as const satisfies readonly UiPrimitiveName[];

const primitiveFileName = (name: UiPrimitiveName): string => {
  switch (name) {
    case "Button":
      return "button";
    case "Card":
      return "card";
    case "Badge":
      return "badge";
    case "DropdownMenu":
      return "dropdown-menu";
    case "Input":
      return "input";
    case "Textarea":
      return "textarea";
    case "Select":
      return "select";
    case "cn":
      return "utils";
  }
};

const primitiveImportName = (name: UiPrimitiveName): string => {
  switch (name) {
    case "Button":
      return "button";
    case "Card":
      return "card";
    case "Badge":
      return "badge";
    case "DropdownMenu":
      return "dropdown-menu";
    case "Input":
      return "input";
    case "Textarea":
      return "textarea";
    case "Select":
      return "select";
    case "cn":
      return "utils";
  }
};

const readIfExists = (cwd: string, path: string): string | null => {
  const absolutePath = join(cwd, path);
  if (!existsSync(absolutePath)) return null;
  return readFileSync(absolutePath, "utf8");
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

const findExistingFiles = (cwd: string, paths: string[]): Array<{ path: string; body: string }> =>
  paths.flatMap((path) => {
    const body = readIfExists(cwd, path);
    return body === null ? [] : [{ path, body }];
  });

export const workspaceFileCandidates = (paths: string[], packages: WorkspacePackage[]): string[] =>
  unique([...paths, ...packages.flatMap((workspacePackage) => paths.map((path) => join(workspacePackage.path, path)))]);

export const stripJsonComments = (body: string): string =>
  body
    .replace(/\\"|"(?:\\"|[^"])*"|(\/\/.*|\/\*[\s\S]*?\*\/)/g, (match, comment) => (comment ? "" : match))
    .replace(/,(?=\s*[}\]])/g, "");

const readProjectConfigFile = (cwd: string): { path: string; body: string; config: ProjectConfigJson } | null => {
  const found =
    findFirstExistingFile(cwd, ["tsconfig.json", "jsconfig.json"]);
  if (!found) return null;

  try {
    return {
      ...found,
      config: JSON.parse(stripJsonComments(found.body)) as ProjectConfigJson
    };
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

const typeScriptExtensionCandidates = (relativePath: string): string[] =>
  relativePath.match(/\.[cm]?[tj]sx?$/)
    ? [relativePath]
    : [`${relativePath}.tsx`, `${relativePath}.ts`, `${relativePath}/index.tsx`, `${relativePath}/index.ts`];

const existingTypeScriptPaths = (cwd: string, relativePath: string): string[] =>
  typeScriptExtensionCandidates(relativePath).filter((candidate) => existsSync(join(cwd, candidate)));

export const fileExistsWithTypeScriptExtension = (cwd: string, relativePath: string): boolean =>
  existingTypeScriptPaths(cwd, relativePath).length > 0;

const sha256 = (body: string): string => `sha256:${createHash("sha256").update(body).digest("hex")}`;

const fingerprintFile = (cwd: string, path: string): UiProfileSourceFingerprint | null => {
  const body = readIfExists(cwd, path);
  return body === null ? null : { path, sha256: sha256(body) };
};

const requiredPrimitiveExports = (name: UiPrimitiveName): string[] => {
  switch (name) {
    case "Button":
      return ["Button"];
    case "Card":
      return ["Card", "CardContent", "CardDescription", "CardHeader", "CardTitle"];
    case "Badge":
      return ["Badge"];
    case "Input":
      return ["Input"];
    case "Textarea":
      return ["Textarea"];
    case "Select":
      return ["Select"];
    case "DropdownMenu":
      return ["DropdownMenu"];
    case "cn":
      return ["cn"];
  }
};

const exportedRuntimeNames = (body: string): Set<string> => {
  const names = new Set<string>();
  const patterns = [
    /\bexport\s+(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/g,
    /\bexport\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g
  ];

  for (const pattern of patterns) {
    for (const match of body.matchAll(pattern)) {
      if (match[1]) names.add(match[1]);
    }
  }

  for (const match of body.matchAll(/\bexport\s*\{([^}]+)\}/g)) {
    const specifiers = match[1]?.split(",") ?? [];

    for (const specifier of specifiers) {
      if (/^\s*type\b/.test(specifier)) continue;
      const parts = specifier.trim().split(/\s+as\s+/);
      const exported = parts[1] ?? parts[0];
      const name = exported?.trim();

      if (name && /^[A-Za-z_$][\w$]*$/.test(name)) {
        names.add(name);
      }
    }
  }

  return names;
};

const missingRequiredExports = (body: string, name: UiPrimitiveName): string[] => {
  const names = exportedRuntimeNames(body);
  return requiredPrimitiveExports(name).filter((exportName) => !names.has(exportName));
};

const hasAnyPattern = (body: string, patterns: RegExp[]): boolean => patterns.some((pattern) => pattern.test(body));

const acceptsProps = (body: string, elementName: string): boolean =>
  hasAnyPattern(body, [
    new RegExp(`ComponentProps<["']${elementName}["']`),
    new RegExp(`${elementName[0]?.toUpperCase() ?? ""}${elementName.slice(1)}HTMLAttributes`),
    /\.\.\.props\b/,
    /\bclassName\b/
  ]);

const missingPrimitiveContracts = (body: string, name: UiPrimitiveName): string[] => {
  switch (name) {
    case "Button":
      return [
        !/\bvariant\b/.test(body) ? "variant prop" : null,
        !/\bsize\b/.test(body) ? "size prop" : null,
        !acceptsProps(body, "button") ? "button props" : null
      ].filter((item): item is string => Boolean(item));
    case "Card":
      return [
        !acceptsProps(body, "div") ? "card props" : null,
        !/\bCardContent\b[\s\S]*\bclassName\b/.test(body) ? "CardContent props" : null
      ].filter((item): item is string => Boolean(item));
    case "Badge":
      return [
        !/\bvariant\b/.test(body) ? "variant prop" : null,
        !acceptsProps(body, "span") ? "badge props" : null
      ].filter((item): item is string => Boolean(item));
    case "Input":
      return [!acceptsProps(body, "input") ? "input props" : null].filter((item): item is string => Boolean(item));
    case "Textarea":
      return [!acceptsProps(body, "textarea") ? "textarea props" : null].filter(
        (item): item is string => Boolean(item)
      );
    case "Select":
    case "DropdownMenu":
    case "cn":
      return [];
  }
};

const firstCompatibleExistingPath = (
  cwd: string,
  paths: string[],
  name: UiPrimitiveName
): { path: string; missingExports: string[]; missingContracts: string[] } => {
  let firstMissingExports: string[] = [];
  let firstMissingContracts: string[] = [];

  for (const path of paths) {
    const body = readIfExists(cwd, path);
    if (body === null) continue;

    const missingExports = missingRequiredExports(body, name);
    const missingContracts = missingExports.length === 0 ? missingPrimitiveContracts(body, name) : [];
    if (missingExports.length === 0 && missingContracts.length === 0) {
      return { path, missingExports: [], missingContracts: [] };
    }

    if (firstMissingExports.length === 0) {
      firstMissingExports = missingExports;
    }
    if (firstMissingContracts.length === 0) {
      firstMissingContracts = missingContracts;
    }
  }

  return { path: "", missingExports: firstMissingExports, missingContracts: firstMissingContracts };
};

const runtimeExportTarget = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const record = value as Record<string, unknown>;
  for (const key of ["import", "default", "module", "browser", "require", "node", "development", "production"]) {
    const target = runtimeExportTarget(record[key]);
    if (target) return target;
  }

  for (const [key, item] of Object.entries(record)) {
    if (key === "types" || key === "typings") continue;
    const target = runtimeExportTarget(item);
    if (target) return target;
  }

  return null;
};

const packageExportResolution = (
  name: UiPrimitiveName,
  alias: string,
  packages: WorkspacePackage[],
  configRoot: string,
  rootCwd: string
): {
  importSpecifier: string;
  candidatePaths: string[];
  existingPaths: string[];
  missingExports: string[];
  missingContracts: string[];
} | null => {
  const matchedPackage = packages.find((workspacePackage) => workspacePackage.name && alias === workspacePackage.name);
  if (!matchedPackage?.name) return null;
  const exportKey = name === "cn" ? "." : `./${primitiveImportName(name)}`;
  const packageExports = matchedPackage.packageJson.exports;
  const exportValue =
    typeof packageExports === "string"
      ? exportKey === "."
        ? packageExports
        : null
      : packageExports && typeof packageExports === "object" && !Array.isArray(packageExports)
        ? (packageExports as Record<string, unknown>)[exportKey]
        : null;
  const target = runtimeExportTarget(exportValue);

  if (!target) return null;

  const targetPath = join(matchedPackage.path, target.replace(/^\.\//, ""));
  const existingPaths = existingTypeScriptPaths(rootCwd, targetPath);
  const candidatePaths = [relative(configRoot, targetPath)];
  const compatible = firstCompatibleExistingPath(rootCwd, existingPaths, name);

  return {
    importSpecifier: name === "cn" ? matchedPackage.name : `${matchedPackage.name}/${primitiveImportName(name)}`,
    candidatePaths,
    existingPaths: compatible.path ? [relative(configRoot, compatible.path)] : [],
    missingExports: compatible.missingExports,
    missingContracts: compatible.missingContracts
  };
};

const primitiveProfile = (
  name: UiPrimitiveName,
  options: {
    rootCwd: string;
    configCwd: string;
    configRoot: string;
    aliases: UiProfileConfig["aliases"];
    projectConfig: ProjectConfigJson | null;
    packages: WorkspacePackage[];
    requestedFallback: boolean;
  }
): UiPrimitiveProfile => {
  if (options.requestedFallback) {
    return {
      name,
      importSpecifier: null,
      candidatePaths: [],
      existingPaths: [],
      missingPaths: [],
      missingExports: [],
      missingContracts: [],
      strategy: "intentional-fallback"
    };
  }

  const alias = name === "cn" ? options.aliases.utils : options.aliases.ui;
  if (!alias) {
    return {
      name,
      importSpecifier: null,
      candidatePaths: [],
      existingPaths: [],
      missingPaths: [],
      missingExports: [],
      missingContracts: [],
      strategy: "unsupported"
    };
  }

  const candidatePaths =
    name === "cn"
      ? aliasToCandidatePaths(alias, options.projectConfig)
      : unique([
          ...aliasToCandidatePaths(`${alias}/${primitiveFileName(name)}`, options.projectConfig),
          ...aliasToCandidatePaths(alias, options.projectConfig).map((uiRoot) => `${uiRoot}/${primitiveFileName(name)}`)
        ]);
  const existingPaths = unique(candidatePaths.flatMap((candidate) => existingTypeScriptPaths(options.configCwd, candidate)));
  const packageResolution = packageExportResolution(
    name,
    alias,
    options.packages,
    options.configRoot,
    options.rootCwd
  );
  const compatible = packageResolution ? null : firstCompatibleExistingPath(options.configCwd, existingPaths, name);
  const nativeExistingPaths = packageResolution?.existingPaths ?? (compatible?.path ? [compatible.path] : []);
  const missingExports = packageResolution?.missingExports ?? compatible?.missingExports ?? [];
  const missingContracts = packageResolution?.missingContracts ?? compatible?.missingContracts ?? [];

  return {
    name,
    importSpecifier: packageResolution?.importSpecifier ?? (name === "cn" ? alias : `${alias}/${primitiveFileName(name)}`),
    candidatePaths: packageResolution?.candidatePaths ?? candidatePaths,
    existingPaths: nativeExistingPaths,
    missingPaths: (packageResolution?.candidatePaths ?? candidatePaths).filter((candidate) =>
      existingTypeScriptPaths(options.configCwd, candidate).length === 0
    ),
    missingExports,
    missingContracts,
    strategy: nativeExistingPaths.length > 0 ? "native" : "unsupported"
  };
};

const hostShell = (cwd: string, config: UiProfileConfig | null): UiProfileHostShell => {
  const routeCandidates = [
    "app/feedback/page.tsx",
    "src/app/feedback/page.tsx",
    "app/(app)/feedback/page.tsx",
    "src/routes/feedback.tsx"
  ].filter((path) => existsSync(join(cwd, path)));
  const layoutCandidates = [
    "app/layout.tsx",
    "src/app/layout.tsx",
    "app/(app)/layout.tsx",
    "src/routes/__root.tsx"
  ].filter((path) => existsSync(join(cwd, path)));
  const cssCandidates = unique(
    [
      config?.tailwindCss ? join(config.root, config.tailwindCss) : null,
      "app/globals.css",
      "src/app/globals.css",
      "src/styles.css",
      "src/styles/app.css"
    ].filter((path): path is string => Boolean(path))
  ).filter((path) => existsSync(join(cwd, path)));

  return {
    routeCandidates,
    layoutCandidates,
    cssCandidates
  };
};

const parseComponentsJson = (
  body: string
): { ok: true; components: ComponentsJson } | { ok: false; detail: string } => {
  try {
    const parsed = JSON.parse(body) as unknown;
    return {
      ok: true,
      components: Schema.decodeUnknownSync(ComponentsJsonSchema)(parsed)
    };
  } catch (error) {
    return {
      ok: false,
      detail: error instanceof Error ? error.message : "components.json could not be parsed"
    };
  }
};

export const detectUiProfile = (options: DetectUiProfileOptions): UiProfile => {
  const packages = options.packages ?? [];
  const foundCandidates = findExistingFiles(options.cwd, workspaceFileCandidates(["components.json"], packages));
  const rootCandidate = foundCandidates.find((candidate) => candidate.path === "components.json");
  const packageCandidates = foundCandidates.filter((candidate) => candidate.path !== "components.json");
  const found = rootCandidate ?? (packageCandidates.length === 1 ? packageCandidates[0] : null);
  const requestedFallback = options.requestedFallback === true;

  if (!found) {
    if (packageCandidates.length > 1) {
      return {
        strategy: "fallback",
        requestedFallback,
        config: null,
        primitives: [],
        warnings: [
          {
            code: "components-json-ambiguous",
            message: "multiple workspace components.json files found",
            detail: packageCandidates.map((candidate) => candidate.path).join(", ")
          }
        ],
        sourceFingerprints: packageCandidates.map((candidate) => ({
          path: candidate.path,
          sha256: sha256(candidate.body)
        })),
        hostShell: hostShell(options.cwd, null)
      };
    }

    return {
      strategy: "fallback",
      requestedFallback,
      config: null,
      primitives: [],
      warnings: [
        {
          code: "components-json-missing",
          message: "components.json not found"
        }
      ],
      sourceFingerprints: [],
      hostShell: hostShell(options.cwd, null)
    };
  }

  const parsed = parseComponentsJson(found.body);
  if (!parsed.ok) {
    return {
      strategy: "fallback",
      requestedFallback,
      config: null,
      primitives: [],
      warnings: [
        {
          code: "components-json-invalid",
          message: "components.json could not be parsed",
          detail: parsed.detail
        }
      ],
      sourceFingerprints: [{ path: found.path, sha256: sha256(found.body) }],
      hostShell: hostShell(options.cwd, null)
    };
  }

  const components = parsed.components;
  const configRoot = dirname(found.path);
  const configCwd = join(options.cwd, configRoot);
  const projectConfigFile = readProjectConfigFile(configCwd);
  const projectConfig = projectConfigFile?.config ?? null;
  const aliases = {
    ui: typeof components.aliases?.ui === "string" ? components.aliases.ui : null,
    components: typeof components.aliases?.components === "string" ? components.aliases.components : null,
    utils: typeof components.aliases?.utils === "string" ? components.aliases.utils : null
  };
  const config: UiProfileConfig = {
    path: found.path,
    root: configRoot === "." ? "." : configRoot,
    style: typeof components.style === "string" ? components.style : null,
    iconLibrary: typeof components.iconLibrary === "string" ? components.iconLibrary : null,
    tailwindCss: typeof components.tailwind?.css === "string" ? components.tailwind.css : null,
    cssVariables: components.tailwind?.cssVariables === true,
    aliases
  };
  const warnings: UiProfileWarning[] = [];

  if (requestedFallback) {
    warnings.push({
      code: "fallback-requested",
      message: "fallback UI was requested explicitly"
    });
  }
  if (config.style !== "new-york") {
    warnings.push({
      code: "style-not-new-york",
      message: "shadcn style is not new-york",
      ...(config.style ? { detail: config.style } : {})
    });
  }
  if (!config.tailwindCss) {
    warnings.push({
      code: "tailwind-css-missing",
      message: "Tailwind CSS entry is missing from components.json"
    });
  }
  if (!config.cssVariables) {
    warnings.push({
      code: "css-variables-disabled",
      message: "CSS variables are not enabled"
    });
  }
  if (config.iconLibrary !== "lucide") {
    warnings.push({
      code: "icon-library-not-lucide",
      message: "lucide icon library is not declared",
      detail: config.iconLibrary ?? "missing iconLibrary"
    });
  }
  if (!aliases.ui || !aliases.components || !aliases.utils) {
    warnings.push({
      code: "aliases-incomplete",
      message: "component aliases are incomplete"
    });
  }

  const primitives =
    aliases.ui && aliases.utils
      ? plannedPrimitiveNames.map((name) =>
          primitiveProfile(name, {
            rootCwd: options.cwd,
            configCwd,
            configRoot: config.root,
            aliases,
            projectConfig,
            packages,
            requestedFallback
          })
        )
      : [];
  const primaryPrimitives = primitives.filter((primitive) =>
    primaryPrimitiveNames.some((requiredName) => requiredName === primitive.name)
  );
  const aliasesResolved = primaryPrimitives.length === primaryPrimitiveNames.length;
  const missingPrimary = primaryPrimitives.filter((primitive) => primitive.strategy !== "native");

  if (aliases.ui && aliases.utils && !aliasesResolved) {
    warnings.push({
      code: "aliases-unresolved",
      message: "shadcn aliases cannot be resolved to local files",
      detail: `${aliases.ui}, ${aliases.utils}`
    });
  } else if (missingPrimary.length > 0 && !requestedFallback) {
    const missingExports = missingPrimary.filter((primitive) => primitive.missingExports.length > 0);
    const missingContracts = missingPrimary.filter((primitive) => primitive.missingContracts.length > 0);
    warnings.push({
      code:
        missingExports.length > 0
          ? "primitive-exports-incomplete"
          : missingContracts.length > 0
            ? "primitive-contract-incomplete"
            : "primitives-incomplete",
      message:
        missingExports.length > 0
          ? "local shadcn primitive exports are incomplete"
          : missingContracts.length > 0
            ? "local shadcn primitive contracts are incomplete"
          : "local shadcn primitive files are incomplete",
      detail: missingPrimary
        .map((primitive) =>
          primitive.missingExports.length > 0
            ? `${primitive.name}: missing ${primitive.missingExports.join(", ")}`
            : primitive.missingContracts.length > 0
              ? `${primitive.name}: missing ${primitive.missingContracts.join(", ")}`
            : `${primitive.name}: ${primitive.candidatePaths.join(" or ")}`
        )
        .join(", ")
    });
  }

  const fingerprintPaths = unique(
    [
      found.path,
      projectConfigFile ? join(config.root, projectConfigFile.path) : null,
      config.tailwindCss ? join(config.root, config.tailwindCss) : null,
      ...unique([aliases.ui, aliases.components, aliases.utils].filter((alias): alias is string => Boolean(alias))).flatMap(
        (alias) =>
          packages
            .filter((workspacePackage) => workspacePackage.name === alias)
            .map((workspacePackage) => join(workspacePackage.path, "package.json"))
      ),
      ...primitives.flatMap((primitive) => primitive.existingPaths.map((path) => join(config.root, path)))
    ].filter((path): path is string => Boolean(path))
  );
  const sourceFingerprints = fingerprintPaths
    .map((path) => fingerprintFile(options.cwd, path))
    .filter((fingerprint): fingerprint is UiProfileSourceFingerprint => fingerprint !== null);
  const strategy: UiProfileStrategy =
    requestedFallback || !aliases.ui || !aliases.utils || !aliasesResolved
      ? "fallback"
      : missingPrimary.length > 0
        ? "native-with-warnings"
        : "native";

  return {
    strategy,
    requestedFallback,
    config,
    primitives,
    warnings,
    sourceFingerprints,
    hostShell: hostShell(options.cwd, config)
  };
};

export const workspacePatterns = (pkg: PackageJson): string[] => {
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

export const workspacePackageDirs = (cwd: string, pkg: PackageJson): string[] => {
  const dirs: string[] = [];

  for (const pattern of unique([...workspacePatterns(pkg), ...pnpmWorkspacePatterns(cwd)])) {
    dirs.push(...workspaceDirsForPattern(cwd, pattern));
  }

  return unique(dirs);
};

const pnpmWorkspacePatterns = (cwd: string): string[] => {
  const body = readIfExists(cwd, "pnpm-workspace.yaml");
  if (!body) return [];

  const patterns: string[] = [];
  let inPackages = false;

  for (const line of body.split(/\r?\n/)) {
    if (/^\s*packages\s*:/.test(line)) {
      inPackages = true;
      continue;
    }

    if (inPackages && /^\S/.test(line)) {
      inPackages = false;
    }

    if (!inPackages) continue;

    const match = line.match(/^\s*-\s*["']?([^"'\n#]+)["']?/);
    const pattern = match?.[1]?.trim();

    if (pattern && !pattern.startsWith("!")) {
      patterns.push(pattern);
    }
  }

  return patterns;
};

const workspaceDirsForPattern = (cwd: string, pattern: string): string[] => {
  if (!pattern.includes("*")) {
    return existsSync(join(cwd, pattern, "package.json")) ? [pattern] : [];
  }

  const segments = pattern.split("/");
  const results: string[] = [];

  const expand = (prefix: string, remaining: string[]) => {
    if (remaining.length === 0) {
      if (existsSync(join(cwd, prefix, "package.json"))) {
        results.push(prefix);
      }
      return;
    }

    const [segment, ...rest] = remaining;
    if (!segment) {
      expand(prefix, rest);
      return;
    }

    if (segment !== "*") {
      expand(prefix ? join(prefix, segment) : segment, rest);
      return;
    }

    const absoluteRoot = join(cwd, prefix || ".");
    if (!existsSync(absoluteRoot)) return;

    for (const entry of readdirSync(absoluteRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      expand(prefix ? join(prefix, entry.name) : entry.name, rest);
    }
  };

  expand("", segments);
  return results;
};

const readPackageJsonAt = (cwd: string): PackageJson | null => {
  const path = join(cwd, "package.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
};

export const detectWorkspacePackages = (cwd: string, rootPkg: PackageJson): WorkspacePackage[] =>
  workspacePackageDirs(cwd, rootPkg)
    .map((path) => {
      const packageJson = readPackageJsonAt(join(cwd, path));
      if (!packageJson) return null;
      const name = typeof packageJson.name === "string" ? packageJson.name : undefined;

      return {
        path,
        packageJson,
        ...(name ? { name } : {})
      };
    })
    .filter((workspacePackage): workspacePackage is WorkspacePackage => workspacePackage !== null);
