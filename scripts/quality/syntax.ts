import { parseSync } from 'rolldown/utils';

/** A node of the syntax tree (ESTree with TypeScript), as far as the checks look at it. */
export interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

const isNode = (value: unknown): value is Node => typeof (value as Node | null)?.type === 'string';

export const parse = (file: string, text: string): Node => parseSync(file, text).program as unknown as Node;

/** What is directly inside a node, in the order of the text. */
export const childrenOf = (node: Node): Node[] => Object.values(node).flat().filter(isNode);

export const isFunction = ({ type, body }: Node): boolean =>
  ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(type) && Boolean(body);

/** The line an offset is in, counted from 1. */
export const lineAt = (text: string, offset: number): number => text.slice(0, offset).split('\n').length;
