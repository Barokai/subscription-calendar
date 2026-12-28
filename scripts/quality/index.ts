/**
 * Finds functions that are risky to change (many branches, few tests) and functions that say the same twice.
 *
 *   bun run quality                 runs all tests, then checks
 *   bun run quality --measured      checks what `bun run test --coverage` left in coverage/, as CI does
 *   bun run quality --measured a b  the same for the folders a and b together, when parts of the tests ran at the same time
 *
 * Fails for a CRAP score above 10 (branches² × (1 − coverage)³ + branches) or two functions that are 80% the same.
 * The functions in known.json were above it when the check came in: their scores may only fall.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { addUp, statementsOf, type Coverage } from './coverage';
import { checkedFiles, slashes } from './files';
import { findTwins, functionsIn, type Fn } from './functions';
import { checkKnown } from './known';
import known from './known.json';

const MOST_CRAP = 10;
const TWINS = 0.8;

const { values, positionals } = parseArgs({ allowPositionals: true, options: { measured: { type: 'boolean' } } });
if (!values.measured) {
  const { status } = spawnSync('node', ['node_modules/vitest/vitest.mjs', 'run', '--coverage'], { stdio: 'inherit' });
  if (status !== 0) {
    process.exit(status ?? 1);
  }
}

const folders = positionals.length ? positionals : ['coverage'];
const coverage = addUp(folders.map((folder) => JSON.parse(readFileSync(join(folder, 'coverage-final.json'), 'utf8')) as Coverage));
const measured = new Map(Object.entries(coverage).map(([path, file]) => [slashes(relative('.', path)), file]));
const functions = checkedFiles().flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  const known = measured.get(file);
  return functionsIn(file, text, known ? statementsOf(text, known) : null);
});

const where = ({ name, file, line }: Fn): string => `${name} (${file}:${line})`;
const risky = functions.filter(({ crap }) => crap > MOST_CRAP).sort((a, b) => b.crap - a.crap);
const { worse, outdated } = checkKnown(risky, known);
const twins = findTwins(functions, TWINS);
for (const fn of worse) {
  console.log(`CRAP ${fn.crap.toFixed(0)}: ${where(fn)}, ${fn.complexity - 1} branches, ${Math.round(fn.covered * 100)}% covered. Split it or test it.`);
}
for (const entry of outdated) {
  console.log(`known.json, ${entry}`);
}
for (const { score, a, b } of twins) {
  console.log(`${Math.round(score * 100)}% the same: ${where(a)} and ${where(b)}`);
}
console.log(`${functions.length} functions, ${risky.length} with a CRAP score above ${MOST_CRAP} (${risky.length - worse.length} of them known), ${twins.length} near-duplicates`);
process.exit(functions.length > 0 && worse.length + outdated.length + twins.length === 0 ? 0 : 1);
