import type { ActivityEvent } from "./events";
import type {
  AttachmentRecord,
  Board,
  CommentRecord,
  FeedbackItem,
  NotificationPreferenceRecord,
  Status,
  VoteRecord
} from "./domain";
import type {
  AttachmentCreateRecord,
  AttachmentDeleteRecord,
  AttachmentListQuery,
  BetterFeedbackData,
  BetterFeedbackRepository,
  BoardListQuery,
  CommentCreateRecord,
  CommentListQuery,
  CommentUpdateRecord,
  FeedbackCreateRecord,
  FeedbackListQuery,
  FeedbackMergeDataRecord,
  FeedbackUpdateRecord,
  NotificationPreferenceListQuery,
  NotificationPreferenceQuery,
  NotificationPreferenceSetRecord,
  VoteListQuery,
  VoteSetRecord
} from "./repository";
import type { ScopeRef } from "./scope";

const now = () => new Date().toISOString();

const sameScope = (left: ScopeRef | undefined, right: ScopeRef | undefined): boolean => {
  if (!left && !right) return true;
  if (!left || !right) return false;
  return left.type === right.type && left.id === right.id;
};

export const createDefaultBetterFeedbackData = (createdAt = now()): BetterFeedbackData => {
  const boardId = "board_default";
  const statusId = "status_new";

  return {
    boards: [
      {
        id: boardId,
        slug: "feedback",
        name: "Feedback",
        description: "Product feedback and bug reports",
        icon: "message-square",
        color: "#2563eb",
        visibility: "authenticated",
        submissionMode: "public_post",
        votingMode: "upvote_downvote",
        votePresentation: "net_score",
        commentsEnabled: true,
        defaultStatusId: statusId,
        createdAt,
        updatedAt: createdAt
      }
    ],
    statuses: [
      {
        id: statusId,
        boardId,
        name: "New",
        key: "under_review",
        color: "#f59e0b",
        icon: "circle-dot",
        visibility: "public",
        behavior: { startsReview: true },
        position: 0,
        isDefault: true,
        createdAt,
        updatedAt: createdAt
      }
    ],
    feedback: [],
    votes: [],
    comments: [],
    attachments: [],
    notificationPreferences: [],
    activity: []
  };
};

export class InMemoryBetterFeedbackRepository implements BetterFeedbackRepository {
  readonly data: BetterFeedbackData;

  #feedbackSequence = 0;
  #commentSequence = 0;
  #attachmentSequence = 0;
  #notificationPreferenceSequence = 0;

  constructor(data: BetterFeedbackData = createDefaultBetterFeedbackData()) {
    this.data = data;
    this.data.notificationPreferences ??= [];
    this.#feedbackSequence = data.feedback.length;
    this.#commentSequence = data.comments.length;
    this.#attachmentSequence = data.attachments.length;
    this.#notificationPreferenceSequence = data.notificationPreferences.length;
  }

  async listBoards(query: BoardListQuery = {}): Promise<Board[]> {
    return this.data.boards.filter((board) => sameScope(board.scope, query.scope));
  }

  async getBoardBySlug(slug: string, scope?: ScopeRef | null): Promise<Board | null> {
    const normalizedScope = scope ?? undefined;

    return (
      this.data.boards.find((board) => board.slug === slug && sameScope(board.scope, normalizedScope)) ??
      null
    );
  }

  async getBoardById(id: string, scope?: ScopeRef | null): Promise<Board | null> {
    const normalizedScope = scope ?? undefined;

    return (
      this.data.boards.find((board) => board.id === id && sameScope(board.scope, normalizedScope)) ??
      null
    );
  }

  async getDefaultStatus(boardId: string): Promise<Status | null> {
    return this.data.statuses.find((status) => status.boardId === boardId && status.isDefault) ?? null;
  }

  async getStatusById(id: string): Promise<Status | null> {
    return this.data.statuses.find((status) => status.id === id) ?? null;
  }

  async listStatusesByBoard(boardId: string): Promise<Status[]> {
    return this.data.statuses
      .filter((status) => status.boardId === boardId)
      .sort((left, right) => left.position - right.position);
  }

  async getFeedbackById(
    id: string,
    scope?: ScopeRef | null,
    options: { includeModerated?: boolean } = {}
  ): Promise<FeedbackItem | null> {
    const normalizedScope = scope ?? undefined;
    const item = this.data.feedback.find(
      (feedback) =>
        feedback.id === id &&
        (options.includeModerated || feedback.visibility === "visible") &&
        sameScope(feedback.scope, normalizedScope)
    );
    return item ? this.#withResponseState(item, { scope: normalizedScope }) : null;
  }

  async createFeedback(input: FeedbackCreateRecord): Promise<FeedbackItem> {
    const timestamp = now();
    this.#feedbackSequence += 1;

    const item: FeedbackItem = {
      id: `feedback_${this.#feedbackSequence}`,
      boardId: input.boardId,
      statusId: input.statusId,
      title: input.title,
      visibility: input.visibility ?? "visible",
      upvotes: 0,
      downvotes: 0,
      score: 0,
      commentCount: 0,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    if (input.description !== undefined) {
      item.description = input.description;
    }

    if (input.metadata !== undefined) {
      item.metadata = input.metadata;
    }

    if (input.priority !== undefined) {
      item.priority = input.priority;
    }

    if (input.author) {
      item.author = input.author;
    }

    if (input.scope) {
      item.scope = input.scope;
    }

    this.data.feedback.push(item);
    return this.#withResponseState(item, { scope: input.scope });
  }

  async listFeedback(query: FeedbackListQuery): Promise<FeedbackItem[]> {
    return this.data.feedback
      .filter(
        (item) =>
          item.boardId === query.boardId &&
          (query.includeModerated || item.visibility === "visible") &&
          sameScope(item.scope, query.scope)
      )
      .sort((left, right) => {
        if (query.includeModerated) {
          const leftPriority = left.priority ?? Number.NEGATIVE_INFINITY;
          const rightPriority = right.priority ?? Number.NEGATIVE_INFINITY;
          if (rightPriority !== leftPriority) return rightPriority - leftPriority;
        }
        if (right.score !== left.score) return right.score - left.score;
        return 0;
      })
      .map((item) => this.#withResponseState(item, query));
  }

  async updateFeedback(input: FeedbackUpdateRecord): Promise<FeedbackItem> {
    const item = this.data.feedback.find(
      (feedback) => feedback.id === input.feedbackId && sameScope(feedback.scope, input.scope)
    );

    if (!item) {
      throw new Error("Feedback item not found");
    }

    if (input.statusId !== undefined) {
      item.statusId = input.statusId;
    }

    if (input.visibility !== undefined) {
      item.visibility = input.visibility;
    }

    if (input.lockedAt !== undefined) {
      item.lockedAt = input.lockedAt;
    }

    if (input.duplicateOfId !== undefined) {
      item.duplicateOfId = input.duplicateOfId;
    }

    if (input.mergedIntoId !== undefined) {
      item.mergedIntoId = input.mergedIntoId;
    }

    if (input.metadata !== undefined) {
      item.metadata = input.metadata;
    }

    if (input.priority !== undefined) {
      item.priority = input.priority;
    }

    item.updatedAt = now();
    return this.#withResponseState(item, { scope: input.scope });
  }

  async mergeFeedbackData(input: FeedbackMergeDataRecord): Promise<void> {
    const source = this.data.feedback.find(
      (item) => item.id === input.sourceFeedbackId && sameScope(item.scope, input.scope)
    );
    const target = this.data.feedback.find(
      (item) => item.id === input.targetFeedbackId && sameScope(item.scope, input.scope)
    );

    if (!source || !target) {
      throw new Error("Feedback item not found");
    }

    const timestamp = now();

    if (input.votes === "copy" || input.votes === "move") {
      const sourceVotes = this.data.votes.filter(
        (vote) => vote.feedbackId === source.id && sameScope(vote.scope, input.scope)
      );

      for (const vote of sourceVotes) {
        const targetVote = this.data.votes.find(
          (candidate) => candidate.feedbackId === target.id && candidate.voterId === vote.voterId
        );

        if (targetVote) {
          if (input.votes === "move") {
            this.data.votes = this.data.votes.filter((candidate) => candidate.id !== vote.id);
          }
          continue;
        }

        if (input.votes === "move") {
          vote.feedbackId = target.id;
          vote.updatedAt = timestamp;
        } else {
          this.data.votes.push({
            ...vote,
            id: `vote_${this.data.votes.length + 1}`,
            feedbackId: target.id,
            createdAt: timestamp,
            updatedAt: timestamp
          });
        }
      }

      this.#refreshVoteCounts(source, input.scope);
      this.#refreshVoteCounts(target, input.scope);
    }

    if (input.comments === "copy" || input.comments === "move") {
      const sourceComments = this.data.comments.filter(
        (comment) => comment.feedbackId === source.id && sameScope(comment.scope, input.scope)
      );

      for (const comment of sourceComments) {
        if (input.comments === "move") {
          comment.feedbackId = target.id;
          comment.updatedAt = timestamp;
        } else {
          this.#commentSequence += 1;
          this.data.comments.push({
            ...comment,
            id: `comment_${this.#commentSequence}`,
            feedbackId: target.id,
            createdAt: timestamp,
            updatedAt: timestamp
          });
        }
      }

      source.commentCount = this.#visibleCommentCount(source.id, input.scope);
      target.commentCount = this.#visibleCommentCount(target.id, input.scope);
    }

    if (input.attachments === "copy" || input.attachments === "move") {
      const sourceAttachments = this.data.attachments.filter(
        (attachment) => attachment.feedbackId === source.id && sameScope(attachment.scope, input.scope)
      );

      for (const attachment of sourceAttachments) {
        if (input.attachments === "move") {
          attachment.feedbackId = target.id;
          attachment.updatedAt = timestamp;
        } else {
          this.#attachmentSequence += 1;
          this.data.attachments.push({
            ...attachment,
            id: `attachment_${this.#attachmentSequence}`,
            feedbackId: target.id,
            createdAt: timestamp,
            updatedAt: timestamp
          });
        }
      }
    }

    source.updatedAt = timestamp;
    target.updatedAt = timestamp;
  }

  async setVote(input: VoteSetRecord): Promise<FeedbackItem> {
    const item = this.data.feedback.find(
      (feedback) => feedback.id === input.feedbackId && sameScope(feedback.scope, input.scope)
    );

    if (!item) {
      throw new Error("Feedback item not found");
    }

    const existing = this.data.votes.find(
      (vote) => vote.feedbackId === input.feedbackId && vote.voterId === input.voterId
    );
    const timestamp = now();

    if (input.value === null) {
      this.data.votes = this.data.votes.filter(
        (vote) => !(vote.feedbackId === input.feedbackId && vote.voterId === input.voterId)
      );
    } else if (existing) {
      existing.value = input.value;
      existing.updatedAt = timestamp;
      if (input.voter) {
        existing.voter = input.voter;
      }
    } else {
      const vote: VoteRecord = {
        id: `vote_${this.data.votes.length + 1}`,
        feedbackId: input.feedbackId,
        voterId: input.voterId,
        value: input.value,
        createdAt: timestamp,
        updatedAt: timestamp
      };

      if (input.voter) {
        vote.voter = input.voter;
      }

      if (input.scope) {
        vote.scope = input.scope;
      }

      this.data.votes.push(vote);
    }

    const itemVotes = this.data.votes.filter((vote) => vote.feedbackId === input.feedbackId);
    item.upvotes = itemVotes.filter((vote) => vote.value === 1).length;
    item.downvotes = itemVotes.filter((vote) => vote.value === -1).length;
    item.score = item.upvotes - item.downvotes;
    item.updatedAt = timestamp;

    return {
      ...this.#withResponseState(item, { scope: input.scope }),
      currentUserVote: input.value
    };
  }

  async listVotes(query: VoteListQuery): Promise<VoteRecord[]> {
    return this.data.votes.filter(
      (vote) => vote.feedbackId === query.feedbackId && sameScope(vote.scope, query.scope)
    );
  }

  async createComment(input: CommentCreateRecord): Promise<CommentRecord> {
    const feedback = this.data.feedback.find(
      (item) => item.id === input.feedbackId && sameScope(item.scope, input.scope)
    );

    if (!feedback) {
      throw new Error("Feedback item not found");
    }

    const timestamp = now();
    this.#commentSequence += 1;

    const comment: CommentRecord = {
      id: `comment_${this.#commentSequence}`,
      feedbackId: input.feedbackId,
      body: input.body,
      visibility: "visible",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    if (input.author) {
      comment.author = input.author;
    }

    if (input.scope) {
      comment.scope = input.scope;
    }

    this.data.comments.push(comment);
    feedback.commentCount = this.#visibleCommentCount(feedback.id, input.scope);
    feedback.updatedAt = timestamp;
    return comment;
  }

  async listComments(query: CommentListQuery): Promise<CommentRecord[]> {
    return this.data.comments.filter(
      (comment) =>
        comment.feedbackId === query.feedbackId &&
        (query.includeModerated ? comment.visibility !== "deleted" : comment.visibility === "visible") &&
        sameScope(comment.scope, query.scope)
    );
  }

  async getCommentById(id: string, scope?: ScopeRef | null): Promise<CommentRecord | null> {
    const normalizedScope = scope ?? undefined;
    return (
      this.data.comments.find(
        (comment) =>
          comment.id === id &&
          comment.visibility !== "deleted" &&
          sameScope(comment.scope, normalizedScope)
      ) ?? null
    );
  }

  async updateComment(input: CommentUpdateRecord): Promise<CommentRecord> {
    const comment = this.data.comments.find(
      (item) =>
        item.id === input.commentId &&
        item.visibility !== "deleted" &&
        sameScope(item.scope, input.scope)
    );

    if (!comment) {
      throw new Error("Comment not found");
    }

    const timestamp = now();

    if (input.visibility) {
      comment.visibility = input.visibility;
    }

    comment.updatedAt = timestamp;

    const feedback = this.data.feedback.find(
      (item) => item.id === comment.feedbackId && sameScope(item.scope, input.scope)
    );

    if (feedback) {
      feedback.commentCount = this.#visibleCommentCount(feedback.id, input.scope);
      feedback.updatedAt = timestamp;
    }

    return comment;
  }

  async createAttachment(input: AttachmentCreateRecord): Promise<AttachmentRecord> {
    const feedback = this.data.feedback.find(
      (item) => item.id === input.feedbackId && sameScope(item.scope, input.scope)
    );

    if (!feedback) {
      throw new Error("Feedback item not found");
    }

    const timestamp = now();
    this.#attachmentSequence += 1;

    const attachment: AttachmentRecord = {
      id: `attachment_${this.#attachmentSequence}`,
      feedbackId: input.feedbackId,
      objectKey: input.objectKey,
      fileName: input.fileName,
      contentType: input.contentType,
      byteSize: input.byteSize,
      visibility: "visible",
      createdAt: timestamp,
      updatedAt: timestamp
    };

    if (input.uploader) {
      attachment.uploader = input.uploader;
    }

    if (input.uploadUrl) {
      attachment.uploadUrl = input.uploadUrl;
    }

    if (input.scope) {
      attachment.scope = input.scope;
    }

    this.data.attachments.push(attachment);
    feedback.updatedAt = timestamp;
    return attachment;
  }

  async listAttachments(query: AttachmentListQuery): Promise<AttachmentRecord[]> {
    return this.data.attachments.filter(
      (attachment) =>
        attachment.feedbackId === query.feedbackId &&
        attachment.visibility === "visible" &&
        sameScope(attachment.scope, query.scope)
    );
  }

  async getAttachmentById(id: string, scope?: ScopeRef | null): Promise<AttachmentRecord | null> {
    const normalizedScope = scope ?? undefined;
    return (
      this.data.attachments.find(
        (attachment) =>
          attachment.id === id &&
          attachment.visibility === "visible" &&
          sameScope(attachment.scope, normalizedScope)
      ) ?? null
    );
  }

  async deleteAttachment(input: AttachmentDeleteRecord): Promise<AttachmentRecord> {
    const attachment = this.data.attachments.find(
      (item) =>
        item.id === input.attachmentId &&
        item.visibility === "visible" &&
        sameScope(item.scope, input.scope)
    );

    if (!attachment) {
      throw new Error("Attachment not found");
    }

    const timestamp = now();
    attachment.visibility = "deleted";
    attachment.updatedAt = timestamp;

    const feedback = this.data.feedback.find(
      (item) => item.id === attachment.feedbackId && sameScope(item.scope, input.scope)
    );

    if (feedback) {
      feedback.updatedAt = timestamp;
    }

    return attachment;
  }

  async setNotificationPreference(
    input: NotificationPreferenceSetRecord
  ): Promise<NotificationPreferenceRecord> {
    const timestamp = now();
    const existing = this.data.notificationPreferences.find((preference) =>
      this.#sameNotificationPreferenceTarget(preference, input)
    );

    if (existing) {
      existing.enabled = input.enabled;
      existing.updatedAt = timestamp;
      return existing;
    }

    this.#notificationPreferenceSequence += 1;

    const preference: NotificationPreferenceRecord = {
      id: `notification_preference_${this.#notificationPreferenceSequence}`,
      userId: input.userId,
      channel: input.channel,
      enabled: input.enabled,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    if (input.boardId !== undefined) {
      preference.boardId = input.boardId;
    }

    if (input.feedbackId !== undefined) {
      preference.feedbackId = input.feedbackId;
    }

    if (input.scope) {
      preference.scope = input.scope;
    }

    this.data.notificationPreferences.push(preference);
    return preference;
  }

  async getNotificationPreference(
    query: NotificationPreferenceQuery
  ): Promise<NotificationPreferenceRecord | null> {
    return (
      this.data.notificationPreferences.find((preference) =>
        this.#sameNotificationPreferenceTarget(preference, query)
      ) ?? null
    );
  }

  async listNotificationPreferences(
    query: NotificationPreferenceListQuery = {}
  ): Promise<NotificationPreferenceRecord[]> {
    return this.data.notificationPreferences.filter(
      (preference) =>
        (query.userId === undefined || preference.userId === query.userId) &&
        (query.boardId === undefined || preference.boardId === query.boardId) &&
        (query.feedbackId === undefined || preference.feedbackId === query.feedbackId) &&
        sameScope(preference.scope, query.scope)
    );
  }

  async recordActivity(event: ActivityEvent): Promise<void> {
    this.data.activity.push(event);
  }

  #sameNotificationPreferenceTarget(
    preference: NotificationPreferenceRecord,
    target: NotificationPreferenceQuery | NotificationPreferenceSetRecord
  ): boolean {
    return (
      preference.userId === target.userId &&
      preference.channel === target.channel &&
      (preference.boardId ?? null) === (target.boardId ?? null) &&
      (preference.feedbackId ?? null) === (target.feedbackId ?? null) &&
      sameScope(preference.scope, target.scope)
    );
  }

  #visibleCommentCount(feedbackId: string, scope?: ScopeRef): number {
    return this.data.comments.filter(
      (comment) =>
        comment.feedbackId === feedbackId &&
        comment.visibility === "visible" &&
        sameScope(comment.scope, scope)
    ).length;
  }

  #refreshVoteCounts(item: FeedbackItem, scope?: ScopeRef): void {
    const itemVotes = this.data.votes.filter(
      (vote) => vote.feedbackId === item.id && sameScope(vote.scope, scope)
    );
    item.upvotes = itemVotes.filter((vote) => vote.value === 1).length;
    item.downvotes = itemVotes.filter((vote) => vote.value === -1).length;
    item.score = item.upvotes - item.downvotes;
  }

  #withResponseState(
    item: FeedbackItem,
    query: { voterId?: string; scope?: ScopeRef | undefined }
  ): FeedbackItem {
    const vote = query.voterId
      ? this.data.votes.find(
          (record) => record.feedbackId === item.id && record.voterId === query.voterId
        )
      : undefined;

    return {
      ...item,
      commentCount: this.#visibleCommentCount(item.id, query.scope),
      ...(query.voterId ? { currentUserVote: vote?.value ?? null } : {})
    };
  }
}
