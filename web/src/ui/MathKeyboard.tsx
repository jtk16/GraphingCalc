import React, { useMemo, useState } from 'react';
import type { KeySpec, KeyCategory } from '../lib/keyboardCatalog';
import { KEYBOARD_CATALOG } from '../lib/keyboardCatalog';
import { MathPreview } from './MathPreview';

export const MathKeyboard: React.FC<{
  onInsert: (key: KeySpec) => void;
  categories?: KeyCategory[];
}> = ({ onInsert, categories = KEYBOARD_CATALOG }) => {
  const [activeTab, setActiveTab] = useState<string>(categories[0]?.id ?? 'home');
  const active = useMemo(() => categories.find((c) => c.id === activeTab) ?? categories[0], [categories, activeTab]);

  return (
    <div className="p-3 max-w-5xl mx-auto">
      <div className="flex items-center justify-center gap-1 overflow-x-auto pb-3">
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setActiveTab(c.id)}
            className={`px-3 py-1.5 text-xs rounded-md border ${activeTab === c.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-white/70 dark:bg-gray-900/60 border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
          >
            {c.label}
          </button>
        ))}
        <div className="flex-1" />
        <div className="text-[11px] text-gray-500 pr-2 hidden md:block">Click to insert into focused input</div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-2 justify-items-center">
        {active.keys.map((k) => (
          <button
            key={k.id}
            title={k.title}
            className="px-4 py-3 rounded-md border text-base bg-white/70 dark:bg-gray-900/60 border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 min-w-[64px] min-h-[44px] grid place-items-center"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert(k)}
          >
            {iconFor(k)}
          </button>
        ))}
      </div>
    </div>
  );
};

function iconFor(k: KeySpec) {
  // Provide KaTeX-rendered icons for common keys
  const map: Record<string, string> = {
    frac: '\\frac{a}{b}',
    sqrt: '\\sqrt{x}',
    pow: 'x^{y}',
    sub: 'x_{i}',
    cdot: 'x\\cdot y',
    int: '\\int',
    intab: '\\int_{a}^{b}',
    sum: '\\sum',
    sumlimits: '\\sum_{i=1}^{n}',
    prod: '\\prod',
    prodlimits: '\\prod_{i=1}^{n}',
    deriv: '\\frac{d}{dx}',
    pderiv: '\\frac{\\partial}{\\partial x}',
    le: '\\le',
    ge: '\\ge',
    ne: '\\ne',
    to: '\\to',
    lra: '\\leftrightarrow',
    pi: '\\pi',
    theta: '\\theta',
    sin: '\\sin',
    cos: '\\cos',
    heaviside: 'u(x)',
    ramp: 'ramp(x)',
    sgn: 'sgn(x)',
    rect: 'rect(x,1)',
    tri: 'tri(x,1)',
    conv: 'f \\ast g',
    piecewise: '\\begin{cases} \\text{cond} & \\text{expr} \\end{cases}',
    bmatrix: '\\begin{bmatrix} a & b \\ c & d \\end{bmatrix}',
    pmatrix: '\\begin{pmatrix} a & b \\ c & d \\end{pmatrix}',
    bmatrix3: '\\begin{bmatrix} a & b & c \\ d & e & f \\ g & h & i \\end{bmatrix}',
  };
  const tex = map[k.id];
  if (tex) {
    return <MathPreview tex={tex} />;
  }
  // fallback: plain label
  return <span>{k.label}</span>;
}
