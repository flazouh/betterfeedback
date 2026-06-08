import type { RequestContext } from "@betterfeedback/core";

export const demoHeader = (ctx: RequestContext, name: string): string | null => {
  if (!ctx.headers) return null;
  if (ctx.headers instanceof Headers) return ctx.headers.get(name);

  const value = ctx.headers[name.toLowerCase()] ?? ctx.headers[name];
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
};
