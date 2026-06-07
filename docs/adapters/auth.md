# Auth Adapter

BetterFeedback does not own host authentication. The host app provides a current-user adapter.

```ts
import type { CurrentUserAdapter } from "@betterfeedback/core";

export const currentUser: CurrentUserAdapter = async (ctx) => {
  const session = await auth.api.getSession({ headers: ctx.headers });

  if (!session?.user) {
    return null;
  }

  return {
    id: session.user.id,
    displayName: session.user.name ?? null,
    email: session.user.email ?? null,
    imageUrl: session.user.image ?? null
  };
};
```

Rules:

- Return `null` when the request is anonymous.
- Use the host app's existing user id.
- Do not add a BetterFeedback foreign key to the app user table.
- BetterFeedback stores user snapshots so feedback history remains understandable if user profile data changes later.
- Route handlers can require a user before write actions; service-level permission checks still receive the user snapshot or `null`.

