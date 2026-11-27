// Tool importers for the Network Atlas. Each parser reads one export the way the tool
// writes it and returns a Batch: networks, hosts, devices and rules in plain terms
// (addresses as CIDRs or ranges, ports as numbers). planBatch in importPlan.ts then
// matches the batch to the register by address, CIDR and name.
//
// Scanners: Nmap XML, Nessus (.nessus XML and CSV), Qualys CSV.
// Firewalls: Palo Alto PAN-OS XML, FortiGate CLI, Cisco ASA, Juniper Junos (set form
// and XML), pfSense config.xml.
// Cloud: AWS (describe-* JSON), Azure (az CLI or ARM JSON), GCP (gcloud JSON).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { at, atAll, deep, kid, kids, members, parseXML, txt, type XNode } from './xml';
import { cidrText, hostOf, intToIp, ipToInt, isPrivate, isV6, parseCidr, parseRange } from './ip';

type Any = any;
export type Port = { proto: string; from: number; to: number } | 'any';
export interface INet { cidr: string; name?: string; zone?: string; kind?: string; trust?: string }
export interface IHost { address: string; name?: string; os?: string; ports: { port: number; proto: string; name?: string }[]; tags?: string[]; kind?: string; note?: string; cloud?: Record<string, string> }
export interface IRule { name: string; action: 'allow' | 'deny'; src: string[]; dst: string[]; ports: Port[]; device: string; description?: string; disabled?: boolean; srcZones?: string[]; dstZones?: string[] }
export interface IDevice { name: string; kind: string; vendor: string; model?: string; address?: string; nets: string[]; zones: Record<string, string[]> }
export interface Batch { format: string; label: string; nets: INet[]; hosts: IHost[]; rules: IRule[]; devices: IDevice[]; warnings: string[] }

export const FORMATS: [string, string][] = [
  ['nmap', 'Nmap XML'], ['nessus', 'Nessus (.nessus XML)'], ['nessuscsv', 'Nessus CSV'], ['qualys', 'Qualys CSV'],
  ['panos', 'Palo Alto PAN-OS XML'], ['fortigate', 'FortiGate configuration'], ['asa', 'Cisco ASA configuration'], ['junos', 'Juniper Junos (set or XML)'], ['pfsense', 'pfSense config.xml'],
  ['aws', 'AWS (describe-* JSON)'], ['azure', 'Azure (az CLI or ARM JSON)'], ['gcp', 'GCP (gcloud JSON)']];

const empty = (format: string): Batch => ({ format, label: (FORMATS.find(f => f[0] === format) || [format, format])[1], nets: [], hosts: [], rules: [], devices: [], warnings: [] });
const uniq = <T,>(l: T[]) => Array.from(new Set(l));
const tcp = (from: number, to = from): Port => ({ proto: 'TCP', from, to });
const udp = (from: number, to = from): Port => ({ proto: 'UDP', from, to });
/** "443", "8000-8100", "80,443" */
const portList = (s: string, proto: string): Port[] => String(s || '').split(/[\s,]+/).filter(Boolean).flatMap(p => {
  const m = p.split(':')[0].match(/^(\d+)(?:-(\d+))?$/);
  return m ? [{ proto, from: +m[1], to: +(m[2] || m[1]) }] : [];
});

/** a network's trust from what it is called */
export function guessTrust(text: string, cidr?: string): string {
  const t = String(text || '').toLowerCase();
  if (/untrust|outside|internet|external|\bwan\b|public|isp/.test(t)) return 'external';
  if (/guest|visitor|byod/.test(t)) return 'external';
  if (/dmz|perimeter|edge|web/.test(t)) return 'dmz';
  if (/pci|cde|card|restricted|secure|vault|core/.test(t)) return 'restricted';
  if (/mgmt|manage|oob|admin|infra/.test(t)) return 'management';
  if (/inside|trust|lan|internal|corp|user|office|staff|wifi|wireless|wlan|vpn/.test(t)) return 'user';
  if (cidr) { const c = parseCidr(cidr); if (c && c.prefix > 0 && !isPrivate(intToIp(c.base))) return 'external'; }
  return 'server';
}
export function guessNetKind(text: string, cidr?: string): string {
  const t = String(text || '').toLowerCase();
  if (cidr && cidrText(cidr) === '0.0.0.0/0') return 'internet';
  if (/wifi|wireless|wlan|ssid|guest/.test(t)) return 'wireless';
  if (/vpn|remote|ipsec|ssl-?vpn|tunnel/.test(t)) return 'vpn';
  if (/internet|\bwan\b|outside|untrust|isp/.test(t)) return 'internet';
  if (/partner|vendor|third|b2b|processor/.test(t)) return 'partner';
  return 'wired';
}

/* ---------- detection ---------- */

export function detect(text: string, name = ''): string | null {
  const t = String(text || '').replace(/^\uFEFF/, '').trimStart(), head = t.slice(0, 4000), ln = name.toLowerCase();
  if (/^[[{]/.test(t)) {
    try {
      const j = JSON.parse(t), first = Array.isArray(j) ? j[0] : j, keys = Object.keys(first || {}).join(' ');
      if (/Reservations|SecurityGroups|Subnets|Vpcs|InternetGateways/.test(keys) || (first && first.GroupId)) return 'aws';
      if (/securityRules|addressSpace|privateIps|\$schema/.test(keys) || (first && first.properties) || (j && j.resources)) return 'azure';
      if (/ipCidrRange|networkInterfaces|allowed|denied|sourceRanges/.test(keys) || (first && /compute#/.test(first.kind || ''))) return 'gcp';
    } catch { /* not JSON */ }
    return null;
  }
  if (/<nmaprun[\s>]/.test(head)) return 'nmap';
  if (/<NessusClientData/.test(head)) return 'nessus';
  if (/<pfsense[\s>]/.test(head)) return 'pfsense';
  if (/<configuration[\s>]/.test(head) && /junos|<security>|<system>|<interfaces>/.test(t.slice(0, 20000))) return 'junos';
  if (/<config[\s>]/.test(head) && /<devices>|<shared>|<rulebase>/.test(t.slice(0, 40000))) return 'panos';
  if (/^\s*config (system|firewall) /m.test(head) || /#config-version=FG/.test(head)) return 'fortigate';
  if (/^(set|deactivate) (system|security|interfaces|applications) /m.test(t.slice(0, 20000))) return 'junos';
  if (/^ASA Version|^: Saved|^access-list \S+ extended|^object(-group)? (network|service) /m.test(t.slice(0, 20000))) return 'asa';
  if (/(^|\n)\s*"?Plugin ID"?\s*,/.test(head)) return 'nessuscsv';
  if (/"?QID"?\s*,|"?IP"?\s*,\s*"?DNS"?\s*,\s*"?NetBIOS"?/.test(head)) return 'qualys';
  if (ln.endsWith('.nessus')) return 'nessus';
  return null;
}

export function parseTool(format: string, text: string): Batch {
  const t = String(text || '').replace(/^\uFEFF/, '');
  switch (format) {
    case 'nmap': return nmap(t);
    case 'nessus': return nessusXml(t);
    case 'nessuscsv': return nessusCsv(t);
    case 'qualys': return qualys(t);
    case 'panos': return panos(t);
    case 'fortigate': return fortigate(t);
    case 'asa': return asa(t);
    case 'junos': return junos(t);
    case 'pfsense': return pfsense(t);
    case 'aws': return aws(t);
    case 'azure': return azure(t);
    case 'gcp': return gcp(t);
  }
  throw new Error('Unknown format ' + format);
}

/* ---------- CSV (the same reading the register import uses) ---------- */

export function csvRows(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') { q = true; continue; } if (c === ',') { row.push(cell); cell = ''; continue; } if (c === '\r') continue;
    if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; } cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
}

/* ---------- scanners ---------- */

function addHost(b: Batch, ix: Record<string, IHost>, address: string, patch: Partial<IHost>) {
  if (!address || ipToInt(address) == null) { if (address && isV6(address)) b.warnings.push('IPv6 host ' + address + ' skipped.'); return null; }
  let h = ix[address];
  if (!h) { h = ix[address] = { address, ports: [] }; b.hosts.push(h); }
  if (patch.name && !h.name) h.name = patch.name;
  if (patch.os && !h.os) h.os = patch.os;
  (patch.ports || []).forEach(p => { if (!h!.ports.some(x => x.port === p.port && x.proto === p.proto)) h!.ports.push(p); });
  return h;
}

function nmap(text: string): Batch {
  const b = empty('nmap'), ix: Record<string, IHost> = {}, root = parseXML(text);
  deep(root, 'host').forEach(h => {
    const st = kid(h, 'status'); if (st && st.attrs.state !== 'up') return;
    const addr = kids(h, 'address').find(a => a.attrs.addrtype === 'ipv4');
    if (!addr) return;
    const names = deep(h, 'hostname'), name = (names.find(n => n.attrs.type === 'user') || names[0])?.attrs.name;
    const ports = deep(h, 'port').filter(p => (kid(p, 'state')?.attrs.state || '') === 'open')
      .map(p => ({ port: +p.attrs.portid, proto: (p.attrs.protocol || 'tcp').toUpperCase(), name: kid(p, 'service')?.attrs.name }));
    const os = deep(h, 'osmatch')[0]?.attrs.name;
    addHost(b, ix, addr.attrs.addr, { name: name ? name.split('.')[0].toUpperCase() : undefined, os, ports });
  });
  if (!b.hosts.length) b.warnings.push('No live hosts with an IPv4 address in the scan.');
  return b;
}

function nessusXml(text: string): Batch {
  const b = empty('nessus'), ix: Record<string, IHost> = {}, root = parseXML(text);
  deep(root, 'ReportHost').forEach(rh => {
    const tag = (n: string) => (kids(kid(rh, 'HostProperties'), 'tag').find(t => t.attrs.name === n)?.text || '').trim();
    const ip = tag('host-ip') || rh.attrs.name, fqdn = tag('host-fqdn') || tag('hostname'), nb = tag('netbios-name');
    const ports = kids(rh, 'ReportItem').filter(r => +r.attrs.port > 0).map(r => ({ port: +r.attrs.port, proto: (r.attrs.protocol || 'tcp').toUpperCase(), name: r.attrs.svc_name }));
    addHost(b, ix, ip, { name: (nb || (fqdn ? fqdn.split('.')[0] : '')).toUpperCase() || undefined, os: tag('operating-system').split('\n')[0] || undefined, ports });
  });
  return b;
}

function headIndex(rows: string[][], must: string[]) {
  const i = rows.findIndex(r => must.every(m => r.some(c => c.trim().toLowerCase() === m.toLowerCase())));
  return i;
}

function nessusCsv(text: string): Batch {
  const b = empty('nessuscsv'), ix: Record<string, IHost> = {}, rows = csvRows(text), hi = headIndex(rows, ['Plugin ID']);
  if (hi < 0) { b.warnings.push('No Plugin ID heading found.'); return b; }
  const H = rows[hi].map(c => c.trim().toLowerCase()), col = (...n: string[]) => n.map(x => H.indexOf(x)).find(i => i >= 0) ?? -1;
  const cHost = col('ip address', 'host ip', 'host'), cPort = col('port'), cProto = col('protocol'), cPid = col('plugin id'), cOut = col('plugin output'), cDns = col('dns name', 'fqdn'), cNb = col('netbios name');
  rows.slice(hi + 1).forEach(r => {
    const ip = (r[cHost] || '').trim(); if (ipToInt(ip) == null) return;
    const port = +(r[cPort] || 0), proto = (r[cProto] || 'tcp').toUpperCase(), pid = (r[cPid] || '').trim(), out = r[cOut] || '';
    const os = pid === '11936' ? (out.match(/Remote operating system\s*:\s*([^\n]+)/i) || [])[1] : undefined;
    const name = ((cNb >= 0 && r[cNb]) || (cDns >= 0 && r[cDns] ? r[cDns].split('.')[0] : '')).toUpperCase() || undefined;
    addHost(b, ix, ip, { name, os: os?.trim(), ports: port > 0 ? [{ port, proto }] : [] });
  });
  return b;
}

function qualys(text: string): Batch {
  const b = empty('qualys'), ix: Record<string, IHost> = {}, rows = csvRows(text), hi = headIndex(rows, ['IP']);
  if (hi < 0) { b.warnings.push('No IP heading found.'); return b; }
  const H = rows[hi].map(c => c.trim().toLowerCase()), col = (n: string) => H.indexOf(n);
  const cIp = col('ip'), cDns = col('dns'), cNb = col('netbios'), cOs = col('os'), cPort = col('port'), cProto = col('protocol');
  rows.slice(hi + 1).forEach(r => {
    const ip = (r[cIp] || '').trim(); if (ipToInt(ip) == null) return;
    const port = cPort >= 0 ? +(r[cPort] || 0) : 0, proto = (cProto >= 0 && r[cProto] || 'tcp').toUpperCase();
    const name = ((cNb >= 0 && r[cNb]) || (cDns >= 0 && r[cDns] ? r[cDns].split('.')[0] : '')).toUpperCase() || undefined;
    addHost(b, ix, ip, { name, os: cOs >= 0 ? (r[cOs] || '').trim() || undefined : undefined, ports: port > 0 ? [{ port, proto }] : [] });
  });
  return b;
}

/* ---------- firewalls: shared object resolution ---------- */

/** address and service objects, groups, and the names a vendor predefines */
class Objects {
  addr: Record<string, string[]> = {};
  agrp: Record<string, string[]> = {};
  svc: Record<string, Port[]> = {};
  sgrp: Record<string, string[]> = {};
  constructor(public builtinSvc: Record<string, Port[]> = {}, public anyNames: string[] = ['any']) {}
  /** to CIDRs and ranges; an unknown name comes back as "?name" */
  addrs(name: string, seen: Record<string, boolean> = {}): string[] {
    const n = String(name || '').trim();
    if (!n || this.anyNames.indexOf(n.toLowerCase()) >= 0) return ['any'];
    if (seen[n]) return []; seen[n] = true;
    if (this.addr[n]) return this.addr[n];
    if (this.agrp[n]) return uniq(this.agrp[n].flatMap(m => this.addrs(m, seen)));
    const c = cidrText(n); if (c) return [c];
    if (parseRange(n)) return [n];
    return ['?' + n];
  }
  ports(name: string, seen: Record<string, boolean> = {}): Port[] | null {
    const n = String(name || '').trim();
    if (!n || this.anyNames.indexOf(n.toLowerCase()) >= 0) return ['any'];
    if (seen[n]) return []; seen[n] = true;
    if (this.svc[n]) return this.svc[n];
    if (this.sgrp[n]) { const l = this.sgrp[n].map(m => this.ports(m, seen)); return l.some(x => x == null) ? null : uniq(([] as Port[]).concat(...(l as Port[][]))); }
    if (this.builtinSvc[n] || this.builtinSvc[n.toUpperCase()] || this.builtinSvc[n.toLowerCase()]) return this.builtinSvc[n] || this.builtinSvc[n.toUpperCase()] || this.builtinSvc[n.toLowerCase()];
    return null;
  }
}
const named = (cidrs: string[], name: string) => cidrs.map(c => /\/32$/.test(c) && !c.includes('#') ? c + '#' + name : c);
/** rule ports from a list of service names; an unknown one is a warning and the rule keeps the rest */
function svcPorts(o: Objects, names: string[], b: Batch, rule: string): Port[] {
  const out: Port[] = [];
  names.forEach(n => { const p = o.ports(n); if (p == null) b.warnings.push(rule + ': unknown service ' + n + ', left out.'); else out.push(...p); });
  return out.some(p => p === 'any') ? ['any'] : out;
}
/** the networks on a device's interfaces, by zone. An untrusted zone (outside, untrust,
    WAN) stands for the internet beyond its link network. */
function guessDeviceNets(ifaces: Record<string, string>, zoneOf: Record<string, string>, b?: Batch) {
  const zones: Record<string, string[]> = {}, nets: string[] = [];
  Object.keys(ifaces).forEach(i => { const c = cidrText(ifaces[i]); if (!c) return; nets.push(c); const z = zoneOf[i] || i; (zones[z] = zones[z] || []).push(c); });
  Object.keys(zones).forEach(z => { if (guessTrust(z) === 'external' && guessNetKind(z) === 'internet') { zones[z] = ['0.0.0.0/0']; nets.push('0.0.0.0/0');
    if (b && !b.nets.some(n => n.cidr === '0.0.0.0/0')) b.nets.push({ cidr: '0.0.0.0/0', name: 'Internet', kind: 'internet', trust: 'external' }); } });
  return { nets: uniq(nets), zones };
}
function ifaceNets(b: Batch, ifaces: Record<string, string>, zoneOf: Record<string, string>, label: Record<string, string> = {}) {
  Object.keys(ifaces).forEach(i => { const c = cidrText(ifaces[i]); if (!c || /\/32$/.test(c)) return; b.nets.push({ cidr: c, name: label[i] || zoneOf[i] || i, zone: zoneOf[i] || i }); });
}

/* ---------- Palo Alto PAN-OS ---------- */

const PAN_APPS: Record<string, Port[]> = { 'web-browsing': [tcp(80)], ssl: [tcp(443)], ssh: [tcp(22)], 'ms-rdp': [tcp(3389)], ldap: [tcp(389)], kerberos: [tcp(88)], dns: [udp(53), tcp(53)],
  'ms-ds-smb': [tcp(445)], 'ms-ds-smbv3': [tcp(445)], msrpc: [tcp(135)], 'mssql-db': [tcp(1433)], postgres: [tcp(5432)], mysql: [tcp(3306)], ntp: [udp(123)], snmp: [udp(161)], smtp: [tcp(25)], 'ms-winrm': [tcp(5985)] };
function panos(text: string): Batch {
  const b = empty('panos'), root = parseXML(text), cfg = deep(root, 'config')[0] || root;
  const dev = atAll(cfg, 'devices/entry')[0], o = new Objects({ 'service-http': [tcp(80), tcp(8080)], 'service-https': [tcp(443)] });
  const host = txt(at(dev, 'deviceconfig/system/hostname')) || 'PAN-OS firewall';
  const loadObjects = (scope: XNode | null) => {
    atAll(scope, 'address/entry').forEach(e => { const n = e.attrs.name, ip = txt(e, 'ip-netmask'), rg = txt(e, 'ip-range'), fq = txt(e, 'fqdn');
      if (ip) { const c = cidrText(ip); if (c) o.addr[n] = named([c], n); else if (isV6(ip)) b.warnings.push('IPv6 address ' + n + ' skipped.'); }
      else if (rg) o.addr[n] = [rg]; else if (fq) b.warnings.push('Address ' + n + ' is an FQDN (' + fq + '); rules naming it are left unresolved.'); });
    atAll(scope, 'address-group/entry').forEach(e => { o.agrp[e.attrs.name] = members(at(e, 'static')); });
    atAll(scope, 'service/entry').forEach(e => { const p: Port[] = [];
      ['tcp', 'udp'].forEach(pr => { const x = at(e, 'protocol/' + pr); if (x) p.push(...portList(txt(x, 'port'), pr.toUpperCase())); }); o.svc[e.attrs.name] = p; });
    atAll(scope, 'service-group/entry').forEach(e => { o.sgrp[e.attrs.name] = members(kid(e, 'members')); });
  };
  loadObjects(at(cfg, 'shared'));
  const vsys = atAll(dev, 'vsys/entry');
  vsys.forEach(loadObjects);
  // interfaces and zones
  const ifaces: Record<string, string> = {}, zoneOf: Record<string, string> = {};
  const ifs = atAll(dev, 'network/interface/ethernet/entry').concat(atAll(dev, 'network/interface/aggregate-ethernet/entry'));
  ifs.forEach(e => { const ip = atAll(e, 'layer3/ip/entry')[0]?.attrs.name; if (ip) ifaces[e.attrs.name] = ip;
    atAll(e, 'layer3/units/entry').forEach(u => { const uip = atAll(u, 'ip/entry')[0]?.attrs.name; if (uip) ifaces[u.attrs.name] = uip; }); });
  vsys.forEach(v => atAll(v, 'zone/entry').forEach(z => members(at(z, 'network/layer3')).forEach(i => { zoneOf[i] = z.attrs.name; })));
  Object.keys(ifaces).forEach(i => { const v = ifaces[i]; if (!hostOf(v) && o.addr[v]) ifaces[i] = o.addr[v][0].split('#')[0]; });
  ifaceNets(b, ifaces, zoneOf);
  const g = guessDeviceNets(ifaces, zoneOf, b);
  b.devices.push({ name: host, kind: 'firewall', vendor: 'Palo Alto Networks', address: txt(at(dev, 'deviceconfig/system/ip-address')) || undefined, nets: g.nets, zones: g.zones });
  vsys.forEach(v => atAll(v, 'rulebase/security/rules/entry').forEach(r => {
    const name = r.attrs.name, act = txt(r, 'action');
    const svc = members(kid(r, 'service')), apps = members(kid(r, 'application'));
    let ports: Port[];
    if (svc.indexOf('application-default') >= 0) {
      ports = apps.indexOf('any') >= 0 ? ['any'] : uniq(apps.flatMap(a => PAN_APPS[a] || (b.warnings.push(name + ': application ' + a + ' has no known default port; left out.'), [])));
    } else ports = svcPorts(o, svc, b, name);
    b.rules.push({ name, action: act === 'allow' ? 'allow' : 'deny', device: host, description: txt(r, 'description'), disabled: txt(r, 'disabled') === 'yes',
      src: uniq(members(kid(r, 'source')).flatMap(x => o.addrs(x))), dst: uniq(members(kid(r, 'destination')).flatMap(x => o.addrs(x))), ports,
      srcZones: members(kid(r, 'from')).filter(z => z !== 'any'), dstZones: members(kid(r, 'to')).filter(z => z !== 'any') });
  }));
  if (!b.rules.length) b.warnings.push('No security rules found under rulebase/security.');
  return b;
}

/* ---------- FortiGate ---------- */

const FORTI_SVC: Record<string, Port[]> = { ALL: ['any'], ALL_TCP: [tcp(1, 65535)], ALL_UDP: [udp(1, 65535)], HTTP: [tcp(80)], HTTPS: [tcp(443)], SSH: [tcp(22)], RDP: [tcp(3389)], DNS: [udp(53), tcp(53)],
  SAMBA: [tcp(139)], SMB: [tcp(445)], LDAP: [tcp(389)], LDAP_UDP: [udp(389)], KERBEROS: [tcp(88), udp(88)], 'MS-SQL': [tcp(1433)], MYSQL: [tcp(3306)], NTP: [udp(123)], SNMP: [udp(161)], SMTP: [tcp(25)],
  SMTPS: [tcp(465)], FTP: [tcp(21)], TELNET: [tcp(23)], WINRM: [tcp(5985)], PING: [], ALL_ICMP: [] };
/** the FortiOS CLI as a tree: config blocks, edit entries, set values */
export function fortiTree(text: string) {
  const root: Any = {}, stack: Any[] = [root];
  const tok = (l: string) => { const out: string[] = []; const re = /"((?:[^"\\]|\\.)*)"|(\S+)/g; let m; while ((m = re.exec(l))) out.push(m[1] != null ? m[1].replace(/\\(.)/g, '$1') : m[2]); return out; };
  text.split(/\r?\n/).forEach(raw => {
    const l = raw.trim(); if (!l || l[0] === '#') return;
    const t = tok(l), top = stack[stack.length - 1];
    if (t[0] === 'config') { const k = t.slice(1).join(' '); top[k] = top[k] || {}; stack.push(top[k]); }
    else if (t[0] === 'edit') { const k = t.slice(1).join(' '); top[k] = top[k] || {}; stack.push(top[k]); }
    else if (t[0] === 'set') top[t[1]] = t.slice(2);
    else if (t[0] === 'next' || t[0] === 'end') { if (stack.length > 1) stack.pop(); }
  });
  return root;
}
function fortigate(text: string): Batch {
  const b = empty('fortigate'), T = fortiTree(text), o = new Objects(FORTI_SVC, ['all', 'any']);
  const host = ((T['system global'] || {}).hostname || [])[0] || ((text.match(/#config-version=([A-Z0-9]+)/) || [])[1]) || 'FortiGate';
  const model = (text.match(/#config-version=(FG[A-Z0-9]+)/) || [])[1];
  Object.entries<Any>(T['firewall address'] || {}).forEach(([n, e]) => {
    if (e.subnet) { const c = cidrText(e.subnet.join(' ')); if (c) o.addr[n] = named([c], n); }
    else if ((e.type || [])[0] === 'iprange') o.addr[n] = [(e['start-ip'] || [])[0] + '-' + (e['end-ip'] || [])[0]];
    else if ((e.type || [])[0] === 'fqdn') b.warnings.push('Address ' + n + ' is an FQDN; rules naming it are left unresolved.');
    else o.addr[n] = ['any'];
  });
  Object.entries<Any>(T['firewall addrgrp'] || {}).forEach(([n, e]) => { o.agrp[n] = e.member || []; });
  Object.entries<Any>(T['firewall service custom'] || {}).forEach(([n, e]) => {
    const p = ([] as Port[]).concat(portList((e['tcp-portrange'] || []).join(' '), 'TCP'), portList((e['udp-portrange'] || []).join(' '), 'UDP'));
    o.svc[n] = p.length ? p : ((e.protocol || [])[0] === 'IP' ? ['any'] : []);
  });
  Object.entries<Any>(T['firewall service group'] || {}).forEach(([n, e]) => { o.sgrp[n] = e.member || []; });
  const ifaces: Record<string, string> = {}, zoneOf: Record<string, string> = {}, label: Record<string, string> = {};
  Object.entries<Any>(T['system interface'] || {}).forEach(([n, e]) => { if (e.ip && e.ip[0] !== '0.0.0.0') { ifaces[n] = e.ip.join(' '); label[n] = (e.alias || [])[0] || n; } });
  Object.entries<Any>(T['system zone'] || {}).forEach(([z, e]) => (e.interface || []).forEach((i: string) => { zoneOf[i] = z; }));
  // an interface's network: the address with its mask
  Object.keys(ifaces).forEach(i => { const c = parseCidr(ifaces[i]); if (c) ifaces[i] = hostOf(ifaces[i]) + '/' + c.prefix; });
  ifaceNets(b, ifaces, zoneOf, label);
  const g = guessDeviceNets(ifaces, zoneOf, b);
  b.devices.push({ name: host, kind: 'firewall', vendor: 'Fortinet', model, nets: g.nets, zones: g.zones });
  Object.entries<Any>(T['firewall policy'] || {}).forEach(([id, e]) => {
    const name = (e.name || [])[0] || 'policy ' + id, svc = e.service || ['ALL'];
    if (svc.every((s: string) => FORTI_SVC[s] && !FORTI_SVC[s].length)) { b.warnings.push(name + ': ICMP only; not modelled.'); return; }
    b.rules.push({ name, action: (e.action || [])[0] === 'accept' ? 'allow' : 'deny', device: host, description: (e.comments || [])[0], disabled: (e.status || [])[0] === 'disable',
      src: uniq((e.srcaddr || ['all']).flatMap((x: string) => o.addrs(x))), dst: uniq((e.dstaddr || ['all']).flatMap((x: string) => o.addrs(x))), ports: svcPorts(o, svc, b, name),
      srcZones: (e.srcintf || []).filter((z: string) => z !== 'any'), dstZones: (e.dstintf || []).filter((z: string) => z !== 'any') });
  });
  if (!b.rules.length) b.warnings.push('No firewall policies found.');
  return b;
}

/* ---------- Cisco ASA ---------- */

const ASA_PORTS: Record<string, number> = { www: 80, http: 80, https: 443, ssh: 22, telnet: 23, ftp: 21, smtp: 25, domain: 53, ldap: 389, ldaps: 636, kerberos: 88, ntp: 123, snmp: 161,
  'netbios-ssn': 139, sqlnet: 1521, 'rdp': 3389, imap4: 143, pop3: 110, 'microsoft-ds': 445, 'cifs': 445 };
const asaPort = (s: string) => /^\d+$/.test(s) ? +s : ASA_PORTS[s] ?? null;
function asa(text: string): Batch {
  const b = empty('asa'), o = new Objects({}, ['any', 'any4']);
  const lines = text.split(/\r?\n/);
  const host = (text.match(/^hostname (\S+)/m) || [])[1] || 'ASA';
  const names: Record<string, string> = {};
  const ifaces: Record<string, string> = {}, zoneOf: Record<string, string> = {}, binding: Record<string, string> = {};
  let cur: { kind: string; name: string; proto?: string } | null = null, curIf = '';
  const acl: { list: string; line: string }[] = [];
  lines.forEach(raw => {
    const l = raw.replace(/\s+$/, ''), t = l.trim().split(/\s+/), indented = /^\s/.test(l);
    if (!indented) cur = null;
    if (/^name \S+ \S+/.test(l)) { names[t[2]] = t[1]; return; }
    if (t[0] === 'interface' && !indented) { curIf = t[1]; return; }
    if (indented && curIf && t[0] === 'nameif') { zoneOf[curIf] = t[1]; return; }
    if (indented && curIf && t[0] === 'ip' && t[1] === 'address' && t[2] && ipToInt(t[2]) != null) { const c = parseCidr(t[2] + ' ' + t[3]); if (c) ifaces[curIf] = t[2] + '/' + c.prefix; return; }
    if (!indented) curIf = '';
    if (t[0] === 'object' && t[1] === 'network') { cur = { kind: 'net', name: t[2] }; o.addr[t[2]] = []; return; }
    if (t[0] === 'object-group' && t[1] === 'network') { cur = { kind: 'ngrp', name: t[2] }; o.agrp[t[2]] = []; return; }
    if (t[0] === 'object' && t[1] === 'service') { cur = { kind: 'svc', name: t[2] }; o.svc[t[2]] = []; return; }
    if (t[0] === 'object-group' && t[1] === 'service') { cur = { kind: 'sgrp', name: t[2], proto: t[3] }; o.svc[t[2]] = []; o.sgrp[t[2]] = []; return; }
    if (cur && indented) {
      const c = cur;
      if (c.kind === 'net') {
        if (t[0] === 'host') o.addr[c.name] = named([cidrText(t[1]) || '?' + t[1]], c.name);
        else if (t[0] === 'subnet') o.addr[c.name] = [cidrText(t[1] + ' ' + t[2]) || '?' + c.name];
        else if (t[0] === 'range') o.addr[c.name] = [t[1] + '-' + t[2]];
        else if (t[0] === 'fqdn') b.warnings.push('Object ' + c.name + ' is an FQDN; left unresolved.');
      } else if (c.kind === 'ngrp') {
        if (t[0] === 'network-object' && t[1] === 'host') o.agrp[c.name].push(t[2]);
        else if (t[0] === 'network-object' && t[1] === 'object') o.agrp[c.name].push(t[2]);
        else if (t[0] === 'network-object') { const x = cidrText(t[1] + ' ' + t[2]); if (x) o.agrp[c.name].push(x); }
        else if (t[0] === 'group-object') o.agrp[c.name].push(t[1]);
      } else {
        // service objects and groups: port-object eq 443, service-object tcp destination eq 443, group-object
        const proto = (c.proto || (t[0] === 'service' || t[0] === 'service-object' ? t[1] : 'tcp') || 'tcp').toLowerCase();
        const i = t.indexOf('eq'), r = t.indexOf('range');
        const P = proto === 'tcp-udp' ? ['TCP', 'UDP'] : [proto === 'udp' ? 'UDP' : proto === 'ip' ? 'ANY' : 'TCP'];
        const add = (from: number, to: number) => P.forEach(p => o.svc[c.name].push({ proto: p, from, to }));
        if (t[0] === 'group-object') o.sgrp[c.name].push(t[1]);
        else if (i >= 0 && asaPort(t[i + 1]) != null) add(asaPort(t[i + 1])!, asaPort(t[i + 1])!);
        else if (r >= 0 && asaPort(t[r + 1]) != null) add(asaPort(t[r + 1])!, asaPort(t[r + 2]) ?? asaPort(t[r + 1])!);
        else if ((t[0] === 'service-object' || t[0] === 'service') && (proto === 'ip' || i < 0)) o.svc[c.name].push('any');
      }
      return;
    }
    if (t[0] === 'access-group') { binding[t[1]] = t[t.indexOf('interface') + 1]; return; }
    if (t[0] === 'access-list' && t[2] === 'extended') acl.push({ list: t[1], line: l });
  });
  // a service group's members join its own ports
  Object.keys(o.sgrp).forEach(g => { if (!o.svc[g].length) delete o.svc[g]; });
  Object.keys(names).forEach(n => { o.addr[n] = named([cidrText(names[n]) || '?' + n], n); });
  ifaceNets(b, ifaces, zoneOf);
  const g = guessDeviceNets(ifaces, zoneOf, b);
  b.devices.push({ name: host, kind: 'firewall', vendor: 'Cisco', model: (text.match(/^ASA Version (\S+)/m) || [])[1] ? 'ASA ' + (text.match(/^ASA Version (\S+)/m) || [])[1] : 'ASA', nets: g.nets, zones: g.zones });
  const count: Record<string, number> = {};
  acl.forEach(({ list, line }) => {
    const t = line.trim().split(/\s+/).slice(3);
    const action = t.shift();
    if (action !== 'permit' && action !== 'deny') return;
    let proto = t.shift() || 'ip', ports: Port[] = [];
    let svcGroup = '';
    if (proto === 'object' || proto === 'object-group') { svcGroup = t.shift() || ''; proto = 'svc'; }
    const addr = (): string[] => {
      const k = t.shift() || '';
      if (k === 'any' || k === 'any4') return ['any'];
      if (k === 'any6') return [];
      if (k === 'host') { const h = t.shift() || ''; return names[h] ? o.addrs(h) : [cidrText(h) || '?' + h]; }
      if (k === 'object' || k === 'object-group') return o.addrs(t.shift() || '');
      if (k === 'interface') { const nif = t.shift() || ''; const i = Object.keys(zoneOf).find(x => zoneOf[x] === nif); return i && ifaces[i] ? [hostOf(ifaces[i]) + '/32'] : ['?interface ' + nif]; }
      const m = t.shift() || ''; return [cidrText((names[k] || k) + ' ' + m) || '?' + k];
    };
    const portSpec = (): Port[] | null => {
      const k = t[0];
      const P = proto === 'udp' ? 'UDP' : 'TCP';
      if (k === 'eq') { t.shift(); const p = asaPort(t.shift() || ''); return p == null ? null : [{ proto: P, from: p, to: p }]; }
      if (k === 'range') { t.shift(); const a = asaPort(t.shift() || ''), c = asaPort(t.shift() || ''); return a == null || c == null ? null : [{ proto: P, from: a, to: c }]; }
      if (k === 'gt') { t.shift(); const a = asaPort(t.shift() || ''); return a == null ? null : [{ proto: P, from: a + 1, to: 65535 }]; }
      if (k === 'lt') { t.shift(); const a = asaPort(t.shift() || ''); return a == null ? null : [{ proto: P, from: 1, to: a - 1 }]; }
      if (k === 'object-group' && o.svc[t[1]]) { t.shift(); const n = t.shift() || ''; return o.ports(n); }
      return [];
    };
    const src = addr();
    portSpec(); // a source port is rare and not modelled
    const dst = addr();
    const dp = portSpec();
    if (proto === 'svc') ports = o.ports(svcGroup) || (b.warnings.push(list + ': unknown service ' + svcGroup + '.'), []);
    else if (proto === 'icmp') { return; }
    else if (dp && dp.length) ports = dp;
    else ports = [proto === 'ip' ? 'any' : { proto: proto.toUpperCase() === 'UDP' ? 'UDP' : 'TCP', from: 1, to: 65535 }];
    count[list] = (count[list] || 0) + 1;
    const nif = binding[list];
    b.rules.push({ name: list + ' line ' + count[list], action: action === 'permit' ? 'allow' : 'deny', device: host, disabled: t.indexOf('inactive') >= 0,
      src, dst, ports, srcZones: nif ? [nif] : undefined });
  });
  if (!b.rules.length) b.warnings.push('No extended access lists found.');
  return b;
}

/* ---------- Juniper Junos ---------- */

const JUNOS_APPS: Record<string, Port[]> = { any: ['any'], 'junos-http': [tcp(80)], 'junos-https': [tcp(443)], 'junos-ssh': [tcp(22)], 'junos-telnet': [tcp(23)], 'junos-ftp': [tcp(21)],
  'junos-dns-udp': [udp(53)], 'junos-dns-tcp': [tcp(53)], 'junos-ldap': [tcp(389)], 'junos-ms-sql': [tcp(1433)], 'junos-smb': [tcp(445)], 'junos-smb-session': [tcp(445)], 'junos-ms-rpc': [tcp(135)],
  'junos-ms-rpc-tcp': [tcp(135)], 'junos-ntp': [udp(123)], 'junos-snmp-agentx': [tcp(705)], 'junos-smtp': [tcp(25)], 'junos-rdp': [tcp(3389)], 'junos-mysql': [tcp(3306)], 'junos-pgsql': [tcp(5432)],
  'junos-kerberos': [tcp(88), udp(88)], 'junos-ping': [], 'junos-icmp-all': [] };
/** Junos XML (show configuration | display xml) to the set lines it stands for */
export function junosXmlToSet(text: string): string[] {
  const root = parseXML(text), cfg = deep(root, 'configuration')[0];
  const out: string[] = [];
  const q = (s: string) => /\s/.test(s) ? '"' + s + '"' : s;
  const walk = (n: XNode, path: string[]) => {
    const off = n.attrs.inactive === 'inactive';
    const nameK = kid(n, 'name'), fz = kid(n, 'from-zone-name'), tz = kid(n, 'to-zone-name');
    let here: string[];
    if (fz && tz) here = path.concat(['from-zone', q(txt(fz)), 'to-zone', q(txt(tz))]);
    else here = path.concat([n.tag].concat(nameK ? [q(txt(nameK))] : []));
    // an <interfaces><interface> block reads "interfaces ge-0/0/0" in set form
    if (n.tag === 'interface' && path[path.length - 1] === 'interfaces') here = path.concat(nameK ? [q(txt(nameK))] : []);
    const rest = n.kids.filter(k => k !== nameK && k !== fz && k !== tz);
    if (off) out.push('deactivate ' + here.join(' '));
    if (!rest.length) { const v = nameK ? '' : n.text.trim(); out.push('set ' + here.join(' ') + (v ? ' ' + q(v) : '')); return; }
    rest.forEach(k => walk(k, here));
  };
  if (cfg) cfg.kids.forEach(k => walk(k, []));
  return out;
}
function junos(text: string): Batch {
  const b = empty('junos');
  const lines = /^\s*</.test(text) ? junosXmlToSet(text) : text.split(/\r?\n/).map(l => l.trim()).filter(l => /^(set|deactivate) /.test(l));
  const tok = (l: string) => { const out: string[] = []; const re = /"([^"]*)"|(\S+)/g; let m; while ((m = re.exec(l))) out.push(m[1] ?? m[2]); return out; };
  const o = new Objects(JUNOS_APPS, ['any', 'any-ipv4']);
  let host = 'SRX';
  const ifaces: Record<string, string> = {}, zoneOf: Record<string, string> = {};
  const pol: Record<string, Any> = {}, order: string[] = [], off: Record<string, boolean> = {};
  lines.forEach(l => {
    const t = tok(l), verb = t.shift(); if (!t.length) return;
    if (verb === 'deactivate') { if (t[0] === 'security' && t[1] === 'policies') off[t.join(' ')] = true; return; }
    if (t[0] === 'system' && t[1] === 'host-name') host = t[2];
    else if (t[0] === 'interfaces') {
      const ifn = t[1] === 'interface' ? t[2] : t[1], rest = t[1] === 'interface' ? t.slice(3) : t.slice(2);
      const u = rest.indexOf('unit'), a = rest.indexOf('address');
      if (a >= 0 && rest.indexOf('inet') >= 0) ifaces[ifn + '.' + (u >= 0 ? rest[u + 1] : '0')] = rest[a + 1];
    } else if (t[0] === 'security' && t[1] === 'zones' && t[2] === 'security-zone') {
      const z = t[3], k = t[4];
      if (k === 'interfaces') zoneOf[t[5]] = z;
      if (k === 'address-book') abook(t.slice(5));
    } else if (t[0] === 'security' && t[1] === 'address-book') abook(t.slice(3));
    else if (t[0] === 'applications' && t[1] === 'application') {
      const n = t[2], k = t[3]; o.svc[n] = o.svc[n] || []; (o.svc as Any)['__p' + n] = (o.svc as Any)['__p' + n] || 'TCP';
      if (k === 'protocol') (o.svc as Any)['__p' + n] = t[4].toUpperCase();
      if (k === 'destination-port') o.svc[n].push(...portList(t[4], (o.svc as Any)['__p' + n]));
      if (k === 'term') { const tp = t.indexOf('protocol'), dp = t.indexOf('destination-port'); if (dp >= 0) o.svc[n].push(...portList(t[dp + 1], tp >= 0 ? t[tp + 1].toUpperCase() : 'TCP')); }
    } else if (t[0] === 'applications' && t[1] === 'application-set') { o.sgrp[t[2]] = o.sgrp[t[2]] || []; if (t[3] === 'application' || t[3] === 'application-set') o.sgrp[t[2]].push(t[4]); }
    else if (t[0] === 'security' && t[1] === 'policies') {
      let fz = '', tz = '', i = 2;
      if (t[2] === 'from-zone') { fz = t[3]; tz = t[5]; i = 6; } else if (t[2] === 'global') i = 3;
      if (t[i] !== 'policy') return;
      const name = t[i + 1], key = fz + '>' + tz + ':' + name, rest = t.slice(i + 2);
      const p = pol[key] = pol[key] || { name, fz, tz, src: [], dst: [], app: [], act: 'deny', gfz: [], gtz: [] };
      if (order.indexOf(key) < 0) order.push(key);
      if (rest[0] === 'match') {
        const k = rest[1], v = rest[2];
        if (k === 'source-address') p.src.push(v); else if (k === 'destination-address') p.dst.push(v); else if (k === 'application') p.app.push(v);
        else if (k === 'from-zone') p.gfz.push(v); else if (k === 'to-zone') p.gtz.push(v);
      } else if (rest[0] === 'then' && rest[1]) p.act = rest[1] === 'permit' ? 'allow' : 'deny';
      else if (rest[0] === 'description') p.desc = rest.slice(1).join(' ');
    }
  });
  function abook(r: string[]) {
    if (r[0] === 'address') { const n = r[1], v = r[2] === 'ip-prefix' ? r[3] : r[2] === 'range-address' ? r[3] + '-' + r[5] : r[2];
      if (r[2] === 'dns-name') { b.warnings.push('Address ' + n + ' is a DNS name; left unresolved.'); return; }
      const c = v && v.indexOf('-') > 0 ? v : cidrText(v || ''); if (c) o.addr[n] = named([c], n); }
    else if (r[0] === 'address-set') { o.agrp[r[1]] = o.agrp[r[1]] || []; if (r[2] === 'address' || r[2] === 'address-set') o.agrp[r[1]].push(r[3]); }
  }
  Object.keys(o.svc).filter(k => k.indexOf('__p') === 0).forEach(k => delete (o.svc as Any)[k]);
  ifaceNets(b, ifaces, zoneOf);
  const g = guessDeviceNets(ifaces, zoneOf, b);
  b.devices.push({ name: host, kind: 'firewall', vendor: 'Juniper Networks', model: 'SRX', nets: g.nets, zones: g.zones });
  order.forEach(k => {
    const p = pol[k], fz = p.fz ? [p.fz] : p.gfz.filter((z: string) => z !== 'any'), tz = p.tz ? [p.tz] : p.gtz.filter((z: string) => z !== 'any');
    const dis = Object.keys(off).some(x => x.indexOf('policy ' + p.name) >= 0 && (!p.fz || x.indexOf('from-zone ' + p.fz + ' ') >= 0));
    b.rules.push({ name: p.name, action: p.act, device: host, description: p.desc, disabled: dis, src: uniq(p.src.flatMap((x: string) => o.addrs(x))), dst: uniq(p.dst.flatMap((x: string) => o.addrs(x))),
      ports: svcPorts(o, p.app.length ? p.app : ['any'], b, p.name), srcZones: fz, dstZones: tz });
  });
  if (!b.rules.length) b.warnings.push('No security policies found.');
  return b;
}

/* ---------- pfSense ---------- */

function pfsense(text: string): Batch {
  const b = empty('pfsense'), root = parseXML(text), cfg = deep(root, 'pfsense')[0] || root, o = new Objects({}, ['any']);
  const host = [txt(at(cfg, 'system/hostname')), txt(at(cfg, 'system/domain'))].filter(Boolean).join('.') || 'pfSense';
  const ifaces: Record<string, string> = {}, zoneOf: Record<string, string> = {}, label: Record<string, string> = {}, wan: string[] = [];
  kids(kid(cfg, 'interfaces')).forEach(i => {
    const ip = txt(i, 'ipaddr'), sn = txt(i, 'subnet');
    label[i.tag] = txt(i, 'descr') || i.tag.toUpperCase(); zoneOf[i.tag] = i.tag;
    if (ip && ipToInt(ip) != null && sn) ifaces[i.tag] = ip + '/' + sn; else if (i.tag === 'wan' || /dhcp|pppoe/.test(ip)) wan.push(i.tag);
  });
  const ports: Record<string, string> = {};
  atAll(cfg, 'aliases/alias').forEach(a => {
    const n = txt(a, 'name'), ty = txt(a, 'type'), v = txt(a, 'address').split(/\s+/).filter(Boolean);
    if (ty === 'port') ports[n] = v.join(',');
    else if (ty === 'host' || ty === 'network') o.agrp[n] = v.map(x => cidrText(x) || x);
    else b.warnings.push('Alias ' + n + ' (' + ty + ') is not modelled.');
  });
  ifaceNets(b, ifaces, zoneOf, label);
  if (wan.length) b.nets.push({ cidr: '0.0.0.0/0', name: 'Internet', zone: wan[0], kind: 'internet', trust: 'external' });
  const g = guessDeviceNets(ifaces, zoneOf, b);
  wan.forEach(w => { g.zones[w] = ['0.0.0.0/0']; });
  b.devices.push({ name: host, kind: 'firewall', vendor: 'Netgate', model: 'pfSense', nets: g.nets.concat(wan.length ? ['0.0.0.0/0'] : []), zones: g.zones });
  const end = (e: XNode | null): string[] => {
    if (!e) return ['any'];
    if (kid(e, 'any')) return ['any'];
    const net = txt(e, 'network'), ad = txt(e, 'address');
    if (net) {
      if (net === '(self)') return Object.values(ifaces).map(v => hostOf(v) + '/32');
      if (/ip$/.test(net) && ifaces[net.replace(/ip$/, '')]) return [hostOf(ifaces[net.replace(/ip$/, '')]) + '/32'];
      if (ifaces[net]) return [cidrText(ifaces[net])!];
      if (wan.indexOf(net) >= 0) return ['0.0.0.0/0'];
      return ['?' + net];
    }
    return ad ? o.addrs(ad) : ['any'];
  };
  let n = 0;
  atAll(cfg, 'filter/rule').forEach(r => {
    n++;
    const type = txt(r, 'type') || 'pass', proto = (txt(r, 'protocol') || 'any').toLowerCase(), dst = kid(r, 'destination');
    if (proto === 'icmp' || proto === 'icmp6') return;
    if (kid(kid(r, 'source'), 'not') || kid(dst, 'not')) b.warnings.push('Rule ' + (txt(r, 'descr') || n) + ' uses "not"; the inversion is not modelled.');
    const pr = proto === 'udp' ? ['UDP'] : proto === 'tcp/udp' ? ['TCP', 'UDP'] : proto === 'tcp' ? ['TCP'] : [];
    const pv = txt(dst, 'port'), pl = pv ? (ports[pv] || pv) : '';
    const P: Port[] = !pr.length ? ['any'] : !pl ? pr.map(p => ({ proto: p, from: 1, to: 65535 })) : pr.flatMap(p => portList(pl.replace(/:/g, '-'), p));
    const ifs = txt(r, 'interface').split(',').filter(Boolean);
    b.rules.push({ name: txt(r, 'descr') || 'rule ' + n, action: type === 'pass' ? 'allow' : 'deny', device: host, disabled: !!kid(r, 'disabled'),
      src: end(kid(r, 'source')), dst: end(dst), ports: P, srcZones: ifs });
  });
  if (!b.rules.length) b.warnings.push('No filter rules found.');
  return b;
}

/* ---------- cloud ---------- */

/** a record without its empty fields */
const clean = (o: Record<string, Any>) => { const r: Record<string, string> = {}; Object.keys(o).forEach(k => { if (o[k] != null && o[k] !== '') r[k] = String(o[k]); }); return r; };
const tagName = (tags: Any[] | undefined) => ((tags || []).find((t: Any) => t.Key === 'Name') || {}).Value;
const ipPermPorts = (p: Any): Port[] => {
  const pr = String(p.IpProtocol ?? p.ipProtocol ?? '-1').toLowerCase();
  if (pr === '-1' || pr === 'all') return ['any'];
  if (pr === 'icmp' || pr === '1') return [];
  const proto = pr === 'udp' || pr === '17' ? 'UDP' : 'TCP';
  const a = p.FromPort ?? 1, z = p.ToPort ?? 65535;
  return [{ proto, from: a < 0 ? 1 : a, to: z < 0 ? 65535 : z }];
};
function aws(text: string): Batch {
  const b = empty('aws');
  let j: Any = JSON.parse(text); if (!Array.isArray(j)) j = [j];
  const subs: Any[] = [], inst: Any[] = [], sgs: Any[] = [], igws: Any[] = [];
  j.forEach((x: Any) => { subs.push(...(x.Subnets || [])); (x.Reservations || []).forEach((r: Any) => inst.push(...(r.Instances || []))); inst.push(...(x.Instances || [])); sgs.push(...(x.SecurityGroups || [])); igws.push(...(x.InternetGateways || [])); if (x.GroupId) sgs.push(x); });
  const subCidr: Record<string, string> = {}, vpcSubs: Record<string, string[]> = {};
  const owner: Record<string, string> = {};
  j.forEach((x: Any) => (x.Reservations || []).forEach((r: Any) => (r.Instances || []).forEach((i: Any) => { owner[i.InstanceId] = r.OwnerId; })));
  subs.forEach(s => { const c = cidrText(s.CidrBlock); if (!c) return; subCidr[s.SubnetId] = c; (vpcSubs[s.VpcId] = vpcSubs[s.VpcId] || []).push(c);
    b.nets.push({ cidr: c, name: tagName(s.Tags) || s.SubnetId, zone: s.VpcId, kind: 'cloud', trust: s.MapPublicIpOnLaunch ? 'dmz' : 'server' }); });
  const inSg: Record<string, string[]> = {};
  inst.forEach(i => {
    const ip = i.PrivateIpAddress; if (!ip) return;
    (i.SecurityGroups || []).forEach((g: Any) => { (inSg[g.GroupId] = inSg[g.GroupId] || []).push(ip + '/32#' + (tagName(i.Tags) || i.InstanceId)); });
    const az = (i.Placement || {}).AvailabilityZone || '';
    b.hosts.push({ address: ip, name: tagName(i.Tags) || i.InstanceId, os: i.PlatformDetails || i.Platform || undefined, ports: [], tags: (i.SecurityGroups || []).map((g: Any) => g.GroupId), kind: 'cloud',
      note: i.PublicIpAddress ? 'Public address ' + i.PublicIpAddress : undefined,
      cloud: clean({ provider: 'AWS', account: owner[i.InstanceId], region: az.replace(/[a-z]$/, ''), zone: az, type: i.InstanceType, resource: i.InstanceId, network: i.VpcId, subnet: i.SubnetId, publicIp: i.PublicIpAddress,
        tags: (i.Tags || []).filter((t: Any) => t.Key !== 'Name').map((t: Any) => t.Key + '=' + t.Value).join('; ') }) });
  });
  const vpcs = uniq(sgs.map(g => g.VpcId).concat(subs.map(s => s.VpcId))).filter(Boolean);
  vpcs.forEach(v => b.devices.push({ name: 'Security groups ' + v, kind: 'cloudgw', vendor: 'Amazon Web Services', nets: vpcSubs[v] || [], zones: {} }));
  igws.forEach(g => (g.Attachments || []).forEach((a: Any) => {
    b.nets.push({ cidr: '0.0.0.0/0', name: 'Internet', kind: 'internet', trust: 'external' });
    b.devices.push({ name: g.InternetGatewayId + (tagName(g.Tags) ? ' ' + tagName(g.Tags) : ''), kind: 'internetgw', vendor: 'Amazon Web Services', nets: (subs.filter(s => s.VpcId === a.VpcId && s.MapPublicIpOnLaunch).map(s => subCidr[s.SubnetId])).concat(['0.0.0.0/0']), zones: {} });
  }));
  sgs.forEach(g => {
    const members = inSg[g.GroupId] || [], dev = 'Security groups ' + g.VpcId;
    if (!members.length) { b.warnings.push(g.GroupName + ' (' + g.GroupId + ') is attached to no listed instance; its rules are left out.'); return; }
    const peers = (p: Any) => ([] as string[]).concat((p.IpRanges || []).map((r: Any) => cidrText(r.CidrIp) || '?' + r.CidrIp), (p.PrefixListIds || []).map((r: Any) => '?' + r.PrefixListId),
      ...(p.UserIdGroupPairs || []).map((u: Any) => inSg[u.GroupId] || ['?' + u.GroupId]));
    (g.IpPermissions || []).forEach((p: Any, i: number) => { const s = peers(p), P = ipPermPorts(p); if (s.length && P.length) b.rules.push({ name: g.GroupName + ' in ' + (i + 1), action: 'allow', device: dev, description: g.Description, src: s, dst: members, ports: P }); });
    (g.IpPermissionsEgress || []).forEach((p: Any, i: number) => { const d = peers(p), P = ipPermPorts(p); if (d.length && P.length) b.rules.push({ name: g.GroupName + ' out ' + (i + 1), action: 'allow', device: dev, description: g.Description, src: members, dst: d, ports: P }); });
  });
  if (!b.nets.length && !b.hosts.length) b.warnings.push('No subnets, instances or security groups found. Export describe-subnets, describe-instances and describe-security-groups.');
  return b;
}

/** az CLI output and ARM exports both: lift .properties onto the record */
const flat = (x: Any): Any => x && typeof x === 'object' && x.properties && typeof x.properties === 'object' ? Object.assign({}, x, x.properties) : x;
const tail = (id: string) => String(id || '').split('/').pop() || '';
function azure(text: string): Batch {
  const b = empty('azure');
  const j: Any = JSON.parse(text);
  const all: Any[] = [];
  const take = (x: Any) => { if (Array.isArray(x)) x.forEach(take); else if (x && x.resources) take(x.resources); else if (x && x.value && Array.isArray(x.value)) take(x.value); else if (x) all.push(flat(x)); };
  take(j);
  const nsgs = all.filter(x => x.securityRules || /networkSecurityGroups$/i.test(x.type || ''));
  const vnets = all.filter(x => x.addressSpace || /virtualNetworks$/i.test(x.type || ''));
  const vms = all.filter(x => x.privateIps !== undefined || /virtualMachines$/i.test(x.type || ''));
  const nics = all.filter(x => x.ipConfigurations && /networkInterfaces$/i.test(x.type || ''));
  const subNsg: Record<string, string> = {}, subCidr: Record<string, string> = {}, space: string[] = [];
  vnets.forEach(v => {
    space.push(...((v.addressSpace || {}).addressPrefixes || []).map((c: string) => cidrText(c)).filter(Boolean));
    (v.subnets || []).map(flat).forEach((s: Any) => {
      const c = cidrText(s.addressPrefix || (s.addressPrefixes || [])[0]); if (!c) return; subCidr[s.name] = c;
      b.nets.push({ cidr: c, name: s.name, zone: v.name, kind: 'cloud', trust: /gateway|firewall|bastion/i.test(s.name) ? 'dmz' : 'server' });
      if (s.networkSecurityGroup) subNsg[s.name] = tail(s.networkSecurityGroup.id);
    });
  });
  vms.forEach(v => { String(v.privateIps || '').split(',').map((s: string) => s.trim()).filter(Boolean).forEach((ip: string) =>
    b.hosts.push({ address: ip, name: v.name, os: (((v.storageProfile || {}).osDisk || {}).osType) || undefined, ports: [], kind: 'cloud', note: v.publicIps ? 'Public address ' + v.publicIps : undefined,
      cloud: clean({ provider: 'Azure', account: String(v.id || '').split('/')[2], group: v.resourceGroup, region: v.location, type: (v.hardwareProfile || {}).vmSize, resource: v.id || v.name, publicIp: v.publicIps,
        tags: Object.entries(v.tags || {}).map(([k, x]) => k + '=' + x).join('; ') }) })); });
  nics.forEach(n => (n.ipConfigurations || []).map(flat).forEach((c: Any) => { if (c.privateIPAddress && !b.hosts.some(h => h.address === c.privateIPAddress)) b.hosts.push({ address: c.privateIPAddress, name: tail((n.virtualMachine || {}).id) || n.name, ports: [], kind: 'cloud' }); }));
  const prefix = (p: string, attached: string[]): string[] => {
    if (!p || p === '*' || p === 'Any') return attached.length ? attached : ['any'];
    if (p === 'Internet') return ['internet'];
    if (p === 'VirtualNetwork') return space.length ? space : ['any'];
    if (p === 'AzureLoadBalancer') return [];
    return [cidrText(p) || '?' + p];
  };
  const ports = (r: Any): Port[] => {
    const pr = String(r.protocol || '*').toLowerCase(); if (pr === 'icmp') return [];
    const P = pr === 'udp' ? ['UDP'] : pr === 'tcp' ? ['TCP'] : ['ANY'];
    const l = (r.destinationPortRanges && r.destinationPortRanges.length ? r.destinationPortRanges : [r.destinationPortRange || '*']);
    if (l.indexOf('*') >= 0) return P[0] === 'ANY' ? ['any'] : P.map(p => ({ proto: p, from: 1, to: 65535 }));
    return P.flatMap(p => portList(l.join(','), p === 'ANY' ? 'TCP' : p));
  };
  if (all.some(x => /Internet/.test(JSON.stringify(x.securityRules || [])))) b.nets.push({ cidr: '0.0.0.0/0', name: 'Internet', kind: 'internet', trust: 'external' });
  nsgs.forEach(g => {
    const attached = uniq(Object.keys(subNsg).filter(s => subNsg[s] === g.name).map(s => subCidr[s]).concat((g.subnets || []).map((s: Any) => subCidr[tail(s.id)]).filter(Boolean)));
    b.devices.push({ name: g.name, kind: 'cloudgw', vendor: 'Microsoft Azure', nets: attached, zones: {} });
    const rules = (g.securityRules || []).map(flat).concat((g.defaultSecurityRules || []).map(flat));
    if (!(g.defaultSecurityRules || []).length) rules.push({ name: 'AllowVnetInBound (Azure default)', priority: 65000, direction: 'Inbound', access: 'Allow', protocol: '*', sourceAddressPrefix: 'VirtualNetwork', destinationAddressPrefix: 'VirtualNetwork', destinationPortRange: '*' });
    rules.sort((a: Any, c: Any) => (+a.priority || 0) - (+c.priority || 0)).forEach((r: Any) => {
      const inb = String(r.direction || 'Inbound') === 'Inbound';
      const s = (r.sourceAddressPrefixes && r.sourceAddressPrefixes.length ? r.sourceAddressPrefixes : [r.sourceAddressPrefix]).flatMap((p: string) => prefix(p, inb ? [] : attached));
      const d = (r.destinationAddressPrefixes && r.destinationAddressPrefixes.length ? r.destinationAddressPrefixes : [r.destinationAddressPrefix]).flatMap((p: string) => prefix(p, inb ? attached : []));
      const P = ports(r); if (!s.length || !d.length || !P.length) return;
      b.rules.push({ name: g.name + ' ' + r.name, action: String(r.access) === 'Allow' ? 'allow' : 'deny', device: g.name, description: r.description, src: uniq(s), dst: uniq(d), ports: P });
    });
  });
  if (!nsgs.length && !vnets.length && !vms.length) b.warnings.push('No network security groups, virtual networks or VMs found. Export az network nsg list, az network vnet list and az vm list -d.');
  return b;
}

function gcp(text: string): Batch {
  const b = empty('gcp');
  let j: Any = JSON.parse(text); if (!Array.isArray(j)) j = [j];
  const fw = j.filter((x: Any) => x.allowed || x.denied), subs = j.filter((x: Any) => x.ipCidrRange), vms = j.filter((x: Any) => x.networkInterfaces);
  const netSubs: Record<string, string[]> = {}, byTag: Record<string, string[]> = {}, byNet: Record<string, string[]> = {};
  subs.forEach((s: Any) => { const c = cidrText(s.ipCidrRange); if (!c) return; const n = tail(s.network); (netSubs[n] = netSubs[n] || []).push(c); b.nets.push({ cidr: c, name: s.name, zone: n + (s.region ? ' ' + tail(s.region) : ''), kind: 'cloud', trust: 'server' }); });
  vms.forEach((v: Any) => (v.networkInterfaces || []).forEach((ni: Any) => {
    const ip = ni.networkIP; if (!ip) return; const a = ip + '/32#' + v.name, n = tail(ni.network);
    ((v.tags || {}).items || []).forEach((t: string) => { (byTag[t] = byTag[t] || []).push(a); }); (byNet[n] = byNet[n] || []).push(a);
    const nat = ((ni.accessConfigs || [])[0] || {}).natIP;
    b.hosts.push({ address: ip, name: v.name, ports: [], kind: 'cloud', tags: (v.tags || {}).items, note: nat ? 'Public address ' + nat : undefined,
      cloud: clean({ provider: 'GCP', account: (String(v.selfLink || ni.network || '').match(/projects\/([^/]+)/) || [])[1], zone: tail(v.zone), region: tail(v.zone).replace(/-[a-z]$/, ''), type: tail(v.machineType), resource: v.id ? String(v.id) : v.name,
        network: n, publicIp: nat, tags: ((v.tags || {}).items || []).join('; ') + (v.labels ? (((v.tags || {}).items || []).length ? '; ' : '') + Object.entries(v.labels).map(([k, x]) => k + '=' + x).join('; ') : '') }) });
  }));
  const nets = uniq(fw.map((r: Any) => tail(r.network)).concat(Object.keys(netSubs))) as string[];
  nets.forEach(n => b.devices.push({ name: 'VPC firewall ' + n, kind: 'cloudgw', vendor: 'Google Cloud', nets: netSubs[n] || [], zones: {} }));
  if (fw.some((r: Any) => (r.sourceRanges || []).indexOf('0.0.0.0/0') >= 0)) b.nets.push({ cidr: '0.0.0.0/0', name: 'Internet', kind: 'internet', trust: 'external' });
  fw.slice().sort((a: Any, c: Any) => (a.priority ?? 1000) - (c.priority ?? 1000)).forEach((r: Any) => {
    const n = tail(r.network), ingress = (r.direction || 'INGRESS') === 'INGRESS';
    const targets = (r.targetTags || []).length ? uniq((r.targetTags as string[]).flatMap(t => byTag[t] || [])) : (netSubs[n] || ['any']);
    if ((r.targetTags || []).length && !targets.length) { b.warnings.push(r.name + ' targets tags no listed instance carries; left out.'); return; }
    const srcs = ingress ? uniq(((r.sourceRanges || []) as string[]).map(c => cidrText(c) || '?' + c).concat(((r.sourceTags || []) as string[]).flatMap(t => byTag[t] || ['?tag ' + t]))) : targets;
    const dsts = ingress ? targets : ((r.destinationRanges || ['0.0.0.0/0']) as string[]).map(c => cidrText(c) || '?' + c);
    const allow = !!r.allowed, list = r.allowed || r.denied || [];
    const P: Port[] = list.flatMap((a: Any) => { const pr = String(a.IPProtocol || 'all').toLowerCase(); if (pr === 'all') return ['any']; if (pr === 'icmp') return [];
      const proto = pr === 'udp' ? 'UDP' : 'TCP'; return a.ports && a.ports.length ? portList(a.ports.join(','), proto) : [{ proto, from: 1, to: 65535 }]; });
    if (!P.length) return;
    b.rules.push({ name: r.name, action: allow ? 'allow' : 'deny', device: 'VPC firewall ' + n, description: r.description, disabled: !!r.disabled, src: srcs, dst: dsts, ports: P.some(p => p === 'any') ? ['any'] : P });
  });
  // the implied rules every VPC carries: egress open, ingress closed (the atlas default)
  nets.forEach(n => b.rules.push({ name: 'implied allow egress', action: 'allow', device: 'VPC firewall ' + n, src: byNet[n] || netSubs[n] || ['any'], dst: ['any'], ports: ['any'], description: 'GCP implied rule' }));
  if (!fw.length && !subs.length && !vms.length) b.warnings.push('No firewall rules, subnets or instances found. Export gcloud compute firewall-rules list, networks subnets list and instances list with --format=json.');
  return b;
}
