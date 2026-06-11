import { existsSync, mkdirSync, rmSync } from "node:fs";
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
  const output = run(["bun", "pm", "pack", "--destination", outDir, "--quiet"], packageDir);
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
