// A two-by-two quadrant chart for the atlases: records placed by two 0 to 100 scores, the
// plane split into four named zones. The Third-Party Atlas's vendor risk quadrant and the
// Application Atlas's TIME quadrant draw with it.
import type { KeyboardEvent } from 'react';
import { useAA } from './ui';
import { QUAD_CSS } from './quadstyle';

export interface QPoint {
  id: string;
  /** across, 0 to 100 */
  x: number;
  /** up, 0 to 100 */
  y: number;
  /** 0 to 1: how large the dot is drawn */
  size?: number;
  /** a CSS colour for the dot */
  tone: string;
  /** the hover text */
  tip: string;
}
export interface QZone {
  name: string;
  note: string;
  /** shade the zone that most needs attention, or the one in good shape */
  shade?: 'act' | 'good';
}

/** zones run top left, top right, bottom left, bottom right */
export function Quadrant({ points, zones, xLabel, yLabel, xEnds, yEnds, label, split = 50 }: {
  points: QPoint[]; zones: [QZone, QZone, QZone, QZone]; xLabel: string; yLabel: string;
  xEnds: [string, string]; yEnds: [string, string]; label: string; split?: number;
}) {
  const { select, print, A } = useAA();
  const W = 640, H = 470, L = 60, R = 14, T = 14, B = 46;
  const X = (v: number) => L + (W - L - R) * Math.max(0, Math.min(100, v)) / 100;
  const Y = (v: number) => H - B - (H - B - T) * Math.max(0, Math.min(100, v)) / 100;
  const mx = X(split), my = Y(split);
  const box: [number, number, number, number][] = [[L, T, mx - L, my - T], [mx, T, W - R - mx, my - T], [L, my, mx - L, H - B - my], [mx, my, W - R - mx, H - B - my]];
  const zoneOf = (p: QPoint) => (p.y >= split ? 0 : 2) + (p.x >= split ? 1 : 0);
  const counts = [0, 0, 0, 0];
  points.forEach(p => counts[zoneOf(p)]++);
  // records with the same scores fan out around their point, in a fixed order
  const seen: Record<string, number> = {};
  const placed = points.slice().sort((a, b) => a.id.localeCompare(b.id)).map(p => {
    const key = Math.round(p.x / 2) + ':' + Math.round(p.y / 2), k = seen[key] = (seen[key] || 0) + 1;
    const ang = (k - 1) * 2.4, dist = k === 1 ? 0 : 7 + 2 * Math.sqrt(k);
    return { p, cx: X(p.x) + Math.cos(ang) * dist, cy: Y(p.y) + Math.sin(ang) * dist, r: 4 + 7 * Math.sqrt(Math.max(0, Math.min(1, p.size ?? 0.3))) };
  });
  // each label takes the first spot beside its dot that no earlier label or dot covers
  const CH = 6.1, LH = 11, boxes: [number, number, number, number][] = placed.map(d => [d.cx - d.r, d.cy - d.r, d.cx + d.r, d.cy + d.r]);
  // the zone names and notes in the corners
  box.forEach((b, i) => {
    const right = i % 2 === 1, top = i < 2, wide = Math.max(zones[i].name.length + 6, zones[i].note.length) * CH;
    const x0 = right ? b[0] + b[2] - 8 - wide : b[0] + 8, y0 = top ? b[1] + 6 : b[1] + b[3] - 30;
    boxes.push([x0, y0, x0 + wide, y0 + 26]);
  });
  // how badly a label box collides: leaving the plot counts most, then each overlap by its area
  const hit = (b: [number, number, number, number]) => (b[0] < L - 4 || b[2] > W || b[1] < 0 || b[3] > H - B + 2 ? 1e6 : 0) +
    boxes.reduce((n, o) => n + Math.max(0, Math.min(b[2], o[2]) - Math.max(b[0], o[0])) * Math.max(0, Math.min(b[3], o[3]) - Math.max(b[1], o[1])), 0);
  const labels = placed.map(d => {
    const w = d.p.id.length * CH, g = d.r + 3;
    const spots: [number, number, 'start' | 'end'][] = [[d.cx + g, d.cy + 3, 'start'], [d.cx - g, d.cy + 3, 'end'], [d.cx + g, d.cy - LH + 3, 'start'], [d.cx + g, d.cy + LH + 3, 'start'],
      [d.cx - g, d.cy - LH + 3, 'end'], [d.cx - g, d.cy + LH + 3, 'end'], [d.cx + g, d.cy - 2 * LH + 3, 'start'], [d.cx + g, d.cy + 2 * LH + 3, 'start']];
    const box = (s: [number, number, 'start' | 'end']): [number, number, number, number] => s[2] === 'start' ? [s[0], s[1] - 8, s[0] + w, s[1] + 2] : [s[0] - w, s[1] - 8, s[0], s[1] + 2];
    let pick = spots[0], least = Infinity;
    for (const sp of spots) { const h = hit(box(sp)); if (h < least) { least = h; pick = sp; } if (!h) break; }
    boxes.push(box(pick));
    return { x: pick[0], y: pick[1], anchor: pick[2] };
  });
  const key = (e: KeyboardEvent, id: string) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); } };
  return (<>
    <style>{QUAD_CSS}</style>
    <svg className="chart quad" viewBox={'0 0 ' + W + ' ' + H} width="100%" style={{ maxWidth: W + 'px' }} role="group" aria-label={label}>
      {box.map((b, i) => <rect key={'z' + i} className={'qz' + (zones[i].shade ? ' qz-' + zones[i].shade : '')} x={b[0]} y={b[1]} width={b[2]} height={b[3]} />)}
      {[0, 25, 50, 75, 100].map(v => <g key={'g' + v}>
        <line className="gl" x1={X(v)} y1={T} x2={X(v)} y2={H - B} /><line className="gl" x1={L} y1={Y(v)} x2={W - R} y2={Y(v)} />
        <text className="ax" x={X(v)} y={H - B + 13} textAnchor="middle">{v}</text><text className="ax" x={L - 6} y={Y(v) + 3} textAnchor="end">{v}</text></g>)}
      <line className="qsplit" x1={mx} y1={T} x2={mx} y2={H - B} /><line className="qsplit" x1={L} y1={my} x2={W - R} y2={my} />
      <line className="axl" x1={L} y1={H - B} x2={W - R} y2={H - B} /><line className="axl" x1={L} y1={T} x2={L} y2={H - B} />
      {box.map((b, i) => {
        const right = i % 2 === 1, top = i < 2, tx = right ? b[0] + b[2] - 8 : b[0] + 8, ty = top ? b[1] + 16 : b[1] + b[3] - 20;
        return <g key={'n' + i}><text className="qname" x={tx} y={ty} textAnchor={right ? 'end' : 'start'}>{zones[i].name.toUpperCase() + ' · ' + counts[i]}</text>
          <text className="qnote" x={tx} y={ty + 12} textAnchor={right ? 'end' : 'start'}>{zones[i].note}</text></g>;
      })}
      <text className="ax" x={L} y={H - 22}>{xEnds[0]}</text><text className="ax" x={W - R} y={H - 22} textAnchor="end">{xEnds[1]}</text>
      <text className="axt" x={(L + W - R) / 2} y={H - 8} textAnchor="middle">{xLabel.toUpperCase()}</text>
      <text className="axt" transform={'translate(12 ' + ((T + H - B) / 2) + ') rotate(-90)'} textAnchor="middle">{yLabel.toUpperCase()}</text>
      <text className="ax" transform={'translate(26 ' + (H - B) + ') rotate(-90)'} textAnchor="start">{yEnds[0]}</text>
      <text className="ax" transform={'translate(26 ' + T + ') rotate(-90)'} textAnchor="end">{yEnds[1]}</text>
      {placed.map(({ p, cx, cy, r }, i) => print
        ? <g key={p.id} className="qpt" style={{ color: p.tone }}><circle cx={cx} cy={cy} r={r} /><text className="qid" x={labels[i].x} y={labels[i].y} textAnchor={labels[i].anchor}>{p.id}</text></g>
        : <g key={p.id} className="qpt" style={{ color: p.tone }} data-sel={p.id} data-tip={A.esc(p.tip)} role="button" tabIndex={0} aria-label={p.tip}
          onClick={e => { e.stopPropagation(); select(p.id); }} onKeyDown={e => key(e, p.id)}>
          <circle cx={cx} cy={cy} r={r} /><text className="qid" x={labels[i].x} y={labels[i].y} textAnchor={labels[i].anchor}>{p.id}</text></g>)}
    </svg></>);
}

/** the colour key under a quadrant: inline styles, so no sheet's own rules can reshape it */
export function QKey({ items, size }: { items: [string, string][]; size: string }) {
  return <div className="qkey" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: '10px', color: 'var(--muted)', margin: '6px 0 0' }}>
    {items.map(([tone, text]) => <span key={text} style={{ display: 'inline-flex', alignItems: 'center' }}>
      <span aria-hidden="true" style={{ display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%', marginRight: '5px', background: tone }} />{text}</span>)}
    <span>{size}</span></div>;
}

/** which zone a pair of scores falls in: 0 top left, 1 top right, 2 bottom left, 3 bottom right */
export const zoneIndex = (x: number, y: number, split = 50) => (y >= split ? 0 : 2) + (x >= split ? 1 : 0);
