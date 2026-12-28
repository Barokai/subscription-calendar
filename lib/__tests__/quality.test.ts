import { describe, expect, test } from 'vitest';
import { addUp, statementsOf, type FileCoverage } from '../../scripts/quality/coverage';
import { errorsIn } from '../../scripts/quality/errors';
import { findTwins, functionsIn } from '../../scripts/quality/functions';
import { checkKnown } from '../../scripts/quality/known';
import { testsAt } from '../../scripts/quality/reach';

/** The checks in scripts/quality. */
const CODE = `const outer = (a: number, b?: string): number => {
  const inner = (): boolean => {
    return a > 1 && b === 'x';
  };
  if (inner()) return 1;
  return a;
};`;

describe('functions', () => {
  test('are counted with their own branches and statements, not those of functions inside', () => {
    const statements = [
      { start: CODE.indexOf('return a > 1'), end: CODE.indexOf('};'), hits: 0 },
      { start: CODE.indexOf('if ('), end: CODE.indexOf('return a;'), hits: 3 },
    ];
    const found = functionsIn('a.ts', CODE, statements);
    expect(found.map(({ name, line, complexity, covered, crap }) => ({ name, line, complexity, covered, crap }))).toEqual([
      { name: 'outer', line: 1, complexity: 2, covered: 1, crap: 2 },
      { name: 'inner', line: 2, complexity: 2, covered: 0, crap: 6 },
    ]);
  });

  test('of a file that no test loads are not covered', () => {
    expect(functionsIn('a.ts', 'class A { get b() { return 1; } }', null)).toMatchObject([{ name: 'b', covered: 0, crap: 2 }]);
  });

  const body = 'let sum = 0; for (const one of list) { if (one.size > 3) { sum += one.size * 2; } else { sum -= one.weight; } } return sum + list.length * 7;';

  test('that say the same twice are found, however they are called', () => {
    const [twins, ...others] = findTwins(functionsIn('a.ts', `function a(list) { ${body} }\nfunction b(list) { /* the same */ ${body} }`, null), 0.8);
    expect([twins!.a.name, twins!.b.name, others.length]).toEqual(['a', 'b', 0]);
    expect(twins!.score).toBeGreaterThan(0.9);
    expect(findTwins(functionsIn('a.ts', `function a(list) { ${body} }\nfunction b(list) { ${body.replaceAll('one', 'other')} }`, null), 0.8)).toEqual([]);
  });

  test('are no twins of the function they are in', () => {
    expect(findTwins(functionsIn('a.ts', `const a = () => (list) => { ${body} };`, null), 0.8)).toEqual([]);
  });
});

test('known risky functions may get better, not worse, and leave the list when they are fine', () => {
  const risky = [{ name: 'a', file: 'a.ts', crap: 20 }, { name: 'a', file: 'a.ts', crap: 15 }, { name: 'b', file: 'a.ts', crap: 12.5 }, { name: 'c', file: 'a.ts', crap: 11 }];
  const known = { 'a.ts a': 20, 'a.ts b': 12, 'a.ts gone': 30 };
  const { worse, outdated } = checkKnown(risky, known);
  expect(worse.map(({ name }) => name)).toEqual(['b', 'c']);
  expect(outdated).toEqual(['a.ts gone: remove it']);
  expect(checkKnown([risky[1]], { 'a.ts a': 20 })).toEqual({ worse: [], outdated: ['a.ts a: lower it to 15'] });
});

test('errors are planted in what runs, not in types, texts and comments', () => {
  const text = `import { a } from 'b';
type Kind = true | 'x && y';
class C extends D {
  constructor() { super(); }
  // a && b
  run(n: number) {
    if (n < 2) { this.stop(n); }
    return n === 1 ? 'a - b' : \`\${n + 1}\`;
  }
}`;
  expect(errorsIn('c.ts', text).map(({ line, from, to }) => `${line}: ${from} → ${to}`)).toEqual([
    '7: n < 2 → false', '7: < → <=', '7: this.stop(n); → ;', '8: === → !==', '8: + → -',
  ]);
  for (const { start, end, from } of errorsIn('c.ts', text)) {
    expect(text.slice(start, end)).toBe(from);
  }
});

describe('what the tests ran', () => {
  const file = (hits: number): FileCoverage => ({ path: 'a.ts', statementMap: { 0: { start: { line: 1, column: 0 }, end: { line: 3, column: null } }, 1: { start: { line: 2, column: 2 }, end: { line: 2, column: 4 } } }, s: { 0: 1, 1: hits } });
  const text = 'if {\n  ab\n}\nrest';

  test('has the place of every statement in the text', () => {
    expect(statementsOf(text, file(0)).map(({ start, end, hits }) => [text.slice(start, end), hits])).toEqual([['if {\n  ab\n}', 1], ['ab', 0]]);
  });

  test('adds up over several runs', () => {
    const all = addUp([{ 'a.ts': file(0) }, { 'a.ts': file(2), 'b.ts': file(1) }]);
    expect([all['a.ts']!.s, all['b.ts']!.s]).toEqual([{ 0: 2, 1: 2 }, { 0: 1, 1: 1 }]);
  });

  test('tells which tests run a line, those that load the least first', () => {
    const reach = (name: string, seconds: number, hits: number, others: string[] = []) => ({ test: name, seconds, files: { 'a.ts': statementsOf(text, file(hits)), ...Object.fromEntries(others.map((other) => [other, []])) } });
    const reaches = [reach('slow', 9, 1), reach('fast', 1, 1), reach('whole page', 0.5, 1, ['b.ts', 'c.ts']), reach('elsewhere', 2, 0), { test: 'other', seconds: 1, files: {} }];
    const at = (offset: number): string[] => testsAt(reaches, 'a.ts', offset).map(({ test }) => test);
    expect(at(text.indexOf('ab'))).toEqual(['fast', 'slow', 'whole page']);
    expect(at(0)).toEqual(['fast', 'elsewhere', 'slow', 'whole page']);
    // In no statement at all: whoever loads the file.
    expect(at(text.indexOf('rest'))).toEqual(['fast', 'elsewhere', 'slow', 'whole page']);
  });
});
