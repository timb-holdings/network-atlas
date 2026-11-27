// Sheet 01, the application map (web/js/03-map.js), in React. The layout is the
// original's line for line: four columns, groups by unit, category and class,
// barycentric ordering, ports spread along each box, zone grid, legend, and the
// fold rule that collapses groups of more than 12 once the map passes 150 boxes.
import { Fragment, useRef, type ReactNode } from 'react';
import { useAA, type Any } from './ui';

const MAPAUTO = 150;

function Glyph({ c, x, y }: { c: string; x: number; y: number }) {
  const g = { fill: 'none', stroke: 'var(--g2)', strokeWidth: 1 } as const;
  const X = (v: number) => x + v, Y = (v: number) => y + v;
  switch (c) {
    case 'Physical server': return <><rect {...g} x={X(7)} y={Y(9)} width={16} height={6} /><rect {...g} x={X(7)} y={Y(17)} width={16} height={6} /><path {...g} d={`M${X(10)} ${Y(12)}h2M${X(10)} ${Y(20)}h2`} /></>;
    case 'Virtual machine': return <><rect {...g} x={X(7)} y={Y(9)} width={16} height={14} strokeDasharray="2 1.5" /><rect {...g} x={X(10)} y={Y(12)} width={10} height={8} /></>;
    case 'Database': return <path {...g} d={`M${X(9)} ${Y(10)}v12M${X(9)} ${Y(10)}a6 2.2 0 0 0 12 0a6 2.2 0 0 0 -12 0M${X(21)} ${Y(10)}v12a6 2.2 0 0 1 -12 0M${X(9)} ${Y(16)}a6 2.2 0 0 0 12 0`} />;
    case 'Storage': return <><rect {...g} x={X(7)} y={Y(10)} width={16} height={12} /><path {...g} d={`M${X(7)} ${Y(16)}h16M${X(19)} ${Y(13)}h1M${X(19)} ${Y(19)}h1`} /></>;
    case 'Cloud resource': return <path {...g} d={`M${X(10)} ${Y(21)}h11a3.5 3.5 0 0 0 -.5-7a5 5 0 0 0 -9.5-1a4 4 0 0 0 -1 8z`} />;
    case 'SaaS subscription': return <path {...g} d={`M${X(10)} ${Y(18)}h11a3.5 3.5 0 0 0 -.5-7a5 5 0 0 0 -9.5-1a4 4 0 0 0 -1 8zM${X(9)} ${Y(22)}h13`} />;
    case 'Licence': return <><rect {...g} x={X(8)} y={Y(9)} width={14} height={14} /><path {...g} d={`M${X(11)} ${Y(13)}h8M${X(11)} ${Y(16)}h8M${X(11)} ${Y(19)}h4`} /></>;
    case 'Network device': return <><rect {...g} x={X(7)} y={Y(12)} width={16} height={8} /><path {...g} d={`M${X(10)} ${Y(16)}h1M${X(13)} ${Y(16)}h1M${X(16)} ${Y(16)}h1M${X(19)} ${Y(16)}h1`} /></>;
    case 'Security appliance': return <path {...g} d={`M${X(15)} ${Y(8)}l7 3v5c0 4-3 6.5-7 8c-4-1.5-7-4-7-8v-5z`} />;
    case 'Circuit': return <path {...g} d={`M${X(7)} ${Y(16)}h4l2-5l4 10l2-5h4`} />;
    case 'Certificate': return <><rect {...g} x={X(8)} y={Y(9)} width={14} height={10} /><circle {...g} cx={X(15)} cy={Y(21)} r={2.5} /></>;
    case 'Domain': return <><circle {...g} cx={X(15)} cy={Y(16)} r={6.5} /><path {...g} d={`M${X(8.5)} ${Y(16)}h13M${X(15)} ${Y(9.5)}c-3 4-3 9 0 13M${X(15)} ${Y(9.5)}c3 4 3 9 0 13`} /></>;
    case 'Endpoint fleet': return <><rect {...g} x={X(8)} y={Y(10)} width={14} height={9} /><path {...g} d={`M${X(6)} ${Y(22)}h18`} /></>;
    case 'Mobile fleet': return <><rect {...g} x={X(11)} y={Y(8)} width={9} height={16} rx={1.5} /><path {...g} d={`M${X(14)} ${Y(21)}h3`} /></>;
    default: return <rect {...g} x={X(9)} y={Y(10)} width={12} height={12} />;
  }
}
function SvcGlyph({ cat, x, y }: { cat: string; x: number; y: number }) {
  return <><circle fill="none" stroke="var(--g2)" strokeWidth={1} cx={x + 15} cy={y + 16} r={6.5} /><text x={x + 15} y={y + 19} textAnchor="middle" className="sgl">{(cat || '?').charAt(0)}</text></>;
}

const grpKey = (c: number, k: string) => c + ':' + k;

/** the original RENDER.map's layout, without the drawing */
export function mapLayout(A: Any, hostW: number, hostH: number) {
  const { st, DB } = A;
  const show = A.mapModel(), G = A.graph(), total = Object.keys(show).length;
  const W = Math.max(1240, hostW || 1240);
  const P = 26, top = 108, cw = [232, 208, 228, 228], nh = [50, 44, 44, 44], gap = 8;
  const inner = W - 2 * P - 56, spare = inner - A.sum(cw), gx = spare / 3;
  const xs = [P + 28]; for (let c = 1; c < 4; c++) xs.push(Math.round(xs[c - 1] + cw[c - 1] + gx));
  const isShut = (gk: string, n: number) => st.shut[gk] ? true : st.open[gk] ? false : total > MAPAUTO && n > 12;
  const groups: Any[][] = [[], [], [], []];
  DB.units.concat(['(No unit)']).forEach((u: string) => {
    const l = DB.apps.filter((a: Any) => show[a.id] && (u === '(No unit)' ? DB.units.indexOf(a.unit) < 0 : a.unit === u)).map((a: Any) => a.id);
    if (l.length) groups[0].push({ key: u, label: u.toUpperCase(), ids: l });
  });
  const cats = A.SVC_CATS.concat(A.uniq(DB.services.map((s: Any) => s.category || 'Other').filter((c: string) => A.SVC_CATS.indexOf(c) < 0)).sort());
  cats.forEach((c: string) => {
    const l = DB.services.filter((s: Any) => show[s.id] && (s.category || 'Other') === c).map((s: Any) => s.id);
    if (l.length) groups[1].push({ key: c, label: c.toUpperCase(), ids: l });
  });
  A.CLASS_GROUPS.forEach((g: Any) => {
    const col = g[0] === 'C' ? 2 : 3;
    const l = DB.assets.filter((a: Any) => show[a.id] && g[2].indexOf(A.cls(a)) >= 0).map((a: Any) => a.id);
    if (l.length) groups[col].push({ key: g[1], label: g[1], ids: l });
  });
  const rep: Record<string, string> = {}, grpInfo: Record<string, Any> = {};
  groups.forEach((gs, c) => gs.forEach(g => {
    g.gk = grpKey(c, g.key); g.shut = isShut(g.gk, g.ids.length);
    if (g.shut) { const pid = 'grp:' + g.gk; g.members = g.ids; g.ids = [pid]; g.members.forEach((id: string) => { rep[id] = pid; }); grpInfo[pid] = g; }
  }));
  A.MAPREP = rep;
  const R = (id: string) => rep[id] || id;
  const adj: Record<string, string[]> = {}, seenE: Record<string, 1> = {}, edges: Any[] = [];
  Object.keys(show).forEach(id => G.deps[id].forEach((d: string) => {
    if (!show[d]) return; const a = R(id), b = R(d); if (a === b) return; const k = a + '>' + b; if (seenE[k]) return; seenE[k] = 1;
    edges.push({ a, b, any: G.mode[id] === 'any' && !rep[id] }); (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a);
  }));
  let pos: Record<string, Any> = {};
  function place(col: number, order: boolean) {
    let y = top;
    groups[col].forEach(g => {
      if (order && g.ids.length > 1) {
        g.ids = g.ids.map((id: string, i: number) => { const ys = (adj[id] || []).filter(o => pos[o] && o !== id).map(o => pos[o].y); return { id, i, b: ys.length ? A.sum(ys) / ys.length : 1e9 + i }; })
          .sort((a: Any, b: Any) => a.b - b.b || a.i - b.i).map((o: Any) => o.id);
      }
      g.y0 = y; y += 19;
      g.ids.forEach((id: string) => { pos[id] = { x: xs[col], y, w: cw[col], h: nh[col], col }; y += nh[col] + gap; });
      g.y1 = y - gap; y += 16;
    });
    return y;
  }
  place(0, false); place(1, true); place(2, true); place(3, true);
  const keep = pos; pos = {};
  groups[0].forEach(g => {
    if (g.ids.length < 2) return;
    g.ids = g.ids.map((id: string, i: number) => { const ys = (adj[id] || []).filter(o => keep[o] && keep[o].col > 0).map(o => keep[o].y); return { id, i, b: ys.length ? A.sum(ys) / ys.length : 1e9 + i }; })
      .sort((a: Any, b: Any) => a.b - b.b || a.i - b.i).map((o: Any) => o.id);
  });
  const bottoms = [place(0, false), place(1, true), place(2, true), place(3, true)];
  const maxY = Math.max(...bottoms);
  const legendH = 92, H = Math.max(maxY + legendH + 60, hostH || 600);
  const ports: Record<string, Any[]> = {};
  const addPort = (n: string, side: string, other: string, e: Any, end: number) => { const k = n + '|' + side; (ports[k] = ports[k] || []).push({ o: other, e, end }); };
  edges.forEach(e => {
    const ca = pos[e.a].col, cb = pos[e.b].col;
    if (cb > ca) { addPort(e.a, 'R', e.b, e, 1); addPort(e.b, 'L', e.a, e, 2); }
    else if (cb < ca) { addPort(e.a, 'L', e.b, e, 1); addPort(e.b, 'R', e.a, e, 2); }
    else { addPort(e.a, 'R', e.b, e, 1); addPort(e.b, 'R', e.a, e, 2); e.same = true; }
  });
  Object.keys(ports).forEach(k => {
    const cut = k.lastIndexOf('|'), nid = k.slice(0, cut), side = k.slice(cut + 1), n = pos[nid], list = ports[k];
    list.sort((p, q) => pos[p.o].y - pos[q.o].y);
    list.forEach((p, i) => { const yy = n.y + n.h * (i + 1) / (list.length + 1), xx = side === 'R' ? n.x + n.w : n.x; if (p.end === 1) { p.e.x1 = xx; p.e.y1 = yy; } else { p.e.x2 = xx; p.e.y2 = yy; } });
  });
  const tierOfRep = (id: string) => {
    const g = grpInfo[id];
    return g ? A.bestTier(g.members.map((m: string) => A.node(m).kind === 'app' ? A.obj(m).criticality : A.inherited(m))) : A.inherited(id);
  };
  return { W, H, P, top, xs, cw, groups, pos, edges, grpInfo, rep, tierOfRep, legendH, G };
}

/** applyFocus: what the selection lights up */
function focus(A: Any, rep: Record<string, string>) {
  const { st } = A, id = st.sel;
  const R = (x: string) => rep[x] || x;
  if (!id || !A.node(id)) return null;
  const lit: Record<string, 1> = {}, fail: Record<string, 1> = {}, up: Record<string, 1> = {}, down: Record<string, 1> = {};
  if (st.hl === 'fail') Object.keys(A.impact(id)).forEach(k => { fail[R(k)] = 1; lit[R(k)] = 1; });
  else { lit[R(id)] = 1; Object.keys(A.closure(id)).forEach(k => { lit[R(k)] = 1; }); Object.keys(A.carries(id)).forEach(k => { lit[R(k)] = 1; }); }
  Object.keys(A.closure(id)).forEach(k => { up[R(k)] = 1; }); Object.keys(A.carries(id)).forEach(k => { down[R(k)] = 1; });
  return { me: R(id), lit, fail, up, down, hl: st.hl };
}

function nodeTip(A: Any, id: string) {
  const n = A.node(id), o = n.o, b = A.blast(id), esc = A.esc, lines = ['<b>' + esc(A.label(id)) + '</b>'];
  if (n.kind === 'app') {
    const R = A.resilience(id);
    lines.push(esc(A.tierOf(o.criticality) ? o.criticality + ' ' + A.tierOf(o.criticality).name : 'Criticality not set') + ' · ' + esc(o.status));
    lines.push('RTO need ' + A.hrs(R.req.rto) + ', achievable ' + A.hrs(R.rto));
    lines.push('RPO need ' + A.hrs(R.req.rpo) + ', achievable ' + (R.rpo == null ? 'n/a' : A.hrs(R.rpo)));
  } else {
    lines.push(esc(n.kind === 'svc' ? o.category + ' service' : o.class + (o.version ? ', ' + o.version : '')));
    const it = A.inherited(id); lines.push(it ? 'Carries ' + it + ' work' : 'Carries no live application');
    if (n.kind === 'asset') { const L = A.lifecycle(id); if (L.state !== 'N/A') lines.push('Support: ' + esc(L.state) + (o.eos ? ' (' + esc(A.fmtD(o.eos)) + ')' : '')); }
  }
  lines.push('If it fails: ' + A.plural(b.n, 'application') + ' stop' + (b.n === 1 ? 's' : ''));
  const f = A.findingsFor(id); if (f.length) lines.push(A.plural(f.length, 'open finding') + ', worst ' + f[0].sev.toLowerCase());
  return lines.join('<br>');
}

/** the map as an SVG element; the report draws it too */
export function MapSVG({ hostW, hostH, layout }: { hostW: number; hostH: number; layout?: ReturnType<typeof mapLayout> }) {
  const { A, st, select, redraw, print } = useAA();
  const { DB } = A;
  const L = layout ?? mapLayout(A, hostW, hostH);
  const { W, H, P, top, xs, cw, groups, pos, edges, grpInfo, rep, tierOfRep, legendH, G } = L;
  const F = print ? null : focus(A, rep);
  const z = st.zoom || 1;
  const toggle = (g: Any) => { delete st.open[g.gk]; delete st.shut[g.gk]; if (g.shut) st.open[g.gk] = 1; else st.shut[g.gk] = 1; redraw(); };
  const onKey = (f: () => void) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } };
  const zones: ReactNode[] = [];
  const nz = Math.max(4, Math.round(W / 220)), letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (let i = 0; i < nz; i++) {
    const zx = 10 + (W - 20) * (i + .5) / nz;
    zones.push(<Fragment key={'zx' + i}><text className="zone" x={zx} y={P - 8} textAnchor="middle">{i + 1}</text><text className="zone" x={zx} y={H - P + 17} textAnchor="middle">{i + 1}</text></Fragment>);
    if (i > 0) { const tx = 10 + (W - 20) * i / nz; zones.push(<Fragment key={'tx' + i}><line x1={tx} y1={10} x2={tx} y2={P - 6} stroke="var(--rule)" /><line x1={tx} y1={H - P + 6} x2={tx} y2={H - 10} stroke="var(--rule)" /></Fragment>); }
  }
  const nzy = Math.max(3, Math.round(H / 240));
  for (let j = 0; j < nzy; j++) {
    const zy = 10 + (H - 20) * (j + .5) / nzy, ch = letters[j % letters.length];
    zones.push(<Fragment key={'zy' + j}><text className="zone" x={P - 12} y={zy + 3} textAnchor="middle">{ch}</text><text className="zone" x={W - P + 12} y={zy + 3} textAnchor="middle">{ch}</text></Fragment>);
    if (j > 0) { const ty = 10 + (H - 20) * j / nzy; zones.push(<Fragment key={'ty' + j}><line x1={10} y1={ty} x2={P - 6} y2={ty} stroke="var(--rule)" /><line x1={W - P + 6} y1={ty} x2={W - 10} y2={ty} stroke="var(--rule)" /></Fragment>); }
  }
  const heads = [['A', 'APPLICATIONS'], ['B', 'SHARED SERVICES'], ['C', 'PLATFORM, DATA, SAAS'], ['D', 'NETWORK, TRUST, ENDPOINTS']];
  const spofSet: Record<string, string> = {}; A.spofs().forEach((x: Any) => { spofSet[x.id] = x.internal ? 'u' : 's'; });
  const ly = H - P - legendH + 4, lx = P + 20, lw = Math.min(W - 2 * P - 40, 1100), ex = lx + 10 + 4 * 175;
  const tip = (id: string) => (e: React.SyntheticEvent<SVGGElement>) => e.currentTarget.setAttribute('data-tip', nodeTip(A, id));

  return (
    <svg className={'sch' + (F ? ' focus' : '')} id="sch" xmlns="http://www.w3.org/2000/svg" width={Math.round(W * z)} height={Math.round(H * z)} viewBox={`0 0 ${W} ${H}`}
      role="group" aria-label="Map of applications, shared services and inventory">
      <defs><pattern id="g1" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="var(--grid)" strokeWidth="1" /></pattern>
        <pattern id="g2" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="url(#g1)" /><path d="M50 0H0V50" fill="none" stroke="var(--grid2)" strokeWidth="1" /></pattern></defs>
      <rect className="bg" x={0} y={0} width={W} height={H} fill="url(#g2)" />
      <rect className="sheet-border" x={10.5} y={10.5} width={W - 21} height={H - 21} /><rect className="sheet-inner" x={P - 6 + .5} y={P - 6 + .5} width={W - 2 * P + 12} height={H - 2 * P + 12} />
      {zones}
      {heads.map((h, c) => {
        const n = A.sum(groups[c].map((g: Any) => g.members ? g.members.length : g.ids.length));
        return <Fragment key={h[0]}><text className="colhead" x={xs[c]} y={top - 34}><tspan className="k">{h[0]}</tspan> {h[1]} ({n})</text><line className="colrule" x1={xs[c]} y1={top - 26} x2={xs[c] + cw[c]} y2={top - 26} /></Fragment>;
      })}
      {edges.map((e: Any, i: number) => {
        const t = tierOfRep(e.a);
        let cls = 'edge' + (t === 'C1' ? ' e-C1' : t === 'C2' ? ' e-C2' : '') + (e.any ? ' any' : '') + (grpInfo[e.a] || grpInfo[e.b] ? ' agg' : '');
        if (F) {
          if (F.hl === 'fail') { if (F.fail[e.a] && F.fail[e.b]) cls += ' lit fail'; }
          else if (((e.a === F.me || F.up[e.a]) && F.up[e.b]) || ((e.b === F.me || F.down[e.b]) && F.down[e.a])) cls += ' lit';
        }
        let d;
        if (e.same) { const off = Math.min(70, 22 + Math.abs(e.y2 - e.y1) * .18); d = `M${e.x1} ${e.y1}C${e.x1 + off} ${e.y1} ${e.x2 + off} ${e.y2} ${e.x2} ${e.y2}`; }
        else { const dx = Math.max(30, Math.abs(e.x2 - e.x1) * .5), sg = e.x2 > e.x1 ? 1 : -1; d = `M${e.x1} ${e.y1}C${e.x1 + sg * dx} ${e.y1} ${e.x2 - sg * dx} ${e.y2} ${e.x2} ${e.y2}`; }
        return <path key={i} className={cls} data-a={e.a} data-b={e.b} d={d} />;
      })}
      {groups.map((gs, c) => gs.map((g: Any) => {
        const gx2 = xs[c] - 12, n = g.members ? g.members.length : g.ids.length;
        return (
          <g className="grp" key={g.gk}>
            <text x={xs[c]} y={g.y0 + 11} data-grp={g.gk} tabIndex={print ? undefined : 0} role="button" aria-expanded={!g.shut}
              data-tip={A.esc((g.shut ? 'Expand ' : 'Collapse ') + g.label.toLowerCase())}
              onClick={e => { e.stopPropagation(); toggle(g); }} onKeyDown={onKey(() => toggle(g))}>{(g.shut ? '▸ ' : '▾ ') + g.label + ' · ' + n}</text>
            <line x1={gx2} y1={g.y0 + 17} x2={gx2} y2={g.y1} /><line x1={gx2} y1={g.y0 + 17} x2={gx2 + 5} y2={g.y0 + 17} /><line x1={gx2} y1={g.y1} x2={gx2 + 5} y2={g.y1} />
          </g>);
      }))}
      {Object.keys(pos).map(id => {
        const q = pos[id], x = q.x, y = q.y, w = q.w, h = q.h;
        const g = grpInfo[id];
        const fc = F ? (F.lit[id] ? ' lit' : '') + (id === F.me ? ' sel' : F.fail[id] ? ' fail' : '') : '';
        if (g) {
          const ms = g.members, sp = ms.filter((m: string) => spofSet[m] === 's').length;
          const eo = ms.filter((m: string) => A.node(m).kind === 'asset' && ['Unsupported', 'Expired'].indexOf(A.lifecycle(m).state) >= 0).length, wt = tierOfRep(id);
          return (
            <g key={id} className={'node grpbox' + fc} data-node={id} data-grp={g.gk} tabIndex={print ? undefined : 0} role="button"
              aria-label={'Expand ' + g.label.toLowerCase() + ', ' + ms.length + ' items'} data-tip={A.esc(ms.length + ' items. Click to expand.')}
              onClick={e => { e.stopPropagation(); toggle(g); }} onKeyDown={onKey(() => toggle(g))}>
              <rect className="nb" x={x} y={y} width={w} height={h} /><rect className="nb2" x={x + 3} y={y + 3} width={w} height={h} />
              {wt ? <rect className={'itb tb-' + wt} x={x + w - 3} y={y} width={3} height={h} /> : null}
              <text className="nid" x={x + 10} y={y + 15}>{g.label}</text><text className="nname" x={x + 10} y={y + 29}>▸ {ms.length.toLocaleString('en-US')} items</text>
              <text className="nsub" x={x + 10} y={y + 41}>{(sp ? sp + ' SPOF · ' : '') + (eo ? eo + ' out of support' : '')}</text>
            </g>);
        }
        const n = A.node(id), o = n.o;
        const fs = A.findingsFor(id), worst = fs.length ? fs[0].sev : null, lc = n.kind === 'asset' ? A.lifecycle(id).state : null;
        const free = n.kind !== 'app' && !G.parents[id].length;
        let mark = '', body: ReactNode;
        if (n.kind === 'app') {
          const k = A.TIER_ORDER.indexOf(o.criticality) >= 0 ? o.criticality : 'X';
          const Rs = A.resilience(id), sub = (o.users ? Number(o.users).toLocaleString('en-US') + ' users · ' : '') + 'RTO ' + A.hrsShort(Rs.req.rto) + ' / ' + A.hrsShort(Rs.rto);
          if (Rs.rtoGap || Rs.rpoGap) mark = 'GAP';
          body = <>
            <rect x={x} y={y} width={20} height={h} className={'tb-' + k} /><text className="tierL" x={x + 10} y={y + h / 2 + 4} textAnchor="middle">{k === 'X' ? '?' : k.slice(1)}</text>
            <text className="nid" x={x + 27} y={y + 14}>{id + ' · ' + (o.hosting || '').toUpperCase() + (o.status !== 'Live' ? ' · ' + String(o.status).toUpperCase() : '')}</text>
            <text className="nname" x={x + 27} y={y + 28}>{A.trunc(o.name, 30)}</text>
            <text className="nsub" x={x + 27} y={y + 42}>{A.trunc(sub, 32)}</text>
          </>;
        } else {
          const it = A.inherited(id);
          const sub2 = n.kind === 'svc' ? (o.depMode === 'any' && G.deps[id].length > 1 ? 'Any of ' + G.deps[id].length + ' · ' : '') + (o.category || '') : (o.version || o.model || o.class);
          if (lc === 'Unsupported' || lc === 'Expired') mark = 'EOS'; else if (lc === 'Ending' || lc === 'Expiring') mark = 'EOS?';
          if (spofSet[id] === 's') mark = mark ? mark + ' · SPOF' : 'SPOF';
          body = <>
            {n.kind === 'svc' ? <SvcGlyph cat={o.category} x={x} y={y + 5} /> : <Glyph c={A.cls(o)} x={x} y={y + 5} />}
            <text className="nid" x={x + 31} y={y + 14}>{id + (n.kind === 'svc' ? ' · ' + (A.roleOf(o) === 'Management' ? 'MGMT' : o.provider || '').toUpperCase() : o.site ? ' · ' + o.site : '') + (o.count > 1 ? ' · ×' + o.count : '')}</text>
            <text className="nname" x={x + 31} y={y + 27}>{A.trunc(o.name, 25)}</text>
            <text className="nsub" x={x + 31} y={y + 39}>{A.trunc(sub2, 30)}</text>
            {it ? <rect className={'itb tb-' + it} x={x + w - 3} y={y} width={3} height={h} /> : null}
          </>;
        }
        return (
          <g key={id} className={'node k-' + n.kind + (free ? ' free' : '') + (n.kind === 'app' && !A.liveApp(o) ? ' dim' : '') + fc}
            data-node={id} data-sel={id} tabIndex={print ? undefined : 0} role="button" aria-label={A.label(id)}
            onMouseOver={print ? undefined : tip(id)} onFocus={print ? undefined : tip(id)}
            onClick={e => { e.stopPropagation(); select(id); }} onKeyDown={onKey(() => select(id))}>
            <rect className="nb" x={x} y={y} width={w} height={h} />
            {body}
            {mark ? <text className="gap" x={x + w - 7} y={y + 14} textAnchor="end">{mark}</text>
              : worst ? <text className={'fsev fsev-' + worst} x={x + w - 7} y={y + 14} textAnchor="end">{fs.length}</text> : null}
          </g>);
      })}
      <g className="legend">
        <rect className="box" x={lx} y={ly} width={lw} height={legendH - 14} />
        <text className="lh" x={lx + 10} y={ly + 16}>LEGEND</text>
        {A.TIER_ORDER.map((t: string, i: number) => { const X = lx + 10 + i * 175; return <Fragment key={t}><rect className={'tb-' + t} x={X} y={ly + 24} width={12} height={12} /><text x={X + 17} y={ly + 34}>{t + ' ' + A.trunc(A.tierOf(t).name, 22)}</text></Fragment>; })}
        <path className="edge e-C1" d={`M${ex} ${ly + 30}h26`} /><text x={ex + 32} y={ly + 34}>Carries C1 work</text>
        <path className="edge any" d={`M${ex + 150} ${ly + 30}h26`} /><text x={ex + 182} y={ly + 34}>Redundant member</text>
        <text x={lx + 10} y={ly + 54}><tspan className="gapt">SPOF</tspan> single point of failure   <tspan className="gapt">EOS</tspan> out of support or expired   <tspan className="gapt">GAP</tspan> RTO or RPO not met   Dashed box: nothing depends on it yet</text>
        <text x={lx + 10} y={ly + 70}>Bar at the right of a box: most critical application it carries   Stacked box: a collapsed group; click its title to expand</text>
      </g>
      <text className="figcap" x={W - P - 6} y={H - P - 2} textAnchor="end">FIG. 1.1</text><text className="figcap t" x={W - P - 6} y={H - P - 17} textAnchor="end">{DB.meta.org + ' · application map'}</text>
    </svg>);
}

/** Sheet 01: the map bar, then the map. The view scrolls; drag the background to pan. */
export function MapSheet({ view }: { view: React.RefObject<HTMLDivElement> }) {
  const { A, st, redraw } = useAA();
  const hostW = view.current?.clientWidth || 1240, hostH = view.current?.clientHeight || 600;
  const L = mapLayout(A, hostW, hostH);
  const drag = useRef<{ x: number; y: number; l: number; t: number } | null>(null);
  const z = st.zoom || 1;
  const zoom = (k: string) => {
    let n = st.zoom || 1;
    n = k === 'in' ? n * 1.25 : k === 'out' ? n / 1.25 : k === 'fit' ? Math.min(1, (hostW - 8) / L.W) : 1;
    st.zoom = Math.max(0.25, Math.min(2.5, n)); redraw();
  };
  const all = (open: boolean) => { st.open = {}; st.shut = {}; L.groups.forEach(gs => gs.forEach((g: Any) => { if (open) st.open[g.gk] = 1; else st.shut[g.gk] = 1; })); redraw(); };
  const shutN = A.sum(L.groups.map(gs => gs.filter((g: Any) => g.shut).length));
  const down = (e: React.MouseEvent) => {
    const t = e.target as Element;
    if (e.button !== 0 || t.closest('.node,[data-grp]') || !t.closest('svg')) return;
    const host = view.current; if (!host) return;
    drag.current = { x: e.clientX, y: e.clientY, l: host.scrollLeft, t: host.scrollTop };
    const svg = t.closest('svg'); svg?.classList.add('panning'); e.preventDefault();
    const move = (m: MouseEvent) => { const d = drag.current; if (!d || !host) return; host.scrollLeft = d.l - (m.clientX - d.x); host.scrollTop = d.t - (m.clientY - d.y); };
    const up = () => { drag.current = null; svg?.classList.remove('panning'); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  };
  return (
    <div onMouseDown={down}>
      <div className="scn mapbar">
        <label>Highlight <span className="seg">
          <button type="button" aria-pressed={st.hl === 'deps'} onClick={() => { st.hl = 'deps'; redraw(); }}>Dependency chain</button>
          <button type="button" aria-pressed={st.hl === 'fail'} onClick={() => { st.hl = 'fail'; redraw(); }}>What fails with it</button>
        </span></label>
        <label className="chk"><input type="checkbox" id="miso" checked={!!st.iso} onChange={e => { st.iso = e.target.checked; redraw(); }} /> Only the selected chain</label>
        <span className="seg" role="group" aria-label="Zoom">
          <button type="button" aria-label="Zoom out" onClick={() => zoom('out')}>−</button><button type="button" onClick={() => zoom('fit')}>Fit</button>
          <button type="button" onClick={() => zoom('1')}>{Math.round(z * 100)}%</button><button type="button" aria-label="Zoom in" onClick={() => zoom('in')}>+</button>
        </span>
        <span className="seg"><button type="button" onClick={() => all(true)}>Expand all</button><button type="button" onClick={() => all(false)}>Collapse all</button></span>
        <span className="mono-muted">{(shutN ? A.plural(shutN, 'group') + ' collapsed. ' : '') + 'Click a box to trace it; drag the background to pan; Esc clears.'}</span>
      </div>
      <MapSVG hostW={hostW} hostH={hostH} layout={L} />
    </div>);
}
