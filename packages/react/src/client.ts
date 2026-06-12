import type {
  BetterFeedbackApiError,
  BetterFeedbackApiResponse,
  Board,
  BoardListPayload,
  BoardPayload,
  FeedbackAttachmentPayload,
  FeedbackAttachmentsPayload,
  FeedbackCommentPayload,
  FeedbackCommentsPayload,
  FeedbackCreatePayload,
  FeedbackItem,
  FeedbackListPayload,
  FeedbackModerationPayload,
  MergeDataPolicy,
  MergeSourceState,
  ModerateCommentAction,
  ModerateFeedbackAction,
  NotificationPreferencePayload,
  FeedbackVotePayload,
  UserSnapshot,
  VotePresentation,
  VoteValue
} from "@betterfeedback/core";

export type BetterFeedbackFetch = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

export type BetterFeedbackClientOptions = {
  endpoint?: string;
  fetch?: BetterFeedbackFetch;
};

export type BetterFeedbackCreateRequest = {
  title: string;
  description?: string | null;
  boardSlug?: string;
};

export type BetterFeedbackVoteRequest = {
  feedbackId: string;
  value: VoteValue | null;
};

export type BetterFeedbackCommentRequest = {
  feedbackId: string;
  body: string;
};

export type BetterFeedbackCommentModerationRequest = {
  commentId: string;
  action: ModerateCommentAction;
};

export type BetterFeedbackAttachmentRequest = {
  feedbackId: string;
  fileName: string;
  contentType: string;
  byteSize: number;
};

export type BetterFeedbackStatusRequest = {
  feedbackId: string;
  statusId: string;
};

export type BetterFeedbackModerationRequest = {
  feedbackId: string;
  action: ModerateFeedbackAction;
};

export type BetterFeedbackTriageRequest = {
  feedbackId: string;
  priority?: number | null;
  metadata?: Record<string, unknown>;
};

export type BetterFeedbackDuplicateRequest = {
  feedbackId: string;
  duplicateOfId: string;
};

export type BetterFeedbackMergeRequest = {
  feedbackId: string;
  targetFeedbackId: string;
  sourceState?: MergeSourceState;
  votes?: MergeDataPolicy;
  comments?: MergeDataPolicy;
  attachments?: MergeDataPolicy;
};

export type BetterFeedbackNotificationPreferenceTargetRequest =
  | {
      boardSlug: string;
      feedbackId?: undefined;
    }
  | {
      feedbackId: string;
      boardSlug?: string;
    };

export type BetterFeedbackNotificationPreferenceRequest = BetterFeedbackNotificationPreferenceTargetRequest & {
  channel: "email";
  enabled: boolean;
};

export type BetterFeedbackClient = {
  listBoards(): Promise<BetterFeedbackApiResponse<BoardListPayload>>;
  getBoard(boardSlug: string): Promise<BetterFeedbackApiResponse<BoardPayload>>;
  list(options?: { boardSlug?: string; moderation?: boolean }): Promise<BetterFeedbackApiResponse<FeedbackListPayload>>;
  create(input: BetterFeedbackCreateRequest): Promise<BetterFeedbackApiResponse<FeedbackCreatePayload>>;
  vote(input: BetterFeedbackVoteRequest): Promise<BetterFeedbackApiResponse<FeedbackVotePayload>>;
  changeStatus(input: BetterFeedbackStatusRequest): Promise<BetterFeedbackApiResponse<FeedbackModerationPayload>>;
  moderate(input: BetterFeedbackModerationRequest): Promise<BetterFeedbackApiResponse<FeedbackModerationPayload>>;
  updateTriage(input: BetterFeedbackTriageRequest): Promise<BetterFeedbackApiResponse<FeedbackModerationPayload>>;
  markDuplicate(input: BetterFeedbackDuplicateRequest): Promise<BetterFeedbackApiResponse<FeedbackModerationPayload>>;
  merge(input: BetterFeedbackMergeRequest): Promise<BetterFeedbackApiResponse<FeedbackModerationPayload>>;
  setNotificationPreference(
    input: BetterFeedbackNotificationPreferenceRequest
  ): Promise<BetterFeedbackApiResponse<NotificationPreferencePayload>>;
  listComments(
    feedbackId: string,
    options?: { moderation?: boolean }
  ): Promise<BetterFeedbackApiResponse<FeedbackCommentsPayload>>;
  comment(input: BetterFeedbackCommentRequest): Promise<BetterFeedbackApiResponse<FeedbackCommentPayload>>;
  moderateComment(input: BetterFeedbackCommentModerationRequest): Promise<BetterFeedbackApiResponse<FeedbackCommentPayload>>;
  createAttachment(input: BetterFeedbackAttachmentRequest): Promise<BetterFeedbackApiResponse<FeedbackAttachmentPayload>>;
  listAttachments(feedbackId: string): Promise<BetterFeedbackApiResponse<FeedbackAttachmentsPayload>>;
  getAttachmentAccess(attachmentId: string): Promise<BetterFeedbackApiResponse<FeedbackAttachmentPayload>>;
  deleteAttachment(attachmentId: string): Promise<BetterFeedbackApiResponse<FeedbackAttachmentPayload>>;
};

const invalidResponse = (detail: unknown): BetterFeedbackApiError => ({
  ok: false,
  state: "invalid_request",
  message: "BetterFeedback received an invalid API response.",
  detail
});

const parseJson = async <T>(response: Response): Promise<BetterFeedbackApiResponse<T>> => {
  try {
    return (await response.json()) as BetterFeedbackApiResponse<T>;
  } catch (error) {
    return invalidResponse(error instanceof Error ? error.message : String(error));
  }
};

export const createBetterFeedbackClient = (
  options: BetterFeedbackClientOptions = {}
): BetterFeedbackClient => {
  const endpoint = options.endpoint ?? "/api/betterfeedback/feedback";
  const fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);

  return {
    async listBoards() {
      return parseJson<BoardListPayload>(
        await fetcher(`${endpoint}?boards=1`, {
          method: "GET",
          headers: { accept: "application/json" }
        })
      );
    },

    async getBoard(boardSlug) {
      const url = `${endpoint}?boardSlug=${encodeURIComponent(boardSlug)}`;
      return parseJson<BoardPayload>(
        await fetcher(url, {
          method: "GET",
          headers: { accept: "application/json" }
        })
      );
    },

    async list(listOptions) {
      const params = new URLSearchParams();

      if (listOptions?.boardSlug) {
        params.set("boardSlug", listOptions.boardSlug);
        params.set("feedback", "1");
      }

      if (listOptions?.moderation) {
        params.set("moderation", "1");
      }

      const query = params.toString();
      const url = query ? `${endpoint}?${query}` : endpoint;
      return parseJson<FeedbackListPayload>(
        await fetcher(url, {
          method: "GET",
          headers: { accept: "application/json" }
        })
      );
    },

    async create(input) {
      return parseJson<FeedbackCreatePayload>(
        await fetcher(endpoint, {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async vote(input) {
      return parseJson<FeedbackVotePayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async changeStatus(input) {
      return parseJson<FeedbackModerationPayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async moderate(input) {
      return parseJson<FeedbackModerationPayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async updateTriage(input) {
      return parseJson<FeedbackModerationPayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify({
            triage: true,
            ...input
          })
        })
      );
    },

    async markDuplicate(input) {
      return parseJson<FeedbackModerationPayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async merge(input) {
      return parseJson<FeedbackModerationPayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async setNotificationPreference(input) {
      return parseJson<NotificationPreferencePayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify({
            notificationPreference: true,
            ...input
          })
        })
      );
    },

    async listComments(feedbackId, commentOptions) {
      const params = new URLSearchParams({ feedbackId });

      if (commentOptions?.moderation) {
        params.set("moderation", "1");
      }

      const url = `${endpoint}?${params.toString()}`;
      return parseJson<FeedbackCommentsPayload>(
        await fetcher(url, {
          method: "GET",
          headers: { accept: "application/json" }
        })
      );
    },

    async comment(input) {
      return parseJson<FeedbackCommentPayload>(
        await fetcher(endpoint, {
          method: "PUT",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async moderateComment(input) {
      return parseJson<FeedbackCommentPayload>(
        await fetcher(endpoint, {
          method: "PATCH",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async createAttachment(input) {
      return parseJson<FeedbackAttachmentPayload>(
        await fetcher(endpoint, {
          method: "PUT",
          headers: {
            accept: "application/json",
            "content-type": "application/json"
          },
          body: JSON.stringify(input)
        })
      );
    },

    async listAttachments(feedbackId) {
      const url = `${endpoint}?feedbackId=${encodeURIComponent(feedbackId)}&attachments=1`;
      return parseJson<FeedbackAttachmentsPayload>(
        await fetcher(url, {
          method: "GET",
          headers: { accept: "application/json" }
        })
      );
    },

    async getAttachmentAccess(attachmentId) {
      const url = `${endpoint}?attachmentId=${encodeURIComponent(attachmentId)}`;
      return parseJson<FeedbackAttachmentPayload>(
        await fetcher(url, {
          method: "GET",
          headers: { accept: "application/json" }
        })
      );
    },

    async deleteAttachment(attachmentId) {
      const url = `${endpoint}?attachmentId=${encodeURIComponent(attachmentId)}`;
      return parseJson<FeedbackAttachmentPayload>(
        await fetcher(url, {
          method: "DELETE",
          headers: { accept: "application/json" }
        })
      );
    }
  };
};

export const sortFeedbackForDisplay = (feedback: readonly FeedbackItem[]): FeedbackItem[] =>
  [...feedback].sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score;
    return right.createdAt.localeCompare(left.createdAt);
  });

export type VotePresentationDisplay = {
  presentation: VotePresentation;
  value: string;
  label: string;
  ariaLabel: string;
  canUpvote: boolean;
  canDownvote: boolean;
  canClearVote: boolean;
};

export type FeedbackVisibilityDisplay = {
  value: FeedbackItem["visibility"];
  label: string;
  ariaLabel: string;
  isPendingModeration: boolean;
};

export type FeedbackErrorDisplay = {
  tone: "info" | "warning" | "danger";
  title: string;
  message: string;
  actionLabel?: string;
};

export type FeedbackSubmitState = {
  disabled: boolean;
  label: string;
  reason?: string;
};

export type MergePolicyOption = {
  value: MergeDataPolicy;
  label: string;
  description: string;
  disabled?: boolean;
};

export type AdminUserSnapshotDisplay = {
  primary: string;
  secondary?: string;
};

export const supportedMergePolicyOptions: readonly MergePolicyOption[] = [
  {
    value: "leave",
    label: "Leave in place",
    description: "Record the merge without moving or copying votes, comments, or attachments."
  },
  {
    value: "copy",
    label: "Copy into target",
    description: "Duplicate source votes, comments, or attachment metadata onto the target while leaving source data in place."
  },
  {
    value: "move",
    label: "Move into target",
    description: "Reassign source votes, comments, or attachment metadata onto the target."
  }
] as const;

const formatCustomerMetadata = (customer: Record<string, unknown>): string | undefined => {
  const entries = Object.entries(customer);

  if (entries.length === 0) {
    return undefined;
  }

  return entries
    .slice(0, 3)
    .map(([key, value]) => {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        return `${key}: ${String(value)}`;
      }

      return `${key}: ${JSON.stringify(value)}`;
    })
    .join(" | ");
};

export const formatAdminUserSnapshot = (
  snapshot: UserSnapshot | undefined,
  fallbackId: string
): AdminUserSnapshotDisplay => {
  const primary = snapshot?.displayName || snapshot?.email || fallbackId;
  const details = [
    snapshot?.email && snapshot.email !== primary ? snapshot.email : undefined,
    snapshot?.customer ? formatCustomerMetadata(snapshot.customer) : undefined
  ].filter((detail): detail is string => Boolean(detail));

  return {
    primary,
    ...(details.length > 0 ? { secondary: details.join(" | ") } : {})
  };
};

export const formatFeedbackError = (error: BetterFeedbackApiError): FeedbackErrorDisplay => {
  switch (error.state) {
    case "auth_required":
      return {
        tone: "info",
        title: "Sign in required",
        message: error.message,
        actionLabel: "Sign in"
      };
    case "permission_denied":
      return {
        tone: "warning",
        title: "Permission required",
        message: error.message,
        actionLabel: "Ask an admin"
      };
    case "scope_required":
      return {
        tone: "warning",
        title: "Workspace required",
        message: error.message,
        actionLabel: "Select workspace"
      };
    case "storage_required":
      return {
        tone: "warning",
        title: "Storage not configured",
        message: error.message,
        actionLabel: "Open storage setup"
      };
    case "rate_limited":
      return {
        tone: "warning",
        title: "Slow down",
        message: error.message
      };
    case "invalid_request":
      return {
        tone: "danger",
        title: "Invalid feedback request",
        message: error.message
      };
    default:
      return {
        tone: "danger",
        title: "Feedback unavailable",
        message: error.message
      };
  }
};

export const getFeedbackSubmitState = (input: {
  submitting: boolean;
  error?: BetterFeedbackApiError | null;
}): FeedbackSubmitState => {
  if (input.submitting) {
    return { disabled: true, label: "Sending...", reason: "submitting" };
  }

  switch (input.error?.state) {
    case "auth_required":
      return { disabled: true, label: "Sign in to send", reason: input.error.state };
    case "permission_denied":
      return { disabled: true, label: "Permission required", reason: input.error.state };
    case "scope_required":
      return { disabled: true, label: "Select a workspace", reason: input.error.state };
    case "board_not_found":
      return { disabled: true, label: "Board unavailable", reason: input.error.state };
    case "default_status_missing":
      return { disabled: true, label: "Setup incomplete", reason: input.error.state };
    case "server_error":
      return { disabled: true, label: "Try again later", reason: input.error.state };
    case "rate_limited":
      return { disabled: true, label: "Try again later", reason: input.error.state };
    default:
      return { disabled: false, label: "Send feedback" };
  }
};

export const formatFeedbackVisibility = (
  item: FeedbackItem,
  board?: Pick<Board, "submissionMode"> | null
): FeedbackVisibilityDisplay => {
  if (item.visibility === "hidden" && board?.submissionMode === "moderated_post") {
    return {
      value: item.visibility,
      label: "Pending moderation",
      ariaLabel: "Pending moderation",
      isPendingModeration: true
    };
  }

  if (item.visibility === "hidden") {
    return {
      value: item.visibility,
      label: "Hidden",
      ariaLabel: "Hidden feedback",
      isPendingModeration: false
    };
  }

  if (item.visibility === "deleted") {
    return {
      value: item.visibility,
      label: "Deleted",
      ariaLabel: "Deleted feedback",
      isPendingModeration: false
    };
  }

  return {
    value: item.visibility,
    label: "Visible",
    ariaLabel: "Visible feedback",
    isPendingModeration: false
  };
};

export const formatVotePresentation = (
  item: FeedbackItem,
  board?: Pick<Board, "votePresentation" | "votingMode"> | null
): VotePresentationDisplay => {
  const presentation = board?.votePresentation ?? "net_score";
  const votingMode = board?.votingMode ?? "upvote_downvote";
  const canUpvote = votingMode !== "disabled";
  const canDownvote = votingMode === "upvote_downvote";
  const canClearVote = canUpvote && item.currentUserVote !== null && item.currentUserVote !== undefined;

  if (presentation === "supporter_count") {
    const label = item.upvotes === 1 ? "supporter" : "supporters";
    return {
      presentation,
      value: String(item.upvotes),
      label,
      ariaLabel: `${item.upvotes} ${label}`,
      canUpvote,
      canDownvote,
      canClearVote
    };
  }

  if (presentation === "separate_counts") {
    return {
      presentation,
      value: `${item.upvotes}/${item.downvotes}`,
      label: "up / down",
      ariaLabel: `${item.upvotes} upvotes and ${item.downvotes} downvotes`,
      canUpvote,
      canDownvote,
      canClearVote
    };
  }

  if (presentation === "current_user_only") {
    const value = item.currentUserVote === 1 ? "Up" : item.currentUserVote === -1 ? "Down" : "None";
    const label = "your vote";
    return {
      presentation,
      value,
      label,
      ariaLabel: `Your vote: ${value.toLowerCase()}`,
      canUpvote,
      canDownvote,
      canClearVote
    };
  }

  return {
    presentation,
    value: String(item.score),
    label: "score",
    ariaLabel: `${item.score} score`,
    canUpvote,
    canDownvote,
    canClearVote
  };
};
