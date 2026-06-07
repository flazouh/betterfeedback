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
    position: "relative",
    overflow: "hidden",
    borderRadius: 18,
    padding: 18,
    maxWidth: 680,
    background:
      "radial-gradient(circle at 8% 0%, rgba(255, 154, 209, 0.22), transparent 34%), radial-gradient(circle at 95% 8%, rgba(169, 194, 255, 0.18), transparent 32%), #101015",
    color: "#e9e9f2",
    fontFamily: "Matter, Inter, ui-sans-serif, system-ui, sans-serif",
    boxShadow: "0 50px 120px -34px rgba(0, 0, 0, 0.82)"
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
    fontWeight: 500,
    letterSpacing: "-0.01em"
  },
  description: {
    margin: "6px 0 0",
    color: "#aeb0c4",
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
    border: 0,
    borderRadius: 999,
    padding: "11px 14px",
    font: "inherit",
    fontSize: 14,
    background: "rgba(255, 255, 255, 0.1)",
    color: "#e9e9f2",
    outlineColor: "#a9c2ff"
  },
  textarea: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: 0,
    borderRadius: 18,
    padding: "12px 14px",
    font: "inherit",
    fontSize: 14,
    minHeight: 76,
    resize: "vertical",
    background: "rgba(255, 255, 255, 0.1)",
    color: "#e9e9f2",
    outlineColor: "#a9c2ff"
  },
  button: {
    justifySelf: "start",
    border: 0,
    borderRadius: 999,
    background: "linear-gradient(135deg, #ff9ad1 0%, #a9c2ff 52%, #ffc69d 100%)",
    color: "#0d0d0d",
    padding: "10px 16px",
    font: "inherit",
    fontSize: 14,
    fontWeight: 500,
    cursor: "pointer"
  },
  muted: {
    color: "#aeb0c4",
    fontSize: 13,
    position: "relative",
    zIndex: 1
  },
  error: {
    background: "rgba(255, 154, 209, 0.14)",
    color: "#ffd8ec",
    borderRadius: 18,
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
    borderRadius: 18,
    padding: 12,
    alignItems: "start",
    background: "rgba(255, 255, 255, 0.08)"
  },
  score: {
    display: "grid",
    placeItems: "center",
    minHeight: 42,
    borderRadius: 999,
    background: "#0d0d0d",
    color: "#e9e9f2",
    fontWeight: 500,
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
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.08)",
    color: "#aeb0c4",
    minHeight: 24,
    padding: 0,
    cursor: "pointer",
    font: "inherit",
    fontSize: 12,
    lineHeight: 1
  },
  voteButton: {
    border: 0,
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.1)",
    color: "#e9e9f2",
    minWidth: 22,
    minHeight: 32,
    padding: 0,
    cursor: "pointer",
    lineHeight: 1
  },
  activeVoteButton: {
    background: "linear-gradient(135deg, #ff9ad1 0%, #a9c2ff 52%, #ffc69d 100%)",
    color: "#0d0d0d",
    fontWeight: 500
  },
  itemTitle: {
    margin: 0,
    fontSize: 15,
    lineHeight: 1.35,
    fontWeight: 500
  },
  itemDescription: {
    margin: "5px 0 0",
    color: "#c4c6d4",
    fontSize: 13,
    lineHeight: 1.45
  },
  itemMeta: {
    margin: "3px 0 0",
    color: "#aeb0c4",
    fontSize: 12
  },
  comments: {
    display: "grid",
    gap: 6,
    marginTop: 10
  },
  comment: {
    margin: 0,
    color: "#d9dae6",
    fontSize: 13,
    lineHeight: 1.45
  },
  commentMeta: {
    color: "#aeb0c4",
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
    border: 0,
    borderRadius: 999,
    padding: "8px 11px",
    font: "inherit",
    fontSize: 13,
    background: "rgba(255, 255, 255, 0.1)",
    color: "#e9e9f2",
    outlineColor: "#a9c2ff"
  },
  commentButton: {
    border: 0,
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.14)",
    color: "#e9e9f2",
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
