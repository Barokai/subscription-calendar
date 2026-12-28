/** What the tests ran in one file, as vitest writes it into `coverage-final.json` (the format of Istanbul). */
export interface FileCoverage {
  path: string;
  statementMap: Record<string, { start: Position; end: Position }>;
  s: Record<string, number>;
}
export type Coverage = Record<string, FileCoverage>;
interface Position {
  line: number;
  column: number | null;
}

export interface Statement {
  start: number;
  end: number;
  hits: number;
}

/** The statements of a file with their offsets in its text. */
export function statementsOf(text: string, { statementMap, s }: FileCoverage): Statement[] {
  const lines = [0];
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) {
    lines.push(at + 1);
  }
  // The end of a line has no column.
  const offset = ({ line, column }: Position): number => (column === null ? (lines[line] ?? text.length + 1) - 1 : lines[line - 1]! + column);
  return Object.entries(statementMap).map(([id, { start, end }]) => ({ start: offset(start), end: offset(end), hits: s[id] ?? 0 }));
}

/** Adds up what several runs of the same code covered, such as the parts of a test suite. */
export function addUp(runs: readonly Coverage[]): Coverage {
  const all: Coverage = {};
  for (const [path, file] of runs.flatMap((run) => Object.entries(run))) {
    const known = (all[path] ??= { ...file, s: {} });
    for (const [id, hits] of Object.entries(file.s)) {
      known.s[id] = (known.s[id] ?? 0) + hits;
    }
  }
  return all;
}
