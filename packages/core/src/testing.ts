import type { CurrentUserAdapter } from "./adapters";
import type { PermissionAdapter, PermissionDecision } from "./permissions";
import type { ScopeRef, ScopeResolver } from "./scope";
import type { CurrentUser } from "./users";

export const createStaticUserAdapter =
  (user: CurrentUser | null): CurrentUserAdapter =>
  async () =>
    user;

export const createStaticScopeResolver =
  (scope: ScopeRef | null): ScopeResolver =>
  async () =>
    scope;

export const createStaticPermissionAdapter =
  (decision: PermissionDecision): PermissionAdapter =>
  async () =>
    decision;

