import type { UiPrimitiveName } from "../../ui-profile";

export const reactShadcnSurfacePrimitiveNames = [
  "Button",
  "Card",
  "Input",
  "Textarea",
  "Select"
] as const satisfies readonly UiPrimitiveName[];

export type ReactShadcnSurfacePrimitiveName = (typeof reactShadcnSurfacePrimitiveNames)[number];

export const reactShadcnFallbackFilePaths = [
  "betterfeedback/lib/utils.ts",
  "betterfeedback/components/ui/godmode-ui.module.css",
  "betterfeedback/components/ui/button.tsx",
  "betterfeedback/components/ui/badge.tsx",
  "betterfeedback/components/ui/card.tsx",
  "betterfeedback/components/ui/input.tsx",
  "betterfeedback/components/ui/textarea.tsx",
  "betterfeedback/components/ui/select.tsx"
] as const;

export type ReactShadcnFallbackFilePath = (typeof reactShadcnFallbackFilePaths)[number];

export const reactShadcnFallbackFilesByPrimitive = {
  Button: [
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/button.tsx"
  ],
  Card: [
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/card.tsx"
  ],
  Input: [
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/input.tsx"
  ],
  Textarea: [
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/textarea.tsx"
  ],
  Select: [
    "betterfeedback/lib/utils.ts",
    "betterfeedback/components/ui/godmode-ui.module.css",
    "betterfeedback/components/ui/select.tsx"
  ]
} as const satisfies Record<ReactShadcnSurfacePrimitiveName, readonly ReactShadcnFallbackFilePath[]>;
