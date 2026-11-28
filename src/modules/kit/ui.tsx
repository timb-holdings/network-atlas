// The atlases' small renderers (atlas-kit/web/20-ui.js, and app-atlas web/js/02-shell.js, 04-dossier.js and
// 07-analysis.js), as React components. Each one draws the same markup, with the
// same classes, as the function it is named after.
import type { ClientRef } from '../../types';
import { createContext, useContext, type MouseEvent, type ReactNode } from 'react';
/* eslint-disable @typescript-eslint/no-explicit-any */
/** what the shell needs from every atlas engine; module sheets reach the rest by name */
export interface AtlasCore {
  /** view state: sheet, find text, filters, the pending revision note */
  st: { view: string; q?: string; revnote?: string; [k: string]: any };
  /** the register being edited, and the one last saved */
  DB: { meta: { org?: string; title?: string; preparedBy?: string; revision?: number; updated?: string; [k: string]: any }; [k: string]: any };
  BASE: any;
  isDirty(): boolean;
  /** drop cached analysis after an edit */
  bust(): void;
  diffLines(a: unknown, b: unknown): unknown[];
  clone<T>(x: T): T;
  plural(n: number, word: string): string;
  fmtD(d: string, ...rest: any[]): string;
  /** field lists by record kind, where the module has a generic form */
  FIELDS?: Record<string, unknown>;
  [k: string]: any;
}

/** why a parsed file is not this atlas's register, or null when it is: it must be an object holding at
 *  least one of the lists the register on screen holds, so an unrelated file cannot empty the atlas */
export function notThisRegister(current: Record<string, any>, o: unknown, name?: string): string | null {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return 'This file holds no register: it is not a JSON object. Nothing applied.';
  const lists = Object.keys(current).filter(k => Array.isArray(current[k]) && !['history', 'acceptances'].includes(k));
  if (lists.length && !lists.some(k => Array.isArray((o as Record<string, unknown>)[k]))) return 'This is not ' + (name ? (/^[AEIO]/.test(name) ? 'an ' : 'a ') + name + ' register' : 'a register for this atlas') + ': it has none of ' + lists.slice(0, 5).join(', ') + (lists.length > 5 ? ' and the rest' : '') + '. Nothing applied.';
  return null;
}

const CORE_FNS = ['isDirty', 'bust', 'diffLines', 'clone', 'plural', 'fmtD'] as const;
/** check an engine meets the shell's contract, so a module that drifts fails on opening with a plain message */
export function asCore(x: unknown, id: string): AtlasCore {
  const a = x as Record<string, unknown> | null;
  const missing: string[] = [];
  if (!a || typeof a !== 'object') throw new Error(`the ${id} engine did not load`);
  for (const k of CORE_FNS) if (typeof a[k] !== 'function') missing.push(k + '()');
  for (const k of ['st', 'DB'] as const) if (!a[k] || typeof a[k] !== 'object') missing.push(k);
  if (a.DB && typeof (a.DB as Record<string, unknown>).meta !== 'object') missing.push('DB.meta');
  if (!('BASE' in a)) missing.push('BASE');
  if (missing.length) throw new Error(`the ${id} engine lacks ${missing.join(', ')}`);
  return a as AtlasCore;
}
type AppAtlas = Record<string, any>;

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Any = any;

/** a single-page web build: no assistant, no cross-client sheet, revisions kept in the browser */
export const WEB: boolean = typeof __ATLAS_WEB__ !== 'undefined' && __ATLAS_WEB__;

export interface Ctx {
  A: AppAtlas;
  st: Any;
  /** view state changed (filters, sort, sheet): draw again */
  redraw(): void;
  /** the register changed: work everything out again, draw, and hand it to the client */
  changed(): void;
  select(id: string | null): void;
  go(view: string): void;
  /** add (id null) or edit a record; pre fills a field of a new one, such as its vendor */
  openForm(kind: string, id: string | null, pre?: string): void;
  accept(key: string): void;
  revoke(key: string): void;
  /** run a failure scenario on Sheet 03 */
  fail(key: string): void;
  flash(text: string, kind?: 'err' | 'ok'): void;
  /** the client revision the module is drawing */
  rev: number;
  desktop: boolean;
  /** drawing for the printed report: nothing interactive */
  print?: boolean;
  /** save the client as a new revision */
  save(note: string): void;
  /** the client's revisions, newest first, when loaded */
  history: Any[] | null;
  /** load a revision as unsaved changes */
  restore(rev: number): void;
  /** open the CSV import dialog, or the export dialog */
  importCSV(): void;
  exportDialog(vendor?: string): void;
  /** module extras, such as the Third-Party Atlas's vendor file */
  x: Record<string, Any>;
  /** files: the desktop's own dialogs, or the browser's download */
  saveFile(name: string, text: string, opts?: { html?: boolean; pdf?: boolean; b64?: boolean }): Promise<string>;
  openText(title: string, pattern: string): Promise<string | null>;
  /** the spine record an Application Atlas ID maps to */
  spine(id: string): string | null;
  openSpine(entityId: string): void;
  /** the open client, and opening another one on this module (the AI atlas's portfolio) */
  clientRef?: ClientRef | null;
  openClient?(ref: ClientRef): void;
}

export const AA = createContext<Ctx | null>(null);
export function useAA(): Ctx {
  const c = useContext(AA);
  if (!c) throw new Error('Application Atlas sheet drawn outside its module');
  return c;
}

const stop = (e: MouseEvent) => e.stopPropagation();

export function TierChip({ t, inh }: { t: string | null | undefined; inh?: boolean }) {
  const { A } = useAA();
  const k = A.TIER_ORDER.indexOf(t) >= 0 ? (t as string) : 'X';
  return <span className={'tb-chip t-' + k + (inh ? ' inh' : '')} aria-hidden="true">{k === 'X' ? '?' : k.slice(1)}</span>;
}
export function TierLabel({ t }: { t: string | null | undefined }) {
  const { A } = useAA();
  const T = t ? A.tierOf(t) : null;
  return <span className="tierlab"><TierChip t={t} />{T ? t + ' ' + T.name : 'Not set'}</span>;
}
export function SevTag({ s }: { s: string }) {
  return <span className={'sev sev-' + s}>{String(s).toUpperCase()}</span>;
}
export function Lnk({ id, text }: { id: string; text?: ReactNode }) {
  const { select } = useAA();
  return <a className="lnk" data-sel={id} onClick={e => { e.preventDefault(); e.stopPropagation(); select(id); }}>{text == null ? id : text}</a>;
}
export function LnkL({ id }: { id: string }) {
  const { A } = useAA();
  return <Lnk id={id} text={A.label(id)} />;
}
/** a link to another sheet (the original's href="#deps") */
export function Go({ view, children }: { view: string; children: ReactNode }) {
  const { go } = useAA();
  return <a className="lnk" href={'#' + view} onClick={e => { e.preventDefault(); e.stopPropagation(); go(view); }}>{children}</a>;
}
export function StateTag({ s }: { s: string }) {
  const cls = ({ Unsupported: 'bad', Expired: 'bad', Ending: 'warnc', Expiring: 'warnc', Unknown: 'mono-muted', 'N/A': 'mono-muted' } as Record<string, string>)[s] || 'good';
  return <span className={cls}>{s}</span>;
}
export function Fig({ n, title, cap }: { n: string; title: string; cap?: ReactNode }) {
  return <><h2><b>FIG. {n}</b>{title}</h2>{cap ? <p className="cap">{cap}</p> : null}</>;
}
export function Tab({ n, title, cap }: { n: string; title: string; cap?: ReactNode }) {
  return <><h2><b>TABLE {n}</b>{title}</h2>{cap ? <p className="cap">{cap}</p> : null}</>;
}
export function SheetHead({ n, title, lede }: { n: string; title: string; lede?: ReactNode }) {
  return <div className="sheethd"><div className="sn">SHEET {n}</div><h1>{title}</h1>{lede ? <p>{lede}</p> : null}</div>;
}
/** [label, number, bad, note] */
export type TileSpec = [string, ReactNode, boolean, ReactNode?];
export function Tiles({ list }: { list: TileSpec[] }) {
  return <div className="tiles">{list.map((t, i) => (
    <div key={i} className={'tile' + (t[2] ? ' bad' : '')}><div className="lbl">{t[0]}</div><div className="num">{t[1]}</div>{t[3] ? <div className="mono-muted">{t[3]}</div> : null}</div>))}</div>;
}
export function Bar({ pct, cls, tip }: { pct: number; cls?: string; tip?: string }) {
  pct = Math.max(0, Math.min(100, pct));
  return <div className={'ib' + (cls ? ' ' + cls : '')} data-tip={tip || undefined}><i style={{ width: pct + '%' }} /></div>;
}
export function CellBar({ pct, cls, extra, children }: { pct: number; cls?: string; extra?: string; children: ReactNode }) {
  return <div className={'cellbar' + (extra ? ' ' + extra : '')}><Bar pct={pct} cls={cls} /><span>{children}</span></div>;
}

/** [key, label, class, sort value, cell] */
export type Col<R = Any> = [string, string, string, (r: R) => Any, (r: R) => ReactNode];
export interface RowAttrs { id?: string | null; cls?: string }
export function SortTable({ k, cols, rows, rowAttrs, def }: { k: string; cols: Col[]; rows: Any[]; rowAttrs?: ((r: Any) => RowAttrs) | null; def?: { k: string; d: number } }) {
  const { st, redraw, select, print } = useAA();
  const dflt = def || { k: cols[0][0], d: 1 };
  const s = st.sort[k] || dflt;
  const c = cols.find(x => x[0] === s.k) || cols[0];
  const sorted = rows.slice().sort((a, b) => {
    let x = c[3](a), y = c[3](b);
    if (x == null) x = ''; if (y == null) y = '';
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * s.d;
    return String(x).localeCompare(String(y), 'en', { numeric: true }) * s.d;
  });
  const sortBy = (key: string) => { const cur = st.sort[k] || dflt; st.sort[k] = { k: key, d: cur.k === key ? -(cur.d || 1) : 1 }; redraw(); };
  return (
    <table className="t" data-sort={k}>
      <thead><tr>{cols.map(x => (
        <th key={x[0]} className={'sort' + (x[2] ? ' ' + x[2] : '')} data-k={x[0]} tabIndex={print ? undefined : 0}
          aria-sort={s.k === x[0] ? (s.d > 0 ? 'ascending' : 'descending') : 'none'}
          onClick={() => sortBy(x[0])} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sortBy(x[0]); } }}>
          {x[1]}{s.k === x[0] ? <> <span className="ar">{s.d > 0 ? '▲' : '▼'}</span></> : null}
        </th>))}</tr></thead>
      <tbody>
        {sorted.map((r, i) => {
          const at = rowAttrs ? rowAttrs(r) : {};
          return (
            <tr key={(at.id || '') + ':' + i} className={'row' + (at.cls ? ' ' + at.cls : '') + (at.id && at.id === st.sel ? ' sel' : '')}
              data-sel={at.id || undefined} tabIndex={at.id && !print ? 0 : undefined} onClick={at.id ? () => select(at.id as string) : undefined}>
              {cols.map(x => <td key={x[0]} className={x[2] || undefined}>{x[4](r)}</td>)}
            </tr>);
        })}
        {sorted.length ? null : <tr><td colSpan={cols.length} className="mono-muted">Nothing to show.</td></tr>}
      </tbody>
    </table>);
}

/* dossier pieces (04-dossier.js) */
export function Pill({ children, cls }: { children: ReactNode; cls?: string }) {
  return <span className={'pill' + (cls ? ' ' + cls : '')}>{children}</span>;
}
export function Kv({ rows }: { rows: ([string, ReactNode] | null | false | undefined)[] }) {
  const keep = rows.filter((r): r is [string, ReactNode] => !!r && r[1] !== undefined && r[1] !== null && r[1] !== '' && r[1] !== false);
  return <dl className="kv">{keep.map(r => <Frag key={r[0]}><dt>{r[0]}</dt><dd>{r[1]}</dd></Frag>)}</dl>;
}
function Frag({ children }: { children: ReactNode }) { return <>{children}</>; }
export function Sec({ title, n, children }: { title: string; n?: string; children: ReactNode }) {
  if (!children) return null;
  return <section><h4>{n ? <i>{n}</i> : null}{title}</h4>{children}</section>;
}
export function IdList({ ids, empty }: { ids: string[]; empty?: string }) {
  const { A } = useAA();
  if (!ids.length) return <p className="mono-muted">{empty || 'None'}</p>;
  return <div className="lst">{ids.map(i => {
    const o = A.anyObj(i), k = A.kindOf(i), t = k === 'app' ? o.criticality : A.inherited(i);
    return <div className="li" key={i}>{k === 'app' || k === 'svc' || k === 'asset' ? <TierChip t={t} inh={k !== 'app'} /> : null} <Lnk id={i} /> <span>{o ? o.name : ''}</span></div>;
  })}</div>;
}
export const NotAssigned = () => <span className="bad">Not assigned</span>;

/* analysis pieces (07-analysis.js) */
export function Chips({ ids, max = 8 }: { ids: string[]; max?: number }) {
  const { A, select } = useAA();
  return <span className="chips">{ids.slice(0, max).map(i => {
    const o = A.anyObj(i), t = A.kindOf(i) === 'app' ? o.criticality : A.inherited(i);
    return <span className="chip" key={i} data-sel={i} data-tip={A.esc(A.label(i))} onClick={e => { e.stopPropagation(); select(i); }}>
      <TierChip t={t} inh={A.kindOf(i) !== 'app'} /><span className="nm">{i}</span></span>;
  })}{ids.length > max ? <> <span className="mono-muted">+{ids.length - max}</span></> : null}</span>;
}
export function CompName({ id }: { id: string }) {
  const { A } = useAA();
  const o = A.obj(id), n = A.node(id);
  return <><b>{o.name}</b><div className="mono-muted">{n.kind === 'svc' ? o.category + ' service' : o.class}</div></>;
}
/** the muted ID before a name, as the original's '<span class="mono-muted">ID</span> ' */
export function Mid({ id }: { id: string }) { return <><span className="mono-muted">{id}</span>{' '}</>; }

/** a small button that does not also select the row it sits in */
export function Btn({ children, cls, onClick, tip, disabled, type }: { children: ReactNode; cls?: string; onClick?: () => void; tip?: string; disabled?: boolean; type?: 'button' | 'submit' }) {
  return <button className={'btn' + (cls ? ' ' + cls : '')} type={type || 'button'} data-tip={tip} disabled={disabled}
    onClick={onClick ? e => { stop(e); onClick(); } : undefined}>{children}</button>;
}

/** an acceptance line under a finding (accLine) */
export function AccLine({ f }: { f: Any }) {
  const { A, accept, revoke } = useAA();
  if (f.acc) return (
    <div className={'evl ' + (f.accLive ? 'good' : 'bad')}>
      {f.accLive ? 'Accepted' : 'Acceptance lapsed'} by {f.acc.owner}{f.acc.expires ? (f.accLive ? ' until ' : ' on ') + A.fmtD(f.acc.expires) : ''}: {f.acc.reason}{' '}
      <Btn cls="sm" onClick={() => accept(f.key)}>{f.accLive ? 'Edit' : 'Renew'}</Btn> <Btn cls="sm" onClick={() => revoke(f.key)}>Revoke</Btn>
    </div>);
  return <div><Btn cls="sm" onClick={() => accept(f.key)}>Accept risk</Btn></div>;
}
