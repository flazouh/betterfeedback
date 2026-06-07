import { currentUser } from "./current-user";
import { can } from "./permissions";
import { repository } from "./repository";
import { resolveScope } from "./scope";

export const betterFeedbackConfig = {
  mode: "single-scope",
  repository,
  currentUser,
  permissions: can,
  scope: resolveScope
} as const;
