// The Network Atlas's file panel: an attention list when nothing is selected,
// otherwise the file for whatever is: a host, subnet, rule, principal and the rest.
import { Fragment, type ReactNode } from 'react';
import { Icon } from './icons';
import { AccLine, Btn, CovTag, Kv, PrivTag, Ref, Refs, ScopeTag, SevTag, TrustTag, useAA, type Any } from './ui';

const Sec = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => <section><h4><i>{n}</i>{title}</h4>{children}</section>;
const muted = (t: ReactNode) => <span className="mono-muted">{t}</span>;

/** the icon a record's file shows: a host's or device's own kind, otherwise its record kind */
const iconKind = (k: string, o: Any) => k === 'host' || k === 'device' || k === 'subnet' ? (o && o.kind) || k : k === 'holding' ? 'key' : k === 'principal' ? 'principal' : k === 'sensor' || k === 'placement' ? 'sensor' : k === 'rule' ? 'firewall' : k === 'flow' ? 'proxy' : 'server';

function Head({ id, children }: { id: string; children?: ReactNode }) {
  const { A, openForm, print, spine, openSpine } = useAA();
  const k = A.kindOf(id), sp = spine(id);
  return (
    <div className="hd"><div className="kind"><span><Icon kind={iconKind(k, A.obj(id))} size={14} />{A.KIND_NAME[k][0].toUpperCase()} · {id}</span><span>
      {print ? null : <>{sp ? <Btn cls="sm" tip="Open the record this maps to in the spine" onClick={() => openSpine(sp)}>Spine</Btn> : null}{' '}<Btn cls="sm" onClick={() => openForm(k, id)}>Edit</Btn></>}</span></div>
      <h3>{A.label(id)}</h3>{children ? <div className="pills">{children}</div> : null}</div>);
}
function Findings({ id }: { id: string }) {
  const { A, print } = useAA();
  const f = A.findings().filter((x: Any) => x.id === id || String(x.id).split(/[>:]/).indexOf(id) >= 0);
  if (!f.length) return null;
  return <Sec n="!" title="Findings"><div style={{ display: 'grid', gap: 6 }}>{f.map((x: Any) => <div key={x.key} className={'fnd' + (x.accLive ? ' accd' : '')}><SevTag s={x.sev} /> <b>{x.title}</b><div className="mono-muted">{x.detail}</div>{print ? null : <AccLine f={x} />}</div>)}</div></Sec>;
}

export function Dossier() {
  const { A, st } = useAA();
  const id = st.sel, k = A.kindOf(id);
  if (!k) return <Overview />;
  const o = A.obj(id);
  return <div className="dz">{
    k === 'host' ? <HostFile h={o} /> : k === 'subnet' ? <SubnetFile s={o} /> : k === 'rule' ? <RuleFile r={o} /> : k === 'principal' ? <PrincipalFile p={o} /> : k === 'device' ? <DeviceFile d={o} /> : k === 'flow' ? <FlowFile f={o} /> : <Generic id={id} />
  }</div>;
}

function Overview() {
  const { A, select } = useAA();
  const K = A.kpiData(), r = K.route, top = K.F.slice(0, 8);
  return <>
    <div className="empty"><h3>File</h3><p>Select a host, subnet, rule or principal on any sheet to open its file, or add one with + Add. Hover in Fig. 1.1 to light what a host touches; press Esc to clear.</p></div>
    <div className="dz">
      {r ? <section><h4><i>§</i>Path</h4><p>{r.reached ? <>{r.f.name} reaches <b>{r.o.name}</b> in {A.plural(r.hops, 'hop')}{r.tripwire != null ? ', first tripwire at hop ' + r.tripwire : ', with no tripwire on the way'}.</> : <>{r.f.name} does not reach {r.o.name}.</>}</p>
        {r.reached ? <p>{r.path.map((s: Any, i: number) => <Fragment key={s.host}>{i ? <span className="mono-muted"> → </span> : null}<a className="lnk" data-sel={s.host} onClick={() => select(s.host)}>{A.nameOf(s.host)}</a></Fragment>)}</p> : null}</section> : null}
      <section><h4><i>§</i>Attention list</h4>
        {top.length ? <div style={{ display: 'grid', gap: 5 }}>{top.map((f: Any) => <div key={f.key}><SevTag s={f.sev} /> {f.title}<br /><span className="mono-muted">{f.detail}</span></div>)}</div> : <p className="good">No open findings.</p>}</section>
    </div>
  </>;
}

function HostFile({ h }: { h: Any }) {
  const { A } = useAA();
  const { DB } = A, sub = A.subnetOf(h), site = A.siteOfHost(h), cv = A.coverage(), exp = A.exposed();
  const r = A.curRoute(), hop = r && r.path ? r.path.findIndex((s: Any) => s.host === h.id) : -1;
  const out = DB.trust.filter((t: Any) => t.from === h.id), inn = DB.trust.filter((t: Any) => t.to === h.id);
  return <>
    <Head id={h.id}><span className="pill">{h.kind}</span>{A.isCrown(h) ? <span className="pill warn">Crown</span> : null}{A.isDecoy(h) ? <span className="pill ok">Decoy</span> : null}<span className="pill">Tier {A.tierOf(h)}</span><span className="pill"><ScopeTag sc={A.scopeOf(h)} /></span></Head>
    <Sec n="§" title="Details"><Kv rows={[['Address', h.address], ['Subnet', <Ref key="s" id={h.subnet} />], ['Trust', sub ? <TrustTag t={sub.trust} /> : null], ['VLANs', sub ? <Refs ids={A.vlansOf(sub.id)} /> : null], ['Site', site ? <Ref id={site.id} /> : null],
      ['Scope', A.scopeLabel(A.scopeOf(h)) + (h.scope ? ' (its own record)' : sub && sub.scope ? ' (its network)' : '')], ['Operating system', h.os], ['Services', (h.services || []).map((s: string) => s + (A.isLateral(s) ? '*' : '')).join(', ') || null], ['Owner', h.owner], ['Criticality', h.criticality], ['Technique', h.technique]]} />
    {h.description ? <p style={{ marginTop: 6 }}>{h.description}</p> : null}</Sec>
    {h.cloud && h.cloud.provider ? <Sec n="§" title="Cloud resource"><Kv rows={[['Provider', h.cloud.provider], ['Account', h.cloud.account], ['Resource group', h.cloud.group], ['Region', h.cloud.region], ['Zone', h.cloud.zone], ['Type', h.cloud.type],
      ['Network', h.cloud.network], ['Public address', h.cloud.publicIp], ['Resource', h.cloud.resource], ['Tags', h.cloud.tags]]} /></Sec> : null}
    <Findings id={h.id} />
    <Sec n="1" title="Attack path">{exp[h.id] == null ? <p className="good">No recorded foothold reaches this host.</p>
      : <p>A foothold takes it at hop {exp[h.id]}.{hop > 0 ? <> It is hop {hop} on the path from {r.f.name} to {r.o.name}{r.choke.some((c: Any) => c.host === h.id && c.cut) ? ', and every path goes through it' : ''}.</> : hop === 0 ? ' It is the foothold.' : null}</p>}</Sec>
    <Sec n="2" title="Credentials held here">{A.holdingsOn(h.id).length ? <table className="t narrow"><tbody>{A.holdingsOn(h.id).map((x: Any) => <tr key={x.id} className="row" data-sel={x.principal} data-tip={A.esc(x.storage || '')}><td><Ref id={x.principal} /></td><td><PrivTag p={x.privilege} /></td></tr>)}</tbody></table> : muted('None recorded.')}</Sec>
    <Sec n="3" title="Trust connections">{out.length || inn.length ? <div className="lst">{out.map((t: Any) => <div className="li" key={t.id}><span>→ {t.protocol}</span> <Ref id={t.to} /></div>)}{inn.map((t: Any) => <div className="li" key={t.id}><span>← {t.protocol}</span> <Ref id={t.from} /></div>)}</div> : muted('None recorded.')}</Sec>
    <Sec n="4" title="Sensor coverage"><p><CovTag id={h.id} />{cv.hosts[h.id].sensors.length ? <> by <Refs ids={cv.hosts[h.id].sensors} /></> : null}{cv.pl ? muted(' under ' + cv.pl.name) : null}</p></Sec>
  </>;
}

function SubnetFile({ s }: { s: Any }) {
  const { A } = useAA();
  const zm = A.zoneMatrix(), others = A.DB.subnets.filter((x: Any) => x.id !== s.id), hosts = A.hostsIn(s.id);
  return <>
    <Head id={s.id}><span className="pill"><TrustTag t={s.trust} /></span><span className="pill"><ScopeTag sc={s.scope} /></span></Head>
    <Sec n="§" title="Details"><Kv rows={[['CIDR', s.cidr], ['Kind', A.SUBNET_KIND_NAME[s.kind] || s.kind], ['Scope', A.scopeLabel(s.scope || '')], ['Zone', s.zone],
      ['Devices on it', <Refs key="dv" ids={A.DB.devices.filter((d: Any) => d.interfaces.indexOf(s.id) >= 0).map((d: Any) => d.id)} />], ['Site', s.site ? <Ref id={s.site} /> : null], ['VLANs', <Refs key="v" ids={A.vlansOf(s.id)} />], ['Hosts', hosts.length]]} /></Sec>
    <Findings id={s.id} />
    <Sec n="1" title="Reaches"><table className="t narrow"><tbody>{others.map((o: Any) => { const z = zm[s.id][o.id]; return <tr key={o.id}><td><Ref id={o.id} /></td><td>{z.svcs.length ? z.svcs.join(', ') : muted('Closed')}</td></tr>; })}</tbody></table></Sec>
    <Sec n="2" title="Reached from"><table className="t narrow"><tbody>{others.map((o: Any) => { const z = zm[o.id][s.id]; return <tr key={o.id}><td><Ref id={o.id} /></td><td>{z.svcs.length ? z.svcs.join(', ') : muted('Closed')}</td></tr>; })}</tbody></table></Sec>
    <Sec n="3" title="Hosts"><Refs ids={hosts.map((h: Any) => h.id)} max={30} /></Sec>
  </>;
}

function RuleFile({ r }: { r: Any }) {
  const { A } = useAA();
  const u = A.ruleUse(r.id), sh = A.shadowOf(r.id), i = A.DB.rules.indexOf(r);
  return <>
    <Head id={r.id}><span className={'pill' + (r.action === 'allow' ? ' warn' : ' ok')}>{r.action}</span><span className="pill">Order {i + 1}</span></Head>
    <Sec n="§" title="Details"><Kv rows={[['Source', <Ref key="s" id={r.source} />], ['Destination', <Ref key="d" id={r.dest} />], ['Port', r.port === '*' ? 'Any' : r.port], ['Protocol', r.protocol], ['Hosts each side', u.src + ' → ' + u.dst], ['Shadowed by', sh ? <Ref id={sh} /> : null],
      ['Enforced on', r.device ? <Ref id={r.device} /> : null], ['Business need', r.justification || (r.action === 'allow' ? muted('Not recorded') : null)], ['Approved by', r.approvedBy]]} />
    {r.description ? <p style={{ marginTop: 6 }}>{r.description}</p> : null}</Sec>
    <Findings id={r.id} />
  </>;
}

function DeviceFile({ d }: { d: Any }) {
  const { A } = useAA();
  const rules = A.DB.rules.filter((r: Any) => r.device === d.id), mo = +A.DB.meta.deviceReviewMonths || 6, ago = A.monthsSince(d.configReviewed);
  return <>
    <Head id={d.id}><span className="pill">{A.DEVICE_NAME[d.kind] || d.kind}</span>{d.nsc ? <span className="pill ok">Security control</span> : null}</Head>
    <Sec n="§" title="Details"><Kv rows={[['Vendor and model', [d.vendor, d.model].filter(Boolean).join(' ') || null], ['Management address', d.address], ['Site', d.site ? <Ref id={d.site} /> : null], ['Owner', d.owner],
      ['Configuration reviewed', d.configReviewed ? <span className={ago != null && ago >= mo ? 'bad' : ''}>{A.fmtD(d.configReviewed)}{ago != null ? ', ' + A.plural(ago, 'month') + ' ago' : ''}</span> : (d.nsc ? <span className="bad">Not recorded</span> : null)]]} />
    {d.description ? <p style={{ marginTop: 6 }}>{d.description}</p> : null}</Sec>
    <Findings id={d.id} />
    <Sec n="1" title="Interfaces on">{d.interfaces.length ? <table className="t narrow"><tbody>{d.interfaces.map((s: string) => { const o = A.obj(s); return <tr key={s} className="row" data-sel={s}><td><Ref id={s} /></td><td className="mono-muted">{o ? o.cidr : ''}</td><td>{o ? <ScopeTag sc={o.scope} /> : null}</td></tr>; })}</tbody></table> : muted('None recorded.')}</Sec>
    <Sec n="2" title="Linked to">{d.links.length || A.DB.devices.some((x: Any) => x.links.indexOf(d.id) >= 0) ? <Refs ids={A.uniq(d.links.concat(A.DB.devices.filter((x: Any) => x.links.indexOf(d.id) >= 0).map((x: Any) => x.id)))} /> : muted('No other device.')}</Sec>
    <Sec n="3" title="Rules enforced here">{rules.length ? <table className="t narrow"><tbody>{rules.map((r: Any) => <tr key={r.id} className="row" data-sel={r.id}><td><Ref id={r.id} /></td><td className={r.action === 'allow' ? 'warnc' : 'good'}>{r.action}</td><td>{A.nameOf(r.source)} → {A.nameOf(r.dest)}</td><td className="r">{r.port === '*' ? 'any' : r.port}</td></tr>)}</tbody></table> : muted('No rule names this device.')}</Sec>
  </>;
}

function FlowFile({ f }: { f: Any }) {
  const { A } = useAA();
  const x = A.flowCheck(f);
  return <>
    <Head id={f.id}>{f.scoped ? <span className="pill warn">{A.DB.meta.scopeData}</span> : null}<span className={'pill' + (f.encrypted ? ' ok' : f.scoped ? ' warn' : '')}>{f.encrypted ? 'Encrypted' : 'Not encrypted'}</span><span className={'pill' + (x.ok ? ' ok' : ' warn')}>{x.ok ? 'Permitted' : 'Not permitted'}</span></Head>
    <Sec n="§" title="Details"><Kv rows={[['Data', f.data], ['From', <Ref key="f" id={f.from} />], ['To', <Ref key="t" id={f.to} />], ['Service', (f.service || '') + (A.flowPort(f) != null ? ' (port ' + A.flowPort(f) + ')' : '')],
      ['Encryption', f.encrypted ? f.encryption || 'Yes' : 'None'], ['Permitted by', x.ok ? (x.rule ? <Ref id={x.rule} /> : x.why) : <span className="bad">{x.rule ? 'Denied by ' + x.rule : 'The default denies it'}</span>],
      ['Devices on the way', x.path == null ? <span className="warnc">No route recorded</span> : x.path.length ? <Refs ids={x.path} /> : 'Same network'],
      ['Scope at each end', <span key="s"><ScopeTag sc={A.scopeOf(A.obj(f.from))} /> → <ScopeTag sc={A.scopeOf(A.obj(f.to))} /></span>]]} />
    {f.purpose ? <p style={{ marginTop: 6 }}>{f.purpose}</p> : null}</Sec>
    <Findings id={f.id} />
  </>;
}

function PrincipalFile({ p }: { p: Any }) {
  const { A } = useAA();
  const hs = A.holdingsOf(p.id), exp = A.exposed(), ss = A.DB.sessions.filter((s: Any) => s.principals.indexOf(p.id) >= 0);
  return <>
    <Head id={p.id}><span className="pill">{p.kind}</span><span className="pill"><PrivTag p={p.privilege} /></span>{p.honey ? <span className="pill ok">Honey</span> : null}{A.domainWide(p.id) ? <span className="pill warn">Domain-wide</span> : null}</Head>
    {p.description ? <Sec n="§" title="Details"><p>{p.description}</p></Sec> : null}
    <Findings id={p.id} />
    <Sec n="1" title="Held on"><table className="t narrow"><tbody>{hs.map((h: Any) => <tr key={h.id} className="row" data-sel={h.host}><td><Ref id={h.host} /></td><td><PrivTag p={h.privilege} /></td><td>{exp[h.host] == null ? muted('·') : <span className="bad">hop {exp[h.host]}</span>}</td></tr>)}
      {hs.length ? null : <tr><td className="mono-muted">Nowhere recorded.</td></tr>}</tbody></table></Sec>
    <Sec n="2" title="Session policies">{ss.length ? <Refs ids={ss.map((s: Any) => s.id)} /> : muted('None.')}</Sec>
  </>;
}

function Generic({ id }: { id: string }) {
  const { A } = useAA();
  const k = A.kindOf(id), o = A.obj(id), fs = A.FIELDS[k] || [];
  const val = (f: Any) => { const v = o[f[0]]; if (f[2] === 'ref' || f[2] === 'refany') return v ? <Ref id={v} /> : null; if (f[2] === 'refs') return <Refs ids={v || []} />; if (f[2] === 'list') return (v || []).join(', '); if (f[2] === 'bool') return v ? 'Yes' : 'No'; return v === '' || v == null ? null : String(v); };
  return <>
    <Head id={id} />
    <Sec n="§" title="Details"><Kv rows={fs.filter((f: Any) => f[0] !== 'name' && f[2] !== 'area').map((f: Any) => [f[1], val(f)] as [string, ReactNode])} />
    {o.description ? <p style={{ marginTop: 6 }}>{o.description}</p> : null}</Sec>
    {k === 'placement' ? <Sec n="1" title="Assignments">{o.assignments.map((a: Any, i: number) => <p key={i}><Ref id={a.sensor} />: <Refs ids={a.subnets.concat(a.hosts)} /></p>)}</Sec> : null}
    {A.usesOf(id).length ? <Sec n="§" title="Used by"><Refs ids={A.usesOf(id)} max={20} /></Sec> : null}
    <Findings id={id} />
  </>;
}
