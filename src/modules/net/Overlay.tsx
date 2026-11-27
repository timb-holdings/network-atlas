// Drawn over every sheet of the Network Atlas: the command palette (Ctrl+K or Cmd+K)
// and demo mode, which steps through saved views as stages with a caption, and lets
// you draw on the screen while you talk.
import { useEffect, useRef, useState } from 'react';
import { ndViews } from './Diagrams';
import { SHEET_NAME, useAA, type Any } from './ui';

type Cmd = { k: string; label: string; hint?: string; run(): void };

function Palette({ close }: { close(): void }) {
  const { A, st, go, select, openForm, exportDialog, importCSV, redraw } = useAA();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const cmds: Cmd[] = [];
  Object.keys(SHEET_NAME).forEach(v => cmds.push({ k: 'go:' + v, label: 'Go to ' + SHEET_NAME[v], hint: 'Sheet', run: () => go(v) }));
  A.LISTS.forEach(([, kind]: string[]) => { if (A.FIELDS[kind] && kind !== 'run' && kind !== 'scenario') cmds.push({ k: 'add:' + kind, label: 'Add ' + A.KIND_NAME[kind][0].toLowerCase(), hint: 'Add', run: () => openForm(kind, null) }); });
  cmds.push({ k: 'import', label: 'Import a scan, firewall or cloud export', hint: 'Action', run: () => importCSV() });
  cmds.push({ k: 'export', label: 'Export the report or a diagram', hint: 'Action', run: () => exportDialog() });
  cmds.push({ k: 'brief', label: 'Export a briefing pack', hint: 'Action', run: () => exportDialog('brief:html') });
  cmds.push({ k: 'demo', label: 'Start demo mode', hint: 'Action', run: () => { st.demo = { i: 0, ink: false }; redraw(); } });
  cmds.push({ k: 'view', label: 'Save this view', hint: 'Action', run: () => { st.wbFocus = 'views'; go('workbench'); } });
  (A.DB.meta.views || []).forEach((v: Any) => cmds.push({ k: 'v:' + v.id, label: 'Open view: ' + v.name, hint: 'View', run: () => { A.applyView(v.view); go(v.view.view || st.view); } }));
  ndViews(A).forEach(([v, n]) => cmds.push({ k: 'nd:' + v, label: 'Network diagram: ' + (v ? n.replace(/^Site: /, '') : 'every network'), hint: 'Diagram', run: () => { st.ndSite = v; st.sel = null; go('netdiag'); } }));
  cmds.push({ k: 't:', label: 'Time: any time', hint: 'Time', run: () => { st.timeCtx = ''; A.bust(); redraw(); } });
  A.DB.windows.forEach((w: Any) => cmds.push({ k: 't:' + w.id, label: 'Time: ' + w.name, hint: 'Time', run: () => { st.timeCtx = w.id; A.bust(); redraw(); } }));
  const t = q.trim().toLowerCase();
  let list: Cmd[] = cmds;
  if (t) {
    const code = A.readViewCode(q.trim());
    const recs: Cmd[] = [];
    A.LISTS.forEach(([l, kind]: string[]) => A.DB[l].forEach((x: Any) => {
      const hay = (x.id + ' ' + (x.name || '') + ' ' + (x.address || '') + ' ' + (x.cidr || '')).toLowerCase();
      if (hay.indexOf(t) >= 0 && recs.length < 40) recs.push({ k: 'r:' + x.id, label: x.id + '  ' + A.label(x.id), hint: A.KIND_NAME[kind][0], run: () => select(x.id) });
    }));
    const words = t.split(/\s+/);
    list = ((code ? [{ k: 'code', label: 'Open the view in this code', hint: 'View code', run: () => { A.applyView(code); go(code.view || st.view); } }] : []) as Cmd[])
      .concat(cmds.filter(c => words.every(w => c.label.toLowerCase().indexOf(w) >= 0)), recs);
  }
  const pick = (c: Cmd | undefined) => { if (!c) return; close(); c.run(); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(list.length - 1, x + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(0, x - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(list[i]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  };
  return (
    <div className="palbg" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="pal" role="dialog" aria-label="Command palette">
        <input autoFocus id="palq" placeholder="Go to a sheet, find a record, run a command, or paste a view code" value={q} onChange={e => { setQ(e.target.value); setI(0); }} onKeyDown={key} />
        <ul>{list.slice(0, 60).map((c, j) => <li key={c.k} className={j === i ? 'on' : ''} onMouseEnter={() => setI(j)} onMouseDown={e => { e.preventDefault(); pick(c); }}><span>{c.label}</span><em>{c.hint}</em></li>)}
          {list.length ? null : <li className="none">Nothing matches.</li>}</ul>
        <p className="palfoot">Arrow keys to move, Enter to run, Esc to close.</p>
      </div>
    </div>);
}

function Demo() {
  const { A, st, go, redraw } = useAA();
  const stages: Any[] = A.DB.meta.stages.length ? A.DB.meta.stages : A.DB.meta.views.map((v: Any) => ({ name: v.name, caption: '', view: v.view }));
  const d = st.demo, cv = useRef<HTMLCanvasElement>(null), drawing = useRef(false);
  const showStage = (i: number) => { const s = stages[i]; if (!s) return; A.applyView(s.view); st.demo = { ...d, i }; go(s.view.view || st.view); clear(); };
  const clear = () => { const c = cv.current; if (c) c.getContext('2d')!.clearRect(0, 0, c.width, c.height); };
  const end = () => { st.demo = null; redraw(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement)?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); showStage(Math.min(stages.length - 1, d.i + 1)); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); showStage(Math.max(0, d.i - 1)); }
      else if (e.key === 'i') { st.demo = { ...d, ink: !d.ink }; redraw(); }
      else if (e.key === 'c') clear();
      else if (e.key === 'Escape') end();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => { const c = cv.current; if (c) { c.width = window.innerWidth; c.height = window.innerHeight; } }, []);
  useEffect(() => { if (stages.length && d.i === 0 && !d.started) { st.demo = { ...d, started: true }; showStage(0); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const s = stages[d.i];
  const pt = (e: React.PointerEvent) => [e.clientX, e.clientY];
  return <>
    <canvas ref={cv} className={'ink' + (d.ink ? ' on' : '')}
      onPointerDown={e => { if (!d.ink) return; drawing.current = true; const g = cv.current!.getContext('2d')!; const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = getComputedStyle(document.getElementById('net')!).getPropertyValue('--g2') || '#2f8a12'; }}
      onPointerMove={e => { if (!drawing.current) return; const g = cv.current!.getContext('2d')!; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); }}
      onPointerUp={() => { drawing.current = false; }} />
    <div className="demobar">
      <b>DEMO</b>
      {stages.length ? <span>Stage {d.i + 1} of {stages.length}: <b>{s ? s.name : ''}</b>{s && s.caption ? <> · {s.caption}</> : null}</span> : <span>No stages yet. Save views on the workbench and add them as stages.</span>}
      <span className="tabsp" />
      <button type="button" className="btn sm" disabled={d.i <= 0} onClick={() => showStage(d.i - 1)}>Previous</button>
      <button type="button" className="btn sm" disabled={d.i >= stages.length - 1} onClick={() => showStage(d.i + 1)}>Next</button>
      <button type="button" className={'btn sm' + (d.ink ? ' on' : '')} onClick={() => { st.demo = { ...d, ink: !d.ink }; redraw(); }}>{d.ink ? 'Stop drawing' : 'Draw'}</button>
      <button type="button" className="btn sm" onClick={clear}>Clear ink</button>
      <button type="button" className="btn sm" onClick={end}>End demo</button>
    </div>
  </>;
}

export function Overlay() {
  const { st, redraw, print } = useAA();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); st.pal = !st.pal; redraw(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [st, redraw]);
  if (print) return null;
  // the view to name on the workbench is the one you came from
  if (st.view !== 'workbench') st.wbFrom = { view: st.view };
  return <>{st.pal ? <Palette close={() => { st.pal = false; redraw(); }} /> : null}{st.demo ? <Demo /> : null}</>;
}
