// The frame every atlas module draws inside, from the atlases' 02-shell.js: the
// title block with its KPIs and plate switch, the sheet tabs with the save bar,
// the filter bar with Import and + Add, the sheet beside the file panel,
// tooltips and dialogs. It loads the module's register from the client, hands
// every edit back through the Go side (ModuleSync), and saves the whole client.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { api, download, inDesktop } from '../../api';
import type { Client, ClientRef, Revision } from '../../types';
import { AA, asCore, notThisRegister, type Any, type AtlasCore, type Ctx } from './ui';
import { setTip } from './tip';
import { noScripts } from './register';
import './shell.css';
import './access.css';

export type Form = { kind: 'record'; rkind: string; id: string | null; pre?: string } | { kind: 'accept'; key: string } | { kind: 'import' } | { kind: 'export'; vendor?: string } | null;

export interface AtlasConfig {
  id: string;                      // module id: app, tpa
  dom: string;                     // the root element's ID, which scopes the atlas stylesheet: aa, tpa
  create(register: unknown): unknown;  // the engine, vendored or ported; checked by asCore
  plateKey: string;                // where the original keeps the plate choice
  views: [string, string, string][];
  /** the left cell of the title block: label and subtitle */
  lbl: string;
  sub: string;
  /** [key, label, number, small text, bad, tip] */
  kpis(A: Any): [string, string, ReactNode, string, boolean, string][];
  /** a KPI click: which sheet it opens, after any module-specific state */
  kpi(A: Any, key: string): string;
  clearFilters(st: Any): void;
  Filters: ComponentType<{ set(k: string, v: Any): void }>;
  count(A: Any): string;
  addKinds: [string, string][];
  importLabel: string;
  /** the Find box's placeholder */
  findHint?: string;
  /** the filter bar's checkbox, when it is not "Critical and high findings only" (st.flag) */
  flag?: [string, string];
  /** separate + buttons instead of the + Add menu (the AI Deployment Atlas) */
  addButtons?: boolean;
  /** sheets on which the filter bar dims, beyond Data, Revisions and Settings */
  noFilter?: string[];
  /** module behaviour on selection, such as the AI atlas's impact sheet following it */
  onSelect?(A: Any, id: string | null): void;
  /** the title block's left cell, when the module draws it its own way */
  title?(A: Any, rev: number): ReactNode;
  sheets: Record<string, ComponentType<Any>>;
  Dossier: ComponentType;
  RecordForm: ComponentType<{ kind: string; id: string | null; pre?: string; close(): void }>;
  AcceptForm: ComponentType<{ fkey: string; close(): void }>;
  ImportDialog: ComponentType<{ close(): void }>;
  ExportDialog: ComponentType<{ close(): void; vendor?: string }>;
  /** module extras for the sheets (Ctx.x), given the shell's own actions */
  extras?(A: Any, go: (v: string) => void, redraw: () => void): Record<string, Any>;
  /** drawn over every sheet: a command palette, a presentation mode */
  Overlay?: ComponentType;
  /** work the module does to its register as it is saved, such as dating new control gaps */
  beforeSave?(A: Any): void;
  /** a sheet that keeps uncontrolled inputs is drawn afresh when this changes */
  sheetKey?(A: Any, view: string): string | undefined;
}

export interface ShellProps {
  client: Client;
  base: Client;
  rev: number;
  setClient(c: Client): void;
  onSave(note: string, c: Client): Promise<void>;
  onRestore(clientJSON: string, rev: number): void;
  onSelect(entityId: string): void;
  onError(e: unknown): void;
  /** the open client, and opening another on this module */
  clientRef?: ClientRef | null;
  openClient?(ref: ClientRef): void;
}

export function Shell({ cfg, client, base, rev, setClient, onSave, onRestore, onSelect, onError, clientRef, openClient }: ShellProps & { cfg: AtlasConfig }) {
  const [A, setA] = useState<AtlasCore | null>(null);
  const [, force] = useReducer((x: number) => x + 1, 0);
  const [form, setForm] = useState<Form>(null);
  const [flashMsg, setFlash] = useState<{ t: string; k?: string } | null>(null);
  // the last hand-over of the register to the client failed: the edits on screen are not in the client yet
  const [syncErr, setSyncErr] = useState('');
  const [history, setHistory] = useState<Revision[] | null>(null);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const view = useRef<HTMLDivElement>(null), dossier = useRef<HTMLElement>(null), tip = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
  const own = useRef<Client | null>(null); // the client the module itself produced by its last sync
  const live = useRef(client); live.current = client;
  const meta0 = useRef<{ revision: Any; updated: Any }>({ revision: 1, updated: '' });
  const syncing = useRef<{ timer: number | null; seq: number; pending: Promise<Client> | null; failed: boolean }>({ timer: null, seq: 0, pending: null, failed: false });
  const desktop = inDesktop();

  // the register, from the client and from the last saved client (the base the changes are counted against)
  const load = useCallback((c: Client, b: Client, isLive: () => boolean) => {
    Promise.all([api().ModuleRegister(cfg.id, JSON.stringify(c)), api().ModuleRegister(cfg.id, JSON.stringify(b))]).then(([r, br]) => {
      if (!isLive()) return;
      const reg = JSON.parse(r), next = asCore(cfg.create(reg), cfg.id);
      meta0.current = { revision: reg.meta?.revision, updated: reg.meta?.updated };
      next.BASE = next.normalise(JSON.parse(br));
      next.DB.meta.revision = rev; next.BASE.meta.revision = rev; next.BASE.meta.updated = next.DB.meta.updated;
      setA((prev: Any) => {
        if (prev) Object.assign(next.st, prev.st, { draft: null, msg: null });
        else { try { const p = localStorage.getItem(cfg.plateKey); if (p) next.st.plate = p; } catch { /* private mode */ } }
        if (next.st.sel && !next.kindOf(next.st.sel)) next.st.sel = null;
        return next;
      });
    }).catch(onError);
  }, [rev, onError, cfg]);
  // when the client changes from outside this module (opened, restored, imported), or is saved
  useEffect(() => {
    if (client === own.current && A) return;
    let ok = true; load(client, base, () => ok); return () => { ok = false; };
  }, [client]);
  useEffect(() => {
    if (!A) return;
    let ok = true; load(live.current, base, () => ok); return () => { ok = false; };
  }, [base, rev]);

  const loadHistory = useCallback(() => { api().Revisions().then(r => setHistory((r || []).slice().sort((a, b) => b.rev - a.rev))).catch(() => setHistory([])); }, []);
  useEffect(loadHistory, [rev]);
  useEffect(() => { if (flashMsg) { const t = setTimeout(() => setFlash(null), 6000); return () => clearTimeout(t); } }, [flashMsg]);

  // on a sheet that ignores filters, the filter controls are inert (no clicks, no focus); add and
  // import stay live. Set on each control, so they stay the bar's own children and keep its layout
  const filtersEl = useRef<HTMLDivElement>(null);
  // Import JSON on the bar hands the file to the Data sheet, which checks and applies it
  const jsonFile = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const bar = filtersEl.current; if (!bar || !A) return;
    const off = ['data', 'revisions', 'settings'].concat(cfg.noFilter || []).indexOf(A.st.view) >= 0;
    Array.from(bar.children).forEach(el => { if (el.classList.contains('adds')) return; if (off) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
  });

  // every map node a pick can open is a tab stop that Enter opens, with a name a screen
  // reader reads; and the file panel's headings sit one level under the sheet's
  useEffect(() => {
    const r = root.current; if (!r) return;
    r.querySelectorAll<SVGElement>('svg [data-sel]:not([tabindex])').forEach(el => {
      el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
      if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', (el.textContent || el.getAttribute('data-sel') || '').replace(/\s+/g, ' ').trim());
      // a drawing that holds things to press is a group of controls, not a picture
      const sv = el.closest('svg'); if (sv && sv.getAttribute('role') === 'img') sv.setAttribute('role', 'group');
    });
    r.querySelectorAll('#dossier h3').forEach(h => h.setAttribute('aria-level', '2'));
    r.querySelectorAll('#dossier h4').forEach(h => h.setAttribute('aria-level', '3'));
  });

  // tooltips, as the original: whatever carries data-tip under the pointer or the focus
  useEffect(() => {
    const r = root.current, t = tip.current; if (!r || !t) return;
    const show = (el: Element, cx: number, cy: number) => {
      setTip(t, el.getAttribute('data-tip') || '');
      t.setAttribute('role', 'tooltip');
      let x = cx + 14, y = cy + 14; const w = t.offsetWidth, h = t.offsetHeight;
      if (x + w > innerWidth - 6) x = cx - w - 12; if (y + h > innerHeight - 6) y = cy - h - 12;
      t.style.left = x + 'px'; t.style.top = y + 'px'; t.classList.add('on');
    };
    const move = (e: MouseEvent) => { const el = (e.target as Element).closest?.('[data-tip]'); if (!el) { t.classList.remove('on'); return; } show(el, e.clientX, e.clientY); };
    // a focused element is described by its tip, so a screen reader reads it too
    const fin = (e: FocusEvent) => { const el = (e.target as Element).closest?.('[data-tip]'); if (!el) { t.classList.remove('on'); return; } const b = el.getBoundingClientRect(); show(el, b.left, b.bottom); el.setAttribute('aria-describedby', 'tip'); };
    const fout = (e: FocusEvent) => { t.classList.remove('on'); (e.target as Element).closest?.('[data-tip]')?.removeAttribute('aria-describedby'); };
    r.addEventListener('mousemove', move); r.addEventListener('focusin', fin); r.addEventListener('focusout', fout);
    return () => { r.removeEventListener('mousemove', move); r.removeEventListener('focusin', fin); r.removeEventListener('focusout', fout); };
  }, [A]);

  // the map follows the width of the sheet
  useEffect(() => {
    const v = view.current; if (!v || !A) return;
    let w = v.clientWidth;
    const ro = new ResizeObserver(() => { if (A.st.view === cfg.views[0][0] && Math.abs(v.clientWidth - w) > 4) { w = v.clientWidth; force(); } });
    ro.observe(v); return () => ro.disconnect();
  }, [A]);

  useEffect(() => { if (!menu) return; const f = (e: MouseEvent) => { if (!(e.target as Element).closest('#addmenu,#addbtn')) setMenu(false); }; document.addEventListener('click', f); return () => document.removeEventListener('click', f); }, [menu]);

  /** hand the register to the client: what the sheets changed, added or deleted */
  const sync = useCallback((now = false): Promise<Client> | null => {
    if (!A) return null;
    const s = syncing.current;
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    const run = () => {
      const seq = ++s.seq;
      const reg = A.clone(A.DB); reg.meta.revision = meta0.current.revision; reg.meta.updated = meta0.current.updated; delete reg.history;
      const p = api().ModuleSync(cfg.id, JSON.stringify(live.current), JSON.stringify(reg)).then(js => {
        const c: Client = JSON.parse(js);
        if (seq === s.seq) { own.current = c; setClient(c); s.failed = false; setSyncErr(''); }
        api().TakeMatches?.().then(m => { if (m && m.length) setFlash({ t: 'Joined by name to a record another atlas holds: ' + m.slice(0, 3).join('; ') + (m.length > 3 ? '; and ' + (m.length - 3) + ' more' : '') + '. If that is a different person or system, rename it here.', k: 'ok' }); }).catch(() => undefined);
        return c;
      });
      p.catch(e => { if (seq === s.seq) { s.failed = true; setSyncErr(e instanceof Error ? e.message : String(e)); } onError(e); }).finally(() => { if (s.pending === p) s.pending = null; });
      s.pending = p; return p;
    };
    if (now) return run();
    s.timer = window.setTimeout(run, 150);
    return null;
  }, [A, setClient, onError, cfg]);

  const ctx = useMemo<Ctx | null>(() => {
    if (!A) return null;
    const st = A.st;
    const select = (id: string | null) => { st.sel = id; cfg.onSelect?.(A, id); force(); if (id && dossier.current) dossier.current.scrollTop = 0; };
    const go = (v: string) => { st.view = cfg.views.some(x => x[0] === v) ? v : cfg.views[0][0]; setMenu(false); force(); if (view.current) view.current.scrollTop = 0; };
    const changed = () => { A.bust(); force(); sync(); };
    const redraw = () => force();
    const c: Ctx = {
      A, st, rev, desktop, history, redraw, changed, select, go,
      openForm: (kind, id, pre) => { setMenu(false); if (!A.FIELDS || A.FIELDS[kind]) setForm({ kind: 'record', rkind: kind, id, pre }); },
      accept: key => setForm({ kind: 'accept', key }),
      revoke: key => { A.DB.acceptances = (A.DB.acceptances || []).filter((x: Any) => x.key !== key); changed(); },
      fail: key => { st.scen = key; go('deps'); },
      flash: (t, k) => setFlash({ t, k }),
      save: async note => {
        if (!A.isDirty()) return;
        try {
          if (cfg.beforeSave) { cfg.beforeSave(A); A.bust(); }
          // hand the register over first whenever the last hand-over is pending or failed, so a save
          // never writes a client that is missing the edits on screen; if it fails again, nothing is saved
          const s = syncing.current;
          const p = cfg.beforeSave || s.timer || s.pending || s.failed ? await (sync(true) as Promise<Client>) : live.current;
          await onSave(note, p); st.revnote = '';
        } catch (e) { onError(e); }
      },
      restore: async r => {
        try { const js = await api().RestoreRevision(r); onRestore(js, r); go('revisions'); setFlash({ t: 'Revision ' + r + ' loaded as unsaved changes. Save to make it current.' }); } catch (e) { onError(e); }
      },
      importCSV: () => setForm({ kind: 'import' }),
      exportDialog: vendor => setForm({ kind: 'export', vendor }),
      saveFile: async (name, text, o) => {
        if (o?.b64) return api().SaveExportBase64(name, text);
        if (o?.pdf || o?.html || /\.html?$/i.test(name)) text = noScripts(text);
        if (!desktop) return download(name, text);
        if (o?.pdf) return api().ExportPDF(name, text);
        return api().SaveExport(name, text, !!o?.html);
      },
      openText: async (title, pattern) => desktop ? (await api().OpenTextFile(title, pattern)) || null : null,
      spine: id => client.aliases.find(a => a.module === cfg.id && a.sourceId === id)?.entityId ?? null,
      openSpine: onSelect,
      clientRef, openClient,
      x: {}
    };
    c.x = cfg.extras ? cfg.extras(A, go, redraw) : {};
    return c;
  }, [A, rev, history, client, sync, onSave, onRestore, onSelect, onError, desktop, cfg, clientRef, openClient]);

  // debounce the search box into the filter, as the original
  useEffect(() => { if (!A) return; const t = setTimeout(() => { if (A.st.q !== q) { A.st.q = q; force(); } }, 250); return () => clearTimeout(t); }, [q, A]);
  useEffect(() => { if (A && A.st.q !== q) setQ(A.st.q || ''); }, [A?.st.q]);

  if (!A || !ctx) return <div id={cfg.dom} className="atlas"><p className="mono-muted" style={{ padding: 16 }}>Drawing the atlas…</p></div>;
  const st = A.st, DB = A.DB, m = DB.meta;
  const dirty = A.isDirty(), nPend = dirty ? A.diffLines(A.BASE, DB).length : 0;
  // JSON edited or pasted on the Data sheet counts for nothing until it is applied: say so, and offer it here
  let pasted = false;
  if (st.draft != null) { try { pasted = JSON.stringify(JSON.parse(st.draft)) !== JSON.stringify(DB); } catch { pasted = true; } }
  const applyPasted = () => {
    let o: Any;
    try { o = JSON.parse(st.draft); } catch (e) { st.msg = ['err', 'Not valid JSON: ' + (e as Error).message]; ctx.go('data'); return; }
    const wrong = notThisRegister(DB, o); if (wrong) { st.msg = ['err', wrong]; ctx.go('data'); return; }
    const errs: string[] = A.validate(o);
    if (errs.length) { st.msg = ['err', A.plural(errs.length, 'problem') + ' found; nothing applied.\n' + errs.slice(0, 16).join('\n') + (errs.length > 16 ? '\n...' : '')]; ctx.go('data'); return; }
    if (!o.history) o.history = DB.history;
    A.DB = A.normalise(o); if (st.sel && !A.kindOf(st.sel)) st.sel = null;
    st.draft = null; st.msg = null; ctx.changed(); setFlash({ t: 'Applied. Save to keep it.' });
  };
  const vi = cfg.views.findIndex(v => v[0] === st.view) + 1;
  const noFilter = ['data', 'revisions', 'settings'].concat(cfg.noFilter || []).indexOf(st.view) >= 0;
  const flag = cfg.flag || ['flag', 'Critical and high findings only'];
  const set = (k: string, v: Any) => { st[k] = v; force(); };
  const clear = () => { cfg.clearFilters(st); setQ(''); };
  const applyKpi = (k: string) => { clear(); ctx.go(cfg.kpi(A, k)); };
  const close = () => setForm(null);
  const onKey = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if ((e.key === 'Enter' || e.key === ' ') && t.matches?.('[data-sel][tabindex]')) { e.preventDefault(); ctx.select(t.getAttribute('data-sel')); return; }
    if (e.key !== 'Escape') return;
    if (form) { close(); return; }
    if (menu) { setMenu(false); return; }
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag !== 'TEXTAREA' && tag !== 'INPUT' && (st.sel || st.pin)) { st.pin = null; ctx.select(null); }
  };
  const menuKey = (e: React.KeyboardEvent<HTMLSpanElement>) => {
    const b = Array.from(e.currentTarget.querySelectorAll('button')), i = b.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); b[(i + 1) % b.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); b[(i - 1 + b.length) % b.length].focus(); }
  };
  // outside links: only http and https, and in the desktop app always in the system browser
  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as Element).closest?.("a[href]:not([href^='#'])"); if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!/^https?:\/\//i.test(href)) { e.preventDefault(); return; }
    if (desktop) { e.preventDefault(); api().OpenURL?.(href); }
  };
  const Sheet = cfg.sheets[st.view] || cfg.sheets[cfg.views[0][0]];
  const { Filters, Dossier, RecordForm, AcceptForm, ImportDialog, ExportDialog } = cfg;

  return (
    <AA.Provider value={ctx}>
      <div id={cfg.dom} className={'atlas' + (desktop ? ' desktop' : '')} data-plate={st.plate} ref={root} onKeyDown={onKey} onClick={onClick}>
        <header className="tb" id="tb" style={{ '--kpis': cfg.kpis(A).length } as React.CSSProperties}>
          {cfg.title ? cfg.title(A, rev) : <div><div className="lbl">{cfg.lbl} · {m.org}</div><div className="ttl">{m.title} <i>{cfg.sub}</i></div><div className="sub">Prepared by {m.preparedBy} · Rev. {rev} · {A.fmtD(m.updated || '')}</div></div>}
          {cfg.kpis(A).map(([k, l, n, extra, bad, t]) =>
            <div key={k} className="kpi" data-tip={t} role="button" tabIndex={0} onClick={() => applyKpi(k)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); applyKpi(k); } }}><div className="lbl">{l}</div><div className={'num' + (bad ? ' bad' : '')}>{n}{' '}<small>{extra}</small></div></div>)}
          <div className="plate"><div className="lbl">Plate</div>
            <div className="seg">{['paper', 'night'].map(p => <button key={p} type="button" aria-pressed={st.plate === p} onClick={() => { st.plate = p; try { localStorage.setItem(cfg.plateKey, p); } catch { /* private mode */ } force(); }}>{p === 'paper' ? 'Paper' : 'Night'}</button>)}</div>
            <div className="lbl" style={{ marginTop: 2 }}>Sheet {vi} of {cfg.views.length}</div></div>
        </header>
        <nav className="tabs" id="tabs" aria-label={'Sheets of the ' + (m.title || 'atlas')}>
          {cfg.views.map(v => <a key={v[0]} href="#view" data-v={v[0]} aria-current={st.view === v[0] ? 'page' : undefined} onClick={e => { e.preventDefault(); ctx.go(v[0]); }}><b>{v[1]}</b>{v[2]}</a>)}
          <span className="tabsp" />
          <span className="savebar" id="savebar">
            {syncErr ? <><span className="bad" role="alert" title={syncErr}>● Edits not taken into the client: {syncErr.length > 160 ? syncErr.slice(0, 160) + '…' : syncErr}</span> <button className="btn sm" type="button" onClick={() => { sync(true)?.catch(() => undefined); }}>Try again</button></>
              : flashMsg ? <span className={flashMsg.k === 'err' ? 'bad' : 'good'}>{flashMsg.t}</span>
              : pasted ? <><span className="bad">● JSON on the Data sheet not applied yet</span> <button className="btn pri" type="button" onClick={applyPasted}>Apply it</button></>
              : !dirty ? <span className="mono-muted">Rev. {rev} saved</span>
                : <><span className="bad">● {A.plural(nPend, 'unsaved change')}</span> <button className="btn pri" type="button" onClick={() => ctx.save((st.revnote || '').trim())}>Save revision {rev + 1}</button></>}
          </span>
          <button className="btn sm exportbtn" type="button" onClick={() => ctx.exportDialog()}>Export</button>
        </nav>
        <div className={'bar filters' + (noFilter ? ' dim' : '')} id="filters" ref={filtersEl}>
          <label>Find <input type="search" id="fq" placeholder={cfg.findHint || (cfg.id === 'app' ? 'ID, name, model, owner' : 'ID, vendor, service, owner')} autoComplete="off" value={q} onChange={e => setQ(e.target.value)} /></label>
          <Filters set={set} />
          <label className="chk"><input type="checkbox" id={cfg.flag ? 'fgap' : 'fflag'} checked={!!st[flag[0]]} onChange={e => set(flag[0], e.target.checked)} /> {flag[1]}</label>
          <button className="btn" id="fclr" type="button" onClick={() => { clear(); force(); }}>Clear</button>
          <span className="count" id="fcount">{cfg.count(A)}</span>
          <span className="adds"><button className="btn" type="button" onClick={ctx.importCSV}>{cfg.importLabel}</button><button className="btn" type="button" id="importjson" data-tip="Open a saved register (a JSON file this atlas exported) in place of the one on screen; checked first, and it stays unsaved until you save" onClick={async () => { if (!desktop) { jsonFile.current?.click(); return; } try { const t = await api().OpenTextFile('Choose a saved register (JSON)', '*.json'); if (t) { st.pendingImport = t; ctx.go('data'); } } catch (e) { onError(e); } }}>Import JSON</button><input ref={jsonFile} type="file" accept=".json,application/json" hidden aria-label="Register JSON file" tabIndex={-1} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; st.pendingImport = await f.text(); ctx.go('data'); }} />
            {cfg.addButtons ? cfg.addKinds.map(x => <button key={x[0]} className="btn" type="button" onClick={() => ctx.openForm(x[0], null)}>{x[1]}</button>) : <span className="addmenu"><button className="btn pri" type="button" id="addbtn" aria-haspopup="true" aria-expanded={menu} onClick={() => setMenu(o => !o)}>+ Add ▾</button>
              {menu ? <span className="menu" id="addmenu" role="menu" onKeyDown={menuKey}>
                {cfg.addKinds.map((x, i) => <button key={x[0]} type="button" role="menuitem" autoFocus={i === 0} onClick={() => ctx.openForm(x[0], null)}>{x[1]}</button>)}</span> : null}
            </span>}</span>
        </div>
        <div className="main">
          <div className="view" id="view" ref={view} tabIndex={0} aria-label="Sheet"><Sheet key={cfg.sheetKey?.(A, st.view)} view={view} /></div>
          <aside className="dossier" id="dossier" aria-label="File" tabIndex={0} ref={dossier}><Dossier /></aside>
        </div>
        <div id="tip" ref={tip} />
        {form?.kind === 'record' ? <RecordForm key={form.rkind + ':' + form.id} kind={form.rkind} id={form.id} pre={form.pre} close={close} /> : null}
        {form?.kind === 'accept' ? <AcceptForm fkey={form.key} close={close} /> : null}
        {form?.kind === 'import' ? <ImportDialog close={close} /> : null}
        {form?.kind === 'export' ? <ExportDialog close={close} vendor={form.vendor} /> : null}
        {cfg.Overlay ? <cfg.Overlay /> : null}
      </div>
    </AA.Provider>);
}
