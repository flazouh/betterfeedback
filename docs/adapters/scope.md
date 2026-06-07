# Scope Resolver

BetterFeedback supports two install modes:

- `single-scope`: one global feedback board for the app.
- `scoped`: feedback is isolated by organization, workspace, team, project, product, environment, or a custom scope.

In `single-scope`, no resolver is required and the resolved scope is `null`.

In `scoped`, the resolver is required and must return a valid scope for every protected request:

```ts
import type { ScopeResolver } from "@betterfeedback/core";

export const resolveScope: ScopeResolver = async (ctx) => {
  const workspaceId = ctx.params?.workspaceId ?? ctx.headers?.["x-workspace-id"];

  if (!workspaceId) {
    return null;
  }

  return {
    type: "workspace",
    id: workspaceId,
    label: "Active workspace"
  };
};
```

Fail-closed behavior:

- Scoped mode without a resolver fails.
- Resolver returning `null` fails.
- Resolver returning an invalid object fails.
- Repository reads and writes receive the resolved scope.

Use scoped mode for multi-tenant SaaS, team workspaces, per-product feedback, or anything where feedback must not leak between tenants.

