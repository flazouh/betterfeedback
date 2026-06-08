import type { PermissionAdapter } from "@betterfeedback/core";

const allowedActions = new Set([
  "board.view",
  "feedback.create",
  "feedback.view",
  "feedback.vote",
  "feedback.comment",
  "feedback.moderate",
  "feedback.merge",
  "feedback.delete",
  "notification.manage"
]);

export const can: PermissionAdapter = async (user, action) => {
  if (!user) {
    return { allow: false, reason: "Sign in to use BetterFeedback." };
  }

  if (allowedActions.has(action)) {
    return { allow: true };
  }

  return { allow: false, reason: `The demo does not grant ${action}.` };
};
