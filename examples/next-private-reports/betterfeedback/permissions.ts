import type { PermissionAdapter } from "@betterfeedback/core";
import { demoHeader } from "./demo-controls";

const allowedActions = new Set([
  "board.view",
  "feedback.create",
  "feedback.view",
  "feedback.vote",
  "feedback.comment",
  "feedback.moderate",
  "feedback.merge",
  "feedback.delete",
  "comment.moderate",
  "attachment.upload",
  "attachment.read",
  "attachment.delete",
  "notification.manage",
  "export.run",
  "import.run",
  "settings.manage"
]);

export const can: PermissionAdapter = async (user, action, _resource, ctx) => {
  if (!user) {
    return { allow: false, reason: "Sign in to use BetterFeedback." };
  }

  if (demoHeader(ctx, "x-betterfeedback-demo-permission") === "deny") {
    return { allow: false, reason: "Demo permission override denied this BetterFeedback action." };
  }

  if (allowedActions.has(action)) {
    return { allow: true };
  }

  return { allow: false, reason: `The demo does not grant ${action}.` };
};
