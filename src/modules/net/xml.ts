// A small XML reader for tool exports (Nmap, Nessus, PAN-OS, Junos, pfSense). It runs
// the same in the app and under test, where there is no DOMParser. It keeps elements,
// attributes and text; it ignores comments, processing instructions and DOCTYPEs.

export interface XNode { tag: string; attrs: Record<string, string>; kids: XNode[]; text: string }

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()]);

export function parseXML(src: string): XNode {
  const root: XNode = { tag: '#root', attrs: {}, kids: [], text: '' };
  const stack: XNode[] = [root];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf('<', i);
    const top = stack[stack.length - 1];
    if (lt < 0) { top.text += unescape(src.slice(i)); break; }
    if (lt > i) top.text += unescape(src.slice(i, lt));
    if (src.startsWith('<!--', lt)) { const e = src.indexOf('-->', lt + 4); i = e < 0 ? n : e + 3; continue; }
    if (src.startsWith('<![CDATA[', lt)) { const e = src.indexOf(']]>', lt + 9); top.text += src.slice(lt + 9, e < 0 ? n : e); i = e < 0 ? n : e + 3; continue; }
    if (src.startsWith('<?', lt)) { const e = src.indexOf('?>', lt + 2); i = e < 0 ? n : e + 2; continue; }
    if (src.startsWith('<!', lt)) {
      // a DOCTYPE may hold an internal subset in square brackets
      let j = lt + 2, depth = 0;
      for (; j < n; j++) { const c = src[j]; if (c === '[') depth++; else if (c === ']') depth--; else if (c === '>' && depth <= 0) break; }
      i = j + 1; continue;
    }
    // find the end of the tag, minding quoted attribute values
    let j = lt + 1, q = '';
    for (; j < n; j++) { const c = src[j]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '>') break; }
    const body = src.slice(lt + 1, j);
    i = j + 1;
    if (body[0] === '/') {
      const name = body.slice(1).trim();
      // close back to the matching element; a stray close tag is ignored
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === name) { stack.length = k; break; }
      continue;
    }
    const self = body.endsWith('/');
    const inner = self ? body.slice(0, -1) : body;
    const m = inner.match(/^\s*([^\s/>]+)/);
    if (!m) continue;
    const node: XNode = { tag: m[1], attrs: {}, kids: [], text: '' };
    const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
    let a: RegExpExecArray | null;
    const rest = inner.slice(m[0].length);
    while ((a = re.exec(rest))) node.attrs[a[1]] = unescape(a[3] ?? a[4] ?? '');
    top.kids.push(node);
    if (!self) stack.push(node);
  }
  return root;
}

/** the tag without any namespace prefix */
const local = (t: string) => t.slice(t.indexOf(':') + 1);
export const kids = (n: XNode | null | undefined, tag?: string) => !n ? [] : tag ? n.kids.filter(k => local(k.tag) === tag) : n.kids;
export const kid = (n: XNode | null | undefined, tag: string) => kids(n, tag)[0] || null;
/** follow a path of child tags: "rulebase/security/rules" */
export const at = (n: XNode | null | undefined, path: string): XNode | null => path.split('/').reduce<XNode | null>((x, t) => kid(x, t), n || null);
export const atAll = (n: XNode | null | undefined, path: string): XNode[] => {
  const parts = path.split('/');
  let cur: XNode[] = n ? [n] : [];
  parts.forEach(t => { cur = cur.flatMap(x => kids(x, t)); });
  return cur;
};
/** the trimmed text of a child, or of the node itself */
export const txt = (n: XNode | null | undefined, tag?: string) => { const x = tag ? kid(n, tag) : n; return x ? x.text.trim() : ''; };
/** every element with this tag anywhere below n */
export function deep(n: XNode | null | undefined, tag: string, out: XNode[] = []): XNode[] {
  if (!n) return out;
  n.kids.forEach(k => { if (local(k.tag) === tag) out.push(k); deep(k, tag, out); });
  return out;
}
/** <member> lists as PAN-OS and pfSense write them, or a single text value */
export const members = (n: XNode | null | undefined) => { const m = kids(n, 'member'); return m.length ? m.map(x => x.text.trim()).filter(Boolean) : n && n.text.trim() ? [n.text.trim()] : []; };
