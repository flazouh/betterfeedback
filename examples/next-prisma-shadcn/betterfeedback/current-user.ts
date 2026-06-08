import type { CurrentUserAdapter } from "@betterfeedback/core";
import { demoHeader } from "./demo-controls";

export const currentUser: CurrentUserAdapter = async (ctx) => {
  if (demoHeader(ctx, "x-betterfeedback-demo-auth") === "signed-out") {
    return null;
  }

  return {
    id: "demo-founder",
    displayName: "Demo Founder",
    email: "founder@example.com",
    imageUrl: null,
    customer: {
      plan: "pro",
      account: "acme"
    }
  };
};
