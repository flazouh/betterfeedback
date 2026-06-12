import { createBetterFeedbackRouteHandlers, runtime } from "@betterfeedback/next";
import { betterFeedbackConfig } from "./config";

const handlers = createBetterFeedbackRouteHandlers(betterFeedbackConfig, { boardSlug: "feedback" });

export { runtime };
export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
