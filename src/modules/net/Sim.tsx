// Sheet 11, simulation: seeded attacker runs beside the worst case. Pick an attacker,
// a path, a sensor placement and a decoy set; the atlas runs it many times from one
// seed and shows how often the attacker gets there unseen, where it is caught, and
// which way it tends to go. Compare puts every placement and decoy set side by side.
// Saved runs keep their settings, seed and summary, and show when the register has
// changed since.
import { Fragment, useState } from 'react';
import { compare, mulberry32, OUTCOME_NAME, OUTCOMES, personaOf, runOnce, simFingerprint, simulate, TOOLING_NAME, type SimCfg } from './simulate';
import { Btn, Page, Ref, SHEET_NO, SortTable, Tab, Tiles, useAA, type Any, type Col } from './ui';

const STANDARD = [
  { name: 'Commodity ransomware crew', tooling: 'commodity', opsec: 0.2, patience: 12, greed: 0.7, decoyAware: 0.1, harvest: 0.8, description: 'Phishing kit, off-the-shelf loaders and credential dumpers. Fast and noisy.' },
  { name: 'Careful intruder', tooling: 'living-off-the-land', opsec: 0.6, patience: 25, greed: 0.4, decoyAware: 0.4, harvest: 0.9, description: 'Uses the tools already on the hosts and moves slowly.' },
  { name: 'Red team', tooling: 'custom', opsec: 0.7, patience: 30, greed: 0.5, decoyAware: 0.6, harvest: 1, description: 'Custom implants and a habit of checking for decoys.' }];

function OutcomeBar({ r }: { r: Any }) {
  return <div className="simbar" role="img" aria-label="Outcomes">{OUTCOMES.map(k => r.rate[k] > 0 ? <span key={k} className={'so so-' + k} style={{ width: r.rate[k] + '%' }} title={OUTCOME_NAME[k] + ': ' + r.rate[k] + '%'}>{r.rate[k] >= 6 ? r.rate[k] + '%' : ''}</span> : null)}</div>;
}

function Histogram({ r }: { r: Any }) {
  const W = 760, H = 150, P = 28, n = r.maxStep + 1, bw = Math.max(4, (W - P * 2) / n - 2);
  const tot = Array.from({ length: n }, (_, i) => OUTCOMES.reduce((a, k) => a + (r.hist[k][i] || 0), 0)), max = Math.max(1, ...tot);
  return <svg className="simhist" viewBox={`0 0 ${W} ${H + 24}`} width={W} height={H + 24} style={{ maxWidth: '100%', height: 'auto' }} role="img" aria-label="Moves taken before each run ended">
    <line className="ax" x1={P} y1={H} x2={W - P} y2={H} />
    {Array.from({ length: n }, (_, i) => { let y = H; const x = P + i * (bw + 2);
      return <g key={i}>{OUTCOMES.map(k => { const v = r.hist[k][i] || 0, h = (H - 10) * v / max; y -= h; return v ? <rect key={k} className={'so so-' + k} x={x} y={y} width={bw} height={h}><title>{'Move ' + i + ': ' + v + ' ' + OUTCOME_NAME[k].toLowerCase()}</title></rect> : null; })}
        {n <= 32 || i % 5 === 0 ? <text className="hx" x={x + bw / 2} y={H + 14} textAnchor="middle">{i}</text> : null}</g>; })}
    <text className="hx" x={W - P} y={H + 24} textAnchor="end">moves taken</text>
  </svg>;
}

function Legend() {
  return <div className="legend-h">{OUTCOMES.map(k => <span key={k}><i className={'sw so-' + k} />{OUTCOME_NAME[k]}</span>)}</div>;
}

function Result({ r, A }: { r: Any; A: Any }) {
  const route = A.route(r.cfg.foothold, r.cfg.objective);
  const pathText = (hs: string[]) => hs.map(h => A.nameOf(h)).join(' → ');
  return <>
    <Tiles list={[['Reached unseen', r.rate.reached + '%', r.rate.reached > 5, r.reachedSeenRate ? r.reachedSeenRate + '% more reached it but were seen there' : 'of ' + r.n + ' runs'],
      ['Seen by a sensor first', r.rate.caught + '%', false], ['Tripped a decoy first', r.rate.tripped + '%', false], ['Gave up', r.rate.stalled + '%', false],
      ['First alarm', r.firstAlarm == null ? 'None' : 'move ' + r.firstAlarm, r.firstAlarm == null, 'median, in runs that raised one'],
      ['Worst case', route && route.reached ? route.hops + ' hops' : 'Not reached', !!(route && route.reached), 'every credential, never seen']]} />
    <div className="fig"><h2><b>FIG. 11.1</b>How {r.n} runs ended</h2><p className="cap">{r.persona.name} from {A.nameOf(r.cfg.foothold)} towards {A.nameOf(r.cfg.objective)}, sensors as {r.placementName}, decoys: {r.decoys}. Seed {r.cfg.seed}.</p>
      <OutcomeBar r={r} /><Legend /></div>
    <div className="fig"><h2><b>FIG. 11.2</b>When runs ended</h2><p className="cap">The number of hosts taken before each run ended, by how it ended. An alarm early in this chart is an alarm before the attacker is far from the foothold.</p><Histogram r={r} /></div>
    <div className="fig"><Tab n="11.3" title="Where attackers were stopped" cap="The host each run ended on when a sensor saw it or it touched a decoy or honey credential." />
      {r.stoppedAt.length ? <SortTable k="simstop" rows={r.stoppedAt.slice(0, 15)} rowAttrs={x => ({ id: x.host })} cols={[['h', 'Host', '', x => A.nameOf(x.host), x => <Ref id={x.host} />],
        ['c', 'By a sensor', 'r', x => x.caught, x => x.caught || <span className="mono-muted">·</span>], ['t', 'By a decoy or honey credential', 'r', x => x.tripped, x => x.tripped || <span className="mono-muted">·</span>],
        ['s', 'Share of runs', 'r', x => x.n, x => Math.round(1000 * x.n / r.n) / 10 + '%']] as Col[]} /> : <p className="mono-muted">No run was stopped.</p>}</div>
    <div className="fig"><Tab n="11.4" title="The ways attackers went" cap="The most common sequences of hosts taken, and how they ended." />
      <table className="t"><thead><tr><th>Path</th><th className="r">Runs</th>{OUTCOMES.map(k => <th key={k} className="r">{({ reached: 'Reached', caught: 'Seen', tripped: 'Tripped', stalled: 'Gave up' } as Record<string, string>)[k]}</th>)}</tr></thead>
        <tbody>{r.paths.map((p: Any, i: number) => <tr key={i}><td>{pathText(p.hosts)}</td><td className="r">{p.n}</td>{OUTCOMES.map(k => <td key={k} className="r">{p.out[k] || <span className="mono-muted">·</span>}</td>)}</tr>)}</tbody></table></div>
    <div className="fig"><Tab n="11.5" title="Hosts taken most" cap="How many runs took each host, whatever happened next." />
      <SortTable k="simtaken" rows={r.taken.slice(0, 12)} rowAttrs={x => ({ id: x.host })} cols={[['h', 'Host', '', x => A.nameOf(x.host), x => <Ref id={x.host} />], ['n', 'Runs', 'r', x => x.n, x => x.n],
        ['s', 'Share', 'r', x => x.n, x => Math.round(1000 * x.n / r.n) / 10 + '%'], ['v', 'Coverage', '', x => (A.coverage(r.cfg.placement).hosts[x.host] || {}).level, x => (A.coverage(r.cfg.placement).hosts[x.host] || { level: 'none' }).level]] as Col[]} /></div>
  </>;
}

export function SimSheet() {
  const { A, st, redraw, changed, flash, openForm, print, select, go } = useAA();
  const DB = A.DB, [busy, setBusy] = useState('');
  const fs = A.footholds(), os = A.objectives();
  const c: SimCfg = Object.assign({ persona: (DB.personas[0] || {}).id || '', foothold: (fs[0] || {}).id || '', objective: (os[0] || {}).id || '', placement: (A.placement() || {}).id || '',
    decoySet: (DB.decoySets[0] || {}).id || '', runs: 500, seed: 42 }, st.simCfg || {});
  const set = (k: string, v: Any) => { st.simCfg = { ...c, [k]: v }; redraw(); };
  const saved = st.simView ? DB.runs.find((x: Any) => x.id === st.simView) : null;
  const res = saved ? saved.result : st.simRes || (print && DB.runs.length ? DB.runs[DB.runs.length - 1].result : null);
  const later = (f: () => void, what: string) => { setBusy(what); setTimeout(() => { try { f(); } finally { setBusy(''); } }, 20); };
  const run = () => later(() => { const r = simulate(A, c); if (!r) { flash('Pick an attacker, a foothold and an objective first.'); return; } st.simRes = r; st.simView = null; st.simCmp = null; redraw(); }, 'run');
  const cmp = () => later(() => { st.simCmp = compare(A, c); redraw(); }, 'cmp');
  // one run, drawn again from its seed, played move by move on the map
  const play = (cf: SimCfg, n: number) => {
    const p = DB.personas.find((x: Any) => x.id === cf.persona); if (!p) return;
    const i = Math.max(1, Math.min(cf.runs, Math.round(n))) - 1, r = runOnce(A, cf, personaOf(p), mulberry32((cf.seed >>> 0) + i * 7919));
    st.play = { steps: r.path, k: 0, label: personaOf(p).name + ', run ' + (i + 1) + ' of ' + cf.runs + ' (seed ' + cf.seed + ')', end: OUTCOME_NAME[r.outcome] + (r.at ? ' at ' + A.nameOf(r.at) : '') + '.' };
    st.foothold = cf.foothold; st.objective = cf.objective; st.placement = cf.placement; A.bust(); go('map');
  };
  const save = () => {
    if (!st.simRes) return;
    const r = st.simRes, keep = { ...r, paths: r.paths.slice(0, 5), stoppedAt: r.stoppedAt.slice(0, 15), taken: r.taken.slice(0, 12) };
    DB.runs.push({ id: A.nextId('run'), name: r.persona.name + ', ' + r.placementName + ', ' + r.decoys, date: A.isoToday(), revision: DB.meta.revision, fingerprint: simFingerprint(A, r.cfg), cfg: r.cfg, result: keep });
    A.bust(); changed(); flash('Run saved as an unsaved change. Save a revision to keep it.');
  };
  const addStandard = () => { STANDARD.forEach(p => DB.personas.push({ id: A.nextId('persona'), ...p })); A.bust(); changed(); };
  const opt = (l: Any[], lab: (x: Any) => string) => l.map((x: Any) => <option key={x.id} value={x.id}>{lab(x)}</option>);
  if (!DB.personas.length) return <Page n={SHEET_NO.sim} title="Simulation" wide lede="Seeded attacker runs need at least one attacker persona.">
    <p>Add the three standard personas (a commodity ransomware crew, a careful intruder living off the land, and a red team), or add your own.</p>
    {print ? null : <div className="acts"><Btn cls="pri" onClick={addStandard}>Add the standard personas</Btn><Btn onClick={() => openForm('persona', null)}>+ Persona</Btn></div>}</Page>;
  return (
    <Page n={SHEET_NO.sim} title="Simulation" wide lede={<>The attack path sheet shows the worst case: an attacker who finds every credential and is never seen. These runs ask how often a given kind of attacker gets to the objective before a sensor or a decoy gives it away. Each run walks the same graph, choosing among the moves open to it; it may miss a credential for a while, spot a decoy, or run out of patience. The same register and seed always give the same answer.</>}>
      {print ? null : <div className="mapbar bar simbar-c">
        <label>Attacker <select id="spe" value={c.persona} onChange={e => set('persona', e.target.value)}>{opt(DB.personas, x => x.name)}</select></label>
        <label>Path <select id="spath" value={c.foothold + '|' + c.objective} onChange={e => { const v = e.target.value.split('|'); st.simCfg = { ...c, foothold: v[0], objective: v[1] }; redraw(); }}>
          {fs.flatMap((f: Any) => os.map((o: Any) => <option key={f.id + o.id} value={f.id + '|' + o.id}>{f.name + ' → ' + o.name}</option>))}</select></label>
        <label>Sensors <select id="spl" value={c.placement} onChange={e => set('placement', e.target.value)}>{DB.placements.length ? opt(DB.placements, x => x.name) : <option value="">None recorded</option>}</select></label>
        <label>Decoys <select id="sds" value={c.decoySet} onChange={e => set('decoySet', e.target.value)}>{DB.decoySets.length ? opt(DB.decoySets, x => x.name) : <option value="">Every recorded decoy</option>}</select></label>
        <label>Runs <select id="sn" value={c.runs} onChange={e => set('runs', +e.target.value)}>{[100, 500, 1000, 2000].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
        <label>Seed <input id="sseed" type="number" value={c.seed} style={{ width: 76 }} onChange={e => set('seed', Math.max(0, Math.round(+e.target.value || 0)))} /></label>
        <span className="tabsp" />
        <Btn cls="sm pri" onClick={run} disabled={!!busy || !fs.length || !os.length}>{busy === 'run' ? 'Running…' : 'Run'}</Btn>
        <Btn cls="sm" onClick={cmp} disabled={!!busy || !fs.length || !os.length} tip="The same attacker and seed under every sensor placement and decoy set">{busy === 'cmp' ? 'Comparing…' : 'Compare placements and decoys'}</Btn>
        <Btn cls="sm" onClick={save} disabled={!st.simRes || !!saved}>Save run</Btn>
        {res ? <span className="nw">Play run <input id="splay" type="number" min={1} max={res.n} defaultValue={1} style={{ width: 60 }} /> <Btn cls="sm" onClick={() => play(res.cfg, +((document.getElementById('splay') as HTMLInputElement).value || 1))}>on the map</Btn></span> : null}</div>}
      {!fs.length || !os.length ? <p className="bad">Record a foothold and an objective on the register to run attackers between them.</p> : null}
      {saved ? <p className={saved.fingerprint === simFingerprint(A, saved.cfg) ? 'mono-muted' : 'bad'}>Showing saved run {saved.id} from {A.fmtD(saved.date)}, revision {saved.revision}.{saved.fingerprint === simFingerprint(A, saved.cfg) ? ' The register has not changed in any way that affects it.' : ' The register has changed since: run it again to see where things stand now.'}{print ? null : <> <a className="lnk" onClick={() => { st.simView = null; redraw(); }}>Back to the current run</a></>}</p> : null}
      {res ? <Result r={res} A={A} /> : <p className="mono-muted">Pick the settings and press Run.</p>}
      {st.simCmp ? <div className="fig"><Tab n="11.6" title="Every placement and decoy set" cap={'The same attacker, path and seed (' + c.seed + ', ' + c.runs + ' runs each). The best row reaches the objective least and raises the first alarm soonest.'} />
        <table className="t"><thead><tr><th>Sensors</th><th>Decoys</th><th className="r">Reached unseen</th><th className="r">Seen first</th><th className="r">Tripped first</th><th className="r">Gave up</th><th className="r">First alarm</th><th></th></tr></thead>
          <tbody>{st.simCmp.rows.map((r: Any) => { const best = st.simCmp.best === r.placement + '|' + r.decoySet;
            return <tr key={r.placement + r.decoySet} className={best ? 'simbest' : ''}><td>{r.placementName}</td><td>{r.decoys}</td><td className={'r' + (r.rate.reached > 5 ? ' bad' : '')}>{r.rate.reached}%</td><td className="r">{r.rate.caught}%</td><td className="r">{r.rate.tripped}%</td><td className="r">{r.rate.stalled}%</td>
              <td className="r">{r.firstAlarm == null ? '·' : 'move ' + r.firstAlarm}</td><td>{best ? <b className="good">Best</b> : print ? null : <a className="lnk" onClick={() => { st.simCfg = { ...c, placement: r.placement, decoySet: r.decoySet }; st.simRes = r; st.simView = null; redraw(); }}>Show</a>}</td></tr>; })}</tbody></table></div> : null}
      <div className="fig"><Tab n="11.7" title="Saved runs" cap="Each keeps its settings, seed and summary. A run marked changed was made against a register that has since moved on." />
        {DB.runs.length ? <table className="t"><thead><tr><th>ID</th><th>Saved</th><th>Attacker, sensors, decoys</th><th className="r">Runs</th><th className="r">Seed</th><th className="r">Reached unseen</th><th className="r">Alarm</th><th>Register</th><th></th></tr></thead>
          <tbody>{DB.runs.slice().reverse().map((x: Any) => <tr key={x.id}><td className="mono-muted">{x.id}</td><td className="nw">{A.fmtD(x.date)}</td><td>{x.name}</td><td className="r">{x.cfg.runs}</td><td className="r">{x.cfg.seed}</td>
            <td className="r">{x.result.rate.reached}%</td><td className="r">{x.result.alarmRate}%</td><td className={x.fingerprint === simFingerprint(A, x.cfg) ? 'good' : 'warnc'}>{x.fingerprint === simFingerprint(A, x.cfg) ? 'Current' : 'Changed since'}</td>
            <td className="nw">{print ? null : <><a className="lnk" onClick={() => { st.simView = x.id; redraw(); }}>View</a> · <a className="lnk" onClick={() => { st.simCfg = { ...x.cfg }; st.simView = null; st.simRes = null; redraw(); }}>Settings</a> · <a className="lnk" onClick={() => { A.DB.runs = A.DB.runs.filter((y: Any) => y.id !== x.id); if (st.simView === x.id) st.simView = null; A.bust(); changed(); }}>Delete</a></>}</td></tr>)}</tbody></table>
          : <p className="mono-muted">No saved runs.</p>}</div>
      <div className="fig"><Tab n="11.8" title="Attackers and decoy sets" cap="Care lowers the chance a sensor sees a host being taken; tooling changes which sensors see it best; patience is how many hosts it will take; the pull of crown hosts, spotting decoys and finding credentials are chances from 0 to 1." />
        <table className="t"><thead><tr><th>Attacker</th><th>Tooling</th><th className="r">Care</th><th className="r">Patience</th><th className="r">Crown pull</th><th className="r">Spots decoys</th><th className="r">Finds credentials</th></tr></thead>
          <tbody>{DB.personas.map((p: Any) => <tr key={p.id} className="row" data-sel={p.id} onClick={print ? undefined : () => select(p.id)}><td><Ref id={p.id} /></td><td>{TOOLING_NAME[p.tooling] || p.tooling}</td><td className="r">{p.opsec}</td><td className="r">{p.patience}</td><td className="r">{p.greed}</td><td className="r">{p.decoyAware}</td><td className="r">{p.harvest}</td></tr>)}</tbody></table>
        <table className="t" style={{ marginTop: 10 }}><thead><tr><th>Decoy set</th><th>Decoy hosts</th><th>Honey credentials</th></tr></thead>
          <tbody>{DB.decoySets.map((d: Any) => <tr key={d.id} className="row" data-sel={d.id} onClick={print ? undefined : () => select(d.id)}><td><Ref id={d.id} /></td><td>{d.hosts.length ? d.hosts.map((h: string, i: number) => <Fragment key={h}>{i ? ', ' : ''}{A.nameOf(h)}</Fragment>) : <span className="mono-muted">None</span>}</td>
            <td>{d.principals.length ? d.principals.map(A.nameOf).join(', ') : <span className="mono-muted">None</span>}</td></tr>)}
            {DB.decoySets.length ? null : <tr><td colSpan={3} className="mono-muted">No decoy sets: runs use every recorded decoy.</td></tr>}</tbody></table>
        {print ? null : <div className="acts"><Btn cls="sm" onClick={() => openForm('persona', null)}>+ Persona</Btn><Btn cls="sm" onClick={() => openForm('decoyset', null)}>+ Decoy set</Btn></div>}</div>
      <p className="rule-note">How a run works. Each move, the attacker lists the hosts it can take: on a lateral service with a credential that logs on there, or on any reachable service with a domain-wide one. The objective weighs eight times an ordinary host and crown hosts more as their pull rises; a decoy looks like a prize unless the attacker spots it. Each sensor on the host taken sees it with a base chance (endpoint {'0.55'}, identity {'0.45'}, network {'0.25'}), adjusted for tooling and reduced by care. Touching a decoy or using a honey credential ends the run at once. These numbers model the register; they are not a forecast of a real intrusion.</p>
    </Page>);
}
