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
  input: ReactShadcnPrimitiveSelection;
  textarea: ReactShadcnPrimitiveSelection;
  select: ReactShadcnPrimitiveSelection;
  fallbackFilePaths: readonly ReactShadcnFallbackFilePath[];
};

const fallbackImportSpecifiers = {
  Button: "./ui/button",
  Card: "./ui/card",
  Input: "./ui/input",
  Textarea: "./ui/textarea",
  Select: "./ui/select"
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
  const forceFallback = name === "Select";
  const canUseNative =
    !forceFallback &&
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
  const input = selectPrimitive(profile, "Input");
  const textarea = selectPrimitive(profile, "Textarea");
  const select = selectPrimitive(profile, "Select");
  const fallbackFilePaths =
    !profile || profile.strategy === "fallback" || profile.requestedFallback === true
      ? reactShadcnFallbackFilePaths
      : [
          ...(button.strategy === "local-fallback" ? reactShadcnFallbackFilesByPrimitive.Button : []),
          ...(card.strategy === "local-fallback" ? reactShadcnFallbackFilesByPrimitive.Card : []),
          ...(input.strategy === "local-fallback" ? reactShadcnFallbackFilesByPrimitive.Input : []),
          ...(textarea.strategy === "local-fallback" ? reactShadcnFallbackFilesByPrimitive.Textarea : []),
          ...(select.strategy === "local-fallback" ? reactShadcnFallbackFilesByPrimitive.Select : [])
        ];

  return {
    button,
    card,
    input,
    textarea,
    select,
    fallbackFilePaths: [...new Set(fallbackFilePaths)]
  };
};

export const renderReactShadcnButtonImport = (selection: ReactShadcnRendererSelection): string =>
  `import { Button } from "${selection.button.importSpecifier}";`;

export const renderReactShadcnCardImport = (selection: ReactShadcnRendererSelection): string =>
  `import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "${selection.card.importSpecifier}";`;

export const renderReactShadcnCardImportWithoutAction = (selection: ReactShadcnRendererSelection): string =>
  `import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "${selection.card.importSpecifier}";`;

export const renderReactShadcnInputImport = (selection: ReactShadcnRendererSelection): string =>
  `import { Input } from "${selection.input.importSpecifier}";`;

export const renderReactShadcnTextareaImport = (selection: ReactShadcnRendererSelection): string =>
  `import { Textarea } from "${selection.textarea.importSpecifier}";`;

export const renderReactShadcnSelectImport = (selection: ReactShadcnRendererSelection): string =>
  `import { Select } from "${selection.select.importSpecifier}";`;

export const shouldGenerateReactShadcnFallbackFile = (
  selection: ReactShadcnRendererSelection,
  path: string
): boolean =>
  !reactShadcnFallbackFilePaths.some((fallbackPath) => fallbackPath === path) ||
  selection.fallbackFilePaths.includes(path as ReactShadcnFallbackFilePath);
