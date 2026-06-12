"use client";

import { useEffect, useMemo, useState } from "react";
import { formatFeedbackError, useBetterFeedback } from "@betterfeedback/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "./ui/select";

export type BetterFeedbackKanbanBoardProps = {
  endpoint?: string;
  defaultBoardSlug?: string;
};

const stack = {
  display: "grid",
  gap: 16
} as const;

const boardSwitcher = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8
} as const;

const columns = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 12,
  alignItems: "start"
} as const;

const column = {
  display: "grid",
  gap: 10,
  minHeight: 180,
  border: "1px solid var(--border, #ded8ea)",
  borderRadius: "var(--radius, 8px)",
  padding: 10,
  background: "var(--muted, #f1eef8)"
} as const;

const card = {
  display: "grid",
  gap: 8,
  border: "1px solid var(--border, #ded8ea)",
  borderRadius: "calc(var(--radius, 8px) - 2px)",
  padding: 10,
  background: "var(--background, #f7f4ff)"
} as const;

const muted = {
  margin: 0,
  color: "var(--muted-foreground, #696574)",
  fontSize: 13
} as const;

const field = {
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

export const BetterFeedbackKanbanBoard = ({
  endpoint,
  defaultBoardSlug = "bug-reports"
}: BetterFeedbackKanbanBoardProps) => {
  const [activeBoardSlug, setActiveBoardSlug] = useState(defaultBoardSlug);
  const state = useBetterFeedback({
    ...(endpoint ? { endpoint } : {}),
    boardSlug: activeBoardSlug,
    moderation: true
  });
  const errorDisplay = state.error ? formatFeedbackError(state.error) : null;
  const currentBoardMatches = state.currentBoard?.slug === activeBoardSlug;
  const activeBoard = currentBoardMatches ? state.currentBoard : state.boards.find((board) => board.slug === activeBoardSlug);
  const showBoardContent = !state.loading && currentBoardMatches;
  const boardIsResolving = state.loading || (!errorDisplay && !currentBoardMatches);
  const visibleFeedback = useMemo(
    () => (showBoardContent ? state.feedback.filter((item) => item.visibility !== "deleted") : []),
    [showBoardContent, state.feedback]
  );
  const feedbackByStatus = useMemo(() => {
    const grouped = new Map<string, typeof visibleFeedback>();

    for (const status of state.statuses) {
      grouped.set(status.id, []);
    }

    for (const item of visibleFeedback) {
      grouped.set(item.statusId, [...(grouped.get(item.statusId) ?? []), item]);
    }

    return grouped;
  }, [state.statuses, visibleFeedback]);

  useEffect(() => {
    if (state.boards.length > 0 && !state.boards.some((board) => board.slug === activeBoardSlug)) {
      setActiveBoardSlug(state.boards[0]!.slug);
    }
  }, [activeBoardSlug, state.boards]);

  return (
    <Card>
      <section aria-labelledby="betterfeedback-kanban-title" style={stack}>
        <CardHeader>
          <div>
            <CardTitle id="betterfeedback-kanban-title" role="heading" aria-level={2}>
              {activeBoard?.name ?? "Feedback"} board
            </CardTitle>
            <CardDescription>{activeBoard?.description ?? "Review feedback by workflow status."}</CardDescription>
          </div>
          <Button type="button" variant="secondary" onClick={() => void state.refresh()}>
            Refresh
          </Button>
        </CardHeader>

        <CardContent style={stack}>
          {state.boards.length > 1 ? (
            <div style={boardSwitcher} role="tablist" aria-label="Feedback board">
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

          {errorDisplay ? (
            <p style={{ color: "var(--destructive, #b42318)" }} role="alert">
              {errorDisplay.title}: {errorDisplay.message}
            </p>
          ) : null}

          {boardIsResolving ? <p style={muted}>Loading board...</p> : null}

          {showBoardContent && state.statuses.length === 0 ? <p style={muted}>No statuses configured.</p> : null}

          {showBoardContent && state.statuses.length > 0 ? (
            <div style={columns}>
              {state.statuses.map((status) => {
                const items = feedbackByStatus.get(status.id) ?? [];

                return (
                  <section key={status.id} style={column} aria-label={status.name}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 14 }}>{status.name}</h2>
                      <p style={muted}>{items.length} items</p>
                    </div>
                    {items.map((item) => (
                      <article key={item.id} style={card}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: 14 }}>{item.title}</h3>
                          {item.description ? (
                            <p style={{ ...muted, marginTop: 4 }}>{item.description}</p>
                          ) : null}
                        </div>
                        <dl style={{ display: "flex", gap: 12, margin: 0, fontSize: 12 }}>
                          <div>
                            <dt style={muted}>Score</dt>
                            <dd style={{ margin: 0 }}>{item.score}</dd>
                          </div>
                          <div>
                            <dt style={muted}>Comments</dt>
                            <dd style={{ margin: 0 }}>{item.commentCount}</dd>
                          </div>
                        </dl>
                        <Select
                          style={field}
                          aria-label={"Move " + item.title}
                          value={item.statusId}
                          onChange={(event) =>
                            void state.changeStatus({
                              feedbackId: item.id,
                              statusId: event.currentTarget.value
                            })
                          }
                        >
                          {state.statuses.map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>
                              {candidate.name}
                            </option>
                          ))}
                        </Select>
                      </article>
                    ))}
                  </section>
                );
              })}
            </div>
          ) : null}
        </CardContent>
      </section>
    </Card>
  );
};
