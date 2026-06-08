# Storage Adapter

Attachment storage is intentionally host-owned.

The current runtime supports attachment metadata and permission-gated access through a host-owned storage adapter. BetterFeedback does not move files into a BetterFeedback-owned service.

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

Attachment-enabled installs must also export upload validation from `betterfeedback/storage.ts`.
The generated `betterfeedback/config.ts` already imports `storage` and `attachments` when present.

```ts
import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";

export const storage: StorageAdapter = {
  async createUpload(input) {
    return createSignedUpload(input);
  },
  async getDownloadUrl(input) {
    return createSignedDownload(input);
  },
  async deleteObject(input) {
    await deleteFromHostBucket(input);
  }
};

export const attachments: AttachmentValidationConfig = {
  allowedContentTypes: ["image/png", "image/jpeg", "application/pdf"],
  maxByteSize: 5 * 1024 * 1024,
  maxPerFeedback: 5
};
```

Production rules:

- The host owns the bucket, object keys, CDN policy, and signed URL behavior.
- BetterFeedback stores metadata, while file bytes remain in the host storage provider.
- Private or internal feedback must not use permanently public file URLs.
- Upload validation must include MIME type, size, file kind, and per-feedback limits.
- Download decisions receive current user, permission resource, and scope context before returning access URLs.
- Doctor should warn when attachments are enabled without a storage adapter and safe access policy.
