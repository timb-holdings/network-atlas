// Fitting a tool batch to the register. Networks match by CIDR; hosts by address, then
// name; devices by name. A firewall rule's addresses become the register's records:
// a /32 is a host, a network that matches a subnet is that subnet, a smaller block
// names the hosts in it, a larger one the subnets it holds. A zone-based rule that
// says "any" means the networks in that zone. Ports become one rule each, as the
// register keeps one port or range per rule. Re-importing a firewall replaces the
// rules it brought last time, in the same place in the order.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { cidrText, contains, containsIp, intToIp, ipToInt, isPrivate, parseCidr, parseRange } from './ip';
import { guessNetKind, guessTrust, type Batch, type INet, type IRule, type Port } from './importers';

type Any = any;
export interface PlanOpts { createNets: boolean; replaceServices: boolean; skipDisabled: boolean; replaceManual?: boolean }
export const WELL_KNOWN: Record<number, string> = { 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP', 88: 'Kerberos', 110: 'POP3', 123: 'NTP', 135: 'RPC', 139: 'NetBIOS',
  143: 'IMAP', 161: 'SNMP', 389: 'LDAP', 443: 'HTTPS', 445: 'SMB', 465: 'SMTPS', 636: 'LDAPS', 1433: 'SQL', 1521: 'Oracle', 3306: 'MySQL', 3389: 'RDP', 5432: 'PostgreSQL', 5985: 'WinRM',
  5986: 'WinRM-HTTPS', 8080: 'HTTP-Alt', 8443: 'HTTPS-Alt', 27017: 'MongoDB' };
const CAP = 400;

function guessHostKind(os: string, ports: number[], hint?: string): string {
  if (/windows (10|11|7|8)|mac ?os|os x|android|ios\b|chrome ?os/i.test(os || '')) return 'workstation';
  if (ports.indexOf(88) >= 0 && ports.indexOf(389) >= 0) return 'directory';
  if (ports.some(p => [1433, 3306, 5432, 1521, 27017].indexOf(p) >= 0)) return 'database';
  if (/cisco|juniper|junos|fortinet|fortios|routeros|ios xe|switch|router|printer|pan-os/i.test(os || '')) return 'network';
  return hint === 'cloud' && !ports.length ? 'cloud' : 'server';
}

export function planBatch(A: Any, b: Batch, opts: PlanOpts) {
  const db = A.normalise(A.clone(A.DB)), m = db.meta;
  const S = { nets: { add: 0, upd: 0 }, devices: { add: 0, upd: 0 }, hosts: { add: 0, upd: 0 }, rules: { add: 0, removed: 0, skipped: 0, disabled: 0 }, services: 0 };
  const warn: string[] = b.warnings.slice(), unresolved: Record<string, string[]> = {}, added: string[] = [];
  const miss = (what: string, rule: string) => { const list = (unresolved[what] = unresolved[what] || []); if (list.indexOf(rule) < 0) list.push(rule); };
  const nid = (kind: string, list: Any[]) => A.nextId(kind, list);

  /* networks */
  const parsed = () => db.subnets.map((s: Any) => ({ s, c: parseCidr(s.cidr || '') })).filter((x: Any) => x.c);
  const byCidr = (cidr: string) => db.subnets.find((s: Any) => cidrText(s.cidr || '') === cidr);
  const addNet = (n: INet) => {
    const c = cidrText(n.cidr); if (!c) return null;
    const ex = byCidr(c);
    const label = (n.name || '') + ' ' + (n.zone || '');
    if (ex) {
      let ch = false;
      if (!ex.name && n.name) { ex.name = n.name; ch = true; }
      if (n.kind && n.kind !== 'wired' && (!ex.kind || ex.kind === 'wired')) { ex.kind = n.kind; ch = true; }
      if (ch) S.nets.upd++;
      return ex;
    }
    const names = new Set(db.subnets.map((s: Any) => String(s.name).toLowerCase()));
    let name = n.name || c; if (names.has(name.toLowerCase())) name = name + ' ' + c;
    const s = { id: nid('subnet', db.subnets), name, cidr: c, zone: n.zone || '', trust: n.trust || guessTrust(label, c), kind: n.kind || guessNetKind(label, c), scope: '' };
    db.subnets.push(s); S.nets.add++; added.push(s.id);
    return s;
  };
  const internet = () => db.subnets.find((s: Any) => s.kind === 'internet' || cidrText(s.cidr || '') === '0.0.0.0/0') || addNet({ cidr: '0.0.0.0/0', name: 'Internet', kind: 'internet', trust: 'external' });
  /** the most specific subnet that holds an address; a public address outside them all is on the internet */
  const subFor = (ip: string) => {
    let best: Any = null;
    parsed().forEach((x: Any) => { if (x.c.prefix > 0 && containsIp(x.c, ip) && (!best || x.c.prefix > best.c.prefix)) best = x; });
    if (best) return best.s;
    if (!isPrivate(ip)) return internet();
    if (!opts.createNets) return null;
    const c = parseCidr(ip + '/24')!;
    return addNet({ cidr: c.text, name: 'Discovered ' + c.text });
  };
  b.nets.forEach(addNet);

  /* services */
  const svcName = (port: number, proto: string) => {
    const ex = Object.keys(m.servicePorts).find(k => +m.servicePorts[k] === port);
    if (ex) return ex;
    let k = WELL_KNOWN[port] || (proto === 'UDP' ? 'UDP-' : 'TCP-') + port;
    if (m.servicePorts[k] != null) k = k + '-' + port;
    m.servicePorts[k] = port; S.services++;
    return k;
  };

  /* hosts */
  const hostByAddr = (ip: string) => db.hosts.find((h: Any) => h.address === ip);
  const newHost = (ip: string, name: string | undefined, sub: Any, kind: string) => {
    const h = { id: nid('host', db.hosts), name: name || ip, address: ip, subnet: sub.id, kind, os: '', services: [] as string[] };
    db.hosts.push(h); S.hosts.add++; added.push(h.id); return h;
  };
  b.hosts.forEach(x => {
    let h = hostByAddr(x.address) || (x.name ? db.hosts.find((y: Any) => !y.address && String(y.name).toLowerCase() === x.name!.toLowerCase()) : null);
    const ports = x.ports.map(p => p.port), svcs = x.ports.map(p => svcName(p.port, p.proto));
    if (!h) {
      const sub = subFor(x.address); if (!sub) { miss(x.address, 'host ' + (x.name || x.address)); return; }
      h = newHost(x.address, x.name, sub, guessHostKind(x.os || '', ports, x.kind));
      h.os = x.os || ''; h.services = Array.from(new Set(svcs)); if (x.note) h.description = x.note; if (x.cloud) h.cloud = { ...x.cloud };
      return;
    }
    const before = JSON.stringify(h);
    if (!h.address) h.address = x.address;
    if (x.os && !h.os) h.os = x.os;
    h.services = Array.from(new Set(opts.replaceServices && svcs.length ? svcs : (h.services || []).concat(svcs)));
    if (x.note && !h.description) h.description = x.note;
    if (x.cloud) h.cloud = { ...(h.cloud || {}), ...x.cloud };
    if (JSON.stringify(h) !== before) S.hosts.upd++;
  });

  /* devices */
  const devId: Record<string, string> = {};
  b.devices.forEach(d => {
    const nets = d.nets.map(c => c === '0.0.0.0/0' ? internet() : byCidr(cidrText(c) || '') || addNet({ cidr: c })).filter(Boolean).map((s: Any) => s.id);
    let x = db.devices.find((y: Any) => String(y.name).toLowerCase() === d.name.toLowerCase());
    if (x) {
      const before = JSON.stringify(x);
      x.interfaces = Array.from(new Set((x.interfaces || []).concat(nets)));
      if (!x.vendor) x.vendor = d.vendor; if (!x.model && d.model) x.model = d.model; if (!x.address && d.address) x.address = d.address;
      if (JSON.stringify(x) !== before) S.devices.upd++;
    } else {
      x = { id: nid('device', db.devices), name: d.name, kind: d.kind, vendor: d.vendor, model: d.model || '', address: d.address || '', interfaces: nets, links: [], nsc: !!A.DEVICE_NSC[d.kind],
        description: 'Imported from ' + b.label + '.' };
      db.devices.push(x); S.devices.add++; added.push(x.id);
    }
    devId[d.name] = x.id;
  });

  /* rules */
  const zoneNets = (devName: string, zones?: string[]) => {
    const d = b.devices.find(x => x.name === devName); if (!d || !zones || !zones.length) return null;
    const cs = zones.flatMap(z => d.zones[z] || []); return cs.length ? cs : null;
  };
  const cidrRefs = (cidr: string, rule: string, name?: string, fromZone?: boolean): string[] => {
    const c = parseCidr(cidr); if (!c) { miss(cidr, rule); return []; }
    if (c.prefix === 0) return fromZone ? [internet().id] : ['any'];
    if (c.prefix === 32) {
      const ip = intToIp(c.base);
      let h = hostByAddr(ip);
      if (!h) { const sub = subFor(ip); if (!sub) { miss(name ? name + ' (' + ip + ')' : ip, rule); return []; } h = newHost(ip, name, sub, sub.trust === 'external' ? 'external' : 'server'); }
      return [h.id];
    }
    const ex = byCidr(c.text); if (ex) return [ex.id];
    let outer: Any = null;
    parsed().forEach((x: Any) => { if (x.c.prefix > 0 && x.c.prefix < c.prefix && contains(x.c, c) && (!outer || x.c.prefix > outer.c.prefix)) outer = x; });
    if (outer) {
      const hs = db.hosts.filter((h: Any) => h.address && containsIp(c, h.address));
      if (hs.length && hs.length <= 4) return hs.map((h: Any) => h.id);
      warn.push(rule + ': ' + c.text + ' is part of ' + outer.s.name + '; the rule is widened to the whole subnet.');
      return [outer.s.id];
    }
    const inner = parsed().filter((x: Any) => x.c.prefix > 0 && contains(c, x.c)).map((x: Any) => x.s.id);
    if (inner.length && inner.length <= 12) return inner;
    if (inner.length) { warn.push(rule + ': ' + c.text + ' holds ' + inner.length + ' subnets; treated as any.'); return ['any']; }
    if (!opts.createNets) { miss(name ? name + ' (' + c.text + ')' : c.text, rule); return []; }
    const pub = !isPrivate(intToIp(c.base));
    const s = addNet({ cidr: c.text, name: name || (pub ? 'External ' : 'Network ') + c.text, trust: pub ? 'external' : undefined, kind: pub ? 'partner' : undefined });
    return s ? [s.id] : [];
  };
  const refs = (addrs: string[], zones: string[] | undefined, r: IRule): string[] => {
    const out: string[] = [];
    addrs.forEach(a => {
      if (a === 'any') { const zn = zoneNets(r.device, zones); out.push(...(zn ? zn.flatMap(c => cidrRefs(c, r.name, undefined, true)) : ['any'])); return; }
      if (a[0] === '?') { miss(a.slice(1), r.name); return; }
      if (a === 'internet') { out.push(internet().id); return; }
      const [addr, name] = a.split('#');
      const rg = parseRange(addr);
      if (rg) { const hs = db.hosts.filter((h: Any) => { const n = ipToInt(h.address || ''); return n != null && n >= rg.a && n <= rg.b; }); if (hs.length) out.push(...hs.map((h: Any) => h.id)); else miss(addr, r.name); return; }
      out.push(...cidrRefs(addr, r.name, name));
    });
    const u = Array.from(new Set(out));
    return u.indexOf('any') >= 0 ? ['any'] : u;
  };
  const portOf = (p: Port): [Any, string] => p === 'any' ? ['*', 'ANY'] : p.from <= 1 && p.to >= 65535 ? ['*', p.proto] : p.from === p.to ? [p.from, p.proto] : [p.from + '-' + p.to, p.proto];
  const fresh: Record<string, Any[]> = {};
  let ruleSeq = db.rules.slice();
  b.rules.forEach(r => {
    if (r.disabled && opts.skipDisabled) { S.rules.disabled++; return; }
    const dev = devId[r.device] || '';
    const src = refs(r.src, r.srcZones, r), dst = refs(r.dst, r.dstZones, r);
    if (!src.length || !dst.length || !r.ports.length) { S.rules.skipped++; return; }
    const ports = Array.from(new Set(r.ports.map(p => JSON.stringify(portOf(p))))).map(x => JSON.parse(x));
    let n = 0;
    for (const s of src) for (const d of dst) for (const [port, protocol] of ports) {
      if (s === d && s !== 'any') continue;
      if (++n > CAP) break;
      const list = (fresh[dev] = fresh[dev] || []);
      const rec: Any = { id: '', action: r.action, source: s, dest: d, port, protocol, device: dev || undefined, description: (r.name + (r.description ? ': ' + r.description : '')).slice(0, 240), imported: b.label };
      if (r.disabled) rec.description += ' (disabled in the source)';
      list.push(rec);
    }
    if (n > CAP) warn.push(r.name + ': more than ' + CAP + ' combinations; the rest were left out.');
  });
  // a firewall's rules replace the ones it brought before, where they stood
  const devs = Object.keys(fresh);
  const out: Any[] = [], placed: Record<string, boolean> = {}, keep: Record<string, Any[]> = {};
  const key = (r: Any) => [r.device, r.action, r.source, r.dest, r.port].join('|');
  // a rule that comes back unchanged keeps its ID, so acceptances and references hold
  const mine = (r: Any) => !!r.device && devs.indexOf(r.device) >= 0 && (!!r.imported || !!opts.replaceManual);
  ruleSeq.forEach((r: Any) => { if (mine(r)) (keep[key(r)] = keep[key(r)] || []).push(r); });
  // what the analyst recorded by hand (business need, approval) stays with it
  devs.forEach(d => fresh[d].forEach((r: Any) => { const k = keep[key(r)]; if (k && k.length) { const o = k.shift(); r.id = o.id; r.kept = true; ['justification', 'approvedBy'].forEach(f => { if (o[f] && !r[f]) r[f] = o[f]; }); } }));
  ruleSeq.forEach((r: Any) => {
    const d = mine(r) ? r.device : null;
    if (!d) { out.push(r); return; }
    S.rules.removed++;
    if (!placed[d]) { placed[d] = true; out.push(...fresh[d]); }
  });
  devs.forEach(d => { if (!placed[d]) out.push(...fresh[d]); });
  ruleSeq = out;
  // number the new rules after the highest existing one
  let top = 0; db.rules.forEach((r: Any) => { const mm = String(r.id).match(/^FW-(\d+)$/); if (mm) top = Math.max(top, +mm[1]); });
  ruleSeq.forEach((r: Any) => { if (!r.id) { r.id = 'FW-' + String(++top).padStart(3, '0'); S.rules.add++; } if (r.kept) { delete r.kept; S.rules.removed--; } if (r.device === undefined) delete r.device; });
  db.rules = ruleSeq;

  A.normalise(db);
  const errors = A.validate(db);
  const name = (id: string) => { if (id === 'any') return 'Any'; for (const k of ['hosts', 'subnets', 'devices']) { const x = db[k].find((y: Any) => y.id === id); if (x) return x.name || id; } return id; };
  const preview = devs.flatMap(d => fresh[d]).slice(0, 40).map((r: Any) => [r.id, r.action, name(r.source), name(r.dest), r.port === '*' ? 'any' : String(r.port), r.description]);
  return { db, format: b.format, label: b.label, S, warn: Array.from(new Set(warn)), unresolved: Object.keys(unresolved).sort().map(k => [k, unresolved[k]] as [string, string[]]), preview, added, errors, blocked: errors.length > 0,
    total: S.nets.add + S.nets.upd + S.hosts.add + S.hosts.upd + S.devices.add + S.devices.upd + S.rules.add };
}
