import { defaultPrismaSchemaPrefix } from "../schema/prisma";

export type MigrationOptions = {
  tablePrefix?: string;
};

const cleanPrefix = (prefix: string): string => {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(prefix)) {
    throw new Error("BetterFeedback migration table prefix must be a valid SQL identifier fragment.");
  }

  return prefix;
};

export const createPostgresMigrationSql = (options: MigrationOptions = {}): string => {
  const prefix = cleanPrefix(options.tablePrefix ?? defaultPrismaSchemaPrefix);

  return `-- BetterFeedback app-owned forward migration.
-- Generated for Postgres. Review, commit, and run with Prisma Migrate.

CREATE TABLE "${prefix}boards" (
  "id" text PRIMARY KEY,
  "slug" text NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "icon" text,
  "color" text,
  "visibility" text NOT NULL DEFAULT 'authenticated',
  "submissionMode" text NOT NULL DEFAULT 'public_post',
  "votingMode" text NOT NULL DEFAULT 'upvote_downvote',
  "votePresentation" text NOT NULL DEFAULT 'net_score',
  "commentsEnabled" boolean NOT NULL DEFAULT true,
  "defaultStatusId" text,
  "scope" jsonb,
  "metadata" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "${prefix}statuses" (
  "id" text PRIMARY KEY,
  "boardId" text NOT NULL REFERENCES "${prefix}boards"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "key" text NOT NULL,
  "color" text,
  "icon" text,
  "visibility" text NOT NULL DEFAULT 'public',
  "behavior" jsonb,
  "position" integer NOT NULL DEFAULT 0,
  "isDefault" boolean NOT NULL DEFAULT false,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "${prefix}feedback" (
  "id" text PRIMARY KEY,
  "boardId" text NOT NULL REFERENCES "${prefix}boards"("id") ON DELETE CASCADE,
  "statusId" text NOT NULL REFERENCES "${prefix}statuses"("id"),
  "title" text NOT NULL,
  "description" text,
  "metadata" jsonb,
  "priority" integer,
  "authorId" text,
  "authorSnapshot" jsonb,
  "scope" jsonb,
  "visibility" text NOT NULL DEFAULT 'visible',
  "moderation" jsonb,
  "upvotes" integer NOT NULL DEFAULT 0,
  "downvotes" integer NOT NULL DEFAULT 0,
  "score" integer NOT NULL DEFAULT 0,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "${prefix}votes" (
  "id" text PRIMARY KEY,
  "feedbackId" text NOT NULL REFERENCES "${prefix}feedback"("id") ON DELETE CASCADE,
  "voterId" text NOT NULL,
  "voterSnapshot" jsonb,
  "value" integer NOT NULL,
  "scope" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "${prefix}comments" (
  "id" text PRIMARY KEY,
  "feedbackId" text NOT NULL REFERENCES "${prefix}feedback"("id") ON DELETE CASCADE,
  "body" text NOT NULL,
  "authorId" text,
  "authorSnapshot" jsonb,
  "visibility" text NOT NULL DEFAULT 'visible',
  "scope" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "${prefix}attachments" (
  "id" text PRIMARY KEY,
  "feedbackId" text NOT NULL REFERENCES "${prefix}feedback"("id") ON DELETE CASCADE,
  "objectKey" text NOT NULL,
  "fileName" text NOT NULL,
  "contentType" text NOT NULL,
  "byteSize" integer NOT NULL,
  "uploaderId" text,
  "uploaderSnapshot" jsonb,
  "visibility" text NOT NULL DEFAULT 'visible',
  "uploadUrl" text,
  "scope" jsonb,
  "metadata" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "${prefix}notification_preferences" (
  "id" text PRIMARY KEY,
  "userId" text NOT NULL,
  "boardId" text,
  "feedbackId" text,
  "channel" text NOT NULL,
  "enabled" boolean NOT NULL DEFAULT true,
  "scope" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE "${prefix}activity" (
  "id" text PRIMARY KEY,
  "name" text NOT NULL,
  "actor" jsonb,
  "resource" jsonb NOT NULL,
  "scope" jsonb,
  "before" jsonb,
  "after" jsonb,
  "metadata" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "${prefix}boards_slug_idx" ON "${prefix}boards" ("slug");
CREATE INDEX "${prefix}statuses_board_position_idx" ON "${prefix}statuses" ("boardId", "position");
CREATE INDEX "${prefix}feedback_board_created_idx" ON "${prefix}feedback" ("boardId", "createdAt");
CREATE INDEX "${prefix}feedback_board_status_idx" ON "${prefix}feedback" ("boardId", "statusId");
CREATE INDEX "${prefix}feedback_board_priority_idx" ON "${prefix}feedback" ("boardId", "priority");
CREATE UNIQUE INDEX "${prefix}votes_feedback_voter_idx" ON "${prefix}votes" ("feedbackId", "voterId");
CREATE INDEX "${prefix}comments_feedback_created_idx" ON "${prefix}comments" ("feedbackId", "createdAt");
CREATE INDEX "${prefix}attachments_feedback_idx" ON "${prefix}attachments" ("feedbackId");
CREATE INDEX "${prefix}notification_user_target_channel_idx" ON "${prefix}notification_preferences" ("userId", "boardId", "feedbackId", "channel");
CREATE INDEX "${prefix}activity_name_created_idx" ON "${prefix}activity" ("name", "createdAt");
`;
};
