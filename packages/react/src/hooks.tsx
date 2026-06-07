import { useCallback, useEffect, useMemo, useState } from "react";
import type { BetterFeedbackApiError, CommentRecord, FeedbackItem } from "@betterfeedback/core";
import type {
  BetterFeedbackClient,
  BetterFeedbackClientOptions,
  BetterFeedbackCommentRequest,
  BetterFeedbackCreateRequest,
  BetterFeedbackVoteRequest
} from "./client";
import { createBetterFeedbackClient, sortFeedbackForDisplay } from "./client";

export type UseBetterFeedbackOptions = BetterFeedbackClientOptions & {
  client?: BetterFeedbackClient;
  autoLoad?: boolean;
};

export type UseBetterFeedbackState = {
  feedback: FeedbackItem[];
  loading: boolean;
  submitting: boolean;
  error: BetterFeedbackApiError | null;
  commentsByFeedbackId: Record<string, CommentRecord[]>;
  refresh(): Promise<void>;
  submit(input: BetterFeedbackCreateRequest): Promise<boolean>;
  vote(input: BetterFeedbackVoteRequest): Promise<boolean>;
  loadComments(feedbackId: string): Promise<void>;
  comment(input: BetterFeedbackCommentRequest): Promise<boolean>;
};

export const useBetterFeedback = (options: UseBetterFeedbackOptions = {}): UseBetterFeedbackState => {
  const client = useMemo(
    () => options.client ?? createBetterFeedbackClient(options),
    [options.client, options.endpoint, options.fetch]
  );
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(Boolean(options.autoLoad ?? true));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BetterFeedbackApiError | null>(null);
  const [commentsByFeedbackId, setCommentsByFeedbackId] = useState<Record<string, CommentRecord[]>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    const result = await client.list();

    if (result.ok) {
      const sorted = sortFeedbackForDisplay(result.data.feedback);
      setFeedback(sorted);

      const nextComments: Record<string, CommentRecord[]> = {};
      await Promise.all(
        sorted.map(async (item) => {
          const comments = await client.listComments(item.id);

          if (comments.ok) {
            nextComments[item.id] = comments.data.comments;
          }
        })
      );
      setCommentsByFeedbackId(nextComments);
      setError(null);
    } else {
      setError(result);
    }

    setLoading(false);
  }, [client]);

  const submit = useCallback(
    async (input: BetterFeedbackCreateRequest) => {
      setSubmitting(true);
      const result = await client.create(input);
      setSubmitting(false);

      if (!result.ok) {
        setError(result);
        return false;
      }

      setError(null);
      await refresh();
      return true;
    },
    [client, refresh]
  );

  const vote = useCallback(
    async (input: BetterFeedbackVoteRequest) => {
      const result = await client.vote(input);

      if (!result.ok) {
        setError(result);
        return false;
      }

      setFeedback((current) =>
        sortFeedbackForDisplay(
          current.map((item) => (item.id === result.data.feedback.id ? result.data.feedback : item))
        )
      );
      setError(null);
      return true;
    },
    [client]
  );

  const loadComments = useCallback(
    async (feedbackId: string) => {
      const result = await client.listComments(feedbackId);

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

  useEffect(() => {
    if (options.autoLoad ?? true) {
      void refresh();
    }
  }, [options.autoLoad, refresh]);

  return {
    feedback,
    loading,
    submitting,
    error,
    commentsByFeedbackId,
    refresh,
    submit,
    vote,
    loadComments,
    comment
  };
};
