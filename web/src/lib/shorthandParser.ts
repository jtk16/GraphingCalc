import type { ExprNode } from './exprAst';

type Tok =
  | { kind: 'num'; v: number }
  | { kind: 'id'; v: string }
  | { kind: 'op'; v: string }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'comma' }
  | { kind: 'pipe' }
  | { kind: 'matrix'; rows: string[][] } // raw cell strings
  | { kind: 'eof' };

const MULTI_OPS = ['<=', '>=', '!=', '<->', '->'];
const JUXTA_FUNS = new Set(['sin','cos','tan','cot','sec','csc','ln','log','exp','sqrt']);

/**
 * Parse a shorthand expression string into an Expr AST.
 * Uses a minimal Pratt parser with precedence and implicit multiplication.
 */
export function parse(input: string): ExprNode {
  const toks = tokenize(input);
  let pos = 0;

  function peek(): Tok { return toks[pos] ?? ({ kind: 'eof' } as Tok); }
  function next(): Tok { return toks[pos++] ?? ({ kind: 'eof' } as Tok); }

  function parsePrimary(): ExprNode {
    const t = next();
    if (t.kind === 'num') return { type: 'Number', value: t.v };
    if (t.kind === 'id') {
      // function call with parentheses
      if (peek().kind === 'lparen') {
        next();
        const args: ExprNode[] = [];
        if (peek().kind !== 'rparen') {
          while (true) {
            args.push(parseExpr(0));
            if (peek().kind === 'comma') { next(); continue; }
            break;
          }
        }
        if (peek().kind === 'rparen') next();
        return { type: 'Call', callee: t.v, args };
      }
      return { type: 'Identifier', name: t.v };
    }
    if (t.kind === 'lparen') {
      const e = parseExpr(0);
      if (peek().kind === 'rparen') next();
      return { type: 'Group', expr: e };
    }
    if (t.kind === 'pipe') {
      const e = parseExpr(0);
      if (peek().kind === 'pipe') next();
      return { type: 'Absolute', expr: e };
    }
    if (t.kind === 'matrix') {
      const rows = t.rows.map((row) => row.map((cell) => parse(cell)));
      return { type: 'Matrix', rows };
    }
    return { type: 'Number', value: 0 };
  }

  function lbp(op: string): number {
    switch (op) {
      case '^': return 50;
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

  function parseExpr(minBP: number): ExprNode {
    let left: ExprNode;
    const t = peek();
    if (t.kind === 'op' && (t.v === '+' || t.v === '-')) {
      next();
      const rhs = parseExpr(45);
      left = { type: 'Unary', op: t.v as '+' | '-', arg: rhs };
    } else {
      left = parsePrimary();
    }

    function isPrimaryStart(tok: Tok) {
      return tok.kind === 'num' || tok.kind === 'id' || tok.kind === 'lparen' || tok.kind === 'pipe' || tok.kind === 'matrix';
    }

    while (true) {
      const t2 = peek();
      if (t2.kind === 'eof' || t2.kind === 'rparen' || t2.kind === 'comma' || t2.kind === 'pipe') break;
      let opTok: Tok | null = null;
      if (t2.kind === 'op') {
        opTok = next();
      } else if (isPrimaryStart(t2)) {
        // juxtaposition call: sin x -> Call('sin',[x])
        if ((left as any).type === 'Identifier' && JUXTA_FUNS.has((left as any).name)) {
          const arg = parseExpr(50);
          left = { type: 'Call', callee: (left as any).name, args: [arg] };
          continue;
        }
        opTok = { kind: 'op', v: '*' } as Tok; // implicit multiplication
      } else {
        break;
      }
      const op = (opTok as any).v as string;
      const opLbp = lbp(op);
      if (opLbp < minBP) {
        if (t2.kind === 'op') pos--;
        break;
      }
      const rbp = op === '^' ? opLbp - 1 : opLbp;
      const right = parseExpr(rbp);
      left = { type: 'Binary', op: op as any, left, right };
    }
    return left;
  }

  return parseExpr(0);
}

/** Tokenize input string to a minimal token stream (numbers, ids, ops, groups, matrix). */
function tokenize(s: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  function skipWS() { while (i < s.length && /\s/.test(s[i])) i++; }

  while (i < s.length) {
    skipWS();
    if (i >= s.length) break;
    const ch = s[i];

    if (s.slice(i, i + 2) === '[[') {
      const end = s.indexOf(']]', i + 2);
      if (end === -1) { i += 2; continue; }
      const inner = s.slice(i + 2, end);
      const rows = inner.split(';').map(r => r.trim()).filter(Boolean).map(r => r.split(',').map(c => c.trim()));
      toks.push({ kind: 'matrix', rows });
      i = end + 2;
      continue;
    }

    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(s[i + 1] || ''))) {
      const start = i;
      i++;
      while (i < s.length && /[0-9_.]/.test(s[i])) i++;
      const num = parseFloat(s.slice(start, i).replace(/_/g, ''));
      toks.push({ kind: 'num', v: num });
      continue;
    }

    if (/[A-Za-z\\]/.test(ch)) {
      const start = i;
      i++;
      while (i < s.length && /[A-Za-z0-9_\\]/.test(s[i])) i++;
      const raw = s.slice(start, i);
      const hadBackslash = raw.startsWith('\\');
      const id = hadBackslash ? raw.slice(1) : raw;

      // If LaTeX command (e.g., \theta), treat as single identifier
      if (hadBackslash) { toks.push({ kind: 'id', v: id }); continue; }

      // If subscript present (a_1, x_i), treat as single identifier
      if (id.includes('_')) { toks.push({ kind: 'id', v: id }); continue; }

      // Heuristic splitting for juxtaposition cases:
      // 1) Known function followed immediately by axis var: sinx -> sin x
      const mFun = /^(sin|cos|tan|cot|sec|csc|ln|log|exp|sqrt)([xy])$/.exec(id);
      if (mFun) {
        toks.push({ kind: 'id', v: mFun[1] });
        toks.push({ kind: 'id', v: mFun[2] });
        continue;
      }

      // 2) Pure multi-letter variable name -> split into single letters: abc -> a b c
      if (/^[A-Za-z]{2,}$/.test(id)) {
        for (const ch2 of id) toks.push({ kind: 'id', v: ch2 });
        continue;
      }

      // 3) Fallback to single identifier
      toks.push({ kind: 'id', v: id });
      continue;
    }

    let matched = false;
    for (const op of MULTI_OPS) {
      if (s.slice(i, i + op.length) === op) {
        toks.push({ kind: 'op', v: op });
        i += op.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    switch (ch) {
      case '(': toks.push({ kind: 'lparen' }); i++; break;
      case ')': toks.push({ kind: 'rparen' }); i++; break;
      case ',': toks.push({ kind: 'comma' }); i++; break;
      case '|': toks.push({ kind: 'pipe' }); i++; break;
      case '+': case '-': case '*': case '/': case '^': case '=': case '<': case '>':
        toks.push({ kind: 'op', v: ch }); i++; break;
      default:
        i++;
    }
  }
  toks.push({ kind: 'eof' });
  return toks;
}
