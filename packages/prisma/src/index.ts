export type { BetterFeedbackPrismaClient, PrismaBetterFeedbackRepositoryOptions } from "./client";
export { createPrismaBetterFeedbackRepository } from "./client";
export type { PrismaSchemaOptions } from "./schema/prisma";
export { createPrismaSchema, defaultPrismaSchemaPrefix } from "./schema/prisma";
export type { MigrationOptions } from "./migrations/sql";
export { createPostgresMigrationSql, createPostgresSeedSql } from "./migrations/sql";

export type BetterFeedbackPrismaAdapter = {
  adapter: "prisma-postgres";
  status: "first-proof-path";
};

export const betterFeedbackPrisma: BetterFeedbackPrismaAdapter = {
  adapter: "prisma-postgres",
  status: "first-proof-path"
};
