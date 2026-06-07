import type { Theme } from "./theme";

export type CheckStatus = "pass" | "warn" | "fail";

export type CheckResult = {
  status: CheckStatus;
  label: string;
  message: string;
  detail?: string;
  fix?: string;
};

export type SummaryCounts = {
  pass: number;
  warn: number;
  fail: number;
};

const marker = (theme: Theme, status: CheckStatus): string => {
  if (status === "pass") return theme.success("✓");
  if (status === "warn") return theme.warning("!");
  return theme.error("✕");
};

export const renderCheck = (theme: Theme, check: CheckResult): string => {
  const label = check.label.padEnd(18);
  const lines = [`${marker(theme, check.status)} ${theme.heading(label)} ${check.message}`];

  if (check.detail) {
    lines.push(`  ${theme.dim(check.detail)}`);
  }

  if (check.fix) {
    lines.push(`  ${theme.info("Fix:")} ${check.fix}`);
  }

  return lines.join("\n");
};

export const renderChecks = (theme: Theme, checks: readonly CheckResult[]): string =>
  checks.map((check) => renderCheck(theme, check)).join("\n\n");

export const summarizeChecks = (checks: readonly CheckResult[]): SummaryCounts => ({
  pass: checks.filter((check) => check.status === "pass").length,
  warn: checks.filter((check) => check.status === "warn").length,
  fail: checks.filter((check) => check.status === "fail").length
});

export const renderPill = (theme: Theme, label: string, value: string | number): string =>
  `${theme.dim(label)} ${theme.heading(String(value))}`;

const visibleLength = (input: string): number => input.replace(/\u001b\[[0-9;]*m/g, "").length;

const padVisibleEnd = (input: string, width: number): string => input + " ".repeat(Math.max(width - visibleLength(input), 0));

export const renderBox = (title: string, lines: readonly string[]): string => {
  const width = Math.max(title.length + 4, ...lines.map(visibleLength), 24);
  const top = `┌─ ${title} ${"─".repeat(Math.max(width - title.length - 4, 0))}┐`;
  const body = lines.map((line) => `│ ${padVisibleEnd(line, width)} │`).join("\n");
  const bottom = `└${"─".repeat(width + 2)}┘`;

  return `${top}\n${body}\n${bottom}`;
};
