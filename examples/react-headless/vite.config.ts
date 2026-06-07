import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@betterfeedback/core": fileURLToPath(new URL("../../packages/core/src/index.ts", import.meta.url)),
      "@betterfeedback/next": fileURLToPath(new URL("../../packages/next/src/index.ts", import.meta.url)),
      "@betterfeedback/react": fileURLToPath(new URL("../../packages/react/src/index.ts", import.meta.url))
    }
  }
});
