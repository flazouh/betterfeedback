import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";

// Attachments are disabled until both exports are replaced with host-owned implementations.
export const storage: StorageAdapter | undefined = undefined;
export const attachments: AttachmentValidationConfig | undefined = undefined;
