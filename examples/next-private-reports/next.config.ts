import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const sourceAlias = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

const nextConfig: NextConfig = {
  transpilePackages: ["@betterfeedback/core", "@betterfeedback/next", "@betterfeedback/react"],
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@betterfeedback/core": sourceAlias("../../packages/core/src/index.ts"),
      "@betterfeedback/next": sourceAlias("../../packages/next/src/index.ts"),
      "@betterfeedback/react": sourceAlias("../../packages/react/src/index.ts")
    };

    return config;
  }
};

export default nextConfig;
