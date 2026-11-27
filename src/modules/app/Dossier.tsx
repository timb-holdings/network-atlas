// The file for whatever is selected (web/js/04-dossier.js), in React.
import { Fragment, type ReactNode } from 'react';
import { AccLine, Btn, Go, IdList, Kv, Lnk, LnkL, NotAssigned, Pill, Sec, SevTag, StateTag, TierLabel, useAA, type Any } from './ui';

export function Dossier() {
  const { A, st } = useAA();
  if (!A.kindOf(st.sel)) return <EmptyDossier />;
  return <DossierBody id={st.sel} />;
}

function EmptyDossier() {
  const { A } = useAA();
  const K = A.kpiData();
  return (
    <div className="empty"><h3>Select anything on the sheet</h3>
      <p>The file for it opens here: what it depends on, what depends on it, what happens if it fails, and its findings.</p>
      <ol>
        <li>Start on <Go view="deps">Sheet 03</Go> for the components whose failure alone stops a C1 or C2 application.</li>
        <li><Go view="res">Sheet 05</Go> compares each application's RTO and RPO with what its components can deliver.</li>
        <li>Use <b>+ Add</b> to put applications, services, assets, vendors or contracts on the map, or <b>Import CSV</b> to load a client's inventory.</li>
      </ol>
      <p className="rule-note">{A.plural(K.F.length, 'open finding') + (K.acc ? ', ' + K.acc + ' accepted' : '') + ' on this register. ' + (A.DB.meta.note || '')}</p>
    </div>);
}

function Head({ id, kindText, pills }: { id: string; kindText: string; pills: ReactNode[] }) {
  const { A, openForm, print, spine, openSpine } = useAA();
  const sp = spine(id);
  return (
    <div className="hd">
      <div className="kind"><span>{kindText} · {id}</span><span>
        {print ? null : <>{sp ? <Btn cls="sm" tip="Open the record this maps to in the spine" onClick={() => openSpine(sp)}>Spine</Btn> : null}{' '}
          <Btn cls="sm" onClick={() => openForm(A.kindOf(id), id)}>Edit</Btn></>}
      </span></div>
      <h3>{A.anyObj(id).name}</h3>
      <div className="pills">{pills.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</div>
    </div>);
}

function FindingsBlock({ id }: { id: string }) {
  const { A, print } = useAA();
  const f = A.findings().filter((x: Any) => x.id === id);
  if (!f.length) return null;
  return <>{f.map((x: Any) => (
    <div key={x.key} className={'fnd' + (x.accLive ? ' accd' : '')}><SevTag s={x.sev} /> <b>{x.title}</b>{x.detail ? <div className="evl">{x.detail}</div> : null}{print ? null : <AccLine f={x} />}</div>))}</>;
}

function BlastBlock({ id }: { id: string }) {
  const { A, fail, print } = useAA();
  const b = A.blast(id);
  if (!b.n) return <p className="mono-muted">No live application stops if this fails alone{A.graph().parents[id].length ? ' (redundancy absorbs it, or only non-live work relies on it).' : '.'}</p>;
  return <>
    <p>{A.plural(b.n, 'live application')} stop{b.n === 1 ? 's' : ''}, weighted impact <b>{b.weight}</b>{b.users ? ', ' + b.users.toLocaleString('en-US') + ' users' : ''}.</p>
    <IdList ids={b.apps.map((a: Any) => a.id)} />
    {print ? null : <p style={{ marginTop: 4 }}><a className="lnk" data-fail={id} onClick={e => { e.preventDefault(); fail(id); }}>Run as a failure scenario on Sheet 03</a></p>}
  </>;
}

function CostLine({ id }: { id: string }) {
  const { A } = useAA();
  const C = A.costs(), o = A.obj(id), n = A.node(id);
  if (n.kind === 'app') {
    const c = C.app[id] || { direct: 0, allocated: 0, total: 0 };
    return <Kv rows={[['Direct', A.money(c.direct) + ' a month'], ['Allocated', A.money(c.allocated) + ' a month'], ['Total', <><b>{A.money(c.total)}</b> a month, {A.money(c.total * 12)} a year</>]]} />;
  }
  if (!o.monthlyCost && !C.total[id]) return null;
  const p = A.graph().parents[id];
  return <Kv rows={[['Own cost', A.money(o.monthlyCost) + ' a month'], ['Passed on', A.money(C.total[id]) + ' a month' + (p.length ? ', split across ' + A.plural(p.length, 'dependant') : ', not allocated (nothing depends on it)')]]} />;
}

function RecoveryBlock({ id }: { id: string }) {
  const { A } = useAA();
  const R = A.resilience(id);
  const row = (lbl: string, need: number, got: number | null, bind: string | null, gap: boolean) => {
    const max = Math.max(need || 0, got != null && isFinite(got) ? got : 0, 1) * 1.15, pn = need != null ? Math.min(100, need / max * 100) : null;
    const pg = got == null ? 0 : isFinite(got) ? Math.min(100, got / max * 100) : 100;
    return (
      <div className="recrow"><div className="rl">{lbl}</div>
        <div className="rb big"><i className={gap ? 'hi' : ''} style={{ width: pg + '%' }} />{pn != null ? <b style={{ left: pn + '%' }} data-tip={'Requirement ' + A.esc(A.hrs(need))} /> : null}</div>
        <div className="rv">{A.hrs(need)} need · <span className={gap ? 'bad' : 'good'}>{got == null ? 'n/a' : A.hrs(got)}</span>{bind ? <> · bound by <Lnk id={bind} /></> : null}</div>
      </div>);
  };
  const drName = R.dr == null ? 'n/a' : A.DR.filter((x: string) => A.DR_RANK[x] === R.dr)[0];
  return <>
    {row('RTO', R.req.rto, R.rto, R.rtoBind, R.rtoGap)}
    {row('RPO', R.req.rpo, R.rpo, R.rpoBind, R.rpoGap)}
    <p className="rule-note">Need from {R.req.rtoSet || R.req.rpoSet ? 'the application record' + (R.req.rtoSet && R.req.rpoSet ? '' : ' and its tier') : 'its tier'}. Achievable is the slowest recovery among components whose failure alone stops it{R.assumed.length ? '; ' + R.assumed.join(', ') + ' uses assumed figures' : ''}. DR: {drName}{R.dr != null && R.drGap ? <> <span className="bad">below {A.tierOf(A.obj(id).criticality).dr} policy</span></> : null}.</p>
  </>;
}

const owner = (v: string) => v ? v : <NotAssigned />;

/** dossierHTML */
export function DossierBody({ id }: { id: string }) {
  const { A } = useAA();
  const k = A.kindOf(id), o = A.anyObj(id), G = A.graph();
  const body: ReactNode[] = [];
  if (k === 'app') {
    const R = A.resilience(id);
    body.push(<Head key="h" id={id} kindText="Application" pills={[<TierLabel t={o.criticality} />, <Pill>{o.status}</Pill>, <Pill>{o.hosting || 'Hosting not set'}</Pill>,
      o.disposition ? <Pill>{o.disposition}</Pill> : null, R.rtoGap || R.rpoGap ? <Pill cls="warn">Recovery gap</Pill> : null]} />);
    if (o.description) body.push(<section key="d"><p>{o.description}</p></section>);
    body.push(<Sec key="1" title="Ownership" n="1"><Kv rows={[['Unit', o.unit || ''], ['Business owner', owner(o.businessOwner)], ['Technical owner', owner(o.techOwner)],
      ['Vendor', o.vendor ? <LnkL id={o.vendor} /> : ''], ['Contract', o.contract ? <LnkL id={o.contract} /> : ''], ['Users', o.users ? o.users.toLocaleString('en-US') : '']]} /></Sec>);
    body.push(<Sec key="2" title="Recovery: need and capability" n="2"><RecoveryBlock id={id} /></Sec>);
    body.push(<Sec key="3" title="Depends on" n="3"><IdList ids={G.deps[id]} /><p className="rule-note">{A.plural(Object.keys(A.closure(id)).length, 'component')} in the full chain; {A.plural(A.impacting(id).length, 'would stop it')} on its own.</p></Sec>);
    if (G.parents[id].length) body.push(<Sec key="4" title="Applications that depend on it" n="4"><IdList ids={G.parents[id]} /></Sec>);
    body.push(<Sec key="5" title="If it fails" n="5"><BlastBlock id={id} /></Sec>);
    const cl = <CostLine id={id} />;
    body.push(<Sec key="6" title="Cost" n="6">{cl}</Sec>);
  } else if (k === 'svc') {
    body.push(<Head key="h" id={id} kindText="Shared service" pills={[<TierLabel t={A.inherited(id)} />, <Pill>{o.category || ''}</Pill>, <Pill>{o.role}</Pill>, <Pill>{o.provider || ''}</Pill>,
      o.depMode === 'any' ? <Pill cls="ok">Any of {G.deps[id].length}</Pill> : null]} />);
    if (o.notes) body.push(<section key="n"><p>{o.notes}</p></section>);
    body.push(<Sec key="1" title="Ownership" n="1"><Kv rows={[['Owner', owner(o.owner)], ['Provider', o.provider || ''], ['Vendor', o.vendor ? <LnkL id={o.vendor} /> : ''],
      ['Contract', o.contract ? <LnkL id={o.contract} /> : ''], ['Redundancy', o.redundancy], ['Recovery', o.restoreHours != null ? A.hrs(o.restoreHours) : '']]} /></Sec>);
    body.push(<Sec key="2" title={o.depMode === 'any' ? 'Runs on (any one is enough)' : 'Runs on (all needed)'} n="2"><IdList ids={G.deps[id]} /></Sec>);
    body.push(<Sec key="3" title="Relied on by" n="3"><IdList ids={G.parents[id]} empty="Nothing yet" /></Sec>);
    body.push(<Sec key="4" title="If it fails" n="4"><BlastBlock id={id} /></Sec>);
    if (o.monthlyCost || A.costs().total[id]) body.push(<Sec key="5" title="Cost" n="5"><CostLine id={id} /></Sec>);
  } else if (k === 'asset') {
    const L = A.lifecycle(id), st2 = A.site(o.site), cl = A.cls(o), exp = A.EXPIRY_CLASSES.indexOf(cl) >= 0;
    body.push(<Head key="h" id={id} kindText={o.class} pills={[<TierLabel t={A.inherited(id)} />, L.state !== 'N/A' ? <Pill><StateTag s={L.state} /></Pill> : null,
      <Pill cls={A.red(o) === 'None' ? '' : 'ok'}>{A.red(o) === 'None' && (o.redundancy === 'None' || !o.redundancy) ? 'No redundancy' : o.redundancy}</Pill>, o.count > 1 ? <Pill>×{o.count}</Pill> : null]} />);
    if (o.notes) body.push(<section key="n"><p>{o.notes}</p></section>);
    body.push(<Sec key="1" title="Identity" n="1"><Kv rows={[['Model', o.model || ''], ['Version', o.version || ''], ['Vendor', o.vendor ? <LnkL id={o.vendor} /> : ''],
      ['Site', st2 ? st2.id + ' ' + st2.name : o.site || ''], ['Environment', o.env || ''], ['Owner', owner(o.owner)], ['Contract', o.contract ? <LnkL id={o.contract} /> : ''],
      ['Seats', o.seats ? o.seatsUsed + ' of ' + o.seats + ' in use' : '']]} /></Sec>);
    const patchCls = ({ Current: 'good', Unpatched: 'bad', Lagging: 'warnc' } as Record<string, string>)[A.pat(o)] || 'mono-muted';
    body.push(<Sec key="2" title="Lifecycle" n="2"><Kv rows={[
      [exp ? 'Expires' : 'End of support', o.eos ? <>{A.fmtD(o.eos)} · <StateTag s={L.state} /></> : (L.state === 'Unknown' ? <span className="warnc">Unknown</span> : '')],
      ['Auto-renew', exp ? (o.autoRenew ? 'Yes' : <span className="bad">No</span>) : ''],
      ['Patch status', o.patch ? <span className={patchCls}>{o.patch}</span> : ''],
      ['Purchased', o.purchased ? A.fmtD(o.purchased) + (L.hwAge != null ? ' · ' + L.hwAge + ' yrs' : '') : ''],
      ['Warranty', o.warrantyEnd ? A.fmtD(o.warrantyEnd) + ' · ' + L.warranty : '']]} /></Sec>);
    const rec = A.ownRecovery(id), b = A.bak(o);
    body.push(<Sec key="3" title="Resilience" n="3"><Kv rows={[['Redundancy', o.redundancy], ['Recovery', <>{rec.skip ? 'n/a' : A.hrs(rec.h)} <span className="mono-muted">{rec.why}</span></>],
      ['Holds data', o.holdsData ? 'Yes' : 'No'], ['Backup', o.holdsData || b !== 'None' ? o.backup + (o.rpoHours != null ? ' · RPO ' + A.hrs(o.rpoHours) : '') : ''],
      ['Restore test', o.holdsData && b !== 'None' && b !== 'Vendor managed' ? (o.lastRestoreTest ? A.fmtD(o.lastRestoreTest) : <span className="bad">Never</span>) : ''], ['DR', o.dr]]} /></Sec>);
    if (G.deps[id].length) body.push(<Sec key="4" title={o.depMode === 'any' ? 'Runs on (any one is enough)' : 'Runs on'} n="4"><IdList ids={G.deps[id]} /></Sec>);
    body.push(<Sec key="5" title="Relied on by" n="5"><IdList ids={G.parents[id]} empty="Nothing yet: not linked to any application" /></Sec>);
    body.push(<Sec key="6" title="If it fails" n="6"><BlastBlock id={id} /></Sec>);
    if (o.monthlyCost || A.costs().total[id]) body.push(<Sec key="7" title="Cost" n="7"><CostLine id={id} /></Sec>);
  } else if (k === 'vendor') {
    const V = A.vendorRoll(id);
    body.push(<Head key="h" id={id} kindText="Vendor" pills={[<Pill>{o.type || ''}</Pill>, <Pill>{A.plural(V.apps.length, 'live app')} rely on it</Pill>,
      V.down.length ? <Pill cls="warn">{A.plural(V.down.length, 'app')} stop in an outage</Pill> : null]} />);
    body.push(<Sec key="1" title="Summary" n="1"><Kv rows={[['Contact', o.contact || ''], ['Contracts', A.money(V.annual) + ' a year'], ['Run cost', A.money(V.run) + ' a month on its items'],
      ['Outage', V.operated.length ? A.plural(V.down.length, 'live application') + ' stop if everything it operates fails' : 'Operates nothing for you directly'], ['Notes', o.notes || '']]} /></Sec>);
    body.push(<Sec key="2" title="Its components" n="2"><IdList ids={V.nodes} empty="None" /></Sec>);
    body.push(<Sec key="3" title="Contracts" n="3"><IdList ids={V.contracts.map((c: Any) => c.id)} empty="None" /></Sec>);
    body.push(<Sec key="4" title="Applications that stop in an outage" n="4"><IdList ids={V.down.map((a: Any) => a.id)} empty="None" /></Sec>);
  } else if (k === 'contract') {
    const S = A.contractState(o), cov = A.contractCovers(id);
    body.push(<Head key="h" id={id} kindText="Contract" pills={[<Pill cls={S.sevKey === 'due' || S.sevKey === 'passed' || S.sevKey === 'expired' ? 'warn' : ''}>{S.state}</Pill>,
      o.autoRenew ? <Pill>Auto-renews</Pill> : <Pill>Does not auto-renew</Pill>]} />);
    body.push(<Sec key="1" title="Terms" n="1"><Kv rows={[['Vendor', o.vendor ? <LnkL id={o.vendor} /> : ''], ['Term', A.fmtD(o.start) + ' to ' + (o.end ? A.fmtD(o.end) : 'open-ended')],
      ['Notice', o.noticeDays ? o.noticeDays + ' days, by ' + A.fmtD(S.deadline) + (S.daysNotice != null ? ' (' + (S.daysNotice < 0 ? A.plural(-S.daysNotice, 'day') + ' ago' : 'in ' + A.plural(S.daysNotice, 'day')) + ')' : '') : ''],
      ['Annual value', A.money(o.annualCost)], ['Owner', o.owner || ''], ['Notes', o.notes || '']]} /></Sec>);
    body.push(<Sec key="2" title="Covers" n="2"><IdList ids={cov} empty="Nothing is linked to this contract" /></Sec>);
  }
  if (A.findings().some((x: Any) => x.id === id)) body.push(<Sec key="f" title="Findings" n="!"><FindingsBlock id={id} /></Sec>);
  if (k === 'app' && o.notes) body.push(<Sec key="no" title="Notes"><p>{o.notes}</p></Sec>);
  return <div className="dz">{body}</div>;
}
