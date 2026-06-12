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
    "betterfeedback/components/ui/card.tsx",
    "betterfeedback/components/ui/input.tsx",
    "betterfeedback/components/ui/textarea.tsx",
    "betterfeedback/components/ui/select.tsx"
  ]);
});

test("selects native primitives and explicit Select fallback", () => {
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
      },
      {
        name: "Input",
        strategy: "native",
        importSpecifier: "@/components/ui/input"
      },
      {
        name: "Textarea",
        strategy: "native",
        importSpecifier: "@/components/ui/textarea"
      }
    ]
  });

  expect(selection.button.importSpecifier).toBe("@/components/ui/button");
  expect(selection.card.importSpecifier).toBe("@/components/ui/card");
  expect(selection.input.importSpecifier).toBe("@/components/ui/input");
  expect(selection.textarea.importSpecifier).toBe("@/components/ui/textarea");
  expect(selection.select).toEqual({
    name: "Select",
    strategy: "local-fallback",
    importSpecifier: "./ui/select"
  });
  expect(selection.fallbackFilePaths).toEqual([
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/select.tsx"
  ]);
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
    "betterfeedback/components/ui/card.tsx",
    "betterfeedback/components/ui/input.tsx",
    "betterfeedback/components/ui/textarea.tsx",
    "betterfeedback/components/ui/select.tsx"
  ]);
});
