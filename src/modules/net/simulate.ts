// Seeded attacker runs. The attack path sheet works out the worst case: an attacker who
// knows the network, picks every credential up and is never seen. These runs ask the
// other question: given a kind of attacker, these sensors and these decoys, how often
// do they get to the objective before something sees them?
//
// Each run walks the same graph as the worst case (a host is taken from one already
// held, on a lateral service with a credential that logs on there, or on any service
// with a domain-wide one), but the attacker chooses among the moves open to it, may
// miss a credential for a while, may spot a decoy, and is checked against the sensors on every
// host it takes. The same register, settings and seed always give the same result.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

/** a small seeded generator: the same seed always draws the same numbers */
export const mulberry32 = (seed: number) => () => {
  let t = (seed = (seed + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const TOOLING = ['commodity', 'custom', 'living-off-the-land'];
export const TOOLING_NAME: Record<string, string> = { commodity: 'Commodity malware and tools', custom: 'Custom tooling', 'living-off-the-land': 'Living off the land' };
/** how readily each kind of sensor sees a host being taken, before the attacker's care */
export const SENSOR_BASE: Record<string, number> = { endpoint: 0.55, identity: 0.45, network: 0.25 };
/** how each kind of tooling changes that: endpoint agents see commodity tools well and built-in tools poorly; identity sees credential use whatever the tool */
export const TOOL_MULT: Record<string, Record<string, number>> = {
  commodity: { endpoint: 1.3, network: 1.0, identity: 1.0 },
  custom: { endpoint: 0.7, network: 0.8, identity: 1.0 },
  'living-off-the-land': { endpoint: 0.6, network: 0.6, identity: 1.1 }
};
export const OUTCOMES = ['reached', 'caught', 'tripped', 'stalled'];
export const OUTCOME_NAME: Record<string, string> = { reached: 'Reached the objective unseen', caught: 'Seen by a sensor first', tripped: 'Tripped a decoy first', stalled: 'Gave up or ran out of moves' };

export interface Persona { id: string; name: string; opsec: number; tooling: string; patience: number; greed: number; decoyAware: number; harvest: number }
export interface SimCfg { persona: string; foothold: string; objective: string; placement: string; decoySet: string; runs: number; seed: number }
export interface RunStep { host: string; from: string | null; svc: string | null; cred: string | null; step: number }
export interface RunResult { outcome: string; step: number; seen: boolean; at: string | null; by: string | null; path: RunStep[] }

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, +x || 0));
export function personaOf(p: Any): Persona {
  return { id: p.id, name: p.name || p.id, opsec: clamp(p.opsec), tooling: TOOLING.indexOf(p.tooling) >= 0 ? p.tooling : 'commodity', patience: Math.max(1, Math.round(+p.patience || 12)),
    greed: clamp(p.greed), decoyAware: clamp(p.decoyAware), harvest: clamp(p.harvest == null ? 1 : p.harvest) };
}

/** the decoys and honey credentials a decoy set puts in play; with no set, every recorded one */
export function activeDeception(A: Any, setId: string) {
  const s = A.DB.decoySets.find((x: Any) => x.id === setId);
  const hosts: Record<string, boolean> = {}, creds: Record<string, boolean> = {};
  if (s) { s.hosts.forEach((h: string) => { hosts[h] = true; }); s.principals.forEach((p: string) => { creds[p] = true; }); }
  else { A.DB.hosts.filter(A.isDecoy).forEach((h: Any) => { hosts[h.id] = true; }); A.DB.principals.filter((p: Any) => p.honey).forEach((p: Any) => { creds[p.id] = true; }); }
  return { hosts, creds, name: s ? s.name : 'Every recorded decoy' };
}

/** the chance a sensor placement sees a host being taken by this attacker */
export function detectChance(A: Any, placement: string, hostId: string, P: Persona) {
  const cv = A.coverage(placement), ss: string[] = (cv.hosts[hostId] || { sensors: [] }).sensors;
  let miss = 1;
  ss.forEach(s => { const k = (A.obj(s) || {}).kind; const b = (SENSOR_BASE[k] || 0) * ((TOOL_MULT[P.tooling] || {})[k] ?? 1) * (1 - P.opsec); miss *= 1 - clamp(b); });
  return 1 - miss;
}

/** one attacker, one run */
export function runOnce(A: Any, cfg: SimCfg, P: Persona, rnd: () => number): RunResult {
  const f = A.obj(cfg.foothold), o = A.obj(cfg.objective);
  const start = f.host, goal = o.host, dec = activeDeception(A, cfg.decoySet);
  const usable = (h: Any) => !A.isExternal(h) && (!A.isDecoy(h) || dec.hosts[h.id]);
  const targets = A.DB.hosts.filter(usable).sort((a: Any, b: Any) => a.id < b.id ? -1 : 1);
  const held: Record<string, number> = { [start]: 0 }, order = [start], creds: Record<string, string> = {};
  const path: RunStep[] = [{ host: start, from: null, svc: null, cred: null, step: 0 }];
  const harvest = (hid: string) => A.holdingsOn(hid).forEach((x: Any) => {
    const p = A.obj(x.principal); if (!p || creds[p.id]) return;
    if (p.honey && !dec.creds[p.id]) return; // a honey credential not in play is not there to find
    if (rnd() < P.harvest) creds[p.id] = hid;
  });
  harvest(start);
  if (start === goal) return { outcome: 'reached', step: 0, seen: false, at: null, by: null, path };
  for (let step = 1; step <= P.patience; step++) {
    // a credential missed on one pass may turn up on the next
    if (step > 1) order.forEach(harvest);
    const held_ = Object.keys(creds);
    const moves: Any[] = [];
    for (const t of targets) {
      if (held[t.id] != null) continue;
      const onT = A.holdingsOn(t.id).map((x: Any) => x.principal);
      const mine = held_.filter(p => onT.indexOf(p) >= 0), dw = held_.filter(A.domainWide);
      if (!mine.length && !dw.length) continue;
      for (const u of order) {
        const r = A.reach(u, t.id), lat = r.filter((x: Any) => A.isLateral(x.svc));
        if (mine.length && lat.length) { moves.push({ t, u, svc: lat[0].svc, creds: mine }); break; }
        if (dw.length && r.length) { moves.push({ t, u, svc: (lat[0] || r[0]).svc, creds: dw }); break; }
      }
    }
    if (!moves.length) {
      // with nothing to move on, it keeps searching the hosts it holds while it has the patience
      const left = order.some(h => A.holdingsOn(h).some((x: Any) => { const p = A.obj(x.principal); return p && !creds[p.id] && (!p.honey || dec.creds[p.id]); }));
      if (left) continue;
      return { outcome: 'stalled', step, seen: false, at: null, by: null, path };
    }
    // the attacker weighs the moves open to it
    const w = moves.map(m => {
      let x = 1;
      if (m.t.id === goal) x *= 8;
      if (A.isCrown(m.t)) x *= 1 + 3 * P.greed;
      if (A.isDecoy(m.t)) x *= rnd() < P.decoyAware ? 0 : 1.6; // spotted, or looks like a prize
      return x;
    });
    const tot = w.reduce((a, b) => a + b, 0);
    if (tot <= 0) return { outcome: 'stalled', step, seen: false, at: null, by: null, path };
    let r = rnd() * tot, i = 0;
    for (; i < w.length - 1; i++) { r -= w[i]; if (r < 0) break; }
    const m = moves[i];
    // a careful attacker avoids a credential it suspects is planted
    let cs: string[] = m.creds;
    const honest = cs.filter(c => !(A.obj(c) || {}).honey);
    if (honest.length < cs.length && honest.length && rnd() < P.decoyAware) cs = honest;
    const cred = cs[Math.floor(rnd() * cs.length)];
    path.push({ host: m.t.id, from: m.u, svc: m.svc, cred, step });
    held[m.t.id] = step; order.push(m.t.id);
    if (A.isDecoy(m.t)) return { outcome: 'tripped', step, seen: true, at: m.t.id, by: 'decoy', path };
    if ((A.obj(cred) || {}).honey) return { outcome: 'tripped', step, seen: true, at: m.t.id, by: 'honey', path };
    const seen = rnd() < detectChance(A, cfg.placement, m.t.id, P);
    if (m.t.id === goal) return { outcome: 'reached', step, seen, at: seen ? m.t.id : null, by: seen ? 'sensor' : null, path };
    if (seen) return { outcome: 'caught', step, seen: true, at: m.t.id, by: 'sensor', path };
    harvest(m.t.id);
  }
  return { outcome: 'stalled', step: P.patience, seen: false, at: null, by: null, path };
}

const median = (l: number[]) => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const pct = (a: number, b: number) => b ? Math.round(1000 * a / b) / 10 : 0;

/** many runs from one seed, summed up */
export function simulate(A: Any, cfg: SimCfg) {
  const p = A.DB.personas.find((x: Any) => x.id === cfg.persona);
  const f = A.obj(cfg.foothold), o = A.obj(cfg.objective);
  if (!p || !f || !o || !A.host(f.host) || !A.host(o.host)) return null;
  const P = personaOf(p), n = Math.max(1, Math.min(5000, Math.round(+cfg.runs || 1)));
  const count: Record<string, number> = { reached: 0, caught: 0, tripped: 0, stalled: 0 };
  const steps: Record<string, number[]> = { reached: [], caught: [], tripped: [], stalled: [] };
  const stoppedAt: Record<string, { caught: number; tripped: number }> = {}, taken: Record<string, number> = {}, paths: Record<string, Any> = {};
  let reachedSeen = 0;
  const alarm: number[] = [];
  for (let i = 0; i < n; i++) {
    const r = runOnce(A, cfg, P, mulberry32((cfg.seed >>> 0) + i * 7919));
    count[r.outcome]++; steps[r.outcome].push(r.step);
    if (r.outcome === 'reached' && r.seen) reachedSeen++;
    if (r.outcome === 'caught' || r.outcome === 'tripped') { alarm.push(r.step); const s = stoppedAt[r.at!] = stoppedAt[r.at!] || { caught: 0, tripped: 0 }; s[r.outcome as 'caught' | 'tripped']++; }
    r.path.slice(1).forEach(s => { taken[s.host] = (taken[s.host] || 0) + 1; });
    const k = r.path.map(s => s.host).join('>');
    const e = paths[k] = paths[k] || { hosts: r.path.map(s => s.host), n: 0, out: { reached: 0, caught: 0, tripped: 0, stalled: 0 } };
    e.n++; e.out[r.outcome]++;
  }
  const hist: Record<string, number[]> = {};
  const maxStep = Math.max(1, ...OUTCOMES.flatMap(k => steps[k]));
  OUTCOMES.forEach(k => { hist[k] = Array.from({ length: maxStep + 1 }, () => 0); steps[k].forEach(s => { hist[k][s]++; }); });
  return {
    cfg: { ...cfg, runs: n }, persona: P, decoys: activeDeception(A, cfg.decoySet).name, placementName: (A.placement(cfg.placement) || {}).name || 'No sensors',
    n, count, rate: Object.fromEntries(OUTCOMES.map(k => [k, pct(count[k], n)])) as Record<string, number>, reachedSeen, reachedSeenRate: pct(reachedSeen, n),
    median: Object.fromEntries(OUTCOMES.map(k => [k, median(steps[k])])) as Record<string, number | null>, firstAlarm: median(alarm), alarmRate: pct(alarm.length, n),
    stoppedAt: Object.keys(stoppedAt).map(h => ({ host: h, ...stoppedAt[h], n: stoppedAt[h].caught + stoppedAt[h].tripped })).sort((a, b) => b.n - a.n || (a.host < b.host ? -1 : 1)),
    taken: Object.keys(taken).map(h => ({ host: h, n: taken[h] })).sort((a, b) => b.n - a.n || (a.host < b.host ? -1 : 1)),
    paths: Object.values(paths).sort((a: Any, b: Any) => b.n - a.n).slice(0, 8), hist, maxStep
  };
}

/** the same attacker and seed under every sensor placement and decoy set */
export function compare(A: Any, cfg: SimCfg) {
  const pls = A.DB.placements.length ? A.DB.placements.map((p: Any) => p.id) : [''];
  const sets = A.DB.decoySets.length ? A.DB.decoySets.map((d: Any) => d.id) : [''];
  const rows: Any[] = [];
  pls.forEach((pl: string) => sets.forEach((ds: string) => { const r = simulate(A, { ...cfg, placement: pl, decoySet: ds }); if (r) rows.push({ placement: pl, decoySet: ds, ...r }); }));
  const best = rows.slice().sort((a, b) => a.rate.reached - b.rate.reached || (a.firstAlarm ?? 99) - (b.firstAlarm ?? 99))[0];
  return { rows, best: best ? best.placement + '|' + best.decoySet : null };
}

/** a fingerprint of what a run depends on, so a saved run shows when the register has moved on */
export function simFingerprint(A: Any, cfg: Partial<SimCfg>) {
  const D = A.DB, m = D.meta, one = (l: Any[], id?: string) => l.find((x: Any) => x.id === id) || null;
  const s = JSON.stringify([D.hosts.map((h: Any) => [h.id, h.subnet, h.kind, h.services, h.criticality]), D.rules.map((r: Any) => [r.action, r.source, r.dest, r.port]), D.holdings.map((h: Any) => [h.principal, h.host]),
    D.principals.map((p: Any) => [p.id, p.privilege, p.honey]), D.sensors.map((x: Any) => [x.id, x.kind]), D.subnets.map((x: Any) => [x.id, x.site]), D.vlans.map((v: Any) => [v.id, v.subnets]),
    one(D.placements, cfg.placement), one(D.decoySets, cfg.decoySet), one(D.personas, cfg.persona), one(D.footholds, cfg.foothold), one(D.objectives, cfg.objective),
    m.servicePorts, m.lateralServices, m.domainPrivileges, m.defaultAction, m.intraSubnet, m.crownKinds]);
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36).toUpperCase();
}
