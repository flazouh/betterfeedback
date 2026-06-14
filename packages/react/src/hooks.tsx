import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AttachmentRecord,
  BetterFeedbackApiError,
  Board,
  CommentRecord,
  FeedbackItem,
  Status,
  VoteRecord
} from "@betterfeedback/core";
import type {
  BetterFeedbackAttachmentRequest,
  BetterFeedbackClient,
  BetterFeedbackClientOptions,
  BetterFeedbackCommentModerationRequest,
  BetterFeedbackCommentRequest,
  BetterFeedbackCreateRequest,
  BetterFeedbackDuplicateRequest,
  BetterFeedbackMergeRequest,
  BetterFeedbackModerationRequest,
  BetterFeedbackNotificationPreferenceRequest,
  BetterFeedbackStatusRequest,
  BetterFeedbackTriageRequest,
  BetterFeedbackVoteRequest
} from "./client";
import { createBetterFeedbackClient, sortFeedbackForDisplay } from "./client";

export type UseBetterFeedbackOptions = BetterFeedbackClientOptions & {
  client?: BetterFeedbackClient;
  autoLoad?: boolean;
  moderation?: boolean;
  boardSlug?: string;
};

export type UseBetterFeedbackState = {
  feedback: FeedbackItem[];
  boards: Board[];
  statuses: Status[];
  currentBoard: Board | null;
  loading: boolean;
  submitting: boolean;
  error: BetterFeedbackApiError | null;
  commentsByFeedbackId: Record<string, CommentRecord[]>;
  attachmentsByFeedbackId: Record<string, AttachmentRecord[]>;
  votesByFeedbackId: Record<string, VoteRecord[]>;
  refresh(): Promise<void>;
  loadBoards(): Promise<void>;
  loadBoard(boardSlug: string): Promise<Board | null>;
  submit(input: BetterFeedbackCreateRequest): Promise<boolean>;
  vote(input: BetterFeedbackVoteRequest): Promise<boolean>;
  changeStatus(input: BetterFeedbackStatusRequest): Promise<boolean>;
  moderate(input: BetterFeedbackModerationRequest): Promise<boolean>;
  updateTriage(input: BetterFeedbackTriageRequest): Promise<boolean>;
  markDuplicate(input: BetterFeedbackDuplicateRequest): Promise<boolean>;
  merge(input: BetterFeedbackMergeRequest): Promise<boolean>;
  setNotificationPreference(input: BetterFeedbackNotificationPreferenceRequest): Promise<boolean>;
  loadComments(feedbackId: string): Promise<void>;
  comment(input: BetterFeedbackCommentRequest): Promise<boolean>;
  moderateComment(input: BetterFeedbackCommentModerationRequest): Promise<boolean>;
  loadAttachments(feedbackId: string): Promise<void>;
  createAttachment(input: BetterFeedbackAttachmentRequest): Promise<boolean>;
  getAttachmentAccess(attachmentId: string): Promise<AttachmentRecord | null>;
  deleteAttachment(attachmentId: string): Promise<boolean>;
};

export const useBetterFeedback = (options: UseBetterFeedbackOptions = {}): UseBetterFeedbackState => {
  const client = useMemo(
    () => options.client ?? createBetterFeedbackClient(options),
    [options.client, options.endpoint, options.fetch]
  );
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [currentBoard, setCurrentBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(Boolean(options.autoLoad ?? true));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BetterFeedbackApiError | null>(null);
  const [commentsByFeedbackId, setCommentsByFeedbackId] = useState<Record<string, CommentRecord[]>>({});
  const [attachmentsByFeedbackId, setAttachmentsByFeedbackId] = useState<Record<string, AttachmentRecord[]>>({});
  const [votesByFeedbackId, setVotesByFeedbackId] = useState<Record<string, VoteRecord[]>>({});
  const refreshRequestId = useRef(0);

  const loadBoards = useCallback(async () => {
    const result = await client.listBoards();

    if (result.ok) {
      setBoards(result.data.boards);
      setError(null);
      return;
    }

    setError(result);
  }, [client]);

  const loadBoard = useCallback(
    async (boardSlug: string) => {
      const result = await client.getBoard(boardSlug);

      if (!result.ok) {
        setError(result);
        return null;
      }

      setCurrentBoard(result.data.board);
      setError(null);
      return result.data.board;
    },
    [client]
  );

  const refresh = useCallback(async () => {
    const requestId = refreshRequestId.current + 1;
    refreshRequestId.current = requestId;
    const isLatestRequest = () => refreshRequestId.current === requestId;

    setLoading(true);
    const listOptions = {
      ...(options.boardSlug ? { boardSlug: options.boardSlug } : {}),
      ...(options.moderation ? { moderation: true } : {})
    };
    const [feedbackResult, boardsResult, boardResult] = await Promise.all([
      client.list(Object.keys(listOptions).length > 0 ? listOptions : undefined),
      client.listBoards(),
      options.boardSlug ? client.getBoard(options.boardSlug) : Promise.resolve(null)
    ]);

    if (!isLatestRequest()) {
      return;
    }

    const sortedFeedback = feedbackResult.ok ? sortFeedbackForDisplay(feedbackResult.data.feedback) : [];
    const nextComments: Record<string, CommentRecord[]> = {};
    const nextAttachments: Record<string, AttachmentRecord[]> = {};

    if (feedbackResult.ok) {
      await Promise.all(
        sortedFeedback.map(async (item) => {
          const [comments, attachments] = await Promise.all([
            client.listComments(item.id, options.moderation ? { moderation: true } : undefined),
            client.listAttachments(item.id)
          ]);

          if (comments.ok) {
            nextComments[item.id] = comments.data.comments;
          }

          if (attachments.ok) {
            nextAttachments[item.id] = attachments.data.attachments;
          }
        })
      );
    }

    if (!isLatestRequest()) {
      return;
    }

    if (boardsResult.ok) {
      setBoards(boardsResult.data.boards);
    }

    if (boardResult?.ok) {
      setCurrentBoard(boardResult.data.board);
    } else if (!options.boardSlug) {
      setCurrentBoard(null);
    }

    if (feedbackResult.ok) {
      setFeedback(sortedFeedback);
      setStatuses(feedbackResult.data.statuses ?? []);
      setVotesByFeedbackId(feedbackResult.data.votesByFeedbackId ?? {});
      setCommentsByFeedbackId(nextComments);
      setAttachmentsByFeedbackId(nextAttachments);
      setError(null);
    } else {
      setError(feedbackResult);
    }

    setLoading(false);
  }, [client, options.boardSlug, options.moderation]);

  const replaceFeedback = useCallback((nextFeedback: FeedbackItem) => {
    setFeedback((current) =>
      sortFeedbackForDisplay(
        current.map((item) => (item.id === nextFeedback.id ? nextFeedback : item))
      )
    );
  }, []);

  const submit = useCallback(
    async (input: BetterFeedbackCreateRequest) => {
      setSubmitting(true);
      const submitBoardSlug = input.boardSlug ?? options.boardSlug;
      const result = await client.create({
        ...input,
        ...(submitBoardSlug ? { boardSlug: submitBoardSlug } : {})
      });
      setSubmitting(false);

      if (!result.ok) {
        setError(result);
        return false;
      }

      setError(null);
      await refresh();
      return true;
    },
    [client, options.boardSlug, refresh]
  );

  const vote = useCallback(
    async (input: BetterFeedbackVoteRequest) => {
      const result = await client.vote(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      replaceFeedback(result.data.feedback);
      setError(null);
      return true;
    },
    [client, replaceFeedback]
  );

  const changeStatus = useCallback(
    async (input: BetterFeedbackStatusRequest) => {
      const result = await client.changeStatus(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      replaceFeedback(result.data.feedback);
      setError(null);
      return true;
    },
    [client, replaceFeedback]
  );

  const moderate = useCallback(
    async (input: BetterFeedbackModerationRequest) => {
      const result = await client.moderate(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      replaceFeedback(result.data.feedback);
      setError(null);
      return true;
    },
    [client, replaceFeedback]
  );

  const updateTriage = useCallback(
    async (input: BetterFeedbackTriageRequest) => {
      const result = await client.updateTriage(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      replaceFeedback(result.data.feedback);
      setError(null);
      return true;
    },
    [client, replaceFeedback]
  );

  const markDuplicate = useCallback(
    async (input: BetterFeedbackDuplicateRequest) => {
      const result = await client.markDuplicate(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      replaceFeedback(result.data.feedback);
      setError(null);
      return true;
    },
    [client, replaceFeedback]
  );

  const merge = useCallback(
    async (input: BetterFeedbackMergeRequest) => {
      const result = await client.merge(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      replaceFeedback(result.data.feedback);
      setError(null);
      return true;
    },
    [client, replaceFeedback]
  );

  const setNotificationPreference = useCallback(
    async (input: BetterFeedbackNotificationPreferenceRequest) => {
      const result = await client.setNotificationPreference(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      setError(null);
      return true;
    },
    [client]
  );

  const loadComments = useCallback(
    async (feedbackId: string) => {
      const result = await client.listComments(feedbackId, options.moderation ? { moderation: true } : undefined);

      if (!result.ok) {
        setError(result);
        return;
      }

      setCommentsByFeedbackId((current) => ({
        ...current,
        [feedbackId]: result.data.comments
      }));
      setError(null);
    },
    [client]
  );

  const comment = useCallback(
    async (input: BetterFeedbackCommentRequest) => {
      const result = await client.comment(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      setCommentsByFeedbackId((current) => ({
        ...current,
        [input.feedbackId]: [...(current[input.feedbackId] ?? []), result.data.comment]
      }));
      setFeedback((current) =>
        current.map((item) =>
          item.id === input.feedbackId ? { ...item, commentCount: item.commentCount + 1 } : item
        )
      );
      setError(null);
      return true;
    },
    [client]
  );

  const moderateComment = useCallback(
    async (input: BetterFeedbackCommentModerationRequest) => {
      const result = await client.moderateComment(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      const comments = await client.listComments(
        result.data.comment.feedbackId,
        options.moderation ? { moderation: true } : undefined
      );

      if (comments.ok) {
        setCommentsByFeedbackId((current) => ({
          ...current,
          [result.data.comment.feedbackId]: comments.data.comments
        }));
        setFeedback((current) =>
          current.map((item) =>
            item.id === result.data.comment.feedbackId
              ? {
                  ...item,
                  commentCount: comments.data.comments.filter(
                    (comment: CommentRecord) => comment.visibility === "visible"
                  ).length
                }
              : item
          )
        );
      }

      setError(null);
      return true;
    },
    [client, options.moderation]
  );

  const loadAttachments = useCallback(
    async (feedbackId: string) => {
      const result = await client.listAttachments(feedbackId);

      if (!result.ok) {
        setError(result);
        return;
      }

      setAttachmentsByFeedbackId((current) => ({
        ...current,
        [feedbackId]: result.data.attachments
      }));
      setError(null);
    },
    [client]
  );

  const createAttachment = useCallback(
    async (input: BetterFeedbackAttachmentRequest) => {
      const result = await client.createAttachment(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      setAttachmentsByFeedbackId((current) => ({
        ...current,
        [input.feedbackId]: [...(current[input.feedbackId] ?? []), result.data.attachment]
      }));
      setError(null);
      return true;
    },
    [client]
  );

  const getAttachmentAccess = useCallback(
    async (attachmentId: string) => {
      const result = await client.getAttachmentAccess(attachmentId);

      if (!result.ok) {
        setError(result);
        return null;
      }

      setAttachmentsByFeedbackId((current) => {
        const next: Record<string, AttachmentRecord[]> = {};

        for (const [feedbackId, attachments] of Object.entries(current)) {
          next[feedbackId] = attachments.map((attachment) =>
            attachment.id === result.data.attachment.id ? result.data.attachment : attachment
          );
        }

        return next;
      });
      setError(null);
      return result.data.attachment;
    },
    [client]
  );

  const deleteAttachment = useCallback(
    async (attachmentId: string) => {
      const result = await client.deleteAttachment(attachmentId);

      if (!result.ok) {
        setError(result);
        return false;
      }

      setAttachmentsByFeedbackId((current) => {
        const next: Record<string, AttachmentRecord[]> = {};

        for (const [feedbackId, attachments] of Object.entries(current)) {
          next[feedbackId] = attachments.filter((attachment) => attachment.id !== attachmentId);
        }

        return next;
      });
      setError(null);
      return true;
    },
    [client]
  );

  useEffect(() => {
    if (options.autoLoad ?? true) {
      void refresh();
    }
  }, [options.autoLoad, refresh]);

  return {
    feedback,
    boards,
    statuses,
    currentBoard,
    loading,
    submitting,
    error,
    commentsByFeedbackId,
    attachmentsByFeedbackId,
    votesByFeedbackId,
    refresh,
    loadBoards,
    loadBoard,
    submit,
    vote,
    changeStatus,
    moderate,
    updateTriage,
    markDuplicate,
    merge,
    setNotificationPreference,
    loadComments,
    comment,
    moderateComment,
    loadAttachments,
    createAttachment,
    getAttachmentAccess,
    deleteAttachment
  };
};
