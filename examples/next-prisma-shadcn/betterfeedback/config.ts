import { currentUser } from "./current-user";
import { notificationRecipients, notifications } from "./notifications";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  notifications,
  notificationRecipients,
  permissions: can,
  scope: resolveScope
} as const;
