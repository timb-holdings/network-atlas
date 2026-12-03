// Sheet A, register data, and Sheet 08, revisions (web/js/08-store.js), in React.
// Saving and the revision history belong to the client: a save here saves the
// whole client as one sealed revision, and the history is the client's.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../../api';
import { Btn, notThisRegister, SheetHead, Tab, useAA, WEB, type Any } from './ui';

export interface DataSheetProps {
  schema?: ReactNode;
  /** what an applied register holds, for the message */
  summary?(D: Any): string;
  /** a module's own buttons after Discard, such as Reset rule pack */
  acts?(msg: (kind: string, t: string) => void): ReactNode;
  /** a module's own unwrapping of an imported file, such as decryption; null cancels */
  decode?(text: string): Promise<string | null>;
  title?: string;
  /** the AI atlas's editor hint, and Esc to leave the editor */
  hint?: boolean;
}
export function DataSheet({ schema, summary, acts, decode, title, hint }: DataSheetProps) {
  const { A, st, redraw, changed, desktop, importCSV, saveFile, openText } = useAA();
  const { DB } = A;
  const text = st.draft != null ? st.draft : JSON.stringify(DB, null, 1);
  const msg = (kind: string, t: string) => { st.msg = [kind, t]; redraw(); };
  const set = (t: string) => { st.draft = t; redraw(); };
  const take = (o: Any, how: string) => {
    const wrong = notThisRegister(DB, o, (title || '').replace(/^Choose an? /, '').replace(/ register$/, '') || undefined); if (wrong) { msg('err', wrong); return; }
    const errs = A.validate(o);
    if (errs.length) { msg('err', A.plural(errs.length, 'problem') + ' found; nothing applied.\n' + errs.slice(0, 16).join('\n') + (errs.length > 16 ? '\n...' : '')); return; }
    if (!o.history) o.history = DB.history;
    A.DB = A.normalise(o); if (st.sel && !A.kindOf(st.sel)) st.sel = null;
    st.draft = null; changed();
    const D = A.DB;
    if (summary) { msg('ok', how + ' ' + summary(D) + '. Save from the bar at top right to keep it.'); return; }
    msg('ok', how + ' ' + A.plural(D.apps.length, 'application') + ', ' + A.plural(D.services.length, 'service') + ', ' + A.plural(D.assets.length, 'asset') + ', ' + A.plural(D.vendors.length, 'vendor') + ', ' + A.plural(D.contracts.length, 'contract') + '. Save from the bar at top right to keep it.');
  };
  const apply = () => { let o; try { o = JSON.parse(text); } catch (e) { msg('err', 'Not valid JSON: ' + (e as Error).message); return; } take(o, 'Applied.'); };
  const format = () => { try { st.draft = JSON.stringify(JSON.parse(text), null, 1); msg('ok', 'Formatted.'); } catch (e) { msg('err', 'Not valid JSON: ' + (e as Error).message); } };
  const copy = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => msg('ok', 'Copied ' + text.length.toLocaleString('en-US') + ' characters.'), () => msg('', 'Clipboard refused. Select the text and copy it with your keyboard.'));
    else msg('', 'Select the text and copy it with your keyboard.');
  };
  const discard = () => { A.DB = A.normalise(A.clone(A.BASE)); st.draft = null; if (st.sel && !A.kindOf(st.sel)) st.sel = null; changed(); msg('ok', 'Back to saved revision.'); };
  // the desktop app opens a file through its own dialog; a web page through the browser's
  const fileIn = useRef<HTMLInputElement>(null);
  const importJSON = async (fromFile?: string) => {
    let t = fromFile ?? (desktop ? await openText(title || 'Choose an Application Atlas register', '*.json') : null);
    if (t == null && !desktop) { fileIn.current?.click(); return; }
    if (!t) return;
    if (decode) { try { t = await decode(t); } catch (e) { msg('err', (e as Error)?.message || String(e)); return; } if (t == null) return; }
    let o; try { o = JSON.parse(t); } catch (e) { msg('err', 'Not valid JSON: ' + (e as Error).message); return; }
    take(o, 'Imported.');
  };
  // a file chosen with Import JSON on the bar arrives here
  useEffect(() => { if (st.pendingImport != null) { const t = st.pendingImport; st.pendingImport = null; importJSON(t); } });
  const exportJSON = async () => { try { const p = await saveFile(A.fileStem() + '.json', JSON.stringify(DB, null, 1)); if (p) msg('ok', 'Exported to ' + p); } catch (e) { msg('err', 'Export failed: ' + e); } };
  return (
    <div className="page" style={{ maxWidth: 'none' }}>
      <SheetHead n="A" title="Register data" lede="The atlas renders entirely from this JSON. Forms (the + buttons and Edit in each file) write to it too. Edit or paste here for bulk changes, then Apply to check and redraw, or bring in a saved register with Import JSON file. Saving happens from the bar at top right." />
      <div className="ed">
        <div>
          <textarea id="jt" spellCheck={false} aria-label="Register JSON" value={text} onChange={e => set(e.target.value)}
            aria-describedby={hint ? 'jthint' : undefined}
            onKeyDown={e => { if (hint && e.key === 'Escape') { e.stopPropagation(); e.currentTarget.blur(); document.getElementById('ja')?.focus(); return; } if (e.key === 'Tab' && !(hint && e.shiftKey)) { e.preventDefault(); const ta = e.currentTarget, s = ta.selectionStart; ta.setRangeText(' ', s, ta.selectionEnd, 'end'); set(ta.value); } }} />
          {hint ? <div className="mono-muted" id="jthint">Tab indents. Esc leaves the editor; Shift+Tab moves back out.</div> : null}
          <div className="acts">
            <button className="btn pri" id="ja" type="button" onClick={apply}>Apply</button>
            <button className="btn" id="jf" type="button" onClick={format}>Format</button>
            <button className="btn" id="jc" type="button" onClick={copy}>Copy JSON</button>
            <button className="btn" id="jimp" type="button" onClick={() => importJSON()}>Import JSON file</button><button className="btn" id="jexp" type="button" onClick={exportJSON}>Export JSON file</button>
            <input ref={fileIn} type="file" accept=".json,application/json" hidden aria-label="Register JSON file" tabIndex={-1} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importJSON(await f.text()); }} />
            <button className="btn" type="button" onClick={importCSV}>Import CSV</button>
            <button className="btn" id="jr" type="button" onClick={discard}>Discard unsaved changes</button>
            {acts ? acts(msg) : null}
          </div>
          <div id="jm">{st.msg ? <div className={'msg ' + st.msg[0]}>{st.msg[1]}</div> : null}</div>
        </div>
        <div className="schema"><h2 className="serif" style={{ fontSize: 12, fontStyle: 'italic', fontWeight: 500, margin: '0 0 4px' }}>Schema</h2>{schema ?? <AppSchema />}</div>
      </div>
    </div>);
}

/** the seal chain, re-checked from the snapshots this browser keeps (the web builds; the desktop app checks it on its own Revisions view) */
function WebChain() {
  const { A, history } = useAA();
  const [chk, setChk] = useState<Any>(null);
  useEffect(() => { let on = true; api().Verify().then(r => { if (on) setChk(r); }).catch(() => undefined); return () => { on = false; }; }, [history]);
  const head = (history || []).find((r: Any) => r.seal);
  if (!chk || !head) return null;
  return <p className="chainline" id="chainLine">{chk.ok
    ? <><span className="good">✓ Revision chain intact</span> <span className="mono-muted">{A.plural((history || []).length, 'sealed revision')} re-checked from the stored snapshots. Head seal, revision {head.rev}:</span> <code className="headseal">{head.seal}</code><br />
      <span className="mono-muted">The chain catches accidental and careless edits. It uses no secret key, so anyone who can edit this browser's storage could rewrite it and recompute every seal. To detect that, copy the head seal somewhere they cannot change.</span></>
    : <><span className="bad">✗ Chain broken at revision {chk.broken}</span> <span className="mono-muted">{chk.message}</span></>}</p>;
}

export function RevisionsSheet({ n = '09' }: { n?: string }) {
  const { A, st, changed, save, history, restore, rev, desktop } = useAA();
  const kept = desktop || WEB; // revisions with snapshots you can restore
  const [note, setNote] = useState('');
  const pend = A.diffLines(A.BASE, A.DB);
  const discard = () => { A.DB = A.normalise(A.clone(A.BASE)); st.draft = null; if (st.sel && !A.kindOf(st.sel)) st.sel = null; changed(); };
  return (
    <div className="page">
      <SheetHead n={n} title="Revisions" lede={'What changed, when. Each save writes a revision of the whole client with its change list' + (kept ? ', sealed, and a full snapshot you can restore.' : '.')} />
      <div className="fig">
        <Tab n={n.replace(/^0(?=\d)/, '') + '.1'} title="Unsaved changes" cap={pend.length ? A.plural(pend.length, 'change') + ' to this atlas since revision ' + rev + '.' : 'Nothing in this atlas has changed since revision ' + rev + '.'} />
        {pend.length ? <>
          <div className="revnote"><label>Revision note <input type="text" id="revnote" maxLength={140} placeholder="What and why, in a line" value={note} onChange={e => { setNote(e.target.value); st.revnote = e.target.value; }} /></label>{' '}
            <Btn cls="pri" onClick={() => save(note.trim())}>Save revision {rev + 1}</Btn>{' '}
            <button className="btn" type="button" id="discard" onClick={discard}>Discard changes</button></div>
          <ul className="chg">{pend.map((l: Any, i: number) => <li key={i} className={'c-' + l.t}>{l.text}</li>)}</ul>
        </> : null}
      </div>
      <div className="fig">
        {WEB ? <WebChain /> : null}
        <Tab n={n.replace(/^0(?=\d)/, '') + '.2'} title="History" cap={WEB ? 'Newest first. Each revision is sealed with SHA-256 over the register and the seal before it, and kept in this browser.' : 'Newest first. Revisions are of the whole client, so they list changes from every atlas.'} />
        {history == null ? <p className="mono-muted">Loading…</p> : history.length ? history.map((r: Any) => (
          <div key={r.rev} className="rev">
            <div className="revh"><b>Rev. {r.rev}</b> · {A.fmtD(String(r.date).slice(0, 10))}{r.by ? ' · ' + r.by : ''}{r.note ? <> · <i>{r.note}</i></> : null} <span className="mono-muted">{A.plural(r.total || 0, 'change')}</span>
              {kept && r.rev !== rev ? (r.kept === false ? <> <span className="mono-muted">snapshot not kept</span></> : <> <Btn cls="sm" onClick={() => restore(r.rev)}>Restore as new revision</Btn></>) : null}</div>
            {(r.changes || []).length ? <ul className="chg">{r.changes.map((c: string, i: number) => <li key={i}>{c}</li>)}{(r.total || 0) > r.changes.length ? <li className="mono-muted">and {r.total - r.changes.length} more</li> : null}</ul> : null}
          </div>)) : <p className="mono-muted">No revisions recorded yet.</p>}
      </div>
    </div>);
}

function AppSchema() {
  const { A } = useAA();
  const codes = (l: string[]) => l.join(', ');
  return (<dl>
          <dt>meta</dt><dd><code>title</code>, <code>org</code>, <code>preparedBy</code>, <code>note</code>, thresholds (<code>eosWarnMonths</code>, <code>certWarnDays</code>, <code>hwAgeYears</code>, <code>failoverHours</code>, <code>standbyHours</code>, <code>assumedRecoveryHours</code>, <code>assumedVendorRpoHours</code>, <code>renewalLookaheadDays</code>, <code>noticeWarnDays</code>, <code>vendorConcentrationPct</code>, <code>shelfwareMinMonthly</code>, <code>ownerLoadLimit</code>) and <code>tiers</code> {'{'}C1..C4: name, weight, rto, rpo, minBackup, dr, restoreTestMonths{'}'}.</dd>
          <dt>units[]</dt><dd>Business units, in map order.</dd>
          <dt>sites[]</dt><dd><code>id</code>, <code>name</code>, <code>kind</code> ({codes(A.SITE_KINDS)}).</dd>
          <dt>apps[]</dt><dd><code>id</code>, <code>name</code>, <code>unit</code>, <code>description</code>, <code>criticality</code> (C1 to C4), <code>status</code> ({codes(A.APP_STATUS)}), <code>hosting</code>, <code>disposition</code> ({codes(A.DISPOSITION)}), <code>users</code>, <code>businessOwner</code>, <code>techOwner</code>, <code>vendor</code>, <code>contract</code>, <code>rto</code>, <code>rpo</code> (hours, blank for the tier), <code>monthlyCost</code>, <code>deps[]</code>, <code>notes</code>.</dd>
          <dt>services[]</dt><dd><code>id</code>, <code>name</code>, <code>category</code> ({codes(A.SVC_CATS)}), <code>role</code> (Runtime, Management), <code>owner</code>, <code>provider</code> ({codes(A.PROVIDERS)}), <code>vendor</code>, <code>contract</code>, <code>redundancy</code>, <code>depMode</code> (all, any), <code>restoreHours</code>, <code>monthlyCost</code>, <code>deps[]</code>, <code>notes</code>.</dd>
          <dt>assets[]</dt><dd><code>id</code>, <code>name</code>, <code>class</code> ({codes(A.CLASSES)}), <code>model</code>, <code>version</code>, <code>vendor</code>, <code>site</code>, <code>env</code>, <code>owner</code>, <code>count</code>, <code>purchased</code>, <code>warrantyEnd</code>, <code>eos</code> (support end, or expiry for certificates and domains), <code>autoRenew</code>, <code>patch</code> ({codes(A.PATCH)}), <code>holdsData</code>, <code>backup</code> ({codes(A.BACKUP)}), <code>rpoHours</code>, <code>restoreHours</code>, <code>lastRestoreTest</code>, <code>redundancy</code> ({codes(A.REDUNDANCY)}), <code>dr</code> ({codes(A.DR)}), <code>depMode</code>, <code>deps[]</code>, <code>contract</code>, <code>monthlyCost</code>, <code>seats</code>, <code>seatsUsed</code>, <code>notes</code>.</dd>
          <dt>vendors[]</dt><dd><code>id</code>, <code>name</code>, <code>type</code>, <code>contact</code>, <code>notes</code>.</dd>
          <dt>contracts[]</dt><dd><code>id</code>, <code>name</code>, <code>vendor</code>, <code>start</code>, <code>end</code>, <code>noticeDays</code>, <code>autoRenew</code>, <code>annualCost</code>, <code>owner</code>, <code>notes</code>.</dd>
          <dt>acceptances[]</dt><dd><code>key</code> (finding key), <code>id</code>, <code>title</code>, <code>sev</code>, <code>owner</code>, <code>reason</code>, <code>expires</code>, <code>date</code>. Written by Accept risk on Sheet 07.</dd>
          <dt>deps</dt><dd>IDs of what a record needs to run. Applications may depend on other applications, services and assets; services and assets on services and assets. With <code>depMode</code> "any", one surviving dependency keeps the record running.</dd>
          <dt>Lists</dt><dd>Every list takes your own values as well as the ones shown. Where a value drives a calculation (class, redundancy, backup, DR, patch, status, role, provider), set what it behaves like in Settings; <code>meta.aliases</code> holds that mapping.</dd>
          <dt>Dates</dt><dd>YYYY-MM-DD. Money in US dollars.</dd>
        </dl>);
}
