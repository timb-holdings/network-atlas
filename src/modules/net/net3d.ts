// The Network Atlas in three dimensions, worked out from the register by fixed rules:
// the network itself (sites across, subnets stacked by trust, hosts on them, the traffic
// between networks), and every host's risk on three axes (exposure, criticality and the
// privileged credentials it holds).
import type { P3Line, P3Plate, P3Point, V3 } from '../kit/Plot3D';
import { TRUST, TRUST_NAME, type NetAtlas } from './engine';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** each trust level's colour, least trusted to most; no blues, the atlas's own palette */
export const TRUST_TONE: Record<string, string> = { external: 'var(--muted)', dmz: 'var(--t2)', user: 'var(--g)', server: 'var(--g2)', management: 'var(--t3)', restricted: 'var(--t1)' };
const SEV_TONE: Record<string, string> = { Critical: 'var(--t1)', High: 'var(--t2)', Medium: 'var(--t3)', Low: 'var(--g2)' };

export const trustHeight = (t: string) => { const i = TRUST.indexOf(t); return (i < 0 ? 2 : i) / (TRUST.length - 1) * 100; };

/** the network in 3D: one column of the floor per site, each subnet a plate at the height of its
    trust level, its hosts on it, and a line for each pair of networks one reaches the other from */
export function network3d(A: NetAtlas, opts: { site?: string; upOnly: boolean }) {
  const DB = A.DB;
  const sites: Any[] = DB.sites.filter((s: Any) => !opts.site || s.id === opts.site);
  const cols: { id: string; name: string; subnets: Any[] }[] = sites.map((s: Any) => ({ id: s.id, name: s.name, subnets: DB.subnets.filter((n: Any) => n.site === s.id) }));
  if (!opts.site) {
    const loose = DB.subnets.filter((n: Any) => !n.site || !DB.sites.some((s: Any) => s.id === n.site));
    if (loose.length) cols.push({ id: '', name: 'No site', subnets: loose });
  }
  const used = cols.filter(c => c.subnets.length);
  const plates: P3Plate[] = [], points: P3Point[] = [], lines: P3Line[] = [];
  const centre: Record<string, V3> = {}, height: Record<string, number> = {};
  const cw = 100 / Math.max(1, used.length);
  used.forEach((c, ci) => {
    const subs = c.subnets.slice().sort((a: Any, b: Any) => TRUST.indexOf(a.trust) - TRUST.indexOf(b.trust) || String(a.name).localeCompare(String(b.name)));
    const depth = 100 / subs.length;
    subs.forEach((n: Any, si: number) => {
      const x0 = ci * cw + cw * 0.08, x1 = (ci + 1) * cw - cw * 0.08, z0 = si * depth + depth * 0.1, z1 = (si + 1) * depth - depth * 0.1, y = trustHeight(n.trust);
      const hosts = A.hostsIn(n.id).filter((h: Any) => !A.isDecoy(h));
      plates.push({ key: n.id, x: [x0, x1], z: [z0, z1], y, tone: TRUST_TONE[n.trust] || 'var(--muted)', label: n.name, sel: n.id,
        tip: n.id + ' ' + n.name + (n.cidr ? ' ' + n.cidr : '') + ': ' + (TRUST_NAME[n.trust] || n.trust) + ', ' + c.name + ', ' + A.plural(hosts.length, 'host') });
      centre[n.id] = [(x0 + x1) / 2, y + 2, (z0 + z1) / 2]; height[n.id] = y;
      // hosts in rows across the plate
      const per = Math.max(1, Math.ceil(Math.sqrt(hosts.length * (x1 - x0) / Math.max(1, z1 - z0))));
      const rows = Math.max(1, Math.ceil(hosts.length / per));
      hosts.forEach((h: Any, i: number) => {
        const col = i % per, row = Math.floor(i / per);
        const at: V3 = [x0 + (x1 - x0) * (col + 0.5) / per, y + 1.5, z0 + (z1 - z0) * (row + 0.5) / rows];
        const sev = A.topSev(h.id);
        points.push({ id: h.id, at, size: A.isCrown(h) ? 0.3 : 0.02, ring: A.inScope(h), tone: A.isExternal(h) ? 'var(--muted)' : sev ? SEV_TONE[sev] : 'var(--g2)',
          tip: h.id + ' ' + h.name + (h.address ? ' ' + h.address : '') + ' on ' + n.name + (A.isCrown(h) ? ', crown' : '') + (sev ? ', worst finding ' + sev.toLowerCase() : '') + (A.inScope(h) ? ', in the ' + A.DB.meta.scopeName : '') });
      });
    });
  });
  const zm = A.zoneMatrix();
  Object.keys(centre).forEach(a => Object.keys(centre).forEach(b => {
    if (a === b) return;
    const x = zm[a] && zm[a][b]; if (!x || !x.pairs) return;
    const up = height[b] > height[a];
    if (opts.upOnly && !up) return;
    lines.push({ key: a + '>' + b, a: centre[a], b: centre[b], tone: up ? 'var(--warn)' : 'var(--ink2)', width: Math.min(3.2, 0.8 + Math.log2(1 + x.pairs) * 0.5), dash: up ? undefined : '3 3',
      tip: A.nameOf(a) + ' to ' + A.nameOf(b) + ': ' + x.svcs.join(', ') + (x.rules.length ? ' (' + x.rules.slice(0, 6).join(', ') + (x.rules.length > 6 ? '…' : '') + ')' : '') + ', ' + A.plural(x.pairs, 'host pair') });
  }));
  const siteTicks = used.map((c, i) => [(i + 0.5) * cw, c.name.length > 16 ? c.name.slice(0, 15) + '…' : c.name] as [number, string]);
  const trustTicks = TRUST.map(t => [trustHeight(t), TRUST_NAME[t]] as [number, string]);
  return { plates, points, lines, siteTicks, trustTicks, sites: used.length };
}

/** criticality on the vertical axis */
const CRIT_SCORE: Record<string, number> = { Critical: 100, High: 70, Medium: 40, Low: 15 };
/** what each privileged credential held on a host adds, to a most of 100 */
export const CRED_WEIGHT: Record<string, number> = { 'domain-admin': 50, 'local-admin': 20, service: 15, 'standard-user': 5 };

export interface HostRisk {
  id: string; exposure: number; criticality: number; creds: number; hops: number | null; via: string; zone: boolean;
  credWhy: string[];
}

/** every real host: how close an attacker starts (hops from the internet or a foothold), how much
    it matters, and the privileged credentials an attacker would find on it */
export function hostRisk(A: NetAtlas): HostRisk[] {
  const DB = A.DB;
  const hosts: Any[] = DB.hosts.filter((h: Any) => !A.isDecoy(h) && !A.isExternal(h));
  // the internet and outside networks: hosts on an untrusted network are there already, and a host
  // one of them reaches on any service is one hop in
  const outside: Any[] = DB.hosts.filter((h: Any) => A.untrusted(A.subnetOf(h)) || A.isExternal(h));
  const fromNet: Record<string, number> = {};
  hosts.forEach(h => {
    if (A.untrusted(A.subnetOf(h))) fromNet[h.id] = 0;
    else if (outside.some(o => o.id !== h.id && A.reach(o.id, h.id).length)) fromNet[h.id] = 1;
  });
  const fromFoot: Record<string, number> = A.exposed();
  const hop: Record<string, { h: number; via: string }> = {};
  hosts.forEach(h => {
    const n = fromNet[h.id], f = fromFoot[h.id];
    if (n == null && f == null) return;
    hop[h.id] = f != null && (n == null || f < n) ? { h: f, via: 'a foothold' } : { h: n, via: 'outside networks' };
  });
  const most = Math.max(0, ...Object.values(hop).map(x => x.h));
  return hosts.map(h => {
    const x = hop[h.id];
    const exposure = x ? Math.round(100 * (most + 1 - x.h) / (most + 1)) : 0;
    const criticality = A.isCrown(h) ? 100 : CRIT_SCORE[h.criticality] || 0;
    const held = A.holdingsOn(h.id).map((k: Any) => ({ k, p: A.obj(k.principal) })).filter((y: Any) => y.p && !y.p.honey);
    const credWhy: string[] = [];
    let creds = 0;
    held.forEach((y: Any) => { const priv = y.k.privilege || y.p.privilege, w = CRED_WEIGHT[priv] || 0; if (w) { creds += w; credWhy.push(y.p.name + ' (' + (A.PRIV_NAME[priv] || priv) + ')'); } });
    creds = Math.min(100, creds);
    return { id: h.id, exposure, criticality, creds, hops: x ? x.h : null, via: x ? x.via : '', zone: exposure >= 50 && criticality >= 50 && creds >= 50, credWhy };
  });
}

export function riskPoints(A: NetAtlas, R: HostRisk[]): P3Point[] {
  const top = Math.max(1, ...R.map(r => A.findingsOf(r.id).length));
  // hosts with the same three scores fan out a little across the floor, in a fixed order, so each shows
  const seen: Record<string, number> = {};
  return R.slice().sort((a, b) => a.id < b.id ? -1 : 1).map(r => {
    const h = A.obj(r.id), sev = A.topSev(r.id);
    const k = seen[r.exposure + ':' + r.criticality + ':' + r.creds] = (seen[r.exposure + ':' + r.criticality + ':' + r.creds] || 0) + 1;
    const ang = (k - 1) * 2.4, dist = k === 1 ? 0 : 1.6 * Math.sqrt(k);
    return { id: r.id, at: [r.exposure + Math.cos(ang) * dist, r.criticality, r.creds + Math.sin(ang) * dist] as V3, size: A.findingsOf(r.id).length / top, tone: TRUST_TONE[A.trustOf(h)] || 'var(--muted)', ring: r.zone, label: r.zone ? r.id : undefined,
      tip: r.id + ' ' + h.name + ': exposure ' + r.exposure + ', criticality ' + r.criticality + ', credentials ' + r.creds + (sev ? ', worst finding ' + sev.toLowerCase() : '') };
  });
}
