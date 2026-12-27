/** An error whose message is written for the people using the app. */
export class UserError extends Error {}

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Text to show for an error. Messages of the server, the database or the browser can reveal internals, so
 * outside of development only the fallback is shown.
 */
export function getErrorText(err: unknown, fallback: string, showDetails = isDevelopment): string {
  if (err instanceof UserError) {
    return err.message;
  }
  if (!showDetails) {
    return fallback;
  }
  console.error(err);
  return err instanceof Error ? err.message : fallback;
}
