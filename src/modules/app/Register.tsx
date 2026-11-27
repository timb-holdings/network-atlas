// Sheet 02, the register (web/js/06-register.js), in React.
import type { ReactNode } from 'react';
import { Lnk, SevTag, SheetHead, SortTable, StateTag, TierLabel, useAA, type Any, type Col } from './ui';

export const REG_TABS: [string, string][] = [['apps', 'Applications'], ['services', 'Services'], ['assets', 'Inventory'], ['vendors', 'Vendors'], ['contracts', 'Contracts']];

const bad = (t: string) => <span className="bad">{t}</span>;
const muted = (t: ReactNode) => <span className="mono-muted">{t}</span>;

export function RegTable({ which }: { which: string }) {
  const { A, st } = useAA();
  const { DB } = A;
  const worstCell = (id: string) => { const f = A.findingsFor(id); return f.length ? <><SevTag s={f[0].sev} /> {muted(f.length)}</> : muted('None'); };
  const sevVal = (id: string) => { const f = A.findingsFor(id); return f.length ? A.SEV_RANK[f[0].sev] * 100 - f.length : 999; };
  const tierIdx = (t: string) => { const i = A.TIER_ORDER.indexOf(t); return i < 0 ? 9 : i; };
  const q = () => st.q.trim().toLowerCase();
  let rows: Any[], cols: Col<Any>[];
  if (which === 'apps') {
    rows = DB.apps.filter(A.appPass);
    cols = [['id', 'ID', 'nw', a => a.id, a => a.id],
      ['name', 'Application', '', a => a.name, a => <><b>{a.name}</b><div className="mono-muted">{A.trunc(a.description || '', 70)}</div></>],
      ['crit', 'Tier', 'nw', a => tierIdx(a.criticality), a => <TierLabel t={a.criticality} />],
      ['unit', 'Unit', '', a => a.unit, a => a.unit || ''],
      ['status', 'Status', 'nw', a => A.APP_STATUS.indexOf(a.status), a => <>{a.status}{a.disposition ? <> {muted(a.disposition)}</> : null}</>],
      ['host', 'Hosting', 'nw', a => a.hosting, a => a.hosting || ''],
      ['owner', 'Owners', '', a => a.businessOwner || '~', a => <>{a.businessOwner ? a.businessOwner : bad('No business owner')}<div className="mono-muted">{a.techOwner ? a.techOwner : bad('No technical owner')}</div></>],
      ['deps', 'Chain', 'r', a => Object.keys(A.closure(a.id)).length, a => Object.keys(A.closure(a.id)).length],
      ['rto', 'RTO need / can', 'r nw', a => { const r = A.resilience(a.id); return r.rtoGap ? -1 : r.rto; }, a => { const r = A.resilience(a.id); return <>{A.hrsShort(r.req.rto)} / <span className={r.rtoGap ? 'bad' : 'good'}>{A.hrsShort(r.rto)}</span></>; }],
      ['rpo', 'RPO need / can', 'r nw', a => { const r = A.resilience(a.id); return r.rpoGap ? -1 : (r.rpo == null ? 1e9 : r.rpo); }, a => { const r = A.resilience(a.id); return <>{A.hrsShort(r.req.rpo)} / <span className={r.rpoGap ? 'bad' : 'good'}>{r.rpo == null ? 'n/a' : A.hrsShort(r.rpo)}</span></>; }],
      ['cost', 'Cost a month', 'r', a => (A.costs().app[a.id] || {}).total || 0, a => A.money((A.costs().app[a.id] || {}).total || 0)],
      ['f', 'Own findings', 'nw', a => sevVal(a.id), x => worstCell(x.id)],
      ['cf', 'Worst in chain', 'nw', a => { const c = A.chainWorst(a.id); return c.sev ? A.SEV_RANK[c.sev] * 1000 - c.n : 9999; },
        a => { const c = A.chainWorst(a.id); return c.sev ? <><SevTag s={c.sev} /> <span className="mono-muted" data-tip={A.esc(A.plural(c.n, 'open finding') + ' on this application and everything it depends on')}>{c.n}</span></> : <span className="good">None</span>; }]];
  } else if (which === 'services') {
    rows = DB.services.filter((s: Any) => A.nodePass(s.id));
    cols = [['id', 'ID', 'nw', s => s.id, s => s.id],
      ['name', 'Service', '', s => s.name, s => <><b>{s.name}</b><div className="mono-muted">{s.category} · {s.role}</div></>],
      ['tier', 'Carries', 'nw', s => tierIdx(A.inherited(s.id)), s => <TierLabel t={A.inherited(s.id)} />],
      ['prov', 'Provider', '', s => s.provider, s => <>{s.provider || ''}{s.vendor ? <> {muted(A.nameOf(s.vendor))}</> : null}</>],
      ['owner', 'Owner', '', s => s.owner || '~', s => s.owner ? s.owner : bad('None')],
      ['runs', 'Runs on', '', s => A.graph().deps[s.id].length, s => { const d: string[] = A.graph().deps[s.id]; return <>{s.depMode === 'any' && d.length > 1 ? <><span className="good">Any of</span> </> : null}{d.map((x, i) => <span key={x}>{i ? ', ' : ''}<Lnk id={x} /></span>)}</>; }],
      ['n', 'Relied on by', 'r', s => A.graph().parents[s.id].length, s => A.graph().parents[s.id].length],
      ['b', 'If it fails', 'r', s => A.blast(s.id).weight, s => { const b = A.blast(s.id); return b.n ? <>{A.plural(b.n, 'app')} {muted('w ' + b.weight)}</> : muted('0'); }],
      ['f', 'Findings', 'nw', s => sevVal(s.id), x => worstCell(x.id)]];
  } else if (which === 'assets') {
    rows = DB.assets.filter((a: Any) => A.nodePass(a.id));
    cols = [['id', 'ID', 'nw', a => a.id, a => a.id],
      ['name', 'Asset', '', a => a.name, a => <><b>{a.name}</b>{a.count > 1 ? <> {muted('×' + a.count)}</> : null}<div className="mono-muted">{A.trunc(a.model || '', 44)}</div></>],
      ['class', 'Class', '', a => A.CLASSES.indexOf(a.class), a => a.class],
      ['ver', 'Version', '', a => a.version, a => a.version || ''],
      ['site', 'Site', 'nw', a => a.site, a => a.site || ''],
      ['tier', 'Carries', 'nw', a => tierIdx(A.inherited(a.id)), a => <TierLabel t={A.inherited(a.id)} />],
      ['eos', 'Support', 'nw', a => { const d = A.lifecycle(a.id).days; return d == null ? 1e9 : d; }, a => { const L = A.lifecycle(a.id); return <><StateTag s={L.state} />{a.eos ? <div className="mono-muted">{A.fmtShort(a.eos)}</div> : null}</>; }],
      ['patch', 'Patch', 'nw', a => A.PATCH.indexOf(a.patch), a => <span className={({ Current: 'good', Unpatched: 'bad', Lagging: 'warnc' } as Record<string, string>)[A.pat(a)] || 'mono-muted'}>{a.patch}</span>],
      ['red', 'Redundancy', 'nw', a => A.REDUNDANCY.indexOf(a.redundancy), a => a.redundancy],
      ['owner', 'Owner', '', a => a.owner || '~', a => a.owner ? a.owner : bad('None')],
      ['cost', 'Cost a month', 'r', a => a.monthlyCost || 0, a => a.monthlyCost ? A.money(a.monthlyCost) : muted('0')],
      ['f', 'Findings', 'nw', a => sevVal(a.id), x => worstCell(x.id)]];
  } else if (which === 'vendors') {
    rows = DB.vendors.filter((v: Any) => !q() || A.textOf(v.id).indexOf(q()) >= 0);
    cols = [['id', 'ID', 'nw', v => v.id, v => v.id],
      ['name', 'Vendor', '', v => v.name, v => <b>{v.name}</b>],
      ['type', 'Type', '', v => v.type, v => v.type || ''],
      ['n', 'Components', 'r', v => A.vendorRoll(v.id).nodes.length, v => A.vendorRoll(v.id).nodes.length],
      ['apps', 'Live apps relying', 'r', v => A.vendorRoll(v.id).apps.length, v => { const r = A.vendorRoll(v.id); return <>{r.apps.length} {muted(r.c12 + ' C1/C2')}</>; }],
      ['down', 'Stop in an outage', 'r', v => A.vendorRoll(v.id).down.length, v => { const r = A.vendorRoll(v.id); return r.operated.length ? r.down.length : muted('n/a'); }],
      ['ann', 'Contracts a year', 'r', v => A.vendorRoll(v.id).annual, v => A.money(A.vendorRoll(v.id).annual)],
      ['f', 'Findings', 'nw', v => sevVal(v.id), x => worstCell(x.id)]];
  } else {
    rows = DB.contracts.filter((c: Any) => !q() || A.textOf(c.id).indexOf(q()) >= 0);
    cols = [['id', 'ID', 'nw', c => c.id, c => c.id],
      ['name', 'Contract', '', c => c.name, c => <><b>{c.name}</b><div className="mono-muted">{A.nameOf(c.vendor)}</div></>],
      ['end', 'Ends', 'nw', c => c.end || '9999', c => c.end ? A.fmtD(c.end) : 'Open-ended'],
      ['notice', 'Notice by', 'nw', c => A.contractState(c).deadline || '9999', c => { const s = A.contractState(c); return s.deadline ? A.fmtD(s.deadline) : ''; }],
      ['state', 'State', '', c => ['expired', 'passed', 'due', 'ahead', null].indexOf(A.contractState(c).sevKey),
        c => { const s = A.contractState(c); return <span className={s.sevKey === 'expired' || s.sevKey === 'passed' || s.sevKey === 'due' ? 'bad' : s.sevKey === 'ahead' ? 'warnc' : 'good'}>{s.state}</span>; }],
      ['auto', 'Auto-renew', 'nw', c => c.autoRenew ? 0 : 1, c => c.autoRenew ? 'Yes' : 'No'],
      ['val', 'Annual value', 'r', c => c.annualCost || 0, c => A.money(c.annualCost)],
      ['cov', 'Covers', 'r', c => A.contractCovers(c.id).length, c => A.contractCovers(c.id).length],
      ['f', 'Findings', 'nw', c => sevVal(c.id), x => worstCell(x.id)]];
  }
  return <SortTable k={'reg-' + which} cols={cols} rows={rows} rowAttrs={r => ({ id: r.id })} />;
}

export function RegisterSheet() {
  const { A, st, redraw, print } = useAA();
  return (
    <div className="page" style={{ maxWidth: 'none' }}>
      <SheetHead n="02" title="Register" lede="Every application, shared service and inventory item, with the vendors and contracts behind them. Click a row for its file; filters at the top apply here. Class and site filter the inventory." />
      {print ? null : <div className="subtabs">{REG_TABS.map(t => (
        <button key={t[0]} type="button" className={'btn' + (st.reg === t[0] ? ' on' : '')} onClick={() => { st.reg = t[0]; redraw(); }}>{t[1]} <span className="mono-muted">{A.DB[t[0]].length}</span></button>))}</div>}
      <div className="fig"><RegTable which={st.reg} /></div>
    </div>);
}
