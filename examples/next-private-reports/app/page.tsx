import { BetterFeedbackWidget } from "@/betterfeedback/components/feedback-widget";
import { BetterFeedbackModerationPanel } from "@/betterfeedback/components/moderation-panel";

const proofPoints = [
  "Private reports board",
  "Author-only user view",
  "Host user snapshots",
  "Prisma schema artifacts",
  "Moderator triage endpoint"
];

export default function Page() {
  return (
    <main className="shell">
      <section className="intro" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">Next.js private reports proof path</p>
          <h1 id="page-title">Bug reports stay inside the account.</h1>
        </div>
        <p className="lede">
          This example uses the same app-owned BetterFeedback route, schema artifacts, adapters, and UI surface, but
          configures the board as private reports. Normal users see their own reports; moderators use a separate
          permission-gated triage surface.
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

      <section className="admin-workspace" aria-label="BetterFeedback moderation">
        <BetterFeedbackModerationPanel />
      </section>
    </main>
  );
}
