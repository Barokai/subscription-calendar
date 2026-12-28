/**
 * Plants one small error at a time (another operator, a condition that never holds, a call that is left out) and sees
 * whether a test fails. What nobody notices is a test that is missing, or code that does nothing.
 *
 *   bun run quality:mutate                        the files in lib/ and hooks/ that this branch changed
 *   bun run quality:mutate lib/dates.ts hooks     these files and folders
 *
 * `--seconds <n>` stops after that time (60; 0: when all are done). The errors come in a random but fixed order, so a
 * run that was cut short is a fair sample. An error gets the tests that load the fewest files, up to `--tests <seconds>` of them (30). `--workers <n>`, `--from <n>` skips the first ones, to go on after such a run.
 *
 * The errors are only in copies of the project in the temporary folder, never in this one.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { errorsIn, type PlantedError } from './errors';
import { CHECKED, checkedFiles, slashes, TESTS } from './files';
import { git, reachOfTests, share, testsAt, type Reach } from './reach';
import type { Answer, Job } from './runner';

type Planted = PlantedError & { file: string; text: string };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    seconds: { type: 'string', default: '60' },
    tests: { type: 'string', default: '30' },
    from: { type: 'string', default: '0' },
    workers: { type: 'string', default: String(Math.max(1, Math.floor(availableParallelism() / 2))) },
  },
});
const workers = Number(values.workers);

function targets(): string[] {
  if (positionals.length) {
    return positionals.map((path) => slashes(path).replace(/\/$/, '')).flatMap((path) => (statSync(path).isDirectory() ? checkedFiles([path]) : [path]));
  }
  const changed = [git('diff', '--name-only', '--diff-filter=d', git('merge-base', 'origin/main', 'HEAD').trim(), '--', ...CHECKED), git('ls-files', '--others', '--exclude-standard', '--', ...CHECKED)];
  return changed.join('').split('\n').filter((file) => file.endsWith('.ts') && !file.startsWith(TESTS));
}

/** Mixes them the same way every time. */
function mixed<T>(items: T[]): T[] {
  let seed = 7;
  const next = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return items.map((item) => ({ item, key: next() })).sort((a, b) => a.key - b.key).map(({ item }) => item);
}

/** A copy of the project with a process in it that tries errors out. */
class Copy {
  private readonly folder = mkdtempSync(join(tmpdir(), 'quality-errors-'));
  private runner: ChildProcess | null = null;

  constructor() {
    for (const file of git('ls-files', '--cached', '--others', '--exclude-standard').split('\n')) {
      if (file && existsSync(file)) {
        cpSync(file, join(this.folder, file));
      }
    }
    symlinkSync(resolve('node_modules'), join(this.folder, 'node_modules'), 'junction');
  }

  /** What the tests say, or `endless` when they do not come back in time. */
  async tryOut(job: Job, seconds: number, original: string): Promise<Answer | 'endless'> {
    if (!this.runner) {
      this.runner = spawn('node', ['scripts/quality/runner.ts'], { cwd: this.folder, stdio: ['ignore', 'ignore', 'ignore', 'ipc'], serialization: 'json', env: { ...process.env, CI: '1' } });
      if ((await this.answer(60)) !== 'ready') {
        throw new Error('vitest does not start in the copy');
      }
    }
    this.runner.send(job);
    const answer = await this.answer(seconds);
    if (answer === 'endless') {
      await this.stop();
      // Not from the project: someone may be working on it meanwhile.
      writeFileSync(join(this.folder, job.file), original);
    }
    return answer;
  }

  private answer(seconds: number): Promise<Answer | 'endless'> {
    const runner = this.runner!;
    return new Promise((done, fail) => {
      const finish = (then: () => void): void => {
        clearTimeout(timer);
        runner.removeAllListeners();
        then();
      };
      const timer = setTimeout(() => finish(() => done('endless')), seconds * 1000);
      runner.on('message', (answer) => finish(() => done(answer as Answer)));
      runner.on('exit', () => finish(() => fail(new Error('The process that runs the tests has ended'))));
    });
  }

  private async stop(): Promise<void> {
    const { runner } = this;
    this.runner = null;
    if (runner && runner.exitCode === null) {
      await new Promise((done) => {
        runner.on('exit', done);
        runner.kill();
      });
    }
  }

  async remove(): Promise<void> {
    await this.stop();
    // The link first, or its target would be emptied.
    unlinkSync(join(this.folder, 'node_modules'));
    rmSync(this.folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

const files = targets();
const errors = mixed(files.flatMap((file) => {
  const text = readFileSync(file, 'utf8');
  return errorsIn(file, text).map((error): Planted => ({ ...error, file, text }));
})).slice(Number(values.from));
console.log(`${errors.length} errors to plant in ${files.length} files`);
if (errors.length === 0) {
  process.exit(0);
}

console.log('Looking which test runs which line …');
const reaches = await reachOfTests(workers);
const deadline = Number(values.seconds) > 0 ? Date.now() + Number(values.seconds) * 1000 : Infinity;
const copies: Copy[] = [];
const missed: string[] = [];
let caught = 0;
let endless = 0;

/** The first tests, as many as fit into the time for one error, but at least one. */
function affordable(tests: Reach[]): Reach[] {
  let left = Number(values.tests);
  return tests.filter(({ seconds }, i) => (left -= seconds) >= 0 || i === 0);
}
const jobFor = (tests: Reach[]): Job['tests'] => tests.map(({ test }) => test);

async function plant({ file, text, start, end, from, to, line }: Planted, copy: Copy): Promise<void> {
  const all = testsAt(reaches, file, start);
  const tests = affordable(all);
  const limit = 15 + 3 * tests.reduce((sum, { seconds }) => sum + seconds, 0);
  const left = (deadline - Date.now()) / 1000;
  const answer = tests.length ? await copy.tryOut({ file, text: text.slice(0, start) + to + text.slice(end), tests: jobFor(tests) }, Math.min(limit, left), text) : 'missed';
  if (answer === 'endless' && left < limit) {
    return; // The time is up, which says nothing about this error.
  }
  if (answer === 'missed') {
    const short = (code: string): string => code.replace(/\s+/g, ' ').slice(0, 70);
    const remark = tests.length === all.length ? '' : `  (${tests.length} of ${all.length} tests tried)`;
    missed.push(`${file}:${line}  ${short(from)} → ${to}${all.length ? remark : '  (no test runs it)'}   in: ${text.split('\n')[line - 1]!.trim().slice(0, 130)}`);
    return;
  }
  caught += 1;
  endless += Number(answer === 'endless');
}

/** Without an error the tests must pass: a copy where something is left from an earlier error notices everything. */
async function control(): Promise<void> {
  const some = errors.slice(0, 200).map((error) => ({ ...error, tests: testsAt(reaches, error.file, error.start).slice(0, 1) }));
  const jobs = [...new Map(some.filter(({ tests }) => tests.length > 0).map((job) => [job.tests[0]!.test, job])).values()].slice(0, 10);
  await Promise.all(copies.map(async (copy) => {
    for (const { file, text, tests } of jobs) {
      if ((await copy.tryOut({ file, tests: jobFor(tests) }, 120, text)) !== 'missed') {
        throw new Error(`${tests[0]!.test} fails in a copy without an error, so the numbers are worth nothing`);
      }
    }
  }));
}

try {
  for (let i = 0; i < Math.min(workers, errors.length); i += 1) {
    copies.push(new Copy());
  }
  await control();
  const inTime = function* (): Generator<Planted> {
    for (const error of errors) {
      if (Date.now() > deadline) {
        return;
      }
      yield error;
    }
  };
  await share(inTime(), copies.length, (error, worker) => plant(error, copies[worker]!));
  await control();
} finally {
  await Promise.all(copies.map((copy) => copy.remove()));
}

console.log(missed.sort().join('\n'));
const planted = caught + missed.length;
console.log(`${planted} planted, ${caught} noticed (${endless} of them because the tests did not end), ${missed.length} missed, ${errors.length - planted} not tried`);
