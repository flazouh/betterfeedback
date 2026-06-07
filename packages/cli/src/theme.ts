export type ColorMode = "auto" | "always" | "never";

const codes = {
  reset: "\u001b[0m",
  bold: "\u001b[1m",
  dim: "\u001b[2m",
  cyan: "\u001b[36m",
  green: "\u001b[32m",
  blue: "\u001b[34m",
  amber: "\u001b[33m",
  red: "\u001b[31m"
} as const;

export type Theme = {
  color: boolean;
  brand(input: string): string;
  heading(input: string): string;
  dim(input: string): string;
  success(input: string): string;
  info(input: string): string;
  warning(input: string): string;
  error(input: string): string;
};

const paint = (enabled: boolean, open: string, input: string): string =>
  enabled ? `${open}${input}${codes.reset}` : input;

export const shouldUseColor = (
  mode: ColorMode,
  env: NodeJS.ProcessEnv = process.env,
  stdout: Pick<NodeJS.WriteStream, "isTTY"> = process.stdout
): boolean => {
  if (mode === "always") return true;
  if (mode === "never") return false;
  if ("NO_COLOR" in env) return false;
  if (env.FORCE_COLOR && env.FORCE_COLOR !== "0") return true;
  return Boolean(stdout.isTTY);
};

export const createTheme = (mode: ColorMode = "auto"): Theme => {
  const color = shouldUseColor(mode);

  return {
    color,
    brand: (input) => paint(color, codes.cyan + codes.bold, input),
    heading: (input) => paint(color, codes.bold, input),
    dim: (input) => paint(color, codes.dim, input),
    success: (input) => paint(color, codes.green, input),
    info: (input) => paint(color, codes.blue, input),
    warning: (input) => paint(color, codes.amber, input),
    error: (input) => paint(color, codes.red, input)
  };
};

