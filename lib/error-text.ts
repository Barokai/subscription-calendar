import type { Locale } from "@/locales/en";

export type UserErrorCode = keyof Locale["userErrors"];

/** An error for the people using the app; its text is in the locale files. */
export class UserError extends Error {
  constructor(readonly code: UserErrorCode) {
    super(code);
  }
}

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Text to show for an error. Messages of the server, the database or the browser can reveal internals, so
 * outside of development only the fallback is shown.
 */
export function getErrorText(err: unknown, t: Locale, fallback: string, showDetails = isDevelopment): string {
  if (err instanceof UserError) {
    return t.userErrors[err.code];
  }
  if (!showDetails) {
    return fallback;
  }
  console.error(err);
  return err instanceof Error ? err.message : fallback;
}
