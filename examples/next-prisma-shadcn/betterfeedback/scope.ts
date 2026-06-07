import type { ScopeResolver } from "@betterfeedback/core";

export const resolveScope: ScopeResolver = async () => {
  // Single-scope apps may keep returning null.
  // Scoped apps should return the active organization/workspace/project.
  return null;
};
