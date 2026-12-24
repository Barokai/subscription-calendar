/** Resolves a user-supplied redirect target, falling back to "/" if it would leave the given origin. */
export function resolveSameOriginRedirect(next: string | null, origin: string): string {
  const home = new URL("/", origin).href;
  if (!next) {
    return home;
  }
  try {
    const target = new URL(next, origin);
    return target.origin === new URL(origin).origin ? target.href : home;
  } catch {
    return home;
  }
}
