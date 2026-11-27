// Sheet S, the Network Atlas's settings: how the firewall decides, which services
// an attacker moves on, which credentials work everywhere, what counts as a crown
// host, and the coverage target.
import { useRef, useState } from 'react';
import { Fld, Modal, Sel } from '../app/Forms';
import { AISettings } from './Assistant';
import { Tab, useAA, type Any } from './ui';
import sample from './sample.json';

let rk = 0;

export function SettingsSheet() {
  const { A, st, changed, flash } = useAA();
  const m = A.DB.meta;
  const form = useRef<HTMLFormElement>(null);
  const [gen, setGen] = useState(0);
  const [ports, setPorts] = useState<{ k: number; svc: string; port: string }[]>(() => Object.keys(m.servicePorts).map(s => ({ k: rk++, svc: s, port: String(m.servicePorts[s]) })));
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState<{ title: string; body: string; ok: string; run(): void } | null>(null);
  const reset = () => { setGen(g => g + 1); setPorts(Object.keys(A.DB.meta.servicePorts).map(s => ({ k: rk++, svc: s, port: String(A.DB.meta.servicePorts[s]) }))); setErr(''); };
  const services = A.uniq(ports.map(p => p.svc.trim()).filter(Boolean).concat(A.DB.hosts.flatMap((h: Any) => h.services || []))).sort();
  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    const v = A.formVals(form.current), er: string[] = [];
    const sp: Record<string, number> = {};
    ports.forEach(p => { const s = p.svc.trim(); if (!s) return; const n = A.num(p.port); if (n == null || n < 0 || n > 65535 || n % 1) er.push('Port for ' + s + ' must be 0 to 65535.'); else if (sp[s] != null) er.push(s + ' is listed twice.'); else sp[s] = n; });
    const tgt = A.num(v.coverageTarget); if (tgt == null || tgt < 0 || tgt > 100) er.push('Coverage target must be 0 to 100.');
    const rm = A.num(v.reviewMonths), dm = A.num(v.deviceReviewMonths);
    if (rm == null || rm < 1 || rm > 36 || dm == null || dm < 1 || dm > 36) er.push('Review periods are 1 to 36 months.');
    if (!String(v.scopeName || '').trim()) er.push('Give the scope a short name, such as CDE.');
    if (er.length) { setErr(er.join(' ')); return; }
    Object.assign(A.DB.meta, { title: v.title.trim() || 'Network Atlas', org: v.org.trim(), preparedBy: v.preparedBy.trim(), note: v.note.trim(),
      defaultAction: v.defaultAction, intraSubnet: v.intraSubnet, servicePorts: sp, lateralServices: v.lateral || [], domainPrivileges: v.dw || [], crownKinds: v.crown || [], coverageTarget: tgt, activePlacement: v.activePlacement || '',
      scopeName: v.scopeName.trim(), scopeLong: String(v.scopeLong || '').trim(), scopeData: String(v.scopeData || '').trim() || 'In-scope data', reviewMonths: rm, deviceReviewMonths: dm, frameworks: v.fw || [] });
    st.placement = ''; changed(); reset(); flash('Settings applied. Save a revision to keep them.');
  };
  const checks = (name: string, items: [string, string][], cur: string[]) => <div className="cks">{items.map(it => <label key={it[0]} className="ck"><input type="checkbox" name={name} value={it[0]} defaultChecked={cur.indexOf(it[0]) >= 0} /> <span>{it[1]}</span></label>)}</div>;
  return (
    <div className="page">
      <div className="sheethd"><div className="sn">SHEET S</div><h1>Settings</h1><p>Register-wide settings. Apply writes them as unsaved changes, so they show on Sheet 15 and are kept when you save a revision.</p></div>
      <form id="setf" noValidate ref={form} onSubmit={apply} key={gen}>
        <div className="fig"><Tab n="S.1" title="Identification" cap="Printed in the title block and on every report." /><div className="fg sfg">
          <Fld label="Register title"><input name="title" type="text" defaultValue={m.title} /></Fld><Fld label="Organisation or client"><input name="org" type="text" defaultValue={m.org} /></Fld>
          <Fld label="Prepared by"><input name="preparedBy" type="text" defaultValue={m.preparedBy} /></Fld><Fld label="Note" wide={4}><input name="note" type="text" defaultValue={m.note} /></Fld></div></div>
        <div className="fig"><Tab n="S.2" title="How the firewall decides" cap="Rules apply top down; the first that matches decides. Traffic no rule names takes the default." /><div className="fg sfg">
          <Fld label="Default"><Sel name="defaultAction" opts={[['deny', 'Deny'], ['allow', 'Allow']]} val={m.defaultAction} /></Fld>
          <Fld label="Within one subnet"><Sel name="intraSubnet" opts={[['allow', 'Open'], ['deny', 'By rule only']]} val={m.intraSubnet} /></Fld></div></div>
        <div className="fig"><Tab n="S.3" title="Services and ports" cap="A host's services are open when the port they run on is. Services with no port here are never reachable." />
          <table className="t units" style={{ maxWidth: 520 }}><thead><tr><th>Service</th><th>Port</th><th></th></tr></thead>
            <tbody>{ports.map((p, i) => <tr key={p.k}><td><input type="text" value={p.svc} onChange={e => setPorts(ps => ps.map((x, j) => j === i ? { ...x, svc: e.target.value } : x))} /></td>
              <td><input type="text" value={p.port} onChange={e => setPorts(ps => ps.map((x, j) => j === i ? { ...x, port: e.target.value } : x))} /></td>
              <td><button className="btn sm" type="button" onClick={() => setPorts(ps => ps.filter((_, j) => j !== i))}>Remove</button></td></tr>)}</tbody></table>
          <button className="btn sm" type="button" onClick={() => setPorts(ps => ps.concat({ k: rk++, svc: '', port: '' }))}>+ Service</button></div>
        <div className="fig"><Tab n="S.4" title="How an attacker moves" cap="Lateral services are the ones an attacker uses to take a host with a credential that logs on there. A domain-wide privilege works on any host it can reach on any service." /><div className="fg sfg">
          <div className="fl wide"><span>Lateral services</span>{checks('lateral', services.map((s: string) => [s, s]), m.lateralServices)}</div>
          <div className="fl wide"><span>Domain-wide privileges</span>{checks('dw', A.PRIVS.map((p: string) => [p, A.PRIV_NAME[p]]), m.domainPrivileges)}</div></div></div>
        <div className="fig"><Tab n="S.5" title="Crown hosts and coverage" cap="Crown hosts are what an attacker is after: these kinds, and any host marked critical. Their tier 0 status also sets where domain-wide credentials belong." /><div className="fg sfg">
          <div className="fl wide"><span>Crown host kinds</span>{checks('crown', A.HOST_KINDS.filter((k: string) => k !== 'decoy').map((k: string) => [k, k]), m.crownKinds)}</div>
          <Fld label="Coverage target (%)"><input name="coverageTarget" type="number" min={0} max={100} defaultValue={m.coverageTarget} /></Fld>
          <Fld label="Active placement"><Sel name="activePlacement" opts={[['', '(the first)']].concat(A.DB.placements.map((p: Any) => [p.id, p.name]))} val={m.activePlacement} /></Fld></div></div>
        <div className="fig"><Tab n="S.6" title="Scope and audit" cap="What the scope boundary is called on the diagrams, what data puts a system inside it, how often the diagrams and the security control configurations are reviewed, and which frameworks the crosswalk on Sheet 04 tests." /><div className="fg sfg">
          <Fld label="Scope short name" hint="CDE, ePHI environment, system boundary"><input name="scopeName" type="text" defaultValue={m.scopeName} /></Fld>
          <Fld label="Scope in full"><input name="scopeLong" type="text" defaultValue={m.scopeLong} /></Fld>
          <Fld label="Data that puts a system in scope"><input name="scopeData" type="text" defaultValue={m.scopeData} /></Fld>
          <Fld label="Diagram review (months)"><input name="reviewMonths" type="number" min={1} max={36} defaultValue={m.reviewMonths} /></Fld>
          <Fld label="Control configuration review (months)" hint="PCI DSS 1.2.7: six"><input name="deviceReviewMonths" type="number" min={1} max={36} defaultValue={m.deviceReviewMonths} /></Fld>
          <div className="fl wide"><span>Frameworks in the crosswalk</span>{checks('fw', A.FRAMEWORKS, m.frameworks || [])}</div></div></div>
        <div className="ferr" id="serr">{err}</div>
        <div className="acts"><button className="btn pri" type="submit">Apply settings</button><button className="btn" type="button" id="setReset" onClick={reset}>Reset form</button></div>
      </form>
      <div className="fig" style={{ marginTop: 22 }}><Tab n="S.7" title="Start over" cap="Replace the register contents as unsaved changes. Nothing is lost until you save, and every saved revision stays in the history." />
        <div className="acts"><button className="btn danger" type="button" id="goBlank" onClick={() => setAsk({ title: 'Start a blank register?', body: 'Every list is cleared as unsaved changes. Settings stay.', ok: 'Start blank', run: () => {
          const keep = A.clone(A.DB.meta); A.DB = A.normalise({ meta: keep }); st.sel = null; changed(); reset(); flash('Blank register loaded. Save a revision to keep it.'); } })}>Start a blank register</button>
          <button className="btn" type="button" id="goSample" onClick={() => setAsk({ title: 'Load the sample register?', body: 'The current contents are replaced by the Northstar reference network, as unsaved changes.', ok: 'Load sample', run: () => {
            const o = A.normalise(A.clone(sample)); o.meta.revision = A.DB.meta.revision; A.DB = o; st.sel = null; changed(); reset(); flash('Sample register loaded as unsaved changes.'); } })}>Load the sample register</button></div></div>
      <AISettings />
      {ask ? <Modal sm><div className="mhd"><h3>{ask.title}</h3></div><p>{ask.body}</p><div className="macts"><span className="tabsp" /><button className="btn" type="button" onClick={() => setAsk(null)}>Cancel</button><button className="btn pri" type="button" id="cbOk" onClick={() => { const r = ask.run; setAsk(null); r(); }}>{ask.ok}</button></div></Modal> : null}
    </div>);
}
