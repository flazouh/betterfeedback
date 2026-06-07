import type { RequestContext } from "./context";

export type ScopeMode = "single-scope" | "scoped";

export type ScopeType =
  | "organization"
  | "workspace"
  | "project"
  | "team"
  | "product"
  | "environment"
  | "custom";

export type ScopeRef = {
  type: ScopeType;
  id: string;
  label?: string;
};

export type ScopeResolver = (ctx: RequestContext) => Promise<ScopeRef | null>;

export type ScopeResolution =
  | { ok: true; mode: "single-scope"; scope: null }
  | { ok: true; mode: "scoped"; scope: ScopeRef }
  | { ok: false; reason: "scope_resolver_missing" | "scope_missing" | "scope_invalid" };

export const resolveScope = async (
  mode: ScopeMode,
  resolver: ScopeResolver | undefined,
  ctx: RequestContext
): Promise<ScopeResolution> => {
  if (mode === "single-scope") {
    return { ok: true, mode, scope: null };
  }

  if (!resolver) {
    return { ok: false, reason: "scope_resolver_missing" };
  }

  const scope = await resolver(ctx);

  if (!scope) {
    return { ok: false, reason: "scope_missing" };
  }

  if (!scope.id || !scope.type) {
    return { ok: false, reason: "scope_invalid" };
  }

  return { ok: true, mode, scope };
};

