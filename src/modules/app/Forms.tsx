// Entry forms (web/js/05-forms.js) and the accept-risk form (04-dossier.js), in React.
// One field spec per kind, the atlas's own FIELDS, drives add, edit and validation.
import { useRef, useState, type ReactNode } from 'react';
import { useAA, type Any } from './ui';

export function Fld({ label, hint, wide, children }: { label: string; hint?: string; wide?: number | boolean; children: ReactNode }) {
  return <label className={'fl' + (wide === 4 || wide === true ? ' wide' : wide === 3 ? ' w3' : wide === 2 ? ' w2' : '')}><span>{label}{hint ? <> <em>{hint}</em></> : null}</span>{children}</label>;
}
export function Sel({ name, opts, val, className }: { name: string; opts: Any[]; val: Any; className?: string }) {
  return <select name={name} className={className} defaultValue={val == null ? '' : String(val)}>{opts.map((o, i) => {
    const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
    return <option key={i} value={v}>{l === '' ? '(none)' : l}</option>;
  })}</select>;
}
/** an open list: suggestions from the built-in values and whatever the register already uses, but any value can be typed */
function Combo({ kind, k, opts, val }: { kind: string; k: string; opts: Any[]; val: Any }) {
  const { A } = useAA();
  const base = opts.map(o => Array.isArray(o) ? o[0] : o).filter(Boolean), all = A.uniq(base.concat(A.usedValues(kind, k)));
  const id = 'dl-' + kind + '-' + k;
  return <><input name={k} list={id} defaultValue={val == null ? '' : val} autoComplete="off" />
    <datalist id={id}>{all.map((v: string) => <option key={v} value={v}>{base.indexOf(v) < 0 ? 'custom' : ''}</option>)}</datalist></>;
}

export function Modal({ children, sm }: { children: ReactNode; sm?: boolean }) {
  return <div id="modal" className="modal"><div className={'mbox' + (sm ? ' sm' : '')}>{children}</div></div>;
}

/** openForm and submitForm */
export function RecordForm({ kind, id, close }: { kind: string; id: string | null; close(): void }) {
  const { A, st, changed } = useAA();
  const form = useRef<HTMLFormElement>(null);
  const [err, setErr] = useState('');
  const [armed, setArmed] = useState(false);
  const [dq, setDq] = useState('');
  const { DB } = A;
  const list = DB[A.KIND_LIST[kind]], o = id ? A.byId(list, id) : null, isNew = !o;
  const [v] = useState(() => o ? A.clone(o) : Object.assign({ id: A.nextId(list, A.KIND_PREFIX[kind][0], A.KIND_PREFIX[kind][1]), deps: [] }, A.NEW_DEFAULTS[kind]));
  const name = A.KIND_NAME[kind];

  const del = () => {
    const refs = A.referencesTo(id);
    if (!armed) {
      setArmed(true);
      setErr(refs.length ? 'Also removes it from ' + A.plural(refs.length, 'record') + ' that point to it: ' + refs.slice(0, 8).join(', ') + (refs.length > 8 ? '…' : '') + '.' : 'Removes it from the register. You can discard before saving.');
      return;
    }
    A.removeRecord(kind, id); close(); if (st.sel === id) st.sel = null; changed();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fv = A.formVals(form.current), errs: string[] = [];
    const nid = o ? o.id : A.normId(fv.id);
    if (!nid) errs.push('ID is required.');
    else if (!o && !A.ID_RE.test(nid)) errs.push('IDs use letters, digits, dots, hyphens and underscores, for example AS-101.');
    if (!o && nid && (A.node(nid) || A.vendor(nid) || A.contract(nid))) errs.push('ID ' + nid + ' is already in use.');
    if (!(fv.name || '').trim()) errs.push('Name is required.');
    const rec = o ? A.clone(o) : {};
    A.FIELDS[kind].forEach((f: Any) => {
      const k = f[0], t = f[2], x = f[3] || {}; if (k === 'id') return;
      const val = fv[k];
      if (t === 'num') {
        if (val === '' || val == null) rec[k] = (k === 'monthlyCost' || k === 'users' || k === 'count' || k === 'annualCost' || k === 'noticeDays') ? 0 : null;
        else if (isNaN(+val)) errs.push(f[1] + ' must be a number.'); else if (+val < 0) errs.push(f[1] + ' cannot be negative.'); else rec[k] = +val;
      } else if (t === 'bool') rec[k] = !!val;
      else if (t === 'deps') rec[k] = val || [];
      else if (t === 'combo') { const cv = (val == null ? '' : String(val)).trim(); rec[k] = cv ? A.canon(cv, x.opts) : ((A.NEW_DEFAULTS[kind] || {})[k] || ''); }
      else rec[k] = (val == null ? '' : String(val)).trim();
    });
    if (kind === 'asset' && rec.seats != null && rec.seatsUsed != null && rec.seatsUsed > rec.seats) errs.push('Seats used is more than seats.');
    if (kind === 'contract' && rec.start && rec.end && rec.end < rec.start) errs.push('End is before start.');
    if (errs.length) { setErr(errs.join(' ')); return; }
    rec.id = nid;
    if (o) { const i = list.indexOf(A.byId(list, o.id)); list[i] = rec; } else list.push(rec);
    close(); A.DB = A.normalise(A.DB); st.sel = nid; changed();
  };

  const fields = A.FIELDS[kind].map((f: Any) => {
    const k = f[0], lab = f[1], t = f[2], x = f[3] || {}, val = v[k];
    if (t === 'id') return <Fld key={k} label={lab} hint={isNew ? 'upper case; fixed once added' : ''}>
      <input name="id" type="text" defaultValue={val == null ? '' : val} readOnly={!isNew} autoCapitalize={isNew ? 'characters' : undefined} spellCheck={isNew ? false : undefined} /></Fld>;
    if (t === 'text') return <Fld key={k} label={lab} wide={x.wide} hint={x.hint}><input name={k} type="text" defaultValue={val == null ? '' : val} required={!!x.req} autoFocus={k === 'name'} /></Fld>;
    if (t === 'num') return <Fld key={k} label={lab} wide={x.wide} hint={x.hint}><input name={k} type="number" step="any" defaultValue={val == null ? '' : val} /></Fld>;
    if (t === 'date') return <Fld key={k} label={lab} wide={x.wide} hint={x.hint}><input name={k} type="date" defaultValue={val == null ? '' : val} /></Fld>;
    if (t === 'sel') return <Fld key={k} label={lab} wide={x.wide} hint={x.hint}><Sel name={k} opts={x.opts} val={val} /></Fld>;
    if (t === 'combo') return <Fld key={k} label={lab} wide={x.wide} hint={x.hint || (A.SEM[k] ? 'or type your own' : 'pick or type')}><Combo kind={kind} k={k} opts={x.opts} val={val} /></Fld>;
    if (t === 'ref') return <Fld key={k} label={lab} wide={x.wide} hint={x.hint}><Sel name={k} opts={x.opts()} val={val} /></Fld>;
    if (t === 'bool') return <label key={k} className="fl"><span>{lab}{x.hint ? <> <em>{x.hint}</em></> : null}</span><span className="ck"><input type="checkbox" data-bool="1" name={k} defaultChecked={!!val} /> Yes</span></label>;
    if (t === 'area') return <Fld key={k} label={lab} wide={x.wide} hint={x.hint}><textarea name={k} rows={2} defaultValue={val || ''} /></Fld>;
    if (t === 'deps') {
      const ch = A.depChoices(kind, o ? o.id : null), cur: string[] = v.deps || [];
      return (
        <div key={k} className="fl wide"><span>{lab} <em>{cur.length} selected; things that already rely on this one are left out, so no loop can form</em></span>
          <input name="_q" type="search" placeholder="Filter the list" id="depq" value={dq} onChange={e => setDq(e.target.value)} />
          <div className="cks deps">{ch.map((c: Any) => {
            const ob = A.obj(c[0]), text = c[0] + ' ' + ob.name + ' ' + c[1];
            return <label key={c[0]} className="ck" data-g={c[1]} style={{ display: !dq || text.toLowerCase().indexOf(dq.toLowerCase()) >= 0 ? '' : 'none' }}>
              <input type="checkbox" name="deps" value={c[0]} defaultChecked={cur.indexOf(c[0]) >= 0} /> <span>{c[0]} {ob.name} <em>{c[1]}</em></span></label>;
          })}</div>
        </div>);
    }
    return null;
  });

  return (
    <Modal>
      <div className="mhd"><span className="sn">{(isNew ? 'NEW ' : 'EDIT ') + name.toUpperCase()}</span><h3>{isNew ? 'Add ' + name.toLowerCase() : v.id + ' ' + v.name}</h3></div>
      <form id="frm" autoComplete="off" ref={form} onSubmit={submit}>
        <div className="fg">{fields}</div>
        <div className="ferr" id="ferr">{err}</div>
        <div className="macts">
          {isNew ? null : <button className="btn danger" type="button" id="fdel" onClick={del}>{armed ? 'Confirm delete' : 'Delete'}</button>}
          <span className="tabsp" />
          <button className="btn" type="button" id="fcan" onClick={close}>Cancel</button>
          <button className="btn pri" type="submit">{isNew ? 'Add' : 'Apply'}</button>
        </div>
      </form>
    </Modal>);
}

/** acceptForm: who accepted it, why, and until when */
export function AcceptForm({ fkey, close }: { fkey: string; close(): void }) {
  const { A, changed } = useAA();
  const form = useRef<HTMLFormElement>(null);
  const [err, setErr] = useState('');
  const f = A.findings().filter((x: Any) => x.key === fkey)[0];
  if (!f) return null;
  const a = f.acc || {}, d = new Date(A.TODAY); d.setMonth(d.getMonth() + 6);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = A.formVals(form.current), errs: string[] = [];
    if (!(v.owner || '').trim()) errs.push('Say who accepts it.'); if (!(v.reason || '').trim()) errs.push('Give a reason.'); if (!v.expires) errs.push('Set a review date.');
    else if (v.expires < A.isoToday()) errs.push('The review date is in the past.'); else if (A.daysTo(v.expires) > 731) errs.push('Review it within two years.');
    if (errs.length) { setErr(errs.join(' ')); return; }
    A.DB.acceptances = (A.DB.acceptances || []).filter((x: Any) => x.key !== fkey)
      .concat([{ key: fkey, id: f.id || '', title: f.title, sev: f.sev, owner: v.owner.trim(), reason: v.reason.trim(), expires: v.expires, date: A.isoToday() }]);
    close(); changed();
  };
  return (
    <Modal sm>
      <div className="mhd"><span className="sn">ACCEPT RISK</span><h3>{f.title}</h3></div>
      <p className="mono-muted">{(f.id ? A.label(f.id) + '. ' : '') + f.detail}</p>
      <form id="accf" ref={form} onSubmit={submit}>
        <div className="fg">
          <Fld label="Accepted by" wide={4} hint="the person who owns the risk"><input name="owner" type="text" defaultValue={a.owner || ''} required autoFocus /></Fld>
          <Fld label="Reason" wide={4} hint="why it is acceptable, and any compensating control"><textarea name="reason" rows={3} required defaultValue={a.reason || ''} /></Fld>
          <Fld label="Review by" wide={2} hint="it comes back as open on this date"><input name="expires" type="date" defaultValue={a.expires || A.iso(d)} required /></Fld>
        </div>
        <div className="ferr" id="ferr">{err}</div>
        <div className="macts"><span className="tabsp" /><button className="btn" type="button" id="acCan" onClick={close}>Cancel</button><button className="btn pri" type="submit">Accept</button></div>
      </form>
    </Modal>);
}
