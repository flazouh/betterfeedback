"use client";

import { useEffect, useMemo, useState } from "react";
import { formatAdminUserSnapshot, formatFeedbackError, supportedMergePolicyOptions, useBetterFeedback } from "@betterfeedback/react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const fallbackStatuses = [
  { id: "status_new", label: "Under review" },
  { id: "status_planned", label: "Planned" },
  { id: "status_in_progress", label: "In progress" },
  { id: "status_shipped", label: "Shipped" },
  { id: "status_closed", label: "Closed" }
];

type MergeDraft = {
  sourceState: "soft_delete" | "hide" | "lock" | "leave_visible";
  votes: "leave" | "copy" | "move";
  comments: "leave" | "copy" | "move";
  attachments: "leave" | "copy" | "move";
};

const defaultMergeDraft: MergeDraft = {
  sourceState: "soft_delete",
  votes: "leave",
  comments: "leave",
  attachments: "leave"
};

export type BetterFeedbackModerationPanelProps = {
  endpoint?: string;
  defaultBoardSlug?: string;
};

export const BetterFeedbackModerationPanel = ({
  endpoint,
  defaultBoardSlug = "bug-reports"
}: BetterFeedbackModerationPanelProps) => {
  const [activeBoardSlug, setActiveBoardSlug] = useState(defaultBoardSlug);
  const state = useBetterFeedback({
    ...(endpoint ? { endpoint } : {}),
    boardSlug: activeBoardSlug,
    moderation: true
  });
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [mergeDrafts, setMergeDrafts] = useState<Record<string, MergeDraft>>({});
  const statuses = useMemo(
    () =>
      state.statuses.length > 0
        ? state.statuses.map((status) => ({ id: status.id, label: status.name }))
        : fallbackStatuses,
    [state.statuses]
  );
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const visibleFeedback = useMemo(
    () => state.feedback.filter((item) => item.visibility !== "deleted"),
    [state.feedback]
  );

  useEffect(() => {
    if (state.boards.length > 0 && !state.boards.some((board) => board.slug === activeBoardSlug)) {
      setActiveBoardSlug(state.boards[0]!.slug);
    }
  }, [activeBoardSlug, state.boards]);

  const updateMergeDraft = (feedbackId: string, draft: Partial<MergeDraft>) => {
    setMergeDrafts((current) => ({
      ...current,
      [feedbackId]: {
        ...(current[feedbackId] ?? defaultMergeDraft),
        ...draft
      }
    }));
  };

  return (
    <Card className="admin-panel">
      <section aria-labelledby="moderation-title" className="admin-panel__section">
        <CardHeader>
          <div>
            <p className="admin-panel__eyebrow">Moderator view</p>
            <CardTitle id="moderation-title" role="heading" aria-level={2}>
              Triage queue
            </CardTitle>
            <CardDescription>Review visibility, status, duplicate, and merge decisions.</CardDescription>
          </div>
          <CardAction>
            <Button type="button" onClick={() => void state.refresh()}>
              Refresh
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="admin-panel__content">
          {errorDisplay ? (
            <p className="admin-panel__error" role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {state.loading ? <p className="admin-panel__muted">Loading moderation queue...</p> : null}

          {!state.loading && visibleFeedback.length === 0 ? (
            <p className="admin-panel__muted">No visible feedback to moderate.</p>
          ) : null}

          <div className="admin-panel__list">
            {visibleFeedback.map((item) => {
              const targetId = targets[item.id] ?? "";
              const mergeDraft = mergeDrafts[item.id] ?? defaultMergeDraft;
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
                    {(state.votesByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div className="admin-item__voters" aria-label={`Voters for ${item.title}`}>
                        {(state.votesByFeedbackId[item.id] ?? []).map((vote) => {
                          const voter = formatAdminUserSnapshot(vote.voter, vote.voterId);

                          return (
                            <span key={vote.id}>
                              {vote.value === 1 ? "Upvote" : "Downvote"} by {voter.primary}
                              {voter.secondary ? " (" + voter.secondary + ")" : ""}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="admin-item__muted">No votes yet.</p>
                    )}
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

                    <div className="admin-item__merge-grid" aria-label={`Merge choices for ${item.title}`}>
                      <label>
                        <span>Source after merge</span>
                        <select
                          value={mergeDraft.sourceState}
                          onChange={(event) =>
                            updateMergeDraft(item.id, {
                              sourceState: event.currentTarget.value as MergeDraft["sourceState"]
                            })
                          }
                        >
                          <option value="soft_delete">Soft delete source</option>
                          <option value="hide">Hide source</option>
                          <option value="lock">Lock source</option>
                          <option value="leave_visible">Leave visible</option>
                        </select>
                      </label>

                      <label>
                        <span>Votes</span>
                        <select
                          value={mergeDraft.votes}
                          onChange={(event) =>
                            updateMergeDraft(item.id, { votes: event.currentTarget.value as MergeDraft["votes"] })
                          }
                        >
                          {supportedMergePolicyOptions.map((option) => (
                            <option key={option.value} value={option.value} disabled={option.disabled}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        <span>Comments</span>
                        <select
                          value={mergeDraft.comments}
                          onChange={(event) =>
                            updateMergeDraft(item.id, { comments: event.currentTarget.value as MergeDraft["comments"] })
                          }
                        >
                          {supportedMergePolicyOptions.map((option) => (
                            <option key={option.value} value={option.value} disabled={option.disabled}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        <span>Attachments</span>
                        <select
                          value={mergeDraft.attachments}
                          onChange={(event) =>
                            updateMergeDraft(item.id, { attachments: event.currentTarget.value as MergeDraft["attachments"] })
                          }
                        >
                          {supportedMergePolicyOptions.map((option) => (
                            <option key={option.value} value={option.value} disabled={option.disabled}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="admin-item__button-row">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void state.moderate({
                            feedbackId: item.id,
                            action: item.visibility === "hidden" ? "show" : "hide"
                          })
                        }
                      >
                        {item.visibility === "hidden" ? "Show" : "Hide"}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void state.moderate({
                            feedbackId: item.id,
                            action: item.lockedAt ? "unlock" : "lock"
                          })
                        }
                      >
                        {item.lockedAt ? "Unlock" : "Lock"}
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void state.moderate({ feedbackId: item.id, action: "delete" })}
                      >
                        Delete
                      </Button>
                    </div>

                    <label>
                      <span>Target</span>
                      <select
                        aria-label={`Merge target for ${item.title}`}
                        value={targetId}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          setTargets((current) => ({
                            ...current,
                            [item.id]: value
                          }));
                        }}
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
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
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
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!targetId}
                        onClick={() =>
                          targetId
                            ? void state.merge({
                                feedbackId: item.id,
                                targetFeedbackId: targetId,
                                sourceState: mergeDraft.sourceState,
                                votes: mergeDraft.votes,
                                comments: mergeDraft.comments,
                                attachments: mergeDraft.attachments
                              })
                            : undefined
                        }
                      >
                        Merge
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </CardContent>
      </section>
    </Card>
  );
};
