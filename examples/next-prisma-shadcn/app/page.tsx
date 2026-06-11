import { BetterFeedbackWidget } from "@/betterfeedback/components/feedback-widget";
import { BetterFeedbackKanbanBoard } from "@/betterfeedback/components/kanban-board";
import { BetterFeedbackModerationPanel } from "@/betterfeedback/components/moderation-panel";

const proofPoints = [
  "App-owned route glue",
  "Capability permissions",
  "Host user snapshots",
  "Prisma schema artifacts",
  "Voting, comments, moderation"
];

export default function Page() {
  return (
    <main className="shell">
      <section className="intro" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Next.js + Prisma + shadcn proof path</p>
          <h1 id="page-title">Feedback lives inside the product.</h1>
        </div>
        <p className="lede">
          This example keeps the BetterFeedback code, route, schema artifacts, adapters, and UI surface in the host app.
          The demo runtime uses an in-memory repository so it can run without a database, while the Prisma artifacts
          remain reviewable in `.betterfeedback/prisma`.
        </p>
      </section>

      <section className="workspace" aria-label="BetterFeedback workspace">
        <div className="panel">
          <BetterFeedbackWidget />
        </div>

        <aside className="rail" aria-label="Install checks">
          <h2>Owned by this app</h2>
          <ul>
            {proofPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <div className="handoff">
            <span>Doctor command</span>
            <code>bun run doctor</code>
          </div>
        </aside>
      </section>

      <section className="kanban-workspace" aria-label="BetterFeedback kanban">
        <BetterFeedbackKanbanBoard />
      </section>

      <section className="admin-workspace" aria-label="BetterFeedback moderation">
        <BetterFeedbackModerationPanel />
      </section>
    </main>
  );
}
