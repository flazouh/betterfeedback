-- Idempotent seed for the BetterFeedback proof board.
-- Run after migrations against a Postgres DATABASE_URL.

INSERT INTO "betterfeedback_boards" (
  "id",
  "slug",
  "name",
  "description",
  "visibility",
  "submissionMode",
  "votingMode",
  "votePresentation",
  "commentsEnabled",
  "defaultStatusId",
  "metadata",
  "createdAt",
  "updatedAt"
) VALUES (
  'board_default',
  'feedback',
  'Feedback',
  'Bugs, ideas, and product requests.',
  'authenticated',
  'public_post',
  'upvote_downvote',
  'net_score',
  true,
  'status_new',
  '{"source":"betterfeedback-example"}'::jsonb,
  '2026-06-07T00:00:00.000Z',
  '2026-06-07T00:00:00.000Z'
)
ON CONFLICT ("id") DO UPDATE SET
  "slug" = EXCLUDED."slug",
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "visibility" = EXCLUDED."visibility",
  "submissionMode" = EXCLUDED."submissionMode",
  "votingMode" = EXCLUDED."votingMode",
  "votePresentation" = EXCLUDED."votePresentation",
  "commentsEnabled" = EXCLUDED."commentsEnabled",
  "defaultStatusId" = EXCLUDED."defaultStatusId",
  "metadata" = EXCLUDED."metadata",
  "updatedAt" = EXCLUDED."updatedAt";

INSERT INTO "betterfeedback_statuses" (
  "id",
  "boardId",
  "name",
  "key",
  "position",
  "isDefault",
  "createdAt",
  "updatedAt"
) VALUES
  ('status_new', 'board_default', 'Under review', 'under_review', 0, true, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('status_planned', 'board_default', 'Planned', 'planned', 1, false, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('status_in_progress', 'board_default', 'In progress', 'in_progress', 2, false, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('status_shipped', 'board_default', 'Shipped', 'shipped', 3, false, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('status_closed', 'board_default', 'Closed', 'closed', 4, false, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z')
ON CONFLICT ("id") DO UPDATE SET
  "boardId" = EXCLUDED."boardId",
  "name" = EXCLUDED."name",
  "key" = EXCLUDED."key",
  "position" = EXCLUDED."position",
  "isDefault" = EXCLUDED."isDefault",
  "updatedAt" = EXCLUDED."updatedAt";
