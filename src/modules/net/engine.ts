// The Network Atlas engine. Unlike the other modules this atlas has no web version
// to vendor: the Lovable workbench it grew from only replays recorded results, so
// everything here is worked out from the register by fixed rules. The same
// register always gives the same map, paths, coverage and findings.
//
// The shape matches the vendored atlases (A.DB, A.BASE, A.st, normalise, diffLines,
// isDirty, bust, kindOf) so the shared shell and kit draw it the same way.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { REPORT_CSS } from './report.css';

type Any = any;
import { formVals, toCSV } from '../kit/register';
export type NetAtlas = Record<string, Any>;

export const LISTS: [string, string, string][] = [
  // register key, kind, ID prefix
  ['sites', 'site', 'ST-'], ['siteLinks', 'link', 'SL-'], ['subnets', 'subnet', 'SN-'], ['vlans', 'vlan', 'VL-'], ['hosts', 'host', 'HS-'],
  ['rules', 'rule', 'FW-'], ['trust', 'trust', 'TR-'], ['principals', 'principal', 'PR-'], ['holdings', 'holding', 'HD-'], ['sessions', 'session', 'SP-'],
  ['sensors', 'sensor', 'SE-'], ['placements', 'placement', 'PL-'], ['footholds', 'foothold', 'FH-'], ['objectives', 'objective', 'OB-'],
  ['devices', 'device', 'ND-'], ['flows', 'flow', 'DF-'], ['personas', 'persona', 'PE-'], ['decoySets', 'decoyset', 'DS-'], ['runs', 'run', 'RN-'],
  ['windows', 'window', 'TW-'], ['scenarios', 'scenario', 'SC-']];
export const KIND_NAME: Record<string, [string, string]> = {
  site: ['Site', 'sites'], link: ['Site link', 'site links'], subnet: ['Subnet', 'subnets'], vlan: ['VLAN', 'VLANs'], host: ['Host', 'hosts'], rule: ['Firewall rule', 'firewall rules'],
  trust: ['Trust connection', 'trust connections'], principal: ['Principal', 'principals'], holding: ['Credential holding', 'credential holdings'], session: ['Session policy', 'session policies'],
  sensor: ['Sensor', 'sensors'], placement: ['Sensor placement', 'sensor placements'], foothold: ['Foothold', 'footholds'], objective: ['Objective', 'objectives'],
  device: ['Network device', 'network devices'], flow: ['Data flow', 'data flows'], persona: ['Attacker persona', 'attacker personas'], decoyset: ['Decoy set', 'decoy sets'], run: ['Saved run', 'saved runs'],
  window: ['Activity window', 'activity windows'], scenario: ['Scenario', 'scenarios']
};
export const HOST_KINDS = ['workstation', 'server', 'directory', 'database', 'network', 'cloud', 'decoy', 'external'];
/** network devices: what each kind does to traffic. A routing device joins the networks on its
    interfaces; a security control (NSC) filters what crosses. A switch carries one network. */
export const DEVICE_KINDS = ['firewall', 'router', 'l3switch', 'switch', 'vpn', 'wireless', 'loadbalancer', 'waf', 'proxy', 'cloudgw', 'internetgw'];
export const DEVICE_NAME: Record<string, string> = { firewall: 'Firewall', router: 'Router', l3switch: 'Layer 3 switch', switch: 'Switch', vpn: 'VPN gateway', wireless: 'Wireless controller or AP',
  loadbalancer: 'Load balancer', waf: 'Web application firewall', proxy: 'Proxy', cloudgw: 'Cloud gateway or security group', internetgw: 'Internet gateway' };
const DEVICE_ROUTES: Record<string, boolean> = { switch: false };
export const DEVICE_NSC: Record<string, boolean> = { firewall: true, waf: true, cloudgw: true };
export const SUBNET_KINDS = ['wired', 'wireless', 'vpn', 'cloud', 'internet', 'partner'];
export const SUBNET_KIND_NAME: Record<string, string> = { wired: 'Wired', wireless: 'Wireless', vpn: 'Remote access (VPN)', cloud: 'Cloud', internet: 'Internet', partner: 'Third party' };
export const SCOPES = ['in', 'connected', 'out'];
export const TRUST = ['external', 'dmz', 'user', 'server', 'management', 'restricted'];
export const TRUST_NAME: Record<string, string> = { external: 'External', dmz: 'DMZ', user: 'User', server: 'Server', management: 'Management', restricted: 'Restricted' };
/** host tier for credential hygiene: 0 is where tier 0 credentials belong */
const TRUST_TIER: Record<string, number> = { restricted: 0, management: 0, server: 1, dmz: 1, user: 2, external: 2 };
export const PRIVS = ['standard-user', 'service', 'local-admin', 'domain-admin'];
export const PRIV_NAME: Record<string, string> = { 'standard-user': 'Standard user', service: 'Service', 'local-admin': 'Local admin', 'domain-admin': 'Domain admin' };
export const PRINCIPAL_KINDS = ['user', 'service', 'group'];
export const SENSOR_KINDS = ['endpoint', 'network', 'identity'];
export const ACTIONS = ['allow', 'deny'];
export const PROTOCOLS = ['TCP', 'UDP', 'ANY'];
export const CRIT = ['Critical', 'High', 'Medium', 'Low'];
export const SITE_KINDS = ['Office', 'Data centre', 'Cloud region', 'Branch', 'Remote'];
export const SEV = ['Critical', 'High', 'Medium', 'Low'];
export const SEV_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const MON = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

/** form fields per kind: [key, label, type, options or ref kind, hint] */
export type Field = [string, string, 'text' | 'num' | 'sel' | 'ref' | 'refs' | 'list' | 'bool' | 'area' | 'port' | 'refany' | 'date', Any?, string?];
export const FIELDS: Record<string, Field[]> = {
  host: [['name', 'Name', 'text'], ['address', 'Address', 'text'], ['subnet', 'Subnet', 'ref', 'subnet'], ['kind', 'Kind', 'sel', HOST_KINDS], ['os', 'Operating system', 'text'],
    ['services', 'Services', 'list', null, 'separate with semicolons: SMB; RDP'], ['owner', 'Owner', 'text'], ['criticality', 'Criticality', 'sel', [''].concat(CRIT)],
    ['technique', 'Deception technique', 'text', null, 'decoys only'], ['scope', 'Scope', 'sel', ['', 'in', 'connected', 'out'], 'blank follows the subnet'], ['description', 'Description', 'area']],
  subnet: [['name', 'Name', 'text'], ['cidr', 'CIDR', 'text'], ['zone', 'Zone', 'text'], ['site', 'Site', 'ref', 'site'], ['trust', 'Trust level', 'sel', TRUST],
    ['kind', 'Network kind', 'sel', SUBNET_KINDS], ['scope', 'Scope', 'sel', ['', 'in', 'connected', 'out'], 'blank is not yet assessed']],
  vlan: [['name', 'Name', 'text'], ['tag', 'Tag', 'num'], ['subnets', 'Subnets', 'refs', 'subnet'], ['description', 'Description', 'area']],
  rule: [['action', 'Action', 'sel', ACTIONS], ['source', 'Source', 'refany'], ['dest', 'Destination', 'refany'], ['port', 'Port', 'port', null, 'a number, a range such as 8000-8100, or * for any'],
    ['protocol', 'Protocol', 'sel', PROTOCOLS], ['device', 'Enforced on', 'ref', 'device'], ['justification', 'Business need', 'text', null, 'why the traffic is allowed'],
    ['approvedBy', 'Approved by', 'text'], ['description', 'Description', 'area']],
  trust: [['from', 'From host', 'ref', 'host'], ['to', 'To host', 'ref', 'host'], ['protocol', 'Protocol', 'text'], ['description', 'Description', 'area']],
  principal: [['name', 'Account', 'text'], ['kind', 'Kind', 'sel', PRINCIPAL_KINDS], ['privilege', 'Privilege', 'sel', PRIVS], ['honey', 'Honey credential', 'bool'], ['description', 'Description', 'area']],
  holding: [['principal', 'Principal', 'ref', 'principal'], ['host', 'Host', 'ref', 'host'], ['privilege', 'Privilege on the host', 'sel', PRIVS], ['storage', 'How it is held', 'text'], ['session', 'Session policy', 'ref', 'session'],
    ['windows', 'Present only during', 'refs', 'window']],
  window: [['name', 'Name', 'text'], ['when', 'When', 'text', null, 'such as Saturday 01:00 to 05:00'], ['description', 'Description', 'area']],
  session: [['name', 'Name', 'text'], ['principals', 'Principals', 'refs', 'principal'], ['hosts', 'Hosts', 'refs', 'host'], ['durationMinutes', 'Duration (minutes)', 'num'], ['delegation', 'Allows delegation', 'bool'], ['description', 'Description', 'area']],
  sensor: [['name', 'Name', 'text'], ['kind', 'Kind', 'sel', SENSOR_KINDS], ['description', 'Description', 'area']],
  placement: [['name', 'Name', 'text']],
  site: [['name', 'Name', 'text'], ['kind', 'Kind', 'sel', SITE_KINDS], ['latitude', 'Latitude', 'num'], ['longitude', 'Longitude', 'num']],
  link: [['from', 'From site', 'ref', 'site'], ['to', 'To site', 'ref', 'site'], ['label', 'Label', 'text']],
  foothold: [['name', 'Name', 'text'], ['host', 'Host', 'ref', 'host'], ['access', 'Access gained', 'text']],
  objective: [['name', 'Name', 'text'], ['host', 'Host', 'ref', 'host']],
  device: [['name', 'Name', 'text'], ['kind', 'Kind', 'sel', DEVICE_KINDS], ['vendor', 'Vendor', 'text'], ['model', 'Model', 'text'], ['address', 'Management address', 'text'],
    ['site', 'Site', 'ref', 'site'], ['interfaces', 'Interfaces on', 'refs', 'subnet'], ['links', 'Linked to devices', 'refs', 'device'],
    ['nsc', 'Network security control', 'bool', null, 'filters what crosses between its networks'], ['configReviewed', 'Configuration last reviewed', 'date'], ['owner', 'Owner', 'text'], ['description', 'Description', 'area']],
  flow: [['name', 'Name', 'text'], ['data', 'Data carried', 'text'], ['scoped', 'Carries in-scope data', 'bool'], ['from', 'From host', 'ref', 'host'], ['to', 'To host', 'ref', 'host'],
    ['service', 'Service', 'text', null, 'a service port name, such as HTTPS'], ['port', 'Port', 'port', null, 'blank or * uses the service port'], ['encrypted', 'Encrypted in transit', 'bool'],
    ['encryption', 'Encryption', 'text', null, 'such as TLS 1.2 or later'], ['purpose', 'Purpose', 'area']],
  persona: [['name', 'Name', 'text'], ['tooling', 'Tooling', 'sel', ['commodity', 'custom', 'living-off-the-land']], ['opsec', 'Care (0 to 1)', 'num', null, 'how well it avoids being seen'],
    ['patience', 'Patience (moves)', 'num', null, 'how many hosts it will take before giving up'], ['greed', 'Pull of crown hosts (0 to 1)', 'num'], ['decoyAware', 'Spots decoys (0 to 1)', 'num'],
    ['harvest', 'Finds credentials (0 to 1)', 'num', null, 'the chance it picks up each credential on a host it takes'], ['description', 'Description', 'area']],
  decoyset: [['name', 'Name', 'text'], ['hosts', 'Decoy hosts in play', 'refs', 'host'], ['principals', 'Honey credentials in play', 'refs', 'principal'], ['description', 'Description', 'area']]
};

export const DEFAULT_META = {
  title: 'Network Atlas', org: '', preparedBy: '', updated: '', revision: 1, note: '',
  defaultAction: 'deny', intraSubnet: 'allow',
  servicePorts: { SMB: 445, RDP: 3389, WinRM: 5985, SSH: 22, HTTPS: 443, HTTP: 80, LDAP: 389, Kerberos: 88, DNS: 53, PostgreSQL: 5432, SQL: 1433, RPC: 135 } as Record<string, number>,
  lateralServices: ['SMB', 'RDP', 'WinRM', 'SSH', 'RPC', 'PostgreSQL', 'SQL'],
  domainPrivileges: ['domain-admin'], crownKinds: ['directory', 'database'], coverageTarget: 90, activePlacement: '',
  // audit: what the scope is called, what data puts a system in it, how often the diagrams and the security controls are reviewed
  scopeName: 'CDE', scopeLong: 'Cardholder data environment', scopeData: 'Account data', reviewMonths: 6, deviceReviewMonths: 6,
  review: { reviewedBy: '', reviewedOn: '', approvedBy: '', approvedOn: '', nextReview: '', revision: 0 } as Record<string, Any>,
  frameworks: ['pci', 'hitrust', 'soc2', 'iso', 'nist'],
  // workbench: canvas positions, named views, demo stages, notebook
  layout: {} as Record<string, [number, number]>, views: [] as Any[], stages: [] as Any[], notebook: [] as Any[]
};

export function createNetAtlas(register: unknown, today?: string): NetAtlas {
  const A: NetAtlas = {};
  const TODAY = today ? new Date(today + 'T00:00:00') : new Date();
  const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
  const uniq = <T,>(l: T[]): T[] => Array.from(new Set(l));
  const sum = (l: number[]) => l.reduce((a, b) => a + (+b || 0), 0);
  const plural = (n: number, w: string, p?: string) => n + ' ' + (n === 1 ? w : (p || w + 's'));
  const esc = (s: Any) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]);
  const pad = (n: number) => String(n).padStart(2, '0');
  const iso = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseD = (s: Any) => { if (!s) return null; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const fmtDate = (d: Date | null) => d ? MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() : 'Not recorded';
  const fmtD = (s: Any) => fmtDate(parseD(s));
  const num = (v: Any) => { if (v === '' || v == null) return null; const n = Number(v); return isFinite(n) ? n : null; };
  const isoToday = () => iso(TODAY);
  const trunc = (s: Any, n: number) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; };
  const daysTo = (s: Any) => { const d = parseD(s); return d ? Math.round((+d - +TODAY) / 864e5) : null; };
  Object.assign(A, { clone, uniq, sum, plural, esc, iso, parseD, fmtDate, fmtD, num, isoToday, trunc, daysTo, TODAY, MON,
    LISTS, KIND_NAME, HOST_KINDS, DEVICE_KINDS, DEVICE_NAME, DEVICE_NSC, SUBNET_KINDS, SUBNET_KIND_NAME, SCOPES, TRUST, TRUST_NAME, PRIVS, PRIV_NAME, PRINCIPAL_KINDS, SENSOR_KINDS, ACTIONS, PROTOCOLS, CRIT, SITE_KINDS, SEV, SEV_RANK, FIELDS, REPORT_CSS, APP_NAME: 'Network Atlas' });

  A.st = { view: 'map', sel: null, hover: null, pin: null, q: '', subnet: '', vlan: '', kind: '', cov: '', flag: false, plate: 'paper', draft: null, msg: null,
    sort: {}, reg: 'hosts', proj: 'subnet', layers: { trust: true, reach: false, creds: false, path: true }, foothold: '', objective: '', placement: '', fsev: '', fcat: '', open: {} };

  /* register */
  A.normalise = (o: Any) => {
    o = o && typeof o === 'object' ? o : {};
    o.meta = Object.assign(clone(DEFAULT_META), o.meta || {});
    const m = o.meta;
    m.servicePorts = Object.assign({}, m.servicePorts || {});
    if (!m.layout || typeof m.layout !== 'object' || Array.isArray(m.layout)) m.layout = {};
    ['views', 'stages', 'notebook'].forEach(k => { if (!Array.isArray(m[k])) m[k] = []; });
    ['lateralServices', 'domainPrivileges', 'crownKinds', 'frameworks'].forEach(k => { if (!Array.isArray(m[k])) m[k] = clone((DEFAULT_META as Any)[k]); });
    m.review = Object.assign(clone(DEFAULT_META.review), m.review && typeof m.review === 'object' ? m.review : {});
    LISTS.forEach(([k]) => { if (!Array.isArray(o[k])) o[k] = []; });
    if (!Array.isArray(o.acceptances)) o.acceptances = [];
    o.hosts.forEach((h: Any) => { if (!Array.isArray(h.services)) h.services = String(h.services || '').split(/\s*[;,]\s*/).filter(Boolean); });
    o.vlans.forEach((v: Any) => { if (!Array.isArray(v.subnets)) v.subnets = []; });
    o.sessions.forEach((s: Any) => { if (!Array.isArray(s.principals)) s.principals = []; if (!Array.isArray(s.hosts)) s.hosts = []; s.delegation = !!s.delegation; });
    o.placements.forEach((p: Any) => { if (!Array.isArray(p.assignments)) p.assignments = []; p.assignments.forEach((a: Any) => { if (!Array.isArray(a.hosts)) a.hosts = []; if (!Array.isArray(a.subnets)) a.subnets = []; }); });
    o.principals.forEach((p: Any) => { p.honey = !!p.honey; });
    o.subnets.forEach((s: Any) => { if (!s.kind) s.kind = 'wired'; });
    o.devices.forEach((d: Any) => { if (!Array.isArray(d.interfaces)) d.interfaces = []; if (!Array.isArray(d.links)) d.links = []; if (d.nsc == null) d.nsc = !!DEVICE_NSC[d.kind]; d.nsc = !!d.nsc; });
    o.flows.forEach((f: Any) => { f.scoped = !!f.scoped; f.encrypted = !!f.encrypted; });
    o.holdings.forEach((h: Any) => { if (!Array.isArray(h.windows)) h.windows = []; });
    o.decoySets.forEach((d: Any) => { if (!Array.isArray(d.hosts)) d.hosts = []; if (!Array.isArray(d.principals)) d.principals = []; });
    return o;
  };
  A.DB = A.normalise(clone(register));
  A.BASE = A.normalise(clone(register));

  A.isDirty = () => { const s = (o: Any) => JSON.stringify(Object.assign({}, o, { history: [] })); return s(A.BASE) !== s(A.DB); };

  let C: Any = null; // caches, cleared by bust()
  A.bust = () => { C = null; };
  const cache = () => {
    if (C) return C;
    const DB = A.DB, ix: Record<string, [string, Any]> = {};
    LISTS.forEach(([k, kind]) => DB[k].forEach((x: Any) => { if (x && x.id != null) ix[x.id] = [kind, x]; }));
    const subnetOf: Record<string, Any> = {}, vlansOfSubnet: Record<string, string[]> = {};
    DB.subnets.forEach((s: Any) => { subnetOf[s.id] = s; vlansOfSubnet[s.id] = []; });
    DB.vlans.forEach((v: Any) => v.subnets.forEach((s: string) => { (vlansOfSubnet[s] = vlansOfSubnet[s] || []).push(v.id); }));
    C = { ix, subnetOf, vlansOfSubnet, reach: {}, holdOn: {}, heldBy: {} };
    // a holding with activity windows is only there in those windows; with no time picked, it is always there
    const tc = A.st.timeCtx, live = (h: Any) => !tc || !h.windows || !h.windows.length || h.windows.indexOf(tc) >= 0;
    DB.holdings.filter(live).forEach((h: Any) => { (C.holdOn[h.host] = C.holdOn[h.host] || []).push(h); (C.heldBy[h.principal] = C.heldBy[h.principal] || []).push(h); });
    return C;
  };
  A.kindOf = (id: string) => (cache().ix[id] || [])[0] || null;
  A.obj = (id: string) => (cache().ix[id] || [])[1] || null;
  A.anyObj = A.obj;
  A.host = (id: string) => A.kindOf(id) === 'host' ? A.obj(id) : null;
  A.label = (id: string) => { const o = A.obj(id); if (!o) return id; return o.name || o.label || (A.kindOf(id) === 'holding' ? A.nameOf(o.principal) + ' on ' + A.nameOf(o.host) : A.kindOf(id) === 'trust' ? A.nameOf(o.from) + ' to ' + A.nameOf(o.to) : id); };
  A.nameOf = (id: string) => { if (id === 'any') return 'Any'; const o = A.obj(id); return o ? (o.name || o.label || id) : id; };
  /** the words a form or table shows for a stored option */
  A.optName = (x: string) => x === '' ? '(none)' : PRIV_NAME[x] || TRUST_NAME[x] || DEVICE_NAME[x] || SUBNET_KIND_NAME[x] || (SCOPES.indexOf(x) >= 0 ? A.scopeLabel(x) : x);
  A.listOf = (kind: string) => (LISTS.find(l => l[1] === kind) || [])[0];
  A.prefixOf = (kind: string) => (LISTS.find(l => l[1] === kind) || [])[2];
  A.usedValues = (kind: string, k: string) => { const l = A.listOf(kind); return l ? uniq(A.DB[l].map((x: Any) => x[k]).filter((v: Any) => v != null && v !== '').map(String)) : []; };

  /* hosts, subnets, tiers */
  A.isDecoy = (h: Any) => !!h && h.kind === 'decoy';
  /** a host outside the organisation: the internet, a customer, a payment processor */
  A.isExternal = (h: Any) => !!h && h.kind === 'external';
  /** the organisation's own hosts: not decoys, not external parties */
  A.realHosts = () => A.DB.hosts.filter((h: Any) => !A.isDecoy(h) && !A.isExternal(h));
  A.subnetOf = (h: Any) => cache().subnetOf[h && h.subnet] || null;
  A.trustOf = (h: Any) => (A.subnetOf(h) || {}).trust || 'user';
  A.tierOf = (h: Any) => A.DB.meta.crownKinds.indexOf(h.kind) >= 0 ? 0 : (TRUST_TIER[A.trustOf(h)] ?? 2);
  A.isCrown = (h: Any) => !A.isDecoy(h) && (A.DB.meta.crownKinds.indexOf(h.kind) >= 0 || h.criticality === 'Critical');
  A.siteOfHost = (h: Any) => { const s = A.subnetOf(h); return s && s.site ? A.obj(s.site) : null; };
  A.vlansOf = (subnetId: string) => cache().vlansOfSubnet[subnetId] || [];
  A.hostsIn = (subnetId: string) => A.DB.hosts.filter((h: Any) => h.subnet === subnetId);
  A.holdingsOn = (hostId: string) => cache().holdOn[hostId] || [];
  A.holdingsOf = (pid: string) => cache().heldBy[pid] || [];
  A.portOf = (svc: string) => { const p = A.DB.meta.servicePorts[svc]; return p == null ? null : +p; };

  /* reachability: first matching rule, else the default; one subnet talks to itself unless set otherwise */
  /** does a rule's source or destination take in this host? */
  const covers = (ref: string, h: Any) => {
    if (!ref || ref === 'any' || ref === '*') return true;
    if (ref === h.id || ref === h.subnet) return true;
    const k = A.kindOf(ref);
    if (k === 'vlan') return A.obj(ref).subnets.indexOf(h.subnet) >= 0;
    if (k === 'site') { const s = A.subnetOf(h); return !!s && s.site === ref; }
    return false;
  };
  A.covers = covers;
  /** a rule's port: *, a number, or a range "8000-8100" */
  const portRange = (p: Any): [number, number] | null => { if (p === '*' || p === '' || p == null) return null; const m = String(p).match(/^(\d+)\s*-\s*(\d+)$/); return m ? [+m[1], +m[2]] : [+p, +p]; };
  A.portRange = portRange;
  const portMatch = (r: Any, port: number | null) => { const g = portRange(r.port); return !g || (port != null && port >= g[0] && port <= g[1]); };
  A.decide = (src: Any, dst: Any, port: number | null) => {
    if (src.id === dst.id) return { allow: true, rule: null, why: 'same host' };
    if (src.subnet && src.subnet === dst.subnet && A.DB.meta.intraSubnet !== 'deny') return { allow: true, rule: null, why: 'same subnet' };
    for (const r of A.DB.rules) if (covers(r.source, src) && covers(r.dest, dst) && portMatch(r, port)) return { allow: r.action === 'allow', rule: r.id, why: r.id };
    return { allow: A.DB.meta.defaultAction === 'allow', rule: null, why: 'default ' + A.DB.meta.defaultAction };
  };
  /** the services on dst that src can reach, each with the rule that lets it through */
  A.reach = (srcId: string, dstId: string) => {
    const c = cache(), k = srcId + '>' + dstId;
    if (c.reach[k]) return c.reach[k];
    const s = A.obj(srcId), d = A.obj(dstId), out: Any[] = [];
    if (s && d) d.services.forEach((svc: string) => { const p = A.portOf(svc), x = A.decide(s, d, p); if (x.allow) out.push({ svc, port: p, rule: x.rule, why: x.why }); });
    return (c.reach[k] = out);
  };
  /** subnet to subnet: every service any host in one reaches on any host in the other, and the rules that let it */
  A.zoneMatrix = () => {
    const c = cache(); if (c.zm) return c.zm;
    const zm: Record<string, Record<string, { svcs: string[]; rules: string[]; pairs: number; by: Record<string, string[]> }>> = {};
    A.DB.subnets.forEach((a: Any) => { zm[a.id] = {}; A.DB.subnets.forEach((b: Any) => {
      const svcs: string[] = [], rules: string[] = [], by: Record<string, string[]> = {}; let pairs = 0;
      if (a.id !== b.id) A.hostsIn(a.id).forEach((h: Any) => A.hostsIn(b.id).forEach((g: Any) => { const r = A.reach(h.id, g.id); if (r.length) pairs++; r.forEach((x: Any) => { svcs.push(x.svc); by[x.svc] = by[x.svc] || []; if (x.rule) { rules.push(x.rule); if (by[x.svc].indexOf(x.rule) < 0) by[x.svc].push(x.rule); } }); }));
      zm[a.id][b.id] = { svcs: uniq(svcs).sort(), rules: uniq(rules).sort(), pairs, by };
    }); });
    return (c.zm = zm);
  };

  /* attack paths: an attacker on a foothold keeps every credential found on a host it holds,
     and moves to a host it can reach on a lateral service when it holds a principal that logs on
     there. A domain-wide principal (domain admin) works on any host it can reach at all. */
  const lateral = (svc: string) => A.DB.meta.lateralServices.indexOf(svc) >= 0;
  A.isLateral = lateral;
  const domainWide = (pid: string) => { const p = A.obj(pid); return !!p && A.DB.meta.domainPrivileges.indexOf(p.privilege) >= 0; };
  A.domainWide = domainWide;
  /** waves of compromise from a foothold host; avoid is a set of hosts treated as unusable */
  A.spread = (startId: string, avoid?: Record<string, boolean>) => {
    const avoidKey = Object.keys(avoid || {}).sort().join(',');
    const c = cache(), key = 'spread:' + startId + '|' + avoidKey;
    if (c[key]) return c[key];
    const start = A.host(startId);
    const at: Record<string, Any> = {}, creds: Record<string, Any> = {}, order: string[] = [];
    if (!start) return (c[key] = { at, creds, order, waves: 0 });
    const take = (hid: string, wave: number) => A.holdingsOn(hid).forEach((h: Any) => { if (!creds[h.principal] && A.obj(h.principal)) creds[h.principal] = { from: hid, wave }; });
    at[startId] = { wave: 0, from: null, via: null, cred: null }; order.push(startId); take(startId, 0);
    let frontier = [startId], wave = 0;
    while (frontier.length) {
      wave++;
      const held = Object.keys(creds).sort((a, b) => creds[a].wave - creds[b].wave || (a < b ? -1 : 1)), next: string[] = [];
      const hosts = A.DB.hosts.slice().sort((a: Any, b: Any) => a.id < b.id ? -1 : 1);
      for (const t of hosts) {
        if (at[t.id] || (avoid && avoid[t.id]) || A.isExternal(t)) continue;
        const onT = A.holdingsOn(t.id).map((h: Any) => h.principal);
        const dw = held.filter(domainWide), mine = held.filter(p => onT.indexOf(p) >= 0);
        if (!dw.length && !mine.length) continue;
        // from any held host, in the order they were taken, the first way in
        // the credential's own source host first, so the path shows where it was found
        let hit: Any = null;
        const tryFrom = (u: string) => {
          if (avoid && avoid[u]) return null;
          const r = A.reach(u, t.id), lat = r.filter((x: Any) => lateral(x.svc));
          if (mine.length && lat.length) return { from: u, via: lat[0], cred: mine[0] };
          if (dw.length && r.length) return { from: u, via: (lat[0] || r[0]), cred: dw[0] };
          return null;
        };
        const want = (mine[0] || dw[0]), src = want ? creds[want].from : null;
        if (src) hit = tryFrom(src);
        for (const u of order) { if (hit) break; hit = tryFrom(u); }
        if (hit && creds[hit.cred] && creds[hit.cred].from !== hit.from) hit.need = creds[hit.cred].from;
        if (hit) { at[t.id] = Object.assign({ wave }, hit); next.push(t.id); }
      }
      next.forEach(h => { order.push(h); take(h, wave); });
      frontier = next;
    }
    return (c[key] = { at, creds, order, waves: wave - 1 });
  };
  /** the path to a target: the chain of hosts each was first taken from */
  A.pathTo = (sp: Any, targetId: string) => {
    if (!sp.at[targetId]) return null;
    const out: Any[] = []; let cur: string | null = targetId, guard = 0;
    // a step whose credential was found somewhere later than where the attacker came from
    // goes through that host first: the attacker had to take it to hold the credential
    while (cur && guard++ < 999) {
      const s: Any = sp.at[cur]; out.unshift(Object.assign({ host: cur }, s));
      cur = s.need && s.from && sp.at[s.need] && sp.at[s.need].wave >= sp.at[s.from].wave ? s.need : s.from;
    }
    return out;
  };
  A.footholds = () => A.DB.footholds.filter((f: Any) => A.host(f.host));
  A.objectives = () => A.DB.objectives.filter((o: Any) => A.host(o.host));
  /** one foothold to one objective, worked out in full */
  A.route = (fid: string, oid: string) => {
    const c = cache(), key = 'route:' + fid + '|' + oid; if (c[key]) return c[key];
    const f = A.obj(fid), o = A.obj(oid);
    if (!f || !o || !A.host(f.host) || !A.host(o.host)) return (c[key] = null);
    const sp = A.spread(f.host), path = A.pathTo(sp, o.host);
    const decoys: Record<string, boolean> = {}; A.DB.hosts.forEach((h: Any) => { if (A.isDecoy(h)) decoys[h.id] = true; });
    const clean = A.spread(f.host, decoys), cleanPath = A.pathTo(clean, o.host);
    const objWave = path ? sp.at[o.host].wave : Infinity;
    // decoys and honey credentials an attacker meets no later than the objective
    const touched = A.DB.hosts.filter((h: Any) => A.isDecoy(h) && sp.at[h.id] && sp.at[h.id].wave <= objWave).map((h: Any) => ({ host: h.id, wave: sp.at[h.id].wave }));
    const honey = Object.keys(sp.creds).filter(p => A.obj(p) && A.obj(p).honey && sp.creds[p].wave <= objWave).map(p => ({ principal: p, wave: sp.creds[p].wave, from: sp.creds[p].from }));
    const tripwire = touched.concat(honey).map((x: Any) => x.wave).sort((a: number, b: number) => a - b)[0];
    // which hosts on the path, taken away one at a time, cut it or lengthen it
    const choke: Any[] = [];
    if (path) path.slice(1, -1).forEach((s: Any) => {
      const alt = A.pathTo(A.spread(f.host, { [s.host]: true }), o.host);
      choke.push({ host: s.host, cut: !alt, longer: alt ? alt.length - path.length : 0 });
    });
    return (c[key] = { f, o, sp, path, clean, cleanPath, reached: !!path, hops: path ? path.length - 1 : null, cleanHops: cleanPath ? cleanPath.length - 1 : null,
      touched, honey, tripwire: tripwire == null ? null : tripwire, choke, taken: Object.keys(sp.at).length });
  };
  A.routes = () => { const out: Any[] = []; A.footholds().forEach((f: Any) => A.objectives().forEach((o: Any) => { const r = A.route(f.id, o.id); if (r) out.push(r); })); return out; };
  /** the route the map and sheets follow: the one picked, or the first */
  A.curRoute = () => {
    const st = A.st, fs = A.footholds(), os = A.objectives();
    const f = fs.find((x: Any) => x.id === st.foothold) || fs[0], o = os.find((x: Any) => x.id === st.objective) || os[0];
    return f && o ? A.route(f.id, o.id) : null;
  };
  /** hosts any foothold can take, with the earliest wave */
  A.exposed = () => {
    const c = cache(); if (c.exposed) return c.exposed;
    const out: Record<string, number> = {};
    A.footholds().forEach((f: Any) => { const sp = A.spread(f.host); Object.keys(sp.at).forEach(h => { if (out[h] == null || sp.at[h].wave < out[h]) out[h] = sp.at[h].wave; }); });
    return (c.exposed = out);
  };

  /* sensor coverage: endpoint and identity sensors watch a host closely; a network sensor alone sees part of it */
  A.placement = (pid?: string) => { const ps = A.DB.placements; return ps.find((p: Any) => p.id === (pid || A.st.placement || A.DB.meta.activePlacement)) || ps[0] || null; };
  A.coverage = (pid?: string) => {
    const pl = A.placement(pid), c = cache(), key = 'cov:' + (pl ? pl.id : ''); if (c[key]) return c[key];
    const hosts: Record<string, { level: string; sensors: string[] }> = {};
    A.DB.hosts.forEach((h: Any) => {
      const ss: string[] = pl ? uniq<string>(pl.assignments.filter((a: Any) => a.hosts.indexOf(h.id) >= 0 || a.subnets.indexOf(h.subnet) >= 0).map((a: Any) => a.sensor).filter((s: string) => A.obj(s))) : [];
      const kinds = ss.map((s: string) => A.obj(s).kind);
      hosts[h.id] = { level: kinds.indexOf('endpoint') >= 0 || kinds.indexOf('identity') >= 0 ? 'high' : kinds.indexOf('network') >= 0 ? 'partial' : 'none', sensors: ss };
    });
    const real = A.realHosts(), mon = real.filter((h: Any) => hosts[h.id].level !== 'none');
    const crown = real.filter(A.isCrown), crownMon = crown.filter((h: Any) => hosts[h.id].level !== 'none');
    const r = A.curRoute(), path = r && r.path ? r.path.map((s: Any) => s.host) : [];
    const first = path.findIndex((h: string) => hosts[h] && hosts[h].level !== 'none');
    const pct = (a: number, b: number) => b ? Math.round(1000 * a / b) / 10 : 0;
    return (c[key] = { pl, hosts, total: real.length, monitored: mon.length, pct: pct(mon.length, real.length), high: real.filter((h: Any) => hosts[h.id].level === 'high').length,
      crown: crown.length, crownMon: crownMon.length, crownPct: pct(crownMon.length, crown.length), path, pathMon: path.filter((h: string) => hosts[h].level !== 'none').length,
      firstHop: first < 0 ? null : first, firstHost: first < 0 ? null : path[first] });
  };
  A.covLevel = (hid: string) => (A.coverage().hosts[hid] || { level: 'none' }).level;

  /* scope: a host is in the scope its own record says, else its subnet's. Blank is not yet assessed. */
  A.scopeOf = (h: Any) => !h ? '' : A.isExternal(h) ? 'ext' : (h.scope || (A.subnetOf(h) || {}).scope || '');
  A.inScope = (h: Any) => A.scopeOf(h) === 'in';
  A.scopeRecorded = () => A.DB.subnets.some((s: Any) => s.scope === 'in') || A.DB.hosts.some((h: Any) => h.scope === 'in');
  A.scopeLabel = (sc: string) => { const m = A.DB.meta; return ({ in: 'In scope: ' + m.scopeName, connected: 'Connected or security-impacting', out: 'Out of scope', ext: 'External party' } as Record<string, string>)[sc] || 'Not assessed'; };
  A.scopeShort = (sc: string) => ({ in: A.DB.meta.scopeName, connected: 'Connected', out: 'Out', ext: 'External' } as Record<string, string>)[sc] || 'Not assessed';
  /** an untrusted network: the internet, a third party, or anything marked external */
  A.untrusted = (s: Any) => !!s && (s.trust === 'external' || s.kind === 'internet' || s.kind === 'partner');
  A.inScopeHosts = () => A.DB.hosts.filter((h: Any) => !A.isDecoy(h) && A.inScope(h));

  /* topology: subnets joined by routing devices on their interfaces, and devices linked to each other */
  A.routes_ = (d: Any) => DEVICE_ROUTES[d.kind] !== false;
  A.isNSC = (d: Any) => !!d && !!d.nsc;
  /** the shortest chain of devices from one subnet to another; skip leaves some devices out */
  A.devicePath = (a: string, b: string, skip?: (d: Any) => boolean) => {
    const c = cache(), key = 'dp:' + a + '>' + b + (skip ? ':x' : ''); if (!skip && c[key] !== undefined) return c[key];
    const devs = A.DB.devices.filter((d: Any) => A.routes_(d) && !(skip && skip(d)));
    const ok: Record<string, Any> = {}; devs.forEach((d: Any) => { ok[d.id] = d; });
    const prev: Record<string, string | null> = {}, q: string[] = [];
    devs.forEach((d: Any) => { if (d.interfaces.indexOf(a) >= 0) { prev[d.id] = null; q.push(d.id); } });
    let hit: string | null = null;
    while (q.length) {
      const id = q.shift() as string, d = ok[id];
      if (d.interfaces.indexOf(b) >= 0) { hit = id; break; }
      const nb = d.links.filter((x: string) => ok[x]).concat(devs.filter((e: Any) => e.links.indexOf(id) >= 0 || e.interfaces.some((s: string) => s !== a && d.interfaces.indexOf(s) >= 0)).map((e: Any) => e.id));
      nb.forEach((x: string) => { if (!(x in prev)) { prev[x] = id; q.push(x); } });
    }
    let out: string[] | null = null;
    if (hit) { out = []; let cur: string | null = hit; while (cur) { out.unshift(cur); cur = prev[cur]; } }
    if (!skip) c[key] = out;
    return out;
  };
  /** subnet pairs a route joins without passing a security control */
  A.bypasses = () => {
    const c = cache(); if (c.byp) return c.byp;
    const out: Any[] = [], S = A.DB.subnets;
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const a = S[i], b = S[j];
      if (a.trust === b.trust && (a.scope || '') === (b.scope || '')) continue;
      const p = A.devicePath(a.id, b.id, A.isNSC);
      if (p) out.push({ a: a.id, b: b.id, via: p });
    }
    return (c.byp = out);
  };
  A.monthsSince = (s: Any) => { const d = parseD(s); if (!d) return null; return (TODAY.getFullYear() - d.getFullYear()) * 12 + TODAY.getMonth() - d.getMonth() - (TODAY.getDate() < d.getDate() ? 1 : 0); };
  /** the port a data flow uses: its own, else its service's */
  A.flowPort = (f: Any) => f.port != null && f.port !== '' && f.port !== '*' ? +f.port : A.portOf(f.service);
  /** what the rules make of a data flow */
  A.flowCheck = (f: Any) => {
    const c = cache(), key = 'fc:' + f.id; if (c[key]) return c[key];
    const F = A.host(f.from), T = A.host(f.to);
    if (!F || !T) return (c[key] = { ok: false, why: 'unknown host', rule: null, cross: false });
    const x = A.decide(F, T, A.flowPort(f));
    const sf = A.scopeOf(F), stt = A.scopeOf(T), untr = A.untrusted(A.subnetOf(F)) || A.untrusted(A.subnetOf(T));
    return (c[key] = { ok: x.allow, why: x.why, rule: x.rule, cross: sf !== stt || sf !== 'in' || untr, untrusted: untr, path: F.subnet === T.subnet ? [] : (A.devicePath(F.subnet, T.subnet) || null) });
  };

  type Add = (cat: string, sev: string, code: string, id: string, title: string, detail: string) => void;
  /** what an auditor would raise against the diagrams, the scope boundary and the data flows */
  const auditFindings = (add: Add) => {
    const DB = A.DB, m = DB.meta, rv = m.review || {}, SN = m.scopeName || 'scope', data = m.scopeData || 'In-scope data';
    const svcList = (l: Any[]) => uniq<string>(l.map((x: Any) => x.svc)).join(', ');
    // the diagram itself
    if (!DB.devices.length) add('aud', 'Medium', 'nodev', 'meta', 'No network devices recorded', 'The network diagram cannot show where traffic is controlled until the firewalls, routers and other devices between the networks are recorded.');
    const scoped = A.scopeRecorded();
    if (!scoped) add('aud', 'Medium', 'scope-none', 'meta', 'No scope boundary recorded', 'Mark the subnets or hosts that make up the ' + SN + ' so the diagrams can draw its boundary and the connections that cross it.');
    // review and sign-off
    if (!rv.reviewedOn) add('aud', 'Medium', 'rev-none', 'meta', 'Diagrams not reviewed', 'Record who reviewed the network and data flow diagrams, and when.');
    else {
      const ago = A.monthsSince(rv.reviewedOn), due = rv.nextReview && rv.nextReview < isoToday();
      if ((ago != null && ago >= (+m.reviewMonths || 6)) || due) add('aud', 'High', 'rev-stale', 'meta', 'Diagram review overdue', 'The diagrams were last reviewed on ' + fmtD(rv.reviewedOn) + (due ? ', and the next review was due ' + fmtD(rv.nextReview) : '') + '.');
      if (!rv.approvedOn) add('aud', 'Low', 'rev-approve', 'meta', 'Diagrams reviewed but not approved', 'Record who approved the diagrams once reviewed.');
      if (rv.revision && +m.revision > +rv.revision) add('aud', 'Low', 'rev-changed', 'meta', 'Register changed since the last review', 'The diagrams were reviewed at revision ' + rv.revision + '; the register is now at revision ' + m.revision + '. Review the changes and record it.');
    }
    // security control configurations
    DB.devices.filter(A.isNSC).forEach((d: Any) => {
      const ago = A.monthsSince(d.configReviewed);
      if (ago == null) add('aud', 'Medium', 'dev-review', d.id, 'Security control with no configuration review', d.name + ' filters traffic but has no configuration review on record.');
      else if (ago >= (+m.deviceReviewMonths || 6)) add('aud', 'Medium', 'dev-review', d.id, 'Security control configuration review overdue', d.name + ' was last reviewed on ' + fmtD(d.configReviewed) + ', ' + plural(ago, 'month') + ' ago.');
    });
    // routes that skip every security control
    A.bypasses().forEach((x: Any) => {
      const a = A.obj(x.a), b = A.obj(x.b), edge = A.untrusted(a) || A.untrusted(b), sc = a.scope === 'in' || b.scope === 'in';
      add('aud', edge || sc ? 'High' : 'Medium', edge ? 'edge' : 'bypass', x.a + '>' + x.b, edge ? 'Route to an untrusted network with no security control' : 'Route between networks with no security control',
        a.name + ' and ' + b.name + ' are joined through ' + x.via.map(A.nameOf).join(', ') + ' without passing a network security control.');
    });
    // allowed connections the diagram has no route for
    if (DB.devices.length) {
      const zm = A.zoneMatrix();
      DB.subnets.forEach((a: Any) => DB.subnets.forEach((b: Any) => {
        if (a.id === b.id || !zm[a.id][b.id].svcs.length || A.devicePath(a.id, b.id)) return;
        add('aud', 'Low', 'noroute', a.id + '>' + b.id, 'Allowed connection with no route on the diagram', 'The rules let ' + a.name + ' reach ' + b.name + ' on ' + zm[a.id][b.id].svcs.join(', ') + ', but no recorded device joins the two networks.');
      }));
    }
    if (scoped) {
      const inH = A.inScopeHosts(), own = A.realHosts();
      // networks that reach the scope but sit outside it
      const leak: Record<string, Any> = {};
      own.forEach((h: Any) => {
        const sc = A.scopeOf(h); if (sc === 'in' || sc === 'connected') return;
        inH.forEach((g: Any) => { const r = A.reach(h.id, g.id); if (r.length) { const k = h.subnet; leak[k] = leak[k] || { hosts: {}, to: {}, svc: [] }; leak[k].hosts[h.id] = 1; leak[k].to[g.id] = 1; leak[k].svc.push(...r); } });
      });
      Object.keys(leak).forEach(k => { const L = leak[k];
        add('aud', 'High', 'scope-leak', k, 'Network reaches the ' + SN + ' but is outside the scope', plural(Object.keys(L.hosts).length, 'host') + ' in ' + A.nameOf(k) + ' reach ' + plural(Object.keys(L.to).length, SN + ' host') + ' on ' + svcList(L.svc) + ', yet are not marked in scope or connected.'); });
      // untrusted networks
      const ext = DB.hosts.filter((h: Any) => A.untrusted(A.subnetOf(h)));
      const inbound: Record<string, Any> = {};
      ext.forEach((x: Any) => own.forEach((g: Any) => {
        const gs = A.subnetOf(g); if (!gs || A.untrusted(gs) || x.subnet === g.subnet) return;
        const r = A.reach(x.id, g.id); if (!r.length) return;
        if (A.inScope(g) && gs.trust !== 'dmz') add('aud', 'Critical', 'direct', x.id + '>' + g.id, 'Untrusted network reaches the ' + SN + ' directly', A.nameOf(x.id) + ' in ' + A.nameOf(x.subnet) + ' reaches ' + g.name + ' on ' + svcList(r) + ' without passing through a DMZ.');
        else if (gs.trust !== 'dmz') { const k = x.subnet + '>' + g.subnet; inbound[k] = inbound[k] || { svc: [], n: {} }; inbound[k].svc.push(...r); inbound[k].n[g.id] = 1; }
      }));
      Object.keys(inbound).forEach(k => { const [a, b] = k.split('>');
        add('aud', 'High', 'inbound', k, 'Inbound from an untrusted network reaches past the DMZ', A.nameOf(a) + ' reaches ' + plural(Object.keys(inbound[k].n).length, 'host') + ' in ' + A.nameOf(b) + ' on ' + svcList(inbound[k].svc) + '.'); });
      // wireless into the scope
      DB.subnets.filter((s: Any) => s.kind === 'wireless').forEach((w: Any) => {
        const r: Any[] = []; let n = 0;
        A.hostsIn(w.id).forEach((h: Any) => inH.forEach((g: Any) => { const x = A.reach(h.id, g.id); if (x.length) { n++; r.push(...x); } }));
        if (n) add('aud', 'High', 'wireless', w.id, 'Wireless network reaches the ' + SN, w.name + ' reaches the ' + SN + ' on ' + svcList(r) + '.');
      });
      // outbound from the scope that no data flow explains
      inH.filter((h: Any) => !A.untrusted(A.subnetOf(h))).forEach((h: Any) => {
        const to: string[] = [], r: Any[] = [];
        ext.forEach((x: Any) => { const y = A.reach(h.id, x.id); if (y.length && !DB.flows.some((f: Any) => f.from === h.id && f.to === x.id)) { to.push(x.id); r.push(...y); } });
        if (to.length) add('aud', 'Medium', 'outbound', h.id, 'Outbound from the ' + SN + ' that no data flow explains', h.name + ' can reach ' + to.map(A.nameOf).join(', ') + ' on ' + svcList(r) + ', and no recorded data flow needs it.');
      });
      // rules that let traffic into or out of the scope with no business need
      DB.rules.forEach((r: Any) => {
        if (r.action !== 'allow' || String(r.justification || '').trim()) return;
        const touches = inH.some((g: Any) => covers(r.dest, g) || covers(r.source, g));
        if (touches) add('aud', 'Medium', 'rule-need', r.id, 'Rule touching the ' + SN + ' with no business need', r.id + ' allows ' + A.nameOf(r.source) + ' to ' + A.nameOf(r.dest) + (r.port === '*' ? ' on every port' : ' on port ' + r.port) + ' and records no business need or approval.');
      });
      // data flows
      const sf = DB.flows.filter((f: Any) => f.scoped);
      if (!sf.length) add('aud', 'Medium', 'flow-none', 'meta', 'No ' + data.toLowerCase() + ' flows recorded', 'Record how ' + data.toLowerCase() + ' moves into, through and out of the ' + SN + ' to draw the data flow diagram.');
    }
    DB.flows.forEach((f: Any) => {
      const F = A.host(f.from), T = A.host(f.to); if (!F || !T || F.id === T.id) return;
      const x = A.flowCheck(f), svc = (f.service || 'port ' + A.flowPort(f));
      if (!x.ok) add('aud', 'Medium', 'flow-blocked', f.id, 'Data flow the rules do not permit', f.id + ' ' + (f.name || '') + ' runs from ' + F.name + ' to ' + T.name + ' on ' + svc + ', but ' + (x.rule ? x.rule + ' denies it' : 'the default denies it') + '. Either the diagram or the rules are wrong.');
      if (f.scoped && !f.encrypted && x.cross) add('aud', 'High', 'flow-clear', f.id, (f.data || data) + ' crosses a boundary unencrypted', f.id + ' carries ' + (f.data || data).toLowerCase() + ' from ' + F.name + ' to ' + T.name + ' on ' + svc + ' without encryption' + (x.untrusted ? ', over an untrusted network.' : ', across the ' + SN + ' boundary.'));
      if (f.scoped && scoped) [F, T].forEach((h: Any) => { const sc = A.scopeOf(h); if (sc !== 'in' && sc !== 'ext') add('aud', 'High', 'flow-outside', f.id + ':' + h.id, (f.data || data) + ' handled outside the ' + SN, h.name + (h === F ? ' sends ' : ' receives ') + (f.data || data).toLowerCase() + ' on ' + f.id + ' but is ' + A.scopeLabel(sc).toLowerCase() + '. A system that stores, processes or sends it belongs in the ' + SN + '.'); });
    });
  };

  /* findings */
  const SHEET_OF: Record<string, string> = { aud: 'audit', seg: 'seg', path: 'paths', cred: 'creds', cov: 'coverage', dec: 'deception' };
  /** a stable reference for a finding, the same across revisions */
  const hash = (k: string) => { let h = 5381; for (let i = 0; i < k.length; i++) h = ((h << 5) + h + k.charCodeAt(i)) >>> 0; return h.toString(36).toUpperCase().padStart(7, '0').slice(-7); };
  const refCovers = (a: string, b: string): boolean => {
    // does rule reference a take in everything b does?
    if (a === 'any' || a === '*' || !a) return true;
    if (a === b) return true;
    const ka = A.kindOf(a), kb = A.kindOf(b);
    if (!kb) return false;
    if (ka === 'vlan') { const v = A.obj(a); if (kb === 'subnet') return v.subnets.indexOf(b) >= 0; if (kb === 'host') return v.subnets.indexOf(A.obj(b).subnet) >= 0; if (kb === 'vlan') return A.obj(b).subnets.every((s: string) => v.subnets.indexOf(s) >= 0); }
    if (ka === 'subnet') { if (kb === 'host') return A.obj(b).subnet === a; }
    if (ka === 'site') { if (kb === 'subnet') return A.obj(b).site === a; if (kb === 'host') { const s = A.subnetOf(A.obj(b)); return !!s && s.site === a; } }
    return false;
  };
  A.refCovers = refCovers;
  A.ruleUse = (rid: string) => {
    const r = A.obj(rid); if (!r) return { src: 0, dst: 0 };
    return { src: A.DB.hosts.filter((h: Any) => covers(r.source, h)).length, dst: A.DB.hosts.filter((h: Any) => covers(r.dest, h)).length };
  };
  A.shadowOf = (rid: string) => {
    const rs = A.DB.rules, i = rs.findIndex((r: Any) => r.id === rid), r = rs[i];
    for (let j = 0; j < i; j++) { const q = rs[j], gq = portRange(q.port), gr = portRange(r.port); if (refCovers(q.source, r.source) && refCovers(q.dest, r.dest) && (!gq || (!!gr && gq[0] <= gr[0] && gq[1] >= gr[1]))) return q.id; }
    return null;
  };
  A.findings = () => {
    const c = cache(); if (c.findings) return c.findings;
    const out: Any[] = [], m = A.DB.meta, exp = A.exposed();
    const add = (cat: string, sev: string, code: string, id: string, title: string, detail: string) => out.push({ key: cat + ':' + code + ':' + id, cat, sev, code, id, title, detail });
    const trustRank = (s: Any) => TRUST.indexOf((s || {}).trust || 'user');
    // segmentation
    if (m.defaultAction === 'allow') add('seg', 'High', 'default', 'meta', 'Firewall default allows', 'Traffic no rule names is let through. Set the default to deny and allow what is needed.');
    A.DB.rules.forEach((r: Any) => {
      const anySrc = !r.source || r.source === 'any', anyDst = !r.dest || r.dest === 'any';
      if (r.action === 'allow' && anySrc && anyDst) add('seg', r.port === '*' ? 'Critical' : 'High', 'anyany', r.id, 'Allow from any source to any destination', r.id + ' lets any host reach any host' + (r.port === '*' ? ' on every port.' : ' on port ' + r.port + '.'));
      else if (r.action === 'allow' && r.port === '*') {
        const s = A.obj(r.source), d = A.obj(r.dest);
        const sr = s ? (A.kindOf(r.source) === 'subnet' ? s : A.kindOf(r.source) === 'host' ? A.subnetOf(s) : A.kindOf(r.source) === 'vlan' ? A.obj(s.subnets[0]) : null) : null;
        const dr = d ? (A.kindOf(r.dest) === 'subnet' ? d : A.kindOf(r.dest) === 'host' ? A.subnetOf(d) : A.kindOf(r.dest) === 'vlan' ? A.obj(d.subnets[0]) : null) : null;
        if (anySrc || anyDst || trustRank(sr) !== trustRank(dr)) add('seg', 'High', 'allport', r.id, 'Every port allowed across a boundary', r.id + ' allows ' + A.nameOf(r.source) + ' to ' + A.nameOf(r.dest) + ' on every port.');
      }
      const sh = A.shadowOf(r.id);
      if (sh) add('seg', 'Medium', 'shadow', r.id, 'Rule never applies', r.id + ' is covered by ' + sh + ' above it, so it never matches.');
      const u = A.ruleUse(r.id);
      if (!u.src || !u.dst) add('seg', 'Low', 'unused', r.id, 'Rule matches no hosts', r.id + (u.src ? ' has no destination host' : ' has no source host') + ' in the register.');
    });
    const zm = A.zoneMatrix();
    A.DB.subnets.forEach((a: Any) => A.DB.subnets.forEach((b: Any) => {
      if (a.id === b.id) return;
      const z = zm[a.id][b.id], ra = trustRank(a), rb = trustRank(b);
      if (!z.svcs.length || rb <= ra) return;
      const lat = z.svcs.filter(lateral), rl = (l: string[]) => uniq(([] as string[]).concat(...l.map(v => z.by[v] || []))).sort();
      const under = (l: string[]) => (rl(l).length ? ' under ' + rl(l).join(', ') : ' by default') + '.';
      if (lat.length) add('seg', ra <= TRUST.indexOf('user') && rb >= TRUST.indexOf('management') ? 'High' : 'Medium', 'lateral', a.id + '>' + b.id, 'Lateral movement into a more trusted network', A.nameOf(a.id) + ' reaches ' + A.nameOf(b.id) + ' on ' + lat.join(', ') + under(lat));
      else if (rb >= TRUST.indexOf('management')) add('seg', 'Low', 'cross', a.id + '>' + b.id, 'Traffic into a restricted network', A.nameOf(a.id) + ' reaches ' + A.nameOf(b.id) + ' on ' + z.svcs.join(', ') + under(z.svcs));
    }));
    // attack paths
    A.routes().forEach((r: Any) => {
      const k = r.f.id + '>' + r.o.id;
      if (r.reached && !r.touched.length && !r.honey.length) add('path', 'Critical', 'silent', k, 'Objective reachable without touching a decoy', r.f.name + ' reaches ' + r.o.name + ' in ' + plural(r.hops, 'hop') + ' and meets no decoy or honey credential on the way.');
      else if (r.reached) add('path', 'High', 'reach', k, 'Objective reachable from a foothold', r.f.name + ' reaches ' + r.o.name + ' in ' + plural(r.hops, 'hop') + '; the first tripwire is at hop ' + r.tripwire + '.');
      r.choke.filter((x: Any) => x.cut).forEach((x: Any) => add('path', 'Low', 'choke', k + ':' + x.host, 'Chokepoint on the path', A.nameOf(x.host) + ' is on every path from ' + r.f.name + ' to ' + r.o.name + '. Watch it closely, or put a decoy beside it.'));
    });
    // credentials
    const pri = A.DB.principals;
    A.DB.holdings.forEach((h: Any) => {
      const p = A.obj(h.principal), host = A.obj(h.host); if (!p || !host || p.honey || A.isDecoy(host)) return;
      const tier = A.tierOf(host);
      if (domainWide(p.id) && tier > 0) add('cred', exp[host.id] != null ? 'Critical' : 'High', 'tier0', h.id, 'Tier 0 credential on a tier ' + tier + ' host', p.name + ' (' + PRIV_NAME[p.privilege] + ') is held on ' + host.name + ' by ' + (h.storage || 'an unrecorded means') + (exp[host.id] != null ? '; a foothold reaches that host at hop ' + exp[host.id] + '.' : '.'));
    });
    pri.forEach((p: Any) => {
      if (p.honey) return;
      const hs = A.holdingsOf(p.id).filter((h: Any) => A.host(h.host) && !A.isDecoy(A.host(h.host)));
      if (p.privilege === 'local-admin' && hs.length >= 3) add('cred', 'Medium', 'spread', p.id, 'Admin credential spread across hosts', p.name + ' is held on ' + plural(hs.length, 'host') + '. One compromise exposes all of them.');
      const reachable = hs.filter((h: Any) => exp[h.host] != null);
      if (p.privilege === 'local-admin' && reachable.length) add('cred', 'Medium', 'exposed', p.id, 'Privileged credential within reach of a foothold', p.name + ' is held on ' + plural(reachable.length, 'host') + ' a foothold can take.');
    });
    A.DB.sessions.forEach((s: Any) => { if (s.delegation && s.hosts.length >= 3) add('cred', 'Medium', 'deleg', s.id, 'Delegation allowed across many hosts', s.name + ' allows delegation on ' + plural(s.hosts.length, 'host') + ' for ' + s.principals.map(A.nameOf).join(', ') + '.'); });
    // coverage
    const cv = A.coverage();
    if (cv.pl) {
      A.realHosts().filter(A.isCrown).forEach((h: Any) => { if (cv.hosts[h.id].level === 'none') add('cov', 'High', 'crown', h.id, 'Crown host with no sensor', h.name + ' carries no sensor under ' + cv.pl.name + '.'); });
      const r = A.curRoute();
      if (r && r.path) r.path.forEach((s: Any, i: number) => { const h = A.obj(s.host); if (!A.isCrown(h) && cv.hosts[s.host].level === 'none') add('cov', 'Medium', 'pathgap', s.host, 'Attack path host with no sensor', h.name + ' is hop ' + i + ' on the path from ' + r.f.name + ' and carries no sensor under ' + cv.pl.name + '.'); });
      if (cv.pct < (+m.coverageTarget || 0)) add('cov', 'Low', 'target', cv.pl.id, 'Coverage below target', cv.pl.name + ' watches ' + cv.pct + '% of hosts against a target of ' + m.coverageTarget + '%.');
    } else add('cov', 'High', 'none', 'meta', 'No sensor placement recorded', 'Record the sensors and where they sit to see what an attacker would trip.');
    // audit evidence: the diagrams, the scope boundary and the data flows
    auditFindings(add);
    // deception
    if (!A.DB.hosts.some(A.isDecoy) && !pri.some((p: Any) => p.honey)) add('dec', 'Low', 'none', 'meta', 'No decoys or honey credentials', 'Nothing in the register would show an attacker moving.');
    A.DB.hosts.filter(A.isDecoy).forEach((h: Any) => { if (exp[h.id] == null) add('dec', 'Low', 'unreached', h.id, 'Decoy no foothold reaches', h.name + ' sits where no recorded foothold can get to it.'); });
    out.sort((a, b) => SEV_RANK[a.sev] - SEV_RANK[b.sev] || (a.cat < b.cat ? -1 : a.cat > b.cat ? 1 : 0) || (a.key < b.key ? -1 : 1));
    const today = isoToday();
    out.forEach((f, i) => {
      f.n = 'F' + String(i + 1).padStart(2, '0'); f.ref = 'NET-' + hash(f.key); f.sheet = SHEET_OF[f.cat];
      f.acc = A.DB.acceptances.find((x: Any) => x.key === f.key) || null; f.accLive = !!f.acc && (!f.acc.expires || f.acc.expires >= today);
    });
    return (c.findings = out);
  };
  A.CAT_NAME = { aud: 'Audit evidence', seg: 'Segmentation', path: 'Attack path', cred: 'Credentials', cov: 'Coverage', dec: 'Deception' } as Record<string, string>;
  A.CATS = ['aud', 'seg', 'path', 'cred', 'cov', 'dec'];
  A.accepted = (key: string) => { const f = A.findings().find((x: Any) => x.key === key); return f && f.accLive ? f.acc : null; };
  A.activeFindings = () => A.findings().filter((f: Any) => !f.accLive);
  A.findingsOf = (id: string) => A.activeFindings().filter((f: Any) => f.id === id || String(f.id).split(/[>:]/).indexOf(id) >= 0);
  A.topSev = (id: string) => { const f = A.findingsOf(id); return f.length ? f[0].sev : null; };

  /* the audit crosswalk: each requirement, what the atlas checks for it, and the findings that count against it.
     Titles are short paraphrases; the standard's own text governs. */
  A.FRAMEWORKS = [['pci', 'PCI DSS 4.0.1'], ['hitrust', 'HITRUST CSF'], ['soc2', 'SOC 2 (2017 TSC)'], ['iso', 'ISO/IEC 27001:2022'], ['nist', 'NIST CSF 2.0']] as [string, string][];
  // [framework, reference, title, what the atlas checks, finding codes, evidence needed]
  A.CROSSWALK = [
    ['pci', '1.2.3', 'An accurate network diagram shows every connection between the scope and other networks, wireless included', 'Devices and their interfaces are recorded, the scope is marked, and no route skips a security control', ['nodev', 'scope-none', 'bypass', 'edge', 'noroute', 'rev-none', 'rev-stale'], 'devices'],
    ['pci', '1.2.4', 'An accurate data-flow diagram shows every flow of account data across systems and networks, kept current', 'Account data flows are recorded, agree with the rules and stay inside the scope', ['flow-none', 'flow-blocked', 'flow-outside', 'rev-none', 'rev-stale', 'rev-changed'], 'flows'],
    ['pci', '1.2.5', 'Every allowed service, protocol and port is identified, approved and has a business need', 'Each allow rule touching the scope records a business need; no any-to-any or every-port rules', ['rule-need', 'anyany', 'allport'], 'rules'],
    ['pci', '1.2.7', 'Network security control configurations are reviewed at least every six months', 'Each security control has a configuration review inside the review period', ['dev-review'], 'nsc'],
    ['pci', '1.3.1', 'Inbound traffic to the scope is limited to what is needed', 'Nothing outside the scope reaches it unless marked connected; rules into it carry a business need', ['scope-leak', 'rule-need', 'anyany', 'direct'], 'scope'],
    ['pci', '1.3.2', 'Outbound traffic from the scope is limited to what is needed', 'Every connection from the scope to an untrusted network matches a recorded data flow', ['outbound'], 'scope'],
    ['pci', '1.3.3', 'Security controls sit between every wireless network and the scope', 'No wireless network reaches the scope, and no route from one skips a security control', ['wireless', 'bypass', 'edge'], 'scope'],
    ['pci', '1.4.1', 'Security controls sit between trusted and untrusted networks', 'No route from an untrusted network skips a security control', ['edge'], 'devices'],
    ['pci', '1.4.2', 'Inbound traffic from untrusted networks reaches only systems meant to be public', 'Untrusted networks reach the DMZ and nothing past it', ['inbound', 'direct'], ''],
    ['pci', '1.4.4', 'Systems that store account data are not directly reachable from untrusted networks', 'No untrusted network reaches an in-scope host outside the DMZ', ['direct'], 'scope'],
    ['pci', '4.2.1', 'Strong cryptography protects account data over open, public networks', 'Every account data flow that leaves the scope or crosses an untrusted network is encrypted', ['flow-clear'], 'flows'],
    ['pci', '12.5.2', 'Scope is documented and confirmed at least every 12 months and on significant change', 'Scope is marked, the review is current, and nothing handling account data sits outside it', ['scope-none', 'scope-leak', 'flow-outside', 'rev-none', 'rev-stale', 'rev-changed'], 'scope'],
    ['hitrust', '01.m', 'Segregation in networks', 'Networks of different trust are separated by the rules and by a security control', ['lateral', 'anyany', 'allport', 'bypass', 'scope-leak'], ''],
    ['hitrust', '01.n', 'Network connection control', 'Connections from shared and untrusted networks, wireless included, are restricted', ['inbound', 'direct', 'edge', 'wireless'], ''],
    ['hitrust', '01.o', 'Network routing control', 'Routes and flows agree with the rules; no route skips a security control', ['flow-blocked', 'noroute', 'bypass', 'edge'], 'devices'],
    ['hitrust', '09.m', 'Network controls', 'Network devices are recorded and their configurations reviewed', ['nodev', 'dev-review', 'rev-none', 'rev-stale'], 'devices'],
    ['soc2', 'CC6.6', 'Logical access measures protect against threats from outside the system boundary', 'Untrusted networks are filtered at the edge and reach only what they should', ['edge', 'inbound', 'direct', 'outbound'], 'devices'],
    ['iso', 'A.8.20', 'Networks security', 'Network devices are recorded, reviewed and every route passes a control', ['nodev', 'dev-review', 'bypass', 'edge'], 'devices'],
    ['iso', 'A.8.21', 'Security of network services', 'Allowed services have a business need and sensitive flows are encrypted', ['rule-need', 'flow-clear'], 'rules'],
    ['iso', 'A.8.22', 'Segregation of networks', 'Networks of different trust are segregated', ['lateral', 'anyany', 'scope-leak', 'bypass'], ''],
    ['nist', 'ID.AM-03', 'Authorised network communication and data flows are represented and maintained', 'The network and data flow diagrams exist, agree with the rules and are reviewed', ['nodev', 'flow-none', 'flow-blocked', 'noroute', 'rev-none', 'rev-stale'], 'flows'],
    ['nist', 'PR.IR-01', 'Networks and environments are protected from unauthorised logical access and usage', 'Segmentation holds and untrusted networks are filtered', ['lateral', 'anyany', 'allport', 'inbound', 'direct', 'edge'], '']
  ] as [string, string, string, string, string[], string][];
  A.crosswalk = () => {
    const c = cache(); if (c.xw) return c.xw;
    const all = A.findings(), DB = A.DB;
    const need: Record<string, () => string | null> = {
      devices: () => DB.devices.length ? null : 'No network devices recorded.',
      flows: () => DB.flows.some((f: Any) => f.scoped) ? null : 'No in-scope data flows recorded.',
      rules: () => DB.rules.length ? null : 'No firewall rules recorded.',
      nsc: () => DB.devices.some(A.isNSC) ? null : 'No network security control recorded.',
      scope: () => A.scopeRecorded() ? null : 'No scope boundary recorded.'
    };
    const on = DB.meta.frameworks || [];
    const out = A.CROSSWALK.filter((x: Any) => on.indexOf(x[0]) >= 0).map(([fw, ref, title, check, codes, req]: Any) => {
      const hit = all.filter((f: Any) => codes.indexOf(f.code) >= 0), open = hit.filter((f: Any) => !f.accLive), acc = hit.filter((f: Any) => f.accLive);
      const miss = req && need[req] ? need[req]() : null;
      const worst = open.length ? Math.min(...open.map((f: Any) => SEV_RANK[f.sev])) : 9;
      const status = miss || worst <= 1 ? 'gap' : open.length ? 'partial' : 'met';
      return { fw, fwName: (A.FRAMEWORKS.find((f: Any) => f[0] === fw) || [])[1], ref, title, check, codes, status, open, acc, miss };
    });
    return (c.xw = out);
  };
  A.XW_NAME = { met: 'Met', partial: 'Partly met', gap: 'Gap' } as Record<string, string>;
  /** every connection the rules allow across the scope boundary, grouped by subnet pair and direction */
  A.crossings = () => {
    const c = cache(); if (c.cross) return c.cross;
    const rows: Record<string, Any> = {}, inH = A.inScopeHosts();
    const others = A.DB.hosts.filter((h: Any) => !A.isDecoy(h) && !A.inScope(h));
    const put = (dir: string, h: Any, g: Any, r: Any[]) => {
      const k = dir + ':' + h.subnet + '>' + g.subnet, x = rows[k] = rows[k] || { key: k, dir, from: h.subnet, to: g.subnet, svcs: [], rules: [], hosts: {}, untrusted: A.untrusted(A.subnetOf(dir === 'in' ? h : g)) };
      r.forEach((y: Any) => { x.svcs.push(y.svc); x.rules.push(y.rule || y.why); }); x.hosts[h.id] = 1; x.hosts[g.id] = 1;
    };
    inH.forEach((g: Any) => others.forEach((h: Any) => {
      const a = A.reach(h.id, g.id); if (a.length) put('in', h, g, a);
      const b = A.reach(g.id, h.id); if (b.length) put('out', g, h, b);
    }));
    const out = Object.keys(rows).map(k => { const x = rows[k]; x.svcs = uniq<string>(x.svcs).sort(); x.rules = uniq<string>(x.rules).sort();
      const rs = x.rules.map((id: string) => A.obj(id)).filter((r: Any) => r && A.kindOf(r.id) === 'rule');
      x.devices = uniq<string>(rs.map((r: Any) => r.device).filter(Boolean)); x.needs = uniq<string>(rs.map((r: Any) => r.justification).filter(Boolean)); x.n = Object.keys(x.hosts).length; return x; })
      .sort((a: Any, b: Any) => (a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : 0) || (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) || (a.to < b.to ? -1 : 1));
    return (c.cross = out);
  };
  A.crossingsCSV = () => A.toCSV([['Direction', 'From', 'To', 'Services', 'Rules', 'Enforced on', 'Business need', 'Hosts']].concat(A.crossings().map((x: Any) => [x.dir === 'in' ? 'Into the ' + A.DB.meta.scopeName : 'Out of the ' + A.DB.meta.scopeName,
    x.from + ' ' + A.nameOf(x.from), x.to + ' ' + A.nameOf(x.to), x.svcs.join('; '), x.rules.join('; '), x.devices.map(A.nameOf).join('; '), x.needs.join('; '), x.n])));
  A.crosswalkCSV = () => A.toCSV([['Framework', 'Reference', 'Requirement', 'What the atlas checks', 'Status', 'Open findings', 'Accepted findings', 'Missing evidence']].concat(A.crosswalk().map((x: Any) => [x.fwName, x.ref, x.title, x.check, A.XW_NAME[x.status],
    x.open.map((f: Any) => f.ref + ' ' + f.sev + ': ' + f.title).join('; '), x.acc.map((f: Any) => f.ref + ' ' + f.title).join('; '), x.miss || ''])));
  A.flowsCSV = () => A.toCSV([['ID', 'Name', 'Data', 'In scope', 'From', 'To', 'Service', 'Port', 'Encrypted', 'Encryption', 'Permitted by', 'Devices on the way', 'Purpose']].concat(A.DB.flows.map((f: Any) => { const x = A.flowCheck(f);
    return [f.id, f.name, f.data, f.scoped ? 'Yes' : 'No', A.nameOf(f.from), A.nameOf(f.to), f.service, A.flowPort(f), f.encrypted ? 'Yes' : 'No', f.encryption, x.ok ? (x.rule || x.why) : 'Blocked: ' + x.why, (x.path || []).map(A.nameOf).join('; '), f.purpose]; })));

  /* filters */
  A.filtersOn = () => { const st = A.st; return !!(st.q || st.subnet || st.vlan || st.kind || st.cov || st.flag); };
  A.hostPass = (h: Any) => {
    const st = A.st, q = String(st.q || '').trim().toLowerCase();
    if (st.subnet && h.subnet !== st.subnet) return false;
    if (st.vlan && A.vlansOf(h.subnet).indexOf(st.vlan) < 0) return false;
    if (st.kind && h.kind !== st.kind) return false;
    if (st.cov && A.covLevel(h.id) !== st.cov) return false;
    if (st.flag) { const r = A.curRoute(); const onPath = r && r.path && r.path.some((s: Any) => s.host === h.id); const sv = A.topSev(h.id); if (!onPath && !(sv === 'Critical' || sv === 'High')) return false; }
    if (q) { const hay = [h.id, h.name, h.address, h.os, h.owner, h.kind, (h.services || []).join(' '), A.nameOf(h.subnet)].join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
    return true;
  };
  A.visibleHosts = () => A.DB.hosts.filter(A.hostPass);

  /* KPIs */
  A.kpiData = () => {
    const r = A.curRoute(), cv = A.coverage(), F = A.activeFindings();
    return { hosts: A.realHosts().length, decoys: A.DB.hosts.filter(A.isDecoy).length, subnets: A.DB.subnets.length, rules: A.DB.rules.length, route: r, cov: cv,
      ch: F.filter((f: Any) => f.sev === 'Critical' || f.sev === 'High'), F, acc: A.findings().length - F.length,
      exposed: Object.keys(A.exposed()).filter(h => !A.isDecoy(A.obj(h))).length, tier0: A.findings().filter((f: Any) => f.code === 'tier0').length,
      xw: A.crosswalk(), gaps: A.crosswalk().filter((x: Any) => x.status === 'gap').length };
  };

  /* editing */
  A.nextId = (kind: string, list?: Any[]) => {
    const pre = A.prefixOf(kind), l = list || A.DB[A.listOf(kind)], w = kind === 'host' || kind === 'rule' ? 3 : 2;
    let n = 0; l.forEach((x: Any) => { const m = String(x.id || '').match(new RegExp('^' + pre + '(\\d+)$')); if (m) n = Math.max(n, +m[1]); });
    return pre + String(n + 1).padStart(w, '0');
  };
  A.ID_RE = /^[A-Z0-9][A-Z0-9._-]*$/;
  A.normId = (v: Any) => String(v || '').trim().toUpperCase().split(/\s+/).join('-');
  /** every place a record's ID is used, so a rename or delete reaches them */
  const refSlots = (kind: string): [string, string, boolean][] => ({
    site: [['subnets', 'site', false], ['siteLinks', 'from', false], ['siteLinks', 'to', false], ['rules', 'source', false], ['rules', 'dest', false], ['devices', 'site', false]],
    subnet: [['hosts', 'subnet', false], ['vlans', 'subnets', true], ['rules', 'source', false], ['rules', 'dest', false], ['devices', 'interfaces', true]],
    vlan: [['rules', 'source', false], ['rules', 'dest', false]],
    host: [['trust', 'from', false], ['trust', 'to', false], ['holdings', 'host', false], ['sessions', 'hosts', true], ['footholds', 'host', false], ['objectives', 'host', false], ['rules', 'source', false], ['rules', 'dest', false], ['flows', 'from', false], ['flows', 'to', false], ['decoySets', 'hosts', true]],
    principal: [['holdings', 'principal', false], ['sessions', 'principals', true], ['decoySets', 'principals', true]],
    session: [['holdings', 'session', false]],
    window: [['holdings', 'windows', true]], scenario: [],
    device: [['devices', 'links', true], ['rules', 'device', false]],
    persona: [], decoyset: [], run: [],
    sensor: [], placement: [], rule: [], trust: [], holding: [], link: [], foothold: [], objective: [], flow: []
  } as Record<string, [string, string, boolean][]>)[kind] || [];
  A.usesOf = (id: string) => {
    const kind = A.kindOf(id), out: string[] = [];
    refSlots(kind).forEach(([l, k, many]) => A.DB[l].forEach((x: Any) => { if (many ? (x[k] || []).indexOf(id) >= 0 : x[k] === id) out.push(x.id); }));
    if (kind === 'host' || kind === 'subnet' || kind === 'sensor') A.DB.placements.forEach((p: Any) => p.assignments.forEach((a: Any) => { if (a.sensor === id || a.hosts.indexOf(id) >= 0 || a.subnets.indexOf(id) >= 0) out.push(p.id); }));
    return uniq(out);
  };
  A.renameRef = (kind: string, from: string, to: string) => {
    refSlots(kind).forEach(([l, k, many]) => A.DB[l].forEach((x: Any) => { if (many) x[k] = (x[k] || []).map((v: string) => v === from ? to : v); else if (x[k] === from) x[k] = to; }));
    A.DB.placements.forEach((p: Any) => p.assignments.forEach((a: Any) => { if (a.sensor === from) a.sensor = to; a.hosts = a.hosts.map((v: string) => v === from ? to : v); a.subnets = a.subnets.map((v: string) => v === from ? to : v); }));
    if (A.DB.meta.activePlacement === from) A.DB.meta.activePlacement = to;
  };
  A.upsert = (kind: string, rec: Any, oldId: string | null) => {
    const l = A.DB[A.listOf(kind)];
    if (oldId) { const i = l.findIndex((x: Any) => x.id === oldId); if (i >= 0) l[i] = rec; else l.push(rec); if (oldId !== rec.id) A.renameRef(kind, oldId, rec.id); }
    else l.push(rec);
    A.bust();
  };
  /** delete a record; what pointed at it loses the reference, and holdings, trust and paths on a deleted host go with it */
  A.remove = (id: string) => {
    const kind = A.kindOf(id); if (!kind) return;
    const l = A.listOf(kind);
    A.DB[l] = A.DB[l].filter((x: Any) => x.id !== id);
    if (kind === 'host') { A.DB.trust = A.DB.trust.filter((t: Any) => t.from !== id && t.to !== id); A.DB.holdings = A.DB.holdings.filter((h: Any) => h.host !== id); A.DB.footholds = A.DB.footholds.filter((f: Any) => f.host !== id); A.DB.objectives = A.DB.objectives.filter((o: Any) => o.host !== id); A.DB.flows = A.DB.flows.filter((f: Any) => f.from !== id && f.to !== id); }
    if (kind === 'principal') A.DB.holdings = A.DB.holdings.filter((h: Any) => h.principal !== id);
    if (kind === 'site') A.DB.siteLinks = A.DB.siteLinks.filter((s: Any) => s.from !== id && s.to !== id);
    refSlots(kind).forEach(([ll, k, many]) => A.DB[ll].forEach((x: Any) => { if (many) x[k] = (x[k] || []).filter((v: string) => v !== id); else if (x[k] === id) x[k] = ll === 'rules' ? 'any' : ''; }));
    A.DB.placements.forEach((p: Any) => { p.assignments = p.assignments.filter((a: Any) => a.sensor !== id); p.assignments.forEach((a: Any) => { a.hosts = a.hosts.filter((v: string) => v !== id); a.subnets = a.subnets.filter((v: string) => v !== id); }); });
    if (A.st.sel === id) A.st.sel = null;
    A.bust();
  };

  /* validation */
  A.validate = (o: Any) => {
    const e: string[] = [];
    if (!o || typeof o !== 'object') return ['Top level must be an object.'];
    LISTS.forEach(([k]) => { if (o[k] != null && !Array.isArray(o[k])) e.push(k + ' must be a list.'); });
    if (e.length) return e;
    const ids: Record<string, string> = {};
    LISTS.forEach(([k, kind]) => (o[k] || []).forEach((x: Any, i: number) => {
      if (!x || x.id == null || x.id === '') { e.push(k + '[' + i + '] has no id.'); return; }
      if (!A.ID_RE.test(String(x.id))) e.push(k + ' ' + x.id + ': IDs use capitals, digits, dot, underscore and hyphen.');
      if (ids[x.id]) e.push('Duplicate id ' + x.id + '.'); ids[x.id] = kind;
    }));
    const is = (id: Any, kind: string) => ids[id] === kind;
    const any = (id: Any) => !id || id === 'any' || id === '*' || ['host', 'subnet', 'vlan', 'site'].indexOf(ids[id]) >= 0;
    (o.subnets || []).forEach((s: Any) => { if (s.site && !is(s.site, 'site')) e.push(s.id + ': unknown site ' + s.site + '.'); if (s.trust && TRUST.indexOf(s.trust) < 0) e.push(s.id + ': trust must be one of ' + TRUST.join(', ') + '.'); });
    (o.vlans || []).forEach((v: Any) => (v.subnets || []).forEach((s: string) => { if (!is(s, 'subnet')) e.push(v.id + ': unknown subnet ' + s + '.'); }));
    (o.hosts || []).forEach((h: Any) => { if (!is(h.subnet, 'subnet')) e.push(h.id + ': ' + (h.subnet ? 'unknown subnet ' + h.subnet : 'no subnet') + '.'); });
    (o.rules || []).forEach((r: Any) => {
      if (ACTIONS.indexOf(r.action) < 0) e.push(r.id + ': action must be allow or deny.');
      if (!any(r.source)) e.push(r.id + ': unknown source ' + r.source + '.'); if (!any(r.dest)) e.push(r.id + ': unknown destination ' + r.dest + '.');
      const g = r.port === '*' ? null : String(r.port).match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!(r.port === '*' || (g && +g[1] <= 65535 && (!g[2] || (+g[2] <= 65535 && +g[2] >= +g[1]))))) e.push(r.id + ': port must be 0 to 65535, a range such as 8000-8100, or *.');
    });
    (o.trust || []).forEach((t: Any) => { if (!is(t.from, 'host')) e.push(t.id + ': unknown host ' + t.from + '.'); if (!is(t.to, 'host')) e.push(t.id + ': unknown host ' + t.to + '.'); });
    (o.holdings || []).forEach((h: Any) => { if (!is(h.principal, 'principal')) e.push(h.id + ': unknown principal ' + h.principal + '.'); if (!is(h.host, 'host')) e.push(h.id + ': unknown host ' + h.host + '.'); if (h.session && !is(h.session, 'session')) e.push(h.id + ': unknown session policy ' + h.session + '.'); });
    (o.principals || []).forEach((p: Any) => { if (p.privilege && PRIVS.indexOf(p.privilege) < 0) e.push(p.id + ': privilege must be one of ' + PRIVS.join(', ') + '.'); });
    (o.sessions || []).forEach((s: Any) => { (s.principals || []).forEach((p: string) => { if (!is(p, 'principal')) e.push(s.id + ': unknown principal ' + p + '.'); }); (s.hosts || []).forEach((h: string) => { if (!is(h, 'host')) e.push(s.id + ': unknown host ' + h + '.'); }); });
    (o.placements || []).forEach((p: Any) => (p.assignments || []).forEach((a: Any) => {
      if (!is(a.sensor, 'sensor')) e.push(p.id + ': unknown sensor ' + a.sensor + '.');
      (a.hosts || []).forEach((h: string) => { if (!is(h, 'host')) e.push(p.id + ': unknown host ' + h + '.'); }); (a.subnets || []).forEach((s: string) => { if (!is(s, 'subnet')) e.push(p.id + ': unknown subnet ' + s + '.'); });
    }));
    (o.siteLinks || []).forEach((s: Any) => { if (!is(s.from, 'site') || !is(s.to, 'site')) e.push(s.id + ': links two sites the register does not hold.'); });
    (o.footholds || []).concat(o.objectives || []).forEach((f: Any) => { if (!is(f.host, 'host')) e.push(f.id + ': unknown host ' + f.host + '.'); });
    (o.subnets || []).forEach((s: Any) => { if (s.kind && SUBNET_KINDS.indexOf(s.kind) < 0) e.push(s.id + ': network kind must be one of ' + SUBNET_KINDS.join(', ') + '.'); if (s.scope && SCOPES.indexOf(s.scope) < 0) e.push(s.id + ': scope must be in, connected or out.'); });
    (o.hosts || []).forEach((h: Any) => { if (h.scope && SCOPES.indexOf(h.scope) < 0) e.push(h.id + ': scope must be in, connected or out.'); });
    (o.devices || []).forEach((d: Any) => {
      if (d.kind && DEVICE_KINDS.indexOf(d.kind) < 0) e.push(d.id + ': kind must be one of ' + DEVICE_KINDS.join(', ') + '.');
      if (d.site && !is(d.site, 'site')) e.push(d.id + ': unknown site ' + d.site + '.');
      (d.interfaces || []).forEach((s: string) => { if (!is(s, 'subnet')) e.push(d.id + ': unknown subnet ' + s + '.'); });
      (d.links || []).forEach((x: string) => { if (!is(x, 'device')) e.push(d.id + ': unknown device ' + x + '.'); });
      if (d.configReviewed && !parseD(d.configReviewed)) e.push(d.id + ': review date must be YYYY-MM-DD.');
    });
    (o.rules || []).forEach((r: Any) => { if (r.device && !is(r.device, 'device')) e.push(r.id + ': unknown device ' + r.device + '.'); });
    (o.flows || []).forEach((f: Any) => { if (!is(f.from, 'host')) e.push(f.id + ': unknown host ' + f.from + '.'); if (!is(f.to, 'host')) e.push(f.id + ': unknown host ' + f.to + '.'); });
    (o.holdings || []).forEach((h: Any) => (h.windows || []).forEach((w: string) => { if (!is(w, 'window')) e.push(h.id + ': unknown activity window ' + w + '.'); }));
    (o.decoySets || []).forEach((d: Any) => { (d.hosts || []).forEach((h: string) => { if (!is(h, 'host')) e.push(d.id + ': unknown host ' + h + '.'); }); (d.principals || []).forEach((p: string) => { if (!is(p, 'principal')) e.push(d.id + ': unknown principal ' + p + '.'); }); });
    (o.personas || []).forEach((p: Any) => { ['opsec', 'greed', 'decoyAware', 'harvest'].forEach(k => { if (p[k] != null && p[k] !== '' && (num(p[k]) == null || +p[k] < 0 || +p[k] > 1)) e.push(p.id + ': ' + k + ' must be 0 to 1.'); }); if (p.patience != null && p.patience !== '' && (num(p.patience) == null || +p.patience < 1)) e.push(p.id + ': patience must be 1 or more.'); });
    return e;
  };

  /* change list, for the save bar and revisions */
  const short = (v: Any) => { let s = typeof v === 'string' ? v : JSON.stringify(v); if (s === undefined) s = '(none)'; return s.length > 60 ? s.slice(0, 59) + '…' : s; };
  A.diffLines = (a: Any, b: Any) => {
    const out: Any[] = [];
    LISTS.forEach(([k, kind]) => {
      const X: Record<string, Any> = {}, Y: Record<string, Any> = {};
      (a[k] || []).forEach((x: Any) => { if (x && x.id != null) X[x.id] = x; }); (b[k] || []).forEach((x: Any) => { if (x && x.id != null) Y[x.id] = x; });
      Object.keys(Y).forEach(id => {
        if (!X[id]) { out.push({ t: 'add', text: KIND_NAME[kind][0] + ' ' + id + ' added' + (Y[id].name ? ': ' + Y[id].name : '') }); return; }
        uniq(Object.keys(X[id]).concat(Object.keys(Y[id]))).forEach(f => { const x = JSON.stringify(X[id][f] ?? null), y = JSON.stringify(Y[id][f] ?? null); if (x !== y) out.push({ t: 'chg', text: id + ' ' + f + ': ' + short(X[id][f]) + ' → ' + short(Y[id][f]) }); });
      });
      Object.keys(X).forEach(id => { if (!Y[id]) out.push({ t: 'del', text: KIND_NAME[kind][0] + ' ' + id + ' removed' + (X[id].name ? ': ' + X[id].name : '') }); });
    });
    const ma = a.meta || {}, mb = b.meta || {};
    uniq(Object.keys(ma).concat(Object.keys(mb))).forEach(k => { if (k === 'revision' || k === 'updated') return; if (JSON.stringify(ma[k]) !== JSON.stringify(mb[k])) out.push({ t: 'chg', text: 'Settings ' + k + ': ' + short(ma[k]) + ' → ' + short(mb[k]) }); });
    const ka = JSON.stringify(a.acceptances || []), kb = JSON.stringify(b.acceptances || []);
    if (ka !== kb) out.push({ t: 'chg', text: 'Risk acceptances changed' });
    return out;
  };
  A.fileStem = () => (String(A.DB.meta.org || 'network').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'network') + '-network-atlas-rev' + A.DB.meta.revision + (A.isDirty() ? '-draft' : '') + '-' + isoToday();

  /* forms (the same reading of a form the atlases use) */
  A.formVals = formVals;

  /* CSV */
  A.toCSV = toCSV;
  A.parseCSV = (text: string) => {
    text = String(text || '').replace(/^\uFEFF/, '');
    const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
      if (c === '"') { q = true; continue; } if (c === ',') { row.push(cell); cell = ''; continue; } if (c === '\r') continue;
      if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; } cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== '')).map(r => r.map(x => /^'[=+\-@\t\r]/.test(x) ? x.slice(1) : x));
  };
  A.CSV_KINDS = ['host', 'subnet', 'vlan', 'rule', 'device', 'flow', 'trust', 'principal', 'holding', 'sensor', 'site'];
  const cellOf = (f: Field, v: Any) => f[2] === 'refs' || f[2] === 'list' ? (v || []).join('; ') : f[2] === 'bool' ? (v ? 'Yes' : 'No') : v == null ? '' : v;
  A.kindCSV = (kind: string, ids?: string[] | null) => {
    const fs = FIELDS[kind], l = A.DB[A.listOf(kind)].filter((x: Any) => !ids || ids.indexOf(x.id) >= 0);
    return A.toCSV([['ID'].concat(fs.map(f => f[1]))].concat(l.map((x: Any) => [x.id].concat(fs.map(f => cellOf(f, x[f[0]]))))));
  };
  A.templateCSV = (kind: string) => A.toCSV([['ID'].concat(FIELDS[kind].map(f => f[1]))]);
  A.findingsCSV = () => A.toCSV([['Reference', 'Severity', 'Area', 'Record', 'Finding', 'Detail', 'Accepted by', 'Review by']].concat(A.findings().map((f: Any) => [f.ref, f.sev, A.CAT_NAME[f.cat], f.id === 'meta' ? '' : f.id, f.title, f.detail, f.accLive ? f.acc.owner : '', f.accLive ? f.acc.expires : ''])));
  A.reachCSV = () => {
    const rows: Any[][] = [['From subnet', 'To subnet', 'Services', 'Rules', 'Host pairs']], zm = A.zoneMatrix();
    A.DB.subnets.forEach((a: Any) => A.DB.subnets.forEach((b: Any) => { if (a.id !== b.id) { const z = zm[a.id][b.id]; rows.push([a.id + ' ' + a.name, b.id + ' ' + b.name, z.svcs.join('; '), z.rules.join('; '), z.pairs]); } }));
    return A.toCSV(rows);
  };
  A.coverageCSV = () => { const cv = A.coverage(); return A.toCSV([['Host', 'Name', 'Subnet', 'Kind', 'Coverage', 'Sensors']].concat(A.DB.hosts.map((h: Any) => [h.id, h.name, h.subnet, h.kind, cv.hosts[h.id].level, cv.hosts[h.id].sensors.join('; ')]))); };
  /** plan a CSV import against a copy of the register: rows match by ID, then by name; empty cells leave values alone */
  A.planImport = (text: string, kindWanted: string) => {
    const rows = A.parseCSV(text);
    if (rows.length < 2) return { error: 'The file has no data rows.' };
    const head = rows[0].map((x: string) => String(x).trim().toLowerCase());
    let kind = kindWanted;
    if (kind === 'auto') {
      const score = (k: string) => FIELDS[k].filter(f => head.indexOf(f[1].toLowerCase()) >= 0 || head.indexOf(f[0].toLowerCase()) >= 0).length;
      kind = A.CSV_KINDS.slice().sort((a: string, b: string) => score(b) - score(a))[0];
      if (!score(kind)) return { error: 'Could not tell what the file holds from its headings. Pick the kind and try again.' };
    }
    const fs = FIELDS[kind], col: Record<string, number> = {};
    const idCol = head.indexOf('id');
    fs.forEach(f => { const i = head.indexOf(f[1].toLowerCase()); const j = head.indexOf(f[0].toLowerCase()); if (i >= 0) col[f[0]] = i; else if (j >= 0) col[f[0]] = j; });
    if (idCol < 0 && col.name == null) return { error: 'No ID or Name column found. Download the template to see the headings.' };
    const db = A.normalise(clone(A.DB)), l = db[A.listOf(kind)], warn: string[] = [];
    let add = 0, upd = 0;
    const nameIx = (k: string, v: string) => { const ll = db[A.listOf(k)] || []; const id = A.normId(v); return (ll.find((x: Any) => x.id === id) || ll.find((x: Any) => String(x.name || '').toLowerCase() === v.toLowerCase()) || {}).id; };
    rows.slice(1).forEach((r: string[], ri: number) => {
      const line = ri + 2, get = (k: string) => col[k] == null ? '' : String(r[col[k]] ?? '').trim();
      const id = idCol >= 0 ? A.normId(r[idCol]) : '', name = get('name');
      let x = (id && l.find((y: Any) => y.id === id)) || (name && l.find((y: Any) => String(y.name || '').toLowerCase() === name.toLowerCase())) || null;
      if (!x) { x = { id: id || A.nextId(kind, l) }; l.push(x); add++; } else upd++;
      fs.forEach(f => {
        const v = get(f[0]); if (v === '') return;
        if (f[2] === 'num') { const n = num(v); if (n == null) warn.push('Row ' + line + ': ' + f[1] + ' "' + v + '" is not a number.'); else x[f[0]] = n; }
        else if (f[2] === 'port') x[f[0]] = v === '*' || /^any$/i.test(v) ? '*' : /^\d+\s*-\s*\d+$/.test(v) ? v.replace(/\s/g, '') : num(v) == null ? (warn.push('Row ' + line + ': port "' + v + '" is not a number or range.'), x[f[0]]) : +v;
        else if (f[2] === 'bool') x[f[0]] = /^(y|yes|true|1)$/i.test(v);
        else if (f[2] === 'date') { const d = parseD(v); if (!d) warn.push('Row ' + line + ': ' + f[1].toLowerCase() + ' "' + v + '" is not a date (YYYY-MM-DD).'); else x[f[0]] = iso(d); }
        else if (f[2] === 'list') x[f[0]] = v.split(/\s*[;|]\s*/).filter(Boolean);
        else if (f[2] === 'refs') x[f[0]] = v.split(/\s*[;|]\s*/).filter(Boolean).map((t: string) => { const rid = nameIx(f[3], t); if (!rid) warn.push('Row ' + line + ': ' + f[1].toLowerCase() + ' "' + t + '" not found.'); return rid; }).filter(Boolean);
        else if (f[2] === 'ref') { const rid = nameIx(f[3], v); if (!rid) warn.push('Row ' + line + ': ' + f[1].toLowerCase() + ' "' + v + '" not found.'); else x[f[0]] = rid; }
        else if (f[2] === 'refany') { if (/^any$/i.test(v)) x[f[0]] = 'any'; else { const rid = ['host', 'subnet', 'vlan', 'site'].map(k => nameIx(k, v)).find(Boolean); if (!rid) warn.push('Row ' + line + ': ' + f[1].toLowerCase() + ' "' + v + '" not found.'); else x[f[0]] = rid; } }
        else if (f[2] === 'sel') { const opt = (f[3] as string[]).find(o => o.toLowerCase() === v.toLowerCase()); if (opt == null) warn.push('Row ' + line + ': ' + f[1].toLowerCase() + ' "' + v + '" is not one of ' + (f[3] as string[]).filter(Boolean).join(', ') + '.'); else x[f[0]] = opt; }
        else x[f[0]] = v;
      });
      if (kind === 'host' && !x.services) x.services = [];
      if (kind === 'rule') { if (!x.action) x.action = 'allow'; if (!x.source) x.source = 'any'; if (!x.dest) x.dest = 'any'; if (x.port == null) x.port = '*'; }
    });
    A.normalise(db);
    const errors = A.validate(db);
    return { kind, rows: rows.length - 1, cols: Object.keys(col).length + (idCol >= 0 ? 1 : 0), add, upd, warn, errors, blocked: errors.length > 0, db };
  };

  /* named views: a sheet with its filters, layers and selection, as a short code that can be shared */
  const VIEW_KEYS = ['view', 'q', 'subnet', 'vlan', 'kind', 'cov', 'flag', 'proj', 'layers', 'foothold', 'objective', 'placement', 'sel', 'reg', 'fsev', 'fcat', 'timeCtx', 'xwf', 'ndAll', 'ndSite'];
  A.VIEW_KEYS = VIEW_KEYS;
  A.viewState = () => { const o: Any = {}; VIEW_KEYS.forEach(k => { const v = A.st[k]; if (v !== undefined && v !== null && v !== '' && v !== false) o[k] = v; }); return o; };
  A.viewCode = (o?: Any) => { const s = JSON.stringify(o || A.viewState()); const b = btoa(unescape(encodeURIComponent(s))); return 'NV1.' + b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  A.readViewCode = (code: string) => {
    const m = String(code || '').trim().match(/^NV1\.([A-Za-z0-9_-]+)$/); if (!m) return null;
    try { const b = m[1].replace(/-/g, '+').replace(/_/g, '/'); const o = JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4))))); return o && typeof o === 'object' ? o : null; } catch { return null; }
  };
  A.applyView = (o: Any) => { VIEW_KEYS.forEach(k => { if (k === 'layers') A.st.layers = Object.assign({ trust: true, reach: false, creds: false, path: true }, o.layers || {}); else A.st[k] = o[k] ?? (k === 'view' ? A.st.view : ['flag', 'ndAll'].indexOf(k) >= 0 ? false : ''); }); A.bust(); };

  /* scenarios: what-if copies of the register, kept beside it */
  /** the register without the lists a scenario does not carry */
  A.scenarioBody = (db?: Any) => { const o = clone(db || A.DB); delete o.scenarios; delete o.runs; delete o.history; return o; };
  /** the headline figures for a register, for a scenario beside the live one */
  A.scenarioMetrics = (reg: Any, simCfg?: Any, sim?: (X: Any, c: Any) => Any) => {
    const X = createNetAtlas(reg, iso(TODAY));
    X.st.timeCtx = A.st.timeCtx; X.bust();
    const K = X.kpiData(), r = K.route, cv = K.cov;
    const out: Any = { hosts: K.hosts, rules: X.DB.rules.length, devices: X.DB.devices.length, reached: r ? r.reached : null, hops: r && r.reached ? r.hops : null, tripwire: r ? r.tripwire : null,
      coverage: cv.pl ? cv.pct : null, findings: K.F.length, critHigh: K.ch.length, gaps: K.gaps, tier0: K.tier0 };
    if (simCfg && sim) { const s = sim(X, simCfg); out.simReached = s ? s.rate.reached : null; out.simAlarm = s ? s.alarmRate : null; }
    return out;
  };
  return A;
}
