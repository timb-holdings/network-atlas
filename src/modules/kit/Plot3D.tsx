// A 3D plot for the atlases: points, lines and flat plates in a 0 to 100 cube over a grid,
// drawn as SVG and turned by dragging, the arrow keys or the view buttons. No library: each
// item is projected and painted back to front, so it prints and exports like any other figure.
import { useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { useAA } from './ui';

export type V3 = [number, number, number];
export interface P3Point { id: string; at: V3; size?: number; tone: string; tip: string; label?: string; ring?: boolean }
export interface P3Line { a: V3; b: V3; tone: string; width?: number; dash?: string; tip?: string; key: string }
/** a flat rectangle at height y, from x0 to x1 across and z0 to z1 deep */
export interface P3Plate { key: string; x: [number, number]; z: [number, number]; y: number; tone: string; label?: string; tip?: string; sel?: string }
export interface P3Axis { title: string; ticks?: [number, string][] }
export interface P3Box { x: [number, number]; y: [number, number]; z: [number, number]; label: string }

interface View { yaw: number; pitch: number; zoom: number }
const VIEWS: Record<string, View> = { angle: { yaw: -35, pitch: 24, zoom: 1 }, front: { yaw: 0, pitch: 0, zoom: 1 }, top: { yaw: 0, pitch: 89, zoom: 1 }, side: { yaw: -90, pitch: 0, zoom: 1 } };

const CSS = `.p3 text { font-family: IBM Plex Mono, monospace; font-size: 10px; }
.p3 .g { stroke: var(--rule); stroke-width: .6; }
.p3 .gw { stroke: var(--rule); stroke-width: .5; opacity: .55; }
.p3 .ax { stroke: var(--ink2); stroke-width: 1; }
.p3 .tk { fill: var(--muted); }
.p3 .at { fill: var(--ink2); letter-spacing: .12em; }
.p3 .pl { stroke-width: 1; fill-opacity: .14; }
.p3 .pll { fill: var(--ink2); pointer-events: none; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.p3 { user-select: none; -webkit-user-select: none; cursor: grab; }
.p3:focus:not(:focus-visible) { outline: none; }
.p3 .ln { fill: none; }
.p3 .pt { cursor: pointer; outline: none; }
.p3 .pt circle { fill: currentColor; fill-opacity: .85; stroke: var(--bg); stroke-width: 1; }
.p3 .pt .ring { fill: none; stroke: currentColor; stroke-width: 1.4; fill-opacity: 1; }
.p3 .pt text { pointer-events: none; fill: var(--ink2); paint-order: stroke; stroke: var(--bg); stroke-width: 3px; stroke-linejoin: round; }
.p3 .pt:hover circle, .p3 .pt:focus-visible circle, .p3 .pt.on circle { fill-opacity: 1; stroke: var(--ink); stroke-width: 1.6; }
.p3 .bx { fill: var(--warn); fill-opacity: .05; stroke: var(--warn); stroke-width: .8; stroke-dasharray: 3 3; }
.p3 .bxl { fill: var(--warn); font-weight: 600; letter-spacing: .1em; }
.p3wrap { position: relative; touch-action: none; }
.p3bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 10px; color: var(--muted); margin: 0 0 6px; }`;

export function Plot3D({ points, lines = [], plates = [], box, axes, label, walls = false, height = 520, viewKey }: {
  points: P3Point[]; lines?: P3Line[]; plates?: P3Plate[]; box?: P3Box; axes: [P3Axis, P3Axis, P3Axis];
  label: string; walls?: boolean; height?: number; viewKey: string;
}) {
  const { A, st, select, print } = useAA();
  const saved = (st.p3 = st.p3 || {})[viewKey] as View | undefined;
  const [v, setV] = useState<View>(saved || VIEWS.angle);
  const set = (n: View) => { const c = { yaw: n.yaw, pitch: Math.max(-10, Math.min(89, n.pitch)), zoom: Math.max(.5, Math.min(2.5, n.zoom)) }; st.p3[viewKey] = c; setV(c); };
  const drag = useRef<{ x: number; y: number; v: View; moved: boolean } | null>(null);

  const W = 760, H = height, cx = W / 2, cy = H / 2 + 20;
  const yaw = v.yaw * Math.PI / 180, pitch = v.pitch * Math.PI / 180, s = 3.1 * v.zoom, D = 520;
  /** world (0..100 each, y up) to screen, with a depth that grows toward the viewer */
  const P = (p: V3): [number, number, number] => {
    const x = p[0] - 50, y = p[1] - 50, z = p[2] - 50;
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw), z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch), z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
    const f = D / (D + z2 * 1.0);
    return [cx + x1 * s * f, cy - y2 * s * f, -z2];
  };
  const seg = (a: V3, b: V3) => { const p = P(a), q = P(b); return 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'L' + q[0].toFixed(1) + ' ' + q[1].toFixed(1); };
  const poly = (ps: V3[]) => ps.map((p, i) => { const q = P(p); return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('') + 'Z';

  // the grid: the floor always, the two back walls on a plot
  const grid: string[] = [];
  for (let t = 0; t <= 100; t += 20) { grid.push(seg([t, 0, 0], [t, 0, 100]), seg([0, 0, t], [100, 0, t])); }
  const wall: string[] = [];
  if (walls) for (let t = 0; t <= 100; t += 20) { wall.push(seg([t, 0, 0], [t, 100, 0]), seg([0, t, 0], [100, t, 0]), seg([0, 0, t], [0, 100, t]), seg([0, t, 0], [0, t, 100])); }

  type Item = { d: number; el: ReactNode };
  const items: Item[] = [];
  plates.forEach(pl => {
    const c: V3[] = [[pl.x[0], pl.y, pl.z[0]], [pl.x[1], pl.y, pl.z[0]], [pl.x[1], pl.y, pl.z[1]], [pl.x[0], pl.y, pl.z[1]]];
    const d = c.reduce((m, p) => m + P(p)[2], 0) / 4 - 0.5, lp = P([pl.x[0] + 1, pl.y, pl.z[1]]);
    items.push({ d, el: <g key={'pl' + pl.key} data-sel={pl.sel} onClick={pl.sel && !print ? e => { e.stopPropagation(); select(pl.sel!); } : undefined} data-tip={pl.tip ? A.esc(pl.tip) : undefined} style={{ cursor: pl.sel ? 'pointer' : undefined }}>
      <path className="pl" d={poly(c)} style={{ fill: pl.tone, stroke: pl.tone }} />{pl.label ? <text className="pll" x={lp[0] + 3} y={lp[1] - 3}>{pl.label}</text> : null}</g> });
  });
  lines.forEach(l => {
    const d = (P(l.a)[2] + P(l.b)[2]) / 2;
    items.push({ d, el: <path key={'ln' + l.key} className="ln" d={seg(l.a, l.b)} style={{ stroke: l.tone, strokeWidth: l.width || 1.2, strokeDasharray: l.dash }} data-tip={l.tip ? A.esc(l.tip) : undefined} /> });
  });
  const key = (e: KeyboardEvent, id: string) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); } };
  points.forEach(p => {
    const q = P(p.at), r = (3 + 6 * Math.sqrt(Math.max(0, Math.min(1, p.size ?? 0.25)))) * Math.min(1.4, v.zoom);
    const on = st.sel === p.id;
    const body = <>{p.ring ? <circle className="ring" cx={q[0]} cy={q[1]} r={r + 2.5} /> : null}<circle cx={q[0]} cy={q[1]} r={r} />{p.label ? <text x={q[0] + r + 3} y={q[1] + 3}>{p.label}</text> : null}</>;
    items.push({ d: q[2] + 0.5, el: print
      ? <g key={'pt' + p.id} className="pt" style={{ color: p.tone }}>{body}</g>
      : <g key={'pt' + p.id} className={'pt' + (on ? ' on' : '')} style={{ color: p.tone }} data-sel={p.id} data-tip={A.esc(p.tip)} role="button" tabIndex={0} aria-label={p.tip}
        onClick={e => { e.stopPropagation(); if (!drag.current?.moved) select(p.id); }} onKeyDown={e => key(e, p.id)}>{body}</g> });
  });
  items.sort((a, b) => a.d - b.d);

  // axes along the near floor edges, with ticks and titles
  const ax = (a: V3, b: V3, ticks: [number, string][], at: (t: number) => V3, title: string, tAt: V3) => {
    const tp = P(tAt);
    return <g>{<path className="ax" d={seg(a, b)} />}{ticks.map(([t, s]) => { const q = P(at(t)); return <text key={t} className="tk" x={q[0]} y={q[1]} textAnchor="middle">{s}</text>; })}
      <text className="at" x={tp[0]} y={tp[1]} textAnchor="middle">{title.toUpperCase()}</text></g>;
  };
  const dt: [number, string][] = [[0, '0'], [50, '50'], [100, '100']];
  const bx = box ? (() => {
    const [x0, x1] = box.x, [y0, y1] = box.y, [z0, z1] = box.z;
    const faces: V3[][] = [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]];
    const lp = P([x1, y1, z1]);
    return <g>{faces.map((f, i) => <path key={i} className="bx" d={poly(f)} />)}<text className="bxl" x={lp[0]} y={lp[1] - 4} textAnchor="end">{box.label}</text></g>;
  })() : null;

  const onDown = (e: RPointerEvent<SVGSVGElement>) => { if (print) return; drag.current = { x: e.clientX, y: e.clientY, v, moved: false }; (e.target as Element).setPointerCapture?.(e.pointerId); };
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (d.moved) set({ yaw: d.v.yaw + dx * 0.4, pitch: d.v.pitch + dy * 0.3, zoom: d.v.zoom });
  };
  const onUp = () => { const d = drag.current; setTimeout(() => { if (drag.current === d) drag.current = null; }, 0); };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const k = e.key, step = e.shiftKey ? 15 : 5;
    const n = k === 'ArrowLeft' ? { ...v, yaw: v.yaw - step } : k === 'ArrowRight' ? { ...v, yaw: v.yaw + step } : k === 'ArrowUp' ? { ...v, pitch: v.pitch + step } : k === 'ArrowDown' ? { ...v, pitch: v.pitch - step }
      : k === '+' || k === '=' ? { ...v, zoom: v.zoom * 1.15 } : k === '-' ? { ...v, zoom: v.zoom / 1.15 } : k === '0' ? VIEWS.angle : null;
    if (n && e.target === e.currentTarget) { e.preventDefault(); set(n); }
  };

  return (<>
    <style>{CSS}</style>
    {print ? null : <div className="p3bar">
      {(['angle', 'front', 'top', 'side'] as const).map(k => <button key={k} type="button" className="btn sm" onClick={() => set(VIEWS[k])}>{({ angle: 'Angled', front: 'Front', top: 'Top', side: 'Side' })[k]}</button>)}
      <button type="button" className="btn sm" aria-label="Zoom in" onClick={() => set({ ...v, zoom: v.zoom * 1.2 })}>+</button>
      <button type="button" className="btn sm" aria-label="Zoom out" onClick={() => set({ ...v, zoom: v.zoom / 1.2 })}>−</button>
      <span>Drag to turn it; arrow keys turn it too, + and − zoom, 0 resets.</span></div>}
    <div className="p3wrap">
      <svg className="chart p3" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W + 'px' }} role="group" aria-label={label} tabIndex={print ? undefined : 0}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}>
        {wall.map((d, i) => <path key={'w' + i} className="gw" d={d} />)}
        {grid.map((d, i) => <path key={'g' + i} className="g" d={d} />)}
        {ax([0, 0, 100], [100, 0, 100], axes[0].ticks || dt, t => [t, -6, 106], axes[0].title, [50, -14, 116])}
        {ax([0, 0, 100], [0, 100, 100], axes[1].ticks || dt, t => [-8, t, 104], axes[1].title, [-14, 108, 104])}
        {ax([100, 0, 0], [100, 0, 100], axes[2].ticks || dt, t => [113, -6, t], axes[2].title, [122, -14, 50])}
        {bx}
        {items.map(i => i.el)}
      </svg>
    </div>
  </>);
}
