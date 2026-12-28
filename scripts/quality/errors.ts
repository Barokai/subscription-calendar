import { childrenOf, lineAt, parse, type Node } from './syntax';

/** A small error to put into a file: the text from `start` to `end` becomes `to`. */
export interface PlantedError {
  start: number;
  end: number;
  from: string;
  to: string;
  line: number;
}

const OPERATORS: Record<string, string> = {
  '===': '!==', '!==': '===', '&&': '||', '||': '&&', '??': '&&',
  '<': '<=', '<=': '<', '>': '<=', '>=': '<',
  '+': '-', '-': '+', '*': '/', '/': '*', '%': '*',
};
/** Types do nothing when the app runs; a module cannot do without its imports. */
const NOT_RUN = /^(TSTypeAnnotation|TSInterfaceDeclaration|TSTypeAliasDeclaration|TSTypeParameterInstantiation|TSTypeParameterDeclaration|TSLiteralType|ImportDeclaration)$/;

function swap(node: Node, text: string): [start: number, end: number, to: string][] {
  const { type, start, end } = node;
  if (type === 'BinaryExpression' || type === 'LogicalExpression') {
    const operator = node.operator as string;
    const at = text.indexOf(operator, (node.left as Node).end);
    return operator in OPERATORS ? [[at, at + operator.length, OPERATORS[operator]!]] : [];
  }
  if (type === 'Literal' && typeof node.value === 'boolean') {
    return [[start, end, String(!node.value)]];
  }
  if (type === 'IfStatement') {
    const test = node.test as Node;
    return [[test.start, test.end, 'false']];
  }
  if (type === 'ExpressionStatement') {
    const call = node.expression as Node;
    const isCall = call.type === 'CallExpression' && (call.callee as Node).type !== 'Super';
    return isCall ? [[start, end, ';']] : [];
  }
  return [];
}

/** All errors that can be planted in a file: another operator, a condition that never holds, a call that is left out. */
export function errorsIn(file: string, text: string): PlantedError[] {
  const errors: PlantedError[] = [];
  const visit = (node: Node): void => {
    if (NOT_RUN.test(node.type)) {
      return;
    }
    for (const [start, end, to] of swap(node, text)) {
      errors.push({ start, end, to, from: text.slice(start, end), line: lineAt(text, start) });
    }
    childrenOf(node).forEach(visit);
  };
  visit(parse(file, text));
  return errors;
}
