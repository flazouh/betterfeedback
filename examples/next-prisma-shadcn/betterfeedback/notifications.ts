import type { NotificationAdapter, NotificationRecipientAdapter } from "@betterfeedback/core";

export const notifications: NotificationAdapter = {
  async send() {
    return { skipped: true, reason: "BetterFeedback notifications are not wired yet" };
  }
};

export const notificationRecipients: NotificationRecipientAdapter = async () => [];
