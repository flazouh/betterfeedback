import type { ActivityEvent, BetterFeedbackRepository, ScopeRef, UserSnapshot } from "@betterfeedback/core";

export type RepositoryContractFactory = () => BetterFeedbackRepository | Promise<BetterFeedbackRepository>;

export type RepositoryContractSuiteOptions = {
  createRepository: RepositoryContractFactory;
  listActivityEvents?: (repository: BetterFeedbackRepository) => ActivityEvent[] | Promise<ActivityEvent[]>;
};

export type RepositoryContractResult = {
  scenarios: string[];
};

export const repositoryContractScenarios = [
  "default board and status discovery",
  "feedback CRUD and scope isolation",
  "vote counts and current user vote state",
  "comments and moderated visibility",
  "attachments and soft deletion",
  "notification preference upsert",
  "activity event write acceptance"
] as const;

export type RepositoryContractScenario = (typeof repositoryContractScenarios)[number];

export const runRepositoryContractSuite = async (
  options: RepositoryContractSuiteOptions
): Promise<RepositoryContractResult> => {
  await assertDefaultBoardAndStatus(options.createRepository);
  await assertFeedbackCrudAndScopeIsolation(options.createRepository);
  await assertVotes(options.createRepository);
  await assertComments(options.createRepository);
  await assertAttachments(options.createRepository);
  await assertNotificationPreferences(options.createRepository);
  await assertActivity(options.createRepository, options.listActivityEvents);

  return { scenarios: [...repositoryContractScenarios] };
};

const assertDefaultBoardAndStatus = async (createRepository: RepositoryContractFactory): Promise<void> => {
  const repository = await createRepository();
  const boards = await repository.listBoards();
  assert(boards.length >= 1, "Repository must expose at least one board.");

  const board = boards[0]!;
  assert(board.slug.length > 0, "Board slug must be populated.");
  assert(board.defaultStatusId.length > 0, "Board defaultStatusId must be populated.");

  const boardBySlug = await repository.getBoardBySlug(board.slug);
  assertEqual(boardBySlug?.id, board.id, "getBoardBySlug must return the default board.");

  const boardById = await repository.getBoardById(board.id);
  assertEqual(boardById?.slug, board.slug, "getBoardById must return the default board.");

  const defaultStatus = await repository.getDefaultStatus(board.id);
  assertEqual(defaultStatus?.id, board.defaultStatusId, "getDefaultStatus must return the board default status.");

  const statuses = await repository.listStatusesByBoard(board.id);
  assert(
    statuses.some((status) => status.id === board.defaultStatusId),
    "listStatusesByBoard must include the default status."
  );
};

const assertFeedbackCrudAndScopeIsolation = async (
  createRepository: RepositoryContractFactory
): Promise<void> => {
  const repository = await createRepository();
  const { boardId, statusId } = await getDefaultBoardContext(repository);
  const scope: ScopeRef = { type: "organization", id: "org_contract" };
  const author = user("user_author", "Ada Lovelace");

  const created = await repository.createFeedback({
    boardId,
    statusId,
    title: "Scoped feedback",
    description: "Keep tenant data isolated",
    metadata: { source: "contract" },
    priority: 2,
    author,
    scope
  });

  assert(created.id.length > 0, "createFeedback must assign an id.");
  assertEqual(created.scope?.id, scope.id, "createFeedback must persist scope.");
  assertEqual(created.author?.id, author.id, "createFeedback must persist author snapshots.");
  assertEqual(created.metadata?.source, "contract", "createFeedback must persist metadata.");

  const unscopedList = await repository.listFeedback({ boardId });
  assert(
    !unscopedList.some((item) => item.id === created.id),
    "listFeedback without scope must not leak scoped feedback."
  );

  const scopedList = await repository.listFeedback({ boardId, scope });
  assert(
    scopedList.some((item) => item.id === created.id),
    "listFeedback with matching scope must include scoped feedback."
  );

  const getWrongScope = await repository.getFeedbackById(created.id, { type: "organization", id: "other_org" });
  assertEqual(getWrongScope, null, "getFeedbackById must not leak feedback across scopes.");

  const updated = await repository.updateFeedback({
    feedbackId: created.id,
    scope,
    priority: 5,
    metadata: { source: "updated" }
  });

  assertEqual(updated.priority, 5, "updateFeedback must persist priority.");
  assertEqual(updated.metadata?.source, "updated", "updateFeedback must persist metadata replacements.");
};

const assertVotes = async (createRepository: RepositoryContractFactory): Promise<void> => {
  const repository = await createRepository();
  const { boardId, statusId } = await getDefaultBoardContext(repository);
  const feedback = await repository.createFeedback({ boardId, statusId, title: "Voting contract" });

  const upvoted = await repository.setVote({
    feedbackId: feedback.id,
    voterId: "user_one",
    value: 1,
    voter: user("user_one", "User One")
  });

  assertEqual(upvoted.upvotes, 1, "setVote must increment upvotes.");
  assertEqual(upvoted.downvotes, 0, "setVote must not increment downvotes for an upvote.");
  assertEqual(upvoted.score, 1, "setVote must update score after an upvote.");
  assertEqual(upvoted.currentUserVote, 1, "setVote must return the acting user's vote.");

  const downvoted = await repository.setVote({
    feedbackId: feedback.id,
    voterId: "user_two",
    value: -1
  });

  assertEqual(downvoted.upvotes, 1, "setVote must keep existing upvotes.");
  assertEqual(downvoted.downvotes, 1, "setVote must increment downvotes.");
  assertEqual(downvoted.score, 0, "setVote must calculate net score.");

  const votes = await repository.listVotes({ feedbackId: feedback.id });
  assertEqual(votes.length, 2, "listVotes must return persisted votes.");

  const cleared = await repository.setVote({
    feedbackId: feedback.id,
    voterId: "user_one",
    value: null
  });

  assertEqual(cleared.upvotes, 0, "setVote with null must clear the vote.");
  assertEqual(cleared.downvotes, 1, "setVote with null must keep other votes.");
  assertEqual(cleared.currentUserVote, null, "setVote with null must return null currentUserVote.");

  const listedForUser = await repository.listFeedback({ boardId, voterId: "user_two" });
  assertEqual(listedForUser[0]?.currentUserVote, -1, "listFeedback must include currentUserVote for voterId.");
};

const assertComments = async (createRepository: RepositoryContractFactory): Promise<void> => {
  const repository = await createRepository();
  const { boardId, statusId } = await getDefaultBoardContext(repository);
  const feedback = await repository.createFeedback({ boardId, statusId, title: "Comment contract" });

  const comment = await repository.createComment({
    feedbackId: feedback.id,
    body: "This matters",
    author: user("user_commenter", "Commenter")
  });

  assertEqual(comment.visibility, "visible", "createComment must create visible comments.");
  assertEqual(comment.author?.id, "user_commenter", "createComment must persist author snapshots.");

  const visibleComments = await repository.listComments({ feedbackId: feedback.id });
  assertEqual(visibleComments.length, 1, "listComments must include visible comments.");

  await repository.updateComment({ commentId: comment.id, visibility: "hidden" });

  const hiddenFromPublic = await repository.listComments({ feedbackId: feedback.id });
  assertEqual(hiddenFromPublic.length, 0, "listComments must hide moderated comments by default.");

  const visibleToModerators = await repository.listComments({
    feedbackId: feedback.id,
    includeModerated: true
  });
  assertEqual(visibleToModerators.length, 1, "listComments includeModerated must include hidden comments.");

  const refreshedFeedback = await repository.getFeedbackById(feedback.id);
  assertEqual(refreshedFeedback?.commentCount, 0, "commentCount must count only visible comments.");
};

const assertAttachments = async (createRepository: RepositoryContractFactory): Promise<void> => {
  const repository = await createRepository();
  const { boardId, statusId } = await getDefaultBoardContext(repository);
  const feedback = await repository.createFeedback({ boardId, statusId, title: "Attachment contract" });

  const attachment = await repository.createAttachment({
    feedbackId: feedback.id,
    objectKey: "feedback/contract/report.txt",
    fileName: "report.txt",
    contentType: "text/plain",
    byteSize: 42,
    uploader: user("user_uploader", "Uploader"),
    uploadUrl: "https://uploads.example/contract"
  });

  assertEqual(attachment.visibility, "visible", "createAttachment must create visible attachments.");
  assertEqual(attachment.uploader?.id, "user_uploader", "createAttachment must persist uploader snapshots.");

  const listed = await repository.listAttachments({ feedbackId: feedback.id });
  assertEqual(listed.length, 1, "listAttachments must include visible attachments.");

  const found = await repository.getAttachmentById(attachment.id);
  assertEqual(found?.objectKey, attachment.objectKey, "getAttachmentById must return the attachment.");

  const deleted = await repository.deleteAttachment({ attachmentId: attachment.id });
  assertEqual(deleted.visibility, "deleted", "deleteAttachment must soft-delete attachments.");

  const afterDelete = await repository.listAttachments({ feedbackId: feedback.id });
  assertEqual(afterDelete.length, 0, "listAttachments must hide deleted attachments.");
};

const assertNotificationPreferences = async (
  createRepository: RepositoryContractFactory
): Promise<void> => {
  const repository = await createRepository();
  const { boardId } = await getDefaultBoardContext(repository);

  const created = await repository.setNotificationPreference({
    userId: "user_notify",
    channel: "email",
    boardId,
    enabled: true
  });

  assertEqual(created.enabled, true, "setNotificationPreference must persist enabled preferences.");

  const updated = await repository.setNotificationPreference({
    userId: "user_notify",
    channel: "email",
    boardId,
    enabled: false
  });

  assertEqual(updated.id, created.id, "setNotificationPreference must upsert matching targets.");
  assertEqual(updated.enabled, false, "setNotificationPreference must update enabled state.");

  const found = await repository.getNotificationPreference({
    userId: "user_notify",
    channel: "email",
    boardId
  });
  assertEqual(found?.enabled, false, "getNotificationPreference must return the upserted preference.");

  const listed = await repository.listNotificationPreferences({ userId: "user_notify" });
  assertEqual(listed.length, 1, "listNotificationPreferences must filter by user.");
};

const assertActivity = async (
  createRepository: RepositoryContractFactory,
  listActivityEvents?: RepositoryContractSuiteOptions["listActivityEvents"]
): Promise<void> => {
  const repository = await createRepository();
  const event: ActivityEvent = {
    id: "activity_contract",
    name: "feedback.created",
    actor: user("user_actor", "Actor"),
    resource: { type: "feedback", id: "feedback_contract" },
    metadata: { contract: true },
    createdAt: new Date(0).toISOString()
  };

  await repository.recordActivity(event);

  if (listActivityEvents) {
    const events = await listActivityEvents(repository);
    assert(
      events.some((candidate) => candidate.id === event.id && candidate.name === event.name),
      "recordActivity must persist events when the suite is given a listActivityEvents hook."
    );
  }
};

const getDefaultBoardContext = async (
  repository: BetterFeedbackRepository
): Promise<{ boardId: string; statusId: string }> => {
  const board = (await repository.listBoards())[0];
  assert(board, "Repository contract scenarios require a default board.");

  const status = await repository.getDefaultStatus(board.id);
  assert(status, "Repository contract scenarios require a default status.");

  return {
    boardId: board.id,
    statusId: status.id
  };
};

const user = (id: string, name: string): UserSnapshot => ({
  id,
  displayName: name,
  email: `${id}@example.test`
});

const assert: (condition: unknown, message: string) => asserts condition = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const assertEqual = (actual: unknown, expected: unknown, message: string): void => {
  if (actual !== expected) {
    throw new Error(`${message} Expected ${format(expected)}, received ${format(actual)}.`);
  }
};

const format = (value: unknown): string => {
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
};

export type BetterFeedbackTestUtilsPackage = {
  name: "@betterfeedback/test-utils";
  role: "adapter-contracts";
  scenarios: readonly RepositoryContractScenario[];
};

export const betterFeedbackTestUtils: BetterFeedbackTestUtilsPackage = {
  name: "@betterfeedback/test-utils",
  role: "adapter-contracts",
  scenarios: repositoryContractScenarios
};
