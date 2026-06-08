# BetterFeedback Rate Limit Setup Prompt

Wire BetterFeedback write actions into this app's existing abuse controls.

Agent task:

1. Replace `betterfeedback/rate-limit.ts` with the host app's rate-limit logic.
2. Use `input.action` to distinguish `feedback.create`, `feedback.vote`, `feedback.comment`, and `attachment.upload`.
3. Use `input.user`, `input.resource`, headers, request metadata, and scope to build stable buckets.
4. Return `{ allow: false, retryAfterSeconds, reason }` when a bucket is exceeded.
5. Add a small request-level test proving a denied create/comment/vote/upload returns `rate_limited`.
6. Rerun `betterfeedback doctor`.

Constraints:

- Keep enforcement host-owned; BetterFeedback should not own your production limiter.
- Fail closed in public or heavily abused surfaces if your limiter backend cannot be reached.
- Do not put secrets or provider credentials in generated BetterFeedback files unless that is already the app convention.
