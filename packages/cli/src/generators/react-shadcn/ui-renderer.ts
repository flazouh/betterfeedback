import {
  reactShadcnFallbackFilePaths,
  reactShadcnFallbackFilesByPrimitive,
  type ReactShadcnFallbackFilePath,
  type ReactShadcnSurfacePrimitiveName
} from "./primitive-contract";

type PrimitiveProfile = {
  name: string;
  strategy: string;
  importSpecifier: string | null;
};

export type ReactShadcnUiProfile = {
  strategy: string;
  requestedFallback: boolean;
  primitives: readonly PrimitiveProfile[];
};

export type ReactShadcnPrimitiveSelection = {
  name: ReactShadcnSurfacePrimitiveName;
  strategy: "native" | "local-fallback";
  importSpecifier: string;
};

export type ReactShadcnRendererSelection = {
  button: ReactShadcnPrimitiveSelection;
  card: ReactShadcnPrimitiveSelection;
  fallbackFilePaths: readonly ReactShadcnFallbackFilePath[];
};

const fallbackImportSpecifiers = {
  Button: "./ui/button",
  Card: "./ui/card"
} as const satisfies Record<ReactShadcnSurfacePrimitiveName, string>;

const primitiveFor = (
  profile: ReactShadcnUiProfile | null | undefined,
  name: ReactShadcnSurfacePrimitiveName
): PrimitiveProfile | undefined => profile?.primitives.find((primitive) => primitive.name === name);

const selectPrimitive = (
  profile: ReactShadcnUiProfile | null | undefined,
  name: ReactShadcnSurfacePrimitiveName
): ReactShadcnPrimitiveSelection => {
  const primitive = primitiveFor(profile, name);
  const canUseNative =
    profile?.strategy !== "fallback" &&
    profile?.requestedFallback !== true &&
    primitive?.strategy === "native" &&
    Boolean(primitive.importSpecifier);

  if (canUseNative && primitive?.importSpecifier) {
    return {
      name,
      strategy: "native",
      importSpecifier: primitive.importSpecifier
    };
  }

  return {
    name,
    strategy: "local-fallback",
    importSpecifier: fallbackImportSpecifiers[name]
  };
};

export const selectReactShadcnRenderer = (
  profile: ReactShadcnUiProfile | null | undefined
): ReactShadcnRendererSelection => {
  const button = selectPrimitive(profile, "Button");
  const card = selectPrimitive(profile, "Card");
  const fallbackFilePaths =
    !profile || profile.strategy === "fallback" || profile.requestedFallback === true
      ? reactShadcnFallbackFilePaths
      : [
          ...(button.strategy === "local-fallback" ? reactShadcnFallbackFilesByPrimitive.Button : []),
          ...(card.strategy === "local-fallback" ? reactShadcnFallbackFilesByPrimitive.Card : [])
        ];

  return {
    button,
    card,
    fallbackFilePaths: [...new Set(fallbackFilePaths)]
  };
};

export const renderReactShadcnButtonImport = (selection: ReactShadcnRendererSelection): string =>
  `import { Button } from "${selection.button.importSpecifier}";`;

export const renderReactShadcnCardImport = (selection: ReactShadcnRendererSelection): string =>
  `import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "${selection.card.importSpecifier}";`;

export const renderReactShadcnCardImportWithoutAction = (selection: ReactShadcnRendererSelection): string =>
  `import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "${selection.card.importSpecifier}";`;

export const shouldGenerateReactShadcnFallbackFile = (
  selection: ReactShadcnRendererSelection,
  path: string
): boolean =>
  !reactShadcnFallbackFilePaths.some((fallbackPath) => fallbackPath === path) ||
  selection.fallbackFilePaths.includes(path as ReactShadcnFallbackFilePath);
