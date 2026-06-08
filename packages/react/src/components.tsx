import { useId, useState, type CSSProperties, type ChangeEvent, type FormEvent } from "react";
import type { BetterFeedbackClient } from "./client";
import {
  formatFeedbackError,
  formatFeedbackVisibility,
  formatVotePresentation,
  getFeedbackSubmitState
} from "./client";
import { useBetterFeedback } from "./hooks";

export type FeedbackWidgetProps = {
  client?: BetterFeedbackClient;
  endpoint?: string;
  title?: string;
  description?: string;
  boardSlug?: string;
  className?: string;
};

const styles = {
  root: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 12,
    padding: 24,
    maxWidth: 680,
    background: "var(--card, #fbf9ff)",
    color: "var(--card-foreground, #0d0d0d)",
    fontFamily:
      'var(--font-sans, "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif)',
    boxShadow: "0 8px 40px rgba(13, 13, 13, 0.08)"
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "flex-start",
    marginBottom: 14,
    position: "relative",
    zIndex: 1
  },
  title: {
    margin: 0,
    fontSize: 22,
    lineHeight: 1.25,
    fontWeight: 600,
    letterSpacing: 0,
    fontFamily:
      'var(--font-display, "Matter", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif)'
  },
  description: {
    margin: "6px 0 0",
    color: "var(--muted-foreground, #696574)",
    fontSize: 14,
    lineHeight: 1.45
  },
  form: {
    display: "grid",
    gap: 10,
    marginBottom: 16,
    position: "relative",
    zIndex: 1
  },
  input: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid var(--input, #ded8ea)",
    borderRadius: 4,
    padding: "9px 12px",
    font: "inherit",
    fontSize: 14,
    background: "var(--background, #f7f4ff)",
    color: "var(--foreground, #111113)",
    outlineColor: "var(--ring, #a9c2ff)"
  },
  textarea: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid var(--input, #ded8ea)",
    borderRadius: 8,
    padding: "10px 12px",
    font: "inherit",
    fontSize: 14,
    minHeight: 76,
    resize: "vertical",
    background: "var(--background, #f7f4ff)",
    color: "var(--foreground, #111113)",
    outlineColor: "var(--ring, #a9c2ff)"
  },
  button: {
    justifySelf: "start",
    border: 0,
    borderRadius: 4,
    background: "var(--primary, #171719)",
    color: "var(--primary-foreground, #fbf9ff)",
    minHeight: 36,
    padding: "8px 16px",
    font: "inherit",
    fontSize: 14,
    fontWeight: 500,
    cursor: "pointer"
  },
  muted: {
    color: "var(--muted-foreground, #696574)",
    fontSize: 13,
    position: "relative",
    zIndex: 1
  },
  error: {
    background: "color-mix(in srgb, var(--destructive, #b42318) 12%, transparent)",
    color: "var(--destructive, #b42318)",
    borderRadius: 8,
    padding: "8px 10px",
    fontSize: 13,
    position: "relative",
    zIndex: 1
  },
  list: {
    display: "grid",
    gap: 10,
    margin: 0,
    padding: 0,
    listStyle: "none",
    position: "relative",
    zIndex: 1
  },
  item: {
    display: "grid",
    gridTemplateColumns: "74px minmax(0, 1fr)",
    gap: 12,
    borderRadius: 8,
    padding: 12,
    alignItems: "start",
    background: "var(--muted, #f1eef8)"
  },
  score: {
    display: "grid",
    placeItems: "center",
    minHeight: 42,
    borderRadius: 8,
    background: "var(--background, #f7f4ff)",
    color: "var(--foreground, #111113)",
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums"
  },
  voteGroup: {
    display: "grid",
    gridTemplateColumns: "22px 1fr 22px",
    gap: 4,
    alignItems: "center"
  },
  clearVoteButton: {
    gridColumn: "1 / -1",
    border: 0,
    borderRadius: 4,
    background: "var(--secondary, #ede9f7)",
    color: "var(--secondary-foreground, #171719)",
    minHeight: 24,
    padding: 0,
    cursor: "pointer",
    font: "inherit",
    fontSize: 12,
    lineHeight: 1
  },
  voteButton: {
    border: 0,
    borderRadius: 4,
    background: "var(--secondary, #ede9f7)",
    color: "var(--secondary-foreground, #171719)",
    minWidth: 22,
    minHeight: 32,
    padding: 0,
    cursor: "pointer",
    lineHeight: 1
  },
  activeVoteButton: {
    background: "var(--primary, #171719)",
    color: "var(--primary-foreground, #fbf9ff)",
    fontWeight: 600
  },
  itemTitle: {
    margin: 0,
    fontSize: 15,
    lineHeight: 1.35,
    fontWeight: 600
  },
  itemDescription: {
    margin: "5px 0 0",
    color: "var(--foreground, #111113)",
    fontSize: 13,
    lineHeight: 1.45
  },
  itemMeta: {
    margin: "3px 0 0",
    color: "var(--muted-foreground, #696574)",
    fontSize: 12
  },
  itemToolbar: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8
  },
  preferenceButton: {
    border: "1px solid var(--border, #ded8ea)",
    borderRadius: 4,
    background: "var(--background, #f7f4ff)",
    color: "var(--foreground, #111113)",
    minHeight: 28,
    padding: "5px 9px",
    font: "inherit",
    fontSize: 12,
    fontWeight: 500,
    cursor: "pointer"
  },
  mutedPreferenceButton: {
    background: "var(--secondary, #ede9f7)",
    color: "var(--muted-foreground, #696574)"
  },
  attachmentInput: {
    width: 170,
    maxWidth: "100%",
    color: "var(--muted-foreground, #696574)",
    font: "inherit",
    fontSize: 12,
    marginLeft: 6
  },
  attachments: {
    display: "grid",
    gap: 6,
    marginTop: 10
  },
  attachment: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 6,
    padding: "7px 9px",
    background: "var(--background, #f7f4ff)",
    color: "var(--foreground, #111113)",
    fontSize: 12
  },
  attachmentLink: {
    color: "var(--foreground, #111113)",
    fontWeight: 500,
    textDecoration: "underline"
  },
  attachmentError: {
    margin: "8px 0 0",
    color: "var(--destructive, #b42318)",
    fontSize: 12,
    lineHeight: 1.4
  },
  comments: {
    display: "grid",
    gap: 6,
    marginTop: 10
  },
  comment: {
    margin: 0,
    color: "var(--foreground, #111113)",
    fontSize: 13,
    lineHeight: 1.45
  },
  commentMeta: {
    color: "var(--muted-foreground, #696574)",
    fontSize: 12
  },
  disabledVoteLabel: {
    gridColumn: "1 / -1",
    color: "var(--muted-foreground, #696574)",
    fontSize: 12,
    lineHeight: 1.2
  },
  commentForm: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: 6,
    marginTop: 10
  },
  commentInput: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid var(--input, #ded8ea)",
    borderRadius: 4,
    padding: "7px 10px",
    font: "inherit",
    fontSize: 13,
    background: "var(--background, #f7f4ff)",
    color: "var(--foreground, #111113)",
    outlineColor: "var(--ring, #a9c2ff)"
  },
  commentButton: {
    border: 0,
    borderRadius: 4,
    background: "var(--secondary, #ede9f7)",
    color: "var(--secondary-foreground, #171719)",
    padding: "8px 12px",
    font: "inherit",
    fontSize: 13,
    fontWeight: 500,
    cursor: "pointer"
  }
} satisfies Record<string, CSSProperties>;

export const FeedbackWidget = ({
  client,
  endpoint,
  title = "Feedback",
  description = "Collect ideas, bugs, and requests from the people using this product.",
  boardSlug,
  className
}: FeedbackWidgetProps) => {
  const titleId = useId();
  const descriptionId = useId();
  const [feedbackTitle, setFeedbackTitle] = useState("");
  const [feedbackDescription, setFeedbackDescription] = useState("");
  const [commentBodies, setCommentBodies] = useState<Record<string, string>>({});
  const [boardEmailEnabled, setBoardEmailEnabled] = useState(true);
  const [savingBoardPreference, setSavingBoardPreference] = useState(false);
  const [emailPreferences, setEmailPreferences] = useState<Record<string, boolean>>({});
  const [savingPreferences, setSavingPreferences] = useState<Record<string, boolean>>({});
  const [savingAttachments, setSavingAttachments] = useState<Record<string, boolean>>({});
  const [attachmentErrors, setAttachmentErrors] = useState<Record<string, string>>({});
  const state = useBetterFeedback({
    ...(client ? { client } : {}),
    ...(endpoint ? { endpoint } : {}),
    ...(boardSlug ? { boardSlug } : {})
  });
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const submitState = getFeedbackSubmitState({ submitting: state.submitting, error: state.error });

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ok = await state.submit({
      title: feedbackTitle,
      ...(feedbackDescription ? { description: feedbackDescription } : {}),
      ...(boardSlug ? { boardSlug } : {})
    });

    if (ok) {
      setFeedbackTitle("");
      setFeedbackDescription("");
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
    const targetBoardSlug = state.currentBoard?.slug ?? boardSlug;

    if (!targetBoardSlug) {
      return;
    }

    setSavingBoardPreference(true);
    const ok = await state.setNotificationPreference({
      boardSlug: targetBoardSlug,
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
    <section
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={className}
      style={styles.root}
    >
      <header style={styles.header}>
        <div>
          <h2 id={titleId} style={styles.title}>
            {title}
          </h2>
          <p id={descriptionId} style={styles.description}>
            {description}
          </p>
        </div>
        {(state.currentBoard?.slug ?? boardSlug) ? (
          <button
            type="button"
            aria-pressed={!boardEmailEnabled}
            aria-label={
              boardEmailEnabled
                ? "Mute board email updates"
                : "Resume board email updates"
            }
            disabled={savingBoardPreference}
            onClick={() => void onBoardPreferenceToggle(!boardEmailEnabled)}
            style={
              boardEmailEnabled
                ? styles.preferenceButton
                : { ...styles.preferenceButton, ...styles.mutedPreferenceButton }
            }
          >
            {savingBoardPreference ? "Saving..." : boardEmailEnabled ? "Board email updates" : "Board email muted"}
          </button>
        ) : null}
      </header>

      <form onSubmit={onSubmit} style={styles.form}>
        <input
          aria-label="Feedback title"
          required
          minLength={1}
          value={feedbackTitle}
          onChange={(event) => setFeedbackTitle(event.currentTarget.value)}
          placeholder="Short title"
          style={styles.input}
        />
        <textarea
          aria-label="Feedback description"
          value={feedbackDescription}
          onChange={(event) => setFeedbackDescription(event.currentTarget.value)}
          placeholder="What happened, or what should improve?"
          style={styles.textarea}
        />
        <button type="submit" disabled={submitState.disabled} style={styles.button}>
          {submitState.label}
        </button>
      </form>

      {errorDisplay ? (
        <p role="alert" style={styles.error}>
          {errorDisplay.title}: {errorDisplay.message}
        </p>
      ) : null}

      {state.loading ? <p style={styles.muted}>Loading feedback...</p> : null}

      {!state.loading && state.feedback.length === 0 ? (
        <p style={styles.muted}>No feedback yet.</p>
      ) : null}

      {state.feedback.length > 0 ? (
        <ul style={styles.list}>
          {state.feedback.map((item) => {
            const boardForItem = state.currentBoard ?? state.boards.find((candidate) => candidate.id === item.boardId);
            const voteDisplay = formatVotePresentation(item, boardForItem);
            const visibilityDisplay = formatFeedbackVisibility(item, boardForItem);
            const commentsEnabled = boardForItem?.commentsEnabled !== false;

            return (
            <li key={item.id} style={styles.item}>
              <div style={styles.voteGroup}>
                {voteDisplay.canUpvote ? (
                  <button
                    type="button"
                    aria-label={`Upvote ${item.title}`}
                    aria-pressed={item.currentUserVote === 1}
                    onClick={() => void state.vote({ feedbackId: item.id, value: 1 })}
                    style={
                      item.currentUserVote === 1
                        ? { ...styles.voteButton, ...styles.activeVoteButton }
                        : styles.voteButton
                    }
                  >
                    +
                  </button>
                ) : null}
                <span aria-label={voteDisplay.ariaLabel} style={styles.score}>
                  {voteDisplay.value}
                  <span style={styles.commentMeta}>{voteDisplay.label}</span>
                </span>
                {voteDisplay.canDownvote ? (
                  <button
                    type="button"
                    aria-label={`Downvote ${item.title}`}
                    aria-pressed={item.currentUserVote === -1}
                    onClick={() => void state.vote({ feedbackId: item.id, value: -1 })}
                    style={
                      item.currentUserVote === -1
                        ? { ...styles.voteButton, ...styles.activeVoteButton }
                        : styles.voteButton
                    }
                  >
                    -
                  </button>
                ) : null}
                {voteDisplay.canClearVote ? (
                  <button
                    type="button"
                    aria-label={`Clear vote for ${item.title}`}
                    onClick={() => void state.vote({ feedbackId: item.id, value: null })}
                    style={styles.clearVoteButton}
                  >
                    Clear
                  </button>
                ) : null}
                {!voteDisplay.canUpvote && !voteDisplay.canDownvote ? (
                  <span aria-label={`Voting disabled for ${item.title}`} style={styles.disabledVoteLabel}>
                    Voting disabled
                  </span>
                ) : null}
              </div>
              <div>
                <p style={styles.itemTitle}>{item.title}</p>
                {item.description ? <p style={styles.itemDescription}>{item.description}</p> : null}
                <p style={styles.itemMeta}>
                  {item.author?.displayName ?? "Anonymous"} · {visibilityDisplay.label} · {item.commentCount}{" "}
                  {item.commentCount === 1 ? "comment" : "comments"}
                </p>
                <div style={styles.itemToolbar}>
                  <button
                    type="button"
                    aria-pressed={emailPreferences[item.id] === false}
                    aria-label={
                      emailPreferences[item.id] === false
                        ? `Resume email updates for ${item.title}`
                        : `Mute email updates for ${item.title}`
                    }
                    disabled={savingPreferences[item.id] === true}
                    onClick={() => void onPreferenceToggle(item.id, emailPreferences[item.id] === false)}
                    style={
                      emailPreferences[item.id] === false
                        ? { ...styles.preferenceButton, ...styles.mutedPreferenceButton }
                        : styles.preferenceButton
                    }
                  >
                    {savingPreferences[item.id] === true
                      ? "Saving..."
                      : emailPreferences[item.id] === false
                      ? "Email muted"
                      : "Email updates"}
                  </button>
                  <label style={styles.preferenceButton}>
                    {savingAttachments[item.id] === true ? "Preparing..." : "Attach file"}
                    <input
                      aria-label={`Attach file to ${item.title}`}
                      type="file"
                      disabled={savingAttachments[item.id] === true}
                      onChange={(event) => void onAttachmentSelected(event, item.id)}
                      style={styles.attachmentInput}
                    />
                  </label>
                </div>
                {attachmentErrors[item.id] ? (
                  <p role="alert" style={styles.attachmentError}>
                    {attachmentErrors[item.id]}
                  </p>
                ) : null}
                {(state.attachmentsByFeedbackId[item.id] ?? []).length > 0 ? (
                  <div style={styles.attachments} aria-label={`Attachments for ${item.title}`}>
                    {(state.attachmentsByFeedbackId[item.id] ?? []).map((attachment) => (
                      <div key={attachment.id} style={styles.attachment}>
                        <span>
                          {attachment.fileName} · {Math.ceil(attachment.byteSize / 1024)} KB
                        </span>
                        {attachment.uploadUrl ? (
                          <a href={attachment.uploadUrl} target="_blank" rel="noreferrer" style={styles.attachmentLink}>
                            Upload
                          </a>
                        ) : null}
                        {attachment.accessUrl ? (
                          <a href={attachment.accessUrl} target="_blank" rel="noreferrer" style={styles.attachmentLink}>
                            Open
                          </a>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Get access to ${attachment.fileName}`}
                            onClick={() => void onAttachmentAccess(attachment.id)}
                            style={styles.attachmentLink}
                          >
                            Get access
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
                <div style={styles.comments}>
                  {(state.commentsByFeedbackId[item.id] ?? []).map((comment) => (
                    <p key={comment.id} style={styles.comment}>
                      {comment.body}{" "}
                      <span style={styles.commentMeta}>
                        {comment.author?.displayName ? `by ${comment.author.displayName}` : "by Anonymous"}
                      </span>
                    </p>
                  ))}
                </div>
                {!commentsEnabled ? (
                  <p style={styles.muted}>Comments are disabled.</p>
                ) : item.lockedAt ? (
                  <p style={styles.muted}>Comments are locked.</p>
                ) : (
                  <form
                    aria-label={`Comment on ${item.title}`}
                    onSubmit={(event) => void onCommentSubmit(event, item.id)}
                    style={styles.commentForm}
                  >
                    <input
                      aria-label={`Comment for ${item.title}`}
                      value={commentBodies[item.id] ?? ""}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setCommentBodies((current) => ({ ...current, [item.id]: value }));
                      }}
                      placeholder="Add a comment"
                      style={styles.commentInput}
                    />
                    <button type="submit" style={styles.commentButton}>
                      Comment
                    </button>
                  </form>
                )}
              </div>
            </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
};
