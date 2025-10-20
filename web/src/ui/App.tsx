import React, { useRef, useState } from 'react';
import { ResultCanvas } from './ResultCanvas';
import type { TaskResult } from '../types';
import { compute } from '../kernel/compute';
import { ExpressionsPanel2 as ExpressionsPanel } from './ExpressionsPanel2';
import { MathKeyboard } from './MathKeyboard';
import type { KeySpec } from '../lib/keyboardCatalog';
// Traces are now computed inside ResultCanvas based on view

export const App: React.FC = () => {
  const [query, setQuery] = useState<string>('plot sin(x) from -6.28 to 6.28');
  const [result, setResult] = useState<TaskResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [insertHandler, setInsertHandler] = useState<null | ((key: KeySpec) => void)>(null);
  const [rowSpecs, setRowSpecs] = useState<Array<{ expr: string; color: string; visible: boolean }>>([]);
  const [sidebarWidth, setSidebarWidth] = useState<number>(360);
  const mainRef = useRef<HTMLDivElement>(null);

  function beginResize(e: React.MouseEvent) {
    e.preventDefault();
    const container = mainRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    function onMove(ev: MouseEvent) {
      const x = ev.clientX - rect.left;
      const min = 240; const max = Math.min(700, rect.width - 280);
      const w = Math.max(min, Math.min(max, x));
      setSidebarWidth(w);
    }
    function onUp() {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  const placeholder = 'e.g., bode of (s+2)/(s(s+3)) or plot y=sin(x)';

  async function run() {
    setBusy(true);
    const out: TaskResult = await compute(query);
    setResult(out);
    setBusy(false);
  }

  return (
    <div className="h-full min-h-full bg-slate-50 text-slate-900 dark:bg-gray-950 dark:text-gray-100">
      <div className="flex flex-col h-full">
        <header className="border-b bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60 dark:bg-gray-900/60 dark:border-gray-800">
          <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center gap-3">
            <div className="font-semibold tracking-tight text-lg">Calc</div>
            <div className="hidden md:flex items-center text-xs text-gray-500 dark:text-gray-400">
              Desmos-like interface (UI first)
            </div>
            <div className="flex-1" />
            <div className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="hidden md:block w-[36rem] rounded-md border px-3 py-2 text-sm bg-white/70 dark:bg-gray-900/70 border-gray-200 dark:border-gray-800"
              />
              <button
                onClick={run}
                disabled={busy}
                className="rounded-md bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 text-sm disabled:opacity-50"
              >
                {busy ? 'Running…' : 'Run'}
              </button>
            </div>
          </div>
        </header>

        <main ref={mainRef} className="flex-1 max-w-screen-2xl mx-auto w-full p-4 flex gap-2">
          <aside style={{ width: sidebarWidth }} className="shrink-0 rounded-lg border bg-white/70 dark:bg-gray-900/60 border-gray-200 dark:border-gray-800 overflow-hidden">
            <ExpressionsPanel registerInsertHandler={(fn) => setInsertHandler(() => fn)} onRowsChange={setRowSpecs} />
          </aside>
          <div
            role="separator"
            aria-orientation="vertical"
            onMouseDown={beginResize}
            className="w-1.5 cursor-col-resize rounded-full bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 select-none"
            title="Drag to resize"
          />
          <section className="flex-1 rounded-lg border bg-white/70 dark:bg-gray-900/60 border-gray-200 dark:border-gray-800 p-3">
            <ResultCanvas result={result} rows={rowSpecs} />
          </section>
        </main>
        <footer className="border-t bg-white/70 dark:bg-gray-900/60 border-gray-200 dark:border-gray-800">
          <div className="max-w-screen-2xl mx-auto">
            <MathKeyboard onInsert={(k) => insertHandler?.(k)} />
          </div>
        </footer>
      </div>
    </div>
  );
};
