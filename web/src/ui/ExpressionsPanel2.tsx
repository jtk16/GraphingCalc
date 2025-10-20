import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExpressionRow } from './ExpressionRow';
import type { KeySpec } from '../lib/keyboardCatalog';
import { makeBaseEnv, type Env } from '../lib/typesys';
import { parse } from '../lib/shorthandParser';
import { analyze } from '../lib/analyze';
import { typeToString } from '../lib/typesys';

type Row = { id: string; expr: string; color: string; visible: boolean; mode: 'styled' | 'raw' };

export const ExpressionsPanel2: React.FC<{
  registerInsertHandler?: (fn: (key: KeySpec) => void) => void;
  onRowsChange?: (rows: Array<{ expr: string; color: string; visible: boolean }>) => void;
}> = ({ registerInsertHandler, onRowsChange }) => {
  const [rows, setRows] = useState<Array<Row>>([
    { id: 'r1', expr: 'y = sin(x)', color: '#ef4444', visible: true, mode: 'styled' },
    { id: 'r2', expr: 'y = cos(x)', color: '#3b82f6', visible: true, mode: 'styled' },
  ]);
  const activeIdRef = useRef<string | null>(null);
  const caretMap = useRef(new Map<string, number>());

  function addRow() {
    setRows((r) => [...r, { id: crypto.randomUUID(), expr: '', color: '#10b981', visible: true, mode: 'styled' }]);
  }

  function updateRow(id: string, patch: Partial<Row>) {
    setRows((r) => r.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function removeRow(id: string) {
    setRows((r) => r.filter((row) => row.id !== id));
  }

  function handleSetActive(id: string) {
    activeIdRef.current = id;
  }

  function applyKeyToActive(key: KeySpec) {
    const id = activeIdRef.current;
    if (!id) return;
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    const value = row.expr;
    const start = caretMap.current.get(id) ?? value.length;
    const end = start;
    const before = value.slice(0, start);
    const sel = value.slice(start, end);
    const after = value.slice(end);

    let inserted = '';
    let caretPos = 0;
    let newVal = '';

    switch (key.kind) {
      case 'text':
        inserted = key.text;
        newVal = before + inserted + after;
        caretPos = (before + inserted).length;
        break;
      case 'wrap':
        inserted = `${key.prefix}${sel || ''}${key.suffix}`;
        newVal = before + inserted + after;
        caretPos = (before + key.prefix + (sel || '')).length;
        break;
      case 'frac': {
        // Empty numerator/denominator with caret in numerator
        inserted = `\\frac{}{}`;
        newVal = before + inserted + after;
        caretPos = (before + `\\frac{`).length; // inside first {}
        break;
      }
      case 'sqrt':
        inserted = `\\sqrt{${sel || ''}}`;
        newVal = before + inserted + after;
        caretPos = (before + `\\sqrt{`).length;
        break;
      case 'abs':
        inserted = `\\lvert ${sel || ''} \\rvert`;
        newVal = before + inserted + after;
        caretPos = (before + `\\lvert `).length;
        break;
      case 'pow':
        inserted = `^{${sel || ''}}`;
        newVal = before + inserted + after;
        caretPos = (before + '^{').length;
        break;
      case 'sub':
        inserted = `_{${sel || ''}}`;
        newVal = before + inserted + after;
        caretPos = (before + '_{').length;
        break;
      case 'paren':
        inserted = `(${sel || ''})`;
        newVal = before + inserted + after;
        caretPos = (before + '(' + (sel || '')).length;
        break;
      case 'bracket':
        inserted = `[${sel || ''}]`;
        newVal = before + inserted + after;
        caretPos = (before + '[' + (sel || '')).length;
        break;
      case 'brace':
        inserted = `\\left\{${sel || ''}\\right\}`;
        newVal = before + inserted + after;
        caretPos = (before + `\\left\{` + (sel || '')).length;
        break;
      default:
        return;
    }

    updateRow(id, { expr: newVal });
    caretMap.current.set(id, caretPos);
  }

  useEffect(() => {
    if (registerInsertHandler) registerInsertHandler(applyKeyToActive);
  }, [registerInsertHandler, rows]);

  // Build a cumulative environment and per-row analysis
  const analyses = useMemo(() => {
    const env: Env = makeBaseEnv();
    const result: Array<{ type: string; defines?: string; diags: string[] }> = [];
    for (const row of rows) {
      try {
        const ast = parse(row.expr);
        const an = analyze(ast, env);
        if (an.defines) env.set(an.defines.name, { name: an.defines.name, type: an.defines.type });
        result.push({
          type: typeToString(an.type),
          defines: an.defines ? `${an.defines.name}: ${typeToString(an.defines.type)}` : undefined,
          diags: an.diagnostics.map((d) => `${d.severity}: ${d.message}`),
        });
      } catch (e) {
        result.push({ type: 'Unknown', diags: ['error: parse error'] });
      }
    }
    return result;
  }, [rows]);

  // Notify parent about rows for plotting
  useEffect(() => {
    onRowsChange?.(rows.map(r => ({ expr: r.expr, color: r.color, visible: r.visible })));
  }, [rows, onRowsChange]);

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-gray-200/80 dark:border-gray-800/80 text-sm font-medium">
        Expressions
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-3">
        {rows.map((row, idx) => {
          const handleDragStart = (e: React.DragEvent) => {
            e.dataTransfer.setData('text/plain', row.id);
            e.dataTransfer.effectAllowed = 'move';
          };
          const handleDragOver = (e: React.DragEvent) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
          };
          const handleDrop = (e: React.DragEvent) => {
            e.preventDefault();
            const srcId = e.dataTransfer.getData('text/plain');
            if (!srcId || srcId === row.id) return;
            const srcIdx = rows.findIndex(r => r.id === srcId);
            const dstIdx = idx;
            if (srcIdx < 0 || dstIdx < 0 || srcIdx === dstIdx) return;
            setRows((curr) => {
              const copy = curr.slice();
              const [moved] = copy.splice(srcIdx, 1);
              copy.splice(dstIdx, 0, moved);
              return copy;
            });
          };
          return (
            <ExpressionRow
              key={row.id}
              index={idx + 1}
              value={row.expr}
              color={row.color}
              visible={row.visible}
              editMode={row.mode}
              onChange={(v) => { updateRow(row.id, { expr: v }); activeIdRef.current = row.id; }}
              onColor={(c) => updateRow(row.id, { color: c })}
              onVisible={(v) => updateRow(row.id, { visible: v })}
              onToggleMode={() => updateRow(row.id, { mode: row.mode === 'styled' ? 'raw' : 'styled' })}
              onRemove={() => removeRow(row.id)}
              onCaret={(i) => { caretMap.current.set(row.id, i); handleSetActive(row.id); }}
              footerNote={[
                analyses[idx]?.defines ? `defines ${analyses[idx].defines}` : undefined,
                analyses[idx]?.type ? `type ${analyses[idx].type}` : undefined,
              ]
                .filter(Boolean)
                .join(' · ')}
              draggable
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              caret={caretMap.current.get(row.id) ?? row.expr.length}
            />
          );
        })}
      </div>
      <div className="p-3 border-t border-gray-200/80 dark:border-gray-800/80">
        <button
          onClick={addRow}
          className="w-full rounded-md border border-dashed border-gray-300 dark:border-gray-700 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          + Add expression
        </button>
      </div>
    </div>
  );
};
