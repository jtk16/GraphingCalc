import type { ExprNode } from './exprAst';

/** Convert an expression AST into LaTeX, preserving precedence. */
export function toLatexFromAst(node: ExprNode): string {
  function prec(op: string): number {
    switch (op) {
      case '^': return 50;
      case '·':
      case '*':
      case '/': return 40;
      case '+':
      case '-': return 30;
      case '=':
      case '<': case '>': case '<=': case '>=': case '!=':
      case '->': case '<->': return 20;
      default: return 0;
    }
  }

  function needsParens(child: ExprNode, parentOp: string, isRight: boolean): boolean {
    if (child.type === 'Number' || child.type === 'Identifier' || child.type === 'Call' || child.type === 'Absolute' || child.type === 'Matrix') return false;
    if (child.type === 'Group') return false;
    if (child.type === 'Unary') return parentOp === '^';
    if (child.type === 'Binary') {
      const pChild = prec(child.op);
      const pParent = prec(parentOp);
      if (pChild < pParent) return true;
      if (pChild === pParent && (parentOp === '^') && isRight) return true; // right-assoc
      return false;
    }
    return false;
  }

  function idToLatex(name: string): string {
    const map: Record<string, string> = {
      // funcs/consts
      sin: '\\sin', cos: '\\cos', tan: '\\tan', ln: '\\ln', log: '\\log', exp: '\\exp',
      pi: '\\pi', theta: '\\theta', alpha: '\\alpha', beta: '\\beta', gamma: '\\gamma', delta: '\\delta', omega: '\\omega', phi: '\\phi', lambda: '\\lambda', mu: '\\mu', sigma: '\\sigma',
      infty: '\\infty', inf: '\\infty',
      // operators-as-identifiers
      int: '\\int', sum: '\\sum', prod: '\\prod',
    };
    // Handle subscripts in identifiers: a_1 -> a_{1}, a_{12} stays, a_b -> a_{b}
    const baseEnd = name.indexOf('_');
    const baseRaw = baseEnd === -1 ? name : name.slice(0, baseEnd);
    const base = map[baseRaw] || baseRaw;
    let out = base;
    let i = baseEnd === -1 ? name.length : baseEnd;
    while (i < name.length) {
      if (name[i] !== '_') break;
      i++;
      if (i >= name.length) { out += '_{}'; break; }
      if (name[i] === '{') {
        // find matching }
        let depth = 1; let j = i + 1;
        while (j < name.length && depth > 0) {
          if (name[j] === '{') depth++;
          else if (name[j] === '}') depth--;
          j++;
        }
        const content = name.slice(i + 1, j - 1);
        out += `_{${content}}`;
        i = j;
      } else {
        // collect alphanum token
        let j = i;
        while (j < name.length && /[A-Za-z0-9]/.test(name[j])) j++;
        const token = name.slice(i, j);
        out += `_{${token}}`;
        i = j;
      }
    }
    return out;
  }

  function emit(n: ExprNode): string {
    switch (n.type) {
      case 'Number':
        return String(n.value);
      case 'Identifier':
        return idToLatex(n.name);
      case 'Group':
        return `(${emit(n.expr)})`;
      case 'Absolute':
        return `\\lvert ${emit(n.expr)} \\rvert`;
      case 'Unary': {
        const inner = emit(n.arg);
        return n.op + inner;
      }
      case 'Call': {
        if (n.callee === 'sqrt' && n.args.length === 1) return `\\sqrt{${emit(n.args[0])}}`;
        const cal = idToLatex(n.callee);
        if (cal.startsWith('\\')) {
          // treat as operator like \sin x or \int f(x) dx
          return `${cal} ${n.args.map(a => emit(a)).join(', ')}`;
        }
        return `${cal}(${n.args.map(a => emit(a)).join(', ')})`;
      }
      case 'Matrix': {
        const rows = n.rows.map(r => r.map(c => emit(c)).join(' & ')).join(' \\ ');
        return `\\begin{bmatrix} ${rows} \\end{bmatrix}`;
      }
      case 'Binary': {
        if (n.op === '/') {
          return `\\frac{${emit(n.left)}}{${emit(n.right)}}`;
        }
        if (n.op === '^') {
          const base = needsParens(n.left, '^', false) ? `(${emit(n.left)})` : emit(n.left);
          return `${base}^{${emit(n.right)}}`;
      }
        const opMap: Record<string, string> = {
          '*': '\\cdot',
          '+': '+', '-': '-', '=': '=', '<': '<', '>': '>', '<=': '\\le', '>=': '\\ge', '!=': '\\ne', '->': '\\to', '<->': '\\leftrightarrow'
        };
        const L = needsParens(n.left, n.op, false) ? `(${emit(n.left)})` : emit(n.left);
        const R = needsParens(n.right, n.op, true) ? `(${emit(n.right)})` : emit(n.right);
        return `${L} ${opMap[n.op] || n.op} ${R}`;
      }
    }
  }

  return emit(node);
}
