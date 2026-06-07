# BetterFeedback UI Setup Prompt

Place the app-owned BetterFeedback component where users naturally report bugs or suggest improvements.

Agent task:

1. Import `BetterFeedbackWidget` from `betterfeedback/components/feedback-widget`.
2. Render it inside an authenticated product page, settings page, command menu panel, or support drawer.
3. If `components.json` exists, read its shadcn aliases, Tailwind CSS path, style, and CSS-variable mode.
4. Prefer this app's local shadcn primitives, especially Button, Card, Badge, and the local `cn` utility. Match local spacing, typography, colors, radius, focus states, and dark-mode strategy.
5. If no shadcn setup exists, keep the Godmode fallback starter from `@betterfeedback/react` until the app has its own component system.
6. Keep the component app-owned. It may use `@betterfeedback/react` headless hooks or the starter `FeedbackWidget`, but local edits belong to this app.
7. Verify the UI can list feedback and submit a new item against `/api/betterfeedback/feedback`.

Constraints:

- Do not create a marketing landing page.
- Do not hide auth, permission, or scope failures; render clear product states.
- Keep text compact and action-oriented.
- Do not vendor a second design system into the app. Reuse the local one when present.
