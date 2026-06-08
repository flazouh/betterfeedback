import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { createPostgresMigrationSql, createPrismaSchema } from "@betterfeedback/prisma";
import { Schema } from "effect";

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

export const ManifestSchema = Schema.Struct({
  version: Schema.String,
  installedAt: Schema.String,
  updatedAt: Schema.String,
  schemaPrefix: Schema.String,
  mode: Schema.Literal("single-scope", "scoped"),
  features: Schema.Array(Schema.String),
  generatedFiles: Schema.Array(GeneratedFileSchema),
  prompts: Schema.Array(PromptFileSchema)
});

export type BetterFeedbackManifest = Schema.Schema.Type<typeof ManifestSchema>;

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

export type UpgradeResult =
  | {
      ok: true;
      applied: boolean;
      manifest: BetterFeedbackManifest;
      wouldCreate: string[];
      created: string[];
      preserved: string[];
      edited: string[];
      manifestUpdated: boolean;
    }
  | { ok: false; reason: "missing-manifest" | "invalid-manifest"; path: string; detail?: string };

export type UninstallFilePlan = {
  path: string;
  owner: "betterfeedback" | "app";
  kind: string;
  exists: boolean;
};

export type UninstallResult =
  | {
      ok: true;
      manifest: BetterFeedbackManifest;
      files: UninstallFilePlan[];
      present: string[];
      missing: string[];
      manualSteps: string[];
    }
  | { ok: false; reason: "missing-manifest" | "invalid-manifest"; path: string; detail?: string };

export type ManifestReadResult =
  | { ok: true; manifest: BetterFeedbackManifest; path: string }
  | { ok: false; reason: "missing"; path: string }
  | { ok: false; reason: "invalid"; path: string; detail: string };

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
    purpose: "Wire Next.js App Router handlers to the host app Prisma client."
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
  async setVote() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async createComment() {
    throw new Error("BetterFeedback repository is not wired yet");
  },
  async listComments() {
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

const handlers = createBetterFeedbackRouteHandlers(betterFeedbackConfig);

export { runtime };
export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
`
  },
  {
    path: "betterfeedback/components/feedback-widget.tsx",
    kind: "react-feedback-widget",
    body: `"use client";

import { FeedbackWidget } from "@betterfeedback/react";

export const BetterFeedbackWidget = () => (
  <FeedbackWidget
    title="Feedback"
    description="Share bugs, ideas, and product requests."
  />
);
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
    }
  ] as const;

const generatedFilesFor = (schemaPrefix: string) => [...adapterFiles, ...schemaFiles(schemaPrefix)] as const;

const mergeUnique = <T>(left: readonly T[], right: readonly T[]): T[] => [...new Set([...left, ...right])];

const hashContent = (body: string): string => `sha256:${createHash("sha256").update(body).digest("hex")}`;

const bodyByPathFor = (schemaPrefix: string): Map<string, string> =>
  new Map(generatedFilesFor(schemaPrefix).map((file) => [file.path, file.body]));

const mergeGeneratedFiles = (
  existing: BetterFeedbackManifest["generatedFiles"],
  required: BetterFeedbackManifest["generatedFiles"]
): BetterFeedbackManifest["generatedFiles"] => {
  const byPath = new Map(existing.map((file) => [file.path, file]));

  for (const file of required) {
    const current = byPath.get(file.path);

    byPath.set(file.path, current ? { ...current, hash: current.hash ?? file.hash } : file);
  }

  return [...byPath.values()];
};

const routePromptBody = (): string => `# BetterFeedback Route Handler Setup Prompt

Wire BetterFeedback into this app's Next.js App Router and Prisma client.

Agent task:

1. Replace \`betterfeedback/repository.ts\` with \`createPrismaBetterFeedbackRepository(prisma)\` using the app's existing Prisma client.
2. Create \`app/api/betterfeedback/feedback/route.ts\` or the nearest equivalent route file.
3. Re-export \`GET\`, \`POST\`, \`PUT\`, \`PATCH\`, and \`runtime\` from \`betterfeedback/route-handlers.ts\`.
4. Paste or merge \`.betterfeedback/prisma/schema.prisma\` into the app's Prisma schema.
5. Review \`.betterfeedback/prisma/migrations/0001_betterfeedback_init.sql\` before running Prisma Migrate.
6. Run \`betterfeedback doctor\` and add a small request-level test for signed-in create/list/comment/vote feedback.

Constraints:

- Keep the generated schema and route glue app-owned and reviewable.
- Do not add foreign keys to the app's user table; use user snapshots and host user ids.
- Keep route handlers on the Node.js runtime for database-backed flows.
- Fail closed when current user, permissions, or scope cannot be resolved.
`;

const uiPromptBody = (): string => `# BetterFeedback UI Setup Prompt

Place the app-owned BetterFeedback component where users naturally report bugs or suggest improvements.

Agent task:

1. Import \`BetterFeedbackWidget\` from \`betterfeedback/components/feedback-widget\`.
2. Render it inside an authenticated product page, settings page, command menu panel, or support drawer.
3. If \`components.json\` exists, read its shadcn aliases, Tailwind CSS path, style, and CSS-variable mode.
4. Prefer this app's local shadcn primitives, especially Button, Card, Badge, and the local \`cn\` utility. Match local spacing, typography, colors, radius, focus states, and dark-mode strategy.
5. If no shadcn setup exists, keep the Godmode fallback starter from \`@betterfeedback/react\`, derived from the canonical Godmode repo root at \`/Users/ace/personal/godmode\`. Use \`packages/extension/components.json\` for shadcn setup, \`packages/ui/src/components/{button,card,badge}.tsx\` for primitive geometry, \`packages/ui/src/styles/tokens.css\` for tokens, and \`packages/landing/src/styles.css\` plus \`packages/landing/public/fonts/Matter-*.woff2\` for the landing typography until the app has its own component system.
6. Keep the component app-owned. It may use \`@betterfeedback/react\` headless hooks or the starter \`FeedbackWidget\`, but local edits belong to this app.
7. Verify the UI can list feedback and submit a new item against \`/api/betterfeedback/feedback\`.

Constraints:

- Do not create a marketing landing page.
- Do not hide auth, permission, or scope failures; render clear product states.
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
6. Add a small request-level test proving disallowed MIME types, oversized files, and over-limit attachment counts return \`invalid_request\` before storage is called.
7. Rerun \`betterfeedback doctor\`.

Constraints:

- Keep buckets, CDN policy, credentials, object keys, and retention rules app-owned.
- Do not expose private or internal attachments through permanent public URLs.
- Do not store file bytes in BetterFeedback tables; BetterFeedback stores metadata only.
- Treat the generated file as app-owned after setup and preserve local edits during upgrades.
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
7. Add a small test proving notification provider failures do not block feedback creation or moderation, and that an unsubscribed recipient does not receive email.
8. Rerun \`betterfeedback doctor\`.

Constraints:

- Do not expose private feedback details in email before the host app has authorized recipients.
- Keep unsubscribe/manage-link routing host-owned and recipient-bound.
- Keep secrets in the app's existing environment/config system.
`;

const promptBody = (purpose: string): string => {
  if (purpose.includes("Next.js App Router")) {
    return routePromptBody();
  }

  if (purpose.includes("UI component")) {
    return uiPromptBody();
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
  const path = manifestPath(cwd);
  if (!existsSync(path)) return null;
  return Schema.decodeUnknownSync(ManifestSchema)(JSON.parse(readFileSync(path, "utf8")));
};

const requiredGeneratedFilesFor = (schemaPrefix: string): BetterFeedbackManifest["generatedFiles"] => [
  {
    path: ".betterfeedback/manifest.json",
    owner: "betterfeedback",
    kind: "manifest"
  },
  ...generatedFilesFor(schemaPrefix).map((file) => ({
    path: file.path,
    owner: "app" as const,
    kind: file.kind,
    hash: hashContent(file.body)
  }))
];

const nextRequiredManifest = (
  manifest: BetterFeedbackManifest,
  now: string
): BetterFeedbackManifest => ({
  ...manifest,
  updatedAt: now,
  features: mergeUnique(manifest.features, ["cli", "doctor", "prompts", "prisma"]),
  generatedFiles: mergeGeneratedFiles(manifest.generatedFiles, requiredGeneratedFilesFor(manifest.schemaPrefix)),
  prompts: promptFiles.map((prompt) => ({ ...prompt }))
});

export const readManifest = (cwd: string): ManifestReadResult => {
  const path = manifestPath(cwd);
  if (!existsSync(path)) {
    return { ok: false, reason: "missing", path };
  }

  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    return { ok: true, manifest: Schema.decodeUnknownSync(ManifestSchema)(parsed), path };
  } catch (error) {
    return {
      ok: false,
      reason: "invalid",
      path,
      detail: error instanceof Error ? error.message : String(error)
    };
  }
};

export const writeInitialManifest = (options: InitOptions): InitResult => {
  const cwd = options.cwd;
  const now = new Date().toISOString();
  const existing = readExistingManifest(cwd);
  const created: string[] = [];
  const preserved: string[] = [];
  const schemaPrefix = existing?.schemaPrefix ?? options.schemaPrefix ?? "betterfeedback_";
  const requiredGeneratedFiles = requiredGeneratedFilesFor(schemaPrefix);

  const manifest: BetterFeedbackManifest = existing ?? {
    version: "0.0.0",
    installedAt: now,
    updatedAt: now,
    schemaPrefix,
    mode: options.mode ?? "single-scope",
    features: ["cli", "doctor", "prompts", "prisma"],
    generatedFiles: requiredGeneratedFiles,
    prompts: promptFiles.map((prompt) => ({ ...prompt }))
  };

  const nextManifest = nextRequiredManifest(manifest, now);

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

    writeFileSync(absolutePath, promptBody(prompt.purpose));
    created.push(prompt.path);
  }

  for (const file of generatedFilesFor(nextManifest.schemaPrefix)) {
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

    return { ok: false, reason: "invalid-manifest", path: read.path, detail: read.detail };
  }

  const now = new Date().toISOString();
  const nextManifest = nextRequiredManifest(read.manifest, now);
  const preserved: string[] = [];
  const wouldCreate: string[] = [];
  const created: string[] = [];
  const edited: string[] = [];
  const bodyByPath = bodyByPathFor(nextManifest.schemaPrefix);
  const requiredFiles = [
    ...promptFiles.map((prompt) => ({
      path: prompt.path,
      body: promptBody(prompt.purpose)
    })),
    ...generatedFilesFor(nextManifest.schemaPrefix).map((file) => ({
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

  const manifestUpdated =
    JSON.stringify({ ...read.manifest, updatedAt: "" }) !==
    JSON.stringify({ ...nextManifest, updatedAt: "" });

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
    manifestUpdated
  };
};

export const planUninstall = (cwd: string): UninstallResult => {
  const read = readManifest(cwd);

  if (!read.ok) {
    if (read.reason === "missing") {
      return { ok: false, reason: "missing-manifest", path: read.path };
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

  return {
    ok: true,
    manifest: read.manifest,
    files,
    present: files.filter((file) => file.exists).map((file) => file.path),
    missing: files.filter((file) => !file.exists).map((file) => file.path),
    manualSteps: [
      "Remove BetterFeedback imports, route re-exports, and rendered widgets from the host app.",
      `Review database tables and migrations that use the ${read.manifest.schemaPrefix} prefix before dropping anything.`,
      "Remove BetterFeedback package dependencies only after app code no longer imports them.",
      "Archive or export feedback data before deleting database rows or tables."
    ]
  };
};
