import type { ExprNode } from './exprAst';
import { T, type Env, type Type, typeToString } from './typesys';

export type Diagnostic = { message: string; severity: 'info' | 'warn' | 'error' };
export type Analysis = { type: Type; defines?: { name: string; type: Type } | null; diagnostics: Diagnostic[] };

export function analyze(ast: ExprNode, env: Env): Analysis {
  const diags: Diagnostic[] = [];

  // Top-level definition: name = expr or f(x,...) = expr
  if (ast.type === 'Binary' && ast.op === '=') {
    const lhs = ast.left; const rhs = ast.right;
    const rhsT = inferType(rhs, env, diags);
    if (lhs.type === 'Identifier') {
      // variable or implicit function assignment (e.g., y = f(x))
      return { type: rhsT, defines: { name: lhs.name, type: rhsT }, diagnostics: diags };
    }
    if (lhs.type === 'Call') {
      const params: string[] = [];
      for (const a of lhs.args) {
        if (a.type === 'Identifier') params.push(a.name); else diags.push({ severity: 'error', message: 'Function parameter must be an identifier' });
      }
      const fnType = T.fn(params.map(() => T.scalar()), rhsT);
      return { type: fnType, defines: { name: lhs.callee, type: fnType }, diagnostics: diags };
    }
    // treat as relation, not a definition (implicit curve like x^2 + y^2 = 1)
    return { type: T.scalar(), defines: null, diagnostics: diags };
  }

  return { type: inferType(ast, env, diags), defines: null, diagnostics: diags };
}

function inferType(n: ExprNode, env: Env, diags: Diagnostic[]): Type {
  switch (n.type) {
    case 'Number':
      return T.scalar();
    case 'Identifier': {
      const sym = env.get(n.name);
      if (!sym) { diags.push({ severity: 'warn', message: `Undefined symbol ${n.name}` }); return T.unknown(); }
      return sym.type;
    }
    case 'Group':
      return inferType(n.expr, env, diags);
    case 'Absolute': {
      const t = inferType(n.expr, env, diags);
      return t.kind === 'Scalar' ? t : T.unknown();
    }
    case 'Unary': {
      const t = inferType(n.arg, env, diags);
      if (t.kind === 'Scalar' || t.kind === 'Vector' || t.kind === 'Matrix') return t;
      return T.unknown();
    }
    case 'Matrix': {
      if (n.rows.length === 0) return T.matrix(0, 0);
      const r = n.rows.length; const c = n.rows[0].length;
      for (const row of n.rows) if (row.length !== c) diags.push({ severity: 'error', message: 'Matrix rows must have equal length' });
      return T.matrix(r, c);
    }
    case 'Call': {
      // constructors
      if (n.callee === 'vector') return T.vector(n.args.length);
      if (n.callee === 'list') return T.list(T.unknown());
      if (n.callee === 'point') return T.point(n.args.length);
      // known functions
      const sym = env.get(n.callee);
      if (sym && sym.type.kind === 'Function') {
        const f = sym.type;
        if (f.params.length && f.params.length !== n.args.length) diags.push({ severity: 'warn', message: `Function ${n.callee} expects ${f.params.length} args` });
        return f.ret;
      }
      // built-in: treat as scalar->scalar by default
      return T.scalar();
    }
    case 'Binary': {
      const L = inferType(n.left, env, diags);
      const R = inferType(n.right, env, diags);
      switch (n.op) {
        case '+': case '-':
          if (sameShape(L, R)) return L;
          diags.push({ severity: 'error', message: `Type mismatch for ${n.op}: ${typeToString(L)} and ${typeToString(R)}` });
          return T.unknown();
        case '*':
          return mulType(L, R, diags);
        case '/':
          if (L.kind === 'Scalar' && R.kind === 'Scalar') return T.scalar();
          if (R.kind === 'Scalar') return L; // X / scalar -> X
          diags.push({ severity: 'error', message: `Unsupported division: ${typeToString(L)} / ${typeToString(R)}` });
          return T.unknown();
        case '^':
          if (L.kind === 'Scalar' && R.kind === 'Scalar') return T.scalar();
          diags.push({ severity: 'warn', message: 'Exponent only supported for scalars' });
          return T.unknown();
        default:
          // relations
          return T.scalar();
      }
    }
  }
}

function sameShape(a: Type, b: Type): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'Scalar': return true;
    case 'Vector': return a.dim === (b as any).dim;
    case 'Matrix': return a.rows === (b as any).rows && a.cols === (b as any).cols;
    default: return false;
  }
}

function mulType(L: Type, R: Type, diags: Diagnostic[]): Type {
  if (L.kind === 'Scalar') return R;
  if (R.kind === 'Scalar') return L;
  if (L.kind === 'Vector' && R.kind === 'Matrix') {
    if (L.dim === R.rows) return T.vector(R.cols);
    diags.push({ severity: 'error', message: `Vector*Matrix shape mismatch (${L.dim})*(${R.rows}x${R.cols})` });
    return T.unknown();
  }
  if (L.kind === 'Matrix' && R.kind === 'Vector') {
    if (L.cols === R.dim) return T.vector(L.rows);
    diags.push({ severity: 'error', message: `Matrix*Vector shape mismatch (${L.rows}x${L.cols})*(${R.dim})` });
    return T.unknown();
  }
  if (L.kind === 'Matrix' && R.kind === 'Matrix') {
    if (L.cols === R.rows) return T.matrix(L.rows, R.cols);
    diags.push({ severity: 'error', message: `Matrix*Matrix shape mismatch (${L.rows}x${L.cols})*(${R.rows}x${R.cols})` });
    return T.unknown();
  }
  diags.push({ severity: 'warn', message: `Unsupported multiplication: ${typeToString(L)} * ${typeToString(R)}` });
  return T.unknown();
}
