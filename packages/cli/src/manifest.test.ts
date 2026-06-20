import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { installedFeatureNames } from "./feature-units";
import { getGeneratedFileStatus, manifestPath, readManifest, upgradeManifest, writeInitialManifest } from "./manifest";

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

const createProject = async () => {
  const cwd = await mkdtemp(join(tmpdir(), "betterfeedback-init-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ dependencies: { typescript: "^5.9.3" } }));
  return cwd;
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

test("writes an initial manifest and setup prompts", async () => {
  const cwd = await createProject();
  const result = writeInitialManifest({ cwd });

  expect(result.created).toContain(".betterfeedback/manifest.json");
  expect(existsSync(manifestPath(cwd))).toBe(true);
  expect(existsSync(join(cwd, ".betterfeedback/prompts/current-user-adapter.md"))).toBe(true);
  expect(existsSync(join(cwd, ".betterfeedback/prompts/notification-adapter.md"))).toBe(true);
  expect(existsSync(join(cwd, ".betterfeedback/prompts/rate-limit-adapter.md"))).toBe(true);
  expect(existsSync(join(cwd, ".betterfeedback/prompts/storage-adapter.md"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/current-user.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/notifications.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/permissions.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/rate-limit.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/storage.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/repository.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/route-handlers.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/components/feedback-widget.module.css"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/components/ui/button.tsx"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/components/ui/badge.tsx"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/components/ui/card.tsx"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/components/ui/godmode-ui.module.css"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/lib/utils.ts"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/scope.ts"))).toBe(true);
  expect(existsSync(join(cwd, ".betterfeedback/prisma/schema.prisma"))).toBe(true);
  expect(existsSync(join(cwd, ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql"))).toBe(true);
  expect(existsSync(join(cwd, ".betterfeedback/prisma/seed.sql"))).toBe(true);
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/route-handler.md"), "utf8")).toContain(
    "app/api/betterfeedback/feedback/route.ts"
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/route-handler.md"), "utf8")).toContain(
    "route wiring contract checks"
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/route-handler.md"), "utf8")).toContain(
    "mergeFeedbackData"
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/route-handler.md"), "utf8")).toContain(
    "explicit merge copy/move policy behavior"
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/route-handler.md"), "utf8")).toContain(
    "malformed payloads returning `invalid_request`"
  );
  expect(readFileSync(join(cwd, "betterfeedback/route-handlers.ts"), "utf8")).toContain(
    "export const PATCH = handlers.PATCH"
  );
  expect(readFileSync(join(cwd, "betterfeedback/route-handlers.ts"), "utf8")).toContain(
    '{ boardSlug: "bug-reports" }'
  );
  const repositorySource = readFileSync(join(cwd, "betterfeedback/repository.ts"), "utf8");
  for (const methodName of [
    "listBoards",
    "getBoardBySlug",
    "getBoardById",
    "getDefaultStatus",
    "getStatusById",
    "listStatusesByBoard",
    "getFeedbackById",
    "createFeedback",
    "listFeedback",
    "updateFeedback",
    "mergeFeedbackData",
    "setVote",
    "listVotes",
    "createComment",
    "listComments",
    "getCommentById",
    "updateComment",
    "createAttachment",
    "listAttachments",
    "getAttachmentById",
    "deleteAttachment",
    "setNotificationPreference",
    "getNotificationPreference",
    "listNotificationPreferences",
    "recordActivity"
  ]) {
    expect(repositorySource).toContain(`async ${methodName}()`);
  }
  expect(repositorySource).toContain(
    "BetterFeedback merge data movement is not wired yet"
  );
  expect(readFileSync(join(cwd, "betterfeedback/config.ts"), "utf8")).toContain("rateLimit");
  expect(readFileSync(join(cwd, "betterfeedback/config.ts"), "utf8")).toContain("attachments");
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/rate-limit-adapter.md"), "utf8")).toContain(
    "feedback.create"
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/storage-adapter.md"), "utf8")).toContain(
    "allowedContentTypes"
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prompts/notification-adapter.md"), "utf8")).toContain(
    "createResendNotificationAdapter"
  );
  const currentUserPrompt = readFileSync(join(cwd, ".betterfeedback/prompts/current-user-adapter.md"), "utf8");
  expect(currentUserPrompt).toContain("betterfeedback/current-user.ts");
  expect(currentUserPrompt).toContain("currentUser");
  expect(currentUserPrompt).toContain("Do not add foreign keys");
  expect(currentUserPrompt).toContain("host user ids");
  expect(currentUserPrompt).toContain("not app-user foreign keys");
  expect(currentUserPrompt).toContain("signed-out auth-required");
  expect(currentUserPrompt).toContain("current-user contract checks");
  expect(currentUserPrompt).toContain("snapshot field redaction");
  const permissionPrompt = readFileSync(join(cwd, ".betterfeedback/prompts/permission-adapter.md"), "utf8");
  expect(permissionPrompt).toContain("betterfeedback/permissions.ts");
  expect(permissionPrompt).toContain("feedback.moderate");
  expect(permissionPrompt).toContain("comment.moderate");
  expect(permissionPrompt).toContain("attachment.delete");
  expect(permissionPrompt).toContain("import.run");
  expect(permissionPrompt).toContain("Fail closed");
  expect(permissionPrompt).toContain("permission contract checks");
  expect(permissionPrompt).toContain("denied-by-default fixture");
  const scopePrompt = readFileSync(join(cwd, ".betterfeedback/prompts/scope-resolver.md"), "utf8");
  expect(scopePrompt).toContain("betterfeedback/scope.ts");
  expect(scopePrompt).toContain('mode: "scoped"');
  expect(scopePrompt).toContain("one scope is not listed");
  expect(scopePrompt).toContain("scope contract checks");
  expect(scopePrompt).toContain("missing scope returns a setup failure");
  const storagePrompt = readFileSync(join(cwd, ".betterfeedback/prompts/storage-adapter.md"), "utf8");
  expect(storagePrompt).toContain("storage contract checks");
  expect(storagePrompt).toContain("storage is not called when validation fails");
  const notificationPrompt = readFileSync(join(cwd, ".betterfeedback/prompts/notification-adapter.md"), "utf8");
  expect(notificationPrompt).toContain("notification contract checks");
  expect(notificationPrompt).toContain("signed recipient-bound manage tokens");
  const doctorPrompt = readFileSync(join(cwd, ".betterfeedback/prompts/doctor-fixes.md"), "utf8");
  expect(doctorPrompt).toContain("betterfeedback doctor --json");
  expect(doctorPrompt).toContain("Fix every `fail` check first");
  expect(doctorPrompt).toContain("Do not silence doctor");
  const uiPrompt = readFileSync(join(cwd, ".betterfeedback/prompts/ui-component.md"), "utf8");
  expect(uiPrompt).toContain("BetterFeedbackWidget");
  expect(uiPrompt).toContain("BetterFeedbackKanbanBoard");
  expect(uiPrompt).toContain("BetterFeedbackModerationPanel");
  expect(uiPrompt).toContain("kanban UI can switch boards with `?moderation=1`");
  expect(uiPrompt).toContain("Do not expose the moderator panel");
  expect(uiPrompt).toContain("components.json");
  expect(uiPrompt).toContain("Button, Card, Badge");
  expect(uiPrompt).toContain("generated Godmode fallback primitives");
  expect(uiPrompt).toContain("Godmode is Luminar");
  expect(uiPrompt).toContain("canonical Luminar design source of truth");
  expect(uiPrompt).toContain("betterfeedback/components/ui");
  expect(uiPrompt).toContain("packages/extension/src/styles/app.css");
  expect(uiPrompt).toContain("packages/ui/src/components/{button,card,badge}.tsx");
  expect(uiPrompt).toContain("packages/ui/src/styles/tokens.css");
  expect(uiPrompt).toContain("packages/landing/src/styles.css");
  expect(uiPrompt).toContain("packages/landing/public/fonts/Matter-*.woff2");
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "BetterFeedbackModerationPanel"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "state.statuses.map"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain("status.color");
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain("status.icon");
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "getFeedbackSubmitState"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "formatFeedbackError"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "Voting disabled"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "Comments are disabled."
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "state.setNotificationPreference"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "Board email muted"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "setBoardEmailEnabled(true)"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain("boardSlug");
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain("Email muted");
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "state.createAttachment"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "Attachment upload was not prepared"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    "state.attachmentsByFeedbackId"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.module.css"), "utf8")).toContain(
    ".attachmentButton"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.module.css"), "utf8")).toContain(
    ".attachmentError"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.module.css"), "utf8")).toContain(
    ".disabledVoteLabel"
  );
  const godmodeFallbackCss = readFileSync(join(cwd, "betterfeedback/components/ui/godmode-ui.module.css"), "utf8");
  expect(godmodeFallbackCss).toContain("height: 36px;");
  expect(godmodeFallbackCss).toContain("box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1);");
  expect(godmodeFallbackCss).toContain("grid-template-rows: auto auto;");
  expect(godmodeFallbackCss).not.toContain("font-family: var(--bf-font-display);");
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "state.statuses.length"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/kanban-board.tsx"), "utf8")).toContain(
    'role="heading"'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "formatFeedbackError"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "formatAdminUserSnapshot"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "supportedMergePolicyOptions"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "Merge target for "
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "disabled={option.disabled}"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "state.commentsByFeedbackId"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "state.moderateComment"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "Delete comment"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "state.updateTriage"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "priorityFromDraft"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "Save priority"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "status.behavior"
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    'defaultBoardSlug = "bug-reports"'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    "boardSlug: activeBoardSlug"
  );

  const manifest = readManifest(cwd);
  expect(manifest.ok).toBe(true);
  if (manifest.ok) {
    expect(manifest.manifest.mode).toBe("single-scope");
    expect(manifest.manifest.schemaPrefix).toBe("betterfeedback_");
    expect(manifest.manifest.features).toEqual(installedFeatureNames());
    expect(manifest.manifest.features).toContain("prisma");
    expect(manifest.manifest.prompts.length).toBeGreaterThan(0);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/permissions.ts" && file.owner === "app")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/storage.ts" && file.kind === "storage-adapter")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/route-handlers.ts" && file.kind === "next-route-handlers")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/components/feedback-widget.tsx" && file.kind === "react-feedback-widget")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/components/moderation-panel.tsx" && file.kind === "react-moderation-panel")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/components/ui/button.tsx" && file.kind === "godmode-fallback-button")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/components/ui/badge.tsx" && file.kind === "godmode-fallback-badge")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/components/ui/card.tsx" && file.kind === "godmode-fallback-card")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === "betterfeedback/components/ui/godmode-ui.module.css" && file.kind === "godmode-fallback-ui-styles")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === ".betterfeedback/prisma/schema.prisma" && file.kind === "prisma-schema")).toBe(true);
    expect(manifest.manifest.generatedFiles.some((file) => file.path === ".betterfeedback/prisma/seed.sql" && file.kind === "postgres-seed")).toBe(true);
    expect(manifest.manifest.generatedFiles.find((file) => file.path === "betterfeedback/permissions.ts")?.hash).toStartWith("sha256:");
    expect(manifest.manifest.uiProfile).toMatchObject({
      strategy: "fallback",
      requestedFallback: false,
      configPath: null,
      configRoot: null,
      aliases: {
        ui: null,
        components: null,
        utils: null
      },
      warnings: [
        {
          code: "components-json-missing",
          message: "components.json not found"
        }
      ],
      sourceFingerprints: [],
      verificationStatus: "not-verified"
    });
  }
});

test("writes framework-aware route setup prompts", async () => {
  const cwd = await createProject();
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({
      dependencies: {
        typescript: "^5.9.3"
      },
      workspaces: ["packages/*"]
    })
  );
  mkdirSync(join(cwd, "packages/landing/src/app"), { recursive: true });
  mkdirSync(join(cwd, "packages/backend/src"), { recursive: true });
  writeFileSync(
    join(cwd, "packages/landing/package.json"),
    JSON.stringify({
      name: "@fixture/landing",
      dependencies: {
        "@tanstack/react-router": "^1.95.0"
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

  writeInitialManifest({ cwd });

  const routePrompt = readFileSync(join(cwd, ".betterfeedback/prompts/route-handler.md"), "utf8");
  expect(routePrompt).toContain("Detected route integrations:");
  expect(routePrompt).toContain("- TanStack Router SPA: packages/landing");
  expect(routePrompt).toContain("- Effect HttpApi: packages/backend/src/server.ts");
  expect(routePrompt).toContain("Import `createBetterFeedbackRequestHandler` from `@betterfeedback/http`.");
  expect(routePrompt).toContain("TanStack Start path:");
  expect(routePrompt).toContain("Effect HttpApi path:");
  expect(routePrompt).toContain("Do not bypass the existing HttpApi contract");
  expect(routePrompt).toContain("while the backend endpoint lives in the server package");
});

test("writes native UI profile metadata from host shadcn config", async () => {
  const cwd = await createProject();
  writeRootShadcn(cwd);

  const result = writeInitialManifest({ cwd });
  const profile = result.manifest.uiProfile;

  expect(profile).toMatchObject({
    strategy: "native",
    requestedFallback: false,
    configPath: "components.json",
    configRoot: ".",
    aliases: {
      ui: "@/components/ui",
      components: "@/components",
      utils: "@/lib/utils"
    },
    hostShell: {
      layoutCandidates: ["app/layout.tsx"],
      cssCandidates: ["app/globals.css"]
    },
    verificationStatus: "not-verified"
  });
  expect(profile?.primitives).toContainEqual(
    expect.objectContaining({
      name: "Button",
      strategy: "native",
      importSpecifier: "@/components/ui/button",
      existingPaths: ["components/ui/button.tsx"]
    })
  );
  expect(profile?.primitives).toContainEqual(
    expect.objectContaining({
      name: "cn",
      strategy: "native",
      importSpecifier: "@/lib/utils",
      existingPaths: ["lib/utils.ts"]
    })
  );
  expect(profile?.sourceFingerprints.map((fingerprint) => fingerprint.path)).toEqual(
    expect.arrayContaining(["components.json", "components/ui/button.tsx", "app/globals.css"])
  );
  expect(result.created).not.toContain("betterfeedback/components/ui/button.tsx");
  expect(result.created).not.toContain("betterfeedback/components/ui/card.tsx");
  expect(result.created).not.toContain("betterfeedback/components/ui/input.tsx");
  expect(result.created).not.toContain("betterfeedback/components/ui/textarea.tsx");
  expect(result.created).toContain("betterfeedback/components/ui/select.tsx");
  expect(result.created).toContain("betterfeedback/components/ui/godmode-ui.module.css");
  expect(existsSync(join(cwd, "betterfeedback/components/ui/button.tsx"))).toBe(false);
  expect(existsSync(join(cwd, "betterfeedback/components/ui/card.tsx"))).toBe(false);
  expect(existsSync(join(cwd, "betterfeedback/components/ui/select.tsx"))).toBe(true);
  expect(existsSync(join(cwd, "betterfeedback/lib/utils.ts"))).toBe(true);
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    'import { Button } from "@/components/ui/button";'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    'import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    'import { Input } from "@/components/ui/input";'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    'import { Textarea } from "@/components/ui/textarea";'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/kanban-board.tsx"), "utf8")).toContain(
    'import { Select } from "./ui/select";'
  );
  expect(readFileSync(join(cwd, "betterfeedback/components/moderation-panel.tsx"), "utf8")).toContain(
    'import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";'
  );
  const uiPrompt = readFileSync(join(cwd, ".betterfeedback/prompts/ui-component.md"), "utf8");
  expect(uiPrompt).toContain("UI profile strategy: native");
  expect(uiPrompt).toContain("- Button: @/components/ui/button");
  expect(uiPrompt).toContain("- Card: @/components/ui/card");
  expect(uiPrompt).toContain("- CSS: app/globals.css");
  expect(uiPrompt).toContain("Use the selected native imports above.");
  expect(uiPrompt).not.toContain("generated Godmode fallback primitives");
  expect(uiPrompt).not.toContain("Godmode is Luminar");

  const manifest = readManifest(cwd);
  expect(manifest.ok).toBe(true);
  if (manifest.ok) {
    expect(manifest.manifest.uiProfile?.strategy).toBe("native");
    expect(manifest.manifest.generatedFiles.some((file) => file.kind === "godmode-fallback-button")).toBe(false);
    expect(manifest.manifest.generatedFiles.some((file) => file.kind === "godmode-fallback-card")).toBe(false);
  }
});

test("falls back when native shadcn config is package-local from the generation root", async () => {
  const cwd = await createProject();
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ workspaces: ["packages/app"] }));
  mkdirSync(join(cwd, "packages/app/components/ui"), { recursive: true });
  mkdirSync(join(cwd, "packages/app/lib"), { recursive: true });
  mkdirSync(join(cwd, "packages/app/app"), { recursive: true });
  writeFileSync(join(cwd, "packages/app/package.json"), JSON.stringify({ name: "fixture-app" }));
  writeFileSync(join(cwd, "packages/app/components/ui/button.tsx"), shadcnButtonSource);
  writeFileSync(join(cwd, "packages/app/components/ui/card.tsx"), shadcnCardSource);
  writeFileSync(join(cwd, "packages/app/components/ui/input.tsx"), shadcnInputSource);
  writeFileSync(join(cwd, "packages/app/components/ui/textarea.tsx"), shadcnTextareaSource);
  writeFileSync(join(cwd, "packages/app/lib/utils.ts"), "export const cn = (...values: string[]) => values.join(' ');");
  writeFileSync(join(cwd, "packages/app/app/globals.css"), "@theme { --radius: 0.5rem; }");
  writeFileSync(
    join(cwd, "packages/app/components.json"),
    JSON.stringify({
      style: "new-york",
      tailwind: { css: "app/globals.css", cssVariables: true },
      aliases: { ui: "@/components/ui", components: "@/components", utils: "@/lib/utils" }
    })
  );

  const result = writeInitialManifest({ cwd });

  expect(result.created).toContain("betterfeedback/components/ui/button.tsx");
  expect(readFileSync(join(cwd, "betterfeedback/components/feedback-widget.tsx"), "utf8")).toContain(
    'import { Button } from "./ui/button";'
  );
  const manifest = readManifest(cwd);
  expect(manifest.ok).toBe(true);
  if (!manifest.ok) return;

  expect(manifest.manifest.uiProfile).toMatchObject({
    strategy: "fallback",
    configPath: "packages/app/components.json",
    configRoot: "packages/app"
  });
  expect(manifest.manifest.uiProfile?.warnings).toContainEqual(
    expect.objectContaining({ code: "package-config-root-unsupported" })
  );
  expect(manifest.manifest.uiProfile?.primitives.every((primitive) => primitive.strategy !== "native")).toBe(true);
});

test("writes Prisma artifacts with a custom schema prefix", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd, schemaPrefix: "acme_feedback_" });

  expect(readFileSync(join(cwd, ".betterfeedback/prisma/schema.prisma"), "utf8")).toContain(
    '@@map("acme_feedback_boards")'
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prisma/schema.prisma"), "utf8")).toContain(
    'votePresentation String   @default("net_score")'
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql"), "utf8")).toContain(
    'CREATE TABLE "acme_feedback_feedback"'
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql"), "utf8")).toContain(
    '"votePresentation" text NOT NULL DEFAULT \'net_score\''
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prisma/seed.sql"), "utf8")).toContain(
    'INSERT INTO "acme_feedback_boards"'
  );
  expect(readFileSync(join(cwd, ".betterfeedback/prisma/seed.sql"), "utf8")).toContain("ON CONFLICT");
});

test("writes scoped mode into generated config", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd, mode: "scoped" });

  const manifest = readManifest(cwd);
  expect(manifest.ok).toBe(true);
  if (manifest.ok) {
    expect(manifest.manifest.mode).toBe("scoped");
  }
  expect(readFileSync(join(cwd, "betterfeedback/config.ts"), "utf8")).toContain('mode: "scoped"');
});

test("init is idempotent and preserves prompt edits", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });

  const promptPath = join(cwd, ".betterfeedback/prompts/current-user-adapter.md");
  writeFileSync(promptPath, "custom prompt edit");

  const second = writeInitialManifest({ cwd });

  expect(second.preserved).toContain(".betterfeedback/manifest.json");
  expect(second.preserved).toContain(".betterfeedback/prompts/current-user-adapter.md");
  expect(readFileSync(promptPath, "utf8")).toBe("custom prompt edit");
});

test("init preserves edited Prisma artifacts", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });

  const schemaPath = join(cwd, ".betterfeedback/prisma/schema.prisma");
  writeFileSync(schemaPath, "custom schema edit");

  const second = writeInitialManifest({ cwd });

  expect(second.preserved).toContain(".betterfeedback/prisma/schema.prisma");
  expect(readFileSync(schemaPath, "utf8")).toBe("custom schema edit");
});

test("reports invalid manifests", async () => {
  const cwd = await createProject();
  mkdirSync(join(cwd, ".betterfeedback"), { recursive: true });
  writeFileSync(manifestPath(cwd), "{ nope");

  const result = readManifest(cwd);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.reason).toBe("invalid");
  }
});

test("reports unsupported manifest versions", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });
  const manifest = JSON.parse(readFileSync(manifestPath(cwd), "utf8")) as Record<string, unknown>;
  writeFileSync(manifestPath(cwd), `${JSON.stringify({ ...manifest, version: "9.0.0" }, null, 2)}\n`);

  const read = readManifest(cwd);
  expect(read).toMatchObject({
    ok: false,
    reason: "unsupported-version"
  });
  if (read.ok || read.reason !== "unsupported-version") return;
  expect(read.detail).toContain("Manifest version 9.0.0 is not supported");

  const upgrade = upgradeManifest({ cwd });
  expect(upgrade).toMatchObject({
    ok: false,
    reason: "unsupported-manifest-version"
  });
});

test("plans additive upgrades without writing files", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });
  rmSync(join(cwd, "betterfeedback/route-handlers.ts"));

  const result = upgradeManifest({ cwd });

  expect(result.ok).toBe(true);
  if (!result.ok) return;

  expect(result.applied).toBe(false);
  expect(result.wouldCreate).toContain("betterfeedback/route-handlers.ts");
  expect(result.created).toEqual([]);
  expect(result.edited).toEqual([]);
  expect(result.schemaPreflight).toEqual({
    status: "review-required",
    schemaPath: ".betterfeedback/prisma/schema.prisma",
    migrationPath: ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
    schemaPrefix: "betterfeedback_",
    forwardOnly: true,
    databaseMigrationApplied: false,
    dataIntegrityChecks: [
      "Run betterfeedback doctor after applying additive files.",
      "Run betterfeedback export --data ./betterfeedback-data.json before host-owned database migrations.",
      "Run betterfeedback import --file ./betterfeedback-backup.json as a dry-run before restoring or moving data.",
      "Run the host app's repository or route smoke tests for create, list, vote, comment, attachment, moderation, notification preference, and export/import paths."
    ],
    failureRecovery: [
      "If upgrade --apply is interrupted, rerun betterfeedback upgrade before rerunning upgrade --apply.",
      "Review git diff before applying database migrations or wiring newly created files.",
      "Restore from ./betterfeedback-backup.json only after betterfeedback import --file ./betterfeedback-backup.json reports a valid dry-run.",
      "Run betterfeedback doctor after recovery and keep any failed checks blocking."
    ],
    guidance: [
      "Review generated Prisma schema and SQL before applying database changes.",
      "Review and apply .betterfeedback/prisma/seed.sql after migrations so the default boards and statuses exist.",
      "Export or back up BetterFeedback data before running host-owned migrations.",
      "Apply migrations only through the host app's reviewed migration process."
    ]
  });
  expect(existsSync(join(cwd, "betterfeedback/route-handlers.ts"))).toBe(false);
});

test("reports edited generated files during upgrade dry-run", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });
  writeFileSync(join(cwd, "betterfeedback/permissions.ts"), "custom permissions");

  const result = upgradeManifest({ cwd });

  expect(result.ok).toBe(true);
  if (!result.ok) return;

  expect(result.applied).toBe(false);
  expect(result.edited).toContain("betterfeedback/permissions.ts");
  expect(readFileSync(join(cwd, "betterfeedback/permissions.ts"), "utf8")).toBe("custom permissions");
});

test("writes native UI candidates without overwriting edited app-owned surfaces", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });
  const widgetPath = join(cwd, "betterfeedback/components/feedback-widget.tsx");
  const candidatePath = ".betterfeedback/native-ui-candidates/betterfeedback__components__feedback-widget.tsx";
  writeFileSync(widgetPath, "custom feedback widget");

  const dryRun = upgradeManifest({ cwd });

  expect(dryRun.ok).toBe(true);
  if (!dryRun.ok) return;

  expect(dryRun.edited).toContain("betterfeedback/components/feedback-widget.tsx");
  expect(dryRun.nativeUiCandidates).toContainEqual({
    sourcePath: "betterfeedback/components/feedback-widget.tsx",
    candidatePath
  });
  expect(existsSync(join(cwd, candidatePath))).toBe(false);

  const applied = upgradeManifest({ cwd, apply: true });

  expect(applied.ok).toBe(true);
  if (!applied.ok) return;

  expect(readFileSync(widgetPath, "utf8")).toBe("custom feedback widget");
  expect(readFileSync(join(cwd, candidatePath), "utf8")).toContain("export const BetterFeedbackWidget");
});

test("backfills generated file hashes for older manifests", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });
  const current = readManifest(cwd);
  expect(current.ok).toBe(true);
  if (!current.ok) return;

  const { uiProfile: _uiProfile, ...legacyManifest } = current.manifest;
  writeFileSync(
    manifestPath(cwd),
    JSON.stringify(
      {
        ...legacyManifest,
        generatedFiles: current.manifest.generatedFiles.map(({ hash: _hash, ...file }) => file)
      },
      null,
      2
    )
  );
  writeFileSync(join(cwd, "betterfeedback/permissions.ts"), "custom permissions");

  const result = upgradeManifest({ cwd });

  expect(result.ok).toBe(true);
  if (!result.ok) return;

  expect(result.edited).toContain("betterfeedback/permissions.ts");
  expect(result.manifest.generatedFiles.find((file) => file.path === "betterfeedback/permissions.ts")?.hash).toStartWith(
    "sha256:"
  );
  expect(result.manifest.uiProfile).toMatchObject({
    strategy: "fallback",
    verificationStatus: "not-verified"
  });
  expect(readFileSync(join(cwd, "betterfeedback/permissions.ts"), "utf8")).toBe("custom permissions");
});

test("reports unchanged manifests without UI profile timestamp churn", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });

  const result = upgradeManifest({ cwd });

  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.manifestUpdated).toBe(false);
});

test("applies additive upgrades without overwriting app-owned files", async () => {
  const cwd = await createProject();
  writeInitialManifest({ cwd });
  const permissionsPath = join(cwd, "betterfeedback/permissions.ts");
  writeFileSync(permissionsPath, "custom permissions");
  rmSync(join(cwd, "betterfeedback/route-handlers.ts"));

  const result = upgradeManifest({ cwd, apply: true });

  expect(result.ok).toBe(true);
  if (!result.ok) return;

  expect(result.applied).toBe(true);
  expect(result.created).toContain("betterfeedback/route-handlers.ts");
  expect(result.preserved).toContain("betterfeedback/permissions.ts");
  expect(result.edited).toContain("betterfeedback/permissions.ts");
  expect(readFileSync(permissionsPath, "utf8")).toBe("custom permissions");
  expect(readFileSync(join(cwd, "betterfeedback/route-handlers.ts"), "utf8")).toContain(
    "export const PUT = handlers.PUT"
  );
  expect(readFileSync(join(cwd, "betterfeedback/route-handlers.ts"), "utf8")).toContain(
    '{ boardSlug: "bug-reports" }'
  );
  expect(getGeneratedFileStatus(cwd, result.manifest).edited).not.toContain("betterfeedback/route-handlers.ts");
});
