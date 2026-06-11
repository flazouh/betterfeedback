-- BetterFeedback app-owned seed.
-- Review and adapt board ids, slugs, names, and scope before running in the host app.
-- Safe to rerun: rows are upserted by stable ids.

INSERT INTO "betterfeedback_boards" (
  "id",
  "slug",
  "name",
  "description",
  "icon",
  "color",
  "visibility",
  "submissionMode",
  "votingMode",
  "votePresentation",
  "commentsEnabled",
  "defaultStatusId",
  "scope",
  "metadata"
) VALUES (
  'board_default',
  'feedback',
  'Feedback',
  'Ideas, bugs, and product feedback',
  'message-square',
  '#f8f4e8',
  'authenticated',
  'public_post',
  'upvote_downvote',
  'net_score',
  true,
  'status_new',
  null,
  '{}'::jsonb
)
ON CONFLICT ("id") DO UPDATE SET
  "slug" = EXCLUDED."slug",
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "icon" = EXCLUDED."icon",
  "color" = EXCLUDED."color",
  "visibility" = EXCLUDED."visibility",
  "submissionMode" = EXCLUDED."submissionMode",
  "votingMode" = EXCLUDED."votingMode",
  "votePresentation" = EXCLUDED."votePresentation",
  "commentsEnabled" = EXCLUDED."commentsEnabled",
  "defaultStatusId" = EXCLUDED."defaultStatusId",
  "scope" = EXCLUDED."scope",
  "metadata" = EXCLUDED."metadata";

INSERT INTO "betterfeedback_statuses" (
  "id",
  "boardId",
  "name",
  "key",
  "color",
  "icon",
  "visibility",
  "behavior",
  "position",
  "isDefault"
) VALUES (
  'status_new',
  'board_default',
  'New',
  'under_review',
  '#f59e0b',
  'circle-dot',
  'public',
  '{"startsReview":true}'::jsonb,
  0,
  true
)
ON CONFLICT ("id") DO UPDATE SET
  "boardId" = EXCLUDED."boardId",
  "name" = EXCLUDED."name",
  "key" = EXCLUDED."key",
  "color" = EXCLUDED."color",
  "icon" = EXCLUDED."icon",
  "visibility" = EXCLUDED."visibility",
  "behavior" = EXCLUDED."behavior",
  "position" = EXCLUDED."position",
  "isDefault" = EXCLUDED."isDefault";
