import { ValidationError } from "./errors.ts";

export type Theme = "light" | "dark";

// "system" follows the operating system. It is stored as the absence of a theme row.
export type ThemeChoice = Theme | "system";

export function parseThemeChoice(value: string): ThemeChoice {
  if (value !== "light" && value !== "dark" && value !== "system") {
    throw new ValidationError('Theme must be "light", "dark", or "system"');
  }
  return value;
}
