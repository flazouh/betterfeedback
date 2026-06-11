import {
  changeFeedbackStatus,
  createAttachment,
  createAuthRequired,
  createComment,
  createDeleteAttachmentInput,
  createFeedback,
  createGetAttachmentAccessInput,
  createGetBoardInput,
  createInvalidRequest,
  createServerError,
  createListAttachmentsInput,
  createListBoardsInput,
  createListCommentsInput,
  createListFeedbackInput,
  decodeCreateAttachmentInput,
  decodeChangeFeedbackStatusInput,
  decodeCreateCommentInput,
  decodeCreateFeedbackInput,
  deleteAttachment,
  decodeMarkFeedbackDuplicateInput,
  decodeMergeFeedbackInput,
  decodeModerateCommentInput,
  decodeModerateFeedbackInput,
  decodeSetNotificationPreferenceInput,
  decodeUpdateFeedbackTriageInput,
  decodeVoteFeedbackInput,
  getBoard,
  getAttachmentAccess,
  listAttachments,
  listBoards,
  listComments,
  listFeedback,
  markFeedbackDuplicate,
  mapCreateAttachmentResult,
  mapCreateCommentResult,
  mapCreateFeedbackResult,
  mapDeleteAttachmentResult,
  mapGetBoardResult,
  mapGetAttachmentAccessResult,
  mapListBoardsResult,
  mapListAttachmentsResult,
  mapListCommentsResult,
  mapListFeedbackResult,
  mapModerateCommentResult,
  mapModerateFeedbackResult,
  mapSetNotificationPreferenceResult,
  mapUpdateFeedbackTriageResult,
  mapVoteFeedbackResult,
  mergeFeedback,
  moderateComment,
  moderateFeedback,
  setNotificationPreference,
  updateFeedbackTriage,
  voteFeedback,
  type BetterFeedbackApiResponse,
  type BetterFeedbackApiError,
  type BoardListPayload,
  type BoardPayload,
  type FeedbackCommentPayload,
  type FeedbackCommentsPayload,
  type FeedbackAttachmentPayload,
  type FeedbackAttachmentsPayload,
  type FeedbackCreatePayload,
  type FeedbackListPayload,
  type FeedbackModerationPayload,
  type NotificationPreferencePayload,
  type FeedbackVotePayload,
  type FeedbackServiceConfig,
  type RequestContext
} from "@betterfeedback/core";

export type BetterFeedbackHttpAdapter = {
  runtime: "fetch";
};

export const betterFeedbackHttp: BetterFeedbackHttpAdapter = {
  runtime: "fetch"
};

export type BetterFeedbackRouteOptions = {
  boardSlug?: string;
  requireUser?: boolean;
  context?: (request: Request) => RequestContext | Promise<RequestContext>;
};

export type BetterFeedbackRouteHandlers = {
  GET(request: Request): Promise<Response>;
  POST(request: Request): Promise<Response>;
  PUT(request: Request): Promise<Response>;
  PATCH(request: Request): Promise<Response>;
  DELETE(request: Request): Promise<Response>;
};

export type BetterFeedbackRequestHandler = (request: Request) => Promise<Response>;

const json = <T>(body: BetterFeedbackApiResponse<T>, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8"
    }
  });

const statusFor = (body: BetterFeedbackApiResponse<unknown>): number => {
  if (body.ok) return 200;

  switch (body.state) {
    case "invalid_request":
      return 400;
    case "auth_required":
      return 401;
    case "permission_denied":
      return 403;
    case "rate_limited":
      return 429;
    case "board_not_found":
    case "feedback_not_found":
    case "comment_not_found":
    case "attachment_not_found":
    case "status_not_found":
    case "merge_target_not_found":
      return 404;
    case "default_status_missing":
    case "scope_required":
    case "voting_disabled":
    case "comments_disabled":
    case "feedback_locked":
    case "storage_required":
      return 409;
    case "server_error":
      return 500;
  }

  return 500;
};

const headersToContext = (headers: Headers): NonNullable<RequestContext["headers"]> => {
  const result: Record<string, string> = {};

  headers.forEach((value, key) => {
    result[key] = value;
  });

  return result;
};

const createContext = async (
  request: Request,
  options: BetterFeedbackRouteOptions
): Promise<RequestContext> => {
  const extra = options.context ? await options.context(request) : {};
  const ctx: RequestContext = { ...extra };

  if (!ctx.headers) {
    ctx.headers = headersToContext(request.headers);
  }

  return ctx;
};

const jsonResponse = <T>(body: BetterFeedbackApiResponse<T>): Response => json(body, statusFor(body));

const isApiError = (value: unknown): value is BetterFeedbackApiError =>
  Boolean(value && typeof value === "object" && "ok" in value && (value as { ok: unknown }).ok === false);

const bodyHas = (body: unknown, key: string): boolean =>
  Boolean(body && typeof body === "object" && key in body);

export const createBetterFeedbackRouteHandlers = (
  config: FeedbackServiceConfig,
  options: BetterFeedbackRouteOptions = {}
): BetterFeedbackRouteHandlers => {
  const boardSlug = options.boardSlug ?? "feedback";
  const requireUser = options.requireUser ?? true;

  return {
    async GET(request) {
      const ctx = await createContext(request, options);
      const user = requireUser ? await config.currentUser(ctx) : undefined;

      if (requireUser && !user) {
        return jsonResponse<FeedbackListPayload>(createAuthRequired());
      }

      const url = new URL(request.url);
      const feedbackId = url.searchParams.get("feedbackId");
      const attachmentId = url.searchParams.get("attachmentId");
      const boardParam = url.searchParams.get("boardSlug");
      const wantsBoards = url.searchParams.get("boards") === "1";
      const wantsFeedbackList = url.searchParams.get("feedback") === "1";
      const includeModerated = url.searchParams.get("moderation") === "1";
      const wantsAttachments = url.searchParams.get("attachments") === "1";

      if (wantsBoards) {
        const result = await listBoards(config, createListBoardsInput(), ctx);
        return jsonResponse<BoardListPayload>(mapListBoardsResult(result));
      }

      if (boardParam && !wantsFeedbackList) {
        const result = await getBoard(config, createGetBoardInput(boardParam), ctx);
        return jsonResponse<BoardPayload>(mapGetBoardResult(result));
      }

      if (attachmentId) {
        const result = await getAttachmentAccess(config, createGetAttachmentAccessInput(attachmentId), ctx);
        return jsonResponse<FeedbackAttachmentPayload>(mapGetAttachmentAccessResult(result));
      }

      if (feedbackId && wantsAttachments) {
        const result = await listAttachments(config, createListAttachmentsInput(feedbackId), ctx);
        return jsonResponse<FeedbackAttachmentsPayload>(mapListAttachmentsResult(result));
      }

      if (feedbackId) {
        const result = await listComments(config, createListCommentsInput(feedbackId, includeModerated), ctx);
        return jsonResponse<FeedbackCommentsPayload>(mapListCommentsResult(result));
      }

      const result = await listFeedback(config, createListFeedbackInput(boardParam ?? boardSlug, includeModerated), ctx);
      return jsonResponse(mapListFeedbackResult(result));
    },

    async POST(request) {
      const ctx = await createContext(request, options);
      const user = requireUser ? await config.currentUser(ctx) : undefined;

      if (requireUser && !user) {
        return jsonResponse<FeedbackCreatePayload>(createAuthRequired());
      }

      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return jsonResponse<FeedbackCreatePayload>(createInvalidRequest("Request body must be JSON."));
      }

      const input = decodeCreateFeedbackInput(body, boardSlug);

      if (isApiError(input)) {
        return jsonResponse<FeedbackCreatePayload>(input);
      }

      const result = await createFeedback(config, input, ctx);
      return jsonResponse(mapCreateFeedbackResult(result));
    },

    async PUT(request) {
      const ctx = await createContext(request, options);
      const user = requireUser ? await config.currentUser(ctx) : undefined;

      if (requireUser && !user) {
        return jsonResponse<FeedbackCommentPayload>(createAuthRequired());
      }

      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return jsonResponse<FeedbackCommentPayload>(createInvalidRequest("Request body must be JSON."));
      }

      if (bodyHas(body, "fileName")) {
        const input = decodeCreateAttachmentInput(body);

        if (isApiError(input)) {
          return jsonResponse<FeedbackAttachmentPayload>(input);
        }

        const result = await createAttachment(config, input, ctx);
        return jsonResponse<FeedbackAttachmentPayload>(mapCreateAttachmentResult(result));
      }

      const input = decodeCreateCommentInput(body);

      if (isApiError(input)) {
        return jsonResponse<FeedbackCommentPayload>(input);
      }

      const result = await createComment(config, input, ctx);
      return jsonResponse(mapCreateCommentResult(result));
    },

    async PATCH(request) {
      const ctx = await createContext(request, options);
      const user = requireUser ? await config.currentUser(ctx) : undefined;

      if (requireUser && !user) {
        return jsonResponse<FeedbackVotePayload>(createAuthRequired());
      }

      let body: unknown;

      try {
        body = await request.json();
      } catch {
        return jsonResponse<FeedbackVotePayload>(createInvalidRequest("Request body must be JSON."));
      }

      if (bodyHas(body, "statusId")) {
        const input = decodeChangeFeedbackStatusInput(body);

        if (isApiError(input)) {
          return jsonResponse<FeedbackModerationPayload>(input);
        }

        const result = await changeFeedbackStatus(config, input, ctx);
        return jsonResponse(mapModerateFeedbackResult(result));
      }

      if (bodyHas(body, "commentId")) {
        const input = decodeModerateCommentInput(body);

        if (isApiError(input)) {
          return jsonResponse<FeedbackCommentPayload>(input);
        }

        const result = await moderateComment(config, input, ctx);
        return jsonResponse<FeedbackCommentPayload>(mapModerateCommentResult(result));
      }

      if (bodyHas(body, "triage")) {
        const input = decodeUpdateFeedbackTriageInput(body);

        if (isApiError(input)) {
          return jsonResponse<FeedbackModerationPayload>(input);
        }

        const result = await updateFeedbackTriage(config, input, ctx);
        return jsonResponse(mapUpdateFeedbackTriageResult(result));
      }

      if (bodyHas(body, "action")) {
        const input = decodeModerateFeedbackInput(body);

        if (isApiError(input)) {
          return jsonResponse<FeedbackModerationPayload>(input);
        }

        const result = await moderateFeedback(config, input, ctx);
        return jsonResponse(mapModerateFeedbackResult(result));
      }

      if (bodyHas(body, "duplicateOfId")) {
        const input = decodeMarkFeedbackDuplicateInput(body);

        if (isApiError(input)) {
          return jsonResponse<FeedbackModerationPayload>(input);
        }

        const result = await markFeedbackDuplicate(config, input, ctx);
        return jsonResponse(mapModerateFeedbackResult(result));
      }

      if (bodyHas(body, "targetFeedbackId")) {
        const input = decodeMergeFeedbackInput(body);

        if (isApiError(input)) {
          return jsonResponse<FeedbackModerationPayload>(input);
        }

        const result = await mergeFeedback(config, input, ctx);
        return jsonResponse(mapModerateFeedbackResult(result));
      }

      if (bodyHas(body, "notificationPreference")) {
        const input = decodeSetNotificationPreferenceInput(body, boardSlug);

        if (isApiError(input)) {
          return jsonResponse<NotificationPreferencePayload>(input);
        }

        const result = await setNotificationPreference(config, input, ctx);
        return jsonResponse(mapSetNotificationPreferenceResult(result));
      }

      const input = decodeVoteFeedbackInput(body);

      if (isApiError(input)) {
        return jsonResponse<FeedbackVotePayload>(input);
      }

      const result = await voteFeedback(config, input, ctx);
      return jsonResponse(mapVoteFeedbackResult(result));
    },

    async DELETE(request) {
      const ctx = await createContext(request, options);
      const user = requireUser ? await config.currentUser(ctx) : undefined;

      if (requireUser && !user) {
        return jsonResponse<FeedbackAttachmentPayload>(createAuthRequired());
      }

      const url = new URL(request.url);
      const attachmentId = url.searchParams.get("attachmentId");

      if (!attachmentId) {
        return jsonResponse<FeedbackAttachmentPayload>(createInvalidRequest("attachmentId is required."));
      }

      const result = await deleteAttachment(config, createDeleteAttachmentInput(attachmentId), ctx);
      return jsonResponse<FeedbackAttachmentPayload>(mapDeleteAttachmentResult(result));
    }
  };
};

export const createBetterFeedbackRequestHandler = (
  config: FeedbackServiceConfig,
  options: BetterFeedbackRouteOptions = {}
): BetterFeedbackRequestHandler => {
  const handlers = createBetterFeedbackRouteHandlers(config, options);

  return async (request) => {
    const method = request.method.toUpperCase();

    try {
      switch (method) {
        case "GET":
          return await handlers.GET(request);
        case "POST":
          return await handlers.POST(request);
        case "PUT":
          return await handlers.PUT(request);
        case "PATCH":
          return await handlers.PATCH(request);
        case "DELETE":
          return await handlers.DELETE(request);
        default:
          return new Response(
            JSON.stringify({
              ok: false,
              state: "invalid_request",
              message: `Unsupported BetterFeedback method: ${method}.`
            }),
            {
              status: 405,
              headers: {
                allow: "GET, POST, PUT, PATCH, DELETE",
                "content-type": "application/json; charset=utf-8"
              }
            }
          );
      }
    } catch (error) {
      return json(
        createServerError(
          error instanceof Error
            ? {
                name: error.name,
                message: error.message
              }
            : { message: String(error) }
        ),
        500
      );
    }
  };
};
