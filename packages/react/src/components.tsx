import { useId, useState, type CSSProperties, type FormEvent } from "react";
import type { BetterFeedbackClient } from "./client";
import { useBetterFeedback } from "./hooks";

export type FeedbackWidgetProps = {
  client?: BetterFeedbackClient;
  endpoint?: string;
  title?: string;
  description?: string;
  className?: string;
};

const styles = {
  root: {
    border: "1px solid #d7dce2",
    borderRadius: 8,
    padding: 16,
    maxWidth: 680,
    background: "#ffffff",
    color: "#17202a",
    fontFamily: "inherit"
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    alignItems: "flex-start",
    marginBottom: 14
  },
  title: {
    margin: 0,
    fontSize: 18,
    lineHeight: 1.25,
    fontWeight: 650
  },
  description: {
    margin: "4px 0 0",
    color: "#596573",
    fontSize: 13,
    lineHeight: 1.45
  },
  form: {
    display: "grid",
    gap: 8,
    marginBottom: 16
  },
  input: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid #c8d0d9",
    borderRadius: 6,
    padding: "9px 10px",
    font: "inherit",
    fontSize: 14,
    outlineColor: "#2563eb"
  },
  textarea: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid #c8d0d9",
    borderRadius: 6,
    padding: "9px 10px",
    font: "inherit",
    fontSize: 14,
    minHeight: 76,
    resize: "vertical",
    outlineColor: "#2563eb"
  },
  button: {
    justifySelf: "start",
    border: "1px solid #17202a",
    borderRadius: 6,
    background: "#17202a",
    color: "#ffffff",
    padding: "8px 12px",
    font: "inherit",
    fontSize: 14,
    cursor: "pointer"
  },
  muted: {
    color: "#6b7480",
    fontSize: 13
  },
  error: {
    border: "1px solid #f0b8b8",
    background: "#fff5f5",
    color: "#8f1f1f",
    borderRadius: 6,
    padding: "8px 10px",
    fontSize: 13
  },
  list: {
    display: "grid",
    gap: 8,
    margin: 0,
    padding: 0,
    listStyle: "none"
  },
  item: {
    display: "grid",
    gridTemplateColumns: "74px minmax(0, 1fr)",
    gap: 10,
    border: "1px solid #e1e6eb",
    borderRadius: 6,
    padding: 10,
    alignItems: "start"
  },
  score: {
    display: "grid",
    placeItems: "center",
    minHeight: 42,
    borderRadius: 6,
    background: "#f3f6f8",
    color: "#24313f",
    fontWeight: 650,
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
    border: "1px solid #d5dde5",
    borderRadius: 5,
    background: "#ffffff",
    color: "#65717e",
    minHeight: 24,
    padding: 0,
    cursor: "pointer",
    font: "inherit",
    fontSize: 12,
    lineHeight: 1
  },
  voteButton: {
    border: "1px solid #cbd4dd",
    borderRadius: 5,
    background: "#ffffff",
    color: "#24313f",
    minWidth: 22,
    minHeight: 32,
    padding: 0,
    cursor: "pointer",
    lineHeight: 1
  },
  activeVoteButton: {
    border: "1px solid #0f766e",
    background: "#e6f6f3",
    color: "#0f5f59",
    fontWeight: 700
  },
  itemTitle: {
    margin: 0,
    fontSize: 14,
    lineHeight: 1.35,
    fontWeight: 620
  },
  itemDescription: {
    margin: "5px 0 0",
    color: "#465462",
    fontSize: 13,
    lineHeight: 1.45
  },
  itemMeta: {
    margin: "3px 0 0",
    color: "#6b7480",
    fontSize: 12
  },
  comments: {
    display: "grid",
    gap: 6,
    marginTop: 10
  },
  comment: {
    margin: 0,
    color: "#364453",
    fontSize: 13,
    lineHeight: 1.45
  },
  commentMeta: {
    color: "#78818c",
    fontSize: 12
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
    border: "1px solid #c8d0d9",
    borderRadius: 6,
    padding: "7px 8px",
    font: "inherit",
    fontSize: 13,
    outlineColor: "#2563eb"
  },
  commentButton: {
    border: "1px solid #cbd4dd",
    borderRadius: 6,
    background: "#ffffff",
    color: "#24313f",
    padding: "7px 9px",
    font: "inherit",
    fontSize: 13,
    cursor: "pointer"
  }
} satisfies Record<string, CSSProperties>;

export const FeedbackWidget = ({
  client,
  endpoint,
  title = "Feedback",
  description = "Collect ideas, bugs, and requests from the people using this product.",
  className
}: FeedbackWidgetProps) => {
  const titleId = useId();
  const descriptionId = useId();
  const [feedbackTitle, setFeedbackTitle] = useState("");
  const [feedbackDescription, setFeedbackDescription] = useState("");
  const [commentBodies, setCommentBodies] = useState<Record<string, string>>({});
  const state = useBetterFeedback({
    ...(client ? { client } : {}),
    ...(endpoint ? { endpoint } : {})
  });

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ok = await state.submit({
      title: feedbackTitle,
      ...(feedbackDescription ? { description: feedbackDescription } : {})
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
        <button type="submit" disabled={state.submitting} style={styles.button}>
          {state.submitting ? "Sending..." : "Send feedback"}
        </button>
      </form>

      {state.error ? (
        <p role="alert" style={styles.error}>
          {state.error.message}
        </p>
      ) : null}

      {state.loading ? <p style={styles.muted}>Loading feedback...</p> : null}

      {!state.loading && state.feedback.length === 0 ? (
        <p style={styles.muted}>No feedback yet.</p>
      ) : null}

      {state.feedback.length > 0 ? (
        <ul style={styles.list}>
          {state.feedback.map((item) => (
            <li key={item.id} style={styles.item}>
              <div style={styles.voteGroup}>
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
                <span aria-label={`${item.score} score`} style={styles.score}>
                  {item.score}
                </span>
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
                <button
                  type="button"
                  aria-label={`Clear vote for ${item.title}`}
                  onClick={() => void state.vote({ feedbackId: item.id, value: null })}
                  style={styles.clearVoteButton}
                >
                  Clear
                </button>
              </div>
              <div>
                <p style={styles.itemTitle}>{item.title}</p>
                {item.description ? <p style={styles.itemDescription}>{item.description}</p> : null}
                <p style={styles.itemMeta}>
                  {item.author?.displayName ?? "Anonymous"} · {item.visibility} · {item.commentCount}{" "}
                  {item.commentCount === 1 ? "comment" : "comments"}
                </p>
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
                <form
                  aria-label={`Comment on ${item.title}`}
                  onSubmit={(event) => void onCommentSubmit(event, item.id)}
                  style={styles.commentForm}
                >
                  <input
                    aria-label={`Comment for ${item.title}`}
                    value={commentBodies[item.id] ?? ""}
                    onChange={(event) =>
                      setCommentBodies((current) => ({ ...current, [item.id]: event.currentTarget.value }))
                    }
                    placeholder="Add a comment"
                    style={styles.commentInput}
                  />
                  <button type="submit" style={styles.commentButton}>
                    Comment
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};
