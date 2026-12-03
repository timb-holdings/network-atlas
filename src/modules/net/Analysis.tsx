// Sheets 03 to 08 of the Network Atlas: segmentation, attack paths, credentials,
// sensor coverage, deception and findings. Every figure is worked out by the engine
// from the register; the Lovable workbench this grew from only replayed recorded runs.
import { Fragment, type ReactNode } from 'react';
import { Risk3DFig } from './Figures3D';
import { AccLine, Bar, Btn, CovTag, Fig, Page, PrivTag, Ref, Refs, SevTag, SHEET_NO, SortTable, Tab, Tiles, TrustTag, useAA, type Any } from './ui';

const muted = (t: ReactNode) => <span className="mono-muted">{t}</span>;

/** the foothold and objective pickers, shared by the path sheets */
function RoutePick() {
  const { A, st, redraw, go, print } = useAA();
  const fs = A.footholds(), os = A.objectives(), r = A.curRoute();
  if (print) return null;
  if (!fs.length || !os.length) return <p className="bad">Record at least one foothold and one objective (Register, Footholds and objectives) to work out a path.</p>;
  return <div className="scn">
    <label>Foothold <select id="pfoot" className="sm" value={r ? r.f.id : ''} onChange={e => { st.foothold = e.target.value; A.bust(); redraw(); }}>{fs.map((f: Any) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    <label>Objective <select id="pobj" className="sm" value={r ? r.o.id : ''} onChange={e => { st.objective = e.target.value; A.bust(); redraw(); }}>{os.map((o: Any) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
    {r && r.path ? <Btn cls="sm" onClick={() => { st.pin = r.path.map((s: Any) => s.host); st.layers = { ...st.layers, path: true }; go('map'); }}>Show on Fig. 1.1</Btn> : null}
  </div>;
}

/* sheet 03: segmentation */
export function SegSheet() {
  const { A, st, redraw, select, print } = useAA();
  const { DB } = A, zm = A.zoneMatrix();
  const subs = DB.subnets.slice().sort((a: Any, b: Any) => A.TRUST.indexOf(a.trust) - A.TRUST.indexOf(b.trust));
  const shadowed = DB.rules.filter((r: Any) => A.shadowOf(r.id)), allow = DB.rules.filter((r: Any) => r.action === 'allow');
  const latCross = subs.reduce((n: number, a: Any) => n + subs.filter((b: Any) => b.id !== a.id && A.TRUST.indexOf(b.trust) > A.TRUST.indexOf(a.trust) && zm[a.id][b.id].svcs.some(A.isLateral)).length, 0);
  const F = A.activeFindings().filter((f: Any) => f.cat === 'seg');
  const chk = st.chk || {}, ha = A.host(chk.a), hb = A.host(chk.b);
  const hostOpts = DB.hosts.map((h: Any) => <option key={h.id} value={h.id}>{h.id + ' ' + h.name}</option>);
  return (
    <Page n={SHEET_NO.seg} title="Segmentation" wide lede={'What each subnet can reach in the others, worked out from the firewall rules in order, then the default (' + DB.meta.defaultAction + '). Hosts in one subnet reach each other ' + (DB.meta.intraSubnet === 'deny' ? 'only where a rule allows it' : 'freely') + '. A service counts when its port is open; lateral services are the ones an attacker moves on.'}>
      <Tiles list={[['Subnets', DB.subnets.length, false], ['Firewall rules', DB.rules.length, false, allow.length + ' allow'], ['Shadowed rules', shadowed.length, shadowed.length > 0, 'never match'],
        ['Lateral crossings', latCross, latCross > 0, 'into a more trusted subnet'], ['Findings', F.length, F.some((f: Any) => f.sev === 'Critical' || f.sev === 'High'), 'open']]} />
      <div className="fig"><Fig n="3.1" title="Reach between subnets" cap="Rows reach columns. Each cell lists the services open from any host in the row to any host in the column, and the rules that open them. Shaded red: lateral services into a more trusted subnet." />
        <div className="hmwrap"><table className="t xm rmx"><thead><tr><th>From \ To</th>{subs.map((b: Any) => <th key={b.id}><Ref id={b.id} /><div className="mono-muted"><TrustTag t={b.trust} /></div></th>)}</tr></thead>
          <tbody>{subs.map((a: Any) => <tr key={a.id}><td><Ref id={a.id} /><div className="mono-muted">{a.cidr}</div></td>{subs.map((b: Any) => {
            if (a.id === b.id) return <td key={b.id} className="self">{DB.meta.intraSubnet === 'deny' ? muted('By rule only') : muted('Open within')}</td>;
            const z = zm[a.id][b.id], up = A.TRUST.indexOf(b.trust) > A.TRUST.indexOf(a.trust), lat = z.svcs.some(A.isLateral);
            return <td key={b.id} className={z.svcs.length ? (up && lat ? 'lat' : 'open') : ''}>{z.svcs.length ? <>{z.svcs.map((s: string) => <span key={s} className={A.isLateral(s) ? 'bad' : ''}>{s} </span>)}<div className="mono-muted">{(z.rules.join(', ') || 'default') + ' · ' + A.plural(z.pairs, 'pair')}</div></> : muted('Closed')}</td>;
          })}</tr>)}</tbody></table></div></div>
      <div className="fig"><Tab n="3.2" title="Firewall rules in order" cap="Hosts each side takes in, and whether an earlier rule already decides every case this one covers." />
        <table className="t"><thead><tr><th className="r">Order</th><th>Rule</th><th>Action</th><th>Source</th><th>Destination</th><th className="r">Port</th><th className="r">Hosts</th><th>Shadowed by</th><th>Findings</th></tr></thead>
          <tbody>{DB.rules.map((r: Any, i: number) => { const u = A.ruleUse(r.id), sh = A.shadowOf(r.id), f = A.findingsOf(r.id);
            return <tr key={r.id} className={'row' + (st.sel === r.id ? ' sel' : '')} data-sel={r.id} onClick={print ? undefined : () => { st.pin = null; select(r.id); }}>
              <td className="r">{i + 1}</td><td className="nw"><span className="mono-muted">{r.id}</span> {r.description}</td><td className={r.action === 'allow' ? 'warnc' : 'good'}>{r.action}</td>
              <td><Ref id={r.source} /></td><td><Ref id={r.dest} /></td><td className="r">{r.port === '*' ? 'any' : r.port}</td><td className="r nw">{u.src + ' → ' + u.dst}</td>
              <td>{sh ? <span className="bad">{sh}</span> : muted('·')}</td><td className="nw">{f.length ? <><SevTag s={f[0].sev} /> {f.length}</> : muted('·')}</td></tr>; })}
            <tr><td className="r">{DB.rules.length + 1}</td><td colSpan={8} className="mono-muted">Default: {DB.meta.defaultAction} everything else</td></tr></tbody></table></div>
      {print ? null : <div className="fig"><Tab n="3.3" title="Check a connection" cap="Pick two hosts to see, service by service, which rule decides." />
        <div className="scn"><label>From <select id="chka" className="sm" value={chk.a || ''} onChange={e => { st.chk = { ...chk, a: e.target.value }; redraw(); }}><option value="">Choose a host</option>{hostOpts}</select></label>
          <label>To <select id="chkb" className="sm" value={chk.b || ''} onChange={e => { st.chk = { ...chk, b: e.target.value }; redraw(); }}><option value="">Choose a host</option>{hostOpts}</select></label></div>
        {ha && hb ? <table className="t narrow"><thead><tr><th>Service on {hb.name}</th><th className="r">Port</th><th>Decision</th><th>Why</th></tr></thead>
          <tbody>{(hb.services || []).map((s: string) => { const p = A.portOf(s), d = A.decide(ha, hb, p);
            return <tr key={s}><td>{s}{A.isLateral(s) ? muted(' · lateral') : ''}</td><td className="r">{p == null ? muted('unknown') : p}</td><td className={d.allow ? 'warnc' : 'good'}>{d.allow ? 'Allowed' : 'Blocked'}</td><td>{d.rule ? <Ref id={d.rule} /> : d.why}</td></tr>; })}
            {(hb.services || []).length ? null : <tr><td colSpan={4} className="mono-muted">{hb.name} has no services recorded.</td></tr>}</tbody></table> : null}</div>}
      <div className="fig"><Tab n="3.4" title="Segmentation findings" /><FindingList list={F} /></div>
    </Page>);
}

function FindingList({ list }: { list: Any[] }) {
  const { A, print } = useAA();
  if (!list.length) return <p className="good">None open.</p>;
  return <table className="t"><tbody>{list.map((f: Any) => <tr key={f.key} className={f.id && A.kindOf(f.id) ? 'row' : ''} data-sel={f.id && A.kindOf(f.id) ? f.id : undefined}>
    <td className="nw"><SevTag s={f.sev} /></td><td><b>{f.title}</b><div className="mono-muted">{f.detail}</div>{print ? null : <AccLine f={f} />}</td><td className="nw mono-muted">{f.ref}</td></tr>)}</tbody></table>;
}

/* sheet 04: attack paths */
export function PathSheet() {
  const { A, print } = useAA();
  const r = A.curRoute(), all = A.routes();
  const waves: Record<number, Any[]> = {};
  if (r) Object.keys(r.sp.at).forEach(h => { const w = r.sp.at[h].wave; (waves[w] = waves[w] || []).push(A.obj(h)); });
  const objWave = r && r.reached ? r.sp.at[r.o.host].wave : Infinity;
  return (
    <Page n={SHEET_NO.paths} title="Attack paths" wide lede="How far an attacker on each foothold gets. From a host it holds, an attacker keeps every credential found there, and moves to a host it can reach on a lateral service when one of its credentials logs on there. A domain-wide credential works on any host it can reach at all. Hosts fall in waves; the path is the shortest chain to the objective.">
      <RoutePick />
      {r ? <>
        <Tiles list={[['Path', r.reached ? A.plural(r.hops, 'hop') : 'None', r.reached, r.reached ? 'to ' + A.trunc(r.o.name, 24) : 'objective not reached'],
          ['Hosts taken', r.taken - 1, r.taken > 1, 'of ' + A.DB.hosts.length + ' in all'], ['First tripwire', r.tripwire == null ? 'None' : 'hop ' + r.tripwire, r.tripwire == null || (r.reached && r.tripwire >= r.hops), r.touched.length + ' decoys, ' + r.honey.length + ' honey credentials met'],
          ['Avoiding decoys', r.cleanHops == null ? 'Blocked' : A.plural(r.cleanHops, 'hop'), r.cleanHops != null, 'path length with every decoy removed'],
          ['Chokepoints', r.choke.filter((c: Any) => c.cut).length, false, 'hosts on every path']]} />
        <div className="fig"><Fig n="4.1" title={r.reached ? 'The path, step by step' : 'Where the attacker stops'} cap={r.reached ? 'Each step names the host it came from, the service it used and the credential, and where that credential was found.' : 'No chain of reachable hosts and usable credentials leads to the objective. Table 4.3 shows how far the attacker does get.'} />
          {r.reached ? <ol className="steps">{r.path.map((s: Any, i: number) => { const h = A.obj(s.host), last = i === r.path.length - 1;
            return <li key={s.host} className={i === 0 ? 'start' : last ? 'obj' : ''}><span className="hopn">{i === 0 ? 'F' : i}</span>
              <div><b><Ref id={s.host} /></b> <span className="mono-muted">{[h.address, A.nameOf(h.subnet), h.kind].filter(Boolean).join(' · ')}</span>
                <div>{i === 0 ? r.f.name + (r.f.access ? ' gives ' + r.f.access.toLowerCase() + ' access.' : '.') : <>From <Ref id={s.from} /> on {s.via.svc}{s.via.port != null ? ' (' + s.via.port + ')' : ''}{s.via.rule ? <>, allowed by <Ref id={s.via.rule} /></> : ', ' + s.via.why}, using <Ref id={s.cred} /><PrivNote id={s.cred} />{r.sp.creds[s.cred] ? <>, found on <Ref id={r.sp.creds[s.cred].from} /></> : null}.</>}</div>
                <div className="mono-muted">{A.holdingsOn(s.host).length ? 'Credentials here: ' + A.holdingsOn(s.host).map((x: Any) => A.nameOf(x.principal)).join(', ') : 'No credentials recorded here'}{' · coverage '}{A.covLevel(s.host)}</div></div></li>; })}</ol>
            : <p className="bad">{r.f.name} does not reach {r.o.name}.</p>}</div>
        <div className="fig"><Tab n="4.2" title="Chokepoints" cap="Each host on the path, taken away in turn: does the attacker still get there?" />
          <table className="t narrow"><thead><tr><th>Host</th><th>Without it</th><th>Coverage</th></tr></thead>
            <tbody>{r.choke.map((c: Any) => <tr key={c.host} className="row" data-sel={c.host}><td><Ref id={c.host} /></td><td className={c.cut ? 'bad' : ''}>{c.cut ? 'No path: every route goes through it' : c.longer > 0 ? 'Path ' + A.plural(c.longer, 'hop') + ' longer' : 'Another path as short'}</td><td><CovTag id={c.host} /></td></tr>)}
              {r.choke.length ? null : <tr><td colSpan={3} className="mono-muted">{r.reached ? 'The objective is one hop from the foothold.' : 'No path.'}</td></tr>}</tbody></table></div>
        <div className="fig"><Tab n="4.3" title="How far it spreads" cap="Hosts taken in each wave from the foothold. Crown hosts and decoys are counted apart." />
          <table className="t narrow"><thead><tr><th className="r">Wave</th><th className="r">Hosts</th><th className="r">Crown</th><th className="r">Decoys</th><th>Hosts</th></tr></thead>
            <tbody>{Object.keys(waves).map(Number).sort((a, b) => a - b).map(w => { const l = waves[w];
              return <tr key={w} className={w === objWave ? 'hot' : ''}><td className="r">{w === 0 ? 'F' : w}</td><td className="r">{l.length}</td><td className="r">{l.filter(A.isCrown).length}</td><td className="r">{l.filter(A.isDecoy).length}</td>
                <td>{l.slice(0, 10).map((h: Any, i: number) => <Fragment key={h.id}>{i ? ', ' : ''}<Ref id={h.id} /></Fragment>)}{l.length > 10 ? muted(' and ' + (l.length - 10) + ' more') : null}</td></tr>; })}</tbody></table></div>
      </> : null}
      <div className="fig"><Tab n="4.4" title="Every foothold against every objective" />
        <SortTable k="routes" cols={[
          ['f', 'Foothold', '', x => x.f.name, x => <Ref id={x.f.id} />], ['o', 'Objective', '', x => x.o.name, x => <Ref id={x.o.id} />],
          ['h', 'Hops', 'r', x => x.reached ? x.hops : 99, x => x.reached ? x.hops : <span className="good">Not reached</span>],
          ['c', 'Avoiding decoys', 'r', x => x.cleanHops ?? 99, x => x.cleanHops ?? muted('Blocked')], ['t', 'First tripwire', 'r', x => x.tripwire ?? 99, x => x.tripwire == null ? <span className="bad">None</span> : 'hop ' + x.tripwire],
          ['n', 'Hosts taken', 'r', x => x.taken, x => x.taken - 1]]} rows={all} rowAttrs={x => ({ id: x.o.id })} />
        {print || all.length ? null : <p className="mono-muted">No footholds or objectives yet.</p>}</div>
      <Risk3DFig />
    </Page>);
}
function PrivNote({ id }: { id: string }) { const { A } = useAA(); const p = A.obj(id); return p ? <span className="mono-muted"> ({A.PRIV_NAME[p.privilege] || p.privilege}{p.honey ? ', honey' : ''})</span> : null; }

/* sheet 05: credentials */
export function CredSheet() {
  const { A } = useAA();
  const { DB } = A, exp = A.exposed();
  const priv = DB.holdings.filter((h: Any) => { const p = A.obj(h.principal), host = A.host(h.host); return p && host && !p.honey && !A.isDecoy(host) && (p.privilege === 'domain-admin' || p.privilege === 'local-admin'); });
  const out0 = priv.filter((h: Any) => A.domainWide(h.principal) && A.tierOf(A.host(h.host)) > 0);
  const deleg = DB.sessions.filter((s: Any) => s.delegation);
  const F = A.activeFindings().filter((f: Any) => f.cat === 'cred');
  return (
    <Page n={SHEET_NO.creds} title="Credentials" wide lede="Who logs on where, and what an attacker who takes a host would pick up there. Tier 0 credentials (domain-wide) belong only on tier 0 hosts: directory, database and restricted networks. A credential on a host a foothold can take is a credential the attacker has.">
      <Tiles list={[['Principals', DB.principals.length, false, DB.principals.filter((p: Any) => p.honey).length + ' honey'], ['Holdings', DB.holdings.length, false],
        ['Privileged holdings', priv.length, false, 'domain or local admin'], ['Tier 0 outside tier 0', out0.length, out0.length > 0], ['Delegation policies', deleg.length, deleg.length > 0]]} />
      <div className="fig"><Tab n="5.1" title="Privileged credentials and where they sit" cap="Every domain or local admin credential, the tier of the host that holds it, and how soon a foothold reaches that host." />
        <SortTable k="cred1" cols={[
          ['p', 'Principal', '', h => A.nameOf(h.principal), h => <Ref id={h.principal} />], ['pv', 'Privilege', '', h => A.PRIVS.indexOf(A.obj(h.principal).privilege), h => <PrivTag p={A.obj(h.principal).privilege} />],
          ['h', 'Host', '', h => A.nameOf(h.host), h => <Ref id={h.host} />], ['t', 'Host tier', 'r', h => A.tierOf(A.host(h.host)), h => <span className={A.domainWide(h.principal) && A.tierOf(A.host(h.host)) > 0 ? 'bad' : ''}>{A.tierOf(A.host(h.host))}</span>],
          ['s', 'How it is held', '', h => h.storage || '', h => h.storage], ['x', 'Foothold reaches', 'r', h => exp[h.host] ?? 99, h => exp[h.host] == null ? muted('·') : <span className="bad">hop {exp[h.host]}</span>]]}
          rows={priv} rowAttrs={h => ({ id: h.host })} def={{ k: 't', d: -1 }} /></div>
      <div className="fig"><Tab n="5.2" title="Principals" cap="How widely each is held, and on how many hosts a foothold can take." />
        <SortTable k="cred2" cols={[
          ['p', 'Principal', '', p => p.name, p => <Ref id={p.id} />], ['k', 'Kind', '', p => p.kind, p => p.kind + (p.honey ? ' · honey' : '')], ['pv', 'Privilege', '', p => A.PRIVS.indexOf(p.privilege), p => <PrivTag p={p.privilege} />],
          ['n', 'Held on', 'r', p => A.holdingsOf(p.id).length, p => A.holdingsOf(p.id).length], ['x', 'Within reach', 'r', p => A.holdingsOf(p.id).filter((h: Any) => exp[h.host] != null).length, p => A.holdingsOf(p.id).filter((h: Any) => exp[h.host] != null).length],
          ['w', 'Spread', '', p => A.holdingsOf(p.id).length, p => <Bar pct={100 * A.holdingsOf(p.id).length / Math.max(1, ...DB.principals.map((q: Any) => A.holdingsOf(q.id).length))} cls={p.privilege === 'domain-admin' ? 'hi' : ''} />]]}
          rows={DB.principals} rowAttrs={p => ({ id: p.id })} def={{ k: 'pv', d: -1 }} /></div>
      <div className="fig"><Tab n="5.3" title="Session policies" />
        <SortTable k="cred3" cols={[['n', 'Policy', '', s => s.name, s => <Ref id={s.id} />], ['p', 'Principals', '', s => s.principals.length, s => <Refs ids={s.principals} />], ['h', 'Hosts', 'r', s => s.hosts.length, s => s.hosts.length],
          ['m', 'Minutes', 'r', s => +s.durationMinutes || 0, s => s.durationMinutes], ['d', 'Delegation', '', s => s.delegation ? 1 : 0, s => s.delegation ? <span className="warnc">Allowed</span> : 'No']]} rows={DB.sessions} rowAttrs={s => ({ id: s.id })} /></div>
      <div className="fig"><Tab n="5.4" title="Credential findings" /><FindingList list={F} /></div>
    </Page>);
}

/* sheet 06: sensor coverage */
export function CoverageSheet() {
  const { A, st, redraw, openForm, print } = useAA();
  const { DB } = A, cv = A.coverage(), r = A.curRoute();
  const rows = DB.placements.map((p: Any) => ({ p, c: A.coverage(p.id) }));
  const F = A.activeFindings().filter((f: Any) => f.cat === 'cov');
  const bySub = DB.subnets.map((s: Any) => { const hs = A.hostsIn(s.id).filter((h: Any) => !A.isDecoy(h)); return { s, n: hs.length, hi: hs.filter((h: Any) => cv.hosts[h.id].level === 'high').length, pa: hs.filter((h: Any) => cv.hosts[h.id].level === 'partial').length }; });
  const gaps = DB.hosts.filter((h: Any) => !A.isDecoy(h) && cv.hosts[h.id].level === 'none' && (A.isCrown(h) || cv.path.indexOf(h.id) >= 0));
  return (
    <Page n={SHEET_NO.coverage} title="Sensor coverage" wide lede="Which hosts a sensor would see an attacker on. An endpoint or identity sensor watches a host closely; a network sensor on its subnet sees part of what happens. Decoys are left out of the counts: they are watched by design.">
      {print ? null : <div className="scn">{DB.placements.length ? <label>Placement <select id="cplace" className="sm" value={cv.pl ? cv.pl.id : ''} onChange={e => { st.placement = e.target.value; A.bust(); redraw(); }}>{DB.placements.map((p: Any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label> : null}
        {cv.pl ? <Btn cls="sm" onClick={() => openForm('placement', cv.pl.id)}>Edit placement</Btn> : null}<Btn cls="sm" onClick={() => openForm('placement', null)}>+ Placement</Btn></div>}
      {cv.pl ? <>
        <Tiles list={[['Hosts covered', cv.pct + '%', cv.pct < (+DB.meta.coverageTarget || 0), cv.monitored + ' of ' + cv.total + ', target ' + DB.meta.coverageTarget + '%'], ['Watched closely', cv.high, false, 'endpoint or identity'],
          ['Crown hosts covered', cv.crownMon + ' of ' + cv.crown, cv.crownMon < cv.crown], ['Path hosts covered', cv.path.length ? cv.pathMon + ' of ' + cv.path.length : 'No path', !!cv.path.length && cv.pathMon < cv.path.length],
          ['First detection', cv.firstHop == null ? (cv.path.length ? 'Never' : 'No path') : cv.firstHop === 0 ? 'At the foothold' : 'Hop ' + cv.firstHop, cv.path.length > 0 && cv.firstHop == null, r ? A.trunc(r.f.name, 28) : '']]} />
        <div className="fig"><Tab n="6.1" title="Placements compared" cap="The same network and path under each recorded placement." />
          <table className="t"><thead><tr><th>Placement</th><th className="r">Covered</th><th className="r">Closely</th><th className="r">Crown</th><th className="r">Path</th><th>First detection</th><th style={{ width: '22%' }}></th></tr></thead>
            <tbody>{rows.map((x: Any) => <tr key={x.p.id} className={'row' + (x.p.id === cv.pl.id ? ' sel' : '')} onClick={print ? undefined : () => { st.placement = x.p.id; A.bust(); redraw(); }}>
              <td><span className="mono-muted">{x.p.id}</span> {x.p.name}</td><td className="r">{x.c.pct}%</td><td className="r">{x.c.high}</td><td className="r">{x.c.crownMon + '/' + x.c.crown}</td><td className="r">{x.c.path.length ? x.c.pathMon + '/' + x.c.path.length : '·'}</td>
              <td className={x.c.path.length && x.c.firstHop == null ? 'bad' : ''}>{x.c.firstHop == null ? (x.c.path.length ? 'Never' : '·') : x.c.firstHop === 0 ? 'At the foothold' : 'Hop ' + x.c.firstHop}</td><td><Bar pct={x.c.pct} /></td></tr>)}</tbody></table></div>
        <div className="fig"><Tab n="6.2" title="Coverage by subnet" />
          <table className="t"><thead><tr><th>Subnet</th><th className="r">Hosts</th><th className="r">Closely</th><th className="r">Partly</th><th className="r">None</th><th style={{ width: '30%' }}></th></tr></thead>
            <tbody>{bySub.map((x: Any) => <tr key={x.s.id} className="row" data-sel={x.s.id}><td><Ref id={x.s.id} /></td><td className="r">{x.n}</td><td className="r">{x.hi}</td><td className="r">{x.pa}</td><td className={'r' + (x.n - x.hi - x.pa ? ' bad' : '')}>{x.n - x.hi - x.pa}</td>
              <td><div className="sb"><i style={{ width: (x.n ? 100 * (x.hi + x.pa) / x.n : 0) + '%' }} /><span>{x.n ? Math.round(100 * (x.hi + x.pa) / x.n) + '%' : '·'}</span></div></td></tr>)}</tbody></table></div>
        <div className="fig"><Tab n="6.3" title="Crown and path hosts with no sensor" />
          {gaps.length ? <table className="t narrow"><tbody>{gaps.map((h: Any) => <tr key={h.id} className="row" data-sel={h.id}><td><Ref id={h.id} /></td><td>{[A.isCrown(h) ? 'crown host' : '', cv.path.indexOf(h.id) >= 0 ? 'hop ' + cv.path.indexOf(h.id) + ' on the path' : ''].filter(Boolean).join(', ')}</td><td><Ref id={h.subnet} /></td></tr>)}</tbody></table>
            : <p className="good">Every crown host and every host on the path carries a sensor.</p>}</div>
        <div className="fig"><Tab n="6.4" title="What each sensor watches" />
          <table className="t"><thead><tr><th>Sensor</th><th>Kind</th><th>Hosts</th><th>Subnets</th></tr></thead>
            <tbody>{cv.pl.assignments.map((a: Any, i: number) => <tr key={i}><td><Ref id={a.sensor} /></td><td>{(A.obj(a.sensor) || {}).kind}</td><td><Refs ids={a.hosts} max={8} /></td><td><Refs ids={a.subnets} /></td></tr>)}</tbody></table></div>
      </> : <p className="bad">No sensor placement is recorded. Add sensors in the register, then a placement here.</p>}
      <div className="fig"><Tab n="6.5" title="Coverage findings" /><FindingList list={F} /></div>
    </Page>);
}

/* sheet 07: deception */
export function DeceptionSheet() {
  const { A } = useAA();
  const { DB } = A, exp = A.exposed(), routes = A.routes();
  const decoys = DB.hosts.filter(A.isDecoy), honey = DB.principals.filter((p: Any) => p.honey);
  const before = routes.filter((r: Any) => r.tripwire != null && (!r.reached || r.tripwire < r.hops));
  const F = A.activeFindings().filter((f: Any) => f.cat === 'dec');
  return (
    <Page n={SHEET_NO.deception} title="Deception" wide lede="Decoy hosts and honey credentials, and whether an attacker meets them before the objective. A tripwire only helps if it sits nearer the foothold than the thing worth protecting.">
      <Tiles list={[['Decoys', decoys.length, false], ['Honey credentials', honey.length, false], ['Paths tripped first', before.length + ' of ' + routes.length, routes.length > 0 && before.length < routes.length, 'tripwire before the objective'],
        ['Decoys no foothold reaches', decoys.filter((h: Any) => exp[h.id] == null).length, false]]} />
      <div className="fig"><Tab n="7.1" title="Decoys" />
        <SortTable k="dec1" cols={[['h', 'Decoy', '', h => h.name, h => <Ref id={h.id} />], ['t', 'Technique', '', h => h.technique || '', h => h.technique || muted('Not recorded')], ['s', 'Subnet', '', h => A.nameOf(h.subnet), h => <Ref id={h.subnet} />],
          ['v', 'Services', '', h => (h.services || []).join(' '), h => (h.services || []).join(', ')], ['c', 'Credentials planted', '', h => A.holdingsOn(h.id).length, h => <Refs ids={A.holdingsOn(h.id).map((x: Any) => x.principal)} />],
          ['x', 'Foothold reaches', 'r', h => exp[h.id] ?? 99, h => exp[h.id] == null ? <span className="bad">Never</span> : 'hop ' + exp[h.id]]]} rows={decoys} rowAttrs={h => ({ id: h.id })} />
        {decoys.length ? null : <p className="mono-muted">No decoy hosts yet. Add a host of kind decoy.</p>}</div>
      <div className="fig"><Tab n="7.2" title="Each path and its tripwires" />
        <table className="t"><thead><tr><th>Foothold</th><th>Objective</th><th className="r">Objective at</th><th className="r">First tripwire</th><th>Met on the way</th><th>Verdict</th></tr></thead>
          <tbody>{routes.map((r: Any) => <tr key={r.f.id + r.o.id}><td><Ref id={r.f.id} /></td><td><Ref id={r.o.id} /></td><td className="r">{r.reached ? 'hop ' + r.hops : muted('not reached')}</td><td className="r">{r.tripwire == null ? '·' : 'hop ' + r.tripwire}</td>
            <td>{r.touched.map((t: Any, i: number) => <Fragment key={t.host}>{i ? ', ' : ''}<Ref id={t.host} /> <span className="mono-muted">hop {t.wave}</span></Fragment>)}{r.honey.map((t: Any) => <Fragment key={t.principal}>{r.touched.length ? ', ' : ''}<Ref id={t.principal} /> <span className="mono-muted">hop {t.wave}</span></Fragment>)}{r.touched.length || r.honey.length ? null : muted('Nothing')}</td>
            <td className={r.reached && (r.tripwire == null || r.tripwire >= r.hops) ? 'bad' : 'good'}>{!r.reached ? 'Objective not reached' : r.tripwire == null ? 'No tripwire on the way' : r.tripwire < r.hops ? 'Tripwire before the objective' : 'Tripwire no earlier than the objective'}</td></tr>)}
            {routes.length ? null : <tr><td colSpan={6} className="mono-muted">No footholds or objectives yet.</td></tr>}</tbody></table></div>
      <div className="fig"><Tab n="7.3" title="Honey credentials" />
        <SortTable k="dec3" cols={[['p', 'Principal', '', p => p.name, p => <Ref id={p.id} />], ['h', 'Planted on', '', p => A.holdingsOf(p.id).length, p => <Refs ids={A.holdingsOf(p.id).map((x: Any) => x.host)} />],
          ['x', 'Collected at', 'r', p => Math.min(99, ...A.holdingsOf(p.id).map((x: Any) => exp[x.host] ?? 99)), p => { const w = Math.min(99, ...A.holdingsOf(p.id).map((x: Any) => exp[x.host] ?? 99)); return w === 99 ? <span className="bad">Never</span> : 'hop ' + w; }]]}
          rows={honey} rowAttrs={p => ({ id: p.id })} />
        {honey.length ? null : <p className="mono-muted">No honey credentials yet. Tick Honey credential on a principal.</p>}</div>
      <div className="fig"><Tab n="7.4" title="Deception findings" /><FindingList list={F} /></div>
    </Page>);
}

/* sheet 08: findings */
export function FindingsSheet() {
  const { A, st, redraw, go, revoke, accept, print } = useAA();
  const all = A.findings(), open = A.activeFindings();
  const F = all.filter((f: Any) => (st.facc || !f.accLive) && (!st.fsev || f.sev === st.fsev) && (!st.fcat || f.cat === st.fcat));
  const acc = all.filter((f: Any) => f.accLive), lapsed = all.filter((f: Any) => f.acc && !f.accLive);
  const sheetNo: Record<string, string> = { seg: '03', paths: '04', creds: '05', coverage: '06', deception: '07' };
  const live: Record<string, Any> = {}; all.forEach((f: Any) => { live[f.key] = f; });
  const AR = (A.DB.acceptances || []).map((a: Any) => ({ a, f: live[a.key] || null }));
  const item = (f: Any) => f.id && A.kindOf(f.id) ? <><span className="mono-muted">{f.id}</span> {A.trunc(A.label(f.id), 34)}</> : f.id && f.id !== 'meta' ? <span className="mono-muted">{String(f.id).split(/[>:]/).filter((x: string) => A.kindOf(x)).map((x: string) => A.nameOf(x)).join(' → ') || f.id}</span> : muted('Register');
  return (
    <Page n={SHEET_NO.findings} title="Findings" wide lede="Every check on the network in one list, by severity. Nothing here is entered by hand: each finding is worked out from the other sheets. Accept a risk to take it out of the counts until its review date. Track a finding elsewhere by its NET reference, which stays the same across revisions.">
      <Tiles list={A.SEV.map((s: string) => { const n = open.filter((f: Any) => f.sev === s).length; return [s, n, (s === 'Critical' || s === 'High') && n > 0, 'open']; })
        .concat([['Accepted', acc.length, false, lapsed.length ? lapsed.length + ' lapsed' : 'until review'], ['Total', all.length, false, '']])} />
      {print ? null : <div className="scn">
        <label>Severity <select id="fsev" className="sm" value={st.fsev} onChange={e => { st.fsev = e.target.value; redraw(); }}><option value="">All</option>{A.SEV.map((s: string) => <option key={s} value={s}>{s}</option>)}</select></label>
        <label>Area <select id="fcat" className="sm" value={st.fcat} onChange={e => { st.fcat = e.target.value; redraw(); }}><option value="">All</option>{A.CATS.map((c: string) => <option key={c} value={c}>{A.CAT_NAME[c]}</option>)}</select></label>
        <label className="chk"><input type="checkbox" id="facc" checked={!!st.facc} onChange={e => { st.facc = e.target.checked; redraw(); }} /> Include accepted</label>
        <span className="mono-muted">{A.plural(F.length, 'finding')} shown</span></div>}
      <div className="fig"><Tab n="8.1" title="Findings" />
        <SortTable k="fd" cols={[
          ['n', 'No.', 'nw', f => f.n, f => <><span className="mono-muted">{f.n}</span><div className="mono-muted" data-tip="Stable reference: the same check on the same record keeps it across revisions.">{f.ref}</div></>],
          ['s', 'Severity', 'nw', f => A.SEV_RANK[f.sev], f => <SevTag s={f.sev} />], ['c', 'Area', 'nw', f => A.CATS.indexOf(f.cat), f => A.CAT_NAME[f.cat]],
          ['i', 'Item', '', f => f.id || '~', item],
          ['t', 'Finding', '', f => f.title, f => <><b>{f.title}</b>{f.detail ? <div className="evl">{f.detail}</div> : null}{f.acc && !print ? <AccLine f={f} /> : null}</>],
          ['st', 'Status', 'nw', f => f.accLive ? 2 : f.acc ? 1 : 0, f => f.accLive ? <span className="good">Accepted</span> : f.acc ? <span className="bad">Lapsed</span> : print ? '' : <Btn cls="sm" onClick={() => accept(f.key)}>Accept risk</Btn>],
          ['sh', 'Sheet', 'nw', f => f.sheet, f => <a className="lnk" href={'#' + f.sheet} onClick={e => { e.preventDefault(); e.stopPropagation(); go(f.sheet); }}>{sheetNo[f.sheet] || f.sheet}</a>]]}
          rows={F} rowAttrs={f => ({ id: f.id && A.kindOf(f.id) ? f.id : null, cls: f.accLive ? 'off' : '' })} /></div>
      <div className="fig"><Tab n="8.2" title="Accepted risks" cap="Who accepted what, why, and when it comes back for review. An acceptance whose finding no longer appears can be removed." />
        <SortTable k="ar" cols={[
          ['e', 'Review by', 'nw', x => x.a.expires || '', x => <span className={x.a.expires && x.a.expires < A.isoToday() ? 'bad' : ''}>{A.fmtD(x.a.expires)}</span>],
          ['s', 'Severity', 'nw', x => A.SEV_RANK[x.a.sev] ?? 9, x => x.a.sev ? <SevTag s={x.a.sev} /> : ''], ['i', 'Item', '', x => x.a.id, x => <><span className="mono-muted">{x.a.id || 'Register'}</span> {x.a.title || ''}</>],
          ['o', 'Accepted by', '', x => x.a.owner, x => <>{x.a.owner}<div className="mono-muted">{A.fmtD(x.a.date)}</div></>], ['r', 'Reason', '', x => x.a.reason, x => x.a.reason],
          ['x', 'Finding', 'nw', x => x.f ? 0 : 1, x => x.f ? muted('Still raised') : <><span className="good">Cleared</span> {print ? null : <Btn cls="sm" onClick={() => revoke(x.a.key)}>Remove</Btn>}</>]]}
          rows={AR} rowAttrs={x => ({ id: x.a.id && A.kindOf(x.a.id) ? x.a.id : null })} def={{ k: 'e', d: 1 }} /></div>
    </Page>);
}
