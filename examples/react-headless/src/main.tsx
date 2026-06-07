import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { FeedbackWidget } from "@betterfeedback/react";
import { demoClient } from "./demo-client";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing root element");
}

createRoot(root).render(
  <StrictMode>
    <main className="shell">
      <header className="topbar" aria-label="Demo install flow">
        <div>
          <span className="brand-mark">BetterFeedback</span>
          <span className="muted">app-owned feedback loop</span>
        </div>
        <code>bunx betterfeedback@latest init</code>
      </header>

      <section className="product-panel" aria-labelledby="demo-title">
        <p className="eyebrow">BetterFeedback live loop</p>
        <h1 id="demo-title">Your users become your roadmap.</h1>
        <p className="intro">
          A user can report a bug, vote it up or down, and start the thread without leaving your
          app. The code, schema, adapters, prompts, and component stay in the app repo.
        </p>

        <dl className="facts">
          <div>
            <dt>Install</dt>
            <dd>5 minute glue</dd>
          </div>
          <div>
            <dt>Moat</dt>
            <dd>App-owned code</dd>
          </div>
          <div>
            <dt>Next</dt>
            <dd>GitHub + agents</dd>
          </div>
        </dl>

        <div className="repo-strip" aria-label="App-owned files">
          <span>schema.prisma</span>
          <span>route.ts</span>
          <span>permissions.ts</span>
          <span>feedback-widget.tsx</span>
        </div>
      </section>

      <section className="workspace" aria-label="Feedback workspace">
        <FeedbackWidget
          client={demoClient}
          title="Product feedback"
          description="Capture requests, bugs, and sharp edges from real users without sending them to a separate portal."
        />
      </section>

      <aside className="checklist" aria-label="Setup checklist">
        <p className="rail-label">Agent handoff</p>
        <h2>Generated prompts finish the glue.</h2>
        <ol>
          <li>Run <code>betterfeedback init</code></li>
          <li>Open the generated setup prompts</li>
          <li>Wire user, permission, and scope adapters</li>
          <li>Connect the Prisma repository</li>
          <li>Run <code>betterfeedback doctor</code></li>
        </ol>

        <div className="next-layer">
          <span>Next layer</span>
          <strong>GitHub issue linking + background agents</strong>
        </div>
      </aside>
    </main>
  </StrictMode>
);
