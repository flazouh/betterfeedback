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
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import styles from "./feedback-widget.module.css";

export type BetterFeedbackWidgetProps = {
  endpoint?: string;
  defaultBoardSlug?: string;
};

export const BetterFeedbackWidget = ({ endpoint, defaultBoardSlug = "bug-reports" }: BetterFeedbackWidgetProps) => {
  const [activeBoardSlug, setActiveBoardSlug] = useState(defaultBoardSlug);
  const state = useBetterFeedback({
    ...(endpoint ? { endpoint } : {}),
    boardSlug: activeBoardSlug
  });
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [commentBodies, setCommentBodies] = useState<Record<string, string>>({});
  const [boardEmailEnabled, setBoardEmailEnabled] = useState(true);
  const [savingBoardPreference, setSavingBoardPreference] = useState(false);
  const [emailPreferences, setEmailPreferences] = useState<Record<string, boolean>>({});
  const [savingPreferences, setSavingPreferences] = useState<Record<string, boolean>>({});
  const [savingAttachments, setSavingAttachments] = useState<Record<string, boolean>>({});
  const [attachmentErrors, setAttachmentErrors] = useState<Record<string, string>>({});
  const statusById = useMemo(
    () => Object.fromEntries(state.statuses.map((status) => [status.id, status])),
    [state.statuses]
  );
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const submitState = getFeedbackSubmitState({ submitting: state.submitting, error: state.error });
  const currentBoardMatches = state.currentBoard?.slug === activeBoardSlug;
  const activeBoard = currentBoardMatches ? state.currentBoard : state.boards.find((board) => board.slug === activeBoardSlug);
  const showBoardContent = !state.loading && currentBoardMatches;
  const boardIsResolving = state.loading || (!errorDisplay && !currentBoardMatches);

  useEffect(() => {
    if (state.boards.length > 0 && !state.boards.some((board) => board.slug === activeBoardSlug)) {
      setActiveBoardSlug(state.boards[0]!.slug);
    }
  }, [activeBoardSlug, state.boards]);

  useEffect(() => {
    setTitle("");
    setDescription("");
    setBoardEmailEnabled(true);
  }, [activeBoardSlug]);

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

  const onBoardPreferenceToggle = async (enabled: boolean) => {
    if (!currentBoardMatches) {
      return;
    }

    setSavingBoardPreference(true);
    const ok = await state.setNotificationPreference({
      boardSlug: activeBoardSlug,
      channel: "email",
      enabled
    });
    setSavingBoardPreference(false);

    if (ok) {
      setBoardEmailEnabled(enabled);
    }
  };

  const onAttachmentSelected = async (event: ChangeEvent<HTMLInputElement>, feedbackId: string) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file) {
      return;
    }

    setSavingAttachments((current) => ({ ...current, [feedbackId]: true }));
    const ok = await state.createAttachment({
      feedbackId,
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      byteSize: file.size
    });
    setSavingAttachments((current) => ({ ...current, [feedbackId]: false }));

    setAttachmentErrors((current) => ({
      ...current,
      [feedbackId]: ok ? "" : "Attachment upload was not prepared. Check the file type, size, and storage setup."
    }));
  };

  const onAttachmentAccess = async (attachmentId: string) => {
    await state.getAttachmentAccess(attachmentId);
  };

  return (
    <Card className={styles.widget}>
      <section aria-labelledby="betterfeedback-title" className={styles.section}>
        <CardHeader>
          <div>
            <CardTitle id="betterfeedback-title" role="heading" aria-level={2}>
              {activeBoard?.name ?? "Feedback"}
            </CardTitle>
            <CardDescription>
              {activeBoard?.description ?? "Share bugs, ideas, and product requests."}
            </CardDescription>
          </div>
          {currentBoardMatches ? (
            <Button
              type="button"
              variant={boardEmailEnabled ? "outline" : "secondary"}
              size="sm"
              aria-pressed={!boardEmailEnabled}
              aria-label={boardEmailEnabled ? "Mute board email updates" : "Resume board email updates"}
              disabled={savingBoardPreference}
              onClick={() => void onBoardPreferenceToggle(!boardEmailEnabled)}
            >
              {savingBoardPreference ? "Saving..." : boardEmailEnabled ? "Board email updates" : "Board email muted"}
            </Button>
          ) : null}
        </CardHeader>

        <CardContent className={styles.content}>
          {state.boards.length > 1 ? (
            <div className={styles.boardSwitcher} role="tablist" aria-label="Feedback board">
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

          <form className={styles.form} onSubmit={onSubmit}>
            <Input
              className={styles.field}
              aria-label="Feedback title"
              required
              minLength={1}
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
              placeholder="Short title"
            />
            <Textarea
              className={[styles.field, styles.textarea].join(" ")}
              aria-label="Feedback description"
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
              placeholder="What happened, or what should improve?"
            />
            <Button type="submit" disabled={submitState.disabled || !currentBoardMatches}>
              {submitState.label}
            </Button>
          </form>

          {errorDisplay ? (
            <p className={styles.error} role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {boardIsResolving ? <p className={styles.muted}>Loading feedback...</p> : null}

          {showBoardContent && state.feedback.length === 0 ? <p className={styles.muted}>No feedback yet.</p> : null}

          {showBoardContent && state.feedback.length > 0 ? (
            <ul className={styles.list}>
              {state.feedback.map((item) => {
                const boardForItem = state.currentBoard ?? state.boards.find((candidate) => candidate.id === item.boardId);
                const status = statusById[item.statusId];
                const voteDisplay = formatVotePresentation(item, boardForItem);
                const visibilityDisplay = formatFeedbackVisibility(item, boardForItem);
                const commentsEnabled = boardForItem?.commentsEnabled !== false;

                return (
                <li className={styles.item} key={item.id}>
                  <div className={styles.score}>
                    {voteDisplay.canUpvote ? (
                      <Button
                        type="button"
                        variant={item.currentUserVote === 1 ? "default" : "secondary"}
                        size="sm"
                        aria-label={"Upvote " + item.title}
                        aria-pressed={item.currentUserVote === 1}
                        onClick={() => void state.vote({ feedbackId: item.id, value: 1 })}
                      >
                        +
                      </Button>
                    ) : null}
                    <span className={styles.voteValue} aria-label={voteDisplay.ariaLabel}>
                      {voteDisplay.value}
                      <span className={styles.voteLabel}>{voteDisplay.label}</span>
                    </span>
                    {voteDisplay.canDownvote ? (
                      <Button
                        type="button"
                        variant={item.currentUserVote === -1 ? "default" : "secondary"}
                        size="sm"
                        aria-label={"Downvote " + item.title}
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
                        size="sm"
                        className={styles.clearVote}
                        aria-label={"Clear vote for " + item.title}
                        onClick={() => void state.vote({ feedbackId: item.id, value: null })}
                      >
                        Clear
                      </Button>
                    ) : null}
                    {!voteDisplay.canUpvote && !voteDisplay.canDownvote ? (
                      <span className={styles.disabledVoteLabel} aria-label={"Voting disabled for " + item.title}>
                        Voting disabled
                      </span>
                    ) : null}
                  </div>

                  <div className={styles.itemBody}>
                    <div className={styles.itemHeading}>
                      <h3>{item.title}</h3>
                      <span
                        className={styles.status}
                        style={status?.color ? { borderColor: status.color, color: status.color } : undefined}
                      >
                        {status?.icon ? status.icon + " " : ""}
                        {status?.name ?? item.statusId}
                      </span>
                    </div>
                    {item.description ? <p className={styles.description}>{item.description}</p> : null}
                    <div className={styles.meta}>
                      <span>{item.author?.displayName ?? "Anonymous"}</span>
                      <span>{visibilityDisplay.label}</span>
                      <span>{item.commentCount} comments</span>
                      {item.lockedAt ? <span>Locked</span> : null}
                    </div>

                    <div className={styles.itemToolbar}>
                      <Button
                        type="button"
                        variant={emailPreferences[item.id] === false ? "secondary" : "outline"}
                        size="sm"
                        aria-pressed={emailPreferences[item.id] === false}
                        aria-label={
                          emailPreferences[item.id] === false
                            ? "Resume email updates for " + item.title
                            : "Mute email updates for " + item.title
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
                      <label className={styles.attachmentButton}>
                        {savingAttachments[item.id] === true ? "Preparing..." : "Attach file"}
                        <input
                          aria-label={"Attach file to " + item.title}
                          type="file"
                          disabled={savingAttachments[item.id] === true}
                          onChange={(event) => void onAttachmentSelected(event, item.id)}
                        />
                      </label>
                    </div>

                    {attachmentErrors[item.id] ? (
                      <p className={styles.attachmentError} role="alert">
                        {attachmentErrors[item.id]}
                      </p>
                    ) : null}

                    {(state.attachmentsByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div className={styles.attachments} aria-label={"Attachments for " + item.title}>
                        {(state.attachmentsByFeedbackId[item.id] ?? []).map((attachment) => (
                          <div className={styles.attachment} key={attachment.id}>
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
                                size="sm"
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

                    <div className={styles.comments} aria-label={"Comments for " + item.title}>
                      {(state.commentsByFeedbackId[item.id] ?? []).map((comment) => (
                        <p className={styles.comment} key={comment.id}>
                          <span>{comment.body}</span>
                          <span>{comment.author?.displayName ?? "Anonymous"}</span>
                        </p>
                      ))}
                    </div>

                    {!commentsEnabled ? (
                      <p className={styles.muted}>Comments are disabled.</p>
                    ) : item.lockedAt ? (
                      <p className={styles.muted}>Comments are locked.</p>
                    ) : (
                      <form
                        className={styles.commentForm}
                        aria-label={"Comment on " + item.title}
                        onSubmit={(event) => void onCommentSubmit(event, item.id)}
                      >
                        <Input
                          className={styles.field}
                          aria-label={"Comment for " + item.title}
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
