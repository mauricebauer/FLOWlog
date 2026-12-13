import { ValidationError } from "./errors.ts";

export function requireNonEmptyText(value: string, message: string): string {
  const trimmed = value.trim();
  if (trimmed === "") {
    throw new ValidationError(message);
  }
  return trimmed;
}

export function parseOptional<T>(
  value: string | null | undefined,
  parse: (value: string) => T,
): T | null {
  return value == null ? null : parse(value);
}
