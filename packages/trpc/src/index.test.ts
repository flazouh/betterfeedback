import { expect, test } from "bun:test";
import { betterFeedbackTrpc } from "./index";

test("keeps tRPC as a future-compatible adapter boundary", () => {
  expect(betterFeedbackTrpc.status).toBe("future-compatible");
});

