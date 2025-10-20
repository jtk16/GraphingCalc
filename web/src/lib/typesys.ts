/** Built-in scalar (real number). */
export type ScalarType = { kind: 'Scalar' };
/** Fixed-length vector with dimension dim. */
export type VectorType = { kind: 'Vector'; dim: number };
/** Matrix with explicit row/column sizes. */
export type MatrixType = { kind: 'Matrix'; rows: number; cols: number };
/** Homogeneous list of elements of type T (polymorphic placeholder allowed). */
export type ListType = { kind: 'List'; of: Type };
/** Euclidean point with dimension dim. */
export type PointType = { kind: 'Point'; dim: number };
/** Function type params -> ret. */
export type FunctionType = { kind: 'Function'; params: Type[]; ret: Type };
/** Internal operator meta (placeholder for overloading). */
export type OperatorType = { kind: 'Operator'; arity: number };
/** Unknown type used during inference or on errors. */
export type UnknownType = { kind: 'Unknown' };

export type Type = ScalarType | VectorType | MatrixType | ListType | PointType | FunctionType | OperatorType | UnknownType;

/** Constructors for types (short and readable). */
export const T = {
  scalar(): ScalarType { return { kind: 'Scalar' }; },
  vector(n: number): VectorType { return { kind: 'Vector', dim: n }; },
  matrix(r: number, c: number): MatrixType { return { kind: 'Matrix', rows: r, cols: c }; },
  list(of: Type): ListType { return { kind: 'List', of }; },
  point(n: number): PointType { return { kind: 'Point', dim: n }; },
  fn(params: Type[], ret: Type): FunctionType { return { kind: 'Function', params, ret }; },
  op(arity: number): OperatorType { return { kind: 'Operator', arity }; },
  unknown(): UnknownType { return { kind: 'Unknown' }; },
};

/** Symbol table entry. */
export type SymbolEntry = { name: string; type: Type };
/**
 * Environment maps symbol names to entries.
 * Built cumulatively top->bottom across expressions.
 */
export type Env = Map<string, SymbolEntry>;

/** Create a base environment with common constants and functions. */
export function makeBaseEnv(): Env {
  const env: Env = new Map();
  const add = (name: string, type: Type) => env.set(name, { name, type });
  // common constants/functions
  // Axes variables (special: horizontal x, vertical y)
  add('x', T.scalar());
  add('y', T.scalar());
  add('pi', T.scalar());
  add('sin', T.fn([T.scalar()], T.scalar()));
  add('cos', T.fn([T.scalar()], T.scalar()));
  add('tan', T.fn([T.scalar()], T.scalar()));
  add('ln', T.fn([T.scalar()], T.scalar()));
  add('log', T.fn([T.scalar()], T.scalar()));
  add('sqrt', T.fn([T.scalar()], T.scalar()));
  // constructors
  add('vector', T.fn([T.unknown()], T.vector(0))); // polymorphic length; set at call
  add('list', T.fn([T.unknown()], T.list(T.unknown())));
  add('point', T.fn([T.unknown()], T.point(0)));
  return env;
}

/** Human-readable type rendering for UI & diagnostics. */
export function typeToString(t: Type): string {
  switch (t.kind) {
    case 'Scalar': return 'Scalar';
    case 'Vector': return `Vector(${t.dim})`;
    case 'Matrix': return `Matrix(${t.rows}×${t.cols})`;
    case 'List': return `List<${typeToString(t.of)}>`;
    case 'Point': return `Point(${t.dim})`;
    case 'Function': return `(${t.params.map(typeToString).join(', ')}) → ${typeToString(t.ret)}`;
    case 'Operator': return `Operator/${t.arity}`;
    case 'Unknown': return 'Unknown';
  }
}
