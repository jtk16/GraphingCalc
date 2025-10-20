import React from 'react';
import { MathEditable } from './MathEditable';

export const ExpressionRow: React.FC<{
  index: number;
  value: string;
  color: string;
  visible: boolean;
  editMode?: 'styled' | 'raw';
  onChange: (v: string) => void;
  onColor: (c: string) => void;
  onVisible: (v: boolean) => void;
  onToggleMode?: () => void;
  onRemove: () => void;
  footerNote?: string;
  onActivate?: () => void;
  onSelectionChange?: (start: number, end: number) => void;
  caret?: number;
  onCaret?: (i: number) => void;
  // Drag and drop
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}> = ({ index, value, color, visible, editMode = 'styled', onChange, onColor, onVisible, onToggleMode, onRemove, footerNote, onActivate, onSelectionChange, caret, onCaret, draggable, onDragStart, onDragOver, onDrop }) => {
  return (
    <div
      className="rounded-md border border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/70 focus-within:ring-2 ring-blue-200 dark:ring-blue-900/50"
      onMouseDown={onActivate}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="flex items-center gap-2 p-2 border-b border-gray-100 dark:border-gray-800">
        <div className="cursor-grab select-none text-gray-500 px-1" title="Drag to reorder">⋮⋮</div>
        <div className="shrink-0 w-1.5 h-8 rounded" style={{ backgroundColor: color }} />
        <div className="text-xs text-gray-500 w-6 text-center">{index}</div>
        <label className="text-xs flex items-center gap-1 cursor-pointer select-none">
          <input type="checkbox" checked={visible} onChange={(e) => onVisible(e.target.checked)} />
          <span>Show</span>
        </label>
        <input type="color" value={color} onChange={(e) => onColor(e.target.value)} className="ml-2 h-6 w-6 p-0 border rounded" />
        <div className="flex-1" />
        <button onClick={onToggleMode} className="text-xs px-2 py-1 rounded hover:bg-gray-50 dark:hover:bg-gray-800">{editMode === 'styled' ? 'Raw' : 'Styled'}</button>
        <button onClick={onRemove} className="text-xs px-2 py-1 rounded text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20" aria-label="Remove expression">
          Remove
        </button>
      </div>
      <div className="p-3">
        {editMode === 'styled' ? (
          <MathEditable
            value={value}
            onChange={onChange}
            caret={caret}
            onCaret={(i) => onCaret?.(i)}
            className="whitespace-nowrap"
          />
        ) : (
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onClick={(e) => onCaret?.((e.target as HTMLInputElement).selectionStart ?? value.length)}
            onKeyUp={(e) => onCaret?.((e.target as HTMLInputElement).selectionStart ?? value.length)}
            onSelect={(e) => onCaret?.((e.target as HTMLInputElement).selectionStart ?? value.length)}
            placeholder="Raw LaTeX"
            className="w-full bg-transparent outline-none text-base border rounded px-2 py-1 whitespace-nowrap overflow-x-auto no-scrollbar"
          />
        )}
      </div>
      {footerNote && (
        <div className="px-3 pb-3 text-[11px] text-gray-500">{footerNote}</div>
      )}
    </div>
  );
};
