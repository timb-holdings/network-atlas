// Line icons for the Network Atlas: one for each kind of host, network device and
// network. Drawn here on a 16 by 16 grid, in the stroke colour of whatever holds
// them, so they read the same on paper and night plates and in print. Glyph is for
// use inside an SVG drawing; Icon is the same picture inline in HTML.

/** path data on a 16 by 16 grid; extra circles are [cx, cy, r] */
const P: Record<string, { d: string; c?: [number, number, number][] }> = {
  // hosts
  workstation: { d: 'M2 3h12v8H2zM6 14h4M8 11v3' },
  server: { d: 'M3 2h10v4H3zM3 6h10v4H3zM3 10h10v4H3z', c: [[5.5, 4, .6], [5.5, 8, .6], [5.5, 12, .6]] },
  directory: { d: 'M6 2h4v3H6zM8 5v3M3 8h10M3 8v2M13 8v2M8 8v2M1.5 10h3v3h-3zM6.5 10h3v3h-3zM11.5 10h3v3h-3z' },
  database: { d: 'M3 4c0-1.4 2.2-2 5-2s5 .6 5 2-2.2 2-5 2-5-.6-5-2zM3 4v8c0 1.4 2.2 2 5 2s5-.6 5-2V4M3 8c0 1.4 2.2 2 5 2s5-.6 5-2' },
  network: { d: 'M2 5h12v6H2zM4.5 8h1M7.5 8h1M10.5 8h1' },
  cloud: { d: 'M4.5 12.5h7.5a2.5 2.5 0 0 0 .3-5A4 4 0 0 0 4.6 6.2 3.2 3.2 0 0 0 4.5 12.5z' },
  decoy: { d: 'M3 3h10v4H3zM3 7h10v4H3zM8 11v2.5M5 14.5h6', c: [[8, 5, 1], [8, 9, 1]] },
  external: { d: 'M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2zM2 8h12M8 2c-2 2-2 10 0 12M8 2c2 2 2 10 0 12' },
  // network devices
  firewall: { d: 'M2 3h12v10H2zM2 6.3h12M2 9.7h12M6 3v3.3M10 3v3.3M4 6.3v3.4M8 6.3v3.4M12 6.3v3.4M6 9.7V13M10 9.7V13' },
  router: { d: 'M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2zM5 6.5h6M9.5 5l1.5 1.5L9.5 8M11 9.5H5M6.5 8L5 9.5 6.5 11' },
  l3switch: { d: 'M1.5 5h13v6h-13zM4 7.2h5M7.5 6l1.5 1.2-1.5 1.2M12 8.8H7M8.5 7.6L7 8.8l1.5 1.2' },
  switch: { d: 'M1.5 5h13v6h-13zM4 9.5v-1M6.5 9.5v-1M9 9.5v-1M11.5 9.5v-1' },
  vpn: { d: 'M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3 7h10v7H3zM8 9.5v2' },
  wireless: { d: 'M2.5 6.5a8 8 0 0 1 11 0M4.5 8.7a5 5 0 0 1 7 0M6.5 10.9a2.2 2.2 0 0 1 3 0', c: [[8, 13, .9]] },
  loadbalancer: { d: 'M2 8h4M6 8l7-4.5M6 8h7M6 8l7 4.5M11.5 2.5l1.5 1-1 1.4M11.5 6.8 13 8l-1.5 1.2M12 11.1l1 1.4-1.5 1' },
  waf: { d: 'M8 1.5 13.5 4v4c0 3.2-2.4 5.6-5.5 6.5C4.9 13.6 2.5 11.2 2.5 8V4zM5.5 8l1.8 1.8L10.8 6.3' },
  proxy: { d: 'M5 3h6v10H5zM1.5 8h12M11.5 6l2 2-2 2' },
  cloudgw: { d: 'M4.5 11.5h7.5a2.5 2.5 0 0 0 .3-5A4 4 0 0 0 4.6 5.2 3.2 3.2 0 0 0 4.5 11.5zM8 8v6M6 12h4' },
  internetgw: { d: 'M7 2a5 5 0 1 0 0 10A5 5 0 1 0 7 2zM2 7h10M7 2c-1.6 1.6-1.6 8.4 0 10M7 2c1.6 1.6 1.6 8.4 0 10M11 12.5h4M13.5 11l1.5 1.5-1.5 1.5' },
  // kinds of network
  internet: { d: 'M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2zM2 8h12M8 2c-2 2-2 10 0 12M8 2c2 2 2 10 0 12' },
  partner: { d: 'M1.5 5h4.5v6H1.5zM10 5h4.5v6H10zM6 8h4M8.6 6.6 10 8l-1.4 1.4' },
  wired: { d: 'M3 4h10v5H3zM5 9v3M8 9v3M11 9v3M3.5 12.5h9' },
  // other records
  sensor: { d: 'M8 2a6 6 0 1 0 0 12A6 6 0 1 0 8 2zM8 5a3 3 0 1 0 0 6A3 3 0 1 0 8 5z', c: [[8, 8, .9]] },
  principal: { d: 'M8 2.5a2.8 2.8 0 1 0 0 5.6A2.8 2.8 0 1 0 8 2.5zM2.5 14c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5' },
  key: { d: 'M5.5 6a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM8.3 8.2H14.5M12.5 8.2v2.3M14.5 8.2v1.6' }
};
/** the icon for a kind; a vpn network and a vpn gateway share one, and so on */
export const iconFor = (kind: string) => P[kind] ? kind : kind === 'wired' ? 'wired' : 'server';
export const hasIcon = (kind: string) => !!P[kind];

/** inside an SVG: an icon of size s with its top left at x, y */
export function Glyph({ kind, x, y, s = 16, cls }: { kind: string; x: number; y: number; s?: number; cls?: string }) {
  const g = P[iconFor(kind)];
  return <g className={'gl' + (cls ? ' ' + cls : '')} transform={`translate(${x} ${y}) scale(${s / 16})`} aria-hidden="true">
    <path d={g.d} />{(g.c || []).map((c, i) => <circle key={i} cx={c[0]} cy={c[1]} r={c[2]} className="gld" />)}</g>;
}

/** in HTML: the same icon, inline with the text */
export function Icon({ kind, size = 12, title }: { kind: string; size?: number; title?: string }) {
  const g = P[iconFor(kind)];
  return <svg className="gli" width={size} height={size} viewBox="0 0 16 16" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>{title ? <title>{title}</title> : null}
    <path d={g.d} />{(g.c || []).map((c, i) => <circle key={i} cx={c[0]} cy={c[1]} r={c[2]} className="gld" />)}</svg>;
}

/** every icon with its name, for a legend */
export const ICON_GROUPS: [string, [string, string][]][] = [
  ['Hosts', [['workstation', 'Workstation'], ['server', 'Server'], ['directory', 'Directory'], ['database', 'Database'], ['network', 'Network host'], ['cloud', 'Cloud instance'], ['decoy', 'Decoy'], ['external', 'External party']]],
  ['Devices', [['firewall', 'Firewall'], ['router', 'Router'], ['l3switch', 'Layer 3 switch'], ['switch', 'Switch'], ['vpn', 'VPN gateway'], ['wireless', 'Wireless'], ['loadbalancer', 'Load balancer'], ['waf', 'Web application firewall'],
    ['proxy', 'Proxy'], ['cloudgw', 'Cloud gateway'], ['internetgw', 'Internet gateway']]],
  ['Networks', [['internet', 'Internet'], ['partner', 'Third party'], ['wireless', 'Wireless'], ['vpn', 'Remote access'], ['cloud', 'Cloud'], ['wired', 'Wired']]]];
