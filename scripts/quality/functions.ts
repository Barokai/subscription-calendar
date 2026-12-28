import type { Statement } from './coverage';
import { childrenOf, isFunction, lineAt, parse, type Node } from './syntax';

export interface Fn {
  name: string;
  file: string;
  line: number;
  start: number;
  end: number;
  /** Ways through the function: 1, and 1 more for every branch. */
  complexity: number;
  /** Share of its statements that a test runs, 0 to 1. */
  covered: number;
  /** Change Risk Anti-Patterns: a function with many branches is a risk, and more so without tests. */
  crap: number;
  words: string[];
}

export interface Twins {
  score: number;
  a: Fn;
  b: Fn;
}

const BRANCHES = new Set([
  'IfStatement', 'ConditionalExpression', 'LogicalExpression', 'CatchClause',
  'ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement',
]);
/** Shorter functions look alike by chance. */
const TWIN_WORDS = 50;
const RUN_OF_WORDS = 8;

const nameOf = (node: Node | undefined): string | undefined => (node?.name ?? node?.value) as string | undefined;
const crapOf = (complexity: number, covered: number): number => complexity ** 2 * (1 - covered) ** 3 + complexity;

/** Comments and spaces do not count. */
const wordsOf = (code: string): string[] => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').match(/[A-Za-z_$][\w$]*|\d[\w.]*|[^\s\w]/g) ?? [];

/** Counts the branches of a function; those of functions inside it are theirs. */
function look(fn: Node): { complexity: number; inner: Node[] } {
  let complexity = 1;
  const inner: Node[] = [];
  const visit = (node: Node): void => {
    if (isFunction(node)) {
      inner.push(node);
      return;
    }
    if (BRANCHES.has(node.type) || (node.type === 'SwitchCase' && node.test)) {
      complexity += 1;
    }
    childrenOf(node).forEach(visit);
  };
  childrenOf(fn).forEach(visit);
  return { complexity, inner };
}

const holds = ({ start, end }: Node, statement: Statement): boolean => statement.start >= start && statement.start < end;

function coverageOf(fn: Node, inner: readonly Node[], statements: readonly Statement[]): number {
  const own = statements.filter((one) => holds(fn, one) && !inner.some((other) => holds(other, one)));
  return own.length ? own.filter(({ hits }) => hits > 0).length / own.length : 1;
}

/** `statements` is null for a file that no test loads. */
export function functionsIn(file: string, text: string, statements: readonly Statement[] | null): Fn[] {
  const found: Fn[] = [];
  const visit = (node: Node, outer: string): void => {
    let name = nameOf((node.key ?? (node.type === 'VariableDeclarator' ? node.id : undefined)) as Node | undefined) ?? outer;
    if (isFunction(node)) {
      name = nameOf(node.id as Node | undefined) ?? name;
      const { start, end } = node;
      const { complexity, inner } = look(node);
      const covered = statements ? coverageOf(node, inner, statements) : 0;
      found.push({ name, file, line: lineAt(text, start), start, end, complexity, covered, crap: crapOf(complexity, covered), words: wordsOf(text.slice(start, end)) });
    }
    childrenOf(node).forEach((child) => visit(child, name));
  };
  visit(parse(file, text), '(top)');
  return found;
}

/** Every run of eight words. */
const runsOf = ({ words }: Fn): Set<string> => new Set(words.slice(RUN_OF_WORDS - 1).map((_, i) => words.slice(i, i + RUN_OF_WORDS).join(' ')));
const isInside = (a: Fn, b: Fn): boolean => a.file === b.file && a.start >= b.start && a.end <= b.end;

/** Pairs of functions that say nearly the same: the share of their runs of words that both have, 0 to 1. */
export function findTwins(functions: readonly Fn[], least: number): Twins[] {
  const large = functions.filter(({ words }) => words.length >= TWIN_WORDS).map((fn) => ({ fn, runs: runsOf(fn) }));
  const twins: Twins[] = [];
  large.forEach(({ fn: a, runs }, i) => {
    for (const { fn: b, runs: others } of large.slice(i + 1)) {
      // Too different in size to reach `least`, or a function and the one around it.
      if (Math.min(runs.size, others.size) < least * Math.max(runs.size, others.size) || isInside(a, b) || isInside(b, a)) {
        continue;
      }
      const both = [...runs].filter((run) => others.has(run)).length;
      const score = both / (runs.size + others.size - both);
      if (score >= least) {
        twins.push({ score, a, b });
      }
    }
  });
  return twins.sort((one, other) => other.score - one.score);
}
