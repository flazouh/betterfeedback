import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const packages = [
  "core",
  "http",
  "prisma",
  "react",
  "next",
  "resend",
  "cli",
  "test-utils",
  "drizzle",
  "trpc"
] as const;

const repoRoot = process.cwd();
const outDir = resolve(repoRoot, process.argv[2] ?? ".betterfeedback-packs");
const tempDir = join(outDir, ".tmp");
const packTag = new Date().toISOString().replace(/\D/g, "").slice(0, 14);

const packageNameFor = (packageDirName: string): string => {
  const packageJson = JSON.parse(readFileSync(join(repoRoot, "packages", packageDirName, "package.json"), "utf8")) as {
    name: string;
  };
  return packageJson.name;
};

const tarballNameFor = (packageName: string): string =>
  `${packageName.replace("@", "").replace("/", "-")}-0.0.0-${packTag}.tgz`;

const internalPackageNames = new Set(packages.map((packageDirName) => packageNameFor(packageDirName)));

const rewriteInternalDependencies = (value: unknown): unknown => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;

  const dependencies = value as Record<string, unknown>;
  const rewritten: Record<string, unknown> = {};

  for (const [name, version] of Object.entries(dependencies)) {
    if (internalPackageNames.has(name)) continue;
    rewritten[name] = version;
  }

  return Object.keys(rewritten).length > 0 ? rewritten : undefined;
};

const run = (args: string[], cwd = repoRoot): string => {
  const result = Bun.spawnSync(args, {
    cwd,
    stdout: "pipe",
    stderr: "pipe"
  });

  if (!result.success) {
    const stderr = result.stderr.toString().trim();
    const stdout = result.stdout.toString().trim();
    throw new Error([`Command failed: ${args.join(" ")}`, stdout, stderr].filter(Boolean).join("\n"));
  }

  return result.stdout.toString();
};

if (!existsSync(join(repoRoot, "package.json")) || !existsSync(join(repoRoot, "packages"))) {
  throw new Error("Run bun run pack:local from the BetterFeedback repository root.");
}

rmSync(outDir, { force: true, recursive: true });
mkdirSync(outDir, { recursive: true });

run(["bun", "run", "build"]);

const tarballs = packages.map((packageName) => {
  const packageDir = join(repoRoot, "packages", packageName);
  const sourcePackageJson = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as Record<string, unknown>;
  const packDir = join(tempDir, packageName);
  mkdirSync(packDir, { recursive: true });
  cpSync(join(packageDir, "dist"), join(packDir, "dist"), { recursive: true });
  writeFileSync(
    join(packDir, "package.json"),
    `${JSON.stringify(
      {
        ...sourcePackageJson,
        scripts: undefined,
        devDependencies: undefined,
        dependencies: rewriteInternalDependencies(sourcePackageJson.dependencies)
      },
      null,
      2
    )}\n`
  );

  const output = run(["bun", "pm", "pack", "--filename", join(outDir, tarballNameFor(packageNameFor(packageName))), "--quiet"], packDir);
  return output.trim().split("\n").at(-1) ?? "";
});

const runtimeTarballs = tarballs.filter(
  (tarball) => !tarball.includes("test-utils") && !tarball.includes("drizzle") && !tarball.includes("trpc")
);

console.log(`Packed ${tarballs.length} packages into ${outDir}`);
console.log("");
console.log("Runtime install command:");
console.log(`bun add ${runtimeTarballs.map((tarball) => `file:${tarball}`).join(" ")}`);
console.log("");
console.log("All package tarballs:");
for (const tarball of tarballs) {
  console.log(tarball);
}
