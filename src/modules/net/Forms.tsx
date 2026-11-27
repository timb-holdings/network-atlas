// The Network Atlas's add and edit forms, one for every kind, drawn from the engine's
// field list. A rename reaches every record that points at the old ID; a delete takes
// the references with it.
import { useRef, useState } from 'react';
import { Fld, Modal, Sel } from '../app/Forms';
import { Multi, RefSel } from '../kit/forms';
import { useAA, type Any } from './ui';
export { AcceptForm } from '../app/Forms';

const REQUIRED: Record<string, string[]> = { host: ['name', 'subnet'], subnet: ['name'], vlan: ['name'], rule: ['action'], trust: ['from', 'to'], principal: ['name'], holding: ['principal', 'host'],
  session: ['name'], sensor: ['name'], placement: ['name'], site: ['name'], link: ['from', 'to'], foothold: ['name', 'host'], objective: ['name', 'host'],
  device: ['name', 'kind'], flow: ['name', 'from', 'to'], persona: ['name'], decoyset: ['name'] };

export function RecordForm({ kind, id, pre, close }: { kind: string; id: string | null; pre?: string; close(): void }) {
  const { A, changed, select } = useAA();
  const form = useRef<HTMLFormElement>(null);
  const [err, setErr] = useState('');
  const [armed, setArmed] = useState(false);
  const old = id ? A.obj(id) : null;
  const fs = A.FIELDS[kind] || [];
  const o: Any = old ? A.clone(old) : { id: A.nextId(kind) };
  if (!old && pre) { const f = fs.find((x: Any) => x[2] === 'ref'); if (f) o[f[0]] = pre; }
  if (!old && kind === 'rule') Object.assign(o, { action: 'allow', source: 'any', dest: 'any', port: '*', protocol: 'TCP' });
  if (!old && kind === 'host') o.kind = 'server';
  if (!old && kind === 'subnet') Object.assign(o, { trust: 'server', kind: 'wired' });
  if (!old && kind === 'device') Object.assign(o, { kind: 'firewall', nsc: true });
  if (!old && kind === 'persona') Object.assign(o, { tooling: 'commodity', opsec: 0.3, patience: 15, greed: 0.5, decoyAware: 0.2, harvest: 0.9 });
  if (!old && kind === 'flow') Object.assign(o, { scoped: true, encrypted: true, service: 'HTTPS' });
  const opts = (k: string) => A.DB[A.listOf(k)].map((x: Any) => [x.id, x.id + ' ' + (x.name || A.label(x.id))]);
  const anyOpts = () => [['any', 'Any']].concat(['vlan', 'subnet', 'site', 'host'].flatMap(k => A.DB[A.listOf(k)].map((x: Any) => [x.id, A.KIND_NAME[k][0] + ': ' + x.id + ' ' + (x.name || '')])));
  const field = (f: Any) => {
    const [k, label, type, extra, hint] = f, v = o[k];
    if (type === 'sel') return <Fld key={k} label={label} hint={hint} wide={2}><Sel name={k} opts={extra.map((x: string) => [x, A.optName(x)])} val={v ?? extra[0]} /></Fld>;
    if (type === 'ref') return <RefSel key={k} name={k} label={label} hint={hint} wide={2} opts={[['', '(none)']].concat(opts(extra))} val={v ?? ''} />;
    if (type === 'refany') return <RefSel key={k} name={k} label={label} hint={hint || 'a VLAN, subnet, site or host, or any'} wide={2} opts={anyOpts()} val={v ?? 'any'} />;
    if (type === 'refs') return <Multi key={k} name={k} label={label} items={opts(extra)} cur={v || []} none={'No ' + A.KIND_NAME[extra][1] + ' yet.'} />;
    if (type === 'bool') return <div key={k} className="fl w2"><span>{label}</span><label className="ck"><input type="checkbox" name={k} data-bool="1" defaultChecked={!!v} /> <span>Yes</span></label></div>;
    if (type === 'date') return <Fld key={k} label={label} hint={hint} wide={2}><input name={k} type="date" defaultValue={v || ''} /></Fld>;
    if (type === 'area') return <Fld key={k} label={label} hint={hint} wide={4}><textarea name={k} rows={3} defaultValue={v || ''} /></Fld>;
    if (type === 'list') return <Fld key={k} label={label} hint={hint} wide={4}><input name={k} type="text" defaultValue={(v || []).join('; ')} /></Fld>;
    return <Fld key={k} label={label} hint={hint} wide={2}><input name={k} type={type === 'num' ? 'number' : 'text'} step="any" defaultValue={v == null ? '' : String(v)} /></Fld>;
  };
  const remove = () => {
    if (!armed) { setArmed(true); return; }
    A.remove(id); close(); select(null); changed();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = A.formVals(form.current), errs: string[] = [];
    const nid = A.normId(v.id);
    if (!nid) errs.push('Give it an ID.'); else if (!A.ID_RE.test(nid)) errs.push('IDs use capitals, digits, dot, underscore and hyphen.');
    else if (nid !== id && A.kindOf(nid)) errs.push(nid + ' is already used.');
    (REQUIRED[kind] || []).forEach(k => { if (!String(v[k] ?? '').trim()) errs.push(fs.find((f: Any) => f[0] === k)[1] + ' is needed.'); });
    const rec: Any = Object.assign({}, old || {}, { id: nid });
    fs.forEach((f: Any) => {
      const [k, label, type] = f; let x = v[k];
      if (type === 'num') { if (String(x).trim() === '') x = ''; else { const n = A.num(x); if (n == null) errs.push(label + ' must be a number.'); x = n; } }
      else if (type === 'port') { x = String(x || '').trim(); if (x === '' || x === '*' || /^any$/i.test(x)) x = '*'; else if (/^\d+\s*-\s*\d+$/.test(x)) { const [lo, hi] = x.split('-').map((y: string) => +y.trim()); if (hi > 65535 || hi < lo) errs.push('A port range runs low to high, up to 65535.'); x = lo + '-' + hi; } else { const n = A.num(x); if (n == null || n < 0 || n > 65535 || n % 1) errs.push('Port must be 0 to 65535, a range such as 8000-8100, or *.'); x = n; } }
      else if (type === 'list') x = String(x || '').split(/\s*[;,]\s*/).map((s: string) => s.trim()).filter(Boolean);
      else if (type === 'refs') x = x || [];
      else if (type === 'bool') x = !!x;
      else if (type === 'date') { x = String(x || '').trim(); if (x && !A.parseD(x)) errs.push(label + ' must be a date.'); }
      else x = typeof x === 'string' ? x.trim() : x;
      // an empty field the record never had stays out, so an edit records only what changed
      if ((x === '' || x == null) && !(old && k in old)) delete rec[k]; else rec[k] = x;
    });
    if ((kind === 'trust' || kind === 'flow') && rec.from && rec.from === rec.to) errs.push('A ' + A.KIND_NAME[kind][0].toLowerCase() + ' links two different hosts.');
    if (kind === 'device' && (rec.links || []).indexOf(rec.id) >= 0) errs.push('A device cannot link to itself.');
    if (kind === 'placement') rec.assignments = A.DB.sensors.map((s: Any) => ({ sensor: s.id, hosts: v['h_' + s.id] || [], subnets: v['s_' + s.id] || [] })).filter((a: Any) => a.hosts.length || a.subnets.length);
    if (kind === 'host' && !rec.services) rec.services = [];
    if (errs.length) { setErr(errs.join(' ')); return; }
    A.upsert(kind, rec, id);
    if (kind === 'placement' && !A.DB.meta.activePlacement) A.DB.meta.activePlacement = rec.id;
    close(); changed(); select(rec.id);
  };
  const subs = opts('subnet'), hosts = opts('host');
  return (
    <Modal>
      <div className="mhd"><span className="sn">{old ? 'EDIT' : 'ADD'}</span><h3>{(old ? '' : 'New ') + A.KIND_NAME[kind][0].toLowerCase()}{old ? ': ' + A.label(id) : ''}</h3></div>
      <form id="frm" ref={form} onSubmit={submit}
        onChange={e => { const t = e.target as HTMLSelectElement; if (kind === 'device' && t.name === 'kind') { const c = form.current?.querySelector<HTMLInputElement>('input[name=nsc]'); if (c) c.checked = !!A.DEVICE_NSC[t.value]; } }}
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
        <div className="fg">
          <Fld label="ID" wide={2} hint={old ? 'renaming updates every reference' : undefined}><input name="id" type="text" defaultValue={o.id} autoFocus={!old} /></Fld>
          {fs.map(field)}
          {kind === 'placement' ? <div className="fl wide"><span>Where each sensor sits <em>by subnet, or host by host</em></span>
            {A.DB.sensors.length ? <div className="asg">{A.DB.sensors.map((s: Any) => { const a = (o.assignments || []).find((x: Any) => x.sensor === s.id) || { hosts: [], subnets: [] };
              return <div key={s.id}><b>{s.name}</b> <span className="mono-muted">{s.kind}</span>
                <Multi name={'s_' + s.id} label="Subnets" items={subs} cur={a.subnets} /><Multi name={'h_' + s.id} label="Hosts" items={hosts} cur={a.hosts} /></div>; })}</div>
              : <p className="mono-muted">Add sensors in the register first.</p>}</div> : null}
        </div>
        {old && A.usesOf(id).length ? <p className="rule-note">Used by {A.usesOf(id).slice(0, 12).join(', ')}{A.usesOf(id).length > 12 ? ' and more' : ''}.</p> : null}
        <div className="ferr" id="ferr">{err}</div>
        <div className="macts">{old ? <button className="btn danger" type="button" data-armed={armed ? '1' : undefined} onClick={remove}>{armed ? 'Delete: click again' : 'Delete'}</button> : null}
          <span className="tabsp" /><button className="btn" type="button" id="fcan" onClick={close}>Cancel</button><button className="btn pri" type="submit">{old ? 'Save changes' : 'Add'}</button></div>
      </form>
    </Modal>);
}
