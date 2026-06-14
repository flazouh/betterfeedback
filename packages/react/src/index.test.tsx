import { afterEach, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FeedbackWidget,
  betterFeedbackReact,
  createBetterFeedbackClient,
  formatAdminUserSnapshot,
  formatFeedbackError,
  formatFeedbackVisibility,
  formatVotePresentation,
  getFeedbackSubmitState,
  sortFeedbackForDisplay,
  supportedMergePolicyOptions,
  useBetterFeedback
} from "./index";
import type { BetterFeedbackApiError, Board, FeedbackItem } from "@betterfeedback/core";
import type { BetterFeedbackClient } from "./client";

const feedbackItem: FeedbackItem = {
  id: "feedback_1",
  boardId: "board_1",
  statusId: "status_1",
  title: "Add GitHub issue linking",
  visibility: "visible" as const,
  upvotes: 3,
  downvotes: 1,
  score: 2,
  commentCount: 1,
  createdAt: "2026-06-07T00:00:00.000Z",
  updatedAt: "2026-06-07T00:00:00.000Z"
};

const board: Board = {
  id: "board_1",
  slug: "feedback",
  name: "Feedback",
  visibility: "authenticated",
  submissionMode: "public_post",
  votingMode: "upvote_downvote",
  votePresentation: "net_score",
  defaultStatusId: "status_1",
  createdAt: "2026-06-07T00:00:00.000Z",
  updatedAt: "2026-06-07T00:00:00.000Z"
};

const waitForEffects = () => new Promise((resolve) => setTimeout(resolve, 10));
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
};
let cleanupDom: (() => Promise<void>) | null = null;

const withDom = () => {
  const window = new Window({ url: "https://app.test" });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    navigator: globalThis.navigator,
    HTMLElement: globalThis.HTMLElement,
    Event: globalThis.Event,
    IS_REACT_ACT_ENVIRONMENT: (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
      .IS_REACT_ACT_ENVIRONMENT
  };

  Object.assign(globalThis, {
    IS_REACT_ACT_ENVIRONMENT: true,
    window,
    document: window.document,
    navigator: window.navigator,
    HTMLElement: window.HTMLElement,
    Event: window.Event
  });

  const container = window.document.createElement("div");
  window.document.body.appendChild(container);
  let root: Root | null = createRoot(container as unknown as Element);

  cleanupDom = async () => {
    await act(async () => {
      root?.unmount();
      await waitForEffects();
    });
    root = null;
    window.close();
    Object.assign(globalThis, previous);
  };

  return { container, root };
};

const createClient = (overrides: Partial<BetterFeedbackClient> = {}): BetterFeedbackClient => ({
  async listBoards() {
    return { ok: true, data: { boards: [board] } };
  },
  async getBoard() {
    return { ok: true, data: { board } };
  },
  async list() {
    return { ok: true, data: { feedback: [] } };
  },
  async create() {
    return { ok: true, data: { feedback: feedbackItem } };
  },
  async vote() {
    return { ok: true, data: { feedback: feedbackItem } };
  },
  async changeStatus() {
    return { ok: true, data: { feedback: { ...feedbackItem, statusId: "status_planned" } } };
  },
  async moderate() {
    return { ok: true, data: { feedback: { ...feedbackItem, visibility: "hidden" as const } } };
  },
  async updateTriage() {
    return { ok: true, data: { feedback: { ...feedbackItem, priority: 42 } } };
  },
  async markDuplicate() {
    return { ok: true, data: { feedback: { ...feedbackItem, duplicateOfId: "feedback_2" } } };
  },
  async merge() {
    return { ok: true, data: { feedback: { ...feedbackItem, mergedIntoId: "feedback_2" } } };
  },
  async setNotificationPreference() {
    return {
      ok: true,
      data: {
        preference: {
          id: "preference_1",
          userId: "user_1",
          channel: "email",
          enabled: false,
          boardId: "board_1",
          feedbackId: "feedback_1",
          createdAt: "2026-06-07T00:00:00.000Z",
          updatedAt: "2026-06-07T00:00:00.000Z"
        }
      }
    };
  },
  async listComments() {
    return { ok: true, data: { comments: [] } };
  },
  async comment() {
    return {
      ok: true,
      data: {
        comment: {
          id: "comment_1",
          feedbackId: "feedback_1",
          body: "Looks good",
          visibility: "visible",
          createdAt: "2026-06-07T00:00:00.000Z",
          updatedAt: "2026-06-07T00:00:00.000Z"
        }
      }
    };
  },
  async moderateComment() {
    return {
      ok: true,
      data: {
        comment: {
          id: "comment_1",
          feedbackId: "feedback_1",
          body: "Looks good",
          visibility: "hidden",
          createdAt: "2026-06-07T00:00:00.000Z",
          updatedAt: "2026-06-07T00:00:00.000Z"
        }
      }
    };
  },
  async createAttachment() {
    return {
      ok: true,
      data: {
        attachment: {
          id: "attachment_1",
          feedbackId: "feedback_1",
          objectKey: "feedback/feedback_1/bug.png",
          fileName: "bug.png",
          contentType: "image/png",
          byteSize: 42,
          visibility: "visible",
          uploadUrl: "https://storage.test/upload/bug.png",
          createdAt: "2026-06-07T00:00:00.000Z",
          updatedAt: "2026-06-07T00:00:00.000Z"
        }
      }
    };
  },
  async listAttachments() {
    return { ok: true, data: { attachments: [] } };
  },
  async getAttachmentAccess() {
    return {
      ok: true,
      data: {
        attachment: {
          id: "attachment_1",
          feedbackId: "feedback_1",
          objectKey: "feedback/feedback_1/bug.png",
          fileName: "bug.png",
          contentType: "image/png",
          byteSize: 42,
          visibility: "visible",
          accessUrl: "https://storage.test/download/bug.png",
          createdAt: "2026-06-07T00:00:00.000Z",
          updatedAt: "2026-06-07T00:00:00.000Z"
        }
      }
    };
  },
  async deleteAttachment() {
    return {
      ok: true,
      data: {
        attachment: {
          id: "attachment_1",
          feedbackId: "feedback_1",
          objectKey: "feedback/feedback_1/bug.png",
          fileName: "bug.png",
          contentType: "image/png",
          byteSize: 42,
          visibility: "deleted",
          createdAt: "2026-06-07T00:00:00.000Z",
          updatedAt: "2026-06-07T00:00:00.000Z"
        }
      }
    };
  },
  ...overrides
});

afterEach(async () => {
  await cleanupDom?.();
  cleanupDom = null;
});

test("declares the headless React surface", () => {
  expect(betterFeedbackReact).toEqual({
    surface: "headless-react",
    includes: ["client", "hook", "starter-widget"]
  });
});

test("client lists and creates feedback through the configured endpoint", async () => {
  const calls: { input: RequestInfo | URL; init?: RequestInit }[] = [];
  const client = createBetterFeedbackClient({
    endpoint: "/custom-feedback",
    fetch: async (input, init) => {
      calls.push({
        input,
        ...(init ? { init } : {})
      });

      return new Response(
        JSON.stringify({
          ok: true,
          data:
            init?.method === "PATCH" && String(init.body).includes("notificationPreference")
              ? {
                  preference: {
                    id: "preference_1",
                    userId: "user_1",
                    channel: "email",
                    enabled: false,
                    boardId: "board_1",
                    feedbackId: "feedback_1",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : init?.method === "PATCH" && String(init.body).includes("commentId")
              ? {
                  comment: {
                    id: "comment_1",
                    feedbackId: "feedback_1",
                    body: "Exactly this",
                    visibility: "hidden",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : init?.method === "PATCH"
              ? {
                  feedback: {
                    ...feedbackItem,
                    downvotes: 1,
                    score: 2,
                    currentUserVote: JSON.parse(String(init.body)).value,
                    ...JSON.parse(String(init.body))
                  }
                }
              : init?.method === "POST"
              ? { feedback: feedbackItem }
              : init?.method === "PUT" && String(init.body).includes("fileName")
              ? {
                  attachment: {
                    id: "attachment_1",
                    feedbackId: "feedback_1",
                    objectKey: "feedback/feedback_1/bug.png",
                    fileName: "bug.png",
                    contentType: "image/png",
                    byteSize: 42,
                    visibility: "visible",
                    uploadUrl: "https://storage.test/upload/bug.png",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : init?.method === "PUT"
              ? {
                  comment: {
                    id: "comment_1",
                    feedbackId: "feedback_1",
                    body: "Exactly this",
                    visibility: "visible",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : init?.method === "DELETE" && String(input).includes("attachmentId=")
              ? {
                  attachment: {
                    id: "attachment_1",
                    feedbackId: "feedback_1",
                    objectKey: "feedback/feedback_1/bug.png",
                    fileName: "bug.png",
                    contentType: "image/png",
                    byteSize: 42,
                    visibility: "deleted",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : String(input).includes("attachmentId=")
              ? {
                  attachment: {
                    id: "attachment_1",
                    feedbackId: "feedback_1",
                    objectKey: "feedback/feedback_1/bug.png",
                    fileName: "bug.png",
                    contentType: "image/png",
                    byteSize: 42,
                    visibility: "visible",
                    accessUrl: "https://storage.test/download/bug.png",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : String(input).includes("attachments=1")
              ? {
                  attachments: [
                    {
                      id: "attachment_1",
                      feedbackId: "feedback_1",
                      objectKey: "feedback/feedback_1/bug.png",
                      fileName: "bug.png",
                      contentType: "image/png",
                      byteSize: 42,
                      visibility: "visible",
                      createdAt: "2026-06-07T00:00:00.000Z",
                      updatedAt: "2026-06-07T00:00:00.000Z"
                    }
                  ]
                }
              : String(input).includes("boards=1")
              ? {
                  boards: [
                    {
                      id: "board_1",
                      slug: "feedback",
                      name: "Feedback",
                      visibility: "authenticated",
                      submissionMode: "public_post",
                      votingMode: "upvote_downvote",
                      defaultStatusId: "status_1",
                      createdAt: "2026-06-07T00:00:00.000Z",
                      updatedAt: "2026-06-07T00:00:00.000Z"
                    }
                  ]
                }
              : String(input).includes("feedback=1")
              ? { feedback: [feedbackItem] }
              : String(input).includes("boardSlug=")
              ? {
                  board: {
                    id: "board_1",
                    slug: "feedback",
                    name: "Feedback",
                    visibility: "authenticated",
                    submissionMode: "public_post",
                    votingMode: "upvote_downvote",
                    defaultStatusId: "status_1",
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                }
              : String(input).includes("feedbackId=")
              ? {
                  comments: [
                    {
                      id: "comment_1",
                      feedbackId: "feedback_1",
                      body: "Exactly this",
                      visibility: "visible",
                      createdAt: "2026-06-07T00:00:00.000Z",
                      updatedAt: "2026-06-07T00:00:00.000Z"
                    }
                  ]
                }
              : { feedback: [feedbackItem] }
        }),
        { headers: { "content-type": "application/json" } }
      );
    }
  });

  await expect(client.listBoards()).resolves.toMatchObject({
    ok: true,
    data: { boards: [{ id: "board_1", slug: "feedback" }] }
  });
  await expect(client.getBoard("feedback")).resolves.toMatchObject({
    ok: true,
    data: { board: { id: "board_1", slug: "feedback" } }
  });
  await expect(client.list()).resolves.toMatchObject({
    ok: true,
    data: { feedback: [{ id: "feedback_1" }] }
  });
  await expect(client.list({ boardSlug: "bugs" })).resolves.toMatchObject({
    ok: true,
    data: { feedback: [{ id: "feedback_1" }] }
  });
  await expect(client.list({ moderation: true })).resolves.toMatchObject({
    ok: true,
    data: { feedback: [{ id: "feedback_1" }] }
  });
  await expect(client.list({ boardSlug: "bugs", moderation: true })).resolves.toMatchObject({
    ok: true,
    data: { feedback: [{ id: "feedback_1" }] }
  });
  await expect(client.create({ title: "Add GitHub issue linking" })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1" } }
  });
  await expect(client.create({ title: "Report a crash", boardSlug: "bugs" })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1" } }
  });
  await expect(client.vote({ feedbackId: "feedback_1", value: -1 })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", currentUserVote: -1 } }
  });
  await expect(client.vote({ feedbackId: "feedback_1", value: null })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", currentUserVote: null } }
  });
  await expect(client.changeStatus({ feedbackId: "feedback_1", statusId: "status_planned" })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", statusId: "status_planned" } }
  });
  await expect(client.moderate({ feedbackId: "feedback_1", action: "hide" })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", action: "hide" } }
  });
  await expect(client.updateTriage({ feedbackId: "feedback_1", priority: 42 })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", priority: 42 } }
  });
  await expect(client.markDuplicate({ feedbackId: "feedback_1", duplicateOfId: "feedback_2" })).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", duplicateOfId: "feedback_2" } }
  });
  await expect(
    client.merge({
      feedbackId: "feedback_1",
      targetFeedbackId: "feedback_2",
      sourceState: "soft_delete",
      votes: "leave",
      comments: "leave",
      attachments: "leave"
    })
  ).resolves.toMatchObject({
    ok: true,
    data: { feedback: { id: "feedback_1", targetFeedbackId: "feedback_2" } }
  });
  await expect(
    client.setNotificationPreference({ feedbackId: "feedback_1", channel: "email", enabled: false })
  ).resolves.toMatchObject({
    ok: true,
    data: { preference: { id: "preference_1", enabled: false, feedbackId: "feedback_1" } }
  });
  await expect(
    client.setNotificationPreference({ boardSlug: "feedback", channel: "email", enabled: false })
  ).resolves.toMatchObject({
    ok: true,
    data: { preference: { id: "preference_1", enabled: false } }
  });
  await expect(client.comment({ feedbackId: "feedback_1", body: "Exactly this" })).resolves.toMatchObject({
    ok: true,
    data: { comment: { id: "comment_1" } }
  });
  await expect(client.moderateComment({ commentId: "comment_1", action: "hide" })).resolves.toMatchObject({
    ok: true,
    data: { comment: { id: "comment_1", visibility: "hidden" } }
  });
  await expect(client.listComments("feedback_1")).resolves.toMatchObject({
    ok: true,
    data: { comments: [{ id: "comment_1" }] }
  });
  await expect(client.listComments("feedback_1", { moderation: true })).resolves.toMatchObject({
    ok: true,
    data: { comments: [{ id: "comment_1" }] }
  });
  await expect(
    client.createAttachment({
      feedbackId: "feedback_1",
      fileName: "bug.png",
      contentType: "image/png",
      byteSize: 42
    })
  ).resolves.toMatchObject({
    ok: true,
    data: { attachment: { id: "attachment_1", uploadUrl: "https://storage.test/upload/bug.png" } }
  });
  await expect(client.listAttachments("feedback_1")).resolves.toMatchObject({
    ok: true,
    data: { attachments: [{ id: "attachment_1" }] }
  });
  await expect(client.getAttachmentAccess("attachment_1")).resolves.toMatchObject({
    ok: true,
    data: { attachment: { id: "attachment_1", accessUrl: "https://storage.test/download/bug.png" } }
  });
  await expect(client.deleteAttachment("attachment_1")).resolves.toMatchObject({
    ok: true,
    data: { attachment: { id: "attachment_1", visibility: "deleted" } }
  });

  expect(calls.map((call) => [call.input, call.init?.method])).toEqual([
    ["/custom-feedback?boards=1", "GET"],
    ["/custom-feedback?boardSlug=feedback", "GET"],
    ["/custom-feedback", "GET"],
    ["/custom-feedback?boardSlug=bugs&feedback=1", "GET"],
    ["/custom-feedback?moderation=1", "GET"],
    ["/custom-feedback?boardSlug=bugs&feedback=1&moderation=1", "GET"],
    ["/custom-feedback", "POST"],
    ["/custom-feedback", "POST"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback", "PUT"],
    ["/custom-feedback", "PATCH"],
    ["/custom-feedback?feedbackId=feedback_1", "GET"],
    ["/custom-feedback?feedbackId=feedback_1&moderation=1", "GET"],
    ["/custom-feedback", "PUT"],
    ["/custom-feedback?feedbackId=feedback_1&attachments=1", "GET"],
    ["/custom-feedback?attachmentId=attachment_1", "GET"],
    ["/custom-feedback?attachmentId=attachment_1", "DELETE"]
  ]);
  expect(calls[6]?.init?.body).toBe(JSON.stringify({ title: "Add GitHub issue linking" }));
  expect(calls[7]?.init?.body).toBe(JSON.stringify({ title: "Report a crash", boardSlug: "bugs" }));
  expect(calls[8]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", value: -1 }));
  expect(calls[9]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", value: null }));
  expect(calls[10]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", statusId: "status_planned" }));
  expect(calls[11]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", action: "hide" }));
  expect(calls[12]?.init?.body).toBe(JSON.stringify({ triage: true, feedbackId: "feedback_1", priority: 42 }));
  expect(calls[13]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", duplicateOfId: "feedback_2" }));
  expect(calls[14]?.init?.body).toBe(
    JSON.stringify({
      feedbackId: "feedback_1",
      targetFeedbackId: "feedback_2",
      sourceState: "soft_delete",
      votes: "leave",
      comments: "leave",
      attachments: "leave"
    })
  );
  expect(calls[15]?.init?.body).toBe(
    JSON.stringify({
      notificationPreference: true,
      feedbackId: "feedback_1",
      channel: "email",
      enabled: false
    })
  );
  expect(calls[16]?.init?.body).toBe(
    JSON.stringify({
      notificationPreference: true,
      boardSlug: "feedback",
      channel: "email",
      enabled: false
    })
  );
  expect(calls[17]?.init?.body).toBe(JSON.stringify({ feedbackId: "feedback_1", body: "Exactly this" }));
  expect(calls[18]?.init?.body).toBe(JSON.stringify({ commentId: "comment_1", action: "hide" }));
  expect(calls[21]?.init?.body).toBe(
    JSON.stringify({
      feedbackId: "feedback_1",
      fileName: "bug.png",
      contentType: "image/png",
      byteSize: 42
    })
  );
});

test("client returns invalid_request for malformed API JSON", async () => {
  const client = createBetterFeedbackClient({
    fetch: async () => new Response("nope")
  });

  await expect(client.list()).resolves.toMatchObject({
    ok: false,
    state: "invalid_request"
  });
});

test("hook loads feedback for the configured board slug", async () => {
  const listCalls: Array<{ boardSlug?: string; moderation?: boolean } | undefined> = [];
  const commentListCalls: Array<{ moderation?: boolean } | undefined> = [];
  let renderedStatusName = "";
  const { root } = withDom();
  const client = createClient({
    async list(options) {
      listCalls.push(options);
      return {
        ok: true,
        data: {
          feedback: [feedbackItem],
          statuses: [{ id: "status_1", boardId: "board_1", name: "Needs triage", key: "under_review", position: 0, isDefault: true, createdAt: "2026-06-07T00:00:00.000Z", updatedAt: "2026-06-07T00:00:00.000Z" }]
        }
      };
    },
    async getBoard(boardSlug) {
      return { ok: true, data: { board: { ...board, slug: boardSlug } } };
    },
    async listComments(_feedbackId, options) {
      commentListCalls.push(options);
      return { ok: true, data: { comments: [] } };
    }
  });

  const HookProbe = () => {
    const state = useBetterFeedback({
      boardSlug: "bugs",
      moderation: true,
      client
    });
    renderedStatusName = state.statuses[0]?.name ?? "";
    return null;
  };

  await act(async () => {
    root.render(<HookProbe />);
    await waitForEffects();
  });

  expect(listCalls).toEqual([{ boardSlug: "bugs", moderation: true }]);
  expect(commentListCalls).toEqual([{ moderation: true }]);
  expect(renderedStatusName).toBe("Needs triage");
});

test("hook ignores stale refresh responses after board slug changes", async () => {
  const bugsList = deferred<Awaited<ReturnType<BetterFeedbackClient["list"]>>>();
  const bugsBoard = deferred<Awaited<ReturnType<BetterFeedbackClient["getBoard"]>>>();
  let renderedBoardSlug = "";
  let renderedFeedbackTitle = "";
  let renderedLoading = true;
  const { root } = withDom();
  const listResultFor = (slug: string) => ({
    ok: true as const,
    data: {
      feedback: [{ ...feedbackItem, id: `feedback_${slug}`, boardId: `board_${slug}`, title: `${slug} feedback` }],
      statuses: []
    }
  });
  const boardResultFor = (slug: string) => ({
    ok: true as const,
    data: { board: { ...board, id: `board_${slug}`, slug, name: `${slug} board` } }
  });
  const client = createClient({
    async list(options) {
      return options?.boardSlug === "bugs" ? bugsList.promise : listResultFor(options?.boardSlug ?? "default");
    },
    async getBoard(boardSlug) {
      return boardSlug === "bugs" ? bugsBoard.promise : boardResultFor(boardSlug);
    }
  });

  const HookProbe = ({ boardSlug }: { boardSlug: string }) => {
    const state = useBetterFeedback({ boardSlug, client });
    renderedBoardSlug = state.currentBoard?.slug ?? "";
    renderedFeedbackTitle = state.feedback[0]?.title ?? "";
    renderedLoading = state.loading;
    return null;
  };

  await act(async () => {
    root.render(<HookProbe boardSlug="bugs" />);
    await waitForEffects();
  });

  await act(async () => {
    root.render(<HookProbe boardSlug="features" />);
    await waitForEffects();
  });

  expect(renderedBoardSlug).toBe("features");
  expect(renderedFeedbackTitle).toBe("features feedback");
  expect(renderedLoading).toBe(false);

  await act(async () => {
    bugsList.resolve(listResultFor("bugs"));
    bugsBoard.resolve(boardResultFor("bugs"));
    await waitForEffects();
  });

  expect(renderedBoardSlug).toBe("features");
  expect(renderedFeedbackTitle).toBe("features feedback");
  expect(renderedLoading).toBe(false);
});

test("hook removes deleted attachments from local state", async () => {
  let attachmentCount = -1;
  let runDelete: (() => Promise<boolean>) | null = null;
  const { root } = withDom();
  const client = createClient({
    async listAttachments() {
      return {
        ok: true,
        data: {
          attachments: [
            {
              id: "attachment_1",
              feedbackId: "feedback_1",
              objectKey: "feedback/feedback_1/bug.png",
              fileName: "bug.png",
              contentType: "image/png",
              byteSize: 42,
              visibility: "visible" as const,
              createdAt: "2026-06-07T00:00:00.000Z",
              updatedAt: "2026-06-07T00:00:00.000Z"
            }
          ]
        }
      };
    }
  });

  const HookProbe = () => {
    const state = useBetterFeedback({ client, autoLoad: false });
    attachmentCount = state.attachmentsByFeedbackId.feedback_1?.length ?? 0;
    runDelete = async () => {
      await state.loadAttachments("feedback_1");
      return state.deleteAttachment("attachment_1");
    };
    return null;
  };

  await act(async () => {
    root.render(<HookProbe />);
    await waitForEffects();
  });

  await act(async () => {
    expect(await runDelete?.()).toBe(true);
    await waitForEffects();
  });

  expect(attachmentCount).toBe(0);
});

test("hook upgrades listed attachment metadata with an access URL", async () => {
  let attachmentUrl = "";
  let runAccess: (() => Promise<string | undefined>) | null = null;
  const { root } = withDom();
  const client = createClient({
    async listAttachments() {
      return {
        ok: true,
        data: {
          attachments: [
            {
              id: "attachment_1",
              feedbackId: "feedback_1",
              objectKey: "feedback/feedback_1/bug.png",
              fileName: "bug.png",
              contentType: "image/png",
              byteSize: 42,
              visibility: "visible" as const,
              createdAt: "2026-06-07T00:00:00.000Z",
              updatedAt: "2026-06-07T00:00:00.000Z"
            }
          ]
        }
      };
    }
  });

  const HookProbe = () => {
    const state = useBetterFeedback({ client, autoLoad: false });
    attachmentUrl = state.attachmentsByFeedbackId.feedback_1?.[0]?.accessUrl ?? "";
    runAccess = async () => {
      await state.loadAttachments("feedback_1");
      const attachment = await state.getAttachmentAccess("attachment_1");
      return attachment?.accessUrl;
    };
    return null;
  };

  await act(async () => {
    root.render(<HookProbe />);
    await waitForEffects();
  });

  await act(async () => {
    expect(await runAccess?.()).toBe("https://storage.test/download/bug.png");
    await waitForEffects();
  });

  expect(attachmentUrl).toBe("https://storage.test/download/bug.png");
});

test("hook refreshes visible comments after comment moderation", async () => {
  let commentCount = -1;
  let runModeration: (() => Promise<boolean>) | null = null;
  let listCalls = 0;
  const { root } = withDom();
  const client = createClient({
    async listComments() {
      listCalls += 1;
      return {
        ok: true,
        data: {
          comments:
            listCalls === 1
              ? [
                  {
                    id: "comment_1",
                    feedbackId: "feedback_1",
                    body: "Needs moderation",
                    visibility: "visible" as const,
                    createdAt: "2026-06-07T00:00:00.000Z",
                    updatedAt: "2026-06-07T00:00:00.000Z"
                  }
                ]
              : []
        }
      };
    },
    async moderateComment() {
      return {
        ok: true,
        data: {
          comment: {
            id: "comment_1",
            feedbackId: "feedback_1",
            body: "Needs moderation",
            visibility: "hidden" as const,
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    }
  });

  const HookProbe = () => {
    const state = useBetterFeedback({ client, autoLoad: false });
    commentCount = state.commentsByFeedbackId.feedback_1?.length ?? 0;
    runModeration = async () => {
      await state.loadComments("feedback_1");
      return state.moderateComment({ commentId: "comment_1", action: "hide" });
    };
    return null;
  };

  await act(async () => {
    root.render(<HookProbe />);
    await waitForEffects();
  });

  await act(async () => {
    expect(await runModeration?.()).toBe(true);
    await waitForEffects();
  });

  expect(commentCount).toBe(0);
});

test("hook keeps hidden comments available in moderation mode", async () => {
  let commentVisibility = "";
  let runModeration: (() => Promise<boolean>) | null = null;
  let listCalls = 0;
  const { root } = withDom();
  const client = createClient({
    async listComments() {
      listCalls += 1;
      return {
        ok: true,
        data: {
          comments: [
            {
              id: "comment_1",
              feedbackId: "feedback_1",
              body: "Needs moderation",
              visibility: listCalls === 1 ? ("visible" as const) : ("hidden" as const),
              createdAt: "2026-06-07T00:00:00.000Z",
              updatedAt: "2026-06-07T00:00:00.000Z"
            }
          ]
        }
      };
    },
    async moderateComment() {
      return {
        ok: true,
        data: {
          comment: {
            id: "comment_1",
            feedbackId: "feedback_1",
            body: "Needs moderation",
            visibility: "hidden" as const,
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    }
  });

  const HookProbe = () => {
    const state = useBetterFeedback({ client, autoLoad: false, moderation: true });
    commentVisibility = state.commentsByFeedbackId.feedback_1?.[0]?.visibility ?? "";
    runModeration = async () => {
      await state.loadComments("feedback_1");
      return state.moderateComment({ commentId: "comment_1", action: "hide" });
    };
    return null;
  };

  await act(async () => {
    root.render(<HookProbe />);
    await waitForEffects();
  });

  await act(async () => {
    expect(await runModeration?.()).toBe(true);
    await waitForEffects();
  });

  expect(commentVisibility).toBe("hidden");
});

test("sorts feedback by score and recency for display", () => {
  expect(
    sortFeedbackForDisplay([
      { ...feedbackItem, id: "older", score: 1, createdAt: "2026-06-01T00:00:00.000Z" },
      { ...feedbackItem, id: "newer", score: 1, createdAt: "2026-06-07T00:00:00.000Z" },
      { ...feedbackItem, id: "top", score: 5, createdAt: "2026-06-02T00:00:00.000Z" }
    ]).map((item: FeedbackItem) => item.id)
  ).toEqual(["top", "newer", "older"]);
});

test("formats vote presentation from board policy", () => {
  expect(formatVotePresentation(feedbackItem, { votingMode: "upvote_only", votePresentation: "supporter_count" })).toEqual({
    presentation: "supporter_count",
    value: "3",
    label: "supporters",
    ariaLabel: "3 supporters",
    canUpvote: true,
    canDownvote: false,
    canClearVote: false
  });
  expect(formatVotePresentation(feedbackItem, { votingMode: "upvote_downvote", votePresentation: "separate_counts" })).toMatchObject({
    value: "3/1",
    label: "up / down",
    ariaLabel: "3 upvotes and 1 downvotes",
    canDownvote: true
  });
  expect(
    formatVotePresentation(
      { ...feedbackItem, currentUserVote: -1 },
      { votingMode: "upvote_downvote", votePresentation: "current_user_only" }
    )
  ).toMatchObject({
    value: "Down",
    label: "your vote",
    ariaLabel: "Your vote: down",
    canClearVote: true
  });
  expect(formatVotePresentation(feedbackItem, { votingMode: "disabled", votePresentation: "net_score" })).toMatchObject({
    value: "2",
    label: "score",
    canUpvote: false,
    canDownvote: false
  });
});

test("formats moderated hidden feedback as pending moderation", () => {
  expect(
    formatFeedbackVisibility(
      { ...feedbackItem, visibility: "hidden" },
      { submissionMode: "moderated_post" }
    )
  ).toEqual({
    value: "hidden",
    label: "Pending moderation",
    ariaLabel: "Pending moderation",
    isPendingModeration: true
  });
  expect(formatFeedbackVisibility({ ...feedbackItem, visibility: "hidden" }, { submissionMode: "public_post" })).toMatchObject({
    label: "Hidden",
    isPendingModeration: false
  });
});

test("formats feedback errors and submit states for generated UI", () => {
  expect(
    formatFeedbackError({
      ok: false,
      state: "auth_required",
      message: "Sign in before using BetterFeedback."
    })
  ).toEqual({
    tone: "info",
    title: "Sign in required",
    message: "Sign in before using BetterFeedback.",
    actionLabel: "Sign in"
  });
  expect(
    formatFeedbackError({
      ok: false,
      state: "storage_required",
      message: "BetterFeedback storage is not configured for attachments."
    })
  ).toEqual({
    tone: "warning",
    title: "Storage not configured",
    message: "BetterFeedback storage is not configured for attachments.",
    actionLabel: "Open storage setup"
  });
  expect(
    getFeedbackSubmitState({
      submitting: false,
      error: {
        ok: false,
        state: "permission_denied",
        message: "You do not have permission to perform this BetterFeedback action."
      }
    })
  ).toEqual({
    disabled: true,
    label: "Permission required",
    reason: "permission_denied"
  });
  expect(
    getFeedbackSubmitState({
      submitting: false,
      error: {
        ok: false,
        state: "storage_required",
        message: "BetterFeedback storage is not configured for attachments."
      }
    })
  ).toEqual({ disabled: false, label: "Send feedback" });
  expect(getFeedbackSubmitState({ submitting: true })).toEqual({
    disabled: true,
    label: "Sending...",
    reason: "submitting"
  });
});

test("declares supported merge policies for admin UI", () => {
  expect(supportedMergePolicyOptions).toEqual([
    {
      value: "leave",
      label: "Leave in place",
      description: "Record the merge without moving or copying votes, comments, or attachments."
    },
    {
      value: "copy",
      label: "Copy into target",
      description: "Duplicate source votes, comments, or attachment metadata onto the target while leaving source data in place."
    },
    {
      value: "move",
      label: "Move into target",
      description: "Reassign source votes, comments, or attachment metadata onto the target."
    }
  ]);
});

test("formats admin user snapshots with permitted voter context", () => {
  expect(
    formatAdminUserSnapshot(
      {
        id: "user_1",
        displayName: "Ada",
        email: "ada@example.com",
        customer: { plan: "enterprise", seats: 42 }
      },
      "user_1"
    )
  ).toEqual({
    primary: "Ada",
    secondary: "ada@example.com | plan: enterprise | seats: 42"
  });
  expect(formatAdminUserSnapshot(undefined, "user_2")).toEqual({ primary: "user_2" });
});

test("starter widget renders typed load failures", async () => {
  const cases: BetterFeedbackApiError[] = [
    {
      ok: false,
      state: "auth_required",
      message: "Sign in before using BetterFeedback."
    },
    {
      ok: false,
      state: "permission_denied",
      message: "You do not have permission to perform this BetterFeedback action.",
      reason: "permission_denied"
    },
    {
      ok: false,
      state: "rate_limited",
      message: "Too many BetterFeedback requests. Try again later.",
      reason: "feedback.create"
    }
  ];

  for (const error of cases) {
    const { container, root } = withDom();

    await act(async () => {
      root.render(
        <FeedbackWidget
          client={createClient({
            async list() {
              return error;
            }
          })}
        />
      );
      await waitForEffects();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(error.message);
    await cleanupDom?.();
    cleanupDom = null;
  }
});

test("starter widget disables submission for blocking setup states", async () => {
  const { container, root } = withDom();

  await act(async () => {
    root.render(
      <FeedbackWidget
        client={createClient({
          async list() {
            return {
              ok: false,
              state: "auth_required",
              message: "Sign in before using BetterFeedback."
            };
          }
        })}
      />
    );
    await waitForEffects();
  });

  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Sign in required: Sign in before using BetterFeedback."
  );
  expect(container.querySelector('button[type="submit"]')?.textContent).toBe("Sign in to send");
  expect(container.querySelector('button[type="submit"]')?.hasAttribute("disabled")).toBe(true);
});

test("starter widget renders voting-disabled interaction failures", async () => {
  const { container, root } = withDom();

  await act(async () => {
    root.render(
      <FeedbackWidget
        client={createClient({
          async list() {
            return { ok: true, data: { feedback: [feedbackItem] } };
          },
          async vote() {
            return {
              ok: false,
              state: "voting_disabled",
              message: "Voting is disabled for this feedback board."
            };
          }
        })}
      />
    );
    await waitForEffects();
  });

  const button = container.querySelector('button[aria-label="Downvote Add GitHub issue linking"]');

  expect(button).not.toBeNull();

  await act(async () => {
    button?.dispatchEvent(new window.Event("click", { bubbles: true }) as never);
    await waitForEffects();
  });

  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "Voting is disabled for this feedback board."
  );
});

test("starter widget renders disabled voting as a passive board state", async () => {
  const { container, root } = withDom();

  await act(async () => {
    root.render(
      <FeedbackWidget
        client={createClient({
          async listBoards() {
            return { ok: true, data: { boards: [{ ...board, votingMode: "disabled" }] } };
          },
          async list() {
            return { ok: true, data: { feedback: [feedbackItem] } };
          }
        })}
      />
    );
    await waitForEffects();
  });

  expect(container.textContent).toContain("Voting disabled");
  expect(container.querySelector('button[aria-label="Upvote Add GitHub issue linking"]')).toBeNull();
  expect(container.querySelector('button[aria-label="Downvote Add GitHub issue linking"]')).toBeNull();
});

test("starter widget hides the comment form for locked feedback", async () => {
  const { container, root } = withDom();

  await act(async () => {
    root.render(
      <FeedbackWidget
        client={createClient({
          async list() {
            return {
              ok: true,
              data: {
                feedback: [
                  {
                    ...feedbackItem,
                    lockedAt: "2026-06-07T01:00:00.000Z"
                  }
                ]
              }
            };
          }
        })}
      />
    );
    await waitForEffects();
  });

  expect(container.textContent).toContain("Comments are locked.");
  expect(container.querySelector('form[aria-label="Comment on Add GitHub issue linking"]')).toBeNull();
});

test("starter widget renders disabled comments as a passive board state", async () => {
  const { container, root } = withDom();

  await act(async () => {
    root.render(
      <FeedbackWidget
        client={createClient({
          async listBoards() {
            return { ok: true, data: { boards: [{ ...board, commentsEnabled: false }] } };
          },
          async list() {
            return { ok: true, data: { feedback: [feedbackItem] } };
          }
        })}
      />
    );
    await waitForEffects();
  });

  expect(container.textContent).toContain("Comments are disabled.");
  expect(container.querySelector('form[aria-label="Comment on Add GitHub issue linking"]')).toBeNull();
});

test("starter widget renders item-local attachment failure states", async () => {
  const { container, root } = withDom();

  await act(async () => {
    root.render(
      <FeedbackWidget
        client={createClient({
          async list() {
            return { ok: true, data: { feedback: [feedbackItem] } };
          },
          async createAttachment() {
            return {
              ok: false,
              state: "invalid_request",
              message: "Attachment type or size is not allowed."
            };
          }
        })}
      />
    );
    await waitForEffects();
  });

  const input = container.querySelector('input[aria-label="Attach file to Add GitHub issue linking"]');
  expect(input).not.toBeNull();
  Object.defineProperty(input, "files", {
    configurable: true,
    value: [new window.File(["oversized"], "too-large.png", { type: "image/png" })]
  });

  await act(async () => {
    input?.dispatchEvent(new window.Event("change", { bubbles: true }) as never);
    await waitForEffects();
  });

  expect(container.textContent).toContain(
    "Attachment upload was not prepared. Check the file type, size, and storage setup."
  );
});

test("starter widget labels moderated hidden feedback as pending", async () => {
  const { container, root } = withDom();

  await act(async () => {
    root.render(
      <FeedbackWidget
        client={createClient({
          async listBoards() {
            return {
              ok: true,
              data: {
                boards: [{ ...board, submissionMode: "moderated_post" }]
              }
            };
          },
          async list() {
            return {
              ok: true,
              data: {
                feedback: [{ ...feedbackItem, visibility: "hidden" }]
              }
            };
          }
        })}
      />
    );
    await waitForEffects();
  });

  expect(container.textContent).toContain("Pending moderation");
  expect(container.textContent).not.toContain("hidden");
});

test("renders the starter widget shell", () => {
  const client = {
    async listBoards() {
      return { ok: true as const, data: { boards: [] } };
    },
    async getBoard() {
      return {
        ok: true as const,
        data: {
          board: {
            id: "board_1",
            slug: "feedback",
            name: "Feedback",
            visibility: "authenticated" as const,
            submissionMode: "public_post" as const,
            votingMode: "upvote_downvote" as const,
            votePresentation: "net_score" as const,
            defaultStatusId: "status_1",
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    },
    async list() {
      return { ok: true as const, data: { feedback: [] } };
    },
    async create() {
      return { ok: true as const, data: { feedback: feedbackItem } };
    },
    async vote() {
      return {
        ok: true as const,
        data: { feedback: { ...feedbackItem, downvotes: 1, score: -1 } }
      };
    },
    async changeStatus() {
      return { ok: true as const, data: { feedback: { ...feedbackItem, statusId: "status_planned" } } };
    },
    async moderate() {
      return { ok: true as const, data: { feedback: { ...feedbackItem, visibility: "hidden" as const } } };
    },
    async updateTriage() {
      return { ok: true as const, data: { feedback: { ...feedbackItem, priority: 42 } } };
    },
    async markDuplicate() {
      return { ok: true as const, data: { feedback: { ...feedbackItem, duplicateOfId: "feedback_2" } } };
    },
    async merge() {
      return { ok: true as const, data: { feedback: { ...feedbackItem, mergedIntoId: "feedback_2" } } };
    },
    async setNotificationPreference() {
      return {
        ok: true as const,
        data: {
          preference: {
            id: "preference_1",
            userId: "user_1",
            channel: "email" as const,
            enabled: false,
            boardId: "board_1",
            feedbackId: "feedback_1",
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    },
    async listComments() {
      return { ok: true as const, data: { comments: [] } };
    },
    async comment() {
      return {
        ok: true as const,
        data: {
          comment: {
            id: "comment_1",
            feedbackId: "feedback_1",
            body: "Looks good",
            visibility: "visible" as const,
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    },
    async moderateComment() {
      return {
        ok: true as const,
        data: {
          comment: {
            id: "comment_1",
            feedbackId: "feedback_1",
            body: "Looks good",
            visibility: "hidden" as const,
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    },
    async createAttachment() {
      return {
        ok: true as const,
        data: {
          attachment: {
            id: "attachment_1",
            feedbackId: "feedback_1",
            objectKey: "feedback/feedback_1/bug.png",
            fileName: "bug.png",
            contentType: "image/png",
            byteSize: 42,
            visibility: "visible" as const,
            uploadUrl: "https://storage.test/upload/bug.png",
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    },
    async listAttachments() {
      return { ok: true as const, data: { attachments: [] } };
    },
    async getAttachmentAccess() {
      return {
        ok: true as const,
        data: {
          attachment: {
            id: "attachment_1",
            feedbackId: "feedback_1",
            objectKey: "feedback/feedback_1/bug.png",
            fileName: "bug.png",
            contentType: "image/png",
            byteSize: 42,
            visibility: "visible" as const,
            accessUrl: "https://storage.test/download/bug.png",
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    },
    async deleteAttachment() {
      return {
        ok: true as const,
        data: {
          attachment: {
            id: "attachment_1",
            feedbackId: "feedback_1",
            objectKey: "feedback/feedback_1/bug.png",
            fileName: "bug.png",
            contentType: "image/png",
            byteSize: 42,
            visibility: "deleted" as const,
            createdAt: "2026-06-07T00:00:00.000Z",
            updatedAt: "2026-06-07T00:00:00.000Z"
          }
        }
      };
    }
  };

  const html = renderToStaticMarkup(<FeedbackWidget client={client} title="Product feedback" />);

  expect(html).toContain("Product feedback");
  expect(html).toContain("Short title");
  expect(html).toContain("Send feedback");
  expect(html).toContain("var(--card, #fbf9ff)");
  expect(html).toContain("var(--primary, #171719)");
});
