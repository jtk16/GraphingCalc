import { parse } from './shorthandParser';
import type { ExprNode } from './exprAst';
import { convolveReal } from './fft';

type RowSpec = { expr: string; color: string; visible: boolean };

export type Trace = { x: number[]; y: number[]; name: string; color?: string; visible?: boolean };

export function buildTraces(rows: RowSpec[], xMin = -10, xMax = 10, steps = 400): Trace[] {
  const traces: Trace[] = [];
  const xs: number[] = Array.from({ length: steps }, (_, i) => xMin + (i * (xMax - xMin)) / (steps - 1));

  // Build a numeric environment from prior definitions (a=2, b=sin(1), etc.)
  const env: Record<string, number> = {};

  for (const r of rows) {
    const ast = safeParse(r.expr);
    if (!ast) continue;

    // Collect numeric definitions: name = constant (w.r.t x)
    const def = extractDefinition(ast);
    if (def && def.name !== 'y') {
      const val = safeEval(def.expr, env); // evaluate with current environment
      if (isFinite(val)) env[def.name] = val;
      continue; // definitions don't produce traces directly
    }

    // Plot explicit y=...
    if (!r.visible) continue;
    const rhs = extractYEquals(ast);
    if (!rhs) continue;
    // Special case: convolution conv(f(x), g(x)) -> numeric convolution
    if (isConv(rhs)) {
      const [fExpr, gExpr] = (rhs as any).args as ExprNode[];
      const n = Math.min(1024, xs.length); // cap for responsiveness
      if (n < 2) continue;
      const xsLocal = Array.from({ length: n }, (_, i) => xMin + (i * (xMax - xMin)) / (n - 1));
      const dx = xsLocal[1] - xsLocal[0];
      const fArr = xsLocal.map((t) => safeEval(fExpr, { ...env, x: t }));
      const gArr = xsLocal.map((t) => safeEval(gExpr, { ...env, x: t }));
      let yConv: number[];
      if (n >= 256) {
        // FFT-based convolution
        const conv = convolveReal(fArr, gArr);
        yConv = conv.map(v => v * dx);
      } else {
        // Direct convolution
        const outLen = 2 * n - 1;
        yConv = new Array(outLen).fill(0);
        for (let k = 0; k < outLen; k++) {
          let acc = 0;
          for (let i = 0; i < n; i++) {
            const j = k - i;
            if (j >= 0 && j < n) {
              const fVal = fArr[i]; const gVal = gArr[j];
              if (isFinite(fVal) && isFinite(gVal)) acc += fVal * gVal;
            }
          }
          yConv[k] = acc * dx;
        }
      }
      const xsConv = Array.from({ length: yConv.length }, (_, k) => xsLocal[0] + xsLocal[0] + k * dx);
      traces.push({ x: xsConv, y: yConv, name: r.expr, color: r.color, visible: r.visible });
    } else {
      const ys: number[] = xs.map((x) => safeEval(rhs, { ...env, x }));
      traces.push({ x: xs, y: ys, name: r.expr, color: r.color, visible: r.visible });
    }
  }
  return traces;
}

function safeParse(src: string): ExprNode | null {
  try { return parse(src); } catch { return null; }
}

// Extract RHS when the AST is y = expr
function extractYEquals(ast: ExprNode): ExprNode | null {
  if (ast.type === 'Binary' && ast.op === '=') {
    if (ast.left.type === 'Identifier' && ast.left.name === 'y') return ast.right;
  }
  return null;
}

function isConv(ast: ExprNode): boolean {
  return ast.type === 'Call' && (ast.callee === 'conv' || ast.callee === 'convolve') && ast.args.length >= 2;
}

// Extract a top-level numeric definition: name = expr
function extractDefinition(ast: ExprNode): { name: string; expr: ExprNode } | null {
  if (ast.type === 'Binary' && ast.op === '=') {
    if (ast.left.type === 'Identifier') {
      return { name: ast.left.name, expr: ast.right };
    }
  }
  return null;
}

// Minimal evaluator for explicit y(x)
function evalBool(node: ExprNode, vars: Record<string, number>): boolean {
  if (node.type === 'Binary') {
    const a = safeEval(node.left, vars);
    const b = safeEval(node.right, vars);
    switch (node.op) {
      case '<': return a < b;
      case '>': return a > b;
      case '<=': return a <= b;
      case '>=': return a >= b;
      case '!=': return Math.abs(a - b) > 1e-9;
      case '=': return Math.abs(a - b) < 1e-9;
    }
  }
  // non-relational: treat nonzero as true
  const v = safeEval(node, vars);
  return !!v;
}

function safeEval(node: ExprNode, vars: Record<string, number>): number {
  switch (node.type) {
    case 'Number': return node.value;
    case 'Identifier': return vars[node.name] ?? NaN;
    case 'Group': return safeEval(node.expr, vars);
    case 'Absolute': return Math.abs(safeEval(node.expr, vars));
    case 'Unary': {
      const v = safeEval(node.arg, vars);
      return node.op === '-' ? -v : v;
    }
    case 'Binary': {
      const a = safeEval(node.left, vars);
      const b = safeEval(node.right, vars);
      switch (node.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return b === 0 ? NaN : a / b;
        case '^': return Math.pow(a, b);
        default: return NaN; // relations unsupported in evaluator
      }
    }
    case 'Call': {
      const args = node.args.map((n) => safeEval(n, vars));
      switch (node.callee) {
        case 'sin': return Math.sin(args[0] ?? NaN);
        case 'cos': return Math.cos(args[0] ?? NaN);
        case 'tan': return Math.tan(args[0] ?? NaN);
        case 'ln': return Math.log(args[0] ?? NaN);
        case 'log': return Math.log10(args[0] ?? NaN);
        case 'exp': return Math.exp(args[0] ?? NaN);
        case 'sqrt': return Math.sqrt(args[0] ?? NaN);
        // Piecewise: piecewise(c1,e1,c2,e2,...[,else])
        case 'piecewise':
        case 'cases': {
          const raw = node.args;
          const m = raw.length;
          const pairCount = Math.floor(m / 2);
          for (let i = 0; i < pairCount; i++) {
            const cond = raw[2 * i];
            const expr = raw[2 * i + 1];
            if (evalBool(cond, vars)) return safeEval(expr, vars);
          }
          if (m % 2 === 1) return safeEval(raw[m - 1], vars);
          return NaN;
        }
        // Singularity / signals helpers
        case 'heaviside':
        case 'step':
        case 'u': {
          const x = args[0] ?? NaN; if (!isFinite(x)) return NaN; return x > 0 ? 1 : x < 0 ? 0 : 0.5;
        }
        case 'ramp': { const x = args[0] ?? NaN; if (!isFinite(x)) return NaN; return Math.max(0, x); }
        case 'sgn': { const x = args[0] ?? NaN; if (!isFinite(x)) return NaN; return x > 0 ? 1 : x < 0 ? -1 : 0; }
        case 'rect': {
          const x = args[0] ?? NaN; const w = Math.abs(args[1] ?? 1);
          if (!isFinite(x) || !isFinite(w) || w <= 0) return NaN; return Math.abs(x) <= w / 2 ? 1 : 0;
        }
        case 'tri': {
          const x = args[0] ?? NaN; const w = Math.abs(args[1] ?? 1);
          if (!isFinite(x) || !isFinite(w) || w <= 0) return NaN; const t = Math.abs(x) / (w / 2); return t >= 1 ? 0 : 1 - t;
        }
        // Convolution is handled structurally in buildTraces; scalar eval fallback (not used in plotting)
        case 'conv':
        case 'convolve':
          return NaN;
        default: return NaN;
      }
    }
    case 'Matrix': return NaN;
  }
}
