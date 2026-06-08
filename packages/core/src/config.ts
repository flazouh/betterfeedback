import { Schema } from "effect";
import type { BetterFeedbackAdapters } from "./adapters";
import type { ScopeMode } from "./scope";
import type { UserSnapshotField } from "./users";

export const ScopeModeSchema = Schema.Literal("single-scope", "scoped");

export type PrivacyConfig = {
  snapshotFields?: readonly UserSnapshotField[];
  publicSnapshotFields?: readonly UserSnapshotField[];
};

export type AttachmentValidationConfig = {
  allowedContentTypes: readonly string[];
  maxByteSize: number;
  maxPerFeedback: number;
};

export type BetterFeedbackConfig = BetterFeedbackAdapters & {
  appId?: string;
  mode: ScopeMode;
  privacy?: PrivacyConfig;
  attachments?: AttachmentValidationConfig;
};

export const validateScopeMode = (mode: unknown): ScopeMode =>
  Schema.decodeUnknownSync(ScopeModeSchema)(mode);
