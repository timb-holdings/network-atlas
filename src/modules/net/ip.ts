// IPv4 arithmetic for the importers: parse the forms the tools write (a.b.c.d/nn,
// a.b.c.d with a dotted mask, a bare address, a range), normalise to a network, and
// test containment. IPv6 is recognised and passed over with a warning.

export const ipToInt = (s: string): number | null => {
  const m = String(s).trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const p = m.slice(1).map(Number);
  if (p.some(x => x > 255)) return null;
  return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
};
export const intToIp = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
export const maskToPrefix = (mask: string): number | null => {
  const n = ipToInt(mask); if (n == null) return null;
  const v = n >>> 0;
  let p = 0; for (let b = 31; b >= 0; b--) { if (v & (2 ** b)) p++; else break; }
  return ((p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0) === v) ? p : null;
};
const maskOf = (p: number) => p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;

export interface Cidr { base: number; prefix: number; text: string }
/** "10.0.0.0/24", "10.0.0.5", "10.0.0.0 255.255.255.0", "10.0.0.1/24" (an interface address) */
export function parseCidr(s: string): Cidr | null {
  s = String(s || '').trim();
  let m = s.match(/^([\d.]+)\s*\/\s*(\d{1,2})$/);
  let ip: number | null, p: number | null;
  if (m) { ip = ipToInt(m[1]); p = +m[2]; }
  else if ((m = s.match(/^([\d.]+)\s+([\d.]+)$/))) { ip = ipToInt(m[1]); p = maskToPrefix(m[2]); }
  else { ip = ipToInt(s); p = 32; }
  if (ip == null || p == null || p > 32) return null;
  const base = (ip & maskOf(p)) >>> 0;
  return { base, prefix: p, text: intToIp(base) + '/' + p };
}
/** the address an interface holds, as written: keeps the host part */
export const hostOf = (s: string) => { const m = String(s).trim().match(/^([\d.]+)/); return m && ipToInt(m[1]) != null ? m[1] : null; };
export const cidrText = (s: string) => { const c = parseCidr(s); return c ? c.text : null; };
export const contains = (outer: Cidr, inner: Cidr) => outer.prefix <= inner.prefix && ((inner.base & maskOf(outer.prefix)) >>> 0) === outer.base;
export const containsIp = (outer: Cidr, ip: string) => { const n = ipToInt(ip); return n != null && ((n & maskOf(outer.prefix)) >>> 0) === outer.base; };
export const isPrivate = (ip: string) => {
  const n = ipToInt(ip); if (n == null) return false;
  return [['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['100.64.0.0', 10], ['169.254.0.0', 16], ['127.0.0.0', 8]]
    .some(([b, p]) => ((n & maskOf(p as number)) >>> 0) === ipToInt(b as string));
};
export const isV6 = (s: string) => /:/.test(String(s)) && /^[0-9a-f:./]+$/i.test(String(s).trim());
/** "10.0.0.5-10.0.0.9" */
export const parseRange = (s: string) => { const m = String(s).trim().match(/^([\d.]+)\s*-\s*([\d.]+)$/); if (!m) return null; const a = ipToInt(m[1]), b = ipToInt(m[2]); return a == null || b == null ? null : { a, b }; };
