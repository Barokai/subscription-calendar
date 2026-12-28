import { readdirSync } from 'node:fs';

export const slashes = (path: string): string => path.replaceAll('\\', '/');

/** What is checked. Not the components: they have no tests, so nearly all of them would be too risky. */
export const CHECKED = ['lib', 'hooks'];
export const TESTS = 'lib/__tests__';

/** All TypeScript files in a folder, however deep, as paths from the root of the project. */
export const sourceFiles = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.d.ts'))
    .map((file) => `${folder}/${slashes(file)}`)
    .sort();

/** The code that is checked, or only a part of it, without its tests. */
export const checkedFiles = (folders: readonly string[] = CHECKED): string[] =>
  folders.flatMap(sourceFiles).filter((file) => !file.startsWith(TESTS));
