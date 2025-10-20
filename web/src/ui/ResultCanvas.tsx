import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { TaskResult } from '../types';
import { buildTraces, type Trace } from '../lib/plotFromRows';

type RowSpec = { expr: string; color: string; visible: boolean };

type View = { xmin: number; xmax: number; ymin: number; ymax: number };

function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }

function niceStep(span: number) {
  const raw = span / 10; // aim ~10 ticks
  const pow10 = Math.pow(10, Math.floor(Math.log10(raw)));
  const frac = raw / pow10;
  const step = frac < 1.5 ? 1 : frac < 3 ? 2 : frac < 7 ? 5 : 10;
  return step * pow10;
}

export const ResultCanvas: React.FC<{ result: TaskResult | null; rows?: RowSpec[] }> = ({ result, rows = [] }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<View>({ xmin: -10, xmax: 10, ymin: -10, ymax: 10 });
  const viewRef = useRef<View>(view);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [dragMode, setDragMode] = useState<'idle' | 'pan' | 'scale'>('idle');
  const dragModeRef = useRef<'idle' | 'pan' | 'scale'>('idle');
  const scaleAxisRef = useRef<null | 'x' | 'y'>(null);
  const anchorRef = useRef<{ x: number; y: number } | null>(null);

  const dpi = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  // Recompute traces based on current view range
  const traces: Trace[] = useMemo(() => {
    const steps = 1000; // dense sampling for smoothness
    return buildTraces(rows, view.xmin, view.xmax, steps);
  }, [rows, view.xmin, view.xmax]);

  // Keep ref in sync
  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => { dragModeRef.current = dragMode; }, [dragMode]);

  const MIN_SPAN = 1e-4;
  const MAX_SPAN = 1e6;
  const DEFAULT_SPAN = 20;

  function isFiniteView(v: View) {
    return [v.xmin, v.xmax, v.ymin, v.ymax].every(Number.isFinite);
  }

  function clampView(v: View): View {
    let xspan = Math.max(MIN_SPAN, Math.min(MAX_SPAN, v.xmax - v.xmin));
    let yspan = Math.max(MIN_SPAN, Math.min(MAX_SPAN, v.ymax - v.ymin));
    const cx = (v.xmin + v.xmax) / 2;
    const cy = (v.ymin + v.ymax) / 2;
    return { xmin: cx - xspan / 2, xmax: cx + xspan / 2, ymin: cy - yspan / 2, ymax: cy + yspan / 2 };
  }

  // Project world -> screen for a given view
  function worldToScreen(v: View, x: number, y: number, width: number, height: number) {
    const xspan = Math.max(MIN_SPAN, v.xmax - v.xmin);
    const yspan = Math.max(MIN_SPAN, v.ymax - v.ymin);
    const sx = ((x - v.xmin) / xspan) * width;
    const sy = height - ((y - v.ymin) / yspan) * height;
    return { x: sx, y: sy };
  }

  function screenToWorld(v: View, px: number, py: number, width: number, height: number) {
    const xspan = Math.max(MIN_SPAN, v.xmax - v.xmin);
    const yspan = Math.max(MIN_SPAN, v.ymax - v.ymin);
    const x = v.xmin + (px / width) * xspan;
    const y = v.ymin + ((height - py) / height) * yspan;
    return { x, y };
  }

  // Resize canvas to container and DPI
  function resizeCanvas() {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.width = Math.max(1, Math.floor(w * dpi));
    canvas.height = Math.max(1, Math.floor(h * dpi));
  }

  // Draw grid, axes, and traces
  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = canvas.width / dpi;
    const height = canvas.height / dpi;
    ctx.save();
    ctx.scale(dpi, dpi);
    ctx.clearRect(0, 0, width, height);

    // Axes and ticks
    const x0 = clamp(worldToScreen(view, 0, 0, width, height).x, -1e6, 1e6);
    const y0 = clamp(worldToScreen(view, 0, 0, width, height).y, -1e6, 1e6);

    // Axes lines
    const dark = document.documentElement.classList.contains('dark');
    ctx.strokeStyle = dark ? '#94a3b8' : '#64748b';
    ctx.lineWidth = 1.5;
    // y-axis
    if (view.xmin < 0 && view.xmax > 0) {
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0, height);
      ctx.stroke();
    }
    // x-axis
    if (view.ymin < 0 && view.ymax > 0) {
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(width, y0);
      ctx.stroke();
    }

    // Major ticks with labels
    ctx.fillStyle = dark ? '#cbd5e1' : '#334155';
    ctx.font = '11px ui-sans-serif, system-ui, -apple-system';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xStep = Math.max(niceStep(view.xmax - view.xmin), MIN_SPAN);
    const startX = Math.ceil(view.xmin / xStep) * xStep;
    let xcount = 0;
    for (let x = startX; x <= view.xmax; x += xStep) {
      if (++xcount > 200) break;
      const p = worldToScreen(view, x, 0, width, height);
      ctx.strokeStyle = 'rgba(100,116,139,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, height);
      ctx.stroke();
      if (Math.abs(x) > 1e-12) ctx.fillText(x.toFixed(2), p.x, Math.min(height - 14, y0 + 4));
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yStep = Math.max(niceStep(view.ymax - view.ymin), MIN_SPAN);
    const startY = Math.ceil(view.ymin / yStep) * yStep;
    let ycount = 0;
    for (let y = startY; y <= view.ymax; y += yStep) {
      if (++ycount > 200) break;
      const p = worldToScreen(view, 0, y, width, height);
      ctx.strokeStyle = 'rgba(100,116,139,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(width, p.y);
      ctx.stroke();
      if (Math.abs(y) > 1e-12) ctx.fillText(y.toFixed(2), Math.max(14, x0 - 4), p.y);
    }

    // Plot traces
    for (const t of traces) {
      if (!t.visible) continue;
      ctx.strokeStyle = t.color || '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < t.x.length; i++) {
        const x = t.x[i];
        const y = t.y[i];
        if (!isFinite(x) || !isFinite(y)) { started = false; continue; }
        const p = worldToScreen(view, x, y, width, height);
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }

    // Hover crosshair + coords
    if (hover) {
      const p = worldToScreen(view, hover.x, hover.y, width, height);
      ctx.strokeStyle = 'rgba(59,130,246,0.6)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(p.x, 0);
      ctx.lineTo(p.x, height);
      ctx.moveTo(0, p.y);
      ctx.lineTo(width, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const label = `(${hover.x.toFixed(3)}, ${hover.y.toFixed(3)})`;
      const pad = 6;
      const tx = clamp(p.x + 8, pad, width - 80);
      const ty = clamp(p.y - 22, pad, height - 20);
      ctx.fillStyle = 'rgba(2,6,23,0.75)';
      ctx.fillRect(tx - pad, ty - pad, ctx.measureText(label).width + 2 * pad, 18 + 2 * pad);
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(label, tx, ty);
    }

    ctx.restore();
  }

  // Handle interactions: wheel zoom, drag-pan, shift-drag axis scaling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let last: { x: number; y: number } | null = null;

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * dpi;
      const py = (e.clientY - rect.top) * dpi;
      const width = canvas.width;
      const height = canvas.height;
      const v = viewRef.current;
      const world = screenToWorld(v, px / dpi, py / dpi, width / dpi, height / dpi);
      const scale = Math.exp(-e.deltaY * 0.0015);
      const nxspan = (v.xmax - v.xmin) / scale;
      const nyspan = (v.ymax - v.ymin) / scale;
      const nxmin = world.x - (world.x - v.xmin) / scale;
      const nymin = world.y - (world.y - v.ymin) / scale;
      const next = clampView({ xmin: nxmin, xmax: nxmin + nxspan, ymin: nymin, ymax: nymin + nyspan });
      if (isFiniteView(next)) setView(next);
    }

    function onDown(e: MouseEvent) {
      if (e.button !== 0) return; // only left click
      last = { x: e.clientX, y: e.clientY };
      // Determine starting world anchor
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const world = screenToWorld(px, py, canvas.width / dpi, canvas.height / dpi);
      anchorRef.current = world;
      scaleAxisRef.current = null;
      if (e.shiftKey) {
        setDragMode('scale');
      } else {
        setDragMode('pan');
      }
    }
    function onMove(e: MouseEvent) {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const v = viewRef.current;
      const world = screenToWorld(v, px, py, canvas.width / dpi, canvas.height / dpi);
      setHover(world);
      if (!last) return;
      const mode = dragModeRef.current;
      if (mode === 'pan') {
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY };
        const xspan = v.xmax - v.xmin;
        const yspan = v.ymax - v.ymin;
        const nxmin = v.xmin - (dx / (canvas.width / dpi)) * xspan;
        const nymin = v.ymin + (dy / (canvas.height / dpi)) * yspan;
        const next = clampView({ xmin: nxmin, xmax: nxmin + xspan, ymin: nymin, ymax: nymin + yspan });
        if (isFiniteView(next)) setView(next);
      } else if (mode === 'scale') {
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        // Determine axis if not locked yet
        if (!scaleAxisRef.current) {
          scaleAxisRef.current = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        }
        const axis = scaleAxisRef.current;
        const anchor = anchorRef.current || world;
        if (axis === 'x') {
          // Horizontal drag controls x-scale
          const factor = Math.exp((e.clientX - last.x) * 0.003);
          const unclampedX = (v.xmax - v.xmin) / factor;
          const xspan = clamp(unclampedX, MIN_SPAN, MAX_SPAN);
          const nxmin = anchor.x - (anchor.x - v.xmin) * (xspan / (v.xmax - v.xmin));
          const next = clampView({ xmin: nxmin, xmax: nxmin + xspan, ymin: v.ymin, ymax: v.ymax });
          if (isFiniteView(next)) setView(next);
        } else if (axis === 'y') {
          // Vertical drag controls y-scale (up zooms in)
          const factor = Math.exp((last.y - e.clientY) * 0.003);
          const unclampedY = (v.ymax - v.ymin) / factor;
          const yspan = clamp(unclampedY, MIN_SPAN, MAX_SPAN);
          const nymin = anchor.y - (anchor.y - v.ymin) * (yspan / (v.ymax - v.ymin));
          const next = clampView({ xmin: v.xmin, xmax: v.xmax, ymin: nymin, ymax: nymin + yspan });
          if (isFiniteView(next)) setView(next);
        }
        last = { x: e.clientX, y: e.clientY };
      }
    }
    function onUp() {
      last = null;
      setDragMode('idle');
      scaleAxisRef.current = null;
    }

    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      canvas.removeEventListener('wheel', onWheel as any);
      canvas.removeEventListener('mousedown', onDown as any);
      window.removeEventListener('mousemove', onMove as any);
      window.removeEventListener('mouseup', onUp as any);
    };
  }, [dpi]);

  // Redraw on size, view, or data change
  useEffect(() => {
    resizeCanvas();
    draw();
  }, [view, traces, dpi, hover]);

  useEffect(() => {
    function onResize() { resizeCanvas(); draw(); }
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  function resetView() {
    setView({ xmin: -10, xmax: 10, ymin: -10, ymax: 10 });
  }

  function recenter() {
    const v = viewRef.current;
    const xspan = Math.max(MIN_SPAN, v.xmax - v.xmin);
    const yspan = Math.max(MIN_SPAN, v.ymax - v.ymin);
    setView({ xmin: -xspan / 2, xmax: xspan / 2, ymin: -yspan / 2, ymax: yspan / 2 });
  }

  function rescale() {
    const v = viewRef.current;
    const cx = (v.xmin + v.xmax) / 2;
    const cy = (v.ymin + v.ymax) / 2;
    const xspan = DEFAULT_SPAN;
    const yspan = DEFAULT_SPAN;
    setView({ xmin: cx - xspan / 2, xmax: cx + xspan / 2, ymin: cy - yspan / 2, ymax: cy + yspan / 2 });
  }

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center gap-2">
        <button
          onClick={recenter}
          className="rounded-md border px-3 py-1.5 text-xs border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800"
        >Recenter</button>
        <button
          onClick={rescale}
          className="rounded-md border px-3 py-1.5 text-xs border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800"
        >Rescale</button>
        {result?.latex && (
          <div className="px-1 text-xs text-gray-600 dark:text-gray-300 truncate">{result.latex}</div>
        )}
      </div>
      <div ref={wrapRef} className="graph-paper w-full h-[520px] rounded-md relative overflow-hidden">
        <canvas
          ref={canvasRef}
          className={"block w-full h-full " + (dragMode === 'scale' ? 'cursor-zoom-in' : dragMode === 'pan' ? 'cursor-grab' : 'cursor-crosshair')}
        />
      </div>
    </div>
  );
};
