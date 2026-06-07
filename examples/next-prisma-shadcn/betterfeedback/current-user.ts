import type { CurrentUserAdapter } from "@betterfeedback/core";

export const currentUser: CurrentUserAdapter = async () => {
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
