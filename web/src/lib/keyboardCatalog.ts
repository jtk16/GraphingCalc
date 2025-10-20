export type KeyKind =
  | 'text'
  | 'wrap'
  | 'frac'
  | 'sqrt'
  | 'abs'
  | 'pow'
  | 'sub'
  | 'paren'
  | 'bracket'
  | 'brace';

export type KeySpec =
  | { id: string; label: string; kind: 'text'; text: string; title?: string }
  | { id: string; label: string; kind: 'wrap'; prefix: string; suffix: string; title?: string }
  | { id: string; label: string; kind: 'frac'; title?: string }
  | { id: string; label: string; kind: 'sqrt'; title?: string }
  | { id: string; label: string; kind: 'abs'; title?: string }
  | { id: string; label: string; kind: 'pow'; title?: string }
  | { id: string; label: string; kind: 'sub'; title?: string }
  | { id: string; label: string; kind: 'paren'; title?: string }
  | { id: string; label: string; kind: 'bracket'; title?: string }
  | { id: string; label: string; kind: 'brace'; title?: string };

export type KeyCategory = { id: string; label: string; keys: KeySpec[] };

// Optional iconTex property can be attached to keys by consumers of this catalog
// to render KaTeX for the button. We keep the type simple and augment at runtime.

export const KEYBOARD_CATALOG: KeyCategory[] = [
  {
    id: 'home',
    label: 'Home',
    keys: [
      { id: 'paren', label: '( )', kind: 'paren' },
      { id: 'frac', label: 'a/b', kind: 'frac', title: 'Fraction' },
      { id: 'sqrt', label: '√', kind: 'sqrt' },
      { id: 'pow', label: 'x^y', kind: 'pow', title: 'Exponent' },
      { id: 'sub', label: 'x_y', kind: 'sub', title: 'Subscript' },
      { id: 'eq', label: '=', kind: 'text', text: ' = ' },
      { id: 'plus', label: '+', kind: 'text', text: ' + ' },
      { id: 'minus', label: '−', kind: 'text', text: ' - ' },
      { id: 'cdot', label: '·', kind: 'text', text: ' \\cdot ' },
      { id: 'int', label: '∫', kind: 'text', text: ' \\int ' },
      { id: 'sum', label: '∑', kind: 'text', text: ' \\sum ' },
      { id: 'deriv', label: 'd/dx', kind: 'text', text: ' \\frac{d}{dx} ' , title: 'Derivative'},
      { id: 'pi', label: 'π', kind: 'text', text: ' \\pi ' },
      { id: 'theta', label: 'θ', kind: 'text', text: ' \\theta ' },
      { id: 'sin', label: 'sin', kind: 'text', text: ' \\sin ' },
      { id: 'cos', label: 'cos', kind: 'text', text: ' \\cos ' },
    ],
  },
  {
    id: 'ops',
    label: 'Operators',
    keys: [
      { id: 'plus', label: '+', kind: 'text', text: ' + ' },
      { id: 'minus', label: '−', kind: 'text', text: ' - ' },
      { id: 'cdot', label: '·', kind: 'text', text: ' \\cdot ' },
      { id: 'frac', label: 'a/b', kind: 'frac', title: 'Fraction' },
      { id: 'pow', label: 'x^y', kind: 'pow', title: 'Exponent' },
      { id: 'sub', label: 'x_y', kind: 'sub', title: 'Subscript' },
      { id: 'sqrt', label: '√', kind: 'sqrt' },
      { id: 'abs', label: '|x|', kind: 'abs' },
      { id: 'paren', label: '( )', kind: 'paren' },
      { id: 'brack', label: '[ ]', kind: 'bracket' },
      { id: 'brace', label: '{ }', kind: 'brace' },
    ],
  },
  {
    id: 'rel',
    label: 'Relations',
    keys: [
      { id: 'eq', label: '=', kind: 'text', text: ' = ' },
      { id: 'ne', label: '≠', kind: 'text', text: ' \\ne ' },
      { id: 'lt', label: '<', kind: 'text', text: ' < ' },
      { id: 'gt', label: '>', kind: 'text', text: ' > ' },
      { id: 'le', label: '≤', kind: 'text', text: ' \\le ' },
      { id: 'ge', label: '≥', kind: 'text', text: ' \\ge ' },
      { id: 'propto', label: '∝', kind: 'text', text: ' \\propto ' },
      { id: 'approx', label: '≈', kind: 'text', text: ' \\approx ' },
      { id: 'to', label: '→', kind: 'text', text: ' \\to ' },
      { id: 'lra', label: '↔', kind: 'text', text: ' \\leftrightarrow ' },
    ],
  },
  {
    id: 'calc',
    label: 'Calculus',
    keys: [
      { id: 'int', label: '∫', kind: 'text', text: ' \\int ' },
      { id: 'intab', label: '∫_a^b', kind: 'text', text: ' \\int_{a}^{b} ' , title: 'Integral with bounds'},
      { id: 'sum', label: '∑', kind: 'text', text: ' \\sum ' },
      { id: 'sumlimits', label: '∑_{i=1}^n', kind: 'text', text: ' \\sum_{i=1}^{n} ' , title: 'Sum with limits'},
      { id: 'prod', label: '∏', kind: 'text', text: ' \\prod ' },
      { id: 'prodlimits', label: '∏_{i=1}^n', kind: 'text', text: ' \\prod_{i=1}^{n} ' , title: 'Product with limits'},
      { id: 'lim', label: 'lim', kind: 'text', text: ' \\lim ' },
      { id: 'limitto', label: 'lim_{x→…}', kind: 'text', text: ' \\lim_{x \\to \\infty} ' , title: 'Limit x→…'},
      { id: 'partial', label: '∂', kind: 'text', text: ' \\partial ' },
      { id: 'infty', label: '∞', kind: 'text', text: ' \\infty ' },
      { id: 'degree', label: '°', kind: 'text', text: ' ^\\circ ' },
      { id: 'deriv', label: 'd/dx', kind: 'text', text: ' \\frac{d}{dx} ' , title: 'Derivative'},
      { id: 'pderiv', label: '∂/∂x', kind: 'text', text: ' \\frac{\\partial}{\\partial x} ' , title: 'Partial derivative'},
    ],
  },
  {
    id: 'func',
    label: 'Functions',
    keys: [
      { id: 'sin', label: 'sin', kind: 'text', text: ' \\sin ' },
      { id: 'cos', label: 'cos', kind: 'text', text: ' \\cos ' },
      { id: 'tan', label: 'tan', kind: 'text', text: ' \\tan ' },
      { id: 'ln', label: 'ln', kind: 'text', text: ' \\ln ' },
      { id: 'log', label: 'log', kind: 'text', text: ' \\log ' },
      { id: 'exp', label: 'exp', kind: 'text', text: ' \\exp ' },
    ],
  },
  {
    id: 'signals',
    label: 'Signals',
    keys: [
      { id: 'heaviside', label: 'u(x)', kind: 'text', text: ' u(x) ' , title: 'Heaviside/step'},
      { id: 'ramp', label: 'ramp(x)', kind: 'text', text: ' ramp(x) ' },
      { id: 'sgn', label: 'sgn(x)', kind: 'text', text: ' sgn(x) ' },
      { id: 'rect', label: 'rect(x,w)', kind: 'text', text: ' rect(x,1) ' },
      { id: 'tri', label: 'tri(x,w)', kind: 'text', text: ' tri(x,1) ' },
      { id: 'conv', label: 'conv', kind: 'text', text: ' conv( f(x), g(x) ) ' },
      { id: 'piecewise', label: 'piecewise', kind: 'text', text: ' piecewise(x<0, -x, x>=0, x) ' },
    ],
  },
  {
    id: 'greek',
    label: 'Greek',
    keys: [
      { id: 'alpha', label: 'α', kind: 'text', text: ' \\alpha ' },
      { id: 'beta', label: 'β', kind: 'text', text: ' \\beta ' },
      { id: 'gamma', label: 'γ', kind: 'text', text: ' \\gamma ' },
      { id: 'delta', label: 'δ', kind: 'text', text: ' \\delta ' },
      { id: 'epsilon', label: 'ϵ', kind: 'text', text: ' \\epsilon ' },
      { id: 'theta', label: 'θ', kind: 'text', text: ' \\theta ' },
      { id: 'lambda', label: 'λ', kind: 'text', text: ' \\lambda ' },
      { id: 'mu', label: 'μ', kind: 'text', text: ' \\mu ' },
      { id: 'pi', label: 'π', kind: 'text', text: ' \\pi ' },
      { id: 'sigma', label: 'σ', kind: 'text', text: ' \\sigma ' },
      { id: 'phi', label: 'φ', kind: 'text', text: ' \\phi ' },
      { id: 'omega', label: 'ω', kind: 'text', text: ' \\omega ' },
    ],
  },
  {
    id: 'sets',
    label: 'Sets',
    keys: [
      { id: 'in', label: '∈', kind: 'text', text: ' \\in ' },
      { id: 'notin', label: '∉', kind: 'text', text: ' \\notin ' },
      { id: 'subset', label: '⊂', kind: 'text', text: ' \\subset ' },
      { id: 'subseteq', label: '⊆', kind: 'text', text: ' \\subseteq ' },
      { id: 'cup', label: '∪', kind: 'text', text: ' \\cup ' },
      { id: 'cap', label: '∩', kind: 'text', text: ' \\cap ' },
      { id: 'bbR', label: 'ℝ', kind: 'text', text: ' \\mathbb{R} ' },
      { id: 'bbN', label: 'ℕ', kind: 'text', text: ' \\mathbb{N} ' },
      { id: 'bbZ', label: 'ℤ', kind: 'text', text: ' \\mathbb{Z} ' },
    ],
  },
  {
    id: 'templates',
    label: 'Templates',
    keys: [
      { id: 'bmatrix', label: '⎡⎣ ⎤⎦ 2×2', kind: 'text', text: ' \\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix} ' , title: '2x2 bmatrix'},
      { id: 'pmatrix', label: '( ) 2×2', kind: 'text', text: ' \\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} ' , title: '2x2 pmatrix'},
      { id: 'bmatrix3', label: '⎡⎣ ⎤⎦ 3×3', kind: 'text', text: ' \\begin{bmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{bmatrix} ' , title: '3x3 bmatrix'},
      { id: 'vector', label: '→x', kind: 'text', text: ' \\vec{x} ' },
      { id: 'hat', label: 'x̂', kind: 'text', text: ' \\hat{x} ' },
      { id: 'bar', label: 'x̄', kind: 'text', text: ' \\overline{x} ' },
    ],
  },
];
