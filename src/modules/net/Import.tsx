// The Network Atlas's imports. From a spreadsheet: hosts from an inventory, rules from a
// firewall export, and every other list, matched by ID, then by name. From a tool: a
// scanner (Nmap, Nessus, Qualys), a firewall (Palo Alto, FortiGate, Cisco ASA, Juniper,
// pfSense) or a cloud account (AWS, Azure, GCP), matched by address, CIDR and name.
// Nothing changes until you apply, and then only as unsaved edits.
import { useRef, useState } from 'react';
import { Fld, Modal, Sel } from '../app/Forms';
import { detect, FORMATS, parseTool } from './importers';
import { planBatch } from './importPlan';
import { useAA, type Any } from './ui';

function useText() {
  const { openText } = useAA();
  const [opened, setOpened] = useState<{ text: string; name: string } | null>(null);
  const read = (form: HTMLFormElement): Promise<{ text: string; name: string }> => {
    const f = (form.querySelector('input[name=file]') as HTMLInputElement | null)?.files?.[0], t = (form.querySelector('textarea[name=text]') as HTMLTextAreaElement).value;
    if (f) return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res({ text: String(r.result), name: f.name }); r.onerror = () => rej(r.error); r.readAsText(f); });
    if (opened) return Promise.resolve(opened);
    return Promise.resolve({ text: t, name: '' });
  };
  const choose = async (title: string, pattern: string) => { const t = await openText(title, pattern); if (t) setOpened({ text: t, name: '' }); };
  return { opened, read, choose };
}

function CsvImport({ close }: { close(): void }) {
  const { A, changed, flash, desktop, saveFile } = useAA();
  const form = useRef<HTMLFormElement>(null);
  const [plan, setPlan] = useState<Any>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const src = useText();
  const template = async (k: string) => {
    try { const p = await saveFile('template-' + A.KIND_NAME[k][1].replace(/ /g, '-') + '.csv', A.templateCSV(k)); setErr(''); if (p) setNote(desktop ? 'Saved ' + p + '.' : 'Exported ' + p + '.'); }
    catch (e) { setErr(String(e)); }
  };
  const preview = (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setNote('');
    src.read(form.current!).then(({ text }) => {
      if (!String(text || '').trim()) { setErr('Choose a file or paste some CSV.'); return; }
      const p = A.planImport(text, (form.current!.querySelector('select[name=kind]') as HTMLSelectElement).value);
      if (p.error) { setErr(p.error); setPlan(null); return; }
      setPlan(p);
    }, er => setErr('Could not read the file: ' + er));
  };
  const go = () => {
    if (!plan || plan.error || plan.blocked) return;
    A.DB = plan.db; close(); changed(); flash('Imported ' + A.plural(plan.add + plan.upd, 'row') + ' as unsaved changes.');
  };
  return (
    <form id="imf" ref={form} onSubmit={preview}>
      <div className="fg">
        <Fld label="File" wide={2}>{desktop ? <button type="button" className="btn" onClick={() => src.choose('Choose a CSV file', '*.csv')}>{src.opened ? 'File loaded (' + src.opened.text.split(/\n/).length + ' lines)' : 'Choose a CSV file'}</button> : <input type="file" name="file" accept=".csv,text/csv" />}</Fld>
        <Fld label="The file holds" wide={2}><Sel name="kind" opts={[['auto', 'Work it out from the headings']].concat(A.CSV_KINDS.map((k: string) => [k, A.KIND_NAME[k][0] + 's']))} val="auto" /></Fld>
        <Fld label="Or paste CSV here" wide={4}><textarea name="text" rows={5} placeholder="Header row first" /></Fld>
      </div>
      <p className="rule-note">Headings are the field names the templates use. Lists (services, subnets of a VLAN) are separated by semicolons. References may be an ID or a name. Import subnets before hosts, and hosts before rules that name them.</p>
      <div className="macts" style={{ paddingTop: 0 }}><span className="mono-muted">Templates:</span>{A.CSV_KINDS.map((k: string) => <button key={k} className="btn sm" type="button" onClick={() => template(k)}>{A.KIND_NAME[k][1]}</button>)}</div>
      <div id="iprev">
        {note ? <div className="iprev good">{note}</div> : null}
        {plan ? <div className="iprev"><b>{A.KIND_NAME[plan.kind][1]}</b>: {A.plural(plan.rows, 'row')}, {A.plural(plan.cols, 'column')} recognised. {A.plural(plan.add, 'new record')}, {A.plural(plan.upd, 'update')}.
          {plan.warn.length ? <ul className="iw">{plan.warn.slice(0, 40).map((w: string, i: number) => <li key={i} className="bad">{w}</li>)}</ul> : null}
          {plan.blocked ? <><p className="bad">The register would not validate after this import, so it cannot be applied:</p><ul className="iw bad">{plan.errors.slice(0, 12).map((w: string, i: number) => <li key={i}>{w}</li>)}</ul></> : null}
        </div> : null}
      </div>
      <div className="ferr" id="ferr">{err}</div>
      <div className="macts"><span className="tabsp" /><button className="btn" type="button" onClick={close}>Cancel</button><button className="btn" type="submit">Preview</button>
        <button className="btn pri" type="button" disabled={!plan || plan.blocked} onClick={go}>Apply import</button></div>
    </form>);
}

const TOOL_HINT: Record<string, string> = {
  nmap: 'nmap -sV -O -oX scan.xml <targets>', nessus: 'Export the scan as .nessus', nessuscsv: 'Export the scan as CSV with plugin output', qualys: 'Scan report as CSV',
  panos: 'Device > Setup > Operations > Export named configuration snapshot, or show config running in XML', fortigate: 'Backup configuration, or show full-configuration',
  asa: 'show running-config', junos: 'show configuration | display set, or | display xml', pfsense: 'Diagnostics > Backup & Restore > Download configuration as XML',
  aws: 'aws ec2 describe-subnets, describe-instances, describe-security-groups and describe-internet-gateways, merged into one JSON object or array',
  azure: 'az network vnet list, az network nsg list and az vm list -d, as one JSON array, or an ARM template export', gcp: 'gcloud compute networks subnets list, instances list and firewall-rules list with --format=json, as one array' };

function ToolImport({ close }: { close(): void }) {
  const { A, changed, flash, desktop } = useAA();
  const form = useRef<HTMLFormElement>(null);
  const [plan, setPlan] = useState<Any>(null);
  const [err, setErr] = useState('');
  const [fmt, setFmt] = useState('auto');
  const src = useText();
  const preview = (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setPlan(null);
    src.read(form.current!).then(({ text, name }) => {
      if (!String(text || '').trim()) { setErr('Choose a file or paste an export.'); return; }
      const f = fmt === 'auto' ? detect(text, name) : fmt;
      if (!f) { setErr('Could not tell which tool wrote this. Pick the format and try again.'); return; }
      const v = A.formVals(form.current!), on = (k: string) => (v.opt || []).indexOf(k) >= 0;
      try {
        const b = parseTool(f, text);
        setPlan(planBatch(A, b, { createNets: on('nets'), replaceServices: on('svc'), skipDisabled: on('dis'), replaceManual: on('manual') }));
      } catch (er) { setErr('Could not read this as ' + (FORMATS.find(x => x[0] === f) || [f, f])[1] + ': ' + ((er as Error)?.message || er)); }
    }, er => setErr('Could not read the file: ' + er));
  };
  const go = () => {
    if (!plan || plan.blocked) return;
    A.DB = plan.db; A.bust(); close(); changed(); flash('Imported from ' + plan.label + ' as unsaved changes. Review the register, then save a revision.');
  };
  const S = plan ? plan.S : null;
  const line = (label: string, a: number, u: number, extra?: string) => <tr><th>{label}</th><td className="r">{a}</td><td className="r">{u}</td><td className="mono-muted">{extra || ''}</td></tr>;
  return (
    <form id="itf" ref={form} onSubmit={preview}>
      <div className="fg">
        <Fld label="Export file" wide={2}>{desktop ? <button type="button" className="btn" onClick={() => src.choose('Choose a scan, firewall or cloud export', '*.xml;*.nessus;*.csv;*.json;*.conf;*.cfg;*.txt;*.set;*.log')}>{src.opened ? 'File loaded (' + src.opened.text.split(/\n/).length + ' lines)' : 'Choose an export'}</button> : <input type="file" name="file" />}</Fld>
        <Fld label="Written by" wide={2}><select name="fmt" value={fmt} onChange={e => setFmt(e.target.value)}><option value="auto">Work it out from the file</option>
          {FORMATS.map(f => <option key={f[0]} value={f[0]}>{f[1]}</option>)}</select></Fld>
        <Fld label="Or paste the export here" wide={4}><textarea name="text" rows={4} placeholder="Configuration, scan or JSON" /></Fld>
        <div className="fl wide"><span>Options</span><div className="cks">
          <label className="ck"><input type="checkbox" name="opt" value="nets" defaultChecked /> <span>Add networks for addresses the register does not hold</span></label>
          <label className="ck"><input type="checkbox" name="opt" value="manual" defaultChecked /> <span>A firewall's export replaces every rule recorded for it</span></label>
          <label className="ck"><input type="checkbox" name="opt" value="dis" defaultChecked /> <span>Leave out rules disabled in the source</span></label>
          <label className="ck"><input type="checkbox" name="opt" value="svc" /> <span>A scan replaces a host's services instead of adding to them</span></label></div></div>
      </div>
      {fmt !== 'auto' && TOOL_HINT[fmt] ? <p className="rule-note">From the tool: {TOOL_HINT[fmt]}.</p> : <p className="rule-note">Scanners add hosts and services; firewalls add the device, its networks and its rules; cloud exports add subnets, instances and security groups. Addresses match the register by CIDR, so import networks or a firewall before a scan if the scan reaches new ground.</p>}
      <div id="itprev">
        {plan ? <div className="iprev">
          <p><b>{plan.label}</b>{plan.total ? '' : ': nothing new.'}</p>
          <table className="t narrow kvt"><thead><tr><th></th><th className="r">New</th><th className="r">Updated</th><th></th></tr></thead><tbody>
            {line('Networks', S.nets.add, S.nets.upd)}{line('Devices', S.devices.add, S.devices.upd)}{line('Hosts', S.hosts.add, S.hosts.upd, S.services ? A.plural(S.services, 'service') + ' added to the port list' : '')}
            {line('Firewall rules', S.rules.add, S.rules.removed > 0 ? S.rules.removed : 0, [S.rules.removed ? 'the updated column counts rules replaced' : '', S.rules.skipped ? S.rules.skipped + ' left out, unresolved' : '', S.rules.disabled ? S.rules.disabled + ' disabled in the source' : ''].filter(Boolean).join('; '))}
          </tbody></table>
          {plan.unresolved.length ? <><p className="bad" style={{ marginTop: 8 }}>Names the register cannot place ({plan.unresolved.length}). Rules that use only these are left out:</p>
            <ul className="iw">{plan.unresolved.slice(0, 30).map((u: [string, string[]]) => <li key={u[0]}><b>{u[0]}</b> <span className="mono-muted">in {u[1].slice(0, 4).join(', ')}{u[1].length > 4 ? ' and ' + (u[1].length - 4) + ' more' : ''}</span></li>)}</ul></> : null}
          {plan.warn.length ? <ul className="iw">{plan.warn.slice(0, 30).map((w: string, i: number) => <li key={i} className="warnc">{w}</li>)}</ul> : null}
          {plan.preview.length ? <><p style={{ marginTop: 8 }}>The rules as the atlas will hold them{plan.preview.length >= 40 ? ' (first 40)' : ''}:</p>
            <table className="t narrow"><thead><tr><th>ID</th><th>Action</th><th>From</th><th>To</th><th className="r">Port</th><th>From the source</th></tr></thead>
              <tbody>{plan.preview.map((r: string[]) => <tr key={r[0]}><td className="mono-muted">{r[0]}</td><td className={r[1] === 'allow' ? 'warnc' : 'good'}>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td><td className="r">{r[4]}</td><td className="mono-muted">{r[5]}</td></tr>)}</tbody></table></> : null}
          {plan.blocked ? <><p className="bad">The register would not validate after this import, so it cannot be applied:</p><ul className="iw bad">{plan.errors.slice(0, 12).map((w: string, i: number) => <li key={i}>{w}</li>)}</ul></> : null}
        </div> : null}
      </div>
      <div className="ferr">{err}</div>
      <div className="macts"><span className="tabsp" /><button className="btn" type="button" onClick={close}>Cancel</button><button className="btn" type="submit">Preview</button>
        <button className="btn pri" type="button" id="itgo" disabled={!plan || plan.blocked || !plan.total} onClick={go}>Apply import</button></div>
    </form>);
}

export function ImportDialog({ close }: { close(): void }) {
  const [tab, setTab] = useState<'tool' | 'csv'>('tool');
  return (
    <Modal>
      <div className="mhd"><span className="sn">IMPORT</span><h3>Import into the register</h3></div>
      <div className="subtabs"><button type="button" className={'btn sm' + (tab === 'tool' ? ' on' : '')} onClick={() => setTab('tool')}>From a scanner, firewall or cloud</button>
        <button type="button" className={'btn sm' + (tab === 'csv' ? ' on' : '')} onClick={() => setTab('csv')}>From a spreadsheet (CSV)</button></div>
      {tab === 'tool' ? <ToolImport close={close} /> : <CsvImport close={close} />}
    </Modal>);
}
