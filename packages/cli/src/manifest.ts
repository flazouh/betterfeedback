import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { createPostgresMigrationSql, createPostgresSeedSql, createPrismaSchema } from "@betterfeedback/prisma";
import { Schema } from "effect";
import { installedFeatureNames } from "./feature-units";
import { detectCliIntegrations, type IntegrationDetection } from "./integrations";
import {
  renderReactShadcnButtonImport,
  renderReactShadcnCardImportWithoutAction,
  renderReactShadcnInputImport,
  renderReactShadcnSelectImport,
  renderReactShadcnTextareaImport,
  selectReactShadcnRenderer,
  shouldGenerateReactShadcnFallbackFile,
  type ReactShadcnRendererSelection,
  type ReactShadcnUiProfile
} from "./generators/react-shadcn/ui-renderer";
import { detectUiProfile, detectWorkspacePackages, type PackageJson, type UiProfile } from "./ui-profile";

const GeneratedFileSchema = Schema.Struct({
  path: Schema.String,
  owner: Schema.Literal("betterfeedback", "app"),
  kind: Schema.String,
  hash: Schema.optional(Schema.String)
});

const PromptFileSchema = Schema.Struct({
  path: Schema.String,
  purpose: Schema.String
});

const UiProfilePrimitiveSchema = Schema.Struct({
  name: Schema.String,
  strategy: Schema.Literal("native", "local-fallback", "intentional-fallback", "unsupported"),
  importSpecifier: Schema.NullOr(Schema.String),
  candidatePaths: Schema.Array(Schema.String),
  existingPaths: Schema.Array(Schema.String)
});

const UiProfileWarningSchema = Schema.Struct({
  code: Schema.String,
  message: Schema.String,
  detail: Schema.optional(Schema.String)
});

const UiProfileMetadataSchema = Schema.Struct({
  strategy: Schema.Literal("native", "native-with-warnings", "fallback"),
  requestedFallback: Schema.Boolean,
  configPath: Schema.NullOr(Schema.String),
  configRoot: Schema.NullOr(Schema.String),
  aliases: Schema.Struct({
    ui: Schema.NullOr(Schema.String),
    components: Schema.NullOr(Schema.String),
    utils: Schema.NullOr(Schema.String)
  }),
  primitives: Schema.Array(UiProfilePrimitiveSchema),
  warnings: Schema.Array(UiProfileWarningSchema),
  sourceFingerprints: Schema.Array(
    Schema.Struct({
      path: Schema.String,
      sha256: Schema.String
    })
  ),
  hostShell: Schema.Struct({
    routeCandidates: Schema.Array(Schema.String),
    layoutCandidates: Schema.Array(Schema.String),
    cssCandidates: Schema.Array(Schema.String)
  }),
  verificationStatus: Schema.Literal("not-verified"),
  detectedAt: Schema.String
});

export const ManifestSchema = Schema.Struct({
  version: Schema.String,
  installedAt: Schema.String,
  updatedAt: Schema.String,
  schemaPrefix: Schema.String,
  mode: Schema.Literal("single-scope", "scoped"),
  features: Schema.Array(Schema.String),
  generatedFiles: Schema.Array(GeneratedFileSchema),
  prompts: Schema.Array(PromptFileSchema),
  uiProfile: Schema.optional(UiProfileMetadataSchema)
});

export type BetterFeedbackManifest = Schema.Schema.Type<typeof ManifestSchema>;
export type UiProfileMetadata = NonNullable<BetterFeedbackManifest["uiProfile"]>;
export const supportedManifestVersions = ["0.0.0"] as const;

export type InitOptions = {
  cwd: string;
  mode?: "single-scope" | "scoped";
  schemaPrefix?: string;
};

export type InitResult = {
  manifest: BetterFeedbackManifest;
  created: string[];
  preserved: string[];
};

export type UpgradeOptions = {
  cwd: string;
  apply?: boolean;
};

export type SchemaPreflight = {
  status: "review-required";
  schemaPath: string;
  migrationPath: string;
  schemaPrefix: string;
  forwardOnly: true;
  databaseMigrationApplied: false;
  dataIntegrityChecks: string[];
  failureRecovery: string[];
  guidance: string[];
};

export type NativeUiCandidate = {
  sourcePath: string;
  candidatePath: string;
};

export type UpgradeResult =
  | {
      ok: true;
      applied: boolean;
      manifest: BetterFeedbackManifest;
      wouldCreate: string[];
      created: string[];
      preserved: string[];
      edited: string[];
      nativeUiCandidates: NativeUiCandidate[];
      manifestUpdated: boolean;
      schemaPreflight: SchemaPreflight;
    }
  | {
      ok: false;
      reason: "missing-manifest" | "invalid-manifest" | "unsupported-manifest-version";
      path: string;
      detail?: string;
    };

export type UiProfileStatusReport = {
  state: "missing" | "current" | "stale";
  stored: UiProfileMetadata | null;
  current: UiProfileMetadata;
  changedSourceFingerprints: string[];
};

export type UninstallFilePlan = {
  path: string;
  owner: "betterfeedback" | "app";
  kind: string;
  exists: boolean;
};

export type UninstallSafety = {
  destructiveActions: false;
  removesFiles: false;
  dropsTables: false;
  removesPackages: false;
  editsRoutes: false;
  requiresReviewedDiff: true;
  requiresExportOrBackupBeforeDataDeletion: true;
  guidance: string[];
};

export type UninstallDataRetention = {
  schemaPrefix: string;
  trackedDataSurfaces: string[];
  exportCommand: string;
  importDryRunCommand: string;
  tableReview: string;
};

export type UninstallResult =
  | {
      ok: true;
      manifest: BetterFeedbackManifest;
      files: UninstallFilePlan[];
      present: string[];
      missing: string[];
      safety: UninstallSafety;
      dataRetention: UninstallDataRetention;
      manualSteps: string[];
    }
  | {
      ok: false;
      reason: "missing-manifest" | "invalid-manifest" | "unsupported-manifest-version";
      path: string;
      detail?: string;
    };

export type ManifestReadResult =
  | { ok: true; manifest: BetterFeedbackManifest; path: string }
  | { ok: false; reason: "missing"; path: string }
  | { ok: false; reason: "unsupported-version"; path: string; detail: string }
  | { ok: false; reason: "invalid"; path: string; detail: string };

export type GeneratedFileStatus = {
  path: string;
  owner: "betterfeedback" | "app";
  kind: string;
  exists: boolean;
  edited: boolean;
};

export type GeneratedFileStatusReport = {
  files: GeneratedFileStatus[];
  present: string[];
  missing: string[];
  edited: string[];
};

export const manifestPath = (cwd: string): string => join(cwd, ".betterfeedback", "manifest.json");

const promptFiles = [
  {
    path: ".betterfeedback/prompts/current-user-adapter.md",
    purpose: "Wire the host app current-user adapter."
  },
  {
    path: ".betterfeedback/prompts/permission-adapter.md",
    purpose: "Wire the host app capability-based permission adapter."
  },
  {
    path: ".betterfeedback/prompts/scope-resolver.md",
    purpose: "Wire scope resolution for scoped installs."
  },
  {
    path: ".betterfeedback/prompts/rate-limit-adapter.md",
    purpose: "Wire host-owned rate limits for BetterFeedback write actions."
  },
  {
    path: ".betterfeedback/prompts/storage-adapter.md",
    purpose: "Wire optional host-owned attachment storage and validation."
  },
  {
    path: ".betterfeedback/prompts/notification-adapter.md",
    purpose: "Wire optional notification delivery for BetterFeedback events."
  },
  {
    path: ".betterfeedback/prompts/route-handler.md",
    purpose: "Wire BetterFeedback route handlers to the host app server framework and Prisma client."
  },
  {
    path: ".betterfeedback/prompts/ui-component.md",
    purpose: "Place the app-owned BetterFeedback UI component in the host app."
  },
  {
    path: ".betterfeedback/prompts/doctor-fixes.md",
    purpose: "Resolve doctor warnings and failures."
  }
] as const;

const adapterFiles = [
  {
    path: "betterfeedback/config.ts",
    kind: "config",
    body: `import { currentUser } from "./current-user";
import { notificationRecipients, notifications } from "./notifications";
import { can } from "./permissions";
import { rateLimit } from "./rate-limit";
import { repository } from "./repository";
import { resolveScope } from "./scope";
import { attachments, storage } from "./storage";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  notifications,
  notificationRecipients,
  permissions: can,
  rateLimit,
  scope: resolveScope,
  ...(storage ? { storage } : {}),
  ...(attachments ? { attachments } : {})
} as const;
`
  },
  {
    path: "betterfeedback/storage.ts",
    kind: "storage-adapter",
    body: `import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";

// Attachments are disabled until both exports are replaced with host-owned implementations.
export const storage: StorageAdapter | undefined = undefined;
export const attachments: AttachmentValidationConfig | undefined = undefined;
`
  },
  {
    path: "betterfeedback/notifications.ts",
    kind: "notification-adapter",
    body: `import type { NotificationAdapter, NotificationRecipientAdapter } from "@betterfeedback/core";

export const notifications: NotificationAdapter = {
  async send() {
    // Replace this with createResendNotificationAdapter(...) or your app's notification pipeline.
    return { skipped: true, reason: "BetterFeedback notifications are not wired yet" };
  }
};

export const notificationRecipients: NotificationRecipientAdapter = async () => {
  // Return host-owned moderator/admin recipients that may receive triage notifications.
  return [];
};
`
  },
  {
    path: "betterfeedback/current-user.ts",
    kind: "current-user-adapter",
    body: `import type { CurrentUserAdapter } from "@betterfeedback/core";

export const currentUser: CurrentUserAdapter = async () => {
  // Replace this with your app's auth/session lookup.
  return null;
};
`
  },
  {
    path: "betterfeedback/permissions.ts",
    kind: "permission-adapter",
    body: `import type { PermissionAdapter } from "@betterfeedback/core";

export const can: PermissionAdapter = async () => {
  // Replace this with your app's capability checks.
  return { allow: false, reason: "BetterFeedback permissions are not wired yet" };
};
`
  },
  {
    path: "betterfeedback/rate-limit.ts",
    kind: "rate-limit-adapter",
    body: `import type { RateLimitAdapter } from "@betterfeedback/core";

export const rateLimit: RateLimitAdapter = async () => {
  // Replace this with your app's abuse controls for write-heavy actions.
  return { allow: true, reason: "BetterFeedback rate limits are not wired yet" };
};
`
  },
  {
    path: "betterfeedback/repository.ts",
    kind: "repository-adapter",
    body: `import type { BetterFeedbackRepository } from "@betterfeedback/core";

export const repository: BetterFeedbackRepository = {
  // Replace this stub with createPrismaBetterFeedbackRepository(prisma).
  async listBoards() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getBoardBySlug() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getBoardById() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getDefaultStatus() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getStatusById() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async listStatusesByBoard() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getFeedbackById() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async createFeedback() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async listFeedback() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async updateFeedback() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async mergeFeedbackData() {
    // Optional but recommended: Prisma supports explicit copy/move merge policies.
    // Custom repositories may throw to keep copy/move policies unavailable until reviewed.
    throw new Error("BetterFeedback merge data movement is not wired yet");
  },
  async setVote() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async listVotes() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async createComment() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async listComments() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getCommentById() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async updateComment() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async createAttachment() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async listAttachments() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getAttachmentById() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async deleteAttachment() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async setNotificationPreference() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async getNotificationPreference() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async listNotificationPreferences() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async recordActivity() {
    throw new Error("BetterFeedback repository is not wired yet");
  }
};
`
  },
  {
    path: "betterfeedback/route-handlers.ts",
    kind: "next-route-handlers",
    body: `import { createBetterFeedbackRouteHandlers, runtime } from "@betterfeedback/next";
import { betterFeedbackConfig } from "./config";

const handlers = createBetterFeedbackRouteHandlers(betterFeedbackConfig, { boardSlug: "bug-reports" });

export { runtime };
export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
`
  },
  {
    path: "betterfeedback/lib/utils.ts",
    kind: "godmode-fallback-utils",
    body: `export const cn = (...inputs: Array<string | false | null | undefined>): string =>
  inputs.filter(Boolean).join(" ");
`
  },
  {
    path: "betterfeedback/components/ui/godmode-ui.module.css",
    kind: "godmode-fallback-ui-styles",
    body: `/*
 * Godmode is Luminar. Canonical fallback source of truth:
 * /Users/ace/personal/godmode
 * - packages/extension/components.json
 * - packages/extension/src/styles/app.css
 * - packages/ui/src/components/{button,card,badge}.tsx
 * - packages/ui/src/styles/tokens.css
 * - packages/landing/src/styles.css
 */
.button,
.badge,
.card,
.input,
.textarea,
.select {
  --bf-radius: var(--radius, 8px);
  --bf-background: var(--background, #f7f4ff);
  --bf-foreground: var(--foreground, #111113);
  --bf-card: var(--card, #fbf9ff);
  --bf-card-foreground: var(--card-foreground, #0d0d0d);
  --bf-primary: var(--primary, #171719);
  --bf-primary-foreground: var(--primary-foreground, #fbf9ff);
  --bf-secondary: var(--secondary, #ede9f7);
  --bf-secondary-foreground: var(--secondary-foreground, #171719);
  --bf-muted: var(--muted, #f1eef8);
  --bf-muted-foreground: var(--muted-foreground, #696574);
  --bf-accent: var(--accent, #ede9f7);
  --bf-accent-foreground: var(--accent-foreground, #0d0d0d);
  --bf-destructive: var(--destructive, #b42318);
  --bf-destructive-foreground: var(--destructive-foreground, #ffffff);
  --bf-border: var(--border, #ded8ea);
  --bf-input: var(--input, #ded8ea);
  --bf-ring: var(--ring, #a9c2ff);
  --bf-font-sans: var(--font-sans, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif);
  --bf-font-display: var(--font-display, "Matter", "Inter", ui-sans-serif, system-ui, sans-serif);
}

:global(.dark) .button,
:global(.dark) .badge,
:global(.dark) .card,
:global(.dark) .input,
:global(.dark) .textarea,
:global(.dark) .select {
  --bf-background: var(--background, #121212);
  --bf-foreground: var(--foreground, #f8f5ee);
  --bf-card: var(--card, #161615);
  --bf-card-foreground: var(--card-foreground, #f8f5ee);
  --bf-primary: var(--primary, #f8f5ee);
  --bf-primary-foreground: var(--primary-foreground, #121212);
  --bf-secondary: var(--secondary, #292928);
  --bf-secondary-foreground: var(--secondary-foreground, #f8f5ee);
  --bf-muted: var(--muted, #1e1e1d);
  --bf-muted-foreground: var(--muted-foreground, #a5a39d);
  --bf-accent: var(--accent, #292928);
  --bf-accent-foreground: var(--accent-foreground, #f8f5ee);
  --bf-destructive: var(--destructive, #f97066);
  --bf-destructive-foreground: var(--destructive-foreground, #121212);
  --bf-border: var(--border, #292928);
  --bf-input: var(--input, #292928);
  --bf-ring: var(--ring, #a5a39d);
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 8px;
  border: 0;
  border-radius: calc(var(--bf-radius) - 4px);
  outline: none;
  white-space: nowrap;
  cursor: pointer;
  font-family: var(--bf-font-sans);
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  text-decoration: none;
  transition: background-color 160ms ease, color 160ms ease, box-shadow 160ms ease, opacity 160ms ease;
}

.button:focus-visible {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--bf-ring) 50%, transparent);
}

.button:disabled {
  pointer-events: none;
  opacity: 0.5;
}

.variant_default {
  background: var(--bf-primary);
  color: var(--bf-primary-foreground);
}

.variant_default:hover {
  background: color-mix(in srgb, var(--bf-primary) 90%, transparent);
}

.variant_destructive {
  background: var(--bf-destructive);
  color: var(--bf-destructive-foreground);
}

.variant_destructive:hover {
  background: color-mix(in srgb, var(--bf-destructive) 90%, transparent);
}

.variant_outline {
  border: 1px solid var(--bf-border);
  background: var(--bf-background);
  color: var(--bf-foreground);
  box-shadow: 0 1px 2px rgba(13, 13, 13, 0.04);
}

.variant_outline:hover,
.variant_ghost:hover {
  background: var(--bf-accent);
  color: var(--bf-accent-foreground);
}

.variant_secondary {
  background: var(--bf-secondary);
  color: var(--bf-secondary-foreground);
}

.variant_secondary:hover {
  background: color-mix(in srgb, var(--bf-secondary) 80%, transparent);
}

.variant_ghost,
.variant_link {
  background: transparent;
  color: var(--bf-foreground);
}

.variant_link {
  text-underline-offset: 4px;
}

.variant_link:hover {
  text-decoration: underline;
}

.size_default {
  height: 36px;
  padding: 8px 16px;
}

.size_xs {
  height: 24px;
  gap: 4px;
  padding: 4px 8px;
  font-size: 12px;
}

.size_sm {
  height: 32px;
  gap: 6px;
  padding: 6px 12px;
}

.size_lg {
  height: 40px;
  padding: 10px 24px;
}

.size_icon,
.size_icon_xs,
.size_icon_sm,
.size_icon_lg {
  padding: 0;
}

.size_icon {
  width: 36px;
  height: 36px;
}

.size_icon_xs {
  width: 24px;
  height: 24px;
}

.size_icon_sm {
  width: 32px;
  height: 32px;
}

.size_icon_lg {
  width: 40px;
  height: 40px;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 4px;
  width: fit-content;
  overflow: hidden;
  border: 1px solid transparent;
  border-radius: 999px;
  padding: 2px 8px;
  white-space: nowrap;
  font-family: var(--bf-font-sans);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.333;
  transition: color 160ms ease, box-shadow 160ms ease, background-color 160ms ease;
}

.badge:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--bf-ring) 50%, transparent);
}

.badgeVariant_default {
  background: var(--bf-primary);
  color: var(--bf-primary-foreground);
}

.badgeVariant_secondary {
  background: var(--bf-secondary);
  color: var(--bf-secondary-foreground);
}

.badgeVariant_destructive {
  background: var(--bf-destructive);
  color: var(--bf-destructive-foreground);
}

.badgeVariant_outline {
  border-color: var(--bf-border);
  background: transparent;
  color: var(--bf-foreground);
}

.badgeVariant_ghost {
  background: transparent;
  color: var(--bf-foreground);
}

.badgeVariant_link {
  background: transparent;
  color: var(--bf-primary);
  text-underline-offset: 4px;
}

.badgeVariant_link:hover {
  text-decoration: underline;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 24px;
  border-radius: calc(var(--bf-radius) + 4px);
  padding-block: 24px;
  background: var(--bf-card);
  color: var(--bf-card-foreground);
  font-family: var(--bf-font-sans);
  box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1);
}

.cardHeader {
  display: grid;
  grid-template-rows: auto auto;
  align-items: start;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  padding-inline: 24px;
}

.cardHeader:has(.cardAction) {
  grid-template-columns: minmax(0, 1fr) auto;
}

.cardTitle {
  margin: 0;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0;
}

.cardDescription {
  color: var(--bf-muted-foreground);
  font-size: 14px;
}

.cardAction {
  grid-column-start: 2;
  grid-row: 1 / span 2;
  align-self: start;
  justify-self: end;
}

.cardContent {
  padding-inline: 24px;
}

.cardFooter {
  display: flex;
  align-items: center;
  padding-inline: 24px;
}

.input,
.textarea,
.select {
  width: 100%;
  border: 1px solid var(--bf-input);
  border-radius: calc(var(--bf-radius) - 4px);
  background: var(--bf-background);
  color: var(--bf-foreground);
  font-family: var(--bf-font-sans);
  font-size: 14px;
  line-height: 1.4;
  transition: border-color 160ms ease, box-shadow 160ms ease;
}

.input,
.select {
  min-height: 36px;
  padding: 6px 10px;
}

.textarea {
  min-height: 96px;
  resize: vertical;
  padding: 8px 10px;
}

.input:focus-visible,
.textarea:focus-visible,
.select:focus-visible {
  outline: none;
  border-color: var(--bf-ring);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--bf-ring) 45%, transparent);
}
`
  },
  {
    path: "betterfeedback/components/ui/button.tsx",
    kind: "godmode-fallback-button",
    body: `import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export type ButtonVariant = "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
export type ButtonSize = "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
};

type SlottedChildProps = React.HTMLAttributes<HTMLElement> & {
  "data-slot"?: string;
  "data-variant"?: string;
  "data-size"?: string;
};

const sizeClassBySize: Record<ButtonSize, string | undefined> = {
  default: styles.size_default,
  xs: styles.size_xs,
  sm: styles.size_sm,
  lg: styles.size_lg,
  icon: styles.size_icon,
  "icon-xs": styles.size_icon_xs,
  "icon-sm": styles.size_icon_sm,
  "icon-lg": styles.size_icon_lg
};

const variantClassByVariant: Record<ButtonVariant, string | undefined> = {
  default: styles.variant_default,
  destructive: styles.variant_destructive,
  outline: styles.variant_outline,
  secondary: styles.variant_secondary,
  ghost: styles.variant_ghost,
  link: styles.variant_link
};

export const Button = ({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  children,
  ...props
}: ButtonProps) => {
  const buttonClassName = cn(styles.button, variantClassByVariant[variant], sizeClassBySize[size], className);

  if (asChild && React.isValidElement<SlottedChildProps>(children)) {
    return React.cloneElement(children, {
      ...props,
      "data-slot": "button",
      "data-variant": variant,
      "data-size": size,
      className: cn(buttonClassName, children.props.className)
    });
  }

  return (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonClassName}
      {...props}
    >
      {children}
    </button>
  );
};
`
  },
  {
    path: "betterfeedback/components/ui/badge.tsx",
    kind: "godmode-fallback-badge",
    body: `import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export type BadgeVariant = "default" | "secondary" | "destructive" | "outline" | "ghost" | "link";

export type BadgeProps = React.ComponentProps<"span"> & {
  variant?: BadgeVariant;
  asChild?: boolean;
};

type SlottedChildProps = React.HTMLAttributes<HTMLElement> & {
  "data-slot"?: string;
  "data-variant"?: string;
};

const variantClassByVariant: Record<BadgeVariant, string | undefined> = {
  default: styles.badgeVariant_default,
  secondary: styles.badgeVariant_secondary,
  destructive: styles.badgeVariant_destructive,
  outline: styles.badgeVariant_outline,
  ghost: styles.badgeVariant_ghost,
  link: styles.badgeVariant_link
};

export const Badge = ({ className, variant = "default", asChild = false, children, ...props }: BadgeProps) => {
  const badgeClassName = cn(styles.badge, variantClassByVariant[variant], className);

  if (asChild && React.isValidElement<SlottedChildProps>(children)) {
    return React.cloneElement(children, {
      ...props,
      "data-slot": "badge",
      "data-variant": variant,
      className: cn(badgeClassName, children.props.className)
    });
  }

  return (
    <span data-slot="badge" data-variant={variant} className={badgeClassName} {...props}>
      {children}
    </span>
  );
};
`
  },
  {
    path: "betterfeedback/components/ui/card.tsx",
    kind: "godmode-fallback-card",
    body: `import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export type CardProps = React.ComponentProps<"div"> & {
  asChild?: boolean;
};

type SlottedChildProps = React.HTMLAttributes<HTMLElement> & {
  "data-slot"?: string;
};

export const Card = ({ className, asChild = false, children, ...props }: CardProps) => {
  const cardClassName = cn(styles.card, className);

  if (asChild && React.isValidElement<SlottedChildProps>(children)) {
    return React.cloneElement(children, {
      ...props,
      "data-slot": "card",
      className: cn(cardClassName, children.props.className)
    });
  }

  return (
    <div data-slot="card" className={cardClassName} {...props}>
      {children}
    </div>
  );
};

export const CardHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-header" className={cn(styles.cardHeader, className)} {...props} />
);

export const CardTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-title" className={cn(styles.cardTitle, className)} {...props} />
);

export const CardDescription = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-description" className={cn(styles.cardDescription, className)} {...props} />
);

export const CardAction = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-action" className={cn(styles.cardAction, className)} {...props} />
);

export const CardContent = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-content" className={cn(styles.cardContent, className)} {...props} />
);

export const CardFooter = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div data-slot="card-footer" className={cn(styles.cardFooter, className)} {...props} />
);
`
  },
  {
    path: "betterfeedback/components/ui/input.tsx",
    kind: "godmode-fallback-input",
    body: `import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, ...props }, ref) => (
    <input ref={ref} data-slot="input" className={cn(styles.input, className)} {...props} />
  )
);

Input.displayName = "Input";
`
  },
  {
    path: "betterfeedback/components/ui/textarea.tsx",
    kind: "godmode-fallback-textarea",
    body: `import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} data-slot="textarea" className={cn(styles.textarea, className)} {...props} />
  )
);

Textarea.displayName = "Textarea";
`
  },
  {
    path: "betterfeedback/components/ui/select.tsx",
    kind: "godmode-fallback-select",
    body: `import * as React from "react";
import { cn } from "../../lib/utils";
import styles from "./godmode-ui.module.css";

export const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => (
    <select ref={ref} data-slot="select" className={cn(styles.select, className)} {...props} />
  )
);

Select.displayName = "Select";
`
  },
  {
    path: "betterfeedback/components/feedback-widget.module.css",
    kind: "react-feedback-widget-styles",
    body: `.widget {
  max-width: 680px;
}

.section,
.content,
.form,
.itemBody,
.itemToolbar,
.attachments,
.comments,
.commentForm {
  display: grid;
}

.section,
.content {
  gap: 16px;
}

.form {
  gap: 10px;
}

.boardSwitcher {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.field {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid var(--input, #ded8ea);
  border-radius: calc(var(--radius, 8px) - 4px);
  padding: 9px 12px;
  background: var(--background, #f7f4ff);
  color: var(--foreground, #111113);
  outline: none;
  font: inherit;
  font-size: 14px;
}

.field:focus-visible {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ring, #a9c2ff) 50%, transparent);
}

.textarea {
  min-height: 76px;
  resize: vertical;
}

.error {
  margin: 0;
  border-radius: var(--radius, 8px);
  padding: 8px 10px;
  background: color-mix(in srgb, var(--destructive, #b42318) 12%, transparent);
  color: var(--destructive, #b42318);
  font-size: 13px;
}

.muted {
  margin: 0;
  color: var(--muted-foreground, #696574);
  font-size: 13px;
}

.list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  gap: 12px;
  border-radius: var(--radius, 8px);
  padding: 12px;
  background: var(--muted, #f1eef8);
}

.score {
  display: grid;
  grid-template-columns: 24px 1fr 24px;
  gap: 4px;
  align-items: center;
  justify-items: center;
  border-radius: var(--radius, 8px);
  padding: 6px;
  background: var(--background, #f7f4ff);
  color: var(--foreground, #111113);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.clearVote {
  grid-column: 1 / -1;
}

.voteValue {
  display: grid;
  place-items: center;
  gap: 1px;
  min-width: 0;
}

.voteLabel {
  color: var(--muted-foreground, #696574);
  font-size: 10px;
  font-weight: 500;
  line-height: 1;
}

.disabledVoteLabel {
  grid-column: 1 / -1;
  color: var(--muted-foreground, #696574);
  font-size: 12px;
  line-height: 1.2;
}

.itemBody {
  gap: 8px;
  min-width: 0;
}

.itemHeading {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.itemHeading h3,
.itemBody p {
  margin: 0;
}

.itemHeading h3 {
  font-size: 15px;
  line-height: 1.35;
}

.status {
  flex-shrink: 0;
  border-radius: 999px;
  padding: 3px 7px;
  background: var(--background, #f7f4ff);
  color: var(--muted-foreground, #696574);
  font-size: 11px;
  font-weight: 500;
}

.description {
  color: var(--foreground, #111113);
  font-size: 13px;
  line-height: 1.45;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--muted-foreground, #696574);
  font-size: 12px;
}

.comments {
  gap: 6px;
}

.itemToolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.attachmentButton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  border-radius: calc(var(--radius, 8px) - 4px);
  padding: 7px 10px;
  background: var(--secondary, #ede9f7);
  color: var(--secondary-foreground, #171719);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.attachmentButton input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.attachments {
  gap: 6px;
}

.attachment {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  border-radius: calc(var(--radius, 8px) - 2px);
  padding: 7px 9px;
  background: var(--background, #f7f4ff);
  color: var(--foreground, #111113);
  font-size: 12px;
}

.attachment a {
  color: var(--foreground, #111113);
  font-weight: 500;
  text-decoration: underline;
}

.attachmentError {
  margin: 0;
  color: var(--destructive, #b42318);
  font-size: 12px;
  line-height: 1.4;
}

.comment {
  display: grid;
  gap: 2px;
  margin: 0;
  border-left: 2px solid var(--border, #ded8ea);
  padding-left: 8px;
  color: var(--foreground, #111113);
  font-size: 13px;
}

.comment span:last-child {
  color: var(--muted-foreground, #696574);
  font-size: 11px;
}

.commentForm {
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}

@media (max-width: 640px) {
  .item {
    grid-template-columns: 1fr;
  }

  .score {
    grid-template-columns: 28px 48px 28px auto;
    justify-content: start;
    width: fit-content;
  }

  .clearVote {
    grid-column: auto;
  }

  .commentForm {
    grid-template-columns: 1fr;
  }

  .itemToolbar {
    align-items: stretch;
  }
}
`
  },
  {
    path: "betterfeedback/components/feedback-widget.tsx",
    kind: "react-feedback-widget",
    body: `"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  formatFeedbackError,
  formatFeedbackVisibility,
  formatVotePresentation,
  getFeedbackSubmitState,
  useBetterFeedback
} from "@betterfeedback/react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import styles from "./feedback-widget.module.css";

export type BetterFeedbackWidgetProps = {
  endpoint?: string;
  defaultBoardSlug?: string;
};

export const BetterFeedbackWidget = ({ endpoint, defaultBoardSlug = "bug-reports" }: BetterFeedbackWidgetProps) => {
  const [activeBoardSlug, setActiveBoardSlug] = useState(defaultBoardSlug);
  const state = useBetterFeedback({
    ...(endpoint ? { endpoint } : {}),
    boardSlug: activeBoardSlug
  });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [commentBodies, setCommentBodies] = useState<Record<string, string>>({});
  const [boardEmailEnabled, setBoardEmailEnabled] = useState(true);
  const [savingBoardPreference, setSavingBoardPreference] = useState(false);
  const [emailPreferences, setEmailPreferences] = useState<Record<string, boolean>>({});
  const [savingPreferences, setSavingPreferences] = useState<Record<string, boolean>>({});
  const [savingAttachments, setSavingAttachments] = useState<Record<string, boolean>>({});
  const [attachmentErrors, setAttachmentErrors] = useState<Record<string, string>>({});
  const statusById = useMemo(
    () => Object.fromEntries(state.statuses.map((status) => [status.id, status])),
    [state.statuses]
  );
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const submitState = getFeedbackSubmitState({ submitting: state.submitting, error: state.error });
  const currentBoardMatches = state.currentBoard?.slug === activeBoardSlug;
  const activeBoard = currentBoardMatches ? state.currentBoard : state.boards.find((board) => board.slug === activeBoardSlug);
  const showBoardContent = !state.loading && currentBoardMatches;
  const boardIsResolving = state.loading || (!errorDisplay && !currentBoardMatches);

  useEffect(() => {
    if (state.boards.length > 0 && !state.boards.some((board) => board.slug === activeBoardSlug)) {
      setActiveBoardSlug(state.boards[0]!.slug);
    }
  }, [activeBoardSlug, state.boards]);

  useEffect(() => {
    setTitle("");
    setDescription("");
    setBoardEmailEnabled(true);
  }, [activeBoardSlug]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const ok = await state.submit({
      boardSlug: activeBoardSlug,
      title,
      ...(description.trim() ? { description: description.trim() } : {})
    });

    if (ok) {
      setTitle("");
      setDescription("");
    }
  };

  const onCommentSubmit = async (event: FormEvent<HTMLFormElement>, feedbackId: string) => {
    event.preventDefault();
    const body = commentBodies[feedbackId]?.trim();

    if (!body) {
      return;
    }

    const ok = await state.comment({ feedbackId, body });

    if (ok) {
      setCommentBodies((current) => ({ ...current, [feedbackId]: "" }));
    }
  };

  const onPreferenceToggle = async (feedbackId: string, enabled: boolean) => {
    setSavingPreferences((current) => ({ ...current, [feedbackId]: true }));
    const ok = await state.setNotificationPreference({
      feedbackId,
      channel: "email",
      enabled
    });
    setSavingPreferences((current) => ({ ...current, [feedbackId]: false }));

    if (ok) {
      setEmailPreferences((current) => ({ ...current, [feedbackId]: enabled }));
    }
  };

  const onBoardPreferenceToggle = async (enabled: boolean) => {
    if (!currentBoardMatches) {
      return;
    }

    setSavingBoardPreference(true);
    const ok = await state.setNotificationPreference({
      boardSlug: activeBoardSlug,
      channel: "email",
      enabled
    });
    setSavingBoardPreference(false);

    if (ok) {
      setBoardEmailEnabled(enabled);
    }
  };

  const onAttachmentSelected = async (event: ChangeEvent<HTMLInputElement>, feedbackId: string) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file) {
      return;
    }

    setSavingAttachments((current) => ({ ...current, [feedbackId]: true }));
    const ok = await state.createAttachment({
      feedbackId,
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      byteSize: file.size
    });
    setSavingAttachments((current) => ({ ...current, [feedbackId]: false }));

    setAttachmentErrors((current) => ({
      ...current,
      [feedbackId]: ok ? "" : "Attachment upload was not prepared. Check the file type, size, and storage setup."
    }));
  };

  const onAttachmentAccess = async (attachmentId: string) => {
    await state.getAttachmentAccess(attachmentId);
  };

  return (
    <Card className={styles.widget}>
      <section aria-labelledby="betterfeedback-title" className={styles.section}>
        <CardHeader>
          <div>
            <CardTitle id="betterfeedback-title" role="heading" aria-level={2}>
              {activeBoard?.name ?? "Feedback"}
            </CardTitle>
            <CardDescription>
              {activeBoard?.description ?? "Share bugs, ideas, and product requests."}
            </CardDescription>
          </div>
          {currentBoardMatches ? (
            <Button
              type="button"
              variant={boardEmailEnabled ? "outline" : "secondary"}
              size="sm"
              aria-pressed={!boardEmailEnabled}
              aria-label={boardEmailEnabled ? "Mute board email updates" : "Resume board email updates"}
              disabled={savingBoardPreference}
              onClick={() => void onBoardPreferenceToggle(!boardEmailEnabled)}
            >
              {savingBoardPreference ? "Saving..." : boardEmailEnabled ? "Board email updates" : "Board email muted"}
            </Button>
          ) : null}
        </CardHeader>

        <CardContent className={styles.content}>
          {state.boards.length > 1 ? (
            <div className={styles.boardSwitcher} role="tablist" aria-label="Feedback board">
              {state.boards.map((board) => (
                <Button
                  key={board.id}
                  type="button"
                  variant={board.slug === activeBoardSlug ? "default" : "secondary"}
                  size="sm"
                  role="tab"
                  aria-selected={board.slug === activeBoardSlug}
                  onClick={() => setActiveBoardSlug(board.slug)}
                >
                  {board.name}
                </Button>
              ))}
            </div>
          ) : null}

          <form className={styles.form} onSubmit={onSubmit}>
            <Input
              className={styles.field}
              aria-label="Feedback title"
              required
              minLength={1}
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
              placeholder="Short title"
            />
            <Textarea
              className={[styles.field, styles.textarea].join(" ")}
              aria-label="Feedback description"
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
              placeholder="What happened, or what should improve?"
            />
            <Button type="submit" disabled={submitState.disabled || !currentBoardMatches}>
              {submitState.label}
            </Button>
          </form>

          {errorDisplay ? (
            <p className={styles.error} role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {boardIsResolving ? <p className={styles.muted}>Loading feedback...</p> : null}

          {showBoardContent && state.feedback.length === 0 ? <p className={styles.muted}>No feedback yet.</p> : null}

          {showBoardContent && state.feedback.length > 0 ? (
            <ul className={styles.list}>
              {state.feedback.map((item) => {
                const boardForItem = state.currentBoard ?? state.boards.find((candidate) => candidate.id === item.boardId);
                const status = statusById[item.statusId];
                const voteDisplay = formatVotePresentation(item, boardForItem);
                const visibilityDisplay = formatFeedbackVisibility(item, boardForItem);
                const commentsEnabled = boardForItem?.commentsEnabled !== false;

                return (
                <li className={styles.item} key={item.id}>
                  <div className={styles.score}>
                    {voteDisplay.canUpvote ? (
                      <Button
                        type="button"
                        variant={item.currentUserVote === 1 ? "default" : "secondary"}
                        size="sm"
                        aria-label={"Upvote " + item.title}
                        aria-pressed={item.currentUserVote === 1}
                        onClick={() => void state.vote({ feedbackId: item.id, value: 1 })}
                      >
                        +
                      </Button>
                    ) : null}
                    <span className={styles.voteValue} aria-label={voteDisplay.ariaLabel}>
                      {voteDisplay.value}
                      <span className={styles.voteLabel}>{voteDisplay.label}</span>
                    </span>
                    {voteDisplay.canDownvote ? (
                      <Button
                        type="button"
                        variant={item.currentUserVote === -1 ? "default" : "secondary"}
                        size="sm"
                        aria-label={"Downvote " + item.title}
                        aria-pressed={item.currentUserVote === -1}
                        onClick={() => void state.vote({ feedbackId: item.id, value: -1 })}
                      >
                        -
                      </Button>
                    ) : null}
                    {voteDisplay.canClearVote ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className={styles.clearVote}
                        aria-label={"Clear vote for " + item.title}
                        onClick={() => void state.vote({ feedbackId: item.id, value: null })}
                      >
                        Clear
                      </Button>
                    ) : null}
                    {!voteDisplay.canUpvote && !voteDisplay.canDownvote ? (
                      <span className={styles.disabledVoteLabel} aria-label={"Voting disabled for " + item.title}>
                        Voting disabled
                      </span>
                    ) : null}
                  </div>

                  <div className={styles.itemBody}>
                    <div className={styles.itemHeading}>
                      <h3>{item.title}</h3>
                      <span
                        className={styles.status}
                        style={status?.color ? { borderColor: status.color, color: status.color } : undefined}
                      >
                        {status?.icon ? status.icon + " " : ""}
                        {status?.name ?? item.statusId}
                      </span>
                    </div>
                    {item.description ? <p className={styles.description}>{item.description}</p> : null}
                    <div className={styles.meta}>
                      <span>{item.author?.displayName ?? "Anonymous"}</span>
                      <span>{visibilityDisplay.label}</span>
                      <span>{item.commentCount} comments</span>
                      {item.lockedAt ? <span>Locked</span> : null}
                    </div>

                    <div className={styles.itemToolbar}>
                      <Button
                        type="button"
                        variant={emailPreferences[item.id] === false ? "secondary" : "outline"}
                        size="sm"
                        aria-pressed={emailPreferences[item.id] === false}
                        aria-label={
                          emailPreferences[item.id] === false
                            ? "Resume email updates for " + item.title
                            : "Mute email updates for " + item.title
                        }
                        disabled={savingPreferences[item.id] === true}
                        onClick={() => void onPreferenceToggle(item.id, emailPreferences[item.id] === false)}
                      >
                        {savingPreferences[item.id] === true
                          ? "Saving..."
                          : emailPreferences[item.id] === false
                          ? "Email muted"
                          : "Email updates"}
                      </Button>
                      <label className={styles.attachmentButton}>
                        {savingAttachments[item.id] === true ? "Preparing..." : "Attach file"}
                        <input
                          aria-label={"Attach file to " + item.title}
                          type="file"
                          disabled={savingAttachments[item.id] === true}
                          onChange={(event) => void onAttachmentSelected(event, item.id)}
                        />
                      </label>
                    </div>

                    {attachmentErrors[item.id] ? (
                      <p className={styles.attachmentError} role="alert">
                        {attachmentErrors[item.id]}
                      </p>
                    ) : null}

                    {(state.attachmentsByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div className={styles.attachments} aria-label={"Attachments for " + item.title}>
                        {(state.attachmentsByFeedbackId[item.id] ?? []).map((attachment) => (
                          <div className={styles.attachment} key={attachment.id}>
                            <span>
                              {attachment.fileName} · {Math.ceil(attachment.byteSize / 1024)} KB
                            </span>
                            {attachment.uploadUrl ? (
                              <a href={attachment.uploadUrl} target="_blank" rel="noreferrer">
                                Upload
                              </a>
                            ) : null}
                            {attachment.accessUrl ? (
                              <a href={attachment.accessUrl} target="_blank" rel="noreferrer">
                                Open
                              </a>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={\`Get access to \${attachment.fileName}\`}
                                onClick={() => void onAttachmentAccess(attachment.id)}
                              >
                                Get access
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <div className={styles.comments} aria-label={"Comments for " + item.title}>
                      {(state.commentsByFeedbackId[item.id] ?? []).map((comment) => (
                        <p className={styles.comment} key={comment.id}>
                          <span>{comment.body}</span>
                          <span>{comment.author?.displayName ?? "Anonymous"}</span>
                        </p>
                      ))}
                    </div>

                    {!commentsEnabled ? (
                      <p className={styles.muted}>Comments are disabled.</p>
                    ) : item.lockedAt ? (
                      <p className={styles.muted}>Comments are locked.</p>
                    ) : (
                      <form
                        className={styles.commentForm}
                        aria-label={"Comment on " + item.title}
                        onSubmit={(event) => void onCommentSubmit(event, item.id)}
                      >
                        <Input
                          className={styles.field}
                          aria-label={"Comment for " + item.title}
                          value={commentBodies[item.id] ?? ""}
                          onChange={(event) => {
                            const value = event.currentTarget.value;
                            setCommentBodies((current) => ({ ...current, [item.id]: value }));
                          }}
                          placeholder="Add a comment"
                        />
                        <Button type="submit" variant="secondary" size="sm">
                          Comment
                        </Button>
                      </form>
                    )}
                  </div>
                </li>
                );
              })}
            </ul>
          ) : null}
        </CardContent>
      </section>
    </Card>
  );
};
`
  },
  {
    path: "betterfeedback/components/kanban-board.tsx",
    kind: "react-kanban-board",
    body: `"use client";

import { useEffect, useMemo, useState } from "react";
import { formatFeedbackError, useBetterFeedback } from "@betterfeedback/react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Select } from "./ui/select";

export type BetterFeedbackKanbanBoardProps = {
  endpoint?: string;
  defaultBoardSlug?: string;
};

const stack = {
  display: "grid",
  gap: 16
} as const;

const boardSwitcher = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8
} as const;

const columns = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 12,
  alignItems: "start"
} as const;

const column = {
  display: "grid",
  gap: 10,
  minHeight: 180,
  border: "1px solid var(--border, #ded8ea)",
  borderRadius: "var(--radius, 8px)",
  padding: 10,
  background: "var(--muted, #f1eef8)"
} as const;

const card = {
  display: "grid",
  gap: 8,
  border: "1px solid var(--border, #ded8ea)",
  borderRadius: "calc(var(--radius, 8px) - 2px)",
  padding: 10,
  background: "var(--background, #f7f4ff)"
} as const;

const muted = {
  margin: 0,
  color: "var(--muted-foreground, #696574)",
  fontSize: 13
} as const;

const field = {
  width: "100%",
  maxWidth: "100%",
  boxSizing: "border-box",
  minHeight: 34,
  border: "1px solid var(--input, #ded8ea)",
  borderRadius: "calc(var(--radius, 8px) - 4px)",
  background: "var(--background, #f7f4ff)",
  color: "var(--foreground, #111113)",
  padding: "6px 8px"
} as const;

export const BetterFeedbackKanbanBoard = ({
  endpoint,
  defaultBoardSlug = "bug-reports"
}: BetterFeedbackKanbanBoardProps) => {
  const [activeBoardSlug, setActiveBoardSlug] = useState(defaultBoardSlug);
  const state = useBetterFeedback({
    ...(endpoint ? { endpoint } : {}),
    boardSlug: activeBoardSlug,
    moderation: true
  });
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const currentBoardMatches = state.currentBoard?.slug === activeBoardSlug;
  const activeBoard = currentBoardMatches ? state.currentBoard : state.boards.find((board) => board.slug === activeBoardSlug);
  const showBoardContent = !state.loading && currentBoardMatches;
  const boardIsResolving = state.loading || (!errorDisplay && !currentBoardMatches);
  const visibleFeedback = useMemo(
    () => (showBoardContent ? state.feedback.filter((item) => item.visibility !== "deleted") : []),
    [showBoardContent, state.feedback]
  );
  const feedbackByStatus = useMemo(() => {
    const grouped = new Map<string, typeof visibleFeedback>();

    for (const status of state.statuses) {
      grouped.set(status.id, []);
    }

    for (const item of visibleFeedback) {
      grouped.set(item.statusId, [...(grouped.get(item.statusId) ?? []), item]);
    }

    return grouped;
  }, [state.statuses, visibleFeedback]);

  useEffect(() => {
    if (state.boards.length > 0 && !state.boards.some((board) => board.slug === activeBoardSlug)) {
      setActiveBoardSlug(state.boards[0]!.slug);
    }
  }, [activeBoardSlug, state.boards]);

  return (
    <Card>
      <section aria-labelledby="betterfeedback-kanban-title" style={stack}>
        <CardHeader>
          <div>
            <CardTitle id="betterfeedback-kanban-title" role="heading" aria-level={2}>
              {activeBoard?.name ?? "Feedback"} board
            </CardTitle>
            <CardDescription>{activeBoard?.description ?? "Review feedback by workflow status."}</CardDescription>
          </div>
          <Button type="button" variant="secondary" onClick={() => void state.refresh()}>
            Refresh
          </Button>
        </CardHeader>

        <CardContent style={stack}>
          {state.boards.length > 1 ? (
            <div style={boardSwitcher} role="tablist" aria-label="Feedback board">
              {state.boards.map((board) => (
                <Button
                  key={board.id}
                  type="button"
                  variant={board.slug === activeBoardSlug ? "default" : "secondary"}
                  size="sm"
                  role="tab"
                  aria-selected={board.slug === activeBoardSlug}
                  onClick={() => setActiveBoardSlug(board.slug)}
                >
                  {board.name}
                </Button>
              ))}
            </div>
          ) : null}

          {errorDisplay ? (
            <p style={{ color: "var(--destructive, #b42318)" }} role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {boardIsResolving ? <p style={muted}>Loading board...</p> : null}

          {showBoardContent && state.statuses.length === 0 ? <p style={muted}>No statuses configured.</p> : null}

          {showBoardContent && state.statuses.length > 0 ? (
            <div style={columns}>
              {state.statuses.map((status) => {
                const items = feedbackByStatus.get(status.id) ?? [];

                return (
                  <section key={status.id} style={column} aria-label={status.name}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 14 }}>{status.name}</h2>
                      <p style={muted}>{items.length} items</p>
                    </div>
                    {items.map((item) => (
                      <article key={item.id} style={card}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: 14 }}>{item.title}</h3>
                          {item.description ? (
                            <p style={{ ...muted, marginTop: 4 }}>{item.description}</p>
                          ) : null}
                        </div>
                        <dl style={{ display: "flex", gap: 12, margin: 0, fontSize: 12 }}>
                          <div>
                            <dt style={muted}>Score</dt>
                            <dd style={{ margin: 0 }}>{item.score}</dd>
                          </div>
                          <div>
                            <dt style={muted}>Comments</dt>
                            <dd style={{ margin: 0 }}>{item.commentCount}</dd>
                          </div>
                        </dl>
                        <Select
                          style={field}
                          aria-label={"Move " + item.title}
                          value={item.statusId}
                          onChange={(event) =>
                            void state.changeStatus({
                              feedbackId: item.id,
                              statusId: event.currentTarget.value
                            })
                          }
                        >
                          {state.statuses.map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>
                              {candidate.name}
                            </option>
                          ))}
                        </Select>
                      </article>
                    ))}
                  </section>
                );
              })}
            </div>
          ) : null}
        </CardContent>
      </section>
    </Card>
  );
};
`
  },
  {
    path: "betterfeedback/components/moderation-panel.tsx",
    kind: "react-moderation-panel",
    body: `"use client";

import { useEffect, useMemo, useState } from "react";
import { formatAdminUserSnapshot, formatFeedbackError, supportedMergePolicyOptions, useBetterFeedback } from "@betterfeedback/react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Select } from "./ui/select";

const fallbackStatuses = [
  { id: "status_new", label: "Under review", icon: "circle-dot", color: "#f59e0b" },
  { id: "status_planned", label: "Planned", icon: "calendar", color: "#2563eb" },
  { id: "status_in_progress", label: "In progress", icon: "loader", color: "#7c3aed" },
  { id: "status_shipped", label: "Shipped", icon: "rocket", color: "#059669" },
  { id: "status_closed", label: "Closed", icon: "check", color: "#64748b" }
];

type MergeDraft = {
  sourceState: "soft_delete" | "hide" | "lock" | "leave_visible";
  votes: "leave" | "copy" | "move";
  comments: "leave" | "copy" | "move";
  attachments: "leave" | "copy" | "move";
};

const defaultMergeDraft: MergeDraft = {
  sourceState: "soft_delete",
  votes: "leave",
  comments: "leave",
  attachments: "leave"
};

export type BetterFeedbackModerationPanelProps = {
  endpoint?: string;
  defaultBoardSlug?: string;
};

const stack = {
  display: "grid",
  gap: 12
} as const;

const itemStyle = {
  display: "grid",
  gap: 16,
  borderTop: "1px solid var(--border, #ded8ea)",
  paddingTop: 16
} as const;

const controlsStyle = {
  display: "grid",
  gap: 12
} as const;

const rowStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8
} as const;

const mutedStyle = {
  color: "var(--muted-foreground, #696574)",
  fontSize: 13
} as const;

const fieldStyle = {
  width: "100%",
  maxWidth: "100%",
  boxSizing: "border-box",
  minHeight: 34,
  border: "1px solid var(--input, #ded8ea)",
  borderRadius: "calc(var(--radius, 8px) - 4px)",
  background: "var(--background, #f7f4ff)",
  color: "var(--foreground, #111113)",
  padding: "6px 8px"
} as const;

const priorityFromDraft = (value: string): number | null => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const BetterFeedbackModerationPanel = ({
  endpoint,
  defaultBoardSlug = "bug-reports"
}: BetterFeedbackModerationPanelProps) => {
  const [activeBoardSlug, setActiveBoardSlug] = useState(defaultBoardSlug);
  const state = useBetterFeedback({
    ...(endpoint ? { endpoint } : {}),
    boardSlug: activeBoardSlug,
    moderation: true
  });
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [priorities, setPriorities] = useState<Record<string, string>>({});
  const [mergeDrafts, setMergeDrafts] = useState<Record<string, MergeDraft>>({});
  const statuses = useMemo(
    () =>
      state.statuses.length > 0
        ? state.statuses.map((status) => ({
            id: status.id,
            label: status.name,
            icon: status.icon,
            color: status.color,
            visibility: status.visibility,
            behavior: status.behavior
          }))
        : fallbackStatuses,
    [state.statuses]
  );
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const currentBoardMatches = state.currentBoard?.slug === activeBoardSlug;
  const showBoardContent = !state.loading && currentBoardMatches;
  const boardIsResolving = state.loading || (!errorDisplay && !currentBoardMatches);
  const visibleFeedback = useMemo(
    () => (showBoardContent ? state.feedback.filter((item) => item.visibility !== "deleted") : []),
    [showBoardContent, state.feedback]
  );

  useEffect(() => {
    if (state.boards.length > 0 && !state.boards.some((board) => board.slug === activeBoardSlug)) {
      setActiveBoardSlug(state.boards[0]!.slug);
    }
  }, [activeBoardSlug, state.boards]);

  const updateMergeDraft = (feedbackId: string, draft: Partial<MergeDraft>) => {
    setMergeDrafts((current) => ({
      ...current,
      [feedbackId]: {
        ...(current[feedbackId] ?? defaultMergeDraft),
        ...draft
      }
    }));
  };

  return (
    <Card>
      <section aria-labelledby="betterfeedback-moderation-title" style={stack}>
        <CardHeader>
          <div>
            <CardTitle id="betterfeedback-moderation-title" role="heading" aria-level={2}>
              Triage queue
            </CardTitle>
            <CardDescription>Review status, visibility, duplicates, and merge decisions.</CardDescription>
          </div>
          <Button type="button" onClick={() => void state.refresh()}>
            Refresh
          </Button>
        </CardHeader>

        <CardContent style={stack}>
          {errorDisplay ? (
            <p style={{ color: "var(--destructive, #b42318)" }} role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {boardIsResolving ? <p style={mutedStyle}>Loading moderation queue...</p> : null}

          {showBoardContent && visibleFeedback.length === 0 ? (
            <p style={mutedStyle}>No visible feedback to moderate.</p>
          ) : null}

          {showBoardContent ? <div style={stack}>
            {visibleFeedback.map((item) => {
              const targetId = targets[item.id] ?? "";
              const priorityValue = priorities[item.id] ?? (item.priority ?? "").toString();
              const status = statuses.find((candidate) => candidate.id === item.statusId);
              const mergeDraft = mergeDrafts[item.id] ?? defaultMergeDraft;
              const targetOptions = visibleFeedback.filter((candidate) => candidate.id !== item.id);

              return (
                <article key={item.id} style={itemStyle}>
                  <div style={stack}>
                    <div style={rowStyle}>
                      <span>{item.visibility}</span>
                      {item.lockedAt ? <span>locked</span> : null}
                      {item.duplicateOfId ? <span>duplicate</span> : null}
                    </div>
                    <h3 style={{ margin: 0 }}>{item.title}</h3>
                    {item.description ? <p style={{ margin: 0 }}>{item.description}</p> : null}
                    <dl style={{ ...rowStyle, margin: 0 }}>
                      <div>
                        <dt style={mutedStyle}>Score</dt>
                        <dd style={{ margin: 0 }}>{item.score}</dd>
                      </div>
                      <div>
                        <dt style={mutedStyle}>Comments</dt>
                        <dd style={{ margin: 0 }}>{item.commentCount}</dd>
                      </div>
                      <div>
                        <dt style={mutedStyle}>Status</dt>
                        <dd style={{ margin: 0, ...(status?.color ? { color: status.color } : {}) }}>
                          {status?.icon ? status.icon + " " : ""}
                          {status?.label ?? item.statusId}
                        </dd>
                      </div>
                      <div>
                        <dt style={mutedStyle}>Priority</dt>
                        <dd style={{ margin: 0 }}>{item.priority ?? "None"}</dd>
                      </div>
                    </dl>
                    {(state.votesByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div style={stack} aria-label={"Voters for " + item.title}>
                        {(state.votesByFeedbackId[item.id] ?? []).map((vote) => {
                          const voter = formatAdminUserSnapshot(vote.voter, vote.voterId);

                          return (
                            <span key={vote.id}>
                              {vote.value === 1 ? "Upvote" : "Downvote"} by {voter.primary}
                              {voter.secondary ? " (" + voter.secondary + ")" : ""}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p style={mutedStyle}>No votes yet.</p>
                    )}
                    {(state.commentsByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div style={stack} aria-label={"Comments for " + item.title}>
                        {(state.commentsByFeedbackId[item.id] ?? []).map((comment) => (
                          <div key={comment.id} style={stack}>
                            <p style={{ margin: 0 }}>
                              {comment.body}
                              {comment.visibility !== "visible" ? " (" + comment.visibility + ")" : ""}
                            </p>
                            <div style={rowStyle}>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  void state.moderateComment({
                                    commentId: comment.id,
                                    action: comment.visibility === "hidden" ? "show" : "hide"
                                  })
                                }
                              >
                                {comment.visibility === "hidden" ? "Show comment" : "Hide comment"}
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => void state.moderateComment({ commentId: comment.id, action: "delete" })}
                              >
                                Delete comment
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={mutedStyle}>No comments yet.</p>
                    )}
                  </div>

                  <div style={controlsStyle}>
                    <label style={stack}>
                      <span>Status</span>
                      <Select
                        style={fieldStyle}
                        value={item.statusId}
                        onChange={(event) =>
                          void state.changeStatus({
                            feedbackId: item.id,
                            statusId: event.currentTarget.value
                          })
                        }
                      >
                        {statuses.map((status) => (
                          <option key={status.id} value={status.id}>
                            {status.icon ? status.icon + " " : ""}
                            {status.label}
                          </option>
                        ))}
                      </Select>
                    </label>

                    <label style={stack}>
                      <span>Priority</span>
                      <Input
                        style={fieldStyle}
                        type="number"
                        inputMode="numeric"
                        value={priorityValue}
                        onChange={(event) =>
                          setPriorities((current) => ({
                            ...current,
                            [item.id]: event.currentTarget.value
                          }))
                        }
                      />
                    </label>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void state.updateTriage({
                          feedbackId: item.id,
                          priority: priorityFromDraft(priorityValue)
                        })
                      }
                    >
                      Save priority
                    </Button>

                    <div style={controlsStyle} aria-label={"Merge choices for " + item.title}>
                      <label style={stack}>
                        <span>Source after merge</span>
                        <Select
                          style={fieldStyle}
                          value={mergeDraft.sourceState}
                          onChange={(event) =>
                            updateMergeDraft(item.id, {
                              sourceState: event.currentTarget.value as MergeDraft["sourceState"]
                            })
                          }
                        >
                          <option value="soft_delete">Soft delete source</option>
                          <option value="hide">Hide source</option>
                          <option value="lock">Lock source</option>
                          <option value="leave_visible">Leave visible</option>
                        </Select>
                      </label>

                      {(["votes", "comments", "attachments"] as const).map((policy) => (
                        <label key={policy} style={stack}>
                          <span>{policy.charAt(0).toUpperCase() + policy.slice(1)}</span>
                          <Select
                            style={fieldStyle}
                            value={mergeDraft[policy]}
                            onChange={(event) =>
                              updateMergeDraft(item.id, { [policy]: event.currentTarget.value as MergeDraft[typeof policy] })
                            }
                          >
                            {supportedMergePolicyOptions.map((option) => (
                              <option key={option.value} value={option.value} disabled={option.disabled}>
                                {option.label}
                              </option>
                            ))}
                          </Select>
                        </label>
                      ))}
                    </div>

                    <div style={rowStyle}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void state.moderate({
                            feedbackId: item.id,
                            action: item.visibility === "hidden" ? "show" : "hide"
                          })
                        }
                      >
                        {item.visibility === "hidden" ? "Show" : "Hide"}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void state.moderate({
                            feedbackId: item.id,
                            action: item.lockedAt ? "unlock" : "lock"
                          })
                        }
                      >
                        {item.lockedAt ? "Unlock" : "Lock"}
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void state.moderate({ feedbackId: item.id, action: "delete" })}
                      >
                        Delete
                      </Button>
                    </div>

                    <label style={stack}>
                      <span>Target</span>
                      <Select
                        aria-label={"Merge target for " + item.title}
                        style={fieldStyle}
                        value={targetId}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          setTargets((current) => ({
                            ...current,
                            [item.id]: value
                          }));
                        }}
                      >
                        <option value="">Select feedback</option>
                        {targetOptions.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.title}
                          </option>
                        ))}
                      </Select>
                    </label>

                    <div style={rowStyle}>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!targetId}
                        onClick={() =>
                          targetId
                            ? void state.markDuplicate({
                                feedbackId: item.id,
                                duplicateOfId: targetId
                              })
                            : undefined
                        }
                      >
                        Mark duplicate
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!targetId}
                        onClick={() =>
                          targetId
                            ? void state.merge({
                                feedbackId: item.id,
                                targetFeedbackId: targetId,
                                sourceState: mergeDraft.sourceState,
                                votes: mergeDraft.votes,
                                comments: mergeDraft.comments,
                                attachments: mergeDraft.attachments
                              })
                            : undefined
                        }
                      >
                        Merge
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div> : null}
        </CardContent>
      </section>
    </Card>
  );
};
`
  },
  {
    path: "betterfeedback/scope.ts",
    kind: "scope-resolver",
    body: `import type { ScopeResolver } from "@betterfeedback/core";

export const resolveScope: ScopeResolver = async () => {
  // Single-scope apps may keep returning null.
  // Scoped apps should return the active organization/workspace/project.
  return null;
};
`
  }
] as const;

const schemaFiles = (schemaPrefix: string) =>
  [
    {
      path: ".betterfeedback/prisma/schema.prisma",
      kind: "prisma-schema",
      body: createPrismaSchema({ tablePrefix: schemaPrefix })
    },
    {
      path: ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
      kind: "postgres-migration",
      body: createPostgresMigrationSql({ tablePrefix: schemaPrefix })
    },
    {
      path: ".betterfeedback/prisma/seed.sql",
      kind: "postgres-seed",
      body: createPostgresSeedSql({ tablePrefix: schemaPrefix })
    }
  ] as const;

const renderReactUiFileBody = (path: string, body: string, selection: ReactShadcnRendererSelection): string => {
  if (path === "betterfeedback/components/feedback-widget.tsx") {
    return body
      .replace('import { Button } from "./ui/button";', renderReactShadcnButtonImport(selection))
      .replace(
        'import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";',
        renderReactShadcnCardImportWithoutAction(selection)
      )
      .replace('import { Input } from "./ui/input";', renderReactShadcnInputImport(selection))
      .replace('import { Textarea } from "./ui/textarea";', renderReactShadcnTextareaImport(selection));
  }

  if (path === "betterfeedback/components/kanban-board.tsx") {
    return body
      .replace('import { Button } from "./ui/button";', renderReactShadcnButtonImport(selection))
      .replace(
        'import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";',
        renderReactShadcnCardImportWithoutAction(selection)
      )
      .replace('import { Select } from "./ui/select";', renderReactShadcnSelectImport(selection));
  }

  if (path === "betterfeedback/components/moderation-panel.tsx") {
    return body
      .replace('import { Button } from "./ui/button";', renderReactShadcnButtonImport(selection))
      .replace(
        'import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";',
        renderReactShadcnCardImportWithoutAction(selection)
      )
      .replace('import { Input } from "./ui/input";', renderReactShadcnInputImport(selection))
      .replace('import { Select } from "./ui/select";', renderReactShadcnSelectImport(selection));
  }

  return body;
};

const generatedFilesFor = (
  schemaPrefix: string,
  mode: "single-scope" | "scoped" = "single-scope",
  uiProfile?: ReactShadcnUiProfile | null
) => {
  const selection = selectReactShadcnRenderer(uiProfile);

  return [
    ...adapterFiles
      .filter((file) => shouldGenerateReactShadcnFallbackFile(selection, file.path))
      .map((file) => {
        const body = renderReactUiFileBody(file.path, file.body, selection);

        return file.path === "betterfeedback/config.ts"
          ? { ...file, body: body.replace('mode: "single-scope"', `mode: "${mode}"`) }
          : { ...file, body };
      }),
    ...schemaFiles(schemaPrefix)
  ] as const;
};

const mergeUnique = <T>(left: readonly T[], right: readonly T[]): T[] => [...new Set([...left, ...right])];
const requiredFeatureNames = (): string[] => installedFeatureNames();

const hashContent = (body: string): string => `sha256:${createHash("sha256").update(body).digest("hex")}`;

const readRootPackageJson = (cwd: string): PackageJson | null => {
  const path = join(cwd, "package.json");
  if (!existsSync(path)) return null;

  try {
    return JSON.parse(readFileSync(path, "utf8")) as PackageJson;
  } catch {
    return null;
  }
};

const detectManifestUiProfile = (cwd: string, detectedAt: string): UiProfileMetadata => {
  const rootPackageJson = readRootPackageJson(cwd);
  const packages = detectWorkspacePackages(cwd, rootPackageJson ?? {});
  const profile: UiProfile = detectUiProfile({ cwd, packages });

  const metadata: UiProfileMetadata = {
    strategy: profile.strategy,
    requestedFallback: profile.requestedFallback,
    configPath: profile.config?.path ?? null,
    configRoot: profile.config?.root ?? null,
    aliases: {
      ui: profile.config?.aliases.ui ?? null,
      components: profile.config?.aliases.components ?? null,
      utils: profile.config?.aliases.utils ?? null
    },
    primitives: profile.primitives.map((primitive) => ({
      name: primitive.name,
      strategy: primitive.strategy,
      importSpecifier: primitive.importSpecifier,
      candidatePaths: primitive.candidatePaths,
      existingPaths: primitive.existingPaths
    })),
    warnings: profile.warnings.map((warning) => ({
      code: warning.code,
      message: warning.message,
      ...(warning.detail ? { detail: warning.detail } : {})
    })),
    sourceFingerprints: profile.sourceFingerprints,
    hostShell: profile.hostShell,
    verificationStatus: "not-verified",
    detectedAt
  };

  if (metadata.strategy !== "fallback" && metadata.configRoot && metadata.configRoot !== ".") {
    return {
      ...metadata,
      strategy: "fallback",
      primitives: metadata.primitives.map((primitive) => ({
        ...primitive,
        strategy: "local-fallback",
        importSpecifier: null
      })),
      warnings: [
        ...metadata.warnings,
        {
          code: "package-config-root-unsupported",
          message:
            "Native UI generation is disabled because the selected shadcn config is package-local while BetterFeedback is generating at the current root.",
          detail: "Run BetterFeedback from the package root that owns components.json, or keep the generated fallback primitives."
        }
      ]
    };
  }

  return metadata;
};

const comparableUiProfile = (profile: UiProfileMetadata): Omit<UiProfileMetadata, "detectedAt"> => {
  const { detectedAt: _detectedAt, ...comparable } = profile;
  return comparable;
};

const comparableManifest = (manifest: BetterFeedbackManifest): unknown => {
  const { uiProfile, ...comparable } = manifest;

  return {
    ...comparable,
    updatedAt: "",
    ...(uiProfile ? { uiProfile: comparableUiProfile(uiProfile) } : {})
  };
};

const changedSourceFingerprints = (stored: UiProfileMetadata, current: UiProfileMetadata): string[] => {
  const storedByPath = new Map(stored.sourceFingerprints.map((fingerprint) => [fingerprint.path, fingerprint.sha256]));
  const currentByPath = new Map(current.sourceFingerprints.map((fingerprint) => [fingerprint.path, fingerprint.sha256]));
  const paths = mergeUnique(
    stored.sourceFingerprints.map((fingerprint) => fingerprint.path),
    current.sourceFingerprints.map((fingerprint) => fingerprint.path)
  );

  return paths.filter((path) => storedByPath.get(path) !== currentByPath.get(path));
};

export const getUiProfileStatus = (
  cwd: string,
  manifest: BetterFeedbackManifest,
  detectedAt: string = new Date().toISOString()
): UiProfileStatusReport => {
  const current = detectManifestUiProfile(cwd, detectedAt);
  const stored = manifest.uiProfile ?? null;

  if (!stored) {
    return {
      state: "missing",
      stored: null,
      current,
      changedSourceFingerprints: current.sourceFingerprints.map((fingerprint) => fingerprint.path)
    };
  }

  const state =
    JSON.stringify(comparableUiProfile(stored)) === JSON.stringify(comparableUiProfile(current)) ? "current" : "stale";

  return {
    state,
    stored,
    current,
    changedSourceFingerprints: state === "current" ? [] : changedSourceFingerprints(stored, current)
  };
};

const schemaPreflightFor = (schemaPrefix: string): SchemaPreflight => ({
  status: "review-required",
  schemaPath: ".betterfeedback/prisma/schema.prisma",
  migrationPath: ".betterfeedback/prisma/migrations/0001_betterfeedback_init.sql",
  schemaPrefix,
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

const uninstallSafetyFor = (): UninstallSafety => ({
  destructiveActions: false,
  removesFiles: false,
  dropsTables: false,
  removesPackages: false,
  editsRoutes: false,
  requiresReviewedDiff: true,
  requiresExportOrBackupBeforeDataDeletion: true,
  guidance: [
    "Treat uninstall output as an inventory for a reviewed diff, not as an automatic cleanup.",
    "Export or back up BetterFeedback data before deleting rows, dropping tables, or removing migrations.",
    "Remove app imports, route wiring, rendered widgets, and package dependencies only after reviewing usage.",
    "Run doctor or app-owned smoke tests after removal to catch stale imports and routes."
  ]
});

const uninstallDataRetentionFor = (schemaPrefix: string): UninstallDataRetention => ({
  schemaPrefix,
  trackedDataSurfaces: [
    "boards",
    "statuses",
    "feedback",
    "comments",
    "votes",
    "attachment metadata",
    "moderation state",
    "activity events",
    "notification preferences"
  ],
  exportCommand: "betterfeedback export --data ./betterfeedback-data.json --out ./betterfeedback-backup.json",
  importDryRunCommand: "betterfeedback import --file ./betterfeedback-backup.json",
  tableReview: `Review database tables and migrations that use the ${schemaPrefix} prefix before dropping anything.`
});

const mergeGeneratedFiles = (
  cwd: string,
  existing: BetterFeedbackManifest["generatedFiles"],
  required: BetterFeedbackManifest["generatedFiles"]
): BetterFeedbackManifest["generatedFiles"] => {
  const byPath = new Map(existing.map((file) => [file.path, file]));

  for (const file of required) {
    const current = byPath.get(file.path);
    const trackedFileExists = current ? existsSync(join(cwd, current.path)) : false;

    byPath.set(file.path, current ? { ...current, hash: current.hash && trackedFileExists ? current.hash : file.hash } : file);
  }

  return [...byPath.values()];
};

const detectManifestIntegrations = (cwd: string): IntegrationDetection[] => {
  const rootPackageJson = readRootPackageJson(cwd) ?? {};
  return detectCliIntegrations({
    cwd,
    pkg: rootPackageJson,
    packages: detectWorkspacePackages(cwd, rootPackageJson)
  });
};

const routeIntegrationSummary = (integrations: readonly IntegrationDetection[]): string => {
  const detected = integrations.filter((integration) => integration.detected);

  if (detected.length === 0) {
    return "Detected route integrations:\n- None. Use the Fetch-compatible handler path below and adapt it to the host server framework.";
  }

  return `Detected route integrations:
${detected
  .map((integration) => `- ${integration.label}${integration.detail ? `: ${integration.detail}` : ""}`)
  .join("\n")}`;
};

const routePromptBody = (integrations: readonly IntegrationDetection[] = []): string => `# BetterFeedback Route Handler Setup Prompt

Wire BetterFeedback into this app's server framework and Prisma client.

${routeIntegrationSummary(integrations)}

Agent task:

1. Replace \`betterfeedback/repository.ts\` with \`createPrismaBetterFeedbackRepository(prisma)\` using the app's existing Prisma client.
2. Paste or merge \`.betterfeedback/prisma/schema.prisma\` into the app's Prisma schema.
3. Review \`.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql\` before running Prisma Migrate.
4. Review and adapt \`.betterfeedback/prisma/seed.sql\`, then run it after migrations so the default boards and statuses exist.
5. If this app uses a custom repository, implement \`mergeFeedbackData\` for explicit copy/move merge policies or keep it unavailable so copy/move requests fail instead of silently moving votes, comments, or attachments.
6. Mount one HTTP endpoint at \`/api/betterfeedback/feedback\` that forwards \`GET\`, \`POST\`, \`PUT\`, \`PATCH\`, and \`DELETE\` to BetterFeedback.
7. Add route wiring contract checks that prove all supported methods reach the generated BetterFeedback handler instead of bypassing the core service.
8. Run \`betterfeedback doctor\` and add a small request-level test for signed-in create/list/comment/vote feedback.

Next.js App Router path:

1. Keep \`betterfeedback/route-handlers.ts\` as the shared app-owned handler module.
2. Create \`app/api/betterfeedback/feedback/route.ts\`, \`src/app/api/betterfeedback/feedback/route.ts\`, or the matching package-local App Router path.
3. Re-export \`GET\`, \`POST\`, \`PUT\`, \`PATCH\`, \`DELETE\`, and \`runtime\` from \`betterfeedback/route-handlers.ts\`.

Fetch-compatible server path:

1. Import \`createBetterFeedbackRequestHandler\` from \`@betterfeedback/http\`.
2. Create a host-owned route module that builds \`const handleBetterFeedback = createBetterFeedbackRequestHandler(betterFeedbackConfig, { boardSlug: "bug-reports" })\`.
3. Convert the host framework's incoming request into a standard \`Request\` without dropping method, URL, headers, or body.
4. Return the resulting standard \`Response\`, preserving status, headers, and body.

TanStack Start path:

1. Add a server route for \`/api/betterfeedback/feedback\` using TanStack Start's server route API.
2. Delegate every method to \`createBetterFeedbackRequestHandler(betterFeedbackConfig, { boardSlug: "bug-reports" })\`.
3. Keep the UI route placement separate: TanStack Router SPA packages should mount \`BetterFeedbackWidget\` and \`BetterFeedbackKanbanBoard\` in the route tree, while the backend endpoint lives in the server package.

Effect HttpApi path:

1. Extend the host HttpApi contract with a BetterFeedback group or endpoint for \`/api/betterfeedback/feedback\`.
2. Implement that endpoint by calling \`createBetterFeedbackRequestHandler(betterFeedbackConfig, { boardSlug: "bug-reports" })\`.
3. Bridge Effect's request/response types to standard \`Request\` and \`Response\` while preserving the app's auth middleware, CORS policy, error handling, and route tests.
4. Do not bypass the existing HttpApi contract or mount an untyped side-channel route unless the app already has a reviewed escape hatch for raw Fetch handlers.

Constraints:

- Keep the generated schema and route glue app-owned and reviewable.
- Do not add foreign keys to the app's user table; use user snapshots and host user ids.
- Keep Next route handlers on the Node.js runtime for database-backed flows.
- Fail closed when current user, permissions, or scope cannot be resolved.
- Contract checks should cover signed-in create/list, signed-out auth-required, denied permission, scoped list isolation when scoped mode is enabled, explicit merge copy/move policy behavior, and malformed payloads returning \`invalid_request\`.
`;

const currentUserPromptBody = (): string => `# BetterFeedback Current User Setup Prompt

Wire BetterFeedback to this app's existing authenticated user reference.

Agent task:

1. Replace \`betterfeedback/current-user.ts\` with the host app's current-user lookup.
2. Keep the exported function named \`currentUser\`.
3. Return \`null\` for signed-out requests instead of throwing for normal anonymous access.
4. Return a stable host user id and only the snapshot fields this product intentionally stores: \`displayName\`, \`email\`, \`imageUrl\`, and optional \`customer\` metadata.
5. Do not add foreign keys to, query, or join BetterFeedback tables to the app's user table; BetterFeedback stores user snapshots and host user ids.
6. Add current-user contract checks or fixtures covering signed-in create/list, signed-out auth-required behavior for authenticated boards, and snapshot field redaction.
7. Rerun \`betterfeedback doctor\`.

Constraints:

- Keep auth host-owned; BetterFeedback must not own sessions, cookies, users, or organizations.
- Use host user ids as references and snapshots as display history, not app-user foreign keys.
- Do not leak private customer metadata into snapshots unless the app explicitly needs it.
- Preserve the app-owned adapter file during future upgrades.
- Contract checks should prove the adapter returns \`null\` for normal signed-out requests and a stable \`id\` plus intentional snapshot fields for signed-in requests.
`;

const permissionPromptBody = (): string => `# BetterFeedback Permission Adapter Setup Prompt

Wire BetterFeedback actions into this app's capability-based permission system.

Agent task:

1. Replace \`betterfeedback/permissions.ts\` with the host app's authorization checks.
2. Keep the exported function named \`can\`.
3. Handle every BetterFeedback action explicitly: \`board.view\`, \`feedback.create\`, \`feedback.view\`, \`feedback.vote\`, \`feedback.comment\`, \`feedback.moderate\`, \`feedback.merge\`, \`feedback.delete\`, \`comment.moderate\`, \`attachment.upload\`, \`attachment.read\`, \`attachment.delete\`, \`notification.manage\`, \`export.run\`, \`import.run\`, and \`settings.manage\`.
4. Use \`input.user\`, \`input.resource\`, \`input.ctx\`, and resolved scope to decide access.
5. Return \`{ allow: false, reason }\` for denied, missing, ambiguous, or unsupported decisions.
6. Add permission contract checks proving regular users cannot access moderator actions and authorized moderators can update status or visibility.
7. Rerun \`betterfeedback doctor\`.

Constraints:

- Fail closed on missing users, missing scope, thrown permission checks, malformed decisions, and unknown resources.
- Keep permissions app-owned; BetterFeedback should never infer admin access from route names alone.
- Do not expose private report or scoped feedback across tenants/workspaces/projects.
- Contract checks should include a denied-by-default fixture, an unknown-action denial, a scoped resource denial, and an allowed moderator fixture.
`;

const scopePromptBody = (): string => `# BetterFeedback Scope Resolver Setup Prompt

Wire BetterFeedback scope resolution for workspace, tenant, project, or team installs.

Agent task:

1. Replace \`betterfeedback/scope.ts\` when this install uses scoped mode.
2. Keep the exported function named \`resolveScope\`.
3. Resolve a stable \`type\` and \`id\` from the host app's route params, session, active workspace, request headers, or server context.
4. Return \`null\` when scope cannot be resolved; scoped mode must fail closed instead of falling back to global data.
5. Ensure \`betterfeedback/config.ts\` exports \`mode: "scoped"\` and wires \`scope: resolveScope\`.
6. Add scope contract checks proving feedback from one scope is not listed or moderated from another scope.
7. Rerun \`betterfeedback doctor\`.

Constraints:

- Do not trust client-supplied scope ids without host authorization.
- Keep scope resolution host-owned and consistent with the app's existing tenancy model.
- Single-scope installs may keep the generated resolver, but scoped installs must replace it before production.
- Contract checks should include scope A create/list, scope B cannot list or moderate scope A feedback, and missing scope returns a setup failure instead of global data.
`;

const uiProfilePromptSummary = (uiProfile: UiProfileMetadata | null | undefined): string => {
  if (!uiProfile) {
    return "UI profile strategy: fallback\n- Reason: UI profile metadata is missing; run `betterfeedback upgrade --apply` to backfill it.";
  }

  const nativePrimitives = uiProfile.primitives.filter((primitive) => primitive.strategy === "native");
  const fallbackPrimitives = uiProfile.primitives.filter((primitive) => primitive.strategy !== "native");
  const nativeLines = nativePrimitives.length
    ? nativePrimitives
        .map((primitive) => `- ${primitive.name}: ${primitive.importSpecifier ?? "native import pending"}`)
        .join("\n")
    : "- No native primitives selected.";
  const fallbackLines = fallbackPrimitives.length
    ? fallbackPrimitives.map((primitive) => `- ${primitive.name}: ${primitive.strategy}`).join("\n")
    : "- No generated fallback primitives selected.";
  const shellHints = [
    ...uiProfile.hostShell.routeCandidates.map((path) => `- Route: ${path}`),
    ...uiProfile.hostShell.layoutCandidates.map((path) => `- Layout: ${path}`),
    ...uiProfile.hostShell.cssCandidates.map((path) => `- CSS: ${path}`)
  ];

  return `UI profile strategy: ${uiProfile.strategy}
Config: ${uiProfile.configPath ?? "none"}
Verification: ${uiProfile.verificationStatus}

Selected native imports:
${nativeLines}

Fallback primitive status:
${fallbackLines}

Shell hints:
${shellHints.length ? shellHints.join("\n") : "- No route, layout, or CSS shell hints detected."}

Profile warnings:
${uiProfile.warnings.length ? uiProfile.warnings.map((warning) => `- ${warning.code}: ${warning.message}`).join("\n") : "- None."}`;
};

const uiPromptFallbackInstruction = (uiProfile: UiProfileMetadata | null | undefined): string =>
  uiProfile?.strategy === "fallback" || !uiProfile
    ? "If no shadcn setup exists, keep the generated Godmode fallback primitives in `betterfeedback/components/ui`. Godmode is Luminar: `/Users/ace/personal/godmode` is the canonical Luminar design source of truth. Use `packages/extension/components.json` for shadcn setup, `packages/extension/src/styles/app.css` for the injected product surface, `packages/ui/src/components/{button,card,badge}.tsx` for primitive geometry, `packages/ui/src/styles/tokens.css` for tokens, and `packages/landing/src/styles.css` plus `packages/landing/public/fonts/Matter-*.woff2` for the landing typography until the app has its own component system."
    : "Use the selected native imports above. Do not add BetterFeedback fallback primitives unless `betterfeedback doctor --json` reports a missing selected primitive.";

const uiPromptBody = (uiProfile?: UiProfileMetadata | null): string => `# BetterFeedback UI Setup Prompt

Place the app-owned BetterFeedback components where users report bugs and moderators triage them.

${uiProfilePromptSummary(uiProfile)}

Agent task:

1. Import \`BetterFeedbackWidget\` from \`betterfeedback/components/feedback-widget\`.
2. Render it inside an authenticated product page, settings page, command menu panel, or support drawer. Keep the Bug Reports and Feature Requests board switcher visible unless the product intentionally pins a board with \`defaultBoardSlug\`.
3. Import \`BetterFeedbackKanbanBoard\` from \`betterfeedback/components/kanban-board\`.
4. Render it on a protected admin, owner, maintainer, or support route for board-level triage.
5. Import \`BetterFeedbackModerationPanel\` from \`betterfeedback/components/moderation-panel\` when the product also needs detailed duplicate, merge, visibility, and comment moderation controls.
6. Render moderation surfaces only inside routes whose access is already protected by the host app.
7. If \`components.json\` exists, read its shadcn aliases, Tailwind CSS path, style, and CSS-variable mode.
8. Prefer this app's local shadcn primitives, especially Button, Card, Badge, and the local \`cn\` utility. Match local spacing, typography, colors, radius, focus states, and dark-mode strategy.
9. ${uiPromptFallbackInstruction(uiProfile)}
10. Keep components app-owned. They may use \`@betterfeedback/react\` headless hooks, the generated fallback primitives, or local shadcn primitives, but local edits belong to this app.
11. Verify the user UI can switch boards, list feedback, and submit a new item to each default board against \`/api/betterfeedback/feedback\`.
12. Verify the kanban UI can switch boards with \`?moderation=1\` and perform at least one permission-gated status action.
13. Run \`betterfeedback doctor --json\` and confirm the UI profile and native fit checks match the selected strategy.

Constraints:

- Do not create a marketing landing page.
- Do not hide auth, permission, or scope failures; render clear product states.
- Do not expose the moderator panel in a public or regular-user route.
- Keep text compact and action-oriented.
- Do not vendor a second design system into the app. Reuse the local one when present.
`;

const rateLimitPromptBody = (): string => `# BetterFeedback Rate Limit Setup Prompt

Wire BetterFeedback write actions into this app's existing abuse controls.

Agent task:

1. Replace \`betterfeedback/rate-limit.ts\` with the host app's rate-limit logic.
2. Use \`input.action\` to distinguish \`feedback.create\`, \`feedback.vote\`, \`feedback.comment\`, and \`attachment.upload\`.
3. Use \`input.user\`, \`input.resource\`, headers, request metadata, and scope to build stable buckets.
4. Return \`{ allow: false, retryAfterSeconds, reason }\` when a bucket is exceeded.
5. Add a small request-level test proving a denied create/comment/vote/upload returns \`rate_limited\`.
6. Rerun \`betterfeedback doctor\`.

Constraints:

- Keep enforcement host-owned; BetterFeedback should not own your production limiter.
- Fail closed in public or heavily abused surfaces if your limiter backend cannot be reached.
- Do not put secrets or provider credentials in generated BetterFeedback files unless that is already the app convention.
`;

const storagePromptBody = (): string => `# BetterFeedback Storage Setup Prompt

Wire optional BetterFeedback attachments into this app's existing storage provider.

Agent task:

1. Replace \`betterfeedback/storage.ts\` with a host-owned \`StorageAdapter\`.
2. Keep uploads disabled unless both \`storage\` and \`attachments\` are configured.
3. Configure \`attachments.allowedContentTypes\`, \`attachments.maxByteSize\`, and \`attachments.maxPerFeedback\` for this product.
4. Return signed upload/download URLs or otherwise permission-gated URLs from the host storage layer.
5. Use \`input.user\`, \`input.ctx\`, object keys, scope-aware feedback ids, and host permission rules when creating or reading files.
6. Add storage contract checks proving disallowed MIME types, oversized files, and over-limit attachment counts return \`invalid_request\` before storage is called.
7. Rerun \`betterfeedback doctor\`.

Constraints:

- Keep buckets, CDN policy, credentials, object keys, and retention rules app-owned.
- Do not expose private or internal attachments through permanent public URLs.
- Do not store file bytes in BetterFeedback tables; BetterFeedback stores metadata only.
- Treat the generated file as app-owned after setup and preserve local edits during upgrades.
- Contract checks should include a denied attachment view for a user without access, an allowed signed URL for an authorized user, and a fixture proving storage is not called when validation fails.
`;

const notificationPromptBody = (): string => `# BetterFeedback Notification Setup Prompt

Wire BetterFeedback events into this app's notification pipeline.

Agent task:

1. Replace \`betterfeedback/notifications.ts\` with \`createResendNotificationAdapter(...)\` from \`@betterfeedback/resend\` or the host app's notification adapter.
2. Implement \`notificationRecipients\` so \`feedback.created\` reaches the app's authorized moderator/admin triage recipients.
3. Keep missing provider credentials non-blocking; feedback writes must still succeed when email is disabled.
4. Verify create/comment/status/merge notifications only go to intended recipients.
5. If email is enabled, add \`notificationPreferences: createRepositoryNotificationPreferenceAdapter(repository)\` or a host-owned adapter that suppresses unsubscribed recipients before provider delivery.
6. Build host-owned unsubscribe/manage routes with \`signNotificationPreferenceToken\` and \`verifyNotificationPreferenceToken\` from \`@betterfeedback/core\`.
7. Add notification contract checks proving provider failures do not block feedback creation or moderation, and that an unsubscribed recipient does not receive email.
8. Rerun \`betterfeedback doctor\`.

Constraints:

- Do not expose private feedback details in email before the host app has authorized recipients.
- Keep unsubscribe/manage-link routing host-owned and recipient-bound.
- Keep secrets in the app's existing environment/config system.
- Contract checks should cover moderator recipients for \`feedback.created\`, participant recipients for comments/status/merge, preference suppression, and signed recipient-bound manage tokens.
`;

const doctorFixesPromptBody = (): string => `# BetterFeedback Doctor Fixes Prompt

Use doctor output as the setup checklist and fix failed checks before treating the install as production-ready.

Agent task:

1. Run \`betterfeedback doctor --json\` from the host app root.
2. Fix every \`fail\` check first, then resolve or intentionally document every \`warn\` check.
3. Use the specific prompt file for the failing area when a generated adapter is still stubbed.
4. Rerun \`betterfeedback doctor --json\` after each focused setup change.
5. Add or update request-level tests for any changed auth, permission, scope, route, storage, notification, or UI behavior.
6. Stop when doctor reports no failures and only deliberate warnings remain.

Constraints:

- Do not silence doctor by deleting generated files, weakening permission checks, or making scoped installs global.
- Preserve app-owned edits and review the git diff after each fix.
- Keep database schema and migration application inside the host app's normal review process.
`;

const promptBody = (
  purpose: string,
  uiProfile?: UiProfileMetadata | null,
  integrations: readonly IntegrationDetection[] = []
): string => {
  if (purpose.includes("current-user")) {
    return currentUserPromptBody();
  }

  if (purpose.includes("permission")) {
    return permissionPromptBody();
  }

  if (purpose.includes("Scope") || purpose.includes("scope")) {
    return scopePromptBody();
  }

  if (purpose.includes("route handlers")) {
    return routePromptBody(integrations);
  }

  if (purpose.includes("UI component")) {
    return uiPromptBody(uiProfile);
  }

  if (purpose.includes("rate limits")) {
    return rateLimitPromptBody();
  }

  if (purpose.includes("attachment storage")) {
    return storagePromptBody();
  }

  if (purpose.includes("notification")) {
    return notificationPromptBody();
  }

  if (purpose.includes("doctor")) {
    return doctorFixesPromptBody();
  }

  return `# BetterFeedback Setup Prompt

${purpose}

Use the host app's existing auth, permissions, scope, storage, and route conventions.

Constraints:

- Keep generated files app-owned after creation.
- Preserve plain async adapter APIs for host glue.
- Fail closed for missing, errored, malformed, or incomplete permission/scope decisions.
- Run \`betterfeedback doctor\` after making changes.
`;
};

const readExistingManifest = (cwd: string): BetterFeedbackManifest | null => {
  const result = readManifest(cwd);
  if (result.ok) return result.manifest;
  if (result.reason === "missing") return null;
  throw new Error(result.detail);
};

const requiredGeneratedFilesFor = (
  schemaPrefix: string,
  mode: "single-scope" | "scoped" = "single-scope",
  uiProfile?: ReactShadcnUiProfile | null
): BetterFeedbackManifest["generatedFiles"] => [
  {
    path: ".betterfeedback/manifest.json",
    owner: "betterfeedback",
    kind: "manifest"
  },
  ...generatedFilesFor(schemaPrefix, mode, uiProfile).map((file) => ({
    path: file.path,
    owner: "app" as const,
    kind: file.kind,
    hash: hashContent(file.body)
  }))
];

const nextRequiredManifest = (
  manifest: BetterFeedbackManifest,
  now: string,
  cwd: string
): BetterFeedbackManifest => {
  const uiProfile = detectManifestUiProfile(cwd, now);

  return {
    ...manifest,
    updatedAt: now,
    features: mergeUnique(manifest.features, requiredFeatureNames()),
    generatedFiles: mergeGeneratedFiles(
      cwd,
      manifest.generatedFiles,
      requiredGeneratedFilesFor(manifest.schemaPrefix, manifest.mode, uiProfile)
    ),
    prompts: promptFiles.map((prompt) => ({ ...prompt })),
    uiProfile
  };
};

const nativeUiCandidateKinds = new Set([
  "react-feedback-widget",
  "react-kanban-board",
  "react-moderation-panel"
]);

const nativeUiCandidatePathFor = (sourcePath: string): string =>
  `.betterfeedback/native-ui-candidates/${sourcePath.replaceAll("/", "__")}`;

export const readManifest = (cwd: string): ManifestReadResult => {
  const path = manifestPath(cwd);
  if (!existsSync(path)) {
    return { ok: false, reason: "missing", path };
  }

  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    const manifest = Schema.decodeUnknownSync(ManifestSchema)(parsed);

    if (!supportedManifestVersions.includes(manifest.version as (typeof supportedManifestVersions)[number])) {
      return {
        ok: false,
        reason: "unsupported-version",
        path,
        detail: `Manifest version ${manifest.version} is not supported by this BetterFeedback CLI. Supported versions: ${supportedManifestVersions.join(", ")}.`
      };
    }

    return { ok: true, manifest, path };
  } catch (error) {
    return {
      ok: false,
      reason: "invalid",
      path,
      detail: error instanceof Error ? error.message : String(error)
    };
  }
};

export const getGeneratedFileStatus = (
  cwd: string,
  manifest: BetterFeedbackManifest
): GeneratedFileStatusReport => {
  const files = manifest.generatedFiles.map((file): GeneratedFileStatus => {
    const absolutePath = join(cwd, file.path);
    const exists = existsSync(absolutePath);
    const edited = Boolean(exists && file.hash && hashContent(readFileSync(absolutePath, "utf8")) !== file.hash);

    return {
      path: file.path,
      owner: file.owner,
      kind: file.kind,
      exists,
      edited
    };
  });

  return {
    files,
    present: files.filter((file) => file.exists).map((file) => file.path),
    missing: files.filter((file) => !file.exists).map((file) => file.path),
    edited: files.filter((file) => file.edited).map((file) => file.path)
  };
};

export const writeInitialManifest = (options: InitOptions): InitResult => {
  const cwd = options.cwd;
  const now = new Date().toISOString();
  const existing = readExistingManifest(cwd);
  const created: string[] = [];
  const preserved: string[] = [];
  const schemaPrefix = existing?.schemaPrefix ?? options.schemaPrefix ?? "betterfeedback_";
  const mode = existing?.mode ?? options.mode ?? "single-scope";
  const detectedUiProfile = detectManifestUiProfile(cwd, now);
  const detectedIntegrations = detectManifestIntegrations(cwd);
  const requiredGeneratedFiles = requiredGeneratedFilesFor(schemaPrefix, mode, detectedUiProfile);

  const manifest: BetterFeedbackManifest = existing ?? {
    version: "0.0.0",
    installedAt: now,
    updatedAt: now,
    schemaPrefix,
    mode,
    features: requiredFeatureNames(),
    generatedFiles: requiredGeneratedFiles,
    prompts: promptFiles.map((prompt) => ({ ...prompt })),
    uiProfile: detectedUiProfile
  };

  const nextManifest = nextRequiredManifest(manifest, now, cwd);

  const path = manifestPath(cwd);
  mkdirSync(dirname(path), { recursive: true });
  if (existing) {
    preserved.push(relative(cwd, path));
  } else {
    created.push(relative(cwd, path));
  }
  writeFileSync(path, `${JSON.stringify(nextManifest, null, 2)}\n`);

  for (const prompt of promptFiles) {
    const absolutePath = join(cwd, prompt.path);
    mkdirSync(dirname(absolutePath), { recursive: true });
    if (existsSync(absolutePath)) {
      preserved.push(prompt.path);
      continue;
    }

    writeFileSync(absolutePath, promptBody(prompt.purpose, nextManifest.uiProfile, detectedIntegrations));
    created.push(prompt.path);
  }

  for (const file of generatedFilesFor(nextManifest.schemaPrefix, nextManifest.mode, nextManifest.uiProfile)) {
    const absolutePath = join(cwd, file.path);
    mkdirSync(dirname(absolutePath), { recursive: true });
    if (existsSync(absolutePath)) {
      preserved.push(file.path);
      continue;
    }

    writeFileSync(absolutePath, file.body);
    created.push(file.path);
  }

  return { manifest: nextManifest, created, preserved };
};

export const upgradeManifest = (options: UpgradeOptions): UpgradeResult => {
  const read = readManifest(options.cwd);

  if (!read.ok) {
    if (read.reason === "missing") {
      return { ok: false, reason: "missing-manifest", path: read.path };
    }

    if (read.reason === "unsupported-version") {
      return { ok: false, reason: "unsupported-manifest-version", path: read.path, detail: read.detail };
    }

    return { ok: false, reason: "invalid-manifest", path: read.path, detail: read.detail };
  }

  const now = new Date().toISOString();
  const nextManifest = nextRequiredManifest(read.manifest, now, options.cwd);
  const detectedIntegrations = detectManifestIntegrations(options.cwd);
  const preserved: string[] = [];
  const wouldCreate: string[] = [];
  const created: string[] = [];
  const edited: string[] = [];
  const nativeUiCandidates: NativeUiCandidate[] = [];
  const latestGeneratedFiles = generatedFilesFor(nextManifest.schemaPrefix, nextManifest.mode, nextManifest.uiProfile);
  const latestGeneratedFileByPath: Map<string, (typeof latestGeneratedFiles)[number]> = new Map(
    latestGeneratedFiles.map((file) => [file.path, file])
  );
  const bodyByPath: Map<string, string> = new Map(latestGeneratedFiles.map((file) => [file.path, file.body]));
  const requiredFiles = [
    ...promptFiles.map((prompt) => ({
      path: prompt.path,
      body: promptBody(prompt.purpose, nextManifest.uiProfile, detectedIntegrations)
    })),
    ...latestGeneratedFiles.map((file) => ({
      path: file.path,
      body: file.body
    }))
  ];

  for (const file of requiredFiles) {
    const absolutePath = join(options.cwd, file.path);

    if (existsSync(absolutePath)) {
      preserved.push(file.path);
      continue;
    }

    wouldCreate.push(file.path);

    if (options.apply) {
      mkdirSync(dirname(absolutePath), { recursive: true });
      writeFileSync(absolutePath, file.body);
      created.push(file.path);
    }
  }

  for (const file of nextManifest.generatedFiles) {
    if (file.owner !== "app" || !file.hash) {
      continue;
    }

    const expectedBody = bodyByPath.get(file.path);
    const absolutePath = join(options.cwd, file.path);

    if (!expectedBody || !existsSync(absolutePath)) {
      continue;
    }

    const currentHash = hashContent(readFileSync(absolutePath, "utf8"));

    if (currentHash !== file.hash) {
      edited.push(file.path);
    }
  }

  for (const file of nextManifest.generatedFiles) {
    if (file.owner !== "app" || !nativeUiCandidateKinds.has(file.kind)) {
      continue;
    }

    const expected = latestGeneratedFileByPath.get(file.path);
    const absolutePath = join(options.cwd, file.path);

    if (!expected || !existsSync(absolutePath)) {
      continue;
    }

    if (hashContent(readFileSync(absolutePath, "utf8")) === hashContent(expected.body)) {
      continue;
    }

    const candidatePath = nativeUiCandidatePathFor(file.path);
    nativeUiCandidates.push({ sourcePath: file.path, candidatePath });

    if (options.apply) {
      const absoluteCandidatePath = join(options.cwd, candidatePath);
      mkdirSync(dirname(absoluteCandidatePath), { recursive: true });
      writeFileSync(absoluteCandidatePath, expected.body);
    }
  }

  const manifestUpdated =
    JSON.stringify(comparableManifest(read.manifest)) !==
    JSON.stringify(comparableManifest(nextManifest));

  if (options.apply) {
    writeFileSync(read.path, `${JSON.stringify(nextManifest, null, 2)}\n`);
  }

  return {
    ok: true,
    applied: Boolean(options.apply),
    manifest: nextManifest,
    wouldCreate,
    created,
    preserved,
    edited,
    nativeUiCandidates,
    manifestUpdated,
    schemaPreflight: schemaPreflightFor(nextManifest.schemaPrefix)
  };
};

export const planUninstall = (cwd: string): UninstallResult => {
  const read = readManifest(cwd);

  if (!read.ok) {
    if (read.reason === "missing") {
      return { ok: false, reason: "missing-manifest", path: read.path };
    }

    if (read.reason === "unsupported-version") {
      return { ok: false, reason: "unsupported-manifest-version", path: read.path, detail: read.detail };
    }

    return { ok: false, reason: "invalid-manifest", path: read.path, detail: read.detail };
  }

  const byPath = new Map<string, { path: string; owner: "betterfeedback" | "app"; kind: string }>();

  for (const file of read.manifest.generatedFiles) {
    byPath.set(file.path, {
      path: file.path,
      owner: file.owner,
      kind: file.kind
    });
  }

  for (const prompt of read.manifest.prompts) {
    byPath.set(prompt.path, {
      path: prompt.path,
      owner: "app",
      kind: "setup-prompt"
    });
  }

  const files = [...byPath.values()].map((file) => ({
    ...file,
    exists: existsSync(join(cwd, file.path))
  }));
  const dataRetention = uninstallDataRetentionFor(read.manifest.schemaPrefix);

  return {
    ok: true,
    manifest: read.manifest,
    files,
    present: files.filter((file) => file.exists).map((file) => file.path),
    missing: files.filter((file) => !file.exists).map((file) => file.path),
    safety: uninstallSafetyFor(),
    dataRetention,
    manualSteps: [
      "Remove BetterFeedback imports, route re-exports, and rendered widgets from the host app.",
      dataRetention.tableReview,
      "Remove BetterFeedback package dependencies only after app code no longer imports them.",
      "Archive or export feedback data before deleting database rows or tables."
    ]
  };
};
