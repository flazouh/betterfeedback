import { currentUser } from "./current-user";
import { notificationRecipients, notifications } from "./notifications";
import { can } from "./permissions";
import { rateLimit } from "./rate-limit";
import { repository } from "./repository";
import { resolveScope } from "./scope";
import { attachments, storage } from "./storage";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  notifications,
  notificationRecipients,
  permissions: can,
  rateLimit,
  scope: resolveScope,
  ...(storage ? { storage } : {}),
  ...(attachments ? { attachments } : {})
} as const;
