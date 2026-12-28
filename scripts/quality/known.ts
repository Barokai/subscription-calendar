import type { Fn } from './functions';

type Risky = Pick<Fn, 'name' | 'file' | 'crap'>;

/** Functions of the same name in a file share an entry with the highest score. */
const keyOf = ({ name, file }: Risky): string => `${file} ${name}`;

/** Which risky functions are new or worse than their entry, and which entries allow more than is needed. */
export function checkKnown<T extends Risky>(risky: readonly T[], known: Record<string, number>): { worse: T[]; outdated: string[] } {
  const highest = new Map<string, number>();
  for (const fn of risky) {
    highest.set(keyOf(fn), Math.max(highest.get(keyOf(fn)) ?? 0, Math.ceil(fn.crap)));
  }
  return {
    worse: risky.filter((fn) => fn.crap > (known[keyOf(fn)] ?? 0)),
    outdated: Object.entries(known)
      .filter(([key, allowed]) => (highest.get(key) ?? 0) < allowed)
      .map(([key]) => `${key}: ${highest.has(key) ? `lower it to ${highest.get(key)}` : 'remove it'}`),
  };
}
