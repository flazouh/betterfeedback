"use client";

import { useEffect, useMemo, useState } from "react";
import { formatAdminUserSnapshot, formatFeedbackError, supportedMergePolicyOptions, useBetterFeedback } from "@betterfeedback/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "./ui/input";
import { Select } from "./ui/select";

const fallbackStatuses = [
  { id: "status_new", label: "Under review", icon: "circle-dot", color: "#f59e0b" },
  { id: "status_planned", label: "Planned", icon: "calendar", color: "#2563eb" },
  { id: "status_in_progress", label: "In progress", icon: "loader", color: "#7c3aed" },
  { id: "status_shipped", label: "Shipped", icon: "rocket", color: "#059669" },
  { id: "status_closed", label: "Closed", icon: "check", color: "#64748b" }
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

const stack = {
  display: "grid",
  gap: 12
} as const;

const itemStyle = {
  display: "grid",
  gap: 16,
  borderTop: "1px solid var(--border, #ded8ea)",
  paddingTop: 16
} as const;

const controlsStyle = {
  display: "grid",
  gap: 12
} as const;

const rowStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8
} as const;

const mutedStyle = {
  color: "var(--muted-foreground, #696574)",
  fontSize: 13
} as const;

const fieldStyle = {
  width: "100%",
  maxWidth: "100%",
  boxSizing: "border-box",
  minHeight: 34,
  border: "1px solid var(--input, #ded8ea)",
  borderRadius: "calc(var(--radius, 8px) - 4px)",
  background: "var(--background, #f7f4ff)",
  color: "var(--foreground, #111113)",
  padding: "6px 8px"
} as const;

const priorityFromDraft = (value: string): number | null => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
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
  const [priorities, setPriorities] = useState<Record<string, string>>({});
  const [mergeDrafts, setMergeDrafts] = useState<Record<string, MergeDraft>>({});
  const statuses = useMemo(
    () =>
      state.statuses.length > 0
        ? state.statuses.map((status) => ({
            id: status.id,
            label: status.name,
            icon: status.icon,
            color: status.color,
            visibility: status.visibility,
            behavior: status.behavior
          }))
        : fallbackStatuses,
    [state.statuses]
  );
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const currentBoardMatches = state.currentBoard?.slug === activeBoardSlug;
  const showBoardContent = !state.loading && currentBoardMatches;
  const boardIsResolving = state.loading || (!errorDisplay && !currentBoardMatches);
  const visibleFeedback = useMemo(
    () => (showBoardContent ? state.feedback.filter((item) => item.visibility !== "deleted") : []),
    [showBoardContent, state.feedback]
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
    <Card>
      <section aria-labelledby="betterfeedback-moderation-title" style={stack}>
        <CardHeader>
          <div>
            <CardTitle id="betterfeedback-moderation-title" role="heading" aria-level={2}>
              Triage queue
            </CardTitle>
            <CardDescription>Review status, visibility, duplicates, and merge decisions.</CardDescription>
          </div>
          <Button type="button" onClick={() => void state.refresh()}>
            Refresh
          </Button>
        </CardHeader>

        <CardContent style={stack}>
          {errorDisplay ? (
            <p style={{ color: "var(--destructive, #b42318)" }} role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {boardIsResolving ? <p style={mutedStyle}>Loading moderation queue...</p> : null}

          {showBoardContent && visibleFeedback.length === 0 ? (
            <p style={mutedStyle}>No visible feedback to moderate.</p>
          ) : null}

          {showBoardContent ? <div style={stack}>
            {visibleFeedback.map((item) => {
              const targetId = targets[item.id] ?? "";
              const priorityValue = priorities[item.id] ?? (item.priority ?? "").toString();
              const status = statuses.find((candidate) => candidate.id === item.statusId);
              const mergeDraft = mergeDrafts[item.id] ?? defaultMergeDraft;
              const targetOptions = visibleFeedback.filter((candidate) => candidate.id !== item.id);

              return (
                <article key={item.id} style={itemStyle}>
                  <div style={stack}>
                    <div style={rowStyle}>
                      <span>{item.visibility}</span>
                      {item.lockedAt ? <span>locked</span> : null}
                      {item.duplicateOfId ? <span>duplicate</span> : null}
                    </div>
                    <h3 style={{ margin: 0 }}>{item.title}</h3>
                    {item.description ? <p style={{ margin: 0 }}>{item.description}</p> : null}
                    <dl style={{ ...rowStyle, margin: 0 }}>
                      <div>
                        <dt style={mutedStyle}>Score</dt>
                        <dd style={{ margin: 0 }}>{item.score}</dd>
                      </div>
                      <div>
                        <dt style={mutedStyle}>Comments</dt>
                        <dd style={{ margin: 0 }}>{item.commentCount}</dd>
                      </div>
                      <div>
                        <dt style={mutedStyle}>Status</dt>
                        <dd style={{ margin: 0, ...(status?.color ? { color: status.color } : {}) }}>
                          {status?.icon ? status.icon + " " : ""}
                          {status?.label ?? item.statusId}
                        </dd>
                      </div>
                      <div>
                        <dt style={mutedStyle}>Priority</dt>
                        <dd style={{ margin: 0 }}>{item.priority ?? "None"}</dd>
                      </div>
                    </dl>
                    {(state.votesByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div style={stack} aria-label={"Voters for " + item.title}>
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
                      <p style={mutedStyle}>No votes yet.</p>
                    )}
                    {(state.commentsByFeedbackId[item.id] ?? []).length > 0 ? (
                      <div style={stack} aria-label={"Comments for " + item.title}>
                        {(state.commentsByFeedbackId[item.id] ?? []).map((comment) => (
                          <div key={comment.id} style={stack}>
                            <p style={{ margin: 0 }}>
                              {comment.body}
                              {comment.visibility !== "visible" ? " (" + comment.visibility + ")" : ""}
                            </p>
                            <div style={rowStyle}>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  void state.moderateComment({
                                    commentId: comment.id,
                                    action: comment.visibility === "hidden" ? "show" : "hide"
                                  })
                                }
                              >
                                {comment.visibility === "hidden" ? "Show comment" : "Hide comment"}
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => void state.moderateComment({ commentId: comment.id, action: "delete" })}
                              >
                                Delete comment
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={mutedStyle}>No comments yet.</p>
                    )}
                  </div>

                  <div style={controlsStyle}>
                    <label style={stack}>
                      <span>Status</span>
                      <Select
                        style={fieldStyle}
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
                            {status.icon ? status.icon + " " : ""}
                            {status.label}
                          </option>
                        ))}
                      </Select>
                    </label>

                    <label style={stack}>
                      <span>Priority</span>
                      <Input
                        style={fieldStyle}
                        type="number"
                        inputMode="numeric"
                        value={priorityValue}
                        onChange={(event) =>
                          setPriorities((current) => ({
                            ...current,
                            [item.id]: event.currentTarget.value
                          }))
                        }
                      />
                    </label>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void state.updateTriage({
                          feedbackId: item.id,
                          priority: priorityFromDraft(priorityValue)
                        })
                      }
                    >
                      Save priority
                    </Button>

                    <div style={controlsStyle} aria-label={"Merge choices for " + item.title}>
                      <label style={stack}>
                        <span>Source after merge</span>
                        <Select
                          style={fieldStyle}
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
                        </Select>
                      </label>

                      {(["votes", "comments", "attachments"] as const).map((policy) => (
                        <label key={policy} style={stack}>
                          <span>{policy.charAt(0).toUpperCase() + policy.slice(1)}</span>
                          <Select
                            style={fieldStyle}
                            value={mergeDraft[policy]}
                            onChange={(event) =>
                              updateMergeDraft(item.id, { [policy]: event.currentTarget.value as MergeDraft[typeof policy] })
                            }
                          >
                            {supportedMergePolicyOptions.map((option) => (
                              <option key={option.value} value={option.value} disabled={option.disabled}>
                                {option.label}
                              </option>
                            ))}
                          </Select>
                        </label>
                      ))}
                    </div>

                    <div style={rowStyle}>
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

                    <label style={stack}>
                      <span>Target</span>
                      <Select
                        aria-label={"Merge target for " + item.title}
                        style={fieldStyle}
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
                      </Select>
                    </label>

                    <div style={rowStyle}>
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
          </div> : null}
        </CardContent>
      </section>
    </Card>
  );
};
