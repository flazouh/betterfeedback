import type { UiPrimitiveName } from "../../ui-profile";

export const reactShadcnSurfacePrimitiveNames = ["Button", "Card"] as const satisfies readonly UiPrimitiveName[];

export type ReactShadcnSurfacePrimitiveName = (typeof reactShadcnSurfacePrimitiveNames)[number];

export const reactShadcnFallbackFilePaths = [
  "betterfeedback/lib/utils.ts",
  "betterfeedback/components/ui/godmode-ui.module.css",
  "betterfeedback/components/ui/button.tsx",
  "betterfeedback/components/ui/badge.tsx",
  "betterfeedback/components/ui/card.tsx"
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
  ]
} as const satisfies Record<ReactShadcnSurfacePrimitiveName, readonly ReactShadcnFallbackFilePath[]>;
