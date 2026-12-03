// Sheet 08 of the Application Atlas: the TIME quadrant.
import { QKey, Quadrant, type QPoint } from '../kit/Quadrant';
import { FITNESS_COST, TIME_ZONES, VALUE_TIER_SHARE, timePlaces } from './time';
import { Fig, Mid, SheetHead, SortTable, Tab, Tiles, TierLabel, useAA, type Any } from './ui';

const TONE: Record<string, string> = { C1: 'var(--t1)', C2: 'var(--t2)', C3: 'var(--t3)', C4: 'var(--t4)' };

export function TimeSheet() {
  const { A } = useAA();
  const DB = A.DB;
  const live = DB.apps.filter((a: Any) => A.liveApp(a) && A.appPass(a));
  const planned = DB.apps.filter((a: Any) => !A.liveApp(a) && A.appPass(a)).length;
  const P = timePlaces(A, live), at: Record<string, Any> = {};
  P.forEach(p => { at[p.id] = p; });
  const top = Math.max(1, ...live.map((a: Any) => A.num(a.users) || 0));
  const points: QPoint[] = live.map((a: Any) => {
    const p = at[a.id];
    return { id: a.id, x: p.fitness, y: p.value, size: (A.num(a.users) || 0) / top, tone: TONE[a.criticality] || 'var(--muted)',
      tip: a.id + ' ' + a.name + ': value ' + p.value + ', fitness ' + p.fitness + ', ' + TIME_ZONES[p.zone].name.toLowerCase() };
  });
  const n = (z: number) => P.filter(p => p.zone === z).length;
  const C = FITNESS_COST;
  return (
    <div className="page" style={{ maxWidth: 'none' }}>
      <SheetHead n="08" title="TIME quadrant" lede="Each live application placed by its business value and its technical fitness, then read as Tolerate, Invest, Migrate or Eliminate. Both scores come from what the atlas already works out: criticality and users for value; support, single points, recovery and findings across its chain for fitness." />
      <Tiles list={[[TIME_ZONES[1].name, n(1), false, 'high value, sound'], [TIME_ZONES[0].name, n(0), n(0) > 0, 'high value, weak ground'],
        [TIME_ZONES[3].name, n(3), false, 'sound, low value'], [TIME_ZONES[2].name, n(2), n(2) > 0, 'low value, poor health'], ['Not placed', planned, false, 'planned, not live']]} />
      <div className="fig">
        <Fig n="8.1" title="Technical fitness against business value" cap="Fitness across, value up, each 0 to 100. Dot size is users; colour is criticality. Select an application to open its file." />
        <Quadrant points={points} zones={TIME_ZONES as Any} xLabel="Technical fitness" yLabel="Business value" xEnds={['Poor health', 'Sound']} yEnds={['Low value', 'High value']}
          label={'TIME quadrant of ' + A.plural(live.length, 'live application')} />
        <QKey items={A.TIER_ORDER.map((t: string) => [TONE[t] || 'var(--muted)', t + ' ' + A.tierOf(t).name] as [string, string])} size="Dot size: users" />
      </div>
      <div className="fig">
        <Tab n="8.2" title="Where each application sits, and why" cap="Sorted by zone: the applications that need a decision first. What takes fitness down is listed against each one; fix those and it moves right." />
        <SortTable k="time" rows={live} rowAttrs={(a: Any) => ({ id: a.id, cls: at[a.id].zone === 0 ? 'hot' : '' })} def={{ k: 'z', d: 1 }} cols={[
          ['z', 'Zone', 'nw', (a: Any) => [0, 2, 1, 3].indexOf(at[a.id].zone) * 1000 - at[a.id].value, (a: Any) => <b>{TIME_ZONES[at[a.id].zone].name}</b>],
          ['a', 'Application', '', (a: Any) => a.id, (a: Any) => <><Mid id={a.id} /><b>{a.name}</b></>],
          ['t', 'Tier', 'nw', (a: Any) => A.TIER_ORDER.indexOf(a.criticality), (a: Any) => <TierLabel t={a.criticality} />],
          ['v', 'Value', 'r nw', (a: Any) => -at[a.id].value, (a: Any) => <><b>{at[a.id].value}</b><div className="mono-muted">{at[a.id].vWhy[1]}</div></>],
          ['f', 'Fitness', 'r nw', (a: Any) => -at[a.id].fitness, (a: Any) => <b className={at[a.id].fitness < 50 ? 'bad' : ''}>{at[a.id].fitness}</b>],
          ['w', 'What takes fitness down', '', (a: Any) => at[a.id].fWhy.length, (a: Any) => at[a.id].fWhy.length ? <span className="mono-muted">{at[a.id].fWhy.join(' · ')}</span> : <span className="good">Nothing</span>]]} />
      </div>
      <div className="fig method"><h2><b>METHOD</b>How the quadrant is worked out</h2>
        <p>Business value: criticality carries {Math.round(VALUE_TIER_SHARE * 100)}% ({A.TIER_ORDER.map((t: string, i: number) => t + ' ' + Math.round((A.TIER_ORDER.length - i) / A.TIER_ORDER.length * 100)).join(', ')}), and reach the other {Math.round((1 - VALUE_TIER_SHARE) * 100)}%, on a log scale of users against the largest live application. Technical fitness starts at 100 and loses {C.unsupported[0]} for a component of its own out of support (or {C.ending[0]} if support is ending), {C.spof[0]} for a single point of failure, {C.rtoGap} for an RTO gap, {C.rpoGap} for an RPO gap, {C.drGap} for DR below policy, and {C.finding.Critical}, {C.finding.High} or {C.finding.Medium} for the worst other critical, high or medium finding on the application or its own components. A support or single-point problem in a component other live applications share costs half ({C.unsupported[1]}, {C.ending[1]} and {C.spof[1]}): it is a platform problem, real for every application on it but not this one&rsquo;s alone. A score of 50 or more is the upper half. Invest: valuable and sound. Migrate: valuable, but on ground that needs replacing. Tolerate: sound but of little value, so leave it be. Eliminate: little value and poor health, so plan to retire it. Planned applications are left out until they go live.</p></div>
    </div>);
}
