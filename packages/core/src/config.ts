import { Schema } from "effect";
import type { BetterFeedbackAdapters } from "./adapters";
import type { ScopeMode } from "./scope";

export const ScopeModeSchema = Schema.Literal("single-scope", "scoped");

export type PrivacyConfig = {
  snapshotFields?: readonly ("id" | "displayName" | "email" | "imageUrl" | "customer")[];
};

export type BetterFeedbackConfig = BetterFeedbackAdapters & {
  appId?: string;
  mode: ScopeMode;
  privacy?: PrivacyConfig;
};

export const validateScopeMode = (mode: unknown): ScopeMode =>
  Schema.decodeUnknownSync(ScopeModeSchema)(mode);

