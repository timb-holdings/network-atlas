// The Network Atlas's two 3D figures (Figures3D, not Net3D: macOS would take that for net3d.ts): the network itself on Sheet 02, and host risk on Sheet 04.
import { Plot3D } from '../kit/Plot3D';
import { CRED_WEIGHT, TRUST_TONE, hostRisk, network3d, riskPoints } from './net3d';
import { Fig, Ref, SortTable, Tab, Tiles, TrustTag, useAA, type Any } from './ui';

const Key = ({ items }: { items: [string, string, boolean?][] }) =>
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: '10px', color: 'var(--muted)', margin: '6px 0 0' }}>
    {items.map(([tone, text, line]) => <span key={text} style={{ display: 'inline-flex', alignItems: 'center' }}>
      <span aria-hidden="true" style={line ? { display: 'inline-block', width: '18px', height: 0, borderTop: '2px solid ' + tone, marginRight: '5px' } : { display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%', marginRight: '5px', background: tone }} />{text}</span>)}</div>;

/** Sheet 02 in 3D */
export function Net3DFig({ site }: { site?: string }) {
  const { A, st, redraw, print } = useAA();
  const upOnly = st.nd3dAll !== true;
  const M = network3d(A, { site, upOnly });
  if (!M.plates.length) return <p className="mono-muted">No networks {site ? 'at this site ' : ''}to draw yet.</p>;
  return <div className="fig">
    <Fig n="2.1" title={'The network in three dimensions' + (site ? ': ' + A.nameOf(site) : '')} cap={<>Each site is a strip of the floor; each network a plate at the height of its trust level, External at the bottom and Restricted at the top, with its hosts on it. A line joins two networks when a host on one reaches a host on the other; a solid line climbs into a more trusted network. Decoys are left off. Select a host or a network to open its file.</>} />
    {print ? null : <label className="chk" style={{ fontSize: '10px' }}><input type="checkbox" checked={!upOnly} onChange={e => { st.nd3dAll = e.target.checked; redraw(); }} /> Show traffic into equally or less trusted networks too</label>}
    <Plot3D viewKey="nd3d" label={'The network in three dimensions, ' + A.plural(M.plates.length, 'network') + ' at ' + A.plural(M.sites, 'site')} plates={M.plates} points={M.points} lines={M.lines}
      axes={[{ title: 'Site', ticks: M.siteTicks }, { title: 'Trust level', ticks: M.trustTicks }, { title: 'Networks at the site', ticks: [] }]} height={560} />
    <Key items={A.TRUST.map((t: string) => [TRUST_TONE[t], A.TRUST_NAME[t] + ' network'] as [string, string]).concat([['var(--warn)', 'Into a more trusted network', true]] as [string, string, boolean][])} />
    <Key items={[['var(--t1)', 'Host, worst finding critical'], ['var(--t2)', 'High'], ['var(--t3)', 'Medium'], ['var(--g2)', 'Low or none'], ['var(--muted)', 'Outside host']]} />
    <p className="mono-muted" style={{ fontSize: '10px' }}>Large dots are crown hosts; a ring marks a host in the {A.DB.meta.scopeName}.</p>
  </div>;
}

/** Sheet 04: host risk in 3D */
export function Risk3DFig() {
  const { A } = useAA();
  const R = hostRisk(A), pts = riskPoints(A, R);
  if (!R.length) return null;
  const zone = R.filter(r => r.zone), at: Record<string, Any> = {};
  R.forEach(r => { at[r.id] = r; });
  const near = R.filter(r => r.hops === 0).length;
  return <>
    <Tiles list={[['High on all three', zone.length, zone.length > 0, 'exposed, critical, privileged'], ['Exposed', R.filter(r => r.exposure >= 50).length, false, 'within half the reach'],
      ['Critical', R.filter(r => r.criticality >= 50).length, false, 'crown, critical or high'], ['Privileged credentials', R.filter(r => r.creds >= 50).length, false, 'score 50 or more'], ['Starting points', near, false, 'on an outside network or a foothold']]} />
    <div className="fig"><Fig n="4.5" title="Host risk in three dimensions" cap={<>Each host by how close an attacker starts (exposure), how much it matters (criticality) and the privileged credentials an attacker would find on it. The boxed corner is high on all three: fix those first. Colour is the host's trust level; dot size its open findings. Select a host to open its file.</>} />
      <Plot3D viewKey="risk3d" walls label={'Host risk of ' + A.plural(R.length, 'host')} points={pts} box={{ x: [50, 100], y: [50, 100], z: [50, 100], label: 'HIGH ON ALL THREE' }}
        axes={[{ title: 'Exposure' }, { title: 'Criticality' }, { title: 'Credentials' }]} height={560} />
      <Key items={A.TRUST.map((t: string) => [TRUST_TONE[t], A.TRUST_NAME[t]] as [string, string])} /></div>
    <div className="fig"><Tab n="4.6" title="Every host's three scores" cap="Sorted with the hosts high on all three first, then by the three scores together." />
      <SortTable k="risk3d" rows={R.map(r => A.obj(r.id))} rowAttrs={h => ({ id: h.id, cls: at[h.id].zone ? 'hot' : '' })} def={{ k: 's', d: 1 }} cols={[
        ['s', 'Rank', 'nw', h => (at[h.id].zone ? 0 : 1000) - at[h.id].exposure - at[h.id].criticality - at[h.id].creds, h => at[h.id].zone ? <b className="bad">All three</b> : <span className="mono-muted">·</span>],
        ['h', 'Host', '', h => h.id, h => <><Ref id={h.id} /> <span className="mono-muted">{h.address}</span></>],
        ['t', 'Trust', 'nw', h => A.TRUST.indexOf(A.trustOf(h)), h => <TrustTag t={A.trustOf(h)} />],
        ['e', 'Exposure', 'r nw', h => -at[h.id].exposure, h => { const r = at[h.id]; return <><b>{r.exposure}</b><div className="mono-muted">{r.hops == null ? 'not reached' : r.hops === 0 ? 'starts there' : A.plural(r.hops, 'hop') + ' from ' + r.via}</div></>; }],
        ['c', 'Criticality', 'r nw', h => -at[h.id].criticality, h => <><b>{at[h.id].criticality}</b><div className="mono-muted">{A.isCrown(h) ? 'crown' : h.criticality || 'not set'}</div></>],
        ['k', 'Credentials', 'r nw', h => -at[h.id].creds, h => <b>{at[h.id].creds}</b>],
        ['w', 'Privileged credentials held there', '', h => at[h.id].credWhy.length, h => at[h.id].credWhy.length ? <span className="mono-muted">{at[h.id].credWhy.join(' · ')}</span> : <span className="mono-muted">None recorded</span>]]} /></div>
    <div className="fig method"><h2><b>METHOD</b>How the three scores are worked out</h2>
      <p>Exposure counts hops: a host on an outside network (the internet or a third party) starts there, a host one of those reaches on any service is one hop in, and a host an attacker takes from a foothold is as many hops in as the wave it falls in (Table 4.3). The fewest hops counts, and the score runs from 100 for a starting point down toward 0 at the furthest reached; a host nothing reaches scores 0. Criticality is 100 for a crown host, otherwise 70, 40 or 15 for high, medium or low. Credentials add up what an attacker would find there: {Object.keys(CRED_WEIGHT).map(k => (A.PRIV_NAME[k] || k).toLowerCase() + ' ' + CRED_WEIGHT[k]).join(', ')}, to a most of 100; honey credentials are left out. A score of 50 or more is the upper half of each axis.</p></div>
  </>;
}
