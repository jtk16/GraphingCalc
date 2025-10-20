// Lightweight shorthand-to-LaTeX transformer
// Converts common math shorthands to KaTeX-friendly LaTeX for preview.

function replaceFunctions(input: string): string {
  let s = input;
  // sqrt(x) -> \sqrt{x}
  s = s.replace(/(?<!\\)sqrt\s*\(([^()]+)\)/g, (_m, a) => `\\sqrt{${a}}`);
  // abs(x) -> |x|
  s = s.replace(/(?<!\\)abs\s*\(([^()]+)\)/g, (_m, a) => `\\lvert ${a} \\rvert`);
  // trig/log -> add backslash if missing
  s = s.replace(/(?<!\\)\b(sin|cos|tan|cot|sec|csc|ln|log)\b/g, (_m, fn) => `\\${fn}`);
  return s;
}

function replaceSymbols(input: string): string {
  let s = input;
  // Named symbols
  const symMap: Record<string, string> = {
    sum: '\\sum',
    prod: '\\prod',
    int: '\\int',
    to: '\\to',
    pi: '\\pi',
    theta: '\\theta',
    alpha: '\\alpha',
    beta: '\\beta',
    gamma: '\\gamma',
  };
  s = s.replace(/(?<!\\)\b(sum|prod|int|to|pi|theta|alpha|beta|gamma)\b/g, (_m, k) => symMap[k]);
  return s;
}

function applyTopLevelFractions(input: string, maxIters = 2): string {
  let s = input;
  for (let iter = 0; iter < maxIters; iter++) {
    let depthParen = 0, depthBrace = 0, depthBracket = 0;
    let slashAt = -1;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(') depthParen++;
      else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
      else if (ch === '{') depthBrace++;
      else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1);
      else if (ch === '[') depthBracket++;
      else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
      else if (ch === '/' && depthParen === 0 && depthBrace === 0 && depthBracket === 0) {
        slashAt = i; break;
      }
    }
    if (slashAt === -1) break;
    const left = s.slice(0, slashAt).trim();
    const right = s.slice(slashAt + 1).trim();
    if (!left || !right) break;
    s = `\\frac{${left}}{${right}}`;
  }
  return s;
}

import { parse } from './shorthandParser';
import { toLatexFromAst } from './latexGen';

export function toLatexShorthand(input: string): string {
  const s = input || '';
  const trimmed = s.trim();
  if (trimmed === '') return '';
  // If ends with an operator (incomplete), don't attempt full parse to avoid default 0
  if (/[+\-*/^=]\s*$/.test(s)) return s;
  // If it looks like direct LaTeX (contains a backslash), pass through unchanged
  // so keyboard templates like \int_{a}^{b} render correctly.
  if (s.includes('\\')) return s;
  try {
    const ast = parse(s);
    const out = toLatexFromAst(ast);
    if (out === '0' && trimmed !== '0' && trimmed !== '') {
      // Avoid placeholder zero: fall back to gentle replacements
      throw new Error('placeholder-zero');
    }
    return out;
  } catch {
    // Fallback to legacy simple replacements
    let t = s;
    t = replaceFunctions(t);
    t = replaceSymbols(t);
    t = replaceOperators(t);
    t = replaceDerivatives(t);
    t = applyTopLevelFractions(t);
    return t;
  }
}

function replaceOperators(input: string): string {
  let s = input;
  // Replace textual operators with LaTeX equivalents
  s = s.replace(/<=/g, '\\le');
  s = s.replace(/>=/g, '\\ge');
  s = s.replace(/!=/g, '\\ne');
  s = s.replace(/<->/g, '\\leftrightarrow');
  s = s.replace(/->/g, '\\to');
  // Infinity shorthand
  s = s.replace(/(?<!\\)\b(inf|infty)\b/g, '\\infty');
  // Degree shorthand: x^2 deg -> x^2~^\\circ (minimal heuristic)
  s = s.replace(/\bdeg\b/g, '^\\circ');
  return s;
}

function replaceDerivatives(input: string): string {
  // d/dx f(x) -> \frac{d}{dx} f(x)
  // Supports variable letters and an optional following token or ( ... ) group.
  return input.replace(/\bd\s*\/\s*d([a-zA-Z])\b(?:\s*(\([^()]+\)|[a-zA-Z0-9_\.]+))?/g, (_m, v: string, expr?: string) => {
    const rhs = expr ? ` ${expr}` : '';
    return `\\frac{d}{d${v}}${rhs}`;
  });
}

// matrix shorthand handled by parser
