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
) VALUES
  (
    'board_bug_reports',
    'bug-reports',
    'Bug Reports',
    'Broken flows, regressions, and product issues',
    'bug',
    '#f97316',
    'authenticated',
    'public_post',
    'upvote_downvote',
    'net_score',
    true,
    'status_bug_reported',
    null,
    '{}'::jsonb
  ),
  (
    'board_feature_requests',
    'feature-requests',
    'Feature Requests',
    'Product ideas, improvements, and user requests',
    'lightbulb',
    '#2563eb',
    'authenticated',
    'public_post',
    'upvote_downvote',
    'net_score',
    true,
    'status_feature_requested',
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
) VALUES
  ('status_bug_reported', 'board_bug_reports', 'Reported', 'under_review', '#f97316', 'circle-dot', 'public', '{"startsReview":true}'::jsonb, 0, true),
  ('status_bug_in_progress', 'board_bug_reports', 'In progress', 'in_progress', '#7c3aed', 'loader', 'public', '{"startsWork":true}'::jsonb, 1, false),
  ('status_bug_fixed', 'board_bug_reports', 'Fixed', 'shipped', '#059669', 'check', 'public', '{"shipsResolution":true}'::jsonb, 2, false),
  ('status_bug_closed', 'board_bug_reports', 'Closed', 'closed', '#64748b', 'archive', 'public', '{"endsReview":true}'::jsonb, 3, false),
  ('status_feature_requested', 'board_feature_requests', 'Requested', 'under_review', '#f59e0b', 'circle-dot', 'public', '{"startsReview":true}'::jsonb, 0, true),
  ('status_feature_planned', 'board_feature_requests', 'Planned', 'planned', '#2563eb', 'calendar', 'public', '{"commitsToRoadmap":true}'::jsonb, 1, false),
  ('status_feature_in_progress', 'board_feature_requests', 'In progress', 'in_progress', '#7c3aed', 'loader', 'public', '{"startsWork":true}'::jsonb, 2, false),
  ('status_feature_shipped', 'board_feature_requests', 'Shipped', 'shipped', '#059669', 'rocket', 'public', '{"shipsResolution":true}'::jsonb, 3, false),
  ('status_feature_closed', 'board_feature_requests', 'Closed', 'closed', '#64748b', 'archive', 'public', '{"endsReview":true}'::jsonb, 4, false)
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
