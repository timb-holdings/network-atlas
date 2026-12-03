// The TIME quadrant (Sheet 08): each live application placed by its business value and its
// technical fitness, then read as Tolerate, Invest, Migrate or Eliminate. Both scores come
// from what the atlas already works out, so the quadrant moves as the register does.
import type { Any } from './ui';

/** top left, top right, bottom left, bottom right (fitness across, value up) */
export const TIME_ZONES = [
  { key: 'migrate', name: 'Migrate', note: 'worth keeping, built on weak ground', shade: 'act' as const },
  { key: 'invest', name: 'Invest', note: 'valuable and sound: build on it', shade: 'good' as const },
  { key: 'eliminate', name: 'Eliminate', note: 'little value, poor health: retire', shade: undefined },
  { key: 'tolerate', name: 'Tolerate', note: 'sound but low value: leave be', shade: undefined }];

/** what each problem in an application's chain takes off its technical fitness: the first
 * figure when the component is the application's own, the second when other live applications
 * share it (a platform problem, which weighs on every application it carries but is not this
 * application's alone) */
export const FITNESS_COST = {
  unsupported: [30, 15], ending: [10, 5], spof: [20, 10], rtoGap: 15, rpoGap: 10, drGap: 10,
  /** the worst other open finding on the application or its own components; support, single
   * points and recovery gaps are counted above, so their findings are not counted twice */
  finding: { Critical: 20, High: 10, Medium: 5 } as Record<string, number>,
};
const COUNTED = ['eos', 'eos-soon', 'expiring', 'spof', 'rto', 'rpo', 'dr'];
/** business value: criticality carries this share, reach (users) the rest */
export const VALUE_TIER_SHARE = 0.75;

export interface AppPlace {
  id: string; value: number; fitness: number; zone: number;
  vWhy: string[]; fWhy: string[];
}

export function timePlaces(A: Any, apps: Any[]): AppPlace[] {
  const DB = A.DB, n = A.TIER_ORDER.length;
  const maxUsers = Math.max(0, ...DB.apps.filter(A.liveApp).map((a: Any) => A.num(a.users) || 0));
  const spofApps: Record<string, string[]> = {};
  A.spofs().filter((s: Any) => !s.internal).forEach((s: Any) => s.b.apps.forEach((a: Any) => { (spofApps[a.id] = spofApps[a.id] || []).push(s.id); }));
  return apps.map(a => {
    const i = A.TIER_ORDER.indexOf(a.criticality), tierPart = i < 0 ? 0 : (n - i) / n * 100;
    const users = A.num(a.users) || 0, reach = maxUsers > 0 ? Math.log10(users + 1) / Math.log10(maxUsers + 1) * 100 : 0;
    const value = Math.round(VALUE_TIER_SHARE * tierPart + (1 - VALUE_TIER_SHARE) * reach);
    const vWhy = [(i < 0 ? 'No tier' : a.criticality + ' ' + A.tierOf(a.criticality).name), users ? A.plural(users, 'user') : 'No users recorded'];

    let fitness = 100;
    const fWhy: string[] = [];
    const chain = [a.id].concat(Object.keys(A.closure(a.id)));
    const shared = (id: string) => id !== a.id && A.carriedApps(id).filter((x: Any) => x.id !== a.id).length > 0;
    const own = chain.filter(id => !shared(id));
    const cost = (ids: string[], pair: number[], what: string) => {
      const o = ids.filter(id => !shared(id)), sh = ids.filter(shared);
      if (o.length) { fitness -= pair[0]; fWhy.push(what + ': ' + o.join(', ')); }
      else if (sh.length) { fitness -= pair[1]; fWhy.push(what + ', shared: ' + sh.join(', ')); }
      return ids.length > 0;
    };
    const state = (id: string) => A.lifecycle(id).state;
    if (!cost(chain.filter(id => state(id) === 'Unsupported' || state(id) === 'Expired'), FITNESS_COST.unsupported, 'Out of support'))
      cost(chain.filter(id => state(id) === 'Ending' || state(id) === 'Expiring'), FITNESS_COST.ending, 'Support ending');
    cost(spofApps[a.id] || [], FITNESS_COST.spof, 'Single point');
    const r = A.resilience(a.id);
    if (r.rtoGap) { fitness -= FITNESS_COST.rtoGap; fWhy.push('RTO gap'); }
    if (r.rpoGap) { fitness -= FITNESS_COST.rpoGap; fWhy.push('RPO gap'); }
    if (r.drGap) { fitness -= FITNESS_COST.drGap; fWhy.push('DR below policy'); }
    let worst: string | null = null;
    own.forEach(id => A.findingsFor(id).forEach((f: Any) => {
      if (COUNTED.indexOf(String(f.key || '').split('|')[0]) >= 0) return;
      if (!worst || A.SEV_RANK[f.sev] < A.SEV_RANK[worst]) worst = f.sev;
    }));
    if (worst && FITNESS_COST.finding[worst]) { fitness -= FITNESS_COST.finding[worst]; fWhy.push(worst + ' finding on it or its own components'); }
    fitness = Math.max(0, fitness);
    return { id: a.id, value, fitness, zone: (value >= 50 ? 0 : 2) + (fitness >= 50 ? 1 : 0), vWhy, fWhy };
  });
}
