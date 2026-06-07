"use client";

import { useMemo, useState } from "react";
import { useBetterFeedback } from "@betterfeedback/react";

const statuses = [
  { id: "status_new", label: "New" },
  { id: "status_planned", label: "Planned" }
];

export const BetterFeedbackModerationPanel = () => {
  const state = useBetterFeedback({ moderation: true });
  const [targets, setTargets] = useState<Record<string, string>>({});
  const visibleFeedback = useMemo(
    () => state.feedback.filter((item) => item.visibility !== "deleted"),
    [state.feedback]
  );

  return (
    <section className="admin-panel" aria-labelledby="moderation-title">
      <header className="admin-panel__header">
        <div>
          <p className="admin-panel__eyebrow">Moderator view</p>
          <h2 id="moderation-title">Triage queue</h2>
        </div>
        <button type="button" className="admin-panel__ghost" onClick={() => void state.refresh()}>
          Refresh
        </button>
      </header>

      {state.error ? (
        <p className="admin-panel__error" role="alert">
          {state.error.message}
        </p>
      ) : null}

      {state.loading ? <p className="admin-panel__muted">Loading moderation queue...</p> : null}

      {!state.loading && visibleFeedback.length === 0 ? (
        <p className="admin-panel__muted">No visible feedback to moderate.</p>
      ) : null}

      <div className="admin-panel__list">
        {visibleFeedback.map((item) => {
          const targetId = targets[item.id] ?? "";
          const targetOptions = visibleFeedback.filter((candidate) => candidate.id !== item.id);

          return (
            <article className="admin-item" key={item.id}>
              <div className="admin-item__body">
                <div className="admin-item__topline">
                  <span>{item.visibility}</span>
                  {item.lockedAt ? <span>locked</span> : null}
                  {item.duplicateOfId ? <span>duplicate</span> : null}
                </div>
                <h3>{item.title}</h3>
                {item.description ? <p>{item.description}</p> : null}
                <dl className="admin-item__metrics">
                  <div>
                    <dt>Score</dt>
                    <dd>{item.score}</dd>
                  </div>
                  <div>
                    <dt>Comments</dt>
                    <dd>{item.commentCount}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{statuses.find((status) => status.id === item.statusId)?.label ?? item.statusId}</dd>
                  </div>
                </dl>
              </div>

              <div className="admin-item__controls">
                <label>
                  <span>Status</span>
                  <select
                    value={item.statusId}
                    onChange={(event) =>
                      void state.changeStatus({
                        feedbackId: item.id,
                        statusId: event.currentTarget.value
                      })
                    }
                  >
                    {statuses.map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="admin-item__button-row">
                  <button
                    type="button"
                    onClick={() =>
                      void state.moderate({
                        feedbackId: item.id,
                        action: item.visibility === "hidden" ? "show" : "hide"
                      })
                    }
                  >
                    {item.visibility === "hidden" ? "Show" : "Hide"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void state.moderate({
                        feedbackId: item.id,
                        action: item.lockedAt ? "unlock" : "lock"
                      })
                    }
                  >
                    {item.lockedAt ? "Unlock" : "Lock"}
                  </button>
                  <button
                    type="button"
                    className="admin-item__danger"
                    onClick={() => void state.moderate({ feedbackId: item.id, action: "delete" })}
                  >
                    Delete
                  </button>
                </div>

                <label>
                  <span>Target</span>
                  <select
                    value={targetId}
                    onChange={(event) =>
                      setTargets((current) => ({
                        ...current,
                        [item.id]: event.currentTarget.value
                      }))
                    }
                  >
                    <option value="">Select feedback</option>
                    {targetOptions.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.title}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="admin-item__button-row">
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() =>
                      targetId
                        ? void state.markDuplicate({
                            feedbackId: item.id,
                            duplicateOfId: targetId
                          })
                        : undefined
                    }
                  >
                    Mark duplicate
                  </button>
                  <button
                    type="button"
                    disabled={!targetId}
                    onClick={() =>
                      targetId
                        ? void state.merge({
                            feedbackId: item.id,
                            targetFeedbackId: targetId
                          })
                        : undefined
                    }
                  >
                    Merge
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
