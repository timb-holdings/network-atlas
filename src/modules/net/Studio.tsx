// Sheet 12, the studio: the register on a flat canvas you can edit by hand. Drag hosts
// to place them, drag from a host's handle to another host to record a trust
// connection, lasso to select several, right-click for the actions on a host. The
// wheel zooms; at a distance the canvas shows networks, close up it shows addresses
// and services. Every change here can be undone (Ctrl+Z) and redone (Ctrl+Shift+Z).
import { useEffect, useRef, useState } from 'react';
import { Glyph } from './icons';
import { Btn, Page, SHEET_NO, useAA, type Any } from './ui';

const NW = 128, NH = 36;
const undo: string[] = [], redo: string[] = [];
let undoFor: unknown = null;

/** where each host sits: its saved place, or a column by trust and a grid by network */
export function studioLayout(A: Any) {
  const DB = A.DB, L = DB.meta.layout || {}, pos: Record<string, [number, number]> = {};
  const subs = DB.subnets.slice().sort((a: Any, b: Any) => A.TRUST.indexOf(a.trust) - A.TRUST.indexOf(b.trust) || (a.id < b.id ? -1 : 1));
  const col: Record<string, number> = {}, y: Record<number, number> = {};
  subs.forEach((s: Any) => { const c = A.TRUST.indexOf(s.trust); col[s.id] = c < 0 ? 2 : c; });
  const cols = Array.from(new Set(Object.values(col))).sort((a, b) => a - b);
  subs.forEach((s: Any) => {
    const c = cols.indexOf(col[s.id]), x0 = 40 + c * 320, y0 = y[c] ?? 60;
    const hs = A.hostsIn(s.id);
    hs.forEach((h: Any, i: number) => { pos[h.id] = L[h.id] ? [L[h.id][0], L[h.id][1]] : [x0 + (i % 2) * (NW + 14), y0 + 34 + Math.floor(i / 2) * (NH + 12)]; });
    y[c] = y0 + 34 + Math.ceil(hs.length / 2) * (NH + 12) + 50;
  });
  DB.hosts.forEach((h: Any) => { if (!pos[h.id]) pos[h.id] = L[h.id] || [40, 40]; });
  return pos;
}

export function StudioSheet() {
  const { A, st, changed, select, openForm, redraw, print, flash } = useAA();
  const DB = A.DB;
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Any>(null);
  const [menu, setMenu] = useState<Any>(null);
  const [armed, setArmed] = useState(false);
  const cam = st.studio || (st.studio = { x: 0, y: 0, k: 1 });
  const sel: string[] = st.studioSel || [];
  const pos = studioLayout(A);
  if (undoFor !== A) { undo.length = 0; redo.length = 0; undoFor = A; }
  const snap = () => { undo.push(JSON.stringify(A.DB)); if (undo.length > 60) undo.shift(); redo.length = 0; };
  const restore = (from: string[], to: string[]) => { if (!from.length) return; to.push(JSON.stringify(A.DB)); A.DB = A.normalise(JSON.parse(from.pop()!)); A.bust(); changed(); };
  const doUndo = () => restore(undo, redo), doRedo = () => restore(redo, undo);
  const setSel = (ids: string[]) => { st.studioSel = ids; redraw(); };
  const toWorld = (e: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(); return [(e.clientX - r.left - cam.x) / cam.k, (e.clientY - r.top - cam.y) / cam.k]; };
  const remove = (ids: string[]) => { if (!ids.length) return; snap(); ids.forEach(id => A.remove(id)); st.studioSel = []; A.bust(); changed(); flash('Deleted ' + A.plural(ids.length, 'host') + '. Ctrl+Z brings them back.'); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (A.st.view !== 'studio') return;
      const tag = (document.activeElement as HTMLElement)?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); }
      else if (mod && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); doRedo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && (A.st.studioSel || []).length) { e.preventDefault(); remove(A.st.studioSel); }
      else if (e.key.indexOf('Arrow') === 0 && (A.st.studioSel || []).length) {
        e.preventDefault(); snap(); const d = e.shiftKey ? 40 : 8, dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
        const p = studioLayout(A); A.st.studioSel.forEach((id: string) => { A.DB.meta.layout[id] = [p[id][0] + dx, p[id][1] + dy]; }); changed();
      }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const down = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    setMenu(null);
    const t = e.target as Element, node = t.closest('[data-host]'), handle = t.closest('[data-handle]');
    const [wx, wy] = toWorld(e);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (handle) { setDrag({ mode: 'link', from: handle.getAttribute('data-handle'), x: wx, y: wy }); return; }
    if (node) {
      const id = node.getAttribute('data-host')!;
      const group = sel.indexOf(id) >= 0 ? sel : [id];
      if (sel.indexOf(id) < 0) setSel(e.shiftKey ? sel.concat(id) : [id]);
      setDrag({ mode: 'move', ids: group, sx: wx, sy: wy, start: Object.fromEntries(group.map(g => [g, pos[g]])), moved: false });
      return;
    }
    if (e.shiftKey) setDrag({ mode: 'lasso', sx: wx, sy: wy, x: wx, y: wy });
    else setDrag({ mode: 'pan', cx: e.clientX, cy: e.clientY, ox: cam.x, oy: cam.y, moved: false });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    const [wx, wy] = toWorld(e);
    if (drag.mode === 'pan') { cam.x = drag.ox + e.clientX - drag.cx; cam.y = drag.oy + e.clientY - drag.cy; setDrag({ ...drag, moved: true }); return; }
    if (drag.mode === 'move') { if (!drag.moved) snap(); drag.ids.forEach((id: string) => { DB.meta.layout[id] = [Math.round(drag.start[id][0] + wx - drag.sx), Math.round(drag.start[id][1] + wy - drag.sy)]; }); setDrag({ ...drag, moved: true }); return; }
    setDrag({ ...drag, x: wx, y: wy });
  };
  const up = (e: React.PointerEvent) => {
    if (!drag) return;
    const d = drag; setDrag(null);
    if (d.mode === 'move' && d.moved) changed();
    else if (d.mode === 'pan' && !d.moved) setSel([]);
    else if (d.mode === 'lasso') {
      const x0 = Math.min(d.sx, d.x), x1 = Math.max(d.sx, d.x), y0 = Math.min(d.sy, d.y), y1 = Math.max(d.sy, d.y);
      setSel(DB.hosts.filter((h: Any) => { const p = pos[h.id]; return p[0] + NW > x0 && p[0] < x1 && p[1] + NH > y0 && p[1] < y1; }).map((h: Any) => h.id));
    } else if (d.mode === 'link') {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-host]'), to = el ? el.getAttribute('data-host') : null;
      if (to && to !== d.from) {
        const r = A.reach(d.from, to), lat = r.filter((x: Any) => A.isLateral(x.svc));
        snap();
        const rec = { id: A.nextId('trust'), from: d.from, to, protocol: (lat[0] || r[0] || { svc: '' }).svc, description: 'Drawn in the studio.' };
        A.upsert('trust', rec, null); changed(); select(rec.id);
        if (!r.length) flash('Recorded ' + rec.id + '. The firewall rules do not let ' + A.nameOf(d.from) + ' reach ' + A.nameOf(to) + ', so the connection shows as blocked.');
      }
    }
  };
  const wheel = (e: React.WheelEvent) => {
    const r = svg.current!.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const k = Math.max(0.25, Math.min(3, cam.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    cam.x = mx - (mx - cam.x) * k / cam.k; cam.y = my - (my - cam.y) * k / cam.k; cam.k = k; redraw();
  };
  const fit = () => {
    const ps = Object.values(pos); if (!ps.length) return;
    const x0 = Math.min(...ps.map(p => p[0])) - 30, x1 = Math.max(...ps.map(p => p[0])) + NW + 30, y0 = Math.min(...ps.map(p => p[1])) - 50, y1 = Math.max(...ps.map(p => p[1])) + NH + 30;
    const W = svg.current?.clientWidth || 1000, H = svg.current?.clientHeight || 640, k = Math.max(0.25, Math.min(1.5, Math.min(W / (x1 - x0), H / (y1 - y0))));
    st.studio = { k, x: -x0 * k + (W - (x1 - x0) * k) / 2, y: -y0 * k + 10 }; redraw();
  };
  const arrange = () => { snap(); DB.meta.layout = {}; changed(); };
  const ctx = (e: React.MouseEvent) => {
    e.preventDefault();
    const node = (e.target as Element).closest('[data-host]'), r = svg.current!.getBoundingClientRect();
    if (!node) { setMenu(null); return; }
    const id = node.getAttribute('data-host')!; if (sel.indexOf(id) < 0) setSel([id]);
    setArmed(false); setMenu({ id, x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const setRole = (kind: 'foothold' | 'objective', id: string) => {
    snap(); const l = kind === 'foothold' ? DB.footholds : DB.objectives;
    const rec = { id: A.nextId(kind), name: (kind === 'foothold' ? 'Foothold on ' : 'Take ') + A.nameOf(id), host: id }; l.push(rec); A.bust();
    if (kind === 'foothold') st.foothold = rec.id; else st.objective = rec.id; changed(); setMenu(null);
  };
  // semantic zoom: far, networks only; near, the detail
  const far = cam.k < 0.6, near = cam.k > 1.4;
  const route = A.curRoute(), pathHosts: string[] = route && route.path ? route.path.map((s: Any) => s.host) : [];
  const boxes = DB.subnets.map((s: Any) => {
    const hs = A.hostsIn(s.id); if (!hs.length) return null;
    const xs = hs.map((h: Any) => pos[h.id][0]), ys = hs.map((h: Any) => pos[h.id][1]);
    return { s, x: Math.min(...xs) - 12, y: Math.min(...ys) - 30, w: Math.max(...xs) - Math.min(...xs) + NW + 24, h: Math.max(...ys) - Math.min(...ys) + NH + 42, n: hs.length };
  }).filter(Boolean);
  const cv = A.coverage();
  const center = (id: string) => { const p = pos[id]; return p ? [p[0] + NW / 2, p[1] + NH / 2] : [0, 0]; };
  return (
    <Page n={SHEET_NO.studio} title="Studio" wide lede="The register on a canvas you edit by hand. Drag a host to move it; drag from the small handle on its right to another host to record a trust connection; Shift and drag to lasso; right-click a host for its actions. The wheel zooms and dragging the background pans. Ctrl+Z undoes, Ctrl+Shift+Z redoes, Delete removes the selection, and the arrow keys nudge it.">
      {print ? null : <div className="mapbar bar">
        <Btn cls="sm" onClick={doUndo} disabled={!undo.length} tip="Ctrl+Z">Undo</Btn><Btn cls="sm" onClick={doRedo} disabled={!redo.length} tip="Ctrl+Shift+Z">Redo</Btn>
        <Btn cls="sm" onClick={fit}>Fit</Btn><Btn cls="sm" onClick={() => { cam.k = 1; cam.x = 0; cam.y = 0; redraw(); }}>100%</Btn>
        <Btn cls="sm" onClick={arrange} tip="Forget the places you set and lay the hosts out by network again">Arrange by network</Btn>
        <span className="mono-muted">{Math.round(cam.k * 100)}% · {far ? 'networks' : near ? 'detail' : 'hosts'}{sel.length ? ' · ' + A.plural(sel.length, 'host') + ' selected' : ''}</span>
        <span className="tabsp" />{sel.length ? <Btn cls="sm danger" onClick={() => remove(sel)}>Delete selected</Btn> : null}</div>}
      <div className="studio">
        <svg ref={svg} className="ndg stsvg" onPointerDown={down} onPointerMove={move} onPointerUp={up} onWheel={wheel} onContextMenu={ctx} onDoubleClick={e => { const n = (e.target as Element).closest('[data-host]'); if (n) select(n.getAttribute('data-host')); }}>
          <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
            {boxes.map((b: Any) => <g key={b.s.id} className={'nd-sub sc-' + (b.s.scope || 'na')}><rect className="nsb" x={b.x} y={b.y} width={b.w} height={b.h} rx={6} />
              <text className="subhd" x={b.x + 4} y={far ? b.y - 8 : b.y + 16} style={far ? { fontSize: 16 } : undefined}>{b.s.name.toUpperCase() + (far ? '  ' + b.n : '')}</text>
              {far ? null : <text className="subhd trustlab" x={b.x + b.w - 8} y={b.y + 16} textAnchor="end">{b.s.cidr || ''}</text>}</g>)}
            {DB.trust.map((t: Any) => { if (!pos[t.from] || !pos[t.to]) return null; const [x1, y1] = center(t.from), [x2, y2] = center(t.to), ok = A.reach(t.from, t.to).length > 0;
              return <line key={t.id} className={'stl' + (ok ? '' : ' blk') + (st.sel === t.id ? ' sel' : '')} x1={x1} y1={y1} x2={x2} y2={y2} onClick={() => select(t.id)}><title>{t.id + ' ' + (t.protocol || '') + (ok ? '' : ', blocked by the rules')}</title></line>; })}
            {pathHosts.slice(1).map((h, i) => { const [x1, y1] = center(pathHosts[i]), [x2, y2] = center(h); return <line key={'p' + i} className="stp" x1={x1} y1={y1} x2={x2} y2={y2} />; })}
            {DB.hosts.map((h: Any) => { const p = pos[h.id], on = sel.indexOf(h.id) >= 0, hop = pathHosts.indexOf(h.id), lv = (cv.hosts[h.id] || { level: 'none' }).level;
              return <g key={h.id} data-host={h.id} className={'stn k-' + h.kind + (on ? ' on' : '') + (st.sel === h.id ? ' sel' : '') + (A.isDecoy(h) ? ' decoy' : '') + (A.isCrown(h) ? ' crown' : '')}>
                {far ? <circle className="std" cx={p[0] + NW / 2} cy={p[1] + NH / 2} r={9} /> : <>
                  <rect className="nb" x={p[0]} y={p[1]} width={NW} height={NH} />
                  <Glyph kind={h.kind} x={p[0] + 6} y={p[1] + 10} s={16} cls={A.isDecoy(h) ? 'dec' : ''} />
                  <text className="nname" x={p[0] + 27} y={p[1] + 15}>{A.trunc(h.name, 15)}</text>
                  <text className="nsub" x={p[0] + 27} y={p[1] + 28}>{near ? A.trunc((h.address || '') + ' ' + (h.services || []).join(' '), 16) : A.trunc(h.kind, 15)}</text>
                  {near ? <circle className={'cvd cv-' + lv} cx={p[0] + NW - 9} cy={p[1] + 9} r={4} /> : null}
                  {hop > 0 ? <g className="hop"><circle cx={p[0]} cy={p[1]} r={8} /><text x={p[0]} y={p[1] + 3.5} textAnchor="middle">{hop}</text></g> : null}
                  {print ? null : <circle className="sth" data-handle={h.id} cx={p[0] + NW} cy={p[1] + NH / 2} r={5}><title>Drag to another host to record a trust connection</title></circle>}</>}
              </g>; })}
            {drag && drag.mode === 'link' ? (() => { const [x1, y1] = center(drag.from); return <line className="stl drawing" x1={x1} y1={y1} x2={drag.x} y2={drag.y} />; })() : null}
            {drag && drag.mode === 'lasso' ? <rect className="lasso" x={Math.min(drag.sx, drag.x)} y={Math.min(drag.sy, drag.y)} width={Math.abs(drag.x - drag.sx)} height={Math.abs(drag.y - drag.sy)} /> : null}
          </g>
        </svg>
        {menu ? <div className="ctxmenu" style={{ left: menu.x, top: menu.y }} role="menu" onMouseLeave={() => setMenu(null)}>
          <b>{A.nameOf(menu.id)}</b>
          <button type="button" onClick={() => { select(menu.id); setMenu(null); }}>Open its file</button>
          <button type="button" onClick={() => { openForm('host', menu.id); setMenu(null); }}>Edit</button>
          <button type="button" onClick={() => setRole('foothold', menu.id)}>Make it a foothold</button>
          <button type="button" onClick={() => setRole('objective', menu.id)}>Make it an objective</button>
          <button type="button" onClick={() => { openForm('trust', null, menu.id); setMenu(null); }}>Record a trust connection from it</button>
          <button type="button" className="danger" onClick={() => { if (!armed) { setArmed(true); return; } remove(sel.length ? sel : [menu.id]); setMenu(null); }}>{armed ? 'Delete: click again' : sel.length > 1 ? 'Delete ' + sel.length + ' hosts' : 'Delete'}</button>
        </div> : null}
      </div>
      <p className="rule-note">Places you set are kept with the register (the canvas only; the map and diagrams lay themselves out). A dashed line is a trust connection the firewall rules block. The heavy line is the worked-out attack path.</p>
    </Page>);
}
