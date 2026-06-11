import { expect, test } from "bun:test";
import { selectReactShadcnRenderer } from "./ui-renderer";

test("selects fallback imports and files without a native profile", () => {
  const selection = selectReactShadcnRenderer(null);

  expect(selection.button).toEqual({
    name: "Button",
    strategy: "local-fallback",
    importSpecifier: "./ui/button"
  });
  expect(selection.card).toEqual({
    name: "Card",
    strategy: "local-fallback",
    importSpecifier: "./ui/card"
  });
  expect(selection.fallbackFilePaths).toEqual([
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/button.tsx",
    "betterfeedback/components/ui/badge.tsx",
    "betterfeedback/components/ui/card.tsx"
  ]);
});

test("selects native Button and Card imports without fallback files", () => {
  const selection = selectReactShadcnRenderer({
    strategy: "native",
    requestedFallback: false,
    primitives: [
      {
        name: "Button",
        strategy: "native",
        importSpecifier: "@/components/ui/button"
      },
      {
        name: "Card",
        strategy: "native",
        importSpecifier: "@/components/ui/card"
      }
    ]
  });

  expect(selection.button.importSpecifier).toBe("@/components/ui/button");
  expect(selection.card.importSpecifier).toBe("@/components/ui/card");
  expect(selection.fallbackFilePaths).toEqual([]);
});

test("keeps fallback files for only the missing surface primitive", () => {
  const selection = selectReactShadcnRenderer({
    strategy: "native-with-warnings",
    requestedFallback: false,
    primitives: [
      {
        name: "Button",
        strategy: "native",
        importSpecifier: "@/components/ui/button"
      },
      {
        name: "Card",
        strategy: "unsupported",
        importSpecifier: "@/components/ui/card"
      }
    ]
  });

  expect(selection.button.strategy).toBe("native");
  expect(selection.card).toEqual({
    name: "Card",
    strategy: "local-fallback",
    importSpecifier: "./ui/card"
  });
  expect(selection.fallbackFilePaths).toEqual([
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/card.tsx"
  ]);
});
