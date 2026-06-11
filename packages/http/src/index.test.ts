import { describe, expect, test } from "bun:test";
import {
  createBetterFeedbackRequestHandler,
  createBetterFeedbackRouteHandlers,
  betterFeedbackHttp
} from ".";
import {
  createStaticPermissionAdapter,
  createStaticScopeResolver,
  createStaticUserAdapter,
  InMemoryBetterFeedbackRepository
} from "@betterfeedback/core";

const config = {
  mode: "single-scope",
  repository: new InMemoryBetterFeedbackRepository(),
  currentUser: createStaticUserAdapter({ id: "user_1", displayName: "Ava" }),
  permissions: createStaticPermissionAdapter({ allow: true }),
  scope: createStaticScopeResolver(null)
} as const;

describe("@betterfeedback/http", () => {
  test("declares the framework-neutral fetch adapter", () => {
    expect(betterFeedbackHttp.runtime).toBe("fetch");
  });

  test("handles BetterFeedback requests with Web Request and Response", async () => {
    const handle = createBetterFeedbackRequestHandler(config);

    const createResponse = await handle(
      new Request("https://app.test/api/betterfeedback/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Mounted outside Next.js" })
      })
    );

    expect(createResponse.status).toBe(200);
    const created = await createResponse.json();
    expect(created.ok).toBe(true);

    const listResponse = await handle(new Request("https://app.test/api/betterfeedback/feedback"));
    const listed = await listResponse.json();
    expect(listed.ok).toBe(true);
    expect(listed.data.feedback[0].title).toBe("Mounted outside Next.js");
  });

  test("keeps route handlers for frameworks that dispatch by method", async () => {
    const handlers = createBetterFeedbackRouteHandlers(config);
    const response = await handlers.GET(new Request("https://app.test/api/betterfeedback/feedback?boards=1"));
    expect(response.status).toBe(200);
  });

  test("returns typed JSON for unexpected adapter failures", async () => {
    const handle = createBetterFeedbackRequestHandler({
      ...config,
      currentUser: async () => {
        throw new Error("database connection failed");
      }
    });

    const response = await handle(new Request("https://app.test/api/betterfeedback/feedback"));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toMatchObject({
      ok: false,
      state: "server_error",
      reason: "unexpected_exception",
      detail: {
        name: "Error",
        message: "database connection failed"
      }
    });
  });
});
