// Sheet 05, the register: every list the atlas keeps, one table each, sortable.
import type { ReactNode } from 'react';
import { Icon } from './icons';
import { CovTag, Page, PrivTag, Ref, Refs, ScopeTag, SevTag, SHEET_NO, SortTable, TrustTag, useAA, type Any, type Col } from './ui';

export const REG_TABS: [string, string][] = [['hosts', 'Hosts'], ['subnets', 'Subnets'], ['vlans', 'VLANs'], ['devices', 'Network devices'], ['rules', 'Firewall rules'], ['flows', 'Data flows'], ['trust', 'Trust connections'], ['principals', 'Principals'],
  ['holdings', 'Credential holdings'], ['sessions', 'Session policies'], ['sensors', 'Sensors'], ['sites', 'Sites'], ['footholds', 'Footholds and objectives'], ['personas', 'Attacker personas'], ['decoySets', 'Decoy sets'], ['windows', 'Activity windows'], ['cloud', 'Cloud resources']];

const s = (v: Any) => String(v ?? '').toLowerCase();

export function RegTable({ which }: { which: string }) {
  const { A } = useAA();
  const { DB } = A;
  const id: Col = ['id', 'ID', 'nw mono-muted', r => r.id, r => r.id];
  const name: Col = ['name', 'Name', '', r => s(r.name), r => r.name];
  const sev = (r: Any): ReactNode => { const f = A.findingsOf(r.id); return f.length ? <><SevTag s={f[0].sev} /> {f.length}</> : <span className="mono-muted">·</span>; };
  const sevCol: Col = ['f', 'Findings', 'nw', r => { const f = A.findingsOf(r.id); return f.length ? A.SEV_RANK[f[0].sev] * 100 - f.length : 999; }, sev];
  const T: Record<string, [Col[], Any[]]> = {
    hosts: [[id, name, ['addr', 'Address', 'nw', r => (r.address || '').split('.').map((x: string) => x.padStart(3, '0')).join('.'), r => r.address],
      ['sub', 'Subnet', '', r => s(A.nameOf(r.subnet)), r => <Ref id={r.subnet} />], ['kind', 'Kind', '', r => r.kind, r => <span className={'nw ' + (r.kind === 'decoy' ? 'good' : '')}><Icon kind={r.kind} />{r.kind}{A.isCrown(r) ? ' · crown' : ''}</span>],
      ['sc', 'Scope', '', r => A.scopeOf(r), r => <ScopeTag sc={A.scopeOf(r)} />], ['os', 'OS', '', r => s(r.os), r => r.os], ['svc', 'Services', '', r => (r.services || []).length, r => (r.services || []).join(', ')],
      ['cov', 'Coverage', '', r => ['high', 'partial', 'none'].indexOf(A.covLevel(r.id)), r => <CovTag id={r.id} />],
      ['exp', 'Foothold reach', 'r', r => A.exposed()[r.id] ?? 99, r => A.exposed()[r.id] == null ? <span className="mono-muted">·</span> : 'hop ' + A.exposed()[r.id]], sevCol], A.visibleHosts()],
    subnets: [[id, name, ['cidr', 'CIDR', 'nw', r => r.cidr, r => r.cidr], ['zone', 'Zone', '', r => s(r.zone), r => r.zone], ['trust', 'Trust', '', r => A.TRUST.indexOf(r.trust), r => <TrustTag t={r.trust} />], ['nk', 'Kind', '', r => A.SUBNET_KINDS.indexOf(r.kind), r => <span className="nw"><Icon kind={r.kind} />{A.SUBNET_KIND_NAME[r.kind] || r.kind}</span>],
      ['sc', 'Scope', '', r => r.scope || '', r => <ScopeTag sc={r.scope} />],
      ['site', 'Site', '', r => s(A.nameOf(r.site)), r => <Ref id={r.site} />], ['vl', 'VLANs', '', r => A.vlansOf(r.id).length, r => <Refs ids={A.vlansOf(r.id)} />],
      ['n', 'Hosts', 'r', r => A.hostsIn(r.id).length, r => A.hostsIn(r.id).length], sevCol], DB.subnets],
    vlans: [[id, ['tag', 'Tag', 'r', r => +r.tag || 0, r => r.tag], name, ['sub', 'Subnets', '', r => r.subnets.length, r => <Refs ids={r.subnets} />], ['d', 'Description', '', r => s(r.description), r => r.description]], DB.vlans],
    rules: [[['ord', 'Order', 'r', r => DB.rules.indexOf(r), r => DB.rules.indexOf(r) + 1], id, ['act', 'Action', '', r => r.action, r => <span className={r.action === 'allow' ? 'warnc' : 'good'}>{r.action}</span>],
      ['src', 'Source', '', r => s(A.nameOf(r.source)), r => <Ref id={r.source} />], ['dst', 'Destination', '', r => s(A.nameOf(r.dest)), r => <Ref id={r.dest} />],
      ['port', 'Port', 'r', r => r.port === '*' ? -1 : +r.port, r => r.port === '*' ? 'any' : r.port], ['proto', 'Protocol', '', r => r.protocol, r => r.protocol],
      ['sh', 'Shadowed by', '', r => A.shadowOf(r.id) || '', r => A.shadowOf(r.id) ? <span className="bad">{A.shadowOf(r.id)}</span> : <span className="mono-muted">·</span>],
      ['dev', 'Enforced on', '', r => s(A.nameOf(r.device)), r => <Ref id={r.device} none="·" />],
      ['need', 'Business need', '', r => s(r.justification), r => r.justification || (r.action === 'allow' ? <span className="mono-muted">Not recorded</span> : '')],
      ['d', 'Description', '', r => s(r.description), r => r.description], sevCol], DB.rules],
    devices: [[id, name, ['k', 'Kind', '', r => A.DEVICE_KINDS.indexOf(r.kind), r => <span className="nw"><Icon kind={r.kind} />{A.DEVICE_NAME[r.kind] || r.kind}</span>], ['vm', 'Vendor and model', '', r => s(r.vendor + ' ' + r.model), r => [r.vendor, r.model].filter(Boolean).join(' ')],
      ['addr', 'Management address', 'nw', r => s(r.address), r => r.address], ['if', 'Interfaces on', '', r => r.interfaces.length, r => <Refs ids={r.interfaces} />],
      ['lk', 'Linked to', '', r => r.links.length, r => <Refs ids={r.links} />], ['nsc', 'Security control', '', r => r.nsc ? 1 : 0, r => r.nsc ? 'Yes' : <span className="mono-muted">No</span>],
      ['rv', 'Configuration reviewed', 'nw', r => r.configReviewed || '', r => r.nsc || r.configReviewed ? <span className={A.monthsSince(r.configReviewed) == null || A.monthsSince(r.configReviewed) >= (+DB.meta.deviceReviewMonths || 6) ? 'warnc' : ''}>{r.configReviewed ? A.fmtD(r.configReviewed) : 'Not recorded'}</span> : <span className="mono-muted">·</span>],
      ['rl', 'Rules', 'r', r => DB.rules.filter((x: Any) => x.device === r.id).length, r => DB.rules.filter((x: Any) => x.device === r.id).length], sevCol], DB.devices],
    flows: [[id, name, ['dt', 'Data', '', r => s(r.data), r => <>{r.data}{r.scoped ? <span className="mono-muted"> · in scope</span> : null}</>],
      ['from', 'From', '', r => s(A.nameOf(r.from)), r => <Ref id={r.from} />], ['to', 'To', '', r => s(A.nameOf(r.to)), r => <Ref id={r.to} />],
      ['svc', 'Service', 'nw', r => s(r.service), r => (r.service || '') + (A.flowPort(r) != null ? ' ' + A.flowPort(r) : '')],
      ['enc', 'Encrypted', '', r => r.encrypted ? 1 : 0, r => r.encrypted ? (r.encryption || 'Yes') : <span className={r.scoped ? 'bad' : 'mono-muted'}>No</span>],
      ['ok', 'Permitted by', 'nw', r => A.flowCheck(r).ok ? 0 : 1, r => { const x = A.flowCheck(r); return x.ok ? (x.rule || x.why) : <span className="bad">Blocked</span>; }], sevCol], DB.flows],
    trust: [[id, ['from', 'From', '', r => s(A.nameOf(r.from)), r => <Ref id={r.from} />], ['to', 'To', '', r => s(A.nameOf(r.to)), r => <Ref id={r.to} />],
      ['p', 'Protocol', '', r => s(r.protocol), r => r.protocol], ['ok', 'Allowed by the rules', '', r => A.reach(r.from, r.to).length, r => { const x = A.reach(r.from, r.to); return x.length ? x.map((y: Any) => y.svc).join(', ') : <span className="mono-muted">Not reachable</span>; }],
      ['d', 'Description', '', r => s(r.description), r => r.description]], DB.trust],
    principals: [[id, name, ['k', 'Kind', '', r => r.kind, r => r.kind + (r.honey ? ' · honey' : '')], ['pv', 'Privilege', '', r => A.PRIVS.indexOf(r.privilege), r => <PrivTag p={r.privilege} />],
      ['n', 'Held on', 'r', r => A.holdingsOf(r.id).length, r => A.plural(A.holdingsOf(r.id).length, 'host')],
      ['x', 'Within foothold reach', 'r', r => A.holdingsOf(r.id).filter((h: Any) => A.exposed()[h.host] != null).length, r => A.holdingsOf(r.id).filter((h: Any) => A.exposed()[h.host] != null).length], sevCol], DB.principals],
    holdings: [[id, ['p', 'Principal', '', r => s(A.nameOf(r.principal)), r => <Ref id={r.principal} />], ['h', 'Host', '', r => s(A.nameOf(r.host)), r => <Ref id={r.host} />],
      ['pv', 'Privilege', '', r => A.PRIVS.indexOf(r.privilege), r => <PrivTag p={r.privilege} />], ['st', 'How it is held', '', r => s(r.storage), r => r.storage],
      ['se', 'Session policy', '', r => s(A.nameOf(r.session)), r => <Ref id={r.session} none="·" />], sevCol], DB.holdings],
    sessions: [[id, name, ['p', 'Principals', '', r => r.principals.length, r => <Refs ids={r.principals} />], ['h', 'Hosts', 'r', r => r.hosts.length, r => r.hosts.length],
      ['m', 'Minutes', 'r', r => +r.durationMinutes || 0, r => r.durationMinutes], ['dl', 'Delegation', '', r => r.delegation ? 1 : 0, r => r.delegation ? <span className="warnc">Allowed</span> : 'No'], sevCol], DB.sessions],
    sensors: [[id, name, ['k', 'Kind', '', r => r.kind, r => r.kind], ['n', 'Hosts watched under the active placement', 'r', r => A.DB.hosts.filter((h: Any) => A.coverage().hosts[h.id].sensors.indexOf(r.id) >= 0).length, r => A.DB.hosts.filter((h: Any) => A.coverage().hosts[h.id].sensors.indexOf(r.id) >= 0).length],
      ['d', 'Description', '', r => s(r.description), r => r.description]], DB.sensors],
    sites: [[id, name, ['k', 'Kind', '', r => s(r.kind), r => r.kind], ['ll', 'Location', 'nw', r => +r.latitude || 0, r => r.latitude != null && r.latitude !== '' ? r.latitude + ', ' + r.longitude : ''],
      ['sn', 'Subnets', '', r => DB.subnets.filter((x: Any) => x.site === r.id).length, r => <Refs ids={DB.subnets.filter((x: Any) => x.site === r.id).map((x: Any) => x.id)} />]], DB.sites],
    footholds: [[id, ['t', 'Kind', '', r => A.kindOf(r.id), r => A.kindOf(r.id) === 'foothold' ? 'Foothold' : 'Objective'], name, ['h', 'Host', '', r => s(A.nameOf(r.host)), r => <Ref id={r.host} />],
      ['a', 'Access', '', r => s(r.access), r => r.access || '']], DB.footholds.concat(DB.objectives)],
    personas: [[id, name, ['t', 'Tooling', '', r => s(r.tooling), r => r.tooling], ['o', 'Care', 'r', r => +r.opsec || 0, r => r.opsec], ['p', 'Patience', 'r', r => +r.patience || 0, r => r.patience],
      ['g', 'Crown pull', 'r', r => +r.greed || 0, r => r.greed], ['d', 'Spots decoys', 'r', r => +r.decoyAware || 0, r => r.decoyAware], ['h', 'Finds credentials', 'r', r => +r.harvest || 0, r => r.harvest]], DB.personas],
    windows: [[id, name, ['w', 'When', '', r => s(r.when), r => r.when], ['h', 'Credential holdings', 'r', r => DB.holdings.filter((x: Any) => (x.windows || []).indexOf(r.id) >= 0).length, r => <Refs ids={DB.holdings.filter((x: Any) => (x.windows || []).indexOf(r.id) >= 0).map((x: Any) => x.id)} />],
      ['d', 'Description', '', r => s(r.description), r => r.description]], DB.windows],
    cloud: [[id, name, ['pv', 'Provider', '', r => s(r.cloud.provider), r => r.cloud.provider], ['ac', 'Account, subscription or project', '', r => s(r.cloud.account), r => r.cloud.account || ''],
      ['rg', 'Region', '', r => s(r.cloud.region), r => [r.cloud.region, r.cloud.zone && r.cloud.zone !== r.cloud.region ? r.cloud.zone : ''].filter(Boolean).join(' · ')], ['ty', 'Type', '', r => s(r.cloud.type), r => r.cloud.type || ''],
      ['ad', 'Address', 'nw', r => r.address, r => r.address], ['pu', 'Public address', 'nw', r => s(r.cloud.publicIp), r => r.cloud.publicIp ? <span className="warnc">{r.cloud.publicIp}</span> : <span className="mono-muted">·</span>],
      ['rs', 'Resource', '', r => s(r.cloud.resource), r => <span className="mono-muted">{A.trunc(r.cloud.resource || '', 40)}</span>], ['tg', 'Tags', '', r => s(r.cloud.tags), r => r.cloud.tags || ''], sevCol], DB.hosts.filter((h: Any) => h.cloud && h.cloud.provider)],
    decoySets: [[id, name, ['h', 'Decoy hosts', '', r => r.hosts.length, r => <Refs ids={r.hosts} />], ['p', 'Honey credentials', '', r => r.principals.length, r => <Refs ids={r.principals} />],
      ['d', 'Description', '', r => s(r.description), r => r.description]], DB.decoySets]
  };
  const t = T[which]; if (!t) return null;
  return <SortTable k={'reg-' + which} cols={t[0]} rows={t[1]} rowAttrs={r => ({ id: r.id })} />;
}

export function RegisterSheet() {
  const { A, st, redraw, openForm } = useAA();
  const which = REG_TABS.some(t => t[0] === st.reg) ? st.reg : 'hosts';
  const kind = which === 'footholds' ? 'foothold' : (A.LISTS.find((l: Any) => l[0] === which) || [])[1];
  const n = (k: string) => k === 'cloud' ? A.DB.hosts.filter((h: Any) => h.cloud && h.cloud.provider).length : k === 'hosts' ? A.visibleHosts().length + (A.filtersOn() ? '/' + A.DB.hosts.length : '') : k === 'footholds' ? A.DB.footholds.length + A.DB.objectives.length : A.DB[k].length;
  return (
    <Page n={SHEET_NO.register} title="Register" wide lede="Everything the map is drawn from. Select a row to open its file, or a heading to re-sort. Firewall rules apply top down, as the order column shows.">
      <div className="subtabs">{REG_TABS.map(t => <button key={t[0]} type="button" className={'btn sm' + (which === t[0] ? ' on' : '')} onClick={() => { st.reg = t[0]; redraw(); }}>{t[1]} <span className="mono-muted">{n(t[0])}</span></button>)}
        <span className="tabsp" />{kind ? <button className="btn sm" type="button" onClick={() => openForm(kind, null)}>+ {A.KIND_NAME[kind][0]}</button> : null}
        {which === 'footholds' ? <button className="btn sm" type="button" onClick={() => openForm('objective', null)}>+ Objective</button> : null}</div>
      <div className="fig"><RegTable which={which} /></div>
    </Page>);
}
