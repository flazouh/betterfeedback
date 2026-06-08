import type { NotificationAdapter, NotificationRecipientAdapter } from "@betterfeedback/core";

export const notificationsDisabled = true;

export const notifications: NotificationAdapter = {
  async send() {
    return { skipped: true, reason: "notifications-disabled" };
  }
};

export const notificationRecipients: NotificationRecipientAdapter = async () => [];
