import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { coreFeedbackFeatureUnit, installedFeatureNames } from "./feature-units";
import { cliCommands } from "./index";

const root = join(import.meta.dir, "../../..");
const read = (path: string): string => readFileSync(join(root, path), "utf8");

test("quickstart documents the first generated proof path", () => {
  const quickstartPath = "docs/install/quickstart.md";
  const quickstart = read(quickstartPath);

  expect(existsSync(join(root, quickstartPath))).toBe(true);
  expect(quickstart).toContain("Next.js App Router");
  expect(quickstart).toContain("Prisma");
  expect(quickstart).toContain("Postgres");
  expect(quickstart).toContain("React");
  expect(quickstart).toContain("shadcn-style UI");
  expect(quickstart).toContain("Bun");
  expect(quickstart).toContain("bunx betterfeedback@latest init");
  expect(quickstart).toContain("bun add @betterfeedback/core @betterfeedback/http @betterfeedback/next @betterfeedback/prisma @betterfeedback/react");
  expect(quickstart).toContain("Use the BetterFeedback prompt files in .betterfeedback/prompts/.");
  expect(quickstart).toContain("createPrismaBetterFeedbackRepository(prisma)");
  expect(quickstart).toContain("@/betterfeedback/route-handlers");
  expect(quickstart).toContain("BetterFeedbackWidget");
  expect(quickstart).toContain("BetterFeedbackKanbanBoard");
  expect(quickstart).toContain("BetterFeedbackModerationPanel");
  expect(quickstart).toContain("uiProfile");
  expect(read("packages/cli/src/manifest.ts")).toContain("endpoint?: string");
  expect(read("packages/cli/src/manifest.ts")).toContain("useBetterFeedback({");
  expect(quickstart).toContain("bunx betterfeedback@latest doctor");
  expect(quickstart).toContain("bun run check:release");
  expect(quickstart).toContain("betterfeedback upgrade --apply");
});

test("README documents the release proof gate", () => {
  const readme = read("README.md");
  const packageJson = JSON.parse(read("package.json")) as { scripts: Record<string, string> };

  expect(packageJson.scripts["clean:tsbuildinfo"]).toContain("*.tsbuildinfo");
  expect(packageJson.scripts.check).toContain("bun run clean:tsbuildinfo");
  expect(packageJson.scripts["check:release"]).toContain("bun run check");
  expect(packageJson.scripts["check:release"]).toContain("bun run check:doctor");
  expect(packageJson.scripts["check:release"]).toContain("bun run test:browser:all");
  expect(packageJson.scripts["pack:local"]).toBe("bun scripts/pack-local.ts");
  expect(read("docs/install/quickstart.md")).toContain("bun run pack:local");
  expect(packageJson.scripts["check:doctor"]).toContain("@betterfeedback/example-next-prisma-shadcn");
  expect(packageJson.scripts["check:doctor"]).toContain("@betterfeedback/example-next-private-reports");
  expect(readme).toContain("bun run --filter @betterfeedback/example-next-prisma-shadcn test:browser");
  expect(readme).toContain("bun run --filter @betterfeedback/example-next-private-reports test:browser");
  expect(readme).toContain("bun run check:release");
  expect(readme).toContain("example doctor health");
  expect(readme).toContain("full browser proof gate");
  expect(readme).toContain("Chromium desktop");
  expect(readme).toContain("mobile viewports");
});

test("docs describe native-first UI generation and evidence", () => {
  const readme = read("README.md");
  const quickstart = read("docs/install/quickstart.md");
  const install = read("docs/install/next-prisma-shadcn.md");
  const compatibility = read("docs/install/compatibility.md");
  const installUpgrade = read("docs/install/upgrade.md");
  const rootUpgrade = read("docs/upgrades.md");
  const evidence = read("docs/release-evidence/native-ui-generation-2026-06-11.md");

  expect(readme).toContain("Native UI generation evidence");
  expect(readme).toContain("docs/release-evidence/native-ui-generation-2026-06-11.md");

  for (const source of [readme, quickstart, install, compatibility]) {
    expect(source).toContain("native-first");
    expect(source).toContain("fallback");
  }

  for (const source of [quickstart, install]) {
    expect(source).toContain("BetterFeedbackKanbanBoard");
    expect(source).toContain("Bug Reports");
    expect(source).toContain("Feature Requests");
    expect(source).toContain("defaultBoardSlug");
  }

  expect(compatibility).toContain("UI profile metadata");
  expect(installUpgrade).toContain("Native UI adoption is also additive");
  expect(rootUpgrade).toContain("Native UI profile changes follow the same rule");
  expect(rootUpgrade).toContain("betterfeedback/components/kanban-board.tsx");

  expect(evidence).toContain("Native UI Generation Evidence");
  expect(evidence).toContain("300 pass");
  expect(evidence).toContain("8 passed");
  expect(evidence).toContain("6 passed");
  expect(evidence).toContain("workspace UI fixture");
  expect(evidence).toContain("feedback notification preferences by item");
  expect(evidence).toContain("nativeUiCandidates");
});

test("release checklist maps acceptance examples and external success evidence", () => {
  const readme = read("README.md");
  const productionChecklist = read("docs/security/production-checklist.md");
  const releaseChecklist = read("docs/release-checklist.md");
  const earlyTesterTemplate = read("docs/release-evidence/early-tester-template.md");
  const privateReportsBrowserSpec = read("examples/next-private-reports/tests/private-reports.spec.ts");

  expect(readme).toContain("docs/release-checklist.md");
  expect(readme).toContain("docs/release-evidence/early-tester-template.md");
  expect(productionChecklist).toContain("docs/release-checklist.md");
  expect(releaseChecklist).toContain("bun run check:release");
  expect(releaseChecklist).toContain("bun run check");
  expect(releaseChecklist).toContain("bun run check:doctor");
  expect(releaseChecklist).toContain("bun run test:browser:all");
  expect(releaseChecklist).toContain("avoiding app-user foreign keys");
  expect(releaseChecklist).toContain("example doctor health");
  expect(releaseChecklist).toContain("status-change activity must record semantic `statusKey`");
  expect(releaseChecklist).toContain("doctor must fail unsafe public attachment URLs for scoped installs or private report boards");
  expect(releaseChecklist).toContain("notification hook payloads must use public snapshot redaction");
  expect(releaseChecklist).toContain("docs/release-evidence/early-tester-template.md");
  expect(privateReportsBrowserSpec).toContain("Get access to private-report.png");
  expect(privateReportsBrowserSpec).toContain("storage\\.example\\.test\\/download\\/private-reports");

  for (let index = 1; index <= 15; index += 1) {
    expect(releaseChecklist).toContain(`AE${index}`);
  }

  for (const criterion of [
    "Median init-to-visible-board time under 15 minutes",
    "At least three real apps install without founder assistance",
    "At least one multi-tenant app installs without cross-scope exposure",
    "At least one app enables private reports with attachments",
    "At least one app upgrades without data loss or silent overwrites"
  ]) {
    expect(releaseChecklist).toContain(criterion);
  }

  expect(releaseChecklist).toContain("Do not claim external success criteria until the early tester evidence above exists.");

  for (const requiredField of [
    "Init-to-visible-board duration",
    "Founder assistance required",
    "Final `betterfeedback doctor --json` output path or paste",
    "Cross-scope denial test command",
    "Proof that permanent public attachment URLs are not used",
    "`betterfeedback upgrade --json` output path or paste",
    "Data-loss check performed",
    "Counts as installed without founder assistance"
  ]) {
    expect(earlyTesterTemplate).toContain(requiredField);
  }
});

test("install docs keep the route handler contract aligned", () => {
  const readme = read("README.md");
  const install = read("docs/install/next-prisma-shadcn.md");
  const doctorSource = read("packages/cli/src/doctor.ts");
  const integrationSource = read("packages/cli/src/integrations.ts");
  const manifestSource = read("packages/cli/src/manifest.ts");
  const expectedMethods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
  const expectedExports = [...expectedMethods, "runtime"];

  for (const method of expectedMethods) {
    expect(readme).toContain(method);
  }

  for (const exportName of expectedExports) {
    for (const source of [install, integrationSource, manifestSource]) {
      expect(source).toContain(exportName);
    }
  }

  expect(doctorSource).toContain("integrationDoctorChecks");
  expect(install).toContain("re-exports `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `runtime`");
});

test("README keeps the CLI command list aligned", () => {
  const readme = read("README.md");

  for (const command of cliCommands) {
    expect(readme).toContain(`betterfeedback ${command}`);
  }

  expect(readme).toContain("betterfeedback <command> [directory] --json");
  expect(readme).toContain("Use `--json` with any command");
});

test("docs keep generated fallback UI inventory aligned", () => {
  const readme = read("README.md");
  const install = read("docs/install/next-prisma-shadcn.md");
  const quickstart = read("docs/install/quickstart.md");
  const manifestSource = read("packages/cli/src/manifest.ts");
  const nextComponentsJson = read("examples/next-prisma-shadcn/components.json");
  const privateReportsComponentsJson = read("examples/next-private-reports/components.json");
  const nextExampleCss = read("examples/next-prisma-shadcn/betterfeedback/components/ui/godmode-ui.module.css");
  const privateReportsExampleCss = read("examples/next-private-reports/betterfeedback/components/ui/godmode-ui.module.css");
  const fallbackSources = [manifestSource, nextExampleCss, privateReportsExampleCss];
  const expected = [
    "betterfeedback/components/feedback-widget.tsx",
    "betterfeedback/components/kanban-board.tsx",
    "betterfeedback/components/moderation-panel.tsx",
    "betterfeedback/components/ui/button.tsx",
    "betterfeedback/components/ui/badge.tsx",
    "betterfeedback/components/ui/card.tsx",
    "betterfeedback/components/ui/godmode-ui.module.css"
  ];

  for (const file of expected) {
    expect(readme).toContain(file);
    expect(install).toContain(file);
    expect(quickstart).toContain(file);
  }

  expect(install).toContain("/Users/ace/personal/godmode");
  expect(quickstart).toContain("/Users/ace/personal/godmode");
  expect(manifestSource).toContain("/Users/ace/personal/godmode");
  expect(install).toContain("Godmode is Luminar");
  expect(quickstart).toContain("Godmode is Luminar");
  expect(manifestSource).toContain("Godmode is Luminar");
  expect(manifestSource).toContain("packages/extension/components.json");
  expect(manifestSource).toContain("packages/extension/src/styles/app.css");
  expect(manifestSource).toContain("packages/ui/src/components/{button,card,badge}.tsx");
  expect(manifestSource).toContain("packages/ui/src/styles/tokens.css");
  expect(manifestSource).toContain("packages/landing/src/styles.css");
  expect(manifestSource).toContain(":global(.dark) .button");

  for (const componentsJson of [nextComponentsJson, privateReportsComponentsJson]) {
    expect(componentsJson).toContain('"style": "new-york"');
    expect(componentsJson).toContain('"cssVariables": true');
    expect(componentsJson).toContain('"iconLibrary": "lucide"');
  }

  for (const source of fallbackSources) {
    expect(source).toContain('--bf-radius: var(--radius, 8px)');
    expect(source).toContain('--bf-background: var(--background, #f7f4ff)');
    expect(source).toContain('--bf-foreground: var(--foreground, #111113)');
    expect(source).toContain('--bf-card: var(--card, #fbf9ff)');
    expect(source).toContain('--bf-primary: var(--primary, #171719)');
    expect(source).toContain('--bf-ring: var(--ring, #a9c2ff)');
    expect(source).toContain('--bf-background: var(--background, #121212)');
    expect(source).toContain('--bf-foreground: var(--foreground, #f8f5ee)');
    expect(source).toContain('--bf-card: var(--card, #161615)');
    expect(source).toContain('--bf-font-sans: var(--font-sans, "Inter"');
    expect(source).toContain('--bf-font-display: var(--font-display, "Matter", "Inter"');
    expect(source).toContain("border-radius: calc(var(--bf-radius) - 4px)");
    expect(source).toContain("border-radius: calc(var(--bf-radius) + 4px)");
    expect(source).toContain("border: 0;");
    expect(source).toContain("box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)");
  }
  expect(quickstart).toContain("Generated files become app-owned.");
  expect(quickstart).toContain("only missing files and preserves existing edits");
});

test("compatibility matrix separates generated paths from future boundaries", () => {
  const readme = read("README.md");
  const compatibility = read("docs/install/compatibility.md");

  expect(readme).toContain("docs/install/compatibility.md");
  expect(compatibility).toContain("Generated And Tested");
  expect(compatibility).toContain("Next.js App Router");
  expect(compatibility).toContain("React");
  expect(compatibility).toContain("shadcn-style UI");
  expect(compatibility).toContain("Prisma");
  expect(compatibility).toContain("Postgres");
  expect(compatibility).toContain("Bun");
  expect(compatibility).toContain("Future-Compatible Adapter Targets");
  expect(compatibility).toContain("Drizzle");
  expect(compatibility).toContain("tRPC");
  expect(compatibility).toContain("TanStack Start");
  expect(compatibility).toContain("NestJS");
  expect(compatibility).toContain("Hono / Elysia-style HTTP");
  expect(compatibility).toContain("@betterfeedback/http");
  expect(compatibility).toContain("Framework-neutral Fetch Request/Response");
  expect(compatibility).toContain("Do not describe these targets as generated-and-tested");
  expect(compatibility).toContain("Core must stay framework-agnostic.");
  expect(compatibility).toContain("upgrade` must stay additive");
});

test("BetterAuth source notes preserve useful structural inspiration", () => {
  const readme = read("README.md");
  const notes = read("docs/research/betterauth-source-notes.md");
  const featureUnits = read("docs/architecture/feature-units.md");
  const packageJson = read("packages/test-utils/package.json");
  const testUtilsSource = read("packages/test-utils/src/index.ts");

  expect(readme).toContain("docs/research/betterauth-source-notes.md");
  expect(readme).toContain("docs/architecture/feature-units.md");
  expect(readme).toContain("@betterfeedback/test-utils");
  expect(packageJson).toContain('"name": "@betterfeedback/test-utils"');
  expect(testUtilsSource).toContain("runRepositoryContractSuite");
  expect(notes).toContain("Adapter conformance package");
  expect(notes).toContain("@betterfeedback/test-utils");
  expect(notes).toContain("Generator API exports");
  expect(notes).toContain("Schema generate/apply split");
  expect(notes).toContain("Composable feature schema");
  expect(notes).toContain("additive feature units");
  expect(notes).toContain("Optional peer dependency packages");
  expect(notes).toContain("Config/path discovery");
  expect(notes).toContain("Postmortems for recurring integration traps");
  expect(notes).toContain("Real-app boundary tests");
  expect(notes).toContain("third-party plugins can wait");
  expect(featureUnits).toContain("Feature units are BetterFeedback's internal upgrade shape");
  expect(featureUnits).toContain("GitHub issue linking");
  expect(featureUnits).toContain("background-agent triage");
  expect(installedFeatureNames()).toEqual(["cli", "doctor", "prompts", "prisma"]);
  expect(coreFeedbackFeatureUnit.upgradePolicy).toMatchObject({
    mode: "additive",
    preservesAppOwnedFiles: true,
    requiresReviewBeforeDatabaseApply: true
  });
  expect(testUtilsSource).toContain("feedback CRUD and scope isolation");
  expect(testUtilsSource).toContain("vote counts and current user vote state");
  expect(testUtilsSource).toContain("attachments and soft deletion");
});

test("event reference documents every core activity event name", () => {
  const readme = read("README.md");
  const eventsDoc = read("docs/reference/events.md");
  const eventsSource = read("packages/core/src/events.ts");
  const domainSource = read("packages/core/src/domain.ts");
  const eventNames = [...eventsSource.matchAll(/\| "([^"]+)"/g)].map((match) => match[1]!);
  const semanticStatusKeys = [
    ...(domainSource.match(/export type SemanticStatusKey =([\s\S]*?);/)?.[1] ?? "").matchAll(/"([^"]+)"/g)
  ].map((match) => match[1]!);

  expect(readme).toContain("docs/reference/events.md");
  expect(eventNames.length).toBeGreaterThan(0);
  expect(semanticStatusKeys.length).toBeGreaterThan(0);

  for (const eventName of eventNames) {
    expect(eventsDoc).toContain(`\`${eventName}\``);
  }

  for (const statusKey of semanticStatusKeys) {
    expect(eventsDoc).toContain(`\`${statusKey}\``);
  }

  expect(eventsDoc).toContain("A board can rename `shipped` to `Done`");
  expect(eventsDoc).toContain('"statusKey": "shipped"');
  expect(eventsDoc).toContain("Notification routing, future changelog foundations, GitHub issue linking, and background agents");
  expect(eventsDoc).toContain("GitHub issue linking");
  expect(eventsDoc).toContain("background agents");
  expect(eventsDoc).toContain("Provider failures must not block feedback writes");
  expect(eventsDoc).toContain("Never write BetterFeedback tables directly from an agent");
});

test("permissions and scope guide documents runtime contracts", () => {
  const readme = read("README.md");
  const guide = read("docs/security/permissions-and-scope.md");
  const productionChecklist = read("docs/security/production-checklist.md");
  const permissionsSource = read("packages/core/src/permissions.ts");
  const scopeSource = read("packages/core/src/scope.ts");
  const actionUnion = permissionsSource.match(/export type PermissionAction =([\s\S]*?);/)?.[1] ?? "";
  const scopeTypeUnion = scopeSource.match(/export type ScopeType =([\s\S]*?);/)?.[1] ?? "";
  const actions = [...actionUnion.matchAll(/"([^"]+)"/g)].map((match) => match[1]!);
  const scopeTypes = [...scopeTypeUnion.matchAll(/"([^"]+)"/g)].map((match) => match[1]!);

  expect(readme).toContain("docs/security/permissions-and-scope.md");
  expect(readme).toContain("docs/security/production-checklist.md");
  expect(actions.length).toBeGreaterThan(0);
  expect(scopeTypes.length).toBeGreaterThan(0);

  for (const action of actions) {
    expect(guide).toContain(`\`${action}\``);
    expect(productionChecklist).toContain(`\`${action}\``);
  }

  for (const scopeType of scopeTypes) {
    expect(guide).toContain(`\`${scopeType}\``);
  }

  for (const reason of [
    "permission_adapter_missing",
    "permission_adapter_error",
    "permission_adapter_timeout",
    "permission_decision_malformed",
    "permission_denied",
    "scope_resolver_missing",
    "scope_missing",
    "scope_invalid"
  ]) {
    expect(guide).toContain(reason);
  }

  expect(guide).toContain("denies protected actions");
  expect(guide).toContain("Do not let agents write BetterFeedback tables directly");
});

test("install upgrade and uninstall docs preserve non-destructive ownership policy", () => {
  const readme = read("README.md");
  const installUpgrade = read("docs/install/upgrade.md");
  const installUninstall = read("docs/install/uninstall.md");
  const permissionsAdapter = read("docs/adapters/permissions.md");
  const rootUpgrade = read("docs/upgrades.md");
  const rootUninstall = read("docs/uninstall.md");

  expect(readme).toContain("docs/install/upgrade.md");
  expect(readme).toContain("docs/install/uninstall.md");
  expect(installUpgrade).toContain("bunx betterfeedback@latest upgrade");
  expect(installUpgrade).toContain("upgrade --apply");
  expect(installUpgrade).toContain("creates only missing files");
  expect(installUpgrade).toContain("data integrity checks");
  expect(installUpgrade).toContain("failure recovery steps");
  expect(installUpgrade).toContain("import dry-run validation");
  expect(installUpgrade).toContain("unsupported manifest version");
  expect(installUpgrade).toContain("Do not overwrite app-owned edits.");
  expect(installUpgrade).toContain("docs/upgrades.md");
  expect(rootUpgrade).toContain("app-owned files must not be silently overwritten");
  expect(rootUpgrade).toContain("dataIntegrityChecks");
  expect(rootUpgrade).toContain("failureRecovery");
  expect(rootUpgrade).toContain("manifest version is newer or unsupported");
  expect(rootUpgrade).toContain("internal additive feature units");
  expect(rootUpgrade).toContain("docs/architecture/feature-units.md");
  expect(rootUpgrade).toContain("Run `betterfeedback export --data ./betterfeedback-data.json`");
  expect(rootUpgrade).toContain("Add `import.run` separately from `export.run`");
  expect(installUpgrade).toContain("make `import.run` distinct from `export.run`");
  expect(permissionsAdapter).toContain("explicit `import.run` branch");

  expect(installUninstall).toContain("bunx betterfeedback@latest uninstall");
  expect(installUninstall).toContain("dry-run inventory");
  expect(installUninstall).toContain("It does not delete files, drop tables, remove packages, edit routes, or delete feedback data.");
  expect(installUninstall).toContain("structured `safety` fields");
  expect(installUninstall).toContain("structured `dataRetention` fields");
  expect(installUninstall).toContain("docs/uninstall.md");
  expect(rootUninstall).toContain("It does not delete files.");
  expect(rootUninstall).toContain("safety.requiresReviewedDiff");
  expect(rootUninstall).toContain("dataRetention.exportCommand");
});
