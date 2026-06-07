import { Schema } from "effect";
import type { BetterFeedbackAdapters } from "./adapters";
import type { ScopeMode } from "./scope";
import type { UserSnapshotField } from "./users";

export const ScopeModeSchema = Schema.Literal("single-scope", "scoped");

export type PrivacyConfig = {
  snapshotFields?: readonly UserSnapshotField[];
};

export type BetterFeedbackConfig = BetterFeedbackAdapters & {
  appId?: string;
  mode: ScopeMode;
  privacy?: PrivacyConfig;
};

export const validateScopeMode = (mode: unknown): ScopeMode =>
  Schema.decodeUnknownSync(ScopeModeSchema)(mode);
