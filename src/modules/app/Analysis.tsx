// Sheets 03 to 07 (web/js/07-analysis.js), in React.
import { Fragment, type ReactNode } from 'react';
import {
  AccLine, Btn, CellBar, Chips, CompName, Fig, Go, Lnk, Mid, SevTag, SheetHead, SortTable, StateTag, Tab, TierChip, TierLabel, Tiles, useAA, type Any,
} from './ui';

const muted = (t: ReactNode) => <span className="mono-muted">{t}</span>;
const tierIdx = (A: Any, t: string) => { const i = A.TIER_ORDER.indexOf(t); return i < 0 ? 9 : i; };

/* sheet 03: dependencies */
export function DepsSheet() {
  const { A, st, redraw, fail, print } = useAA();
  const { DB } = A;
  const SP = A.spofs(), hard = SP.filter((s: Any) => !s.internal), soft = SP.filter((s: Any) => s.internal), G = A.graph();
  const visComp = (id: string) => A.nodePass(id);
  const comps = G.ids.filter((id: string) => A.node(id).kind !== 'app');
  const ranked = comps.filter(visComp).map((id: string) => ({ id, b: A.blast(id), car: A.carriedApps(id).length })).filter((r: Any) => r.car > 0)
    .sort((a: Any, b: Any) => b.b.weight - a.b.weight || b.car - a.car || a.id.localeCompare(b.id));
  const maxW = Math.max(1, ...ranked.map((r: Any) => r.b.weight));
  const top = ranked[0];
  const SL = A.scenarioList();
  if (!st.scen || !SL.some((s: Any) => s.key === st.scen)) st.scen = (SL.filter((s: Any) => s.key.indexOf('site:') === 0)[0] || SL[0] || {}).key;
  const R = st.scen ? A.scenario(st.scen) : null;
  const scenLink = (key: string) => <a className="lnk" data-fail={key} onClick={e => { e.preventDefault(); e.stopPropagation(); fail(key); }}>Scenario</a>;
  const siteRows = DB.sites.map((s: Any) => {
    const ids = DB.assets.filter((a: Any) => a.site === s.id).map((a: Any) => a.id), f = ids.length ? A.impactSet(ids) : {};
    const down = DB.apps.filter((a: Any) => f[a.id] && A.liveApp(a)), rel = DB.apps.filter((a: Any) => A.liveApp(a) && ids.some((i: string) => A.closure(a.id)[i]));
    return { s, ids, down, rel };
  });
  const c12 = (r: Any) => r.down.filter((a: Any) => a.criticality === 'C1' || a.criticality === 'C2').length;
  return (
    <div className="page">
      <SheetHead n="03" title="Dependencies and single points of failure" lede="A component is a single point of failure when its failure alone stops a live C1 or C2 application. Redundancy is honoured: a service set to need any one of its components keeps running while one survives. Weighted impact adds the tier weights of every application that stops." />
      <Tiles list={[['No redundancy', hard.length, hard.length > 0, 'single points'], ['Single units', soft.length, false, 'internally redundant'],
        ['Largest blast', top ? top.b.n : 0, false, top ? top.id + ', weight ' + top.b.weight : ''], ['Dependency links', A.sum(G.ids.map((i: string) => G.deps[i].length)), false, ''],
        ['Loops', G.cycles.length, G.cycles.length > 0, G.cycles.length ? 'see Findings' : 'none']]} />
      <div className="fig">
        <Tab n="3.1" title="Single points of failure" cap="Ranked by severity then weighted impact. No redundancy: Critical when a C1 application stops, otherwise High. Single units with internal redundancy (clusters, HA pairs, vendor platforms) are Medium, and are reported as findings only when two or more critical applications share them." />
        <SortTable k="spof" rows={SP.filter((s: Any) => visComp(s.id))} rowAttrs={s => ({ id: s.id, cls: s.internal ? '' : 'hot' })} cols={[
          ['sev', 'Severity', 'nw', s => A.SEV_RANK[s.sev], s => <SevTag s={s.sev} />],
          ['id', 'Component', '', s => s.id, s => <><Mid id={s.id} /><CompName id={s.id} /></>],
          ['red', 'Redundancy', 'nw', s => A.obj(s.id).redundancy, s => A.obj(s.id).redundancy],
          ['apps', 'Applications that stop', '', s => s.b.n, s => <Chips ids={s.b.apps.map((a: Any) => a.id)} />],
          ['w', 'Weighted impact', '', s => s.b.weight, s => <CellBar pct={s.b.weight / maxW * 100} cls={s.internal ? '' : 'hi'}>{s.b.weight}</CellBar>],
          ['u', 'Users', 'r', s => s.b.users, s => s.b.users.toLocaleString('en-US')],
          ['rec', 'Own recovery', 'r nw', s => { const r = A.ownRecovery(s.id).h; return isFinite(r) ? r : 1e9; }, s => { const r = A.ownRecovery(s.id); return <span className={isFinite(r.h) ? '' : 'bad'} data-tip={r.why}>{A.hrs(r.h)}</span>; }],
          ['act', 'Scenario', 'nw', () => 0, s => print ? null : scenLink(s.id)]]} />
      </div>
      <div className="fig">
        <Fig n="3.2" title="Failure scenario" cap="Pick a component, a site or a vendor and see what stops, through which chain, and how long the slowest failed component takes to come back against each application's RTO." />
        <div className="scn">
          {print ? null : <label>Scenario <select id="scen" value={st.scen || ''} onChange={e => { st.scen = e.target.value; redraw(); }}>
            {['Sites', 'Vendors', 'Services', 'Inventory'].map(g => <optgroup key={g} label={g}>{SL.filter((s: Any) => s.group === g).map((s: Any) => <option key={s.key} value={s.key}>{s.label}</option>)}</optgroup>)}
          </select></label>}
          {R ? <b className="scn-now">{R.S.label}</b> : null}
        </div>
        {R ? <>
          <Tiles list={[['Failed at the root', R.S.ids.length, false, ''], ['Components down', R.down, false, 'including knock-on'], ['Applications stop', R.apps.length, R.apps.length > 0, ''],
            ['Weighted impact', R.weight, R.weight > 0, ''], ['Users affected', R.users.toLocaleString('en-US'), false, '']]} />
          <SortTable k="scen" rows={R.rows} rowAttrs={r => ({ id: r.a.id })} cols={[
            ['t', 'Tier', 'nw', r => A.TIER_ORDER.indexOf(r.a.criticality), r => <TierLabel t={r.a.criticality} />],
            ['a', 'Application', '', r => r.a.id, r => <><Mid id={r.a.id} /><b>{r.a.name}</b></>],
            ['p', 'Chain to the failure', '', r => r.path.length, r => <span className="chain">{r.path.map((x: string, i: number) => <Fragment key={i}>{i ? <> <span className="mono-muted">→</span> </> : null}<Lnk id={x} /></Fragment>)}</span>],
            ['b', 'Back in', 'r nw', r => isFinite(r.back) ? r.back : 1e9, r => { const gap = r.req != null && r.back > r.req; return <><span className={gap ? 'bad' : 'good'}>{A.hrs(r.back)}</span>{r.bind ? <> {muted(r.bind)}</> : null}</>; }],
            ['r', 'RTO', 'r nw', r => r.req, r => A.hrs(r.req)]]} />
          <p className="rule-note">“Back in” is the own recovery time of the slowest failed root in that application's chain; it assumes repair or restore, not failover to another site, unless the map already shows a redundant member elsewhere.</p>
        </> : null}
      </div>
      <div className="fig">
        <Tab n="3.3" title="Blast radius of every shared component" cap="Components that carry live applications, ranked by weighted impact if each fails alone. “Relied on by” counts every live application above it in the chain, whether or not redundancy would save it." />
        <SortTable k="blast" rows={ranked} rowAttrs={r => ({ id: r.id })} def={{ k: 'w', d: -1 }} cols={[
          ['id', 'Component', '', r => r.id, r => <><Mid id={r.id} /><CompName id={r.id} /></>],
          ['t', 'Carries', 'nw', r => tierIdx(A, A.inherited(r.id)), r => <TierLabel t={A.inherited(r.id)} />],
          ['car', 'Relied on by', 'r', r => r.car, r => r.car],
          ['n', 'Stop if it fails', 'r', r => r.b.n, r => r.b.n ? r.b.n : <span className="good">0</span>],
          ['w', 'Weighted impact', '', r => r.b.weight, r => <CellBar pct={r.b.weight / maxW * 100}>{r.b.weight}</CellBar>],
          ['red', 'Redundancy', 'nw', r => A.obj(r.id).redundancy, r => { const o = A.obj(r.id); return <>{o.redundancy}{o.depMode === 'any' && G.deps[r.id].length > 1 ? <> <span className="good">any of {G.deps[r.id].length}</span></> : null}</>; }]]} />
      </div>
      <div className="fig">
        <Tab n="3.4" title="Site concentration" cap="What each site holds and what stops if the whole site is lost. A site outage that stops applications with no redundant member elsewhere is a DR question." />
        <SortTable k="sites" rows={siteRows} rowAttrs={null} def={{ k: 'c', d: -1 }} cols={[
          ['s', 'Site', '', r => r.s.id, r => <><b>{r.s.id}</b> {r.s.name}<div className="mono-muted">{r.s.kind || ''}</div></>],
          ['n', 'Assets', 'r', r => r.ids.length, r => r.ids.length],
          ['rel', 'Live apps using it', 'r', r => r.rel.length, r => r.rel.length],
          ['d', 'Stop if it is lost', '', r => r.down.length, r => r.down.length ? <Chips ids={r.down.map((a: Any) => a.id)} max={10} /> : <span className="good">None</span>],
          ['c', 'C1 and C2 stopped', 'r', r => c12(r), r => <span className={c12(r) ? 'bad' : 'good'}>{c12(r)}</span>],
          ['x', 'Scenario', 'nw', () => 0, r => r.ids.length && !print ? <a className="lnk" data-scen={'site:' + r.s.id} onClick={e => { e.preventDefault(); st.scen = 'site:' + r.s.id; redraw(); setTimeout(() => document.getElementById('scen')?.scrollIntoView({ block: 'center' }), 0); }}>Scenario</a> : null]]} />
      </div>
    </div>);
}

/* sheet 04: lifecycle */
export function LifeSheet() {
  const { A } = useAA();
  const { DB } = A, m = DB.meta;
  const As = DB.assets.filter((a: Any) => A.nodePass(a.id));
  const L = (a: Any) => A.lifecycle(a.id);
  const uns = As.filter((a: Any) => L(a).state === 'Unsupported'), end = As.filter((a: Any) => L(a).state === 'Ending');
  const exp = As.filter((a: Any) => { const s = L(a).state; return s === 'Expired' || s === 'Expiring'; });
  const unp = As.filter((a: Any) => A.pat(a) === 'Unpatched'), unk = As.filter((a: Any) => L(a).state === 'Unknown');
  const old = As.filter((a: Any) => { const x = L(a); return x.hwAge != null && x.hwAge > (A.num(m.hwAgeYears) || 5); });
  const rows = As.filter((a: Any) => a.eos && L(a).days != null).sort((a: Any, b: Any) => a.eos.localeCompare(b.eos));
  const risk = As.filter((a: Any) => { const s = L(a).state; return s === 'Unsupported' || s === 'Ending' || s === 'Expired' || s === 'Expiring' || s === 'Unknown'; })
    .map((a: Any) => ({ a, L: L(a), x: A.exposure(a.id), c: A.carriedApps(a.id) }));
  const clsList = A.uniq(A.CLASSES.concat(As.map((a: Any) => a.class))).filter((c: string) => As.some((a: Any) => a.class === c));
  const hw = As.filter((a: Any) => A.HW_CLASSES.indexOf(A.cls(a)) >= 0).map((a: Any) => ({ a, L: L(a) }));
  const live = DB.apps.filter((a: Any) => A.liveApp(a) && A.appPass(a));
  const disp = A.uniq(A.DISPOSITION.concat(live.map((a: Any) => a.disposition || '').filter((d: string) => d && A.DISPOSITION.indexOf(d) < 0).sort(), ['']));
  return (
    <div className="page">
      <SheetHead n="04" title="Lifecycle and support" lede="End of support, expiry, patching and hardware age for the inventory, ranked by exposure: the summed tier weights of the live applications each item carries. Out of support on an item that carries C1 work is Critical." />
      <Tiles list={[['Out of support', uns.length, uns.length > 0, uns.filter((a: Any) => A.carriedApps(a.id).length).length + ' carrying live apps'],
        ['Support ends within ' + m.eosWarnMonths + ' mo.', end.length, end.length > 0, ''], ['Certificates and domains', exp.length, exp.length > 0, 'expired or expiring'],
        ['Unpatched', unp.length, unp.length > 0, ''], ['Date unknown', unk.length, false, 'version but no date'], ['Hardware past ' + m.hwAgeYears + ' yrs', old.length, old.length > 0, '']]} />
      <div className="fig">
        <Fig n="4.1" title="Support and expiry timeline" cap={'Each dated item on one axis. Red to the left of today: already out of support or expired. The shaded band is the ' + m.eosWarnMonths + '-month warning window. Bars on the right show the most critical application each item carries.'} />
        <Timeline rows={rows} />
      </div>
      <div className="fig">
        <Tab n="4.2" title="Exposure ranking" cap="Items outside or near the end of support, highest exposure first." />
        <SortTable k="exp" rows={risk} rowAttrs={r => ({ id: r.a.id })} def={{ k: 'x', d: -1 }} cols={[
          ['x', 'Exposure', 'r', r => r.x, r => <b>{r.x}</b>],
          ['id', 'Item', '', r => r.a.id, r => <><Mid id={r.a.id} /><CompName id={r.a.id} /></>],
          ['v', 'Version', '', r => r.a.version, r => r.a.version || r.a.model || ''],
          ['s', 'State', 'nw', r => ['Expired', 'Unsupported', 'Expiring', 'Ending', 'Unknown'].indexOf(r.L.state), r => <StateTag s={r.L.state} />],
          ['d', 'Date', 'nw', r => r.a.eos || '9999', r => r.a.eos ? <>{A.fmtD(r.a.eos)}<div className="mono-muted">{r.L.days < 0 ? A.plural(-r.L.days, 'day') + ' ago' : 'in ' + A.plural(r.L.days, 'day')}</div></> : ''],
          ['c', 'Carries', '', r => r.c.length, r => r.c.length ? <Chips ids={r.c.map((a: Any) => a.id)} /> : muted('No live app')],
          ['p', 'Patch', 'nw', r => A.PATCH.indexOf(r.a.patch), r => <span className={({ Unpatched: 'bad', Lagging: 'warnc' } as Record<string, string>)[A.pat(r.a)] || ''}>{r.a.patch}</span>]]} />
      </div>
      <div className="fig">
        <Tab n="4.3" title="Patch posture by class" cap="Records, with units in brackets where a record is a fleet or pair. Licences, SaaS and cloud services are patched by their vendor and usually read Current." />
        <table className="t narrow"><thead><tr><th>Class</th>{A.PATCH.map((p: string) => <th key={p} className="r">{p}</th>)}<th className="r">Total</th></tr></thead>
          <tbody>{clsList.map((c: string) => {
            const l = As.filter((a: Any) => a.class === c);
            return <tr key={c}><td>{c}</td>{A.PATCH.map((p: string) => {
              const x = l.filter((a: Any) => A.pat(a) === p), u = A.sum(x.map((a: Any) => a.count || 1));
              return <td key={p} className={'r' + (x.length && p === 'Unpatched' ? ' bad' : x.length && p === 'Lagging' ? ' warnc' : '')}>{x.length ? <>{x.length}{u !== x.length ? <> {muted('(' + u + ')')}</> : null}</> : muted('·')}</td>;
            })}<td className="r">{l.length}</td></tr>;
          })}</tbody></table>
      </div>
      <div className="fig">
        <Tab n="4.4" title="Hardware age and warranty" cap="Physical kit only. Age from the purchase date; warranty from the recorded end date." />
        <SortTable k="hw" rows={hw} rowAttrs={r => ({ id: r.a.id })} cols={[
          ['id', 'Item', '', r => r.a.id, r => <><Mid id={r.a.id} /><b>{r.a.name}</b>{r.a.count > 1 ? <> {muted('×' + r.a.count)}</> : null}<div className="mono-muted">{r.a.model || ''}</div></>],
          ['age', 'Age', 'r', r => r.L.hwAge == null ? -1 : r.L.hwAge, r => r.L.hwAge == null ? muted('n/a') : <span className={r.L.hwAge > (A.num(m.hwAgeYears) || 5) ? 'bad' : ''}>{r.L.hwAge} yrs</span>],
          ['w', 'Warranty', 'nw', r => r.a.warrantyEnd || '0000', r => <><span className={r.L.warranty === 'Expired' ? 'bad' : r.L.warranty === 'Ending' ? 'warnc' : r.L.warranty === 'Active' ? 'good' : 'mono-muted'}>{r.L.warranty || ''}</span>{r.a.warrantyEnd ? <div className="mono-muted">{A.fmtD(r.a.warrantyEnd)}</div> : null}</>],
          ['t', 'Carries', 'nw', r => tierIdx(A, A.inherited(r.a.id)), r => <TierLabel t={A.inherited(r.a.id)} />],
          ['c', 'Contract', '', r => r.a.contract || '', r => { if (!r.a.contract) return muted('None'); const s = A.contractState(A.contract(r.a.contract) || {}); return <><Lnk id={r.a.contract} /> <span className={s.sevKey === 'expired' ? 'bad' : 'mono-muted'}>{s.state}</span></>; }]]} />
      </div>
      <div className="fig">
        <Tab n="4.5" title="Application disposition by tier" cap="Where each live application sits on the TIME model (invest, tolerate, migrate, eliminate) against its criticality. Critical work marked migrate or eliminate needs a dated plan." />
        <DispMatrix live={live} disp={disp} />
      </div>
    </div>);
}

function DispMatrix({ live, disp }: { live: Any[]; disp: string[] }) {
  const { A, select } = useAA();
  return (
    <div className="mx dm"><div className="h" />{A.TIER_ORDER.map((t: string) => <div key={t} className="h"><b>{t}</b>{A.tierOf(t).name}</div>)}
      {disp.map(d => {
        const l = live.filter(a => (a.disposition || '') === d); if (d === '' && !l.length) return null;
        return <Fragment key={d}>
          <div className="rh"><div><b>{d || 'Not set'}</b></div></div>
          {A.TIER_ORDER.map((t: string) => {
            const c = l.filter(a => a.criticality === t);
            return <div key={t} className={'cell' + ((d === 'Migrate' || d === 'Eliminate') && (t === 'C1' || t === 'C2') && c.length ? ' out' : '')}>
              {c.map(a => <span key={a.id} className="chip" data-sel={a.id} onClick={() => select(a.id)}><TierChip t={t} /><span className="nm">{a.name}</span></span>)}
              {c.length ? <span className="n">{c.length}</span> : null}</div>;
          })}
        </Fragment>;
      })}
    </div>);
}

/** timelineSVG */
function Timeline({ rows }: { rows: Any[] }) {
  const { A, select } = useAA();
  if (!rows.length) return <p className="mono-muted">No dated items in view.</p>;
  const m = A.DB.meta, W = 1080, L = 260, Rr = 110, rh = 17, top = 34, H = top + rows.length * rh + 30, TODAY = A.TODAY;
  let t0 = new Date(TODAY), t1 = new Date(TODAY); t0.setMonth(t0.getMonth() - 36); t1.setMonth(t1.getMonth() + 36);
  rows.forEach(a => { const d = A.parseD(a.eos); if (d < t0) t0 = new Date(d.getFullYear() - 1, 6, 1); if (d > t1) t1 = new Date(d.getFullYear() + 1, 6, 1); });
  const span = +t1 - +t0, X = (d: Date) => L + (W - L - Rr) * ((+d - +t0) / span);
  const wEnd = new Date(TODAY); wEnd.setMonth(wEnd.getMonth() + (A.num(m.eosWarnMonths) || 12));
  const years: ReactNode[] = [];
  for (let y = t0.getFullYear(); y <= t1.getFullYear(); y++) {
    const d = new Date(y, 0, 1); if (d < t0 || d > t1) continue; const x = X(d);
    years.push(<Fragment key={y}><line className="gl" x1={x} y1={top - 4} x2={x} y2={top + rows.length * rh} /><text className="ax" x={x} y={top - 8} textAnchor="middle">{y}</text></Fragment>);
  }
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} role="img" aria-label="Support and expiry timeline">
      <rect className="zone-bad" x={L} y={top} width={X(TODAY) - L} height={rows.length * rh} />
      <rect className="band2" x={X(TODAY)} y={top} width={X(wEnd) - X(TODAY)} height={rows.length * rh} />
      {years}
      {rows.map((a, i) => {
        const yy = top + i * rh + rh / 2, d = A.parseD(a.eos), x = X(d), Lc = A.lifecycle(a.id), past = Lc.days < 0, t = A.inherited(a.id);
        const lft = past ? (x - 60 > L) : (x + 60 > W - Rr);
        return (
          <g key={a.id} className="rrow" data-sel={a.id} onClick={() => select(a.id)}>
            <rect className="rhit" x={0} y={yy - rh / 2} width={W} height={rh} />
            <text className="lbl2" x={6} y={yy + 3}>{a.id + '  ' + A.trunc(a.name + (a.version ? ' · ' + a.version : ''), 38)}</text>
            {past ? <line className="beyondm" x1={x} y1={yy} x2={X(TODAY)} y2={yy} /> : <line className="span" x1={X(TODAY)} y1={yy} x2={x} y2={yy} />}
            <circle className={'due' + (past ? ' late' : '') + (Lc.state === 'Ending' || Lc.state === 'Expiring' ? ' soon' : '')} cx={x} cy={yy} r={3.6} />
            <text className="ax" x={x + (lft ? -7 : 7)} y={yy + 3} textAnchor={lft ? 'end' : 'start'}>{A.fmtShort(a.eos)}</text>
            {t ? <><rect className={'tb-' + t} x={W - Rr + 14} y={yy - 5} width={10} height={10} /><text className="ax" x={W - Rr + 30} y={yy + 3}>{t + ' · ' + A.carriedApps(a.id).length}</text></> : null}
          </g>);
      })}
      <line className="today" x1={X(TODAY)} y1={top - 14} x2={X(TODAY)} y2={top + rows.length * rh + 4} /><text className="todayt ax" x={X(TODAY) + 4} y={top - 16}>TODAY</text>
      <text className="axt" x={W - Rr + 14} y={top - 8}>CARRIES</text>
    </svg>);
}

/* sheet 05: resilience */
export function ResSheet() {
  const { A } = useAA();
  const { DB } = A;
  const live = DB.apps.filter((a: Any) => A.liveApp(a) && A.TIER_ORDER.indexOf(a.criticality) >= 0 && A.appPass(a));
  const R = (a: Any) => A.resilience(a.id);
  const rg = live.filter((a: Any) => R(a).rtoGap), pg = live.filter((a: Any) => R(a).rpoGap), dg = live.filter((a: Any) => R(a).drGap);
  const dataAssets = DB.assets.filter((a: Any) => a.holdsData && A.dataTier(a.id) && A.nodePass(a.id));
  const late = (a: Any) => { const T = A.tierOf(A.dataTier(a.id)); return !a.lastRestoreTest || -A.daysTo(a.lastRestoreTest) > (A.num(T.restoreTestMonths) || 12) * 30.44; };
  const rtFail = dataAssets.filter((a: Any) => { const b = A.bak(a); if (b === 'None' || b === 'Vendor managed') return false; return late(a); });
  const as = live.filter((a: Any) => R(a).assumed.length);
  const drName = (r: number) => A.DR.filter((x: string) => A.DR_RANK[x] === r)[0];
  return (
    <div className="page">
      <SheetHead n="05" title="Resilience fit" lede="Each live application's RTO and RPO, from its own record or its tier, against what its components can deliver. Achievable RTO is the slowest own recovery among the components whose failure alone stops it. Achievable RPO is the worst backup interval among the data-bearing assets that are its own, reached without passing through a shared service." />
      <Tiles list={[['RTO gaps', rg.length, rg.length > 0, 'of ' + live.length], ['RPO gaps', pg.length, pg.length > 0, ''], ['DR below policy', dg.length, dg.length > 0, ''],
        ['Restore tests due', rtFail.length, rtFail.length > 0, 'never or overdue'], ['Assumed figures', as.length, false, 'defaults from Settings']]} />
      <div className="fig">
        <Fig n="5.1" title="Need against capability" cap="Requirement across, achievable up, both on a log scale in hours. Above the diagonal the application cannot recover in time. Points at the top have no recovery path at all." />
        <div className="pair"><Scatter apps={live} k="rto" lab="RTO" /><Scatter apps={live} k="rpo" lab="RPO" /></div>
      </div>
      <div className="fig">
        <Tab n="5.2" title="Application recovery" cap="Binding component: the one that sets the achievable figure. Fix it first." />
        <SortTable k="rec" rows={live} rowAttrs={a => { const r = R(a); return { id: a.id, cls: (r.rtoGap || r.rpoGap) ? 'hot' : '' }; }} cols={[
          ['t', 'Tier', 'nw', a => A.TIER_ORDER.indexOf(a.criticality), a => <TierLabel t={a.criticality} />],
          ['a', 'Application', '', a => a.id, a => <><Mid id={a.id} /><b>{a.name}</b></>],
          ['rn', 'RTO need', 'r nw', a => R(a).req.rto, a => { const r = R(a); return <>{A.hrs(r.req.rto)}{r.req.rtoSet ? null : <> {muted('tier')}</>}</>; }],
          ['rc', 'RTO can', 'r nw', a => { const r = R(a); return isFinite(r.rto) ? r.rto : 1e9; }, a => { const r = R(a); return <span className={r.rtoGap ? 'bad' : 'good'}>{A.hrs(r.rto)}</span>; }],
          ['rb', 'Bound by', '', a => R(a).rtoBind || '', a => { const r = R(a); return r.rtoBind ? <><Lnk id={r.rtoBind} /> {muted(A.trunc(A.ownRecovery(r.rtoBind).why, 34))}</> : ''; }],
          ['pn', 'RPO need', 'r nw', a => R(a).req.rpo, a => { const r = R(a); return <>{A.hrs(r.req.rpo)}{r.req.rpoSet ? null : <> {muted('tier')}</>}</>; }],
          ['pc', 'RPO can', 'r nw', a => { const r = R(a); return r.rpo == null ? -1 : isFinite(r.rpo) ? r.rpo : 1e9; }, a => { const r = R(a); return r.rpo == null ? muted('no own data') : <span className={r.rpoGap ? 'bad' : 'good'}>{A.hrs(r.rpo)}</span>; }],
          ['pb', 'Bound by', '', a => R(a).rpoBind || '', a => { const r = R(a); return r.rpoBind ? <Lnk id={r.rpoBind} /> : ''; }],
          ['dr', 'DR', 'nw', a => { const r = R(a); return r.dr == null ? 9 : r.dr; }, a => { const r = R(a); return r.dr == null ? muted('n/a') : <span className={r.drGap ? 'bad' : ''}>{drName(r.dr)}</span>; }]]} />
      </div>
      <div className="fig">
        <Tab n="5.3" title="Data protection against policy" cap="Data-bearing assets that hold an application's own data, checked against the backup frequency, restore-test cadence and DR level that the most critical of those applications asks for (Settings)." />
        <SortTable k="dp" rows={dataAssets} rowAttrs={a => ({ id: a.id })} cols={[
          ['id', 'Asset', '', a => a.id, a => <><Mid id={a.id} /><CompName id={a.id} /></>],
          ['t', 'Data of', 'nw', a => A.TIER_ORDER.indexOf(A.dataTier(a.id)), a => <TierLabel t={A.dataTier(a.id)} />],
          ['b', 'Backup', '', a => A.BACKUP.indexOf(a.backup), a => { const T = A.tierOf(A.dataTier(a.id)), need = A.BACKUP_H[T.minBackup], have = A.bak(a) === 'Vendor managed' ? A.ownRpo(a.id).h : A.BACKUP_H[a.backup]; return <><span className={have > need ? 'bad' : 'good'}>{a.backup}</span> {muted('needs ' + T.minBackup.toLowerCase())}</>; }],
          ['r', 'Restore test', 'nw', a => a.lastRestoreTest || '0000', a => { if (A.bak(a) === 'None' || A.bak(a) === 'Vendor managed') return muted('n/a'); if (!a.lastRestoreTest) return <span className="bad">Never</span>; return <span className={late(a) ? 'bad' : 'good'}>{A.fmtD(a.lastRestoreTest)}</span>; }],
          ['dr', 'DR', 'nw', a => A.DR_RANK[A.drOf(a)], a => { const T = A.tierOf(A.dataTier(a.id)), low = (A.DR_RANK[A.drOf(a)] || 0) < (A.DR_RANK[T.dr] || 0); return <><span className={low ? 'bad' : ''}>{a.dr}</span>{low ? <> {muted('needs ' + T.dr.toLowerCase())}</> : null}</>; }],
          ['red', 'Redundancy', 'nw', a => a.redundancy, a => a.redundancy]]} />
      </div>
      <div className="fig method"><h2><b>METHOD</b>How recovery is worked out</h2>
        <p>Own recovery of a component: {A.hrs(A.num(DB.meta.failoverHours))} for active-active or clustered failover, {A.hrs(A.num(DB.meta.standbyHours))} for standby, otherwise the recorded restore time. A component that holds data with no backup and no redundancy has no recovery path. Missing restore times are assumed at {A.hrs(A.num(DB.meta.assumedRecoveryHours))} and flagged. Endpoint fleets and licences are left out of RTO. RPO uses the backup interval (continuous counts as 15 minutes) or a recorded RPO; vendor-managed data without a recorded RPO is assumed at {A.hrs(A.num(DB.meta.assumedVendorRpoHours))}. Replication is not treated as backup, because it copies corruption and ransomware too. All of these defaults are in Settings.</p></div>
    </div>);
}

function Scatter({ apps, k, lab }: { apps: Any[]; k: 'rto' | 'rpo'; lab: string }) {
  const { A, st, select } = useAA();
  const W = 520, H = 330, L = 54, B = 40, T = 16, Rr = 16, lo = 0.25, hi = 1000;
  const lx = (v: number) => Math.log10(Math.max(lo, Math.min(hi, v)));
  const X = (v: number) => L + (W - L - Rr) * (lx(v) - lx(lo)) / (lx(hi) - lx(lo));
  const Y = (v: number) => isFinite(v) ? H - B - (H - B - T - 18) * (lx(v) - lx(lo)) / (lx(hi) - lx(lo)) : T + 4;
  const buckets: Record<string, Any> = {}, order: string[] = [];
  apps.forEach(a => {
    const r = A.resilience(a.id), need = k === 'rto' ? r.req.rto : r.req.rpo, got = k === 'rto' ? r.rto : r.rpo;
    if (need == null || got == null) return;
    const x = X(need), y = Y(Math.max(got, lo)), key = Math.round(x / 10) + ':' + Math.round(y / 10);
    if (!buckets[key]) { buckets[key] = { x, y, list: [] }; order.push(key); }
    buckets[key].list.push({ a, need, got });
  });
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} role="img" aria-label={lab + ' need against capability'}>
        <path className="zone-bad" d={`M${X(lo)} ${Y(lo)}L${X(hi)} ${Y(hi)}L${X(hi)} ${T}L${X(lo)} ${T}Z`} />
        {[0.25, 1, 4, 24, 168, 720].map(v => <Fragment key={v}>
          <line className="gl" x1={X(v)} y1={T} x2={X(v)} y2={H - B} /><line className="gl" x1={L} y1={Y(v)} x2={W - Rr} y2={Y(v)} />
          <text className="ax" x={X(v)} y={H - B + 13} textAnchor="middle">{A.hrsShort(v)}</text><text className="ax" x={L - 6} y={Y(v) + 3} textAnchor="end">{A.hrsShort(v)}</text>
        </Fragment>)}
        <line className="gl" x1={L} y1={T + 4} x2={W - Rr} y2={T + 4} strokeDasharray="2 2" /><text className="ax" x={L - 6} y={T + 7} textAnchor="end">∞</text>
        <line className="diag" x1={X(lo)} y1={Y(lo)} x2={X(hi)} y2={Y(hi)} /><line className="axl" x1={L} y1={H - B} x2={W - Rr} y2={H - B} /><line className="axl" x1={L} y1={T} x2={L} y2={H - B} />
        <text className="axt" x={(L + W - Rr) / 2} y={H - 8} textAnchor="middle">{lab} REQUIRED</text>
        <text className="axt" transform={`translate(13 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle">{lab} ACHIEVABLE</text>
        <text className="apt ax" x={X(lo) + 8} y={T + 18}>MISSES THE REQUIREMENT</text>
        {order.map(key => {
          const Q = buckets[key], n = Q.list.length, x0 = Q.x, right = x0 + n * 18 + 70 < W - Rr;
          const ids = Q.list.map((p: Any) => p.a.id), txt = ids.length > 3 ? ids.slice(0, 2).join(', ') + ' +' + (ids.length - 2) : ids.join(', ');
          const low = Q.y > H - B - 12, stack = n > 2 || low, lx2 = stack ? (right ? x0 - 6 : x0 + 6) : (right ? x0 + (n - 1) * 18 + 12 : x0 - (n - 1) * 18 - 12);
          return <Fragment key={key}>
            {Q.list.map((p: Any, i: number) => {
              const a = p.a, t = a.criticality, x = right ? x0 + i * 18 : x0 - i * 18;
              return <g key={a.id} className={'pt' + (st.sel === a.id ? ' sel' : '')} data-sel={a.id} onClick={() => select(a.id)}
                data-tip={'<b>' + A.esc(a.id + ' ' + a.name) + '</b><br>' + lab + ' need ' + A.hrs(p.need) + ', achievable ' + A.hrs(p.got)}>
                <circle className="dot" cx={x} cy={Q.y} r={8.5} style={{ fill: 'var(--t' + t.slice(1) + ')' }} /><text className="dl" x={x} y={Q.y + 3} textAnchor="middle">{t.slice(1)}</text></g>;
            })}
            <text className="plab" x={lx2} y={low ? Q.y - 11 : stack ? Q.y + 19 : Q.y + 3} textAnchor={right ? 'start' : 'end'} data-tip={A.esc(ids.join(', '))}>{txt}</text>
          </Fragment>;
        })}
        <text className="figcap" x={W - Rr} y={T + 10} textAnchor="end">{lab}</text>
      </svg>
    </div>);
}

/* sheet 06: owners, vendors and cost */
export function OwnSheet() {
  const { A } = useAA();
  const { DB } = A, m = DB.meta, C = A.costs(), SH = A.shelfware();
  const ctotal = A.sum(DB.contracts.map((c: Any) => c.annualCost || 0));
  const dec = DB.contracts.filter((c: Any) => { const k = A.contractState(c).sevKey; return k === 'due' || k === 'passed' || k === 'expired'; });
  const idle = A.sum(SH.map((s: Any) => s.idle));
  const gaps: Any[] = [];
  DB.apps.forEach((a: Any) => { if (!A.liveApp(a)) return; if (!a.businessOwner) gaps.push({ id: a.id, role: 'Business owner' }); if (!a.techOwner) gaps.push({ id: a.id, role: 'Technical owner' }); });
  DB.services.concat(DB.assets).forEach((o: Any) => { if (!o.owner) gaps.push({ id: o.id, role: 'Owner' }); });
  const OR = A.ownerRoll(), lim = A.num(m.ownerLoadLimit) || 0, maxN = Math.max(1, ...OR.map((o: Any) => o.n));
  const tot = A.c12Total(), VR = DB.vendors.map((v: Any) => ({ v, r: A.vendorRoll(v.id) })).filter((x: Any) => x.r.nodes.length || x.r.contracts.length);
  const CA = DB.apps.filter(A.appPass).map((a: Any) => ({ a, c: C.app[a.id] || { direct: 0, allocated: 0, total: 0 } }));
  const maxC = Math.max(1, ...CA.map((x: Any) => x.c.total));
  return (
    <div className="page">
      <SheetHead n="06" title="Owners, vendors and cost" lede="Who is accountable, which vendors the estate leans on, what renews when, and what each application costs to run once shared costs are allocated down the dependency chain." />
      <Tiles list={[['Run cost a month', A.moneyK(C.all), false, A.moneyK(C.all * 12) + ' a year'], ['Allocated to apps', C.all ? Math.round((C.all - C.unallocTotal) / C.all * 100) + '%' : 'n/a', false, A.moneyK(C.unallocTotal) + ' overhead'],
        ['Contract value', A.moneyK(ctotal), false, 'a year'], ['Renewal decisions', dec.length, dec.length > 0, 'due, passed or expired'], ['Idle seats', A.moneyK(idle), idle > 0, 'a month']]} />
      <div className="fig">
        <Tab n="6.1" title="Ownership gaps" cap="Records with no named owner, most critical first." />
        <SortTable k="og" rows={gaps.filter(r => A.nodePass(r.id))} rowAttrs={r => ({ id: r.id })} cols={[
          ['t', 'Carries', 'nw', r => tierIdx(A, A.inherited(r.id)), r => <TierLabel t={A.inherited(r.id)} />],
          ['id', 'Record', '', r => r.id, r => <><Mid id={r.id} /><b>{A.nameOf(r.id)}</b></>],
          ['k', 'Kind', '', r => A.kindOf(r.id), r => { const o = A.obj(r.id); return A.kindOf(r.id) === 'asset' ? o.class : A.KIND_NAME[A.kindOf(r.id)]; }],
          ['r', 'Missing', '', r => r.role, r => <span className="bad">{r.role}</span>]]} />
      </div>
      <div className="fig">
        <Tab n="6.2" title="Owner load" cap={'Named owners and how much critical work sits with each.' + (lim ? ' Limit for C1 and C2 items: ' + lim + '.' : ' Set a limit in Settings to flag concentration.')} />
        <SortTable k="ol" rows={OR} rowAttrs={null} def={{ k: 'c', d: -1 }} cols={[
          ['n', 'Owner', '', o => o.name, o => <b>{o.name}</b>],
          ['i', 'Items', '', o => o.n, o => <CellBar pct={o.n / maxN * 100}>{o.n}</CellBar>],
          ['c', 'C1 or C2', 'r', o => o.crit, o => <span className={lim && o.crit > lim ? 'bad' : ''}>{o.crit}</span>],
          ['c1', 'C1', 'r', o => o.c1, o => o.c1],
          ['l', 'Items', '', () => 0, o => <Chips ids={A.uniq(o.items.map((i: Any) => i.id))} max={10} />]]} />
      </div>
      <div className="fig">
        <Tab n="6.3" title="Vendor concentration" cap={'“Relying” counts live applications with any of the vendor\'s items in their chain. “Stop in an outage” fails everything the vendor operates for you at once (SaaS, cloud, circuits, certificates, domains, vendor-managed items and vendor or MSP services) and counts what stops. The share is of all ' + tot + ' live C1 and C2 applications; the flag is at ' + (A.num(m.vendorConcentrationPct) || 0) + '%.'} />
        <SortTable k="vc" rows={VR} rowAttrs={x => ({ id: x.v.id })} def={{ k: 's', d: -1 }} cols={[
          ['n', 'Vendor', '', x => x.v.name, x => <><Mid id={x.v.id} /><b>{x.v.name}</b><div className="mono-muted">{x.v.type || ''}</div></>],
          ['c', 'Items', 'r', x => x.r.nodes.length, x => x.r.nodes.length],
          ['a', 'Relying', 'r', x => x.r.apps.length, x => x.r.apps.length],
          ['d', 'Stop in an outage', '', x => x.r.down.length, x => x.r.operated.length ? (x.r.down.length ? <Chips ids={x.r.down.map((a: Any) => a.id)} /> : <span className="good">None</span>) : muted('Operates nothing')],
          ['s', 'Share of C1 and C2', '', x => x.r.down12, x => { const p = tot ? x.r.down12 / tot * 100 : 0; return <CellBar pct={p} cls={p >= (A.num(m.vendorConcentrationPct) || 101) ? 'hi' : ''}>{Math.round(p)}%</CellBar>; }],
          ['v', 'Contracts a year', 'r', x => x.r.annual, x => A.money(x.r.annual)]]} />
      </div>
      <div className="fig">
        <Fig n="6.4" title="Renewal calendar" cap="Contracts by end date. The open circle is the last day to give notice; the filled square is the end. Red: the notice date has passed or the contract has expired." />
        <Renewals />
      </div>
      <div className="fig">
        <Tab n="6.5" title="Cost per application" cap="Each component's monthly cost is split equally among the things that depend on it directly, passed up the chain until it reaches an application. Costs of things nothing depends on stay as overhead below." />
        <SortTable k="ca" rows={CA} rowAttrs={x => ({ id: x.a.id })} def={{ k: 'tot', d: -1 }} cols={[
          ['a', 'Application', '', x => x.a.id, x => <><Mid id={x.a.id} /><b>{x.a.name}</b></>],
          ['t', 'Tier', 'nw', x => A.TIER_ORDER.indexOf(x.a.criticality), x => <TierLabel t={x.a.criticality} />],
          ['d', 'Direct', 'r', x => x.c.direct, x => A.money(x.c.direct)],
          ['al', 'Allocated', 'r', x => x.c.allocated, x => A.money(x.c.allocated)],
          ['tot', 'Total a month', '', x => x.c.total, x => <CellBar pct={x.c.total / maxC * 100} extra="sb2">{A.money(x.c.total)}</CellBar>],
          ['y', 'A year', 'r', x => x.c.total * 12, x => A.money(x.c.total * 12)],
          ['u', 'Per user a month', 'r', x => x.a.users ? x.c.total / x.a.users : -1, x => x.a.users ? A.money(x.c.total / x.a.users, 2) : muted('n/a')]]} />
        <p className="rule-note">Overhead not allocated: {C.unalloc.length ? C.unalloc.map((u: Any, i: number) => <Fragment key={u.id}>{i ? ', ' : ''}<Lnk id={u.id} /> {A.money(u.amount)}</Fragment>) : 'none'}. Allocated {A.money(C.all - C.unallocTotal)} plus overhead {A.money(C.unallocTotal)} equals total run cost {A.money(C.all)} a month.</p>
      </div>
      <div className="fig">
        <Tab n="6.6" title="Licence and seat use" cap="Subscriptions and licences with seat counts. Idle cost is the monthly cost times the share of seats not in use." />
        <SortTable k="sh" rows={SH} rowAttrs={s => ({ id: s.id })} def={{ k: 'i', d: -1 }} cols={[
          ['id', 'Item', '', s => s.id, s => <><Mid id={s.id} /><b>{A.nameOf(s.id)}</b></>],
          ['s', 'Seats', 'r', s => s.seats, s => s.seats.toLocaleString('en-US')],
          ['u', 'In use', 'r', s => s.used, s => s.used.toLocaleString('en-US')],
          ['p', 'Use', '', s => s.pct, s => <CellBar pct={s.pct * 100} cls={s.pct < 0.8 ? 'hi' : ''}>{Math.round(s.pct * 100)}%</CellBar>],
          ['i', 'Idle a month', 'r', s => s.idle, s => <span className={s.idle >= (A.num(m.shelfwareMinMonthly) || 0) && s.unused ? 'bad' : ''}>{A.money(s.idle)}</span>]]} />
      </div>
    </div>);
}

/** renewalSVG */
function Renewals() {
  const { A, select } = useAA();
  const list = A.DB.contracts.filter((c: Any) => c.end).slice().sort((a: Any, b: Any) => a.end.localeCompare(b.end));
  if (!list.length) return <p className="mono-muted">No dated contracts.</p>;
  const W = 1080, L = 290, Rr = 120, rh = 18, top = 34, H = top + list.length * rh + 26, TODAY = A.TODAY;
  let t0 = new Date(TODAY); t0.setMonth(t0.getMonth() - 3); let t1 = new Date(TODAY); t1.setMonth(t1.getMonth() + 18);
  list.forEach((c: Any) => { const d = A.parseD(c.end); if (d > t1) { t1 = new Date(d); t1.setMonth(t1.getMonth() + 1); } if (d < t0) { t0 = new Date(d); t0.setMonth(t0.getMonth() - 1); } });
  const X = (d: Date) => L + (W - L - Rr) * ((+d - +t0) / (+t1 - +t0));
  const months: ReactNode[] = [];
  let d = new Date(t0.getFullYear(), t0.getMonth() + 1, 1);
  while (d < t1) {
    const x = X(d);
    months.push(<Fragment key={+d}><line className="gl" x1={x} y1={top - 4} x2={x} y2={top + list.length * rh} />{d.getMonth() % 3 === 0 ? <text className="ax" x={x} y={top - 8} textAnchor="middle">{A.MON[d.getMonth()].replace('.', '') + ' ' + String(d.getFullYear()).slice(2)}</text> : null}</Fragment>);
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  }
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} role="img" aria-label="Renewal calendar">
      {months}
      {list.map((c: Any, i: number) => {
        const S = A.contractState(c), yy = top + i * rh + rh / 2, xe = X(A.parseD(c.end)), xn = S.deadline ? X(A.parseD(S.deadline)) : xe;
        const bad = S.sevKey === 'passed' || S.sevKey === 'expired', due = S.sevKey === 'due';
        return (
          <g key={c.id} className="rrow" data-sel={c.id} onClick={() => select(c.id)}>
            <rect className="rhit" x={0} y={yy - rh / 2} width={W} height={rh} />
            <text className="lbl2" x={6} y={yy + 3}>{c.id + '  ' + A.trunc(c.name, 34)}</text>
            <line className={bad ? 'beyondm' : 'span'} x1={xn} y1={yy} x2={xe} y2={yy} />
            <circle className={'lastm' + (bad || due ? ' late' : '')} cx={xn} cy={yy} r={3.6} /><rect className={'due' + (S.sevKey === 'expired' ? ' late' : '')} x={xe - 3.5} y={yy - 3.5} width={7} height={7} />
            <text className="ax" x={W - Rr + 10} y={yy + 3}>{A.moneyK(c.annualCost) + (c.autoRenew ? ' · auto' : '')}</text>
          </g>);
      })}
      <line className="today" x1={X(TODAY)} y1={top - 14} x2={X(TODAY)} y2={top + list.length * rh + 4} /><text className="todayt ax" x={X(TODAY) + 4} y={top - 16}>TODAY</text>
    </svg>);
}

/* sheet 07: findings */
export function FindingsSheet() {
  const { A, st, redraw, accept, revoke, print } = useAA();
  const all = A.findings(), open = A.activeFindings();
  const F = all.filter((f: Any) => (st.facc || !f.accLive) && (!st.fsev || f.sev === st.fsev) && (!st.fcat || f.cat === st.fcat) && (!f.id || !A.node(f.id) || A.nodePass(f.id)));
  const acc = all.filter((f: Any) => f.accLive), lapsed = all.filter((f: Any) => f.acc && !f.accLive);
  const sheetName: Record<string, string> = { map: '01', register: '02', deps: '03', life: '04', res: '05', own: '06', settings: 'S', data: 'A' };
  const live: Record<string, Any> = {}; all.forEach((f: Any) => { live[f.key] = f; });
  const AR = (A.DB.acceptances || []).map((a: Any) => ({ a, f: live[a.key] || null }));
  return (
    <div className="page" style={{ maxWidth: 'none' }}>
      <SheetHead n="07" title="Findings" lede="Every check on the register, in one list, ordered by severity. Each finding is worked out from the data on the other sheets; nothing here is entered by hand. Severity follows the tier of the most critical live application the item carries. Accept a risk to take it out of the counts until its review date." />
      <Tiles list={A.SEV.map((s: string) => { const n = open.filter((f: Any) => f.sev === s).length; return [s, n, (s === 'Critical' || s === 'High') && n > 0, 'open']; })
        .concat([['Accepted', acc.length, false, lapsed.length ? lapsed.length + ' lapsed' : 'until review'], ['Total', all.length, false, '']])} />
      <div className="scn">
        {print ? null : <>
          <label>Severity <select id="fsev" className="sm" value={st.fsev} onChange={e => { st.fsev = e.target.value; redraw(); }}><option value="">All</option>{A.SEV.map((s: string) => <option key={s} value={s}>{s}</option>)}</select></label>
          <label>Area <select id="fcat" className="sm" value={st.fcat} onChange={e => { st.fcat = e.target.value; redraw(); }}><option value="">All</option>{A.CATS.map((c: string) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label className="chk"><input type="checkbox" id="facc" checked={!!st.facc} onChange={e => { st.facc = e.target.checked; redraw(); }} /> Include accepted</label>
        </>}
        <span className="mono-muted">{A.plural(F.length, 'finding')} shown</span>
      </div>
      <div className="fig">
        <Tab n="7.1" title="Findings" />
        <SortTable k="fd" rows={F} rowAttrs={f => ({ id: f.id && A.kindOf(f.id) ? f.id : null, cls: f.accLive ? 'off' : '' })} cols={[
          ['n', 'No.', 'nw', f => f.n, f => muted(f.n)],
          ['s', 'Severity', 'nw', f => A.SEV_RANK[f.sev], f => <SevTag s={f.sev} />],
          ['c', 'Area', 'nw', f => A.CATS.indexOf(f.cat), f => f.cat],
          ['i', 'Item', '', f => f.id || '~', f => f.id && A.kindOf(f.id) ? <><Mid id={f.id} />{A.trunc(A.nameOf(f.id), 30)}</> : muted(f.id || 'Register')],
          ['t', 'Finding', '', f => f.title, f => <><b>{f.title}</b>{f.detail ? <div className="evl">{f.detail}</div> : null}{f.acc && !print ? <AccLine f={f} /> : null}</>],
          ['st', 'Status', 'nw', f => f.accLive ? 2 : f.acc ? 1 : 0, f => f.accLive ? <span className="good">Accepted</span> : f.acc ? <span className="bad">Lapsed</span> : print ? 'Open' : <Btn cls="sm" onClick={() => accept(f.key)}>Accept risk</Btn>],
          ['sh', 'Sheet', 'nw', f => f.sheet, f => f.sheet ? <Go view={f.sheet}>{sheetName[f.sheet] || f.sheet}</Go> : '']]} />
      </div>
      <div className="fig">
        <Tab n="7.2" title="Accepted risks" cap="Who accepted what, why, and when it comes back for review. An acceptance whose finding no longer appears can be removed." />
        <SortTable k="ar" rows={AR} rowAttrs={r => ({ id: r.a.id && A.kindOf(r.a.id) ? r.a.id : null })} def={{ k: 'e', d: 1 }} cols={[
          ['e', 'Review by', 'nw', r => r.a.expires || '', r => <span className={r.a.expires && r.a.expires < A.isoToday() ? 'bad' : ''}>{A.fmtD(r.a.expires)}</span>],
          ['s', 'Severity', 'nw', r => A.SEV_RANK[r.a.sev] || 9, r => r.a.sev ? <SevTag s={r.a.sev} /> : ''],
          ['i', 'Item', '', r => r.a.id, r => <><Mid id={r.a.id || 'Register'} />{r.a.title || ''}</>],
          ['o', 'Accepted by', '', r => r.a.owner, r => <>{r.a.owner}<div className="mono-muted">{A.fmtD(r.a.date)}</div></>],
          ['r', 'Reason', '', r => r.a.reason, r => r.a.reason],
          ['x', 'Finding', 'nw', r => r.f ? 0 : 1, r => r.f ? muted('Still raised') : <><span className="good">Cleared</span>{print ? null : <> <Btn cls="sm" onClick={() => revoke(r.a.key)}>Remove</Btn></>}</>]]} />
      </div>
    </div>);
}
