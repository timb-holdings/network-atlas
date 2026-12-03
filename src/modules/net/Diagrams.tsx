// Sheets 02 and 03, the audit diagrams. Fig. 2.1 is the network diagram an assessor
// asks for: every network in columns from the least trusted to the most, the devices
// that join them on a rail above, each line one interface, and the scope boundary on
// every network and host. Fig. 3.1 is the data flow diagram: each recorded flow as an
// arrow, checked against the firewall rules. Both carry a title block with the review
// and sign-off, and both export on their own as PDF or SVG.
import { Fragment, type ReactNode } from 'react';
import { Net3DFig } from './Figures3D';
import { Glyph, Icon, ICON_GROUPS } from './icons';
import { Btn, Lnk, Page, Ref, Refs, SevTag, SHEET_NO, SortTable, Tab, useAA, type Any, type Col } from './ui';

const P = 36, ROW = 14, FOLD = 8;
const KIND_ORDER = ['internet', 'partner', 'wireless', 'vpn', 'cloud', 'wired'];
const trustOf = (s: Any) => s.trust || 'user';

/** the trust tiers present, least trusted first, each with its networks */
function columns(A: Any, subs: Any[]) {
  const tiers: string[] = A.TRUST.filter((t: string) => subs.some(s => trustOf(s) === t));
  return tiers.map((t, i) => ({ t, i, subs: subs.filter(s => trustOf(s) === t).sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || (a.id < b.id ? -1 : 1)) }));
}
const scopeCls = (sc: string) => 'sc-' + (sc || 'na');

/** the title block every audit figure carries */
function TitleBlock({ x, y, w, fig, title }: { x: number; y: number; w: number; fig: string; title: string }) {
  const { A } = useAA();
  const m = A.DB.meta, rv = m.review || {}, h = 132, c = x + w / 2;
  const cell = (cx: number, cy: number, lbl: string, val: string, cls?: string) => <><text className="tbl" x={cx + 8} y={cy + 12}>{lbl}</text><text className={'tbv' + (cls ? ' ' + cls : '')} x={cx + 8} y={cy + 25}>{A.trunc(val, Math.floor((w / 2 - 16) / 5.8))}</text></>;
  const due = rv.nextReview && rv.nextReview < A.isoToday();
  return (
    <g className="tblock">
      <rect className="box" x={x} y={y} width={w} height={h} />
      <text className="tbt" x={x + 8} y={y + 17}>{title.toUpperCase()}</text>
      <text className="tbl" x={x + w - 8} y={y + 17} textAnchor="end">{fig}</text>
      <line x1={x} y1={y + 24} x2={x + w} y2={y + 24} />
      {cell(x, y + 24, 'ORGANISATION', m.org || 'Not set')}{cell(c, y + 24, 'SCOPE', m.scopeName + (m.scopeLong ? ': ' + m.scopeLong : ''))}
      <line x1={x} y1={y + 51} x2={x + w} y2={y + 51} />
      {cell(x, y + 51, 'REVISION · DATED', 'Rev. ' + m.revision + (A.isDirty() ? ' draft' : '') + ' · ' + A.fmtD(m.updated))}{cell(c, y + 51, 'PREPARED BY', m.preparedBy || 'Not recorded')}
      <line x1={x} y1={y + 78} x2={x + w} y2={y + 78} />
      {cell(x, y + 78, 'REVIEWED BY', rv.reviewedOn ? (rv.reviewedBy || 'Not named') + ', ' + A.fmtD(rv.reviewedOn) : 'Not reviewed', rv.reviewedOn ? '' : 'bad')}
      {cell(c, y + 78, 'APPROVED BY', rv.approvedOn ? (rv.approvedBy || 'Not named') + ', ' + A.fmtD(rv.approvedOn) : 'Not approved', rv.approvedOn ? '' : 'bad')}
      <line x1={x} y1={y + 105} x2={x + w} y2={y + 105} />
      {cell(x, y + 105, 'NEXT REVIEW', rv.nextReview ? A.fmtD(rv.nextReview) + (due ? ', overdue' : '') : 'Not set', due ? 'bad' : '')}
      {cell(c, y + 105, 'REVIEWED AT', rv.revision ? 'Rev. ' + rv.revision + (+m.revision > +rv.revision ? ', changed since' : '') : 'Not recorded', rv.revision && +m.revision > +rv.revision ? 'bad' : '')}
      <line x1={c} y1={y + 24} x2={c} y2={y + h} />
    </g>);
}

/* ---------- Fig. 2.1, the network diagram ---------- */

const DEV_SHORT: Record<string, string> = { firewall: 'Firewall', router: 'Router', l3switch: 'L3 switch', switch: 'Switch', vpn: 'VPN gateway', wireless: 'Wireless', loadbalancer: 'Load balancer', waf: 'WAF', proxy: 'Proxy', cloudgw: 'Cloud gateway', internetgw: 'Internet gw' };
const ROW2 = 26, COLW = 236, GUT = 66, DEVW = 158, DEVH = 52, SHD = 44, SGAP = 22;

export function netLayout(A: Any, hostW: number, all: boolean, site?: string) {
  const DB = A.DB;
  // one site in detail: its networks and devices, and the networks beyond it they reach as stubs
  let subs = DB.subnets, devAll = DB.devices;
  const stub: Record<string, boolean> = {}, stubDev: Record<string, boolean> = {};
  if (site) {
    const here: Record<string, boolean> = {}; DB.subnets.forEach((x: Any) => { if (x.site === site) here[x.id] = true; });
    devAll = DB.devices.filter((d: Any) => d.site === site || d.interfaces.some((i: string) => here[i]));
    devAll.forEach((d: Any) => d.interfaces.forEach((i: string) => { if (!here[i]) stub[i] = true; }));
    subs = DB.subnets.filter((x: Any) => here[x.id] || stub[x.id]);
    // devices elsewhere that a device here links to, drawn dashed so the way out of the site shows
    const ids = devAll.map((d: Any) => d.id);
    devAll.slice().forEach((d: Any) => d.links.forEach((x: string) => { const o = A.obj(x); if (o && A.kindOf(x) === 'device' && ids.indexOf(x) < 0) { ids.push(x); devAll.push(o); stubDev[x] = true; } }));
  }
  const detail = !!site, RH = detail ? ROW2 : ROW;
  const cols = columns(A, subs);
  const colOf: Record<string, number> = {};
  cols.forEach(c => c.subs.forEach((s: Any) => { colOf[s.id] = c.i; }));
  const n = Math.max(1, cols.length);
  const colX = (i: number) => P + GUT + i * (COLW + GUT);
  const devs = devAll.slice();
  const links: { a: string; b: string }[] = [];
  devs.forEach((d: Any) => d.links.forEach((x: string) => { const o = A.obj(x); if (o && A.kindOf(x) === 'device' && devs.indexOf(o) >= 0 && !links.some(l => (l.a === x && l.b === d.id) || (l.a === d.id && l.b === x))) links.push({ a: d.id, b: x }); }));
  // the device rail: each device over the middle of the networks it sits on
  const want: Record<string, number> = {};
  devs.forEach((d: Any) => { const cs = d.interfaces.filter((s: string) => colOf[s] != null).map((s: string) => colX(colOf[s]) + COLW / 2); if (cs.length) want[d.id] = cs.reduce((a: number, b: number) => a + b, 0) / cs.length; });
  devs.forEach((d: Any) => { if (want[d.id] == null) { const ls = links.filter(l => l.a === d.id || l.b === d.id).map(l => want[l.a === d.id ? l.b : l.a]).filter(v => v != null); want[d.id] = ls.length ? ls[0] + DEVW : colX(n - 1) + COLW; } });
  const order = devs.slice().sort((a: Any, b: Any) => want[a.id] - want[b.id] || (a.id < b.id ? -1 : 1));
  let W = Math.max(hostW, colX(n - 1) + COLW + GUT + P, P * 2 + order.length * (DEVW + 14));
  const dpos: Record<string, Any> = {};
  let last = P - 14;
  order.forEach((d: Any) => { const x = Math.max(want[d.id] - DEVW / 2, last + 14); dpos[d.id] = { x, w: DEVW }; last = x + DEVW; });
  if (last > W - P) { let next = W - P + 14; order.slice().reverse().forEach((d: Any) => { const x = Math.min(dpos[d.id].x, next - 14 - DEVW); dpos[d.id].x = x; next = x; }); }
  if (order.length && dpos[order[0].id].x < P) { const sh = P - dpos[order[0].id].x; order.forEach((d: Any) => { dpos[d.id].x += sh; }); W = Math.max(W, dpos[order[order.length - 1].id].x + DEVW + P); }
  const RAILY = 52 + links.length * 5;
  order.forEach((d: Any) => { dpos[d.id].y = RAILY; dpos[d.id].h = DEVH; });
  // the lines: one per interface on a network the diagram shows
  const lines: Any[] = [];
  devs.forEach((d: Any) => d.interfaces.forEach((s: string) => { if (colOf[s] != null) lines.push({ d: d.id, s }); }));
  const distTop = RAILY + DEVH + 16, distBot = distTop + Math.max(0, lines.length - 1) * 6 + 8;
  const tierY = distBot + 22, top = tierY + 14;
  // the networks, stacked in their columns, each listing its hosts
  const boxes: Record<string, Any> = {};
  let maxY = top;
  cols.forEach(c => {
    let y = top;
    c.subs.forEach((s: Any) => {
      const hs = stub[s.id] ? [] : A.hostsIn(s.id).filter((h: Any) => !A.isDecoy(h)); // decoys stay off a diagram that gets shared
      const pri = (h: Any) => (A.scopeOf(h) !== (s.scope || '') ? 0 : 2) + (A.inScope(h) ? 0 : 1) + (A.isCrown(h) ? 0 : 2);
      const sorted = hs.map((h: Any, i: number) => ({ h, i })).sort((a: Any, b: Any) => pri(a.h) - pri(b.h) || a.i - b.i).map((x: Any) => x.h);
      const shown = all || sorted.length <= FOLD + 1 ? sorted : sorted.slice(0, FOLD);
      const more = sorted.length - shown.length;
      const rows = Math.max(1, shown.length + (more ? 1 : 0));
      const h = stub[s.id] ? SHD : SHD + rows * RH + 10;
      boxes[s.id] = { s, x: colX(c.i), y, w: COLW, h, shown, more, stub: !!stub[s.id], ports: { l: 0, r: 0 } };
      y += h + SGAP;
    });
    maxY = Math.max(maxY, y);
  });
  // route each line down a gutter beside its network: left or right, whichever side the device sits
  const lane: Record<string, number> = {};
  const perDev: Record<string, number> = {};
  lines.forEach((ln, i) => {
    const b = boxes[ln.s], d = dpos[ln.d], dn = A.obj(ln.d).interfaces.filter((s: string) => colOf[s] != null).length;
    const k = perDev[ln.d] = (perDev[ln.d] ?? -1) + 1;
    const sx = d.x + 14 + (dn > 1 ? k * (DEVW - 28) / (dn - 1) : (DEVW - 28) / 2);
    const left = sx < b.x + b.w / 2;
    const g = left ? 'L' + colOf[ln.s] : 'R' + colOf[ln.s];
    const j = lane[g] = (lane[g] ?? -1) + 1;
    const lx = left ? b.x - 12 - j * 6 : b.x + b.w + 12 + j * 6;
    const side = left ? 'l' : 'r', pk = b.ports[side]++;
    const py = b.y + 12 + Math.min(pk * 6, SHD - 16);
    const yh = distTop + i * 6;
    ln.d0 = 'M' + sx + ' ' + (d.y + d.h) + 'V' + yh + 'H' + lx + 'V' + py + 'H' + (left ? b.x : b.x + b.w);
    ln.dot = [left ? b.x : b.x + b.w, py];
  });
  const linkPaths = links.map((l, k) => {
    const a = dpos[l.a], b = dpos[l.b]; if (!a || !b) return null;
    const ly = RAILY - 10 - k * 5, ax = a.x + a.w / 2 + (a.x < b.x ? 20 : -20), bx = b.x + b.w / 2 + (a.x < b.x ? -20 : 20);
    return { ...l, d: 'M' + ax + ' ' + RAILY + 'V' + ly + 'H' + bx + 'V' + RAILY };
  }).filter(Boolean);
  const foot = maxY + 18, H = foot + 132 + P;
  return { W, H, cols, colX, boxes, dpos, lines, links: linkPaths, tierY, top, foot, RAILY, devs, detail, RH, stubDev };
}


export function NetDiagramSVG({ hostW, all, site }: { hostW: number; all?: boolean; site?: string }) {
  const { A, st, select, print } = useAA();
  const DB = A.DB, m = DB.meta;
  const L = netLayout(A, hostW, !!all || !!site, site), siteName = site ? A.nameOf(site) : '';
  const pick = (id: string) => (e: React.MouseEvent) => { e.stopPropagation(); select(id); };
  const sel = (id: string) => st.sel === id ? ' sel' : '';
  const tbw = Math.min(460, L.W - 2 * P), lw = L.W - 2 * P - tbw - 16;
  if (!DB.subnets.length) return <p className="mono-muted">No networks yet. Add subnets, then the devices between them.</p>;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" id="ndsvg" className="ndg" viewBox={`0 0 ${L.W} ${L.H}`} width={L.W} height={L.H} style={print ? { maxWidth: '100%', height: 'auto' } : undefined}>
      <rect className="bg" x={0} y={0} width={L.W} height={L.H} />
      <text className="figcap" x={P} y={22}>FIG. 2.1 · NETWORK DIAGRAM · {String(m.org || '').toUpperCase()}{site ? ' · SITE: ' + siteName.toUpperCase() : ''} · REV. {m.revision}</text>
      <text className="figcap t" x={L.W - P} y={22} textAnchor="end">{site ? 'Dashed networks and devices sit at other sites; each line is an interface' : 'Devices on the rail; each line is an interface on the network it reaches'}</text>
      {L.links.map((l: Any) => <path key={'k' + l.a + l.b} className="nd-link" d={l.d} />)}
      {L.lines.map((ln: Any, i: number) => <Fragment key={'l' + i}><path className={'nd-if' + (A.obj(ln.d).nsc ? ' nsc' : '')} d={ln.d0} /><circle className="nd-port" cx={ln.dot[0]} cy={ln.dot[1]} r={2.2} /></Fragment>)}
      {L.devs.map((d: Any) => { const q = L.dpos[d.id], nf = A.findingsOf(d.id).length;
        return <g key={d.id} className={'nd-dev k-' + d.kind + (d.nsc ? ' nsc' : '') + (L.stubDev[d.id] ? ' stub' : '') + sel(d.id)} data-sel={d.id} onClick={print ? undefined : pick(d.id)}
          data-tip={A.esc('<b>' + A.esc(d.id + ' ' + d.name) + '</b><br>' + A.esc(A.DEVICE_NAME[d.kind] || d.kind) + (d.nsc ? ', network security control' : '') + '<br>' + A.esc([d.vendor, d.model].filter(Boolean).join(' ')) + '<br>Interfaces: ' + A.esc(d.interfaces.map(A.nameOf).join(', ') || 'none'))}>
          <rect className="nb" x={q.x} y={q.y} width={q.w} height={q.h} />
          {d.nsc ? <rect className="nscbar" x={q.x} y={q.y} width={q.w} height={4} /> : null}
          <Glyph kind={d.kind} x={q.x + 8} y={q.y + 14} s={22} cls={d.nsc ? 'nsc' : ''} />
          <text className="nid" x={q.x + 38} y={q.y + 16}>{(DEV_SHORT[d.kind] || d.kind).toUpperCase()}</text>
          {d.nsc ? <text className="nscl" x={q.x + q.w - 8} y={q.y + 16} textAnchor="end">NSC</text> : null}
          <text className="nname" x={q.x + 38} y={q.y + 30}>{A.trunc(d.name, 18)}</text>
          <text className="nsub" x={q.x + 38} y={q.y + 43}>{L.stubDev[d.id] ? A.trunc('at ' + (d.site ? A.nameOf(d.site) : 'another site'), 18) : A.trunc([d.vendor, d.model].filter(Boolean).join(' ') || d.address || '', nf ? 15 : 18)}</text>
          {nf ? <text className="fsev fsev-High" x={q.x + q.w - 8} y={q.y + 43} textAnchor="end">{'⚠ ' + nf}</text> : null}
        </g>; })}
      {L.cols.map((c: Any) => <Fragment key={c.t}><text className="sitehd" x={L.colX(c.i)} y={L.tierY}>{(A.TRUST_NAME[c.t] || c.t).toUpperCase() + (c.t === 'external' ? '  ·  UNTRUSTED' : '')}</text>
        <line className="colrule" x1={L.colX(c.i)} y1={L.tierY + 6} x2={L.colX(c.i) + COLW} y2={L.tierY + 6} /></Fragment>)}
      {Object.keys(L.boxes).map(id => { const b = L.boxes[id], s = b.s, sc = s.scope || '', vl = A.vlansOf(s.id).map((v: string) => 'VLAN ' + (A.obj(v).tag ?? v));
        const kindW = s.kind === 'internet' || s.kind === 'partner', nf = A.findingsOf(s.id).length;
        return <g key={id} className={'nd-sub ' + scopeCls(sc) + ' nk-' + s.kind + (b.stub ? ' stub' : '') + sel(s.id)}>
          <rect className="nsb" x={b.x} y={b.y} width={b.w} height={b.h} rx={kindW ? 10 : 0} />
          <rect className="nsbh" x={b.x} y={b.y} width={b.w} height={SHD - 10} rx={kindW ? 10 : 0} />
          <text className="subhd" x={b.x + 8} y={b.y + 14} data-sel={s.id} onClick={print ? undefined : pick(s.id)} style={print ? undefined : { cursor: 'pointer' }}>{A.trunc((s.name || s.id).toUpperCase(), 24)}</text>
          <text className={'sctag ' + scopeCls(sc)} x={b.x + b.w - 8} y={b.y + 14} textAnchor="end">{A.scopeShort(sc).toUpperCase()}</text>
          {s.kind && s.kind !== 'wired' ? <Glyph kind={s.kind} x={b.x + b.w - 28 - A.scopeShort(sc).length * 6.4} y={b.y + 3} s={14} /> : null}
          <text className="subhd trustlab" x={b.x + 8} y={b.y + 28}>{A.trunc(b.stub ? [s.cidr, s.site ? 'at ' + A.nameOf(s.site) : 'beyond the site'].filter(Boolean).join(' · ') : [s.cidr, vl.join(' '), s.kind === 'wired' ? '' : A.SUBNET_KIND_NAME[s.kind] || '', site ? '' : s.site ? A.nameOf(s.site) : ''].filter(Boolean).join(' · '), nf ? 27 : 33)}</text>
          {nf ? <text className="fsev fsev-High" x={b.x + b.w - 8} y={b.y + 28} textAnchor="end">{'⚠ ' + nf}</text> : null}
          {b.shown.map((h: Any, i: number) => { const y = b.y + SHD + 2 + i * L.RH, hs = A.scopeOf(h), diff = hs !== sc && hs !== 'ext';
            return <g key={h.id} className={'nd-host' + (diff ? ' ' + scopeCls(hs) : '') + sel(h.id)} data-sel={h.id} onClick={print ? undefined : pick(h.id)}>
              {diff && hs === 'in' ? <rect className="hin" x={b.x + 4} y={y - 1} width={b.w - 8} height={L.RH - 1} /> : null}
              <Glyph kind={h.kind} x={b.x + 8} y={y} s={11} cls={A.isDecoy(h) ? 'dec' : ''} />
              <text className="hn" x={b.x + 23} y={y + 9}>{A.trunc(h.name, 16)}</text>
              <text className="ha" x={b.x + b.w - (diff ? 52 : 10)} y={y + 9} textAnchor="end">{A.trunc(h.address || '', 16)}</text>
              {diff ? <text className={'sctag ' + scopeCls(hs)} x={b.x + b.w - 10} y={y + 9} textAnchor="end">{A.scopeShort(hs).toUpperCase().slice(0, 6)}</text> : null}
              {L.detail ? <text className="hd2" x={b.x + 23} y={y + 20}>{A.trunc([h.os, (h.services || []).join(' ')].filter(Boolean).join(' · ') || h.kind, 34)}</text> : null}
            </g>; })}
          {b.more ? <text className="nsub" x={b.x + 10} y={b.y + SHD + 2 + b.shown.length * L.RH + 9}>{'+ ' + A.plural(b.more, 'more host') + ' in ' + (s.cidr || 'this network')}</text> : null}
          {!b.shown.length && !b.more && !b.stub ? <text className="nsub" x={b.x + 10} y={b.y + SHD + 11}>No hosts recorded</text> : null}
        </g>; })}
      <g className="legend"><rect className="box" x={P} y={L.foot} width={lw} height={132} />
        <text className="lh" x={P + 10} y={L.foot + 16}>SCOPE BOUNDARY</text>
        {[['in', 'In scope: ' + m.scopeName], ['connected', 'Connected or security-impacting'], ['out', 'Out of scope'], ['', 'Not assessed']].map((r, i) =>
          <Fragment key={r[0]}><rect className={'lsw nd-sub ' + scopeCls(r[0])} x={P + 10} y={L.foot + 24 + i * 15} width={24} height={10} /><text x={P + 42} y={L.foot + 33 + i * 15}>{r[1]}</text></Fragment>)}
        <text x={P + 10} y={L.foot + 99}>A host scoped apart from its</text><text x={P + 10} y={L.foot + 112}>network carries its own tag</text>
        {lw > 600 ? <>
          <text className="lh" x={P + 300} y={L.foot + 16}>DEVICES AND LINES</text>
          <rect className="lsw nd-dev nsc" x={P + 300} y={L.foot + 24} width={24} height={10} /><text x={P + 332} y={L.foot + 33}>Network security control (NSC)</text>
          <rect className="lsw nd-dev" x={P + 300} y={L.foot + 39} width={24} height={10} /><text x={P + 332} y={L.foot + 48}>Router, switch or other device</text>
          <path className="nd-if nsc" d={`M${P + 300} ${L.foot + 59}h24`} /><text x={P + 332} y={L.foot + 62}>Interface on a security control</text>
          <path className="nd-if" d={`M${P + 300} ${L.foot + 74}h24`} /><text x={P + 332} y={L.foot + 77}>Interface on another device</text>
          <path className="nd-link" d={`M${P + 300} ${L.foot + 89}h24`} /><text x={P + 332} y={L.foot + 92}>Device to device link</text>
          <Glyph kind="server" x={P + 304} y={L.foot + 98} s={14} /><text x={P + 332} y={L.foot + 108}>Icons show the kind; the key is under the drawing</text></> : null}
      </g>
      <TitleBlock x={L.W - P - tbw} y={L.foot} w={tbw} fig="FIG. 2.1" title={site ? 'Site: ' + siteName : 'Network diagram · ' + (m.scopeName || 'scope')} />
    </svg>);
}

/** the key to the icons, under a drawing */
export function IconKey() {
  return <div className="iconkey">{ICON_GROUPS.map(g => <div key={g[0]}><b>{g[0]}</b>{g[1].map(x => <span key={x[0]}><Icon kind={x[0]} size={14} />{x[1]}</span>)}</div>)}</div>;
}

/* ---------- Fig. 2.1 as a sites overview: one box a site, the links between them ---------- */

const SW = 272, SGUT = 54, SHH = 40, SL = 14, XNH = 40;

/** the subnets at a site, and the sites' place on the overview */
export function sitesLayout(A: Any, hostW: number) {
  const DB = A.DB, sites = DB.sites.slice();
  const subsAt = (id: string) => DB.subnets.filter((x: Any) => x.site === id);
  const devsAt = (id: string) => DB.devices.filter((d: Any) => d.site === id);
  const siteOfDev = (d: Any) => d.site || (DB.subnets.find((x: Any) => d.interfaces.indexOf(x.id) >= 0 && x.site) || {}).site || '';
  // a link is one the register records, or one two devices at different sites imply
  const links: Any[] = DB.siteLinks.filter((l: Any) => sites.some((x: Any) => x.id === l.from) && sites.some((x: Any) => x.id === l.to)).map((l: Any) => ({ a: l.from, b: l.to, label: l.label || l.id, id: l.id }));
  const has = (a: string, b: string) => links.some(l => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  DB.devices.forEach((d: Any) => d.links.forEach((x: string) => { const o = A.obj(x); if (!o || A.kindOf(x) !== 'device') return;
    const a = siteOfDev(d), b = siteOfDev(o); if (a && b && a !== b && !has(a, b)) links.push({ a, b, label: 'Inferred: ' + d.name + ' to ' + o.name, inferred: true }); }));
  // the networks that sit at no site (the internet, a partner, a cloud), over the sites that reach them
  const ext = DB.subnets.filter((x: Any) => !x.site).map((x: Any) => ({ s: x, at: uniqS(DB.devices.filter((d: Any) => d.interfaces.indexOf(x.id) >= 0).map(siteOfDev).filter(Boolean)) }));
  const box = (st: Any) => { const subs = subsAt(st.id), devs = devsAt(st.id);
    const hosts = subs.reduce((a: Any[], x: Any) => a.concat(A.hostsIn(x.id).filter((h: Any) => !A.isDecoy(h))), []);
    return { st, subs, devs, hosts, inN: hosts.filter((h: Any) => A.inScope(h)).length, cde: subs.some((x: Any) => x.scope === 'in') || hosts.some((h: Any) => A.inScope(h)) }; };
  const B = sites.map(box);
  const maxRows = Math.max(1, ...B.map((b: Any) => b.subs.length + b.devs.length));
  const BH = SHH + 36 + maxRows * SL + 30;
  const top = 48 + (ext.length ? XNH + 46 : 0);
  const W0 = P * 2 + sites.length * SW + Math.max(0, sites.length - 1) * SGUT;
  const W = Math.max(hostW, W0, 760), x0 = P + Math.max(0, (W - W0) / 2);
  B.forEach((b: Any, i: number) => { b.x = x0 + i * (SW + SGUT); b.y = top; b.w = SW; b.h = BH; });
  const at = (id: string) => B.find((b: Any) => b.st.id === id);
  // site links run below the boxes, one lane each
  const laneY = top + BH + 24;
  const L = links.map((l, k) => { const a = at(l.a), b = at(l.b); const [p, q] = a.x < b.x ? [a, b] : [b, a];
    const y = laneY + k * 22, ax = p.x + p.w / 2 + 30 + k * 8, bx = q.x + q.w / 2 - 30 - k * 8;
    return { ...l, d: 'M' + ax + ' ' + (top + BH) + 'V' + y + 'H' + bx + 'V' + (top + BH), lx: (ax + bx) / 2, ly: y - 5 }; });
  // the outside networks along the top, each over the middle of the sites it reaches
  let last = P - 16;
  const X = ext.map((e: Any) => { const cs = e.at.map((id: string) => at(id)).filter(Boolean).map((b: Any) => b.x + b.w / 2);
    const want = cs.length ? cs.reduce((a: number, b: number) => a + b, 0) / cs.length : P + 100;
    const w = 200, x = Math.max(want - w / 2, last + 16); last = x + w; return { ...e, x, y: 48, w, h: XNH }; });
  const XL: Any[] = [];
  X.forEach((e: Any, i: number) => e.at.forEach((id: string, j: number) => { const b = at(id); if (!b) return;
    const sx = e.x + e.w / 2 + (j - (e.at.length - 1) / 2) * 14, tx = b.x + 24 + i * 12;
    XL.push({ d: 'M' + sx + ' ' + (e.y + e.h) + 'V' + (e.y + e.h + 18 + i * 4) + 'H' + tx + 'V' + b.y, s: e.s.id }); }));
  const foot = laneY + Math.max(1, L.length) * 22 + 20, H = foot + 132 + P;
  return { W: Math.max(W, last + P), H, B, L, X, XL, foot };
}
const uniqS = (a: string[]) => a.filter((x, i) => a.indexOf(x) === i);

export function SitesSVG({ hostW }: { hostW: number }) {
  const { A, st, select, redraw, print } = useAA();
  const DB = A.DB, m = DB.meta;
  if (!DB.sites.length) return <p className="mono-muted">No sites yet. Add sites, then put each network at one.</p>;
  const L = sitesLayout(A, hostW);
  const pick = (id: string) => (e: React.MouseEvent) => { e.stopPropagation(); select(id); };
  const drill = (id: string) => (e: React.MouseEvent) => { e.stopPropagation(); st.ndSite = id; st.sel = null; redraw(); };
  const sel = (id: string) => st.sel === id ? ' sel' : '';
  const tbw = Math.min(460, L.W - 2 * P), lw = L.W - 2 * P - tbw - 16;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" id="ndsites" className="ndg" viewBox={`0 0 ${L.W} ${L.H}`} width={L.W} height={L.H} style={print ? { maxWidth: '100%', height: 'auto' } : undefined}>
      <rect className="bg" x={0} y={0} width={L.W} height={L.H} />
      <text className="figcap" x={P} y={22}>FIG. 2.1 · SITES OVERVIEW · {String(m.org || '').toUpperCase()} · REV. {m.revision}</text>
      <text className="figcap t" x={L.W - P} y={22} textAnchor="end">{print ? 'Each site in detail follows on its own sheet' : 'Open a site for its networks and hosts in detail'}</text>
      {L.XL.map((x: Any, i: number) => <path key={'x' + i} className="nd-if" d={x.d} />)}
      {L.X.map((e: Any) => { const s = e.s, sc = s.scope || '';
        return <g key={s.id} className={'nd-sub ' + scopeCls(sc) + ' nk-' + s.kind + sel(s.id)} data-sel={s.id} onClick={print ? undefined : pick(s.id)} style={print ? undefined : { cursor: 'pointer' }}>
          <rect className="nsb" x={e.x} y={e.y} width={e.w} height={e.h} rx={10} />
          <Glyph kind={s.kind || 'wired'} x={e.x + 8} y={e.y + 7} s={16} />
          <text className="subhd" x={e.x + 30} y={e.y + 17}>{A.trunc((s.name || s.id).toUpperCase(), 18)}</text>
          <text className="subhd trustlab" x={e.x + 30} y={e.y + 31}>{A.trunc([s.cidr, A.TRUST_NAME[s.trust] || ''].filter(Boolean).join(' · '), 26)}</text>
        </g>; })}
      {L.L.map((l: Any, i: number) => <g key={'s' + i} className={'st-link' + (l.inferred ? ' inf' : '')}><path className="nd-link" d={l.d} /><text className="stl" x={l.lx} y={l.ly} textAnchor="middle">{A.trunc(l.label, 40)}</text></g>)}
      {L.B.map((b: Any) => { const s = b.st, nf = A.findingsOf(s.id).length;
        let y = b.y + SHH + 36;
        return <g key={s.id} className={'st-box' + (b.cde ? ' cde' : '') + sel(s.id)}>
          <rect className="stb" x={b.x} y={b.y} width={b.w} height={b.h} />
          <rect className="stbh" x={b.x} y={b.y} width={b.w} height={SHH} />
          <text className="sthd" x={b.x + 10} y={b.y + 16} data-sel={s.id} onClick={print ? undefined : drill(s.id)} style={print ? undefined : { cursor: 'pointer' }}>{A.trunc(s.name.toUpperCase(), 24)}</text>
          {b.cde ? <text className="sctag sc-in" x={b.x + b.w - 10} y={b.y + 16} textAnchor="end">{String(m.scopeName || 'IN SCOPE').toUpperCase()}</text> : null}
          <text className="subhd trustlab" x={b.x + 10} y={b.y + 31}>{[s.id, s.kind].filter(Boolean).join(' · ')}</text>
          {nf ? <text className="fsev fsev-High" x={b.x + b.w - 10} y={b.y + 31} textAnchor="end">{'⚠ ' + nf}</text> : null}
          <text className="stn2" x={b.x + 10} y={b.y + SHH + 14}>{A.plural(b.subs.length, 'network') + ' · ' + A.plural(b.devs.length, 'device')}</text>
          <text className={'stn2' + (b.inN ? ' cdec' : '')} x={b.x + 10} y={b.y + SHH + 27}>{A.plural(b.hosts.length, 'host') + ', ' + b.inN + ' in scope'}</text>
          {b.devs.map((d: Any) => { const yy = y; y += SL;
            return <g key={d.id} className={'nd-host' + sel(d.id)} data-sel={d.id} onClick={print ? undefined : pick(d.id)}>
              <Glyph kind={d.kind} x={b.x + 10} y={yy} s={11} cls={d.nsc ? 'nsc' : ''} />
              <text className="hn" x={b.x + 26} y={yy + 9}>{A.trunc(d.name, 22)}</text>
              <text className="ha" x={b.x + b.w - 10} y={yy + 9} textAnchor="end">{d.nsc ? 'NSC' : (DEV_SHORT[d.kind] || d.kind)}</text></g>; })}
          {b.devs.length && b.subs.length ? (y += 4, <line className="colrule" x1={b.x + 10} y1={y - 3} x2={b.x + b.w - 10} y2={y - 3} />) : null}
          {b.subs.map((x: Any) => { const yy = y, sc = x.scope || ''; y += SL;
            return <g key={x.id} className={'nd-host' + sel(x.id)} data-sel={x.id} onClick={print ? undefined : pick(x.id)}>
              <rect className={'lsw nd-sub ' + scopeCls(sc)} x={b.x + 10} y={yy + 1} width={11} height={8} />
              <text className="hn" x={b.x + 26} y={yy + 9}>{A.trunc(x.name, 18)}</text>
              <text className="ha" x={b.x + b.w - 10} y={yy + 9} textAnchor="end">{x.cidr}</text></g>; })}
          {!b.subs.length && !b.devs.length ? <text className="nsub" x={b.x + 10} y={y + 9}>Nothing recorded at this site</text> : null}
          {print ? null : <text className="stopen" x={b.x + b.w - 10} y={b.y + b.h - 9} textAnchor="end" onClick={drill(s.id)}>Open site →</text>}
        </g>; })}
      <g className="legend"><rect className="box" x={P} y={L.foot} width={lw} height={132} />
        <text className="lh" x={P + 10} y={L.foot + 16}>SITES AND LINKS</text>
        <rect className="lsw stb cde" x={P + 10} y={L.foot + 24} width={24} height={10} /><text x={P + 42} y={L.foot + 33}>{'Site holding the ' + m.scopeName}</text>
        <rect className="lsw stb" x={P + 10} y={L.foot + 39} width={24} height={10} /><text x={P + 42} y={L.foot + 48}>Other site</text>
        <path className="nd-link" d={`M${P + 10} ${L.foot + 59}h24`} /><text x={P + 42} y={L.foot + 62}>Site link the register records</text>
        <path className="nd-link inf" d={`M${P + 10} ${L.foot + 74}h24`} /><text x={P + 42} y={L.foot + 77}>Inferred from devices linked across sites</text>
        <path className="nd-if" d={`M${P + 10} ${L.foot + 89}h24`} /><text x={P + 42} y={L.foot + 92}>A site reaches an outside network</text>
        <text x={P + 10} y={L.foot + 112}>Hosts are counted here, not listed: each site's sheet lists them</text>
      </g>
      <TitleBlock x={L.W - P - tbw} y={L.foot} w={tbw} fig="FIG. 2.1" title={'Sites overview · ' + (m.scopeName || 'scope')} />
    </svg>);
}

/** the subnets a site holds */
export const siteSubnets = (A: Any, site: string) => A.DB.subnets.filter((x: Any) => x.site === site).map((x: Any) => x.id);

/** each site in a row: what it holds, for the overview's table */
function SiteTable() {
  const { A, st, redraw } = useAA();
  const rows = sitesLayout(A, 0).B;
  const open = (id: string) => () => { st.ndSite = id; redraw(); };
  const cols: Col[] = [['id', 'ID', 'nw mono-muted', r => r.st.id, r => r.st.id], ['n', 'Site', '', r => r.st.name, r => <a className="lnk siteopen" onClick={open(r.st.id)}>{r.st.name}</a>], ['k', 'Kind', '', r => r.st.kind || '', r => r.st.kind],
    ['s', 'Networks', 'r', r => r.subs.length, r => r.subs.length], ['h', 'Hosts', 'r', r => r.hosts.length, r => r.hosts.length], ['i', 'In scope', 'r', r => r.inN, r => r.inN ? <b>{r.inN}</b> : <span className="mono-muted">0</span>],
    ['d', 'Devices', '', r => r.devs.length, r => r.devs.length ? <Refs ids={r.devs.map((d: Any) => d.id)} /> : <span className="mono-muted">None</span>],
    ['c', 'NSCs', 'r', r => r.devs.filter((d: Any) => d.nsc).length, r => r.devs.filter((d: Any) => d.nsc).length]];
  return <SortTable k="nd-sites" cols={cols} rows={rows} />;
}

function SiteLinkTable() {
  const { A } = useAA();
  const rows = sitesLayout(A, 0).L;
  const cols: Col[] = [['a', 'From', '', r => A.nameOf(r.a), r => <Ref id={r.a} />], ['b', 'To', '', r => A.nameOf(r.b), r => <Ref id={r.b} />],
    ['l', 'Link', '', r => r.label, r => r.inferred ? <span className="warnc">{r.label}</span> : <>{r.id ? <span className="mono-muted">{r.id} </span> : null}{r.label}</>]];
  return rows.length ? <SortTable k="nd-sitelinks" cols={cols} rows={rows} /> : <p className="mono-muted">No links between sites recorded.</p>;
}

/** connections the rules allow across the scope boundary, for the diagram's table */
export function CrossingTable({ site }: { site?: string } = {}) {
  const { A } = useAA();
  const here = site ? siteSubnets(A, site) : null;
  const X = A.crossings().filter((r: Any) => !here || here.indexOf(r.from) >= 0 || here.indexOf(r.to) >= 0), SN = A.DB.meta.scopeName;
  const cols: Col[] = [['dir', 'Direction', 'nw', r => r.dir, r => r.dir === 'in' ? 'Into the ' + SN : 'Out of the ' + SN],
    ['f', 'From', '', r => A.nameOf(r.from), r => <Ref id={r.from} />], ['t', 'To', '', r => A.nameOf(r.to), r => <Ref id={r.to} />],
    ['s', 'Services', '', r => r.svcs.join(' '), r => r.svcs.join(', ')], ['r', 'Allowed by', 'nw', r => r.rules.join(' '), r => r.rules.map((x: string) => A.kindOf(x) === 'rule' ? x : x === 'same subnet' ? 'Same network, no rule' : x).join(', ')],
    ['d', 'Enforced on', '', r => r.devices.join(' '), r => r.devices.length ? <Refs ids={r.devices} /> : <span className={r.rules.every((x: string) => A.kindOf(x) !== 'rule') ? 'mono-muted' : 'warnc'}>{r.rules.every((x: string) => A.kindOf(x) !== 'rule') ? '·' : 'Not recorded'}</span>],
    ['n', 'Business need', '', r => r.needs.join(' '), r => r.needs.length ? r.needs.join(' ') : <span className="mono-muted">Not recorded</span>], ['h', 'Hosts', 'r', r => r.n, r => r.n]];
  return X.length ? <SortTable k="crossings" cols={cols} rows={X} /> : <p className="mono-muted">{A.scopeRecorded() ? 'Nothing crosses the scope boundary' + (site ? ' at this site.' : '.') : 'Mark the scope to list what crosses it.'}</p>;
}

/** the views Sheet 02 offers: '' every network, '__sites' the overview, or one site */
export const ndViews = (A: Any) => [['', 'Every network'], ...(A.DB.sites.length ? [['__sites', 'Sites overview']] : []), ...A.DB.sites.map((x: Any) => [x.id, 'Site: ' + x.name])] as [string, string][];

export function NetDiagramSheet({ view }: { view: React.RefObject<HTMLDivElement> }) {
  const { A, st, redraw, exportDialog, print } = useAA();
  const SN = A.DB.meta.scopeName;
  let v: string = st.ndSite || '';
  if (v && v !== '__sites' && !A.DB.sites.some((x: Any) => x.id === v)) v = st.ndSite = '';
  if (v === '__sites' && !A.DB.sites.length) v = st.ndSite = '';
  const site = v && v !== '__sites' ? v : undefined;
  const hostW = view.current?.clientWidth || 1100, X = A.crossings().filter((r: Any) => !site || siteSubnets(A, site).some((s: string) => s === r.from || s === r.to));
  const nIn = X.filter((x: Any) => x.dir === 'in').length, nOut = X.length - nIn;
  const sname = site ? A.nameOf(site) : '';
  const lede = v === '__sites' ? <>Each site as one box, with what it holds and the links between sites, the internet and other outside networks along the top. This is the overview for a multi-site estate: hosts are counted, not listed, and the site that holds the {SN} is marked. Open a site for its detailed sheet.</>
    : site ? <>{sname} in detail: every network at the site, every host on it with its operating system and services, and the devices that join them. Networks at other sites that these devices reach are drawn as dashed stubs, so each connection out of the site still shows. The {SN} boundary is on each network and host, and decoys are left off.</>
    : <>Every network from the least trusted to the most, with the devices that join them and the {SN} boundary on each network and host. This is the diagram an assessor asks for under PCI DSS 1.2.3: it shows every connection between the {SN} and other networks, wireless included. Nothing on it is drawn by hand, and decoys are left off so it can be shared.</>;
  const L = site ? netLayout(A, 0, true, site) : null;
  return (
    <Page n={SHEET_NO.netdiag} title={v === '__sites' ? 'Network diagram: sites overview' : site ? 'Network diagram: ' + sname : 'Network diagram'} wide lede={lede}>
      {print ? null : <div className="mapbar bar">
        {A.DB.sites.length ? <label className="fl inl"><span>View</span><select id="ndview" value={v} onChange={e => { st.ndSite = e.target.value; st.sel = null; redraw(); }}>{ndViews(A).map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select></label> : null}
        {site ? <Btn cls="sm" onClick={() => { st.ndSite = '__sites'; redraw(); }}>← Sites overview</Btn> : null}
        {!v && !st.nd3d ? <label className="chk"><input type="checkbox" checked={!!st.ndAll} onChange={e => { st.ndAll = e.target.checked; redraw(); }} /> List every host</label> : null}
        <span className="seg" role="group" aria-label="Drawing"><Btn cls={'sm' + (st.nd3d ? '' : ' pri')} onClick={() => { st.nd3d = false; redraw(); }}>2D</Btn><Btn cls={'sm' + (st.nd3d ? ' pri' : '')} onClick={() => { st.nd3d = true; redraw(); }}>3D</Btn></span>
        <span className="tabsp" /><Btn cls="sm" onClick={() => exportDialog('d:net:pdf')}>Export diagram</Btn></div>}
      {st.nd3d && !print ? <Net3DFig site={site} /> : null}
      {v === '__sites' ? <>
        {st.nd3d && !print ? null : <div className="fig"><div className="ndwrap"><SitesSVG hostW={hostW} /></div></div>}
        <div className="fig"><Tab n="2.2" title="Sites" cap={'What each site holds. The ' + SN + ' column counts hosts in scope.'} /><SiteTable /></div>
        <div className="fig"><Tab n="2.3" title="Links between sites" cap="Circuits the register records, and links inferred where devices at two sites are joined but no site link is recorded. An inferred link is one to record." /><SiteLinkTable /></div>
      </> : <>
        {st.nd3d && !print ? null : <div className="fig"><div className="ndwrap"><NetDiagramSVG hostW={hostW} all={!!st.ndAll || !!print} site={site} /></div><IconKey /></div>}
        <div className="fig"><Tab n="2.2" title={'Connections across the ' + SN + ' boundary' + (site ? ' at ' + sname : '')} cap={<>{A.plural(nIn, 'connection')} in and {nOut} out{site ? ' that start or end at this site' : ''}, worked out from the firewall rules in order. Each should carry a business need (PCI DSS 1.2.5) and be no wider than it must be (1.3.1, 1.3.2).</>} /><CrossingTable site={site} /></div>
        <div className="fig"><Tab n="2.3" title="Devices" cap={site ? 'The devices at this site, or with an interface on one of its networks.' : 'What each device is, where it sits, and when its configuration was last reviewed.'} /><DeviceTable ids={L ? L.devs.map((d: Any) => d.id) : undefined} /></div>
      </>}
    </Page>);
}

function DeviceTable({ ids }: { ids?: string[] }) {
  const { A } = useAA();
  const mo = +A.DB.meta.deviceReviewMonths || 6;
  const cols: Col[] = [['id', 'ID', 'nw mono-muted', r => r.id, r => r.id], ['n', 'Name', '', r => r.name, r => r.name], ['k', 'Kind', '', r => r.kind, r => A.DEVICE_NAME[r.kind] || r.kind],
    ['v', 'Vendor and model', '', r => (r.vendor || '') + (r.model || ''), r => [r.vendor, r.model].filter(Boolean).join(' ')], ['a', 'Management', 'nw', r => r.address || '', r => r.address],
    ['i', 'Interfaces on', '', r => r.interfaces.length, r => <Refs ids={r.interfaces} />], ['c', 'NSC', '', r => r.nsc ? 0 : 1, r => r.nsc ? 'Yes' : <span className="mono-muted">No</span>],
    ['r', 'Configuration reviewed', 'nw', r => r.configReviewed || '', r => { const g = A.monthsSince(r.configReviewed); return r.configReviewed ? <span className={g != null && g >= mo ? 'bad' : ''}>{A.fmtD(r.configReviewed)}</span> : <span className={r.nsc ? 'bad' : 'mono-muted'}>Not recorded</span>; }]];
  const rows = ids ? A.DB.devices.filter((d: Any) => ids.indexOf(d.id) >= 0) : A.DB.devices;
  return rows.length ? <SortTable k="nd-devices" cols={cols} rows={rows} rowAttrs={r => ({ id: r.id })} /> : <p className="mono-muted">No devices recorded yet. Add the firewalls, routers and switches with + Add.</p>;
}

/* ---------- Fig. 3.1, the data flow diagram ---------- */

const DCOLW = 214, DGUT = 128, NODEH = 40, NGAP = 14, DSHD = 34;

export function dfdLayout(A: Any, hostW: number) {
  const DB = A.DB, flows = DB.flows.filter((f: Any) => A.host(f.from) && A.host(f.to) && f.from !== f.to);
  const hostIds: string[] = [];
  flows.forEach((f: Any) => [f.from, f.to].forEach((h: string) => { if (hostIds.indexOf(h) < 0) hostIds.push(h); }));
  const subIds = A.uniq(hostIds.map((h: string) => A.obj(h).subnet)).filter((s: string) => A.obj(s));
  const cols = columns(A, subIds.map((s: string) => A.obj(s)));
  const colOf: Record<string, number> = {};
  cols.forEach(c => c.subs.forEach((s: Any) => { colOf[s.id] = c.i; }));
  const n = Math.max(1, cols.length), colX = (i: number) => P + 40 + i * (DCOLW + DGUT);
  const W = Math.max(hostW, colX(n - 1) + DCOLW + 80 + P);
  const top = 70, boxes: Record<string, Any> = {}, nodes: Record<string, Any> = {};
  let maxY = top;
  cols.forEach(c => {
    let y = top;
    c.subs.forEach((s: Any) => {
      const hs = hostIds.filter(h => A.obj(h).subnet === s.id), y0 = y;
      y += DSHD;
      hs.forEach(h => { nodes[h] = { x: colX(c.i) + 10, y, w: DCOLW - 20, h: NODEH, col: c.i, ports: { l: [], r: [] } }; y += NODEH + NGAP; });
      boxes[s.id] = { s, x: colX(c.i), y: y0, w: DCOLW, h: y - y0 };
      y += 24;
    });
    maxY = Math.max(maxY, y);
  });
  // ports: a flow leaves the side facing its target; flows within one column loop out to the right
  const arrows = flows.map((f: Any) => {
    const a = nodes[f.from], b = nodes[f.to];
    const fwd = a.col < b.col, same = a.col === b.col;
    const sa = same || fwd ? 'r' : 'l', sb = same ? 'r' : fwd ? 'l' : 'r';
    const x = { f, a, b, sa, sb, same };
    a.ports[sa].push(x); b.ports[sb].push(x);
    return x;
  });
  const py = (nd: Any, side: string, x: Any) => { const l = nd.ports[side], i = l.indexOf(x); return nd.y + (i + 1) * nd.h / (l.length + 1); };
  arrows.forEach((x: Any, i: number) => {
    const x1 = x.sa === 'r' ? x.a.x + x.a.w : x.a.x, y1 = py(x.a, x.sa, x), x2 = x.sb === 'r' ? x.b.x + x.b.w + 6 : x.b.x - 6, y2 = py(x.b, x.sb, x);
    const bend = x.same ? 70 + (i % 3) * 18 : Math.max(46, Math.abs(x2 - x1) / 2);
    const c1 = x.sa === 'r' ? x1 + bend : x1 - bend, c2 = x.sb === 'r' ? x2 + bend : x2 - bend;
    x.d = `M${x1} ${y1}C${c1} ${y1},${c2} ${y2},${x2} ${y2}`;
    const t = .5, u = 1 - t;
    x.mx = u * u * u * x1 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * x2; x.my = u * u * u * y1 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y2;
    x.n = DB.flows.indexOf(x.f) + 1;
    // keep the numbered badges apart where curves cross
    for (let k = 0; k < 6 && arrows.slice(0, i).some((o: Any) => Math.hypot(o.mx - x.mx, o.my - x.my) < 21); k++) x.my += 21;
  });
  const foot = maxY + 10, H = foot + 132 + P;
  return { W, H, cols, colX, boxes, nodes, arrows, foot, top };
}

/** how a flow is drawn: fine, out of scope data, unencrypted, or blocked by the rules */
export function flowState(A: Any, f: Any) {
  const x = A.flowCheck(f);
  if (!x.ok) return 'blk';
  if (f.scoped && !f.encrypted && x.cross) return 'clear';
  if (f.scoped && [f.from, f.to].some((h: string) => { const sc = A.scopeOf(A.obj(h)); return sc !== 'in' && sc !== 'ext'; })) return 'out';
  return f.scoped ? 'ok' : 'oth';
}
const FLOW_STATE: Record<string, string> = { ok: 'Permitted, encrypted, in scope', oth: 'Other data', clear: 'Unencrypted across the boundary', out: 'Handled outside the scope', blk: 'Not permitted by the rules' };

export function DfdSVG({ hostW, idp = 'df' }: { hostW: number; idp?: string }) {
  const { A, st, select, print } = useAA();
  const DB = A.DB, m = DB.meta, L = dfdLayout(A, hostW);
  const pick = (id: string) => (e: React.MouseEvent) => { e.stopPropagation(); select(id); };
  const tbw = Math.min(460, L.W - 2 * P), lw = L.W - 2 * P - tbw - 16;
  if (!L.arrows.length) return <p className="mono-muted">No data flows yet. Record how {String(m.scopeData || 'in-scope data').toLowerCase()} moves with + Add, Data flow.</p>;
  const mk = (k: string) => <marker key={k} id={idp + '-' + k} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path className={'mk mk-' + k} d="M0 0L10 5L0 10z" /></marker>;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" id="dfsvg" className="ndg dfd" viewBox={`0 0 ${L.W} ${L.H}`} width={L.W} height={L.H} style={print ? { maxWidth: '100%', height: 'auto' } : undefined}>
      <defs>{['ok', 'oth', 'clear', 'out', 'blk'].map(mk)}</defs>
      <rect className="bg" x={0} y={0} width={L.W} height={L.H} />
      <text className="figcap" x={P} y={22}>FIG. 3.1 · DATA FLOW DIAGRAM · {String(m.scopeData || '').toUpperCase()} · REV. {m.revision}</text>
      <text className="figcap t" x={L.W - P} y={22} textAnchor="end">Each arrow is a recorded flow, checked against the firewall rules</text>
      {L.cols.map((c: Any) => <Fragment key={c.t}><text className="sitehd" x={L.colX(c.i)} y={50}>{(A.TRUST_NAME[c.t] || c.t).toUpperCase()}</text><line className="colrule" x1={L.colX(c.i)} y1={56} x2={L.colX(c.i) + DCOLW} y2={56} /></Fragment>)}
      {Object.keys(L.boxes).map(id => { const b = L.boxes[id], s = b.s, sc = s.scope || '', round = s.kind === 'internet' || s.kind === 'partner';
        return <g key={id} className={'nd-sub ' + scopeCls(sc) + ' nk-' + s.kind}>
          <rect className="nsb" x={b.x} y={b.y} width={b.w} height={b.h} rx={round ? 10 : 0} />
          <text className="subhd" x={b.x + 8} y={b.y + 14} data-sel={s.id} onClick={print ? undefined : pick(s.id)}>{A.trunc((s.name || s.id).toUpperCase(), 22)}</text>
          <text className={'sctag ' + scopeCls(sc)} x={b.x + b.w - 8} y={b.y + 14} textAnchor="end">{A.scopeShort(sc).toUpperCase()}</text>
          <text className="subhd trustlab" x={b.x + 8} y={b.y + 26}>{[s.cidr, A.SUBNET_KIND_NAME[s.kind] || ''].filter(Boolean).join('  ·  ')}</text></g>; })}
      {Object.keys(L.nodes).map(id => { const q = L.nodes[id], h = A.obj(id), sc = A.scopeOf(h);
        return <g key={id} className={'node host nd-node ' + scopeCls(sc) + (st.sel === id ? ' sel' : '')} data-sel={id} onClick={print ? undefined : pick(id)}>
          <rect className="nb" x={q.x} y={q.y} width={q.w} height={q.h} />
          <Glyph kind={h.kind} x={q.x + 8} y={q.y + 10} s={20} />
          <text className="nid" x={q.x + 34} y={q.y + 14}>{id + '  ' + (h.kind === 'external' ? 'EXTERNAL' : String(h.kind || '').toUpperCase())}</text>
          <text className={'sctag ' + scopeCls(sc)} x={q.x + q.w - 8} y={q.y + 14} textAnchor="end">{A.scopeShort(sc).toUpperCase().slice(0, 9)}</text>
          <text className="nname" x={q.x + 34} y={q.y + 29}>{A.trunc(h.name, 16)}</text>
          <text className="nsub" x={q.x + q.w - 8} y={q.y + 29} textAnchor="end">{A.trunc(h.address || '', 15)}</text></g>; })}
      {L.arrows.map((x: Any) => { const s = flowState(A, x.f), f = x.f, chk = A.flowCheck(f);
        return <g key={f.id} className={'df df-' + s + (st.sel === f.id ? ' sel' : '')} data-sel={f.id} onClick={print ? undefined : pick(f.id)}
          data-tip={A.esc('<b>' + A.esc(f.id + ' ' + (f.name || '')) + '</b><br>' + A.esc((f.data || '') + ' · ' + (f.service || '') + ' ' + (A.flowPort(f) ?? '')) + '<br>' + A.esc(f.encrypted ? 'Encrypted: ' + (f.encryption || 'yes') : 'Not encrypted') + '<br>' + A.esc(chk.ok ? 'Permitted by ' + (chk.rule || chk.why) : 'Not permitted: ' + chk.why))}>
          <path className="dfp" d={x.d} markerEnd={`url(#${idp}-${s})`} />
          <circle className="dfb" cx={x.mx} cy={x.my} r={9} /><text className="dfn" x={x.mx} y={x.my + 3.5} textAnchor="middle">{x.n}</text>
          {s === 'blk' ? <text className="dfx" x={x.mx + 12} y={x.my + 4}>✕</text> : null}</g>; })}
      <g className="legend"><rect className="box" x={P} y={L.foot} width={lw} height={132} />
        <text className="lh" x={P + 10} y={L.foot + 16}>FLOWS</text>
        {['ok', 'oth', 'clear', 'out', 'blk'].map((k, i) => <g key={k} className={'df df-' + k}><path className="dfp" d={`M${P + 10} ${L.foot + 30 + i * 15}h30`} markerEnd={`url(#${idp}-${k})`} /><text x={P + 48} y={L.foot + 33 + i * 15}>{FLOW_STATE[k]}</text></g>)}
        {lw > 520 ? <>
          <text className="lh" x={P + 300} y={L.foot + 16}>SCOPE BOUNDARY</text>
          {[['in', 'In scope: ' + m.scopeName], ['connected', 'Connected or security-impacting'], ['out', 'Out of scope'], ['ext', 'External party']].map((r, i) =>
            <Fragment key={r[0]}><rect className={'lsw nd-sub ' + scopeCls(r[0])} x={P + 300} y={L.foot + 24 + i * 15} width={24} height={10} /><text x={P + 332} y={L.foot + 33 + i * 15}>{r[1]}</text></Fragment>)}
          <text x={P + 300} y={L.foot + 99}>Numbers match Table 3.2</text></> : null}
      </g>
      <TitleBlock x={L.W - P - tbw} y={L.foot} w={tbw} fig="FIG. 3.1" title={'Data flow diagram · ' + (m.scopeData || 'data')} />
    </svg>);
}

export function FlowTable() {
  const { A } = useAA();
  const sev = (f: Any): ReactNode => { const x = A.findingsOf(f.id); return x.length ? <><SevTag s={x[0].sev} /> {x.length}</> : <span className="mono-muted">·</span>; };
  const cols: Col[] = [['n', 'No.', 'r', r => A.DB.flows.indexOf(r), r => A.DB.flows.indexOf(r) + 1], ['nm', 'Flow', '', r => r.name, r => <>{r.name} <span className="mono-muted">{r.id}</span></>],
    ['dt', 'Data', '', r => r.data, r => <>{r.data}{r.scoped ? null : <span className="mono-muted"> · not in scope</span>}</>],
    ['f', 'From and to', '', r => A.nameOf(r.from), r => <><Lnk id={r.from} text={A.nameOf(r.from)} /> → <Lnk id={r.to} text={A.nameOf(r.to)} /></>],
    ['s', 'Service', 'nw', r => r.service, r => (r.service || '') + (A.flowPort(r) != null ? ' ' + A.flowPort(r) : '')],
    ['e', 'Encryption', '', r => r.encrypted ? 0 : 1, r => r.encrypted ? (r.encryption || 'Encrypted') : <span className={r.scoped ? 'bad' : 'mono-muted'}>None</span>],
    ['p', 'Permitted by', 'nw', r => A.flowCheck(r).ok ? 0 : 1, r => { const x = A.flowCheck(r); return x.ok ? (x.rule ? <Ref id={x.rule} /> : x.why) : <span className="bad">Not permitted ({x.why})</span>; }],
    ['v', 'Devices on the way', '', r => (A.flowCheck(r).path || []).length, r => { const p = A.flowCheck(r).path; return p == null ? <span className="warnc">No route recorded</span> : p.length ? <Refs ids={p} /> : <span className="mono-muted">Same network</span>; }],
    ['st', 'Status', 'nw', r => flowState(A, r), r => { const s = flowState(A, r); return <span className={s === 'ok' || s === 'oth' ? 'good' : 'bad'}>{FLOW_STATE[s]}</span>; }], ['x', 'Findings', 'nw', r => A.findingsOf(r.id).length, sev]];
  return A.DB.flows.length ? <SortTable k="flows" cols={cols} rows={A.DB.flows} rowAttrs={r => ({ id: r.id })} /> : <p className="mono-muted">No data flows recorded.</p>;
}

export function DfdSheet({ view }: { view: React.RefObject<HTMLDivElement> }) {
  const { A, openForm, exportDialog, print } = useAA();
  const hostW = view.current?.clientWidth || 1100, fl = A.DB.flows, bad = fl.filter((f: Any) => ['blk', 'clear', 'out'].indexOf(flowState(A, f)) >= 0).length;
  return (
    <Page n={SHEET_NO.dfd} title="Data flow diagram" wide lede={<>How {String(A.DB.meta.scopeData || 'in-scope data').toLowerCase()} moves into, through and out of the {A.DB.meta.scopeName}, for PCI DSS 1.2.4. Every flow is checked against the firewall rules, so the diagram and the rule base cannot quietly disagree.</>}>
      {print ? null : <div className="mapbar bar"><span>{A.plural(fl.length, 'flow')}{bad ? <>, <span className="bad">{bad} with a problem</span></> : null}</span><span className="tabsp" />
        <Btn cls="sm" onClick={() => openForm('flow', null)}>+ Data flow</Btn><Btn cls="sm" onClick={() => exportDialog('d:dfd:pdf')}>Export diagram</Btn></div>}
      <div className="fig"><div className="ndwrap"><DfdSVG hostW={hostW} /></div><IconKey /></div>
      <div className="fig"><Tab n="3.2" title="Data flows" cap="Each flow, the rule that permits it and the devices it passes. A flow the rules deny means the diagram or the rules are wrong." /><FlowTable /></div>
    </Page>);
}

