import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { statementsOf, type Coverage, type Statement } from './coverage';
import { checkedFiles, slashes, sourceFiles, TESTS } from './files';

/** What the tests of a file run, and how long they take. */
export interface Reach {
  test: string;
  seconds: number;
  /** The statements of every source file it loads. */
  files: Record<string, Statement[]>;
}

const CACHE = 'node_modules/.cache/quality';
const hash = (texts: readonly string[]): string => texts.reduce((sum, text) => sum.update(text), createHash('sha1')).digest('hex').slice(0, 16);

export const run = (command: string, args: readonly string[]): Promise<boolean> =>
  // `CI` keeps vitest from writing snapshots.
  new Promise((done) => void spawn(command, args, { stdio: 'ignore', env: { ...process.env, CI: '1' } }).on('exit', (code) => done(code === 0)));

const vitest = (...args: string[]): Promise<boolean> => run('node', ['node_modules/vitest/vitest.mjs', ...args]);

/** Hands `items` to a few workers at a time. */
export async function share<T>(items: Iterable<T>, workers: number, work: (item: T, worker: number) => Promise<void>): Promise<void> {
  // One iterator for all of them, so each item is taken once.
  const queue = items[Symbol.iterator]() as IterableIterator<T>;
  await Promise.all(Array.from({ length: workers }, async (_, worker) => {
    for (const item of queue) {
      await work(item, worker);
    }
  }));
}

async function measure(test: string, folder: string): Promise<Reach> {
  const began = Date.now();
  if (!(await vitest('run', test, '--maxWorkers=1', '--coverage', `--coverage.reportsDirectory=${folder}`))) {
    throw new Error(`${test} fails without an error in the code`);
  }
  const path = join(folder, 'coverage-final.json');
  const coverage = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Coverage) : {};
  const files = Object.entries(coverage).map(([file, covered]) => [slashes(relative('.', file)), statementsOf(readFileSync(file, 'utf8'), covered)]);
  return { test, seconds: (Date.now() - began) / 1000, files: Object.fromEntries(files) };
}

/**
 * Runs the test files one by one to see which lines each reaches. Remembers it until the code or that test changes.
 */
export async function reachOfTests(workers: number): Promise<Reach[]> {
  const read = (file: string): string => readFileSync(file, 'utf8');
  const code = hash(checkedFiles().map(read));
  const folder = join(CACHE, code);
  mkdirSync(folder, { recursive: true });
  const reaches: Reach[] = [];
  await share(sourceFiles(TESTS), workers, async (test) => {
    const name = hash([test, read(test)]);
    const saved = join(folder, `${name}.json`);
    if (!existsSync(saved)) {
      const temporary = join(tmpdir(), `quality-${process.pid}-${name}`);
      writeFileSync(saved, JSON.stringify(await measure(test, temporary)));
      rmSync(temporary, { recursive: true, force: true });
    }
    reaches.push(JSON.parse(read(saved)) as Reach);
  });
  return reaches;
}

/**
 * The tests that run the code at `offset`. Those that load the fewest files come first, because they were written for
 * it, then the fastest.
 */
export function testsAt(reaches: readonly Reach[], file: string, offset: number): Reach[] {
  const runs = ({ files }: Reach): boolean => {
    const around = (files[file] ?? []).filter(({ start, end }) => start <= offset && offset < end);
    // The innermost statement around it; what is in none, such as the default of a parameter, may run whenever the file is loaded.
    const nearest = around.reduce<Statement | null>((best, one) => (best && best.end - best.start <= one.end - one.start ? best : one), null);
    return nearest ? nearest.hits > 0 : file in files;
  };
  const loaded = ({ files }: Reach): number => Object.keys(files).length;
  return reaches.filter(runs).sort((a, b) => loaded(a) - loaded(b) || a.seconds - b.seconds);
}

export const git = (...args: string[]): string => {
  const { status, stdout, stderr } = spawnSync('git', args, { encoding: 'utf8' });
  if (status !== 0) {
    throw new Error(`git ${args.join(' ')}: ${stderr}`);
  }
  return stdout;
};
