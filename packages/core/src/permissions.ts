import type { RequestContext } from "./context";
import type { ScopeRef } from "./scope";
import type { CurrentUser } from "./users";

export type PermissionAction =
  | "board.view"
  | "feedback.create"
  | "feedback.view"
  | "feedback.vote"
  | "feedback.comment"
  | "feedback.moderate"
  | "feedback.merge"
  | "feedback.delete"
  | "comment.moderate"
  | "attachment.upload"
  | "attachment.read"
  | "attachment.delete"
  | "notification.manage"
  | "export.run"
  | "import.run"
  | "settings.manage";

export type PermissionResource = {
  type: "board" | "feedback" | "comment" | "attachment" | "notification" | "export" | "import" | "settings";
  id?: string;
  boardId?: string;
  feedbackId?: string;
  visibility?: "public" | "authenticated" | "private" | "internal";
  submissionMode?: "public_post" | "private_report" | "moderated_post";
  scope?: ScopeRef | null;
  metadata?: Record<string, unknown>;
};

export type PermissionContext = RequestContext & {
  scope?: ScopeRef | null;
};

export type PermissionDecision =
  | { allow: true; reason?: string }
  | { allow: false; reason?: string };

export type PermissionAdapter = (
  user: CurrentUser | null,
  action: PermissionAction,
  resource: PermissionResource,
  ctx: PermissionContext
) => Promise<PermissionDecision>;

export type PermissionEvaluation =
  | { allow: true; reason?: string }
  | {
      allow: false;
      reason:
        | "permission_adapter_missing"
        | "permission_adapter_error"
        | "permission_adapter_timeout"
        | "permission_decision_malformed"
        | "permission_denied";
      detail?: string;
    };

const isDecision = (value: unknown): value is PermissionDecision => {
  if (!value || typeof value !== "object") return false;
  if (!("allow" in value)) return false;
  return typeof (value as { allow: unknown }).allow === "boolean";
};

export const evaluatePermission = async (
  adapter: PermissionAdapter | undefined,
  user: CurrentUser | null,
  action: PermissionAction,
  resource: PermissionResource,
  ctx: PermissionContext,
  options: { timeoutMs?: number } = {}
): Promise<PermissionEvaluation> => {
  if (!adapter) {
    return { allow: false, reason: "permission_adapter_missing" };
  }

  const timeoutMs = options.timeoutMs ?? 2_000;

  try {
    const decision = await Promise.race([
      adapter(user, action, resource, ctx),
      new Promise<"timeout">((resolve) => {
        const timeout = setTimeout(() => resolve("timeout"), timeoutMs);
        timeout.unref?.();
      })
    ]);

    if (decision === "timeout") {
      return { allow: false, reason: "permission_adapter_timeout" };
    }

    if (!isDecision(decision)) {
      return { allow: false, reason: "permission_decision_malformed" };
    }

    if (decision.allow) {
      return decision.reason ? { allow: true, reason: decision.reason } : { allow: true };
    }

    return decision.reason
      ? { allow: false, reason: "permission_denied", detail: decision.reason }
      : { allow: false, reason: "permission_denied" };
  } catch (error) {
    return {
      allow: false,
      reason: "permission_adapter_error",
      detail: error instanceof Error ? error.message : String(error)
    };
  }
};
