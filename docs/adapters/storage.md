# Storage Adapter

Attachment storage is intentionally host-owned.

The current runtime focuses on feedback, voting, comments, routes, Prisma, and UI. Storage is already represented as an adapter boundary so attachment support can be added without moving files into a BetterFeedback-owned service.

```ts
import type { StorageAdapter } from "@betterfeedback/core";

export const storage: StorageAdapter = {
  async createUpload(input) {
    // Return host-specific upload instructions or a signed upload URL.
    return createSignedUpload(input);
  },
  async getDownloadUrl(input) {
    // Check host permissions before returning a URL for private/internal feedback.
    return createSignedDownload(input);
  },
  async deleteObject(input) {
    await deleteFromHostBucket(input);
  }
};
```

Production rules for future attachment-enabled installs:

- The host owns the bucket, object keys, CDN policy, and signed URL behavior.
- Private or internal feedback must not use permanently public file URLs.
- Upload validation should include MIME type, size, file kind, and per-feedback or per-comment limits.
- Download/delete decisions should receive current user, permission resource, and scope context.
- Doctor should warn when attachments are enabled without a storage adapter and safe access policy.

