// Sheet 13, the workbench: what-if scenarios beside the live register, a queue of
// simulation runs, saved runs compared in lanes, a notebook, named views with codes to
// share, the stages for demo mode, the time of day, and the attacker personas.
import { Fragment, useEffect, useRef, useState } from 'react';
import { Fld } from '../app/Forms';
import { personaOf, simFingerprint, simulate, TOOLING_NAME, type SimCfg } from './simulate';
import { AssistantPanel } from './Assistant';
import { Btn, Lnk, Page, Ref, SHEET_NAME, SHEET_NO, Tab, useAA, WEB, type Any } from './ui';

const SCN_FORMAT = 'netatlas-scenario';
const metricRows: [string, string, (m: Any) => string][] = [
  ['hops', 'Path to the objective', m => m.reached ? m.hops + ' hops' : m.reached === false ? 'Not reached' : '·'],
  ['tripwire', 'First tripwire', m => m.tripwire == null ? 'None' : 'hop ' + m.tripwire],
  ['coverage', 'Sensor coverage', m => m.coverage == null ? '·' : m.coverage + '%'],
  ['critHigh', 'Critical and high findings', m => String(m.critHigh)], ['gaps', 'Audit gaps', m => String(m.gaps)], ['tier0', 'Tier 0 credentials exposed', m => String(m.tier0)],
  ['simReached', 'Simulated: reached unseen', m => m.simReached == null ? '·' : m.simReached + '%'], ['simAlarm', 'Simulated: alarm raised', m => m.simAlarm == null ? '·' : m.simAlarm + '%']];

/** text with record IDs turned into links */
function Linked({ text }: { text: string }) {
  const { A } = useAA();
  const parts = String(text || '').split(/\b([A-Z]{2}-\d{2,3})\b/);
  return <>{parts.map((p, i) => i % 2 && A.kindOf(p) ? <Lnk key={i} id={p} text={p} /> : <Fragment key={i}>{p}</Fragment>)}</>;
}

function Scenarios() {
  const { A, st, changed, flash, redraw, desktop, saveFile, openText, print } = useAA();
  const DB = A.DB, file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(''), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const simCfg: SimCfg | null = st.simCfg && st.simCfg.persona ? st.simCfg : DB.personas[0] && A.footholds()[0] && A.objectives()[0] ? { persona: DB.personas[0].id, foothold: A.footholds()[0].id, objective: A.objectives()[0].id, placement: (A.placement() || {}).id || '', decoySet: (DB.decoySets[0] || {}).id || '', runs: 200, seed: 42 } : null;
  const create = () => {
    const n = name.trim() || 'What-if ' + (DB.scenarios.length + 1);
    DB.scenarios.push({ id: A.nextId('scenario'), name: n, note: note.trim(), created: A.isoToday(), revision: DB.meta.revision, body: A.scenarioBody() });
    setName(''); setNote(''); A.bust(); changed(); flash('Scenario ' + n + ' saved from the register as it stands. Edit the register freely; load the scenario to come back to it.');
  };
  const figures = () => { setBusy(true); setTimeout(() => { try {
    const sim = simCfg ? (X: Any, c: SimCfg) => simulate(X, { ...c, runs: 200 }) : undefined;
    st.scnFig = { live: A.scenarioMetrics(A.scenarioBody(), simCfg || undefined, sim), rows: Object.fromEntries(DB.scenarios.map((s: Any) => [s.id, A.scenarioMetrics(s.body, simCfg || undefined, sim)])), sim: simCfg };
    redraw(); } finally { setBusy(false); } }, 20); };
  const load = (s: Any) => {
    const keep = { scenarios: DB.scenarios, runs: DB.runs, meta: { revision: DB.meta.revision, updated: DB.meta.updated } };
    const o = A.normalise(A.clone(s.body)); o.scenarios = keep.scenarios; o.runs = keep.runs; o.meta.revision = keep.meta.revision; o.meta.updated = keep.meta.updated;
    A.DB = o; A.bust(); changed(); flash('Scenario ' + s.name + ' loaded as unsaved changes. Discard them to return to the live register, or save a revision to make it live.');
  };
  const exp = async (s: Any) => {
    const txt = JSON.stringify({ format: SCN_FORMAT, version: 1, name: s.name, note: s.note, created: s.created, revision: s.revision, register: s.body }, null, 1);
    const p = await saveFile(s.name.replace(/[^A-Za-z0-9]+/g, '-') + '.netscenario.json', txt); if (p) flash('Exported ' + p + '.');
  };
  const take = (text: string) => {
    try {
      const j = JSON.parse(text); if (j.format !== SCN_FORMAT || !j.register) throw new Error('not a Network Atlas scenario file');
      const errs = A.validate(A.normalise(A.clone(j.register))); if (errs.length) throw new Error(errs[0]);
      DB.scenarios.push({ id: A.nextId('scenario'), name: j.name || 'Imported scenario', note: j.note || '', created: j.created || A.isoToday(), revision: j.revision || '', body: j.register });
      A.bust(); changed(); flash('Scenario imported.');
    } catch (e) { flash('Could not import: ' + ((e as Error).message || e)); }
  };
  const imp = async () => { if (desktop) { const t = await openText('Choose a scenario file', '*.json'); if (t) take(t); } else file.current?.click(); };
  const F = st.scnFig;
  return <div className="fig" id="wb-scn"><Tab n="13.1" title="Scenarios" cap="A scenario is a copy of the register kept beside it: try a change, keep the old shape, and compare the figures. Loading one replaces the register as unsaved changes, so nothing is lost until you save." />
    {print ? null : <div className="fg" style={{ marginBottom: 8 }}><Fld label="Name" wide={2}><input value={name} onChange={e => setName(e.target.value)} placeholder="Close the cached admin logon" /></Fld>
      <Fld label="Note" wide={2}><input value={note} onChange={e => setNote(e.target.value)} /></Fld></div>}
    {print ? null : <div className="acts"><Btn cls="sm pri" onClick={create}>Save the register as a scenario</Btn><Btn cls="sm" onClick={imp}>Import a scenario file</Btn>
      <Btn cls="sm" onClick={figures} disabled={busy || !DB.scenarios.length} tip={simCfg ? 'Includes 200 simulated runs for ' + A.nameOf(simCfg.persona) : undefined}>{busy ? 'Working…' : 'Compare the figures'}</Btn>
      <input ref={file} type="file" accept=".json" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) f.text().then(take); e.target.value = ''; }} /></div>}
    {DB.scenarios.length ? <table className="t"><thead><tr><th>Scenario</th><th>Saved</th><th className="r">Differs from the register by</th>{F ? metricRows.map(r => <th key={r[0]} className="r">{r[1]}</th>) : null}<th></th></tr></thead>
      <tbody>{F ? <tr className="simbest"><td><b>The register now</b></td><td></td><td></td>{metricRows.map(r => <td key={r[0]} className="r">{r[2](F.live)}</td>)}<td></td></tr> : null}
        {DB.scenarios.map((s: Any) => { const d = A.diffLines(A.normalise(A.clone(s.body)), A.scenarioBody()).length, m = F && F.rows[s.id];
          return <tr key={s.id}><td><b>{s.name}</b> <span className="mono-muted">{s.id}</span>{s.note ? <div className="mono-muted">{s.note}</div> : null}</td><td className="nw">{A.fmtD(s.created)}{s.revision ? ', rev. ' + s.revision : ''}</td>
            <td className="r">{d ? A.plural(d, 'change') : 'Nothing'}</td>{F ? metricRows.map(r => <td key={r[0]} className={'r' + (m && String(r[2](m)) !== String(r[2](F.live)) ? ' warnc' : '')}>{m ? r[2](m) : '·'}</td>) : null}
            <td className="nw">{print ? null : <><a className="lnk" onClick={() => load(s)}>Load</a> · <a className="lnk" onClick={() => exp(s)}>Export</a> · <a className="lnk" onClick={() => { DB.scenarios = DB.scenarios.filter((x: Any) => x.id !== s.id); A.bust(); changed(); }}>Delete</a></>}</td></tr>; })}</tbody></table>
      : <p className="mono-muted">No scenarios yet.</p>}
    {F && F.sim ? <p className="mono-muted">Simulated figures: {A.nameOf(F.sim.persona)}, {A.nameOf(F.sim.foothold)} to {A.nameOf(F.sim.objective)}, 200 runs from seed {F.sim.seed}.</p> : null}
  </div>;
}

function Queue() {
  const { A, st, changed, flash, redraw, print } = useAA();
  const DB = A.DB, q: SimCfg[] = st.queue || (st.queue = []);
  const [busy, setBusy] = useState<number | null>(null);
  const base: SimCfg | null = st.simCfg && st.simCfg.persona ? st.simCfg : DB.personas[0] && A.footholds()[0] && A.objectives()[0] ? { persona: DB.personas[0].id, foothold: A.footholds()[0].id, objective: A.objectives()[0].id, placement: (A.placement() || {}).id || '', decoySet: (DB.decoySets[0] || {}).id || '', runs: 500, seed: 42 } : null;
  const label = (c: SimCfg) => [A.nameOf(c.persona), (A.placement(c.placement) || {}).name || 'no sensors', (DB.decoySets.find((d: Any) => d.id === c.decoySet) || { name: 'every decoy' }).name].join(', ');
  const run = () => {
    let i = 0; setBusy(0);
    const next = () => {
      if (i >= q.length) { st.queue = []; setBusy(null); changed(); flash('Queue finished: ' + A.plural(i, 'run') + ' saved.'); return; }
      const c = q[i], r = simulate(A, c);
      if (r) DB.runs.push({ id: A.nextId('run'), name: label(c), date: A.isoToday(), revision: DB.meta.revision, fingerprint: simFingerprint(A, c), cfg: r.cfg,
        result: { ...r, paths: r.paths.slice(0, 5), stoppedAt: r.stoppedAt.slice(0, 15), taken: r.taken.slice(0, 12) } });
      i++; setBusy(i); setTimeout(next, 10);
    };
    setTimeout(next, 20);
  };
  return <div className="fig" id="wb-queue"><Tab n="13.2" title="Run queue" cap="Line up simulation runs and let them run one after another. Each is saved to the run history on Sheet 11 as it finishes." />
    {print ? null : <div className="acts">
      <Btn cls="sm" disabled={!base} onClick={() => { st.queue = q.concat([{ ...base! }]); redraw(); }}>Queue the Sheet 11 settings</Btn>
      <Btn cls="sm" disabled={!base} onClick={() => { st.queue = q.concat(DB.personas.map((p: Any) => ({ ...base!, persona: p.id }))); redraw(); }}>Queue every attacker</Btn>
      <Btn cls="sm" disabled={!base} onClick={() => { st.queue = q.concat(DB.placements.flatMap((p: Any) => (DB.decoySets.length ? DB.decoySets : [{ id: '' }]).map((d: Any) => ({ ...base!, placement: p.id, decoySet: d.id })))); redraw(); }}>Queue every placement and decoy set</Btn>
      <span className="tabsp" /><Btn cls="sm pri" disabled={!q.length || busy != null} onClick={run}>{busy != null ? 'Running ' + busy + ' of ' + q.length + '…' : 'Run the queue'}</Btn>
      <Btn cls="sm" disabled={!q.length || busy != null} onClick={() => { st.queue = []; redraw(); }}>Clear</Btn></div>}
    {q.length ? <ol className="wbq">{q.map((c, i) => <li key={i} className={busy != null && i < busy ? 'good' : ''}>{label(c)}: {c.runs} runs, seed {c.seed}{busy == null && !print ? <> <a className="lnk" onClick={() => { st.queue = q.filter((_, j) => j !== i); redraw(); }}>Remove</a></> : null}</li>)}</ol> : <p className="mono-muted">The queue is empty.</p>}
  </div>;
}

function Lanes() {
  const { A, st, redraw, changed, select, print } = useAA();
  const DB = A.DB, pick: string[] = (st.lanes || []).filter((id: string) => DB.runs.some((r: Any) => r.id === id));
  const runs = pick.map(id => DB.runs.find((r: Any) => r.id === id));
  const count: Record<string, number> = {};
  runs.forEach(r => { const hs = new Set<string>(r.result.paths.flatMap((p: Any) => p.hosts.slice(1)).concat(r.result.stoppedAt.map((s: Any) => s.host))); hs.forEach(h => { count[h] = (count[h] || 0) + 1; }); });
  const shared = (h: string) => runs.length > 1 && count[h] > 1;
  const toggle = (id: string) => { st.lanes = pick.indexOf(id) >= 0 ? pick.filter(x => x !== id) : pick.concat(id).slice(-4); redraw(); };
  const fp = (r: Any) => simFingerprint(A, r.cfg) === r.fingerprint;
  return <div className="fig" id="wb-lanes"><Tab n="13.3" title="Saved runs side by side" cap="Pick two to four saved runs. Hosts that turn up in more than one lane's paths or stopping points are marked, so you can see where different attackers, placements or decoys meet." />
    {DB.runs.length ? <div className="cks" style={{ marginBottom: 8 }}>{DB.runs.map((r: Any) => <label key={r.id} className="ck"><input type="checkbox" checked={pick.indexOf(r.id) >= 0} onChange={() => toggle(r.id)} disabled={print} /> <span>{r.id} {r.name}</span></label>)}</div>
      : <p className="mono-muted">No saved runs yet. Run and save on Sheet 11, or run the queue.</p>}
    {runs.length ? <div className="lanes" style={{ gridTemplateColumns: `repeat(${runs.length}, minmax(0, 1fr))` }}>{runs.map(r => { const x = r.result;
      return <div key={r.id} className="lane"><h4>{r.id}</h4><p><b>{r.name}</b></p><p className="mono-muted">{x.n} runs, seed {r.cfg.seed}, {A.fmtD(r.date)}{fp(r) ? '' : ', register changed since'}</p>
        <div className="simbar">{['reached', 'caught', 'tripped', 'stalled'].map(k => x.rate[k] > 0 ? <span key={k} className={'so so-' + k} style={{ width: x.rate[k] + '%' }}>{x.rate[k] >= 12 ? x.rate[k] + '%' : ''}</span> : null)}</div>
        <p>Reached unseen <b className={x.rate.reached > 5 ? 'bad' : ''}>{x.rate.reached}%</b>, alarm in {x.alarmRate}%{x.firstAlarm != null ? ', first at move ' + x.firstAlarm : ''}.</p>
        <h5>Stopped at</h5><ul>{x.stoppedAt.slice(0, 5).map((s: Any) => <li key={s.host} className={shared(s.host) ? 'shared' : ''}><a className="lnk" onClick={() => select(s.host)}>{A.nameOf(s.host)}</a> <span className="mono-muted">{s.n}</span></li>)}</ul>
        <h5>Paths</h5><ul>{x.paths.slice(0, 3).map((p: Any, i: number) => <li key={i}>{p.hosts.map((h: string, j: number) => <Fragment key={j}>{j ? ' → ' : ''}<span className={shared(h) && j ? 'shared' : ''}>{A.nameOf(h)}</span></Fragment>)} <span className="mono-muted">{p.n}</span></li>)}</ul>
        {print ? null : <input className="lanenote" placeholder="A note on this run" defaultValue={r.note || ''} onBlur={e => { if ((r.note || '') !== e.target.value) { r.note = e.target.value; A.bust(); changed(); } }} />}
        {print && r.note ? <p><i>{r.note}</i></p> : null}</div>; })}</div> : null}
  </div>;
}

function Notebook() {
  const { A, changed, print } = useAA();
  const nb: Any[] = A.DB.meta.notebook, [t, setT] = useState('');
  const add = () => { if (!t.trim()) return; A.DB.meta.notebook = nb.concat([{ date: A.isoToday(), text: t.trim() }]); setT(''); changed(); };
  return <div className="fig" id="wb-notes"><Tab n="13.4" title="Notebook" cap="Working notes kept with the register. Record IDs (HS-005, RN-02, FW-003) become links." />
    {nb.length ? <ul className="nb">{nb.slice().reverse().map((e: Any, i: number) => { const k = nb.length - 1 - i; return <li key={k}><span className="mono-muted nw">{A.fmtD(e.date)}</span> <Linked text={e.text} />
      {print ? null : <> <a className="lnk" onClick={() => { A.DB.meta.notebook = nb.filter((_, j) => j !== k); changed(); }}>Delete</a></>}</li>; })}</ul> : <p className="mono-muted">No notes yet.</p>}
    {print ? null : <div className="fg"><Fld label="New note" wide={4}><textarea rows={3} value={t} onChange={e => setT(e.target.value)} placeholder="RN-02 shows FILE-01 is where the careful intruder gets caught." /></Fld></div>}
    {print ? null : <div className="acts"><Btn cls="sm" onClick={add}>Add note</Btn></div>}
  </div>;
}

function Views() {
  const { A, st, go, changed, flash, print } = useAA();
  const m = A.DB.meta, [name, setName] = useState(''), [code, setCode] = useState(''), [shown, setShown] = useState<string | null>(null);
  const back = st.wbFrom || { view: 'map' };
  const save = () => { const v = { ...A.viewState(), view: back.view || 'map' }; m.views = m.views.concat([{ id: 'V' + Date.now().toString(36).toUpperCase(), name: name.trim() || SHEET_NAME[v.view] || v.view, view: v }]); setName(''); changed(); };
  const open = (v: Any) => { A.applyView(v); go(v.view || 'map'); };
  const copy = (v: Any) => { const c = A.viewCode(v); setShown(c); try { navigator.clipboard?.writeText(c); flash('View code copied.'); } catch { /* shown instead */ } };
  return <div className="fig" id="wb-views"><Tab n="13.5" title="Named views" cap="A view keeps a sheet with its filters, layers, path and selection. Its code opens it anywhere: paste one here or into the command palette (Ctrl+K)." />
    {print ? null : <div className="fg"><Fld label="Name for the view you came from" wide={2} hint={'Sheet ' + (SHEET_NO[back.view] || '') + ', ' + (SHEET_NAME[back.view] || back.view)}><input value={name} onChange={e => setName(e.target.value)} /></Fld>
      <Fld label="Or open a view code" wide={2}><input value={code} onChange={e => setCode(e.target.value)} placeholder="NV1.…" /></Fld></div>}
    {print ? null : <div className="acts"><Btn cls="sm" onClick={save}>Save the view</Btn><Btn cls="sm" onClick={() => { const v = A.readViewCode(code); if (v) open(v); else flash('That is not a view code.'); }}>Open the code</Btn></div>}
    {shown ? <p className="mono-muted">Code: <code className="vcode">{shown}</code></p> : null}
    {m.views.length ? <table className="t narrow"><tbody>{m.views.map((v: Any) => <tr key={v.id}><td><b>{v.name}</b></td><td className="mono-muted">Sheet {SHEET_NO[v.view.view] || ''} {SHEET_NAME[v.view.view] || v.view.view}{v.view.sel ? ', ' + v.view.sel : ''}{v.view.timeCtx ? ', ' + A.nameOf(v.view.timeCtx) : ''}</td>
      <td className="nw">{print ? null : <><a className="lnk" onClick={() => open(v.view)}>Open</a> · <a className="lnk" onClick={() => copy(v.view)}>Copy code</a> · <a className="lnk" onClick={() => { m.stages = m.stages.concat([{ name: v.name, caption: '', view: v.view }]); changed(); }}>Add to demo</a> · <a className="lnk" onClick={() => { m.views = m.views.filter((x: Any) => x.id !== v.id); changed(); }}>Delete</a></>}</td></tr>)}</tbody></table>
      : <p className="mono-muted">No named views yet.</p>}
  </div>;
}

function Stages() {
  const { A, st, redraw, changed, print } = useAA();
  const m = A.DB.meta, S: Any[] = m.stages;
  const mv = (i: number, d: number) => { const l = S.slice(), j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; m.stages = l; changed(); };
  return <div className="fig" id="wb-demo"><Tab n="13.6" title="Demo stages" cap="Demo mode steps through these stages full screen with their captions. Arrow keys move between stages, I draws on the screen, C clears the ink and Esc ends. With no stages, demo mode uses the named views." />
    {S.length ? <ol className="wbq">{S.map((s: Any, i: number) => <li key={i}><b>{s.name}</b> <span className="mono-muted">Sheet {SHEET_NO[s.view.view] || ''}</span>
      {print ? (s.caption ? <> · {s.caption}</> : null) : <> <input className="lanenote" style={{ width: 320 }} placeholder="Caption" defaultValue={s.caption} onBlur={e => { if (s.caption !== e.target.value) { s.caption = e.target.value; changed(); } }} />
        <a className="lnk" onClick={() => mv(i, -1)}>Up</a> · <a className="lnk" onClick={() => mv(i, 1)}>Down</a> · <a className="lnk" onClick={() => { m.stages = S.filter((_, j) => j !== i); changed(); }}>Remove</a></>}</li>)}</ol>
      : <p className="mono-muted">No stages yet. Add named views as stages above.</p>}
    {print ? null : <div className="acts"><Btn cls="sm pri" onClick={() => { st.demo = { i: 0, ink: false }; redraw(); }} disabled={!S.length && !m.views.length}>Start demo</Btn></div>}
  </div>;
}

function TimeContext() {
  const { A, st, redraw, openForm, print } = useAA();
  const W = A.DB.windows, cur = st.timeCtx || '';
  const rows = [{ id: '', name: 'Any time', when: 'Every credential that is ever present' }].concat(W).map((w: Any) => {
    const keep = A.st.timeCtx; A.st.timeCtx = w.id; A.bust(); const r = A.curRoute(), K = A.kpiData(); A.st.timeCtx = keep; A.bust();
    return { w, r, tier0: K.tier0, ch: K.ch.length };
  });
  return <div className="fig" id="wb-time"><Tab n="13.7" title="Time of day" cap="A credential held only in an activity window (an administrator's working hours, a patch window) is only there to steal in that window. Pick a time to see the paths, credentials and simulation as they stand then; the map's bar has the same choice." />
    <table className="t narrow"><thead><tr><th></th><th>Time</th><th>When</th><th className="r">Path to the objective</th><th className="r">Tier 0 exposed</th><th className="r">Critical and high</th></tr></thead>
      <tbody>{rows.map(x => <tr key={x.w.id} className={cur === x.w.id ? 'simbest' : ''}><td>{print ? null : <input type="radio" name="tctx" checked={cur === x.w.id} onChange={() => { st.timeCtx = x.w.id; A.bust(); redraw(); }} />}</td>
        <td>{x.w.id ? <Ref id={x.w.id} /> : <b>{x.w.name}</b>}</td><td className="mono-muted">{x.w.when}</td><td className="r">{x.r ? (x.r.reached ? x.r.hops + ' hops' : 'Not reached') : '·'}</td><td className="r">{x.tier0}</td><td className="r">{x.ch}</td></tr>)}</tbody></table>
    {print ? null : <div className="acts"><Btn cls="sm" onClick={() => openForm('window', null)}>+ Activity window</Btn><span className="mono-muted">Give a credential holding its windows in its file.</span></div>}
  </div>;
}

function Personas() {
  const { A, st, select, openForm, print } = useAA();
  const last = (pid: string) => A.DB.runs.filter((r: Any) => r.cfg.persona === pid).slice(-1)[0];
  const bar = (v: number) => <span className="pbar"><i style={{ width: Math.round(v * 100) + '%' }} /></span>;
  return <div className="fig" id="wb-personas"><Tab n="13.8" title="Attackers" cap="The personas the simulation runs, with their last saved run." />
    <div className="pcards">{A.DB.personas.map((p0: Any) => { const p = personaOf(p0), r = last(p.id);
      return <div key={p.id} className={'pcard' + (st.sel === p.id ? ' on' : '')} onClick={print ? undefined : () => select(p.id)}>
        <h4>{p.name} <span className="mono-muted">{p.id}</span></h4><p className="mono-muted">{TOOLING_NAME[p.tooling]}, patience {p.patience}</p>
        <table className="kvt"><tbody><tr><th>Care</th><td>{bar(p.opsec)}</td></tr><tr><th>Crown pull</th><td>{bar(p.greed)}</td></tr><tr><th>Spots decoys</th><td>{bar(p.decoyAware)}</td></tr><tr><th>Finds credentials</th><td>{bar(p.harvest)}</td></tr></tbody></table>
        <p>{r ? <>Last run {r.id}: reached unseen <b>{r.result.rate.reached}%</b>, alarm {r.result.alarmRate}%.</> : <span className="mono-muted">No saved run.</span>}</p>
        {p0.description ? <p className="mono-muted">{p0.description}</p> : null}</div>; })}</div>
    {print ? null : <div className="acts"><Btn cls="sm" onClick={() => openForm('persona', null)}>+ Persona</Btn></div>}
  </div>;
}

export function WorkbenchSheet() {
  const { A, st, go, print } = useAA();

  const nav: [string, string][] = [['wb-scn', 'Scenarios'], ['wb-queue', 'Run queue'], ['wb-lanes', 'Runs side by side'], ['wb-notes', 'Notebook'], ['wb-views', 'Named views'], ['wb-demo', 'Demo'], ['wb-time', 'Time of day'], ['wb-personas', 'Attackers'], ...(WEB ? [] : [['wb-assist', 'Assistant'] as [string, string]])];
  useEffect(() => { if (st.wbFocus) { const f = st.wbFocus; st.wbFocus = null; setTimeout(() => document.getElementById('wb-' + f)?.scrollIntoView({ block: 'start' }), 30); } });
  return (
    <Page n={SHEET_NO.workbench} title="Workbench" wide lede="Tools for working the register: what-if scenarios, batches of simulation runs and their comparison, notes, saved views, demo mode and the time of day. Ctrl+K (Cmd+K on a Mac) opens the command palette from any sheet.">
      {print ? null : <div className="subtabs">{nav.map(n => <button key={n[0]} type="button" className="btn sm" onClick={() => document.getElementById(n[0])?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>{n[1]}</button>)}
        <span className="tabsp" /><Btn cls="sm" onClick={() => go('studio')}>Open the studio</Btn></div>}
      <Scenarios /><Queue /><Lanes /><Notebook /><Views /><Stages /><TimeContext /><Personas /><AssistantPanel />
      {A.DB.runs.length || print ? null : <p className="mono-muted">Tip: the run queue fills the saved-run history that the lanes compare.</p>}
    </Page>);
}

