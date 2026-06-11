export {
  createBetterFeedbackRequestHandler,
  createBetterFeedbackRouteHandlers,
  type BetterFeedbackRequestHandler,
  type BetterFeedbackRouteHandlers,
  type BetterFeedbackRouteOptions
} from "@betterfeedback/http";

export type BetterFeedbackNextAdapter = {
  runtime: "next-app-router";
  routeRuntime: "nodejs";
};

export const betterFeedbackNext: BetterFeedbackNextAdapter = {
  runtime: "next-app-router",
  routeRuntime: "nodejs"
};

export const runtime = "nodejs";
