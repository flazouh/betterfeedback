# BetterFeedback Storage Setup Prompt

Wire optional BetterFeedback attachments into this app's existing storage provider.

Agent task:

1. Replace `betterfeedback/storage.ts` with a host-owned `StorageAdapter`.
2. Keep uploads disabled unless both `storage` and `attachments` are configured.
3. Configure `attachments.allowedContentTypes`, `attachments.maxByteSize`, and `attachments.maxPerFeedback` for this product.
4. Return signed upload/download URLs or otherwise permission-gated URLs from the host storage layer.
5. Use `input.user`, `input.ctx`, object keys, scope-aware feedback ids, and host permission rules when creating or reading files.
6. Add a small request-level test proving disallowed MIME types, oversized files, and over-limit attachment counts return `invalid_request` before storage is called.
7. Rerun `betterfeedback doctor`.

Constraints:

- Keep buckets, CDN policy, credentials, object keys, and retention rules app-owned.
- Do not expose private or internal attachments through permanent public URLs.
- Do not store file bytes in BetterFeedback tables; BetterFeedback stores metadata only.
- Treat the generated file as app-owned after setup and preserve local edits during upgrades.
