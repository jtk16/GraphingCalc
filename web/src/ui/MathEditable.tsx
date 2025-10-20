import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import katex from 'katex';
import { MathPreview } from './MathPreview';
import { toLatexShorthand } from '../lib/latexTransform';

type Props = {
  value: string;
  onChange: (v: string) => void;
  caret?: number;
  onCaret?: (i: number) => void;
  className?: string;
};

function applySubstitutions(src: string, caret: number): { value: string; caret: number } {
  // Basic text-to-LaTeX shorthands
  const rules: Array<{ re: RegExp; rep: (m: RegExpExecArray, nextCh: string) => { text: string; delta: number } | null }>
    = [
    { re: /\\?sqrt/g, rep: (m, next) => (m[0].startsWith('\\') || next === '{') ? null : ({ text: '\\sqrt{}', delta: 6 }) },
    { re: /\\?sin/g, rep: (m, next) => (m[0].startsWith('\\') || /[A-Za-z]/.test(next)) ? null : ({ text: '\\sin ', delta: 4 }) },
    { re: /\\?cos/g, rep: (m, next) => (m[0].startsWith('\\') || /[A-Za-z]/.test(next)) ? null : ({ text: '\\cos ', delta: 4 }) },
    { re: /\\?tan/g, rep: (m, next) => (m[0].startsWith('\\') || /[A-Za-z]/.test(next)) ? null : ({ text: '\\tan ', delta: 4 }) },
    { re: /\\?ln/g, rep: (m, next) => (m[0].startsWith('\\') || /[A-Za-z]/.test(next)) ? null : ({ text: '\\ln ', delta: 3 }) },
    { re: /\\?log/g, rep: (m, next) => (m[0].startsWith('\\') || /[A-Za-z]/.test(next)) ? null : ({ text: '\\log ', delta: 4 }) },
    // Operators
    { re: /<=/g, rep: () => ({ text: '\\le', delta: 1 }) },
    { re: />=/g, rep: () => ({ text: '\\ge', delta: 1 }) },
    { re: /!=/g, rep: () => ({ text: '\\ne', delta: 1 }) },
    { re: /<->/g, rep: () => ({ text: '\\leftrightarrow', delta: '\\leftrightarrow'.length - 3 }) },
    { re: /->/g, rep: () => ({ text: '\\to', delta: 1 }) },
    { re: /\b(inf|infty)\b/g, rep: () => ({ text: '\\infty', delta: '\\infty'.length - 3 }) },
  ];
  let out = src;
  let c = caret;
  for (const r of rules) {
    r.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = r.re.exec(out))) {
      const start = m.index;
      const end = start + m[0].length;
      const nextCh = out[end] ?? '';
      const repSpec = r.rep(m, nextCh);
      if (!repSpec) { continue; }
      // Only replace if match ends at or before caret (so we can update caret)
      const before = out.slice(0, start);
      const after = out.slice(end);
      const rep = repSpec;
      out = before + rep.text + after;
      if (end <= c) {
        c += rep.text.length - (end - start);
        if (rep.text === '\\sqrt{}' && end === c) c -= 1; // caret inside braces
      }
      // advance manually to avoid infinite loops
      r.re.lastIndex = start + rep.text.length;
    }
  }
  return { value: out, caret: Math.max(0, Math.min(out.length, c)) };
}

export const MathEditable: React.FC<Props> = ({ value, onChange, caret: caretProp, onCaret, className }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [caret, setCaret] = useState<number>(caretProp ?? value.length);
  const [measuredPx, setMeasuredPx] = useState<number>(0);
  const [caretLeft, setCaretLeft] = useState<number>(0);
  const [selStart, setSelStart] = useState<number | null>(null);
  const [selEnd, setSelEnd] = useState<number | null>(null);
  const selectingRef = useRef(false);
  useEffect(() => { if (caretProp != null) setCaret(caretProp); }, [caretProp]);

  const latex = toLatexShorthand(value);

  // Focus hidden input when clicking the display
  function focusInput() { inputRef.current?.focus(); }

  function commit(v: string, c: number) {
    const sub = applySubstitutions(v, c);
    onChange(sub.value);
    setCaret(sub.caret);
    onCaret?.(sub.caret);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!inputRef.current) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); const nc = Math.max(0, caret - 1); setCaret(nc); onCaret?.(nc); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); const nc = Math.min(value.length, caret + 1); setCaret(nc); onCaret?.(nc); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const nav = navigateFrac(value, caret, e.key === 'ArrowDown' ? 'down' : 'up');
      if (nav != null) { setCaret(nav); onCaret?.(nav); }
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const next = navigateSlots(value, caret, !e.shiftKey);
      if (next != null) { setCaret(next); onCaret?.(next); }
      return;
    }
    if (e.key === 'Home') { e.preventDefault(); setCaret(0); onCaret?.(0); return; }
    if (e.key === 'End') { e.preventDefault(); setCaret(value.length); onCaret?.(value.length); return; }
    if (e.key === 'Backspace') {
      e.preventDefault();
      const hasSel = selStart != null && selEnd != null && selStart !== selEnd;
      if (hasSel) {
        const a = Math.min(selStart!, selEnd!); const b = Math.max(selStart!, selEnd!);
        const nv = value.slice(0, a) + value.slice(b);
        commit(nv, a);
        setSelStart(null); setSelEnd(null);
      } else {
        if (caret <= 0) return;
        const nv = value.slice(0, caret - 1) + value.slice(caret);
        commit(nv, caret - 1);
      }
      return;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      const hasSel = selStart != null && selEnd != null && selStart !== selEnd;
      if (hasSel) {
        const a = Math.min(selStart!, selEnd!); const b = Math.max(selStart!, selEnd!);
        const nv = value.slice(0, a) + value.slice(b);
        commit(nv, a);
        setSelStart(null); setSelEnd(null);
      } else {
        if (caret >= value.length) return;
        const nv = value.slice(0, caret) + value.slice(caret + 1);
        commit(nv, caret);
      }
      return;
    }
  }

  function onBeforeInput(e: React.FormEvent<HTMLInputElement> & { data?: string }) {
    const data = (e as any).data as string | undefined;
    if (!data) return;
    e.preventDefault();
    // Smart pairs and superscripts/subscripts
    const hasSel = selStart != null && selEnd != null && selStart !== selEnd;
    const aSel = hasSel ? Math.min(selStart!, selEnd!) : caret;
    const bSel = hasSel ? Math.max(selStart!, selEnd!) : caret;
    // Auto-fraction when typing '/': y -> \frac{y}{ }
    if (data === '/') {
      // Always insert an empty fraction and place caret in the numerator {}
      const before = value.slice(0, aSel);
      const after = value.slice(bSel);
      const ins = `\\frac{}{} `;
      const nv = `${before}${ins}${after}`;
      const newCaret = (before + `\\frac{`).length; // inside first {}
      commit(nv, newCaret);
      setSelStart(null); setSelEnd(null);
      return;
    }
    if (data === '^') {
      const ins = '^{}';
      const nv = value.slice(0, aSel) + ins + value.slice(bSel);
      commit(nv, aSel + 2); // inside braces
      setSelStart(null); setSelEnd(null);
      return;
    }
    if (data === '_') {
      const ins = '_{}';
      const nv = value.slice(0, aSel) + ins + value.slice(bSel);
      commit(nv, aSel + 2);
      setSelStart(null); setSelEnd(null);
      return;
    }
    if (data === '(') {
      const nv = value.slice(0, aSel) + '()' + value.slice(bSel);
      commit(nv, aSel + 1);
      setSelStart(null); setSelEnd(null);
      return;
    }
    if (data === '[') {
      const nv = value.slice(0, aSel) + '[]' + value.slice(bSel);
      commit(nv, aSel + 1);
      setSelStart(null); setSelEnd(null);
      return;
    }
    const nv = value.slice(0, aSel) + data + value.slice(bSel);
    commit(nv, aSel + data.length);
    if (hasSel) { setSelStart(null); setSelEnd(null); }
  }

  function onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    const hasSel = selStart != null && selEnd != null && selStart !== selEnd;
    const aSel = hasSel ? Math.min(selStart!, selEnd!) : caret;
    const bSel = hasSel ? Math.max(selStart!, selEnd!) : caret;
    const nv = value.slice(0, aSel) + text + value.slice(bSel);
    commit(nv, aSel + text.length);
    if (hasSel) { setSelStart(null); setSelEnd(null); }
  }

  function onClick(e: React.MouseEvent) {
    focusInput();
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const padLeft = parseFloat(cs.paddingLeft || '0');
    const x = e.clientX - rect.left + el.scrollLeft - padLeft;
    // Binary search index whose measured width is closest to x
    let lo = 0, hi = value.length, best = 0;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const tex = toLatexShorthand(value.slice(0, mid));
      const m = measureRef.current!;
      m.innerHTML = '';
      const node = document.createElement('div');
      node.style.display = 'inline-block';
      try { node.innerHTML = katex.renderToString(tex || '', { throwOnError: false, displayMode: false, trust: true }); } catch {}
      m.appendChild(node);
      const w = node.getBoundingClientRect().width;
      if (w <= x) { best = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    setCaret(best);
    onCaret?.(best);
    setSelStart(null); setSelEnd(null);
  }

  // Compute caret pixel width for prefix (best-effort)
  useLayoutEffect(() => {
    const m = measureRef.current;
    if (!m) return;
    try {
      // Render prefix LaTeX and measure its width
      const prefix = value.slice(0, caret);
      const tex = toLatexShorthand(prefix);
      // Inject rendered HTML
      m.innerHTML = '';
      const node = document.createElement('div');
      node.style.display = 'inline-block';
      node.innerHTML = katex.renderToString(tex || '', { throwOnError: false, displayMode: false, trust: true });
      m.appendChild(node);
      const w = node.getBoundingClientRect().width;
      setMeasuredPx(w);
    } catch {
      // Fallback: proportional
      const box = wrapRef.current?.getBoundingClientRect();
      if (box) setMeasuredPx(((value.length ? caret / value.length : 0) * box.width));
    }
  }, [value, caret]);

  // Update caret left taking into account padding and scroll
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const padLeft = parseFloat(cs.paddingLeft || '0');
    const scroll = el.scrollLeft || 0;
    setCaretLeft(Math.max(0, padLeft + measuredPx - scroll));
  }, [measuredPx]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    function onScroll() {
      const cs = getComputedStyle(el);
      const padLeft = parseFloat(cs.paddingLeft || '0');
      setCaretLeft(Math.max(0, padLeft + measuredPx - el.scrollLeft));
    }
    el.addEventListener('scroll', onScroll);
    return () => el.removeEventListener('scroll', onScroll);
  }, [measuredPx]);

  // Ensure caret remains visible by scrolling the container (if it overflows)
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const pos = measuredPx;
    const scroll = (el.scrollLeft ?? 0);
    if (pos < scroll + 24) el.scrollLeft = Math.max(0, pos - 24);
    else if (pos > scroll + box.width - 24) el.scrollLeft = pos - box.width + 24;
  }, [measuredPx, value]);

  // Render caret overlay position as proportion of container width
  const caretStyle: React.CSSProperties = { position: 'absolute', top: 2, bottom: 2, width: 2, background: '#2563eb', opacity: 0.9, left: `${caretLeft}px` };
  const selStyle: React.CSSProperties | null = (() => {
    if (selStart == null || selEnd == null || selStart === selEnd) return null;
    const a = Math.min(selStart, selEnd);
    const b = Math.max(selStart, selEnd);
    const el = wrapRef.current;
    if (!el) return null;
    const cs = getComputedStyle(el);
    const padLeft = parseFloat(cs.paddingLeft || '0');
    // Measure a and b
    const m = measureRef.current;
    if (!m) return null;
    const measureAt = (idx: number) => {
      m.innerHTML = '';
      const node = document.createElement('div'); node.style.display = 'inline-block';
      try { node.innerHTML = katex.renderToString(toLatexShorthand(value.slice(0, idx)) || '', { throwOnError: false, displayMode: false, trust: true }); } catch {}
      m.appendChild(node);
      return node.getBoundingClientRect().width;
    };
    const left = padLeft + measureAt(a) - (el.scrollLeft || 0);
    const right = padLeft + measureAt(b) - (el.scrollLeft || 0);
    return { position: 'absolute', top: 4, bottom: 4, left, width: Math.max(1, right - left), background: 'rgba(59,130,246,0.25)', borderRadius: 3 } as React.CSSProperties;
  })();

  return (
    <div className={className}>
      <div
        ref={wrapRef}
        className="relative overflow-x-auto border rounded px-2 py-1 cursor-text min-w-[6rem] no-scrollbar leading-tight whitespace-nowrap"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        onDoubleClick={focusInput}
      >
        {selStyle && <div style={selStyle} />}
        <MathPreview tex={latex} displayMode={false} className="text-base inline-block min-w-[1ch]" />
        {/* Caret */}
        <div style={caretStyle} className="animate-caret" />
        {/* Hidden prefix measurer */}
        <div ref={measureRef} className="absolute -z-10 opacity-0 pointer-events-none text-base" />
        {/* Hidden input for capturing keyboard */}
        <input
          ref={inputRef}
          value=""
          onKeyDown={onKeyDown}
          onBeforeInput={onBeforeInput as any}
          onPaste={onPaste}
          onBlur={() => { /* keep caret; no-op */ }}
          className="absolute opacity-0 pointer-events-none w-0 h-0"
        />
      </div>
    </div>
  );
};

// Structural navigation within \frac{..}{..}: allow ArrowDown/Up to hop between numerator/denominator
function findMatchingBrace(s: string, openIndex: number): number {
  if (s[openIndex] !== '{') return -1;
  let depth = 1;
  for (let i = openIndex + 1; i < s.length; i++) {
    const ch = s[i];
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

type FracRange = {
  start: number; end: number;
  numL: number; numR: number; // positions of { and }
  denL: number; denR: number;
};

function parseFractions(s: string): FracRange[] {
  const out: FracRange[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s.slice(i, i + 5) === '\\frac') {
      // find first '{'
      let j = i + 5;
      while (j < s.length && /\s/.test(s[j])) j++;
      if (s[j] !== '{') continue;
      const numL = j;
      const numR = findMatchingBrace(s, numL);
      if (numR < 0) continue;
      j = numR + 1;
      while (j < s.length && /\s/.test(s[j])) j++;
      if (s[j] !== '{') continue;
      const denL = j;
      const denR = findMatchingBrace(s, denL);
      if (denR < 0) continue;
      out.push({ start: i, end: denR + 1, numL, numR, denL, denR });
      i = denR; // jump ahead
    }
  }
  return out;
}

function navigateFrac(s: string, index: number, dir: 'down' | 'up'): number | null {
  const fracs = parseFractions(s);
  // choose innermost containing index
  let best: FracRange | null = null;
  let inNum = false;
  let inDen = false;
  for (const f of fracs) {
    const insideNum = index > f.numL && index <= f.numR;
    const insideDen = index > f.denL && index <= f.denR;
    if (insideNum || insideDen) {
      if (!best || (f.end - f.start) < (best.end - best.start)) {
        best = f; inNum = insideNum; inDen = insideDen;
      }
    }
  }
  if (!best) return null;
  if (dir === 'down' && inNum) {
    // map relative offset from num to den
    const rel = Math.max(0, Math.min(best.numR - best.numL - 1, index - (best.numL + 1)));
    const target = Math.min(best.denR, best.denL + 1 + rel);
    return target;
  }
  if (dir === 'up' && inDen) {
    const rel = Math.max(0, Math.min(best.denR - best.denL - 1, index - (best.denL + 1)));
    const target = Math.min(best.numR, best.numL + 1 + rel);
    return target;
  }
  return null;
}

// Tab/Shift-Tab navigation across empty slots: {}, \frac{}{}, \sqrt{}
function navigateSlots(s: string, index: number, forward: boolean): number | null {
  const slots: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '{') {
      const r = findMatchingBrace(s, i);
      if (r > i + 1) {
        const inner = s.slice(i + 1, r);
        if (inner.length === 0) slots.push(i + 1);
      }
      i = Math.max(i, (r > 0 ? r : i));
    }
  }
  if (slots.length === 0) return null;
  if (forward) {
    for (const pos of slots) if (pos > index) return pos;
    return slots[0]; // wrap
  } else {
    for (let j = slots.length - 1; j >= 0; j--) if (slots[j] < index) return slots[j];
    return slots[slots.length - 1]; // wrap
  }
}
