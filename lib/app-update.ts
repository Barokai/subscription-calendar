/** The version of the open page, from package.json (next.config.ts). */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "";

const VERSION = /^\d+\.\d+\.\d+$/;

/** Whether an answer of the server names a newer version. An older one can still be handed out for a while. */
export function isNewer(candidate: unknown, current: string): candidate is string {
  if (typeof candidate !== "string" || !VERSION.test(candidate) || !VERSION.test(current)) {
    return false;
  }
  const a = candidate.split(".").map(Number);
  const b = current.split(".").map(Number);
  const i = a.findIndex((part, index) => part !== b[index]);
  return i !== -1 && a[i] > b[i];
}

/** What a reload would interrupt or lose. */
export interface PageState {
  /** Seconds since the page was opened, and since someone last touched, clicked or typed. */
  open: number;
  untouched: number;
  /** Something was typed or chosen, such as the start balance, which is never saved. */
  edited: boolean;
  dialogOpen: boolean;
  /** The page already reloaded for this version, but still is the old one. */
  alreadyTried: boolean;
}

const MIN_OPEN_SECONDS = 180;
const MIN_UNTOUCHED_SECONDS = 60;

/** Whether the page may reload by itself for a new version without anybody minding. */
export function mayReload(state: PageState): boolean {
  return (
    state.open >= MIN_OPEN_SECONDS &&
    state.untouched >= MIN_UNTOUCHED_SECONDS &&
    !(state.edited || state.dialogOpen || state.alreadyTried)
  );
}
