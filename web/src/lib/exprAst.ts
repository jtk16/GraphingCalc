/**
 * Expression AST for the GraphingCalc language.
 * Keep nodes minimal and orthogonal; extend with new nodes as the language grows.
 */
export type ExprNode =
  | { type: 'Number'; value: number }
  | { type: 'Identifier'; name: string }
  | { type: 'Unary'; op: '+' | '-'; arg: ExprNode }
  | { type: 'Binary'; op: '+' | '-' | '*' | '·' | '/' | '^' | '=' | '<' | '>' | '<=' | '>=' | '!=' | '->' | '<->'; left: ExprNode; right: ExprNode }
  | { type: 'Call'; callee: string; args: ExprNode[] }
  | { type: 'Group'; expr: ExprNode }
  | { type: 'Absolute'; expr: ExprNode }
  | { type: 'Matrix'; rows: ExprNode[][] };

/** True for atomic values (render without extra parentheses in most contexts). */
export function isAtom(n: ExprNode): boolean {
  return n.type === 'Number' || n.type === 'Identifier';
}
