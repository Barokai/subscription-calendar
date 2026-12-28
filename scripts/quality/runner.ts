/**
 * Runs in a copy of the project for mutate.ts: puts an error into a file, runs the tests that belong to it, takes the
 * error out again and says whether a test failed. One process for many errors, because starting vitest takes seconds.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createVitest } from 'vitest/node';

export interface Job {
  file: string;
  /** The whole file with the error in it; without one the tests run as they are. */
  text?: string;
  /** Test files, one after another until one fails */
  tests: string[];
}
export type Answer = 'ready' | 'caught' | 'missed';

const slashes = (file: string): string => resolve(file).replaceAll('\\', '/');
const answer = (value: Answer): void => void process.send!(value);

const vitest = await createVitest('test', { watch: false, bail: 1, maxWorkers: 1, reporters: [{}] });
await vitest.standalone();

async function passes(test: string): Promise<boolean> {
  // `bail` counts the failed tests of earlier runs, too, and would skip these.
  vitest.state.filesMap.clear();
  const { testModules, unhandledErrors } = await vitest.runTestSpecifications(vitest.getModuleSpecifications(slashes(test)), true);
  return unhandledErrors.length === 0 && testModules.length > 0 && testModules.every((module) => module.state() === 'passed');
}

process.on('message', async ({ file, text, tests }: Job) => {
  const before = readFileSync(file, 'utf8');
  const write = (content: string): void => {
    writeFileSync(file, content);
    // Vite would go on with what it knows, also after the error is out again: the next one may be in another file.
    vitest.invalidateFile(slashes(file));
  };
  let missed = true;
  try {
    write(text ?? before);
    for (let i = 0; missed && i < tests.length; i += 1) {
      missed = await passes(tests[i]!);
    }
  } finally {
    write(before);
  }
  answer(missed ? 'missed' : 'caught');
});
answer('ready');
