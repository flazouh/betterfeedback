import type { AttachmentValidationConfig, StorageAdapter } from "@betterfeedback/core";

export const storage: StorageAdapter = {
  async createUpload(input) {
    return {
      objectKey: `private-reports/${input.feedbackId}/${input.fileName}`,
      uploadUrl: `https://storage.example.test/upload/private-reports/${input.feedbackId}/${input.fileName}`
    };
  },
  async getDownloadUrl(input) {
    return {
      url: `https://storage.example.test/download/${input.attachment.objectKey}?expires=300`
    };
  },
  async deleteObject() {}
};

export const attachments: AttachmentValidationConfig = {
  allowedContentTypes: ["image/png", "image/jpeg", "application/pdf", "text/plain"],
  maxByteSize: 2_000_000,
  maxPerFeedback: 3
};
