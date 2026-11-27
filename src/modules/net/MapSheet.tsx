// Sheet 01, the network map: the string diagram every module opens on. Subnets are
// columns, ordered from the least trusted to the most, under the sites they sit in;
// hosts are stations on them. Trust connections, reach between subnets, credentials
// and the worked-out attack path are layers on the same drawing, and every host
// carries its sensor coverage. "By site" stacks each site's subnets in one column.
import { Fragment, useState, type ReactNode } from 'react';
import { Glyph } from './icons';
import { IconKey } from './Diagrams';
import { useAA, type Any } from './ui';

const NH = 34, NG = 8, FOLD = 12, SUBHD = 34;

export function mapLayout(A: Any, hostW: number) {
  const { DB, st } = A;
  const proj = st.proj === 'site' ? 'site' : 'subnet';
  const P = 44, top = 96;
  // a simulated run played back stands in for the worked-out path
  const play = st.play, route = play ? null : st.layers.path ? A.curRoute() : null;
  const pathHosts: string[] = play ? play.steps.slice(0, play.k + 1).map((s: Any) => s.host) : route && route.path ? route.path.map((s: Any) => s.host) : [];
  const keyHost = (h: Any) => pathHosts.indexOf(h.id) >= 0 || A.isCrown(h) || A.isDecoy(h) || st.sel === h.id || DB.footholds.some((f: Any) => f.host === h.id) || DB.objectives.some((o: Any) => o.host === h.id) || ['Critical', 'High'].indexOf(A.topSev(h.id)) >= 0;
  const subs = DB.subnets.slice().sort((a: Any, b: Any) => A.TRUST.indexOf(a.trust) - A.TRUST.indexOf(b.trust) || (a.id < b.id ? -1 : 1));
  const orphan = DB.hosts.filter((h: Any) => !A.subnetOf(h));
  if (orphan.length) subs.push({ id: '__none', name: 'No subnet', cidr: '', trust: '', site: '' });
  // each subnet: the hosts drawn, and how many are folded away
  const groups = subs.map((s: Any) => {
    const all = (s.id === '__none' ? orphan : A.hostsIn(s.id)).filter(A.hostPass);
    const open = st.open && st.open[s.id], fold = !open && all.length > FOLD;
    const order = (l: Any[]) => l.map((h: Any, i: number) => ({ h, i, p: pathHosts.indexOf(h.id) })).sort((a: Any, b: Any) => (a.p < 0 ? 999 : a.p) - (b.p < 0 ? 999 : b.p) || a.i - b.i).map((x: Any) => x.h);
    const shown = order(fold ? all.filter(keyHost).slice(0, FOLD) : all);
    return { s, all, shown, more: all.length - shown.length, fold, open };
  });
  // columns: one per subnet, or one per site
  const siteIds: string[] = [];
  groups.forEach((g: Any) => { const k = g.s.site && A.obj(g.s.site) ? g.s.site : '__nosite'; if (siteIds.indexOf(k) < 0) siteIds.push(k); });
  const cols: Any[] = proj === 'site'
    ? siteIds.map(k => ({ site: k, groups: groups.filter((g: Any) => (g.s.site && A.obj(g.s.site) ? g.s.site : '__nosite') === k) }))
    : groups.map((g: Any) => ({ site: g.s.site && A.obj(g.s.site) ? g.s.site : '__nosite', groups: [g] }));
  const W0 = Math.max(980, hostW), gap = st.layers.reach ? 120 : 70;
  const cw = Math.max(200, Math.min(270, (W0 - 2 * P - 40 - gap * Math.max(0, cols.length - 1)) / Math.max(1, cols.length)));
  // more networks than fit: the drawing widens and the sheet scrolls rather than clipping a column
  const W = Math.max(W0, 2 * P + 40 + cols.length * cw + gap * Math.max(0, cols.length - 1));
  const pos: Record<string, Any> = {}, boxes: Any[] = [];
  let maxY = top;
  cols.forEach((c: Any, i: number) => {
    const x = P + 20 + i * (cw + gap); c.x = x; c.w = cw;
    let y = top + (proj === 'site' ? 18 : 0);
    c.groups.forEach((g: Any) => {
      const y0 = y; y += SUBHD;
      g.shown.forEach((h: Any) => { pos[h.id] = { x: x + 8, y, w: cw - 16, h: NH }; y += NH + NG; });
      if (g.more) { pos['more:' + g.s.id] = { x: x + 8, y, w: cw - 16, h: NH - 6, more: g.more, sub: g.s.id }; y += NH - 6 + NG; }
      if (!g.all.length) y += 18;
      y += 6;
      boxes.push({ g, x, y: y0, w: cw, h: y - y0 });
      // a host folded away is drawn where its subnet's "more" node is
      g.all.forEach((h: Any) => { if (!pos[h.id]) pos[h.id] = Object.assign({ folded: true }, pos['more:' + g.s.id] || { x: x + 8, y: y0 + 4, w: cw - 16, h: 20 }); });
      y += 16;
    });
    maxY = Math.max(maxY, y);
  });
  // site headers over the columns they hold
  const siteHeads: Any[] = [];
  cols.forEach((c: Any) => { const last = siteHeads[siteHeads.length - 1]; if (last && last.site === c.site) last.x1 = c.x + c.w; else siteHeads.push({ site: c.site, x0: c.x, x1: c.x + c.w }); });
  const legendH = 96, H = Math.max(maxY + legendH + 60, 520) + P;
  return { W, H, P, top, cw, cols, groups, boxes, pos, siteHeads, route, pathHosts, legendH, proj };
}

/** what to light: the hovered or selected record and what it touches */
function litSet(A: Any, L: Any, focus: string | null) {
  if (!focus) return null;
  const { DB, st } = A, lit: Record<string, boolean> = {}, e: Record<string, boolean> = {};
  const k = A.kindOf(focus);
  if (st.pin && st.pin.length) { st.pin.forEach((h: string) => { lit[h] = true; }); return { lit, e }; }
  if (k === 'host') {
    lit[focus] = true;
    DB.trust.forEach((t: Any) => { if (t.from === focus || t.to === focus) { lit[t.from] = lit[t.to] = true; e[t.id] = true; } });
    if (L.pathHosts.indexOf(focus) >= 0) L.pathHosts.forEach((h: string) => { lit[h] = true; });
  } else if (k === 'subnet') A.hostsIn(focus).forEach((h: Any) => { lit[h.id] = true; });
  else if (k === 'vlan') A.obj(focus).subnets.forEach((s: string) => A.hostsIn(s).forEach((h: Any) => { lit[h.id] = true; }));
  else if (k === 'principal') A.holdingsOf(focus).forEach((h: Any) => { lit[h.host] = true; });
  else if (k === 'holding') { const h = A.obj(focus); lit[h.host] = true; }
  else if (k === 'trust') { const t = A.obj(focus); lit[t.from] = lit[t.to] = true; e[t.id] = true; }
  else if (k === 'foothold' || k === 'objective') { lit[A.obj(focus).host] = true; }
  else if (k === 'rule') { const r = A.obj(focus); DB.hosts.forEach((h: Any) => { if (A.covers(r.source, h) || A.covers(r.dest, h)) lit[h.id] = true; }); }
  else if (k === 'site') DB.hosts.forEach((h: Any) => { const s = A.subnetOf(h); if (s && s.site === focus) lit[h.id] = true; });
  else if (k === 'placement' || k === 'sensor') { const cv = A.coverage(); DB.hosts.forEach((h: Any) => { if (cv.hosts[h.id].sensors.some((s: string) => k === 'sensor' ? s === focus : true)) lit[h.id] = true; }); }
  else return null;
  return { lit, e };
}

export function MapSVG({ hostW }: { hostW: number }) {
  const { A, st, select, redraw, print } = useAA();
  const { DB } = A;
  const [hover, setHover] = useState<string | null>(null);
  const L = mapLayout(A, hostW);
  const { W, H, P, top, cols, boxes, pos, siteHeads, route, pathHosts, legendH } = L;
  const focus = print ? null : (hover || st.sel);
  const F = litSet(A, L, focus);
  const cv = A.coverage();
  const on = (k: string) => !!st.layers[k];
  const pick = (id: string) => (e: React.MouseEvent) => { e.stopPropagation(); st.pin = null; select(id); };
  const toggle = (sub: string) => (e: React.MouseEvent) => { e.stopPropagation(); st.open = st.open || {}; st.open[sub] = !st.open[sub]; redraw(); };
  const over = (e: React.MouseEvent) => { if (print) return; const n = (e.target as Element).closest('[data-node]'); const id = n ? n.getAttribute('data-node') : null; if (id !== hover) setHover(id && A.kindOf(id) ? id : null); };
  const curve = (a: Any, b: Any) => {
    const ay = a.y + a.h / 2, by = b.y + b.h / 2;
    if (Math.abs(a.x - b.x) < 4) { const x = a.x + a.w, r = Math.min(46, 14 + Math.abs(by - ay) / 6); return `M${x} ${ay}C${x + r} ${ay} ${x + r} ${by} ${x} ${by}`; }
    const right = b.x > a.x, x1 = right ? a.x + a.w : a.x, x2 = right ? b.x : b.x + b.w, dx = Math.max(24, Math.abs(x2 - x1) * .45) * (right ? 1 : -1);
    return `M${x1} ${ay}C${x1 + dx} ${ay} ${x2 - dx} ${by} ${x2} ${by}`;
  };
  const cls = (base: string, id: string) => base + (F && F.lit[id] ? ' lit' : '');
  // the sheet frame
  const zones: ReactNode[] = [];
  const nz = Math.max(4, Math.round(W / 220)), letters = 'ABCDEFGHJK', nzy = Math.max(3, Math.round(H / 240));
  for (let i = 0; i < nz; i++) { const zx = 10 + (W - 20) * (i + .5) / nz; zones.push(<Fragment key={'zx' + i}><text className="zone" x={zx} y={P - 9} textAnchor="middle">{i + 1}</text><text className="zone" x={zx} y={H - P + 16} textAnchor="middle">{i + 1}</text></Fragment>); }
  for (let j = 0; j < nzy; j++) { const zy = 10 + (H - 20) * (j + .5) / nzy; zones.push(<Fragment key={'zy' + j}><text className="zone" x={P - 12} y={zy + 3} textAnchor="middle">{letters[j % letters.length]}</text><text className="zone" x={W - P + 12} y={zy + 3} textAnchor="middle">{letters[j % letters.length]}</text></Fragment>); }
  // reach between subnets, drawn box to box
  const corr: ReactNode[] = [];
  if (on('reach')) {
    const zm = A.zoneMatrix(), boxOf: Record<string, Any> = {}; boxes.forEach((b: Any) => { boxOf[b.g.s.id] = b; });
    DB.subnets.forEach((a: Any) => DB.subnets.forEach((b: Any) => {
      const z = zm[a.id][b.id]; if (a.id === b.id || !z.svcs.length || !boxOf[a.id] || !boxOf[b.id]) return;
      const ba = boxOf[a.id], bb = boxOf[b.id], lat = z.svcs.some(A.isLateral);
      const p = { x: ba.x, y: ba.y + 2, w: ba.w, h: SUBHD - 6 }, q = { x: bb.x, y: bb.y + 2, w: bb.w, h: SUBHD - 6 };
      const d = curve(p, q), same = Math.abs(p.x - q.x) < 4, right = q.x > p.x;
      const mx = same ? p.x + p.w + 34 : right ? (p.x + p.w + q.x) / 2 : (q.x + q.w + p.x) / 2, my = (p.y + q.y) / 2 + SUBHD / 2 - 22 + (right ? 0 : 16);
      const label = z.svcs.join(' ');
      const lit = F ? (A.hostsIn(a.id).some((h: Any) => F.lit[h.id]) && A.hostsIn(b.id).some((h: Any) => F.lit[h.id])) : false;
      corr.push(<path key={'c' + a.id + b.id} className={'corr' + (lat ? ' lat' : '') + (lit ? ' lit' : '')} d={d} strokeWidth={Math.min(12, 3 + 2 * z.svcs.length)}
        data-tip={A.esc('<b>' + A.esc(a.name + ' to ' + b.name) + '</b><br>' + A.esc(z.svcs.join(', ')) + '<br>' + (z.rules.length ? 'Rules ' + A.esc(z.rules.join(', ')) : 'By default') + '<br>' + plural(A, z.pairs, 'host pair'))} />);
      corr.push(<g key={'cl' + a.id + b.id} className={'corrlab' + (lat ? ' lat' : '') + (lit ? ' lit' : '')}><rect x={mx - label.length * 3.1 - 5} y={my - 9} width={label.length * 6.2 + 10} height={14} /><text x={mx} y={my + 1.5} textAnchor="middle">{label}</text></g>);
    }));
  }
  const tr = on('trust') ? DB.trust.filter((t: Any) => pos[t.from] && pos[t.to] && !(pos[t.from].folded && pos[t.to].folded && pos[t.from].sub === pos[t.to].sub)) : [];
  const pathSegs = st.play ? st.play.steps.slice(1, st.play.k + 1).map((s: Any) => [s.from, s.host]) : route && route.path ? route.path.slice(1).map((s: Any, i: number) => [route.path[i].host, s.host]) : [];
  const touched: string[] = route ? route.touched.map((t: Any) => t.host) : [];
  const marks = (h: Any) => {
    if (!on('creds')) return [];
    const hs = A.holdingsOn(h.id), out: [string, string, string][] = [];
    const ps = hs.map((x: Any) => A.obj(x.principal)).filter(Boolean);
    if (ps.some((p: Any) => p.honey)) out.push(['HC', 'honey', 'Honey credential planted here']);
    if (ps.some((p: Any) => !p.honey && p.privilege === 'domain-admin')) out.push(['DA', '', 'A domain admin credential is held here']);
    if (ps.some((p: Any) => !p.honey && p.privilege === 'local-admin')) out.push(['LA', 'la', 'A local admin credential is held here']);
    return out;
  };
  const m = DB.meta, ly = H - P - legendH - 4, lx = P + 20, lw = W - 2 * P - 40;
  return (
    <svg className={'sch' + (F ? ' focus' : '')} id="sch" xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Network map: subnets, hosts and the paths between them"
      onMouseOver={over} onMouseLeave={() => setHover(null)} onClick={print ? undefined : e => { if (!(e.target as Element).closest('[data-node],[data-sub]')) { st.pin = null; select(null); } }}>
      <defs><pattern id="g1" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="var(--grid)" strokeWidth="1" /></pattern>
        <pattern id="g2" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="url(#g1)" /><path d="M50 0H0V50" fill="none" stroke="var(--grid2)" strokeWidth="1" /></pattern>
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="var(--sheet)" /><line x1="0" y1="0" x2="0" y2="4" stroke="var(--g2)" strokeWidth="2" /></pattern></defs>
      <rect x={0} y={0} width={W} height={H} fill="url(#g2)" />
      <rect className="sheet-border" x={10.5} y={10.5} width={W - 21} height={H - 21} /><rect className="sheet-inner" x={P - 6 + .5} y={P - 6 + .5} width={W - 2 * P + 12} height={H - 2 * P + 12} />
      {zones}
      {siteHeads.map((s: Any, i: number) => { const site = A.obj(s.site); return <Fragment key={'s' + i}>
        <text className="sitehd" x={s.x0} y={top - 40} data-node={site ? s.site : undefined} onClick={site && !print ? pick(s.site) : undefined} style={site ? { cursor: 'pointer' } : undefined}>{site ? site.name.toUpperCase() + (site.kind ? '  ·  ' + site.kind.toUpperCase() : '') : 'NO SITE'}</text>
        <line className="colrule" x1={s.x0} y1={top - 33} x2={s.x1} y2={top - 33} /></Fragment>; })}
      {boxes.map((b: Any) => { const s = b.g.s, vl = s.id === '__none' ? [] : A.vlansOf(s.id).map((v: string) => 'VLAN ' + (A.obj(v).tag ?? v));
        return <g key={'b' + s.id}>
          <rect className="subbox" x={b.x} y={b.y} width={b.w} height={b.h} />
          <text className="subhd" x={b.x + 8} y={b.y + 14} data-sub={s.id === '__none' ? undefined : s.id} data-node={s.id === '__none' ? undefined : s.id} onClick={s.id === '__none' || print ? undefined : pick(s.id)}>{(s.name || s.id).toUpperCase().slice(0, Math.floor((b.w - 16) / 6.2))}</text>
          <text className="subhd trustlab" x={b.x + 8} y={b.y + 27}>{[s.cidr, A.TRUST_NAME[s.trust] || '', vl.join(' ')].filter(Boolean).join('  ·  ') + '  ·  ' + b.g.all.length}</text>
          {b.g.all.length > FOLD && !print ? <text className="utog" x={b.x + b.w - 8} y={b.y + 14} textAnchor="end" onClick={toggle(s.id)} data-tip={b.g.fold ? 'Show every host in this subnet' : 'Fold this subnet to the hosts that matter'}>{b.g.fold ? '[+] ALL' : '[−] FOLD'}</text> : null}
          {!b.g.all.length ? <text className="nsub" x={b.x + 8} y={b.y + SUBHD + 10}>{A.filtersOn() ? 'No host matches the filter' : 'No hosts'}</text> : null}
        </g>; })}
      {corr}
      {tr.map((t: Any) => { const a = pos[t.from], b = pos[t.to], lat = A.isLateral(t.protocol);
        return <path key={t.id} className={'edge trust' + (lat ? ' lat' : '') + (F && F.e[t.id] ? ' lit' : '')} d={curve(a, b)} data-tip={A.esc('<b>' + A.esc(t.id + ' ' + (t.protocol || '')) + '</b><br>' + A.esc(A.nameOf(t.from) + ' to ' + A.nameOf(t.to)) + (t.description ? '<br>' + A.esc(t.description) : ''))} />; })}
      {pathSegs.map((s: string[], i: number) => <path key={'p' + i} className="edge path" d={curve(pos[s[0]], pos[s[1]])} />)}
      {Object.keys(pos).filter(k => k.indexOf('more:') === 0).map(k => { const q = pos[k];
        return <g key={k} className="node more" data-sub={q.sub} onClick={print ? undefined : toggle(q.sub)} data-tip="Show every host in this subnet">
          <rect className="nb" x={q.x} y={q.y} width={q.w} height={q.h} /><text className="nid" x={q.x + 10} y={q.y + 17}>{'+ ' + plural(A, q.more, 'more host')}</text></g>; })}
      {cols.flatMap((c: Any) => c.groups.flatMap((g: Any) => g.shown)).map((h: Any) => {
        const q = pos[h.id], lv = cv.hosts[h.id] ? cv.hosts[h.id].level : 'none', sv = A.topSev(h.id), nf = A.findingsOf(h.id).length, mk = marks(h);
        const hop = pathHosts.indexOf(h.id), isF = DB.footholds.some((f: Any) => f.host === h.id), isO = DB.objectives.some((o: Any) => o.host === h.id);
        return (
          <g key={h.id} className={cls('node host k-' + h.kind + (A.isDecoy(h) ? ' decoy' : '') + (A.isCrown(h) ? ' crown' : '') + (st.sel === h.id ? ' sel' : ''), h.id)} data-node={h.id} data-sel={h.id} onClick={print ? undefined : pick(h.id)}
            data-tip={A.esc('<b>' + A.esc(h.id + ' ' + h.name) + '</b><br>' + A.esc([h.address, h.os].filter(Boolean).join(' · ')) + '<br>' + A.esc((h.services || []).join(', ') || 'No services recorded') + '<br>Coverage: ' + lv)}>
            <rect className="nb" x={q.x} y={q.y} width={q.w} height={q.h} />
            <rect className="kbar" x={q.x + .5} y={q.y + .5} width={5} height={q.h - 1} />
            <Glyph kind={h.kind} x={q.x + 11} y={q.y + 9} s={16} cls={A.isDecoy(h) ? 'dec' : ''} />
            <text className="nid" x={q.x + 33} y={q.y + 13}>{h.id + '  ' + String(h.kind || '').toUpperCase()}</text>
            <text className="nname" x={q.x + 33} y={q.y + 27}>{A.trunc(h.name, Math.floor((q.w - 33 - 14 - (nf ? 30 : String(h.address || '').length * 6.1)) / 6.1))}</text>
            {mk.map((x, i) => <text key={x[0]} className={'kmark ' + x[1]} x={q.x + q.w - 22 - i * 20} y={q.y + 13} textAnchor="end" data-tip={x[2]}>{x[0]}</text>)}
            <circle className={'cvd cv-' + lv} cx={q.x + q.w - 10} cy={q.y + 10} r={4} />
            {nf ? <text className={'fsev fsev-' + sv} x={q.x + q.w - 6} y={q.y + 28} textAnchor="end">{'⚠ ' + nf}</text> : <text className="nsub" x={q.x + q.w - 6} y={q.y + 28} textAnchor="end">{h.address || ''}</text>}
            {route && touched.indexOf(h.id) >= 0 ? <rect className="trip" x={q.x - 3} y={q.y - 3} width={q.w + 6} height={q.h + 6} /> : null}
            {hop > 0 ? <g className="hop"><circle cx={q.x} cy={q.y} r={8} /><text x={q.x} y={q.y + 3.5} textAnchor="middle">{hop}</text></g> : null}
            {isF && on('path') ? <g className="fmark"><rect x={q.x - 9} y={q.y + q.h - 9} width={16} height={14} /><text x={q.x - 1} y={q.y + q.h + 1.5} textAnchor="middle">F</text></g> : null}
            {isO && on('path') ? <g className="fmark obj"><rect x={q.x + q.w - 7} y={q.y + q.h - 9} width={16} height={14} /><text x={q.x + q.w + 1} y={q.y + q.h + 1.5} textAnchor="middle">O</text></g> : null}
          </g>);
      })}
      {!DB.hosts.length ? <text className="figcap t" x={W / 2} y={top + 60} textAnchor="middle">No hosts yet. Add one with + Add, or import a host list.</text> : null}
      <g className="legend"><rect className="box" x={lx} y={ly} width={lw} height={legendH} />
        <text className="lh" x={lx + 10} y={ly + 14}>HOSTS</text>
        {[['k-workstation', 'Workstation or server'], ['k-directory', 'Directory or database'], ['k-decoy', 'Decoy']].map((r, i) => <Fragment key={r[0]}><g className={'node ' + r[0]}><rect className="kbar" x={lx + 10} y={ly + 22 + i * 13} width={5} height={10} /></g><text x={lx + 22} y={ly + 30 + i * 13}>{r[1]}</text></Fragment>)}
        <text x={lx + 10} y={ly + 69}>Heavy box: crown host</text>
        <text className="lh" x={lx + 190} y={ly + 14}>SENSOR COVERAGE</text>
        {[['high', 'Endpoint or identity sensor'], ['partial', 'Network sensor only'], ['none', 'No sensor']].map((r, i) => <Fragment key={r[0]}><circle className={'cvd cv-' + r[0]} cx={lx + 194} cy={ly + 27 + i * 13} r={4} /><text x={lx + 204} y={ly + 30 + i * 13}>{r[1]}</text></Fragment>)}
        <text x={lx + 190} y={ly + 69}>{cv.pl ? 'Placement: ' + A.trunc(cv.pl.name, 26) : 'No placement recorded'}</text>
        <text className="lh" x={lx + 400} y={ly + 14}>LINES</text>
        {[['edge trust', 'Trust connection'], ['edge path', 'Worked-out attack path'], ['corr lat', 'Lateral services between subnets'], ['corr', 'Other services between subnets']].map((r, i) => <Fragment key={r[0]}><path className={r[0]} d={`M${lx + 400} ${ly + 27 + i * 13}h30`} strokeWidth={r[0].indexOf('corr') === 0 ? 6 : undefined} /><text x={lx + 437} y={ly + 30 + i * 13}>{r[1]}</text></Fragment>)}
        <rect className="trip" x={lx + 402} y={ly + 76} width={26} height={9} /><text x={lx + 437} y={ly + 82}>A tripwire the attacker meets</text>
        {lw > 820 ? <>
          <text className="lh" x={lx + 640} y={ly + 14}>MARKS</text>
          <text x={lx + 640} y={ly + 30} className="kmark">DA</text><text x={lx + 668} y={ly + 30}>domain admin credential held</text>
          <text x={lx + 640} y={ly + 43} className="kmark la">LA</text><text x={lx + 668} y={ly + 43}>local admin credential held</text>
          <text x={lx + 640} y={ly + 56} className="kmark honey">HC</text><text x={lx + 668} y={ly + 56}>honey credential planted</text>
          <text x={lx + 640} y={ly + 69} className="fsev fsev-High">⚠ 2</text><text x={lx + 668} y={ly + 69}>findings on the host</text>
          <text x={lx + 640} y={ly + 82}>F O 1 2</text><text x={lx + 690} y={ly + 82}>foothold, objective, hops</text></> : null}
      </g>
      <text className="figcap" x={W - P - 24} y={ly - 22} textAnchor="end">{'FIG. 1.1 · REV. ' + m.revision + ' · ' + String(m.updated || '').toUpperCase()}</text>
      <text className="figcap" x={P + 20} y={ly - 8}>COLUMNS RUN FROM THE LEAST TRUSTED NETWORK TO THE MOST</text>
      <text className="figcap t" x={W - P - 24} y={ly - 8} textAnchor="end">{route ? (route.reached ? route.f.name + ' reaches ' + route.o.name + ' in ' + plural(A, route.hops, 'hop') : route.f.name + ' cannot reach ' + route.o.name) : 'Where the network lets an attacker go'}</text>
    </svg>);
}
function plural(A: Any, n: number, w: string) { return A.plural(n, w); }

export function MapBar() {
  const { A, st, redraw } = useAA();
  const set = (k: string, v: Any) => { st[k] = v; A.bust(); redraw(); };
  const lay = (k: string) => <label className="chk"><input type="checkbox" checked={!!st.layers[k]} onChange={e => { st.layers = { ...st.layers, [k]: e.target.checked }; redraw(); }} /> {({ trust: 'Trust connections', reach: 'Reach between subnets', creds: 'Credentials', path: 'Attack path' } as Record<string, string>)[k]}</label>;
  const fs = A.footholds(), os = A.objectives(), r = A.curRoute(), pls = A.DB.placements, play = st.play;
  const W = A.DB.windows;
  if (play) {
    const s = play.steps[play.k], end = play.k === play.steps.length - 1;
    const stepTo = (k: number) => { st.play = { ...play, k: Math.max(0, Math.min(play.steps.length - 1, k)) }; redraw(); };
    return <div className="mapbar bar playbar">
      <b>PLAYBACK</b><span>{play.label}</span>
      <button type="button" className="btn sm" disabled={play.k <= 0} onClick={() => stepTo(play.k - 1)}>Back</button>
      <input type="range" min={0} max={play.steps.length - 1} value={play.k} onChange={e => stepTo(+e.target.value)} aria-label="Move" />
      <button type="button" className="btn sm" disabled={end} onClick={() => stepTo(play.k + 1)}>Next move</button>
      <span>Move {play.k} of {play.steps.length - 1}: {play.k === 0 ? 'starts on ' + A.nameOf(s.host) : A.nameOf(s.from) + ' to ' + A.nameOf(s.host) + ' on ' + s.svc + ' as ' + A.nameOf(s.cred)}{end ? '. ' + play.end : ''}</span>
      <span className="tabsp" /><button type="button" className="btn sm" onClick={() => { st.play = null; redraw(); }}>Stop playback</button>
    </div>;
  }
  return (
    <div className="mapbar bar">
      <span className="seg"><button type="button" aria-pressed={st.proj !== 'site'} onClick={() => set('proj', 'subnet')}>By subnet</button><button type="button" aria-pressed={st.proj === 'site'} onClick={() => set('proj', 'site')}>By site</button></span>
      {lay('trust')}{lay('reach')}{lay('creds')}{lay('path')}
      {fs.length && os.length ? <label>Path <select id="mroute" value={r ? r.f.id + '|' + r.o.id : ''} onChange={e => { const v = e.target.value.split('|'); st.foothold = v[0]; st.objective = v[1]; A.bust(); redraw(); }}>
        {fs.flatMap((f: Any) => os.map((o: Any) => <option key={f.id + o.id} value={f.id + '|' + o.id}>{f.name + ' → ' + o.name}</option>))}</select></label> : <span className="mono-muted">Add a foothold and an objective to work out a path.</span>}
      {W.length ? <label>Time <select id="mtime" value={st.timeCtx || ''} onChange={e => set('timeCtx', e.target.value)}><option value="">Any time</option>{W.map((w: Any) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label> : null}
      {pls.length ? <label>Sensors <select id="mplace" value={(A.placement() || {}).id || ''} onChange={e => set('placement', e.target.value)}>{pls.map((p: Any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label> : null}
    </div>);
}

export function MapSheet({ view }: { view: React.RefObject<HTMLDivElement> }) {
  const hostW = view.current?.clientWidth || 980;
  return <><MapBar /><div className="ndwrap"><MapSVG hostW={hostW} /></div><IconKey /></>;
}
