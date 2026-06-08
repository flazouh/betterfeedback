# Rate Limit Adapter

Rate limits are host-owned.

BetterFeedback calls the app's `RateLimitAdapter` before write-heavy actions mutate data. The adapter receives the action, current user, permission resource, and request context so the host app can build buckets that match its own abuse controls.

```ts
import type { RateLimitAdapter } from "@betterfeedback/core";

export const rateLimit: RateLimitAdapter = async (input) => {
  const forwardedFor =
    input.ctx.headers instanceof Headers
      ? input.ctx.headers.get("x-forwarded-for")
      : input.ctx.headers?.["x-forwarded-for"];
  const key = [
    input.action,
    input.user?.id ?? forwardedFor ?? "anonymous",
    input.resource.scope?.id ?? "global"
  ].join(":");

  return checkHostLimiter(key);
};
```

Protected write actions:

- `feedback.create`
- `feedback.vote`
- `feedback.comment`
- `attachment.upload`

Return `{ allow: false, retryAfterSeconds, reason }` to surface a typed `rate_limited` API state. BetterFeedback maps that to HTTP 429 in the Next route adapter.

Production rules:

- Keep limiter storage, keys, and provider credentials in the host app.
- Use scope and resource context for tenant-aware buckets.
- Avoid counting permission-denied requests as successful product actions.
- Fail closed for public or heavily abused surfaces if the host limiter backend cannot be reached.
- `betterfeedback doctor` warns when public or authenticated write surfaces still appear to use an
  allow-all limiter.
