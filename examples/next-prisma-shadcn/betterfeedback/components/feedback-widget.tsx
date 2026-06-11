"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  formatFeedbackError,
  formatFeedbackVisibility,
  formatVotePresentation,
  getFeedbackSubmitState,
  useBetterFeedback
} from "@betterfeedback/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type BetterFeedbackWidgetProps = {
  endpoint?: string;
  defaultBoardSlug?: string;
};

export const BetterFeedbackWidget = ({
  endpoint,
  defaultBoardSlug = "bug-reports"
}: BetterFeedbackWidgetProps) => {
  const [activeBoardSlug, setActiveBoardSlug] = useState(defaultBoardSlug);
  const state = useBetterFeedback({
    ...(endpoint ? { endpoint } : {}),
    boardSlug: activeBoardSlug
  });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [commentBodies, setCommentBodies] = useState<Record<string, string>>({});
  const [emailPreferences, setEmailPreferences] = useState<Record<string, boolean>>({});
  const [savingPreferences, setSavingPreferences] = useState<Record<string, boolean>>({});
  const [savingAttachments, setSavingAttachments] = useState<Record<string, boolean>>({});
  const statusLabels = useMemo(
    () => Object.fromEntries(state.statuses.map((status) => [status.id, status.name])),
    [state.statuses]
  );
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const submitState = getFeedbackSubmitState({ submitting: state.submitting, error: state.error });
  const activeBoard = state.currentBoard ?? state.boards.find((board) => board.slug === activeBoardSlug);

  useEffect(() => {
    if (state.boards.length > 0 && !state.boards.some((board) => board.slug === activeBoardSlug)) {
      setActiveBoardSlug(state.boards[0]!.slug);
    }
  }, [activeBoardSlug, state.boards]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const ok = await state.submit({
      boardSlug: activeBoardSlug,
      title,
      ...(description.trim() ? { description: description.trim() } : {})
    });

    if (ok) {
      setTitle("");
      setDescription("");
    }
  };

  const onCommentSubmit = async (event: FormEvent<HTMLFormElement>, feedbackId: string) => {
    event.preventDefault();
    const body = commentBodies[feedbackId]?.trim();

    if (!body) {
      return;
    }

    const ok = await state.comment({ feedbackId, body });

    if (ok) {
      setCommentBodies((current) => ({ ...current, [feedbackId]: "" }));
    }
  };

  const onPreferenceToggle = async (feedbackId: string, enabled: boolean) => {
    setSavingPreferences((current) => ({ ...current, [feedbackId]: true }));
    const ok = await state.setNotificationPreference({
      feedbackId,
      channel: "email",
      enabled
    });
    setSavingPreferences((current) => ({ ...current, [feedbackId]: false }));

    if (ok) {
      setEmailPreferences((current) => ({ ...current, [feedbackId]: enabled }));
    }
  };

  const onAttachmentSelected = async (event: ChangeEvent<HTMLInputElement>, feedbackId: string) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file) {
      return;
    }

    setSavingAttachments((current) => ({ ...current, [feedbackId]: true }));
    await state.createAttachment({
      feedbackId,
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      byteSize: file.size
    });
    setSavingAttachments((current) => ({ ...current, [feedbackId]: false }));
  };

  const onAttachmentAccess = async (attachmentId: string) => {
    await state.getAttachmentAccess(attachmentId);
  };

  return (
    <Card className="feedback-widget">
      <section aria-labelledby="feedback-title" className="feedback-widget__section">
        <CardHeader>
          <div>
            <CardTitle id="feedback-title" role="heading" aria-level={2}>
              {activeBoard?.name ?? "Feedback"}
            </CardTitle>
            <CardDescription>{activeBoard?.description ?? "Share bugs, ideas, and product requests."}</CardDescription>
          </div>
        </CardHeader>

        <CardContent className="feedback-widget__content">
          {state.boards.length > 1 ? (
            <div className="feedback-widget__board-switcher" role="tablist" aria-label="Feedback board">
              {state.boards.map((board) => (
                <Button
                  key={board.id}
                  type="button"
                  variant={board.slug === activeBoardSlug ? "default" : "secondary"}
                  size="sm"
                  role="tab"
                  aria-selected={board.slug === activeBoardSlug}
                  onClick={() => setActiveBoardSlug(board.slug)}
                >
                  {board.name}
                </Button>
              ))}
            </div>
          ) : null}

          <form className="feedback-widget__form" onSubmit={onSubmit}>
            <input
              aria-label="Feedback title"
              required
              minLength={1}
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
              placeholder="Short title"
            />
            <textarea
              aria-label="Feedback description"
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
              placeholder="What happened, or what should improve?"
            />
            <Button type="submit" disabled={submitState.disabled}>
              {submitState.label}
            </Button>
          </form>

          {errorDisplay ? (
            <p className="feedback-widget__error" role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {state.loading ? <p className="feedback-widget__muted">Loading feedback...</p> : null}

          {!state.loading && state.feedback.length === 0 ? (
            <p className="feedback-widget__muted">No feedback yet.</p>
          ) : null}

          {state.feedback.length > 0 ? (
            <ul className="feedback-widget__list">
              {state.feedback.map((item) => {
                const voteDisplay = formatVotePresentation(
                  item,
                  state.currentBoard ?? state.boards.find((candidate) => candidate.id === item.boardId)
                );
                const visibilityDisplay = formatFeedbackVisibility(
                  item,
                  state.currentBoard ?? state.boards.find((candidate) => candidate.id === item.boardId)
                );

                return (
                <li className="feedback-widget__item" key={item.id}>
                  <div className="feedback-widget__score">
                    {voteDisplay.canUpvote ? (
                      <Button
                        type="button"
                        variant={item.currentUserVote === 1 ? "default" : "secondary"}
                        size="icon-xs"
                        aria-label={`Upvote ${item.title}`}
                        aria-pressed={item.currentUserVote === 1}
                        onClick={() => void state.vote({ feedbackId: item.id, value: 1 })}
                      >
                        +
                      </Button>
                    ) : null}
                    <span aria-label={voteDisplay.ariaLabel}>
                      {voteDisplay.value}
                      <span className="feedback-widget__score-label">{voteDisplay.label}</span>
                    </span>
                    {voteDisplay.canDownvote ? (
                      <Button
                        type="button"
                        variant={item.currentUserVote === -1 ? "default" : "secondary"}
                        size="icon-xs"
                        aria-label={`Downvote ${item.title}`}
                        aria-pressed={item.currentUserVote === -1}
                        onClick={() => void state.vote({ feedbackId: item.id, value: -1 })}
                      >
                        -
                      </Button>
                    ) : null}
                    {voteDisplay.canClearVote ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="feedback-widget__clear-vote"
                        aria-label={`Clear vote for ${item.title}`}
                        onClick={() => void state.vote({ feedbackId: item.id, value: null })}
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>
                  <div className="feedback-widget__item-body">
                    <div className="feedback-widget__item-heading">
                      <h3>{item.title}</h3>
                      <span>{statusLabels[item.statusId] ?? item.statusId}</span>
                    </div>
                    {item.description ? <p>{item.description}</p> : null}
                    <div className="feedback-widget__meta">
                      <span>{item.author?.displayName ?? "Anonymous"}</span>
                      <span>{visibilityDisplay.label}</span>
                      <span>{item.commentCount} comments</span>
                      {item.lockedAt ? <span>Locked</span> : null}
                    </div>

                    <div className="feedback-widget__toolbar">
                      <Button
                        type="button"
                        variant={emailPreferences[item.id] === false ? "secondary" : "outline"}
                        size="sm"
                        aria-pressed={emailPreferences[item.id] === false}
                        aria-label={
                          emailPreferences[item.id] === false
                            ? `Resume email updates for ${item.title}`
                            : `Mute email updates for ${item.title}`
                        }
                        disabled={savingPreferences[item.id] === true}
                        onClick={() => void onPreferenceToggle(item.id, emailPreferences[item.id] === false)}
                      >
                        {savingPreferences[item.id] === true
                          ? "Saving..."
                          : emailPreferences[item.id] === false
                          ? "Email muted"
                          : "Email updates"}
                      </Button>
                      <label className="feedback-widget__attachment-button">
                        {savingAttachments[item.id] === true ? "Preparing..." : "Attach file"}
                        <input
                          aria-label={`Attach file to ${item.title}`}
                          type="file"
                          disabled={savingAttachments[item.id] === true}
                          onChange={(event) => void onAttachmentSelected(event, item.id)}
                        />
                      </label>
                    </div>

                    {(state.attachmentsByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div className="feedback-widget__attachments" aria-label={`Attachments for ${item.title}`}>
                        {(state.attachmentsByFeedbackId[item.id] ?? []).map((attachment) => (
                          <div className="feedback-widget__attachment" key={attachment.id}>
                            <span>
                              {attachment.fileName} · {Math.ceil(attachment.byteSize / 1024)} KB
                            </span>
                            {attachment.uploadUrl ? (
                              <a href={attachment.uploadUrl} target="_blank" rel="noreferrer">
                                Upload
                              </a>
                            ) : null}
                            {attachment.accessUrl ? (
                              <a href={attachment.accessUrl} target="_blank" rel="noreferrer">
                                Open
                              </a>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                aria-label={`Get access to ${attachment.fileName}`}
                                onClick={() => void onAttachmentAccess(attachment.id)}
                              >
                                Get access
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <div className="feedback-widget__comments" aria-label={`Comments for ${item.title}`}>
                      {(state.commentsByFeedbackId[item.id] ?? []).map((comment) => (
                        <p className="feedback-widget__comment" key={comment.id}>
                          <span>{comment.body}</span>
                          <span>{comment.author?.displayName ?? "Anonymous"}</span>
                        </p>
                      ))}
                    </div>

                    {item.lockedAt ? (
                      <p className="feedback-widget__muted">Comments are locked.</p>
                    ) : (
                      <form
                        className="feedback-widget__comment-form"
                        aria-label={`Comment on ${item.title}`}
                        onSubmit={(event) => void onCommentSubmit(event, item.id)}
                      >
                        <input
                          aria-label={`Comment for ${item.title}`}
                          value={commentBodies[item.id] ?? ""}
                          onChange={(event) => {
                            const value = event.currentTarget.value;
                            setCommentBodies((current) => ({ ...current, [item.id]: value }));
                          }}
                          placeholder="Add a comment"
                        />
                        <Button type="submit" variant="secondary" size="sm">
                          Comment
                        </Button>
                      </form>
                    )}
                  </div>
                </li>
                );
              })}
            </ul>
          ) : null}
        </CardContent>
      </section>
    </Card>
  );
};
