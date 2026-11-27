// Form controls the atlases share (atlas-kit/web/20-ui.js and each atlas's 05-forms.js):
// an open list with suggestions, a long reference list with a box that narrows it,
// and a set of checks with a filter.
import { useRef, useState } from 'react';
import { Fld, Sel } from '../app/Forms';
import { useAA, type Any } from './ui';

export function Combo({ kind, k, opts, val }: { kind: string; k: string; opts: Any[]; val: Any }) {
  const { A } = useAA();
  const base = opts.map(o => Array.isArray(o) ? o[0] : o).filter(Boolean), all = A.uniq(base.concat(A.usedValues(kind, k)));
  const id = 'dl-' + kind + '-' + k;
  return <><input name={k} list={id} defaultValue={val == null ? '' : val} autoComplete="off" />
    <datalist id={id}>{all.map((v: string) => <option key={v} value={v}>{base.length && base.indexOf(v) < 0 ? 'custom' : ''}</option>)}</datalist></>;
}

/** a long reference list gets a box that narrows it */
export function RefSel({ name, opts, val, label, hint, wide }: { name: string; opts: Any[]; val: Any; label: string; hint?: string; wide?: number }) {
  const [q, setQ] = useState('');
  const sel = useRef<HTMLSelectElement>(null);
  if (opts.length <= 15) return <Fld label={label} hint={hint} wide={wide}><Sel name={name} opts={opts} val={val} /></Fld>;
  const narrow = (t: string) => {
    setQ(t);
    const s0 = sel.current; if (!s0) return; t = t.toLowerCase();
    let first: HTMLOptionElement | null = null;
    Array.from(s0.options).forEach(o => { const hit = !o.value || o.textContent!.toLowerCase().indexOf(t) >= 0; o.hidden = !hit; if (hit && o.value && !first) first = o; });
    if (t && first && s0.selectedOptions[0] && s0.selectedOptions[0].hidden) s0.value = (first as HTMLOptionElement).value;
  };
  return (
    <div className={'fl' + (wide === 2 ? ' w2' : wide === 4 ? ' wide' : '')}><span>{label}{hint ? <> <em>{hint}</em></> : null}</span>
      <input type="search" className="rq" data-for={name} placeholder="Type to narrow the list" aria-label={'Filter ' + label} value={q} onChange={e => narrow(e.target.value)} />
      <select name={name} ref={sel} defaultValue={val == null ? '' : String(val)}>{opts.map((o, i) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return <option key={i} value={v}>{l === '' ? '(none)' : l}</option>; })}</select>
    </div>);
}

/** checks, with a filter when the list is long; labels may carry a little markup (<em>) */
export function Multi({ name, label, items, cur, none }: { name: string; label: string; items: Any[]; cur: string[]; none?: string }) {
  const [q, setQ] = useState('');
  const text = (h: string) => h.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const parts = (h: string) => { const m = h.match(/^(.*?)(?: <em>(.*)<\/em>)?$/); return m ? [text(m[1]), m[2] ? text(m[2]) : null] : [text(h), null]; };
  return (
    <div className="fl wide"><span>{label} <em>{cur.length} selected</em></span>
      {items.length > 12 ? <input name="_q" type="search" placeholder="Filter the list" className="mq" value={q} onChange={e => setQ(e.target.value)} /> : null}
      {!items.length && none ? <p className="mono-muted">{none}</p> : <div className="cks">{items.map(it => { const [a, b] = parts(it[1]); const show = !q || (a + ' ' + (b || '')).toLowerCase().indexOf(q.toLowerCase()) >= 0;
        return <label key={it[0]} className="ck" style={{ display: show ? '' : 'none' }}><input type="checkbox" name={name} value={it[0]} defaultChecked={cur.indexOf(it[0]) >= 0} /> <span>{a}{b != null ? <> <em>{b}</em></> : null}</span></label>; })}</div>}
    </div>);
}

