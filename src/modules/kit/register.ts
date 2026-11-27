// What every register engine shares: reading forms, writing and reading CSV, reading a JSON
// list, and keeping scripts out of exported reports. One copy here, so a fix lands once.

/** a CSV cell, quoted when it must be, and with a leading = + - @ tab or return (a spreadsheet
 *  formula) defused with an apostrophe, unless the cell is just a signed number */
export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+(\.\d+)?$/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/** rows as CSV with a byte order mark, so Excel reads UTF-8 */
export function toCSV(rows: unknown[][]): string {
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** RFC 4180 CSV, with a byte order mark or none, and semicolon or tab separated when that is
 *  what the header uses; the apostrophe that defused a formula on export comes off again */
export function parseCSV(text: string): string[][] {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/)[0] || '', count = (c: string) => first.split(c).length - 1;
  const sep = count('\t') > count(',') ? '\t' : count(';') > count(',') ? ';' : ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (q) throw new Error('A quoted field is not closed.');
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== '')).map(r => r.map(c => c.replace(/^'(?=[=+\-@\t\r])/, '')));
}

/** a JSON list of records as a grid, its keys as the header */
export function jsonGrid(text: string): string[][] {
  const l = JSON.parse(text);
  if (!Array.isArray(l)) throw new Error('A JSON import is a list of records.');
  const keys = Array.from(new Set(l.flatMap((o: unknown) => o && typeof o === 'object' ? Object.keys(o as object) : [])));
  return [keys, ...l.map((o: Record<string, unknown> | null) => keys.map(k => { const v = o?.[k]; return Array.isArray(v) ? v.join('; ') : v == null ? '' : String(v); }))];
}

/** a form's values: text as typed, data-bool checkboxes as true or false, other checkboxes as the list ticked */
export function formVals(form: HTMLElement): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  form.querySelectorAll<HTMLInputElement>('input,select,textarea').forEach(el => {
    if (!el.name || el.name === '_q') return;
    if (el.type === 'checkbox' && el.getAttribute('data-bool')) { o[el.name] = el.checked; return; }
    if (el.type === 'checkbox') { const l = (o[el.name] as string[]) || []; if (el.checked) l.push(el.value); o[el.name] = l; return; }
    o[el.name] = el.value;
  });
  return o;
}

/** an exported report may not run scripts, wherever it is opened */
export const REPORT_CSP = '<meta http-equiv="Content-Security-Policy" content="script-src \'none\'">';
export function noScripts(html: string): string {
  // only our own tag counts as already guarded: client text that mentions a policy must not switch the guard off
  if (html.includes(REPORT_CSP)) return html;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head([^>]*)>/i, '<head$1>\n' + REPORT_CSP) : REPORT_CSP + '\n' + html;
}
