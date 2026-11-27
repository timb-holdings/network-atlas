// Sheet 04, the audit crosswalk: each requirement an assessor will test the network
// against, what the atlas checks for it, and whether the register meets it. Nothing
// here is marked by hand: a requirement is met when none of the findings that count
// against it is open and the evidence it needs is recorded. The review and sign-off
// printed in the diagrams' title blocks is recorded here.
import { useRef, useState } from 'react';
import { Fld, Modal } from '../app/Forms';
import { Btn, Page, Ref, ScopeTag, SevTag, SHEET_NO, SortTable, Tab, Tiles, XwTag, useAA, type Any, type Col } from './ui';

function ReviewForm({ close }: { close(): void }) {
  const { A, changed, flash } = useAA();
  const rv = A.DB.meta.review || {}, form = useRef<HTMLFormElement>(null);
  const [err, setErr] = useState('');
  const today = A.isoToday(), mo = +A.DB.meta.reviewMonths || 6;
  const plus = (s: string) => { const d = A.parseD(s) || A.TODAY; return A.iso(new Date(d.getFullYear(), d.getMonth() + mo, d.getDate())); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = A.formVals(form.current), er: string[] = [];
    if (!String(v.reviewedBy || '').trim()) er.push('Say who reviewed the diagrams.');
    ['reviewedOn', 'approvedOn', 'nextReview'].forEach(k => { if (v[k] && !A.parseD(v[k])) er.push('Dates are YYYY-MM-DD.'); });
    if (!v.reviewedOn) er.push('Give the review date.');
    if (er.length) { setErr(A.uniq(er).join(' ')); return; }
    // the review covers the revision this draft will be saved as
    A.DB.meta.review = { reviewedBy: v.reviewedBy.trim(), reviewedOn: v.reviewedOn, approvedBy: String(v.approvedBy || '').trim(), approvedOn: v.approvedOn || '', nextReview: v.nextReview || plus(v.reviewedOn), revision: Number(A.BASE.meta.revision) + 1 };
    close(); changed(); flash('Review recorded. Save the revision to sign it off.');
  };
  return (
    <Modal>
      <div className="mhd"><span className="sn">REVIEW</span><h3>Record the diagram review</h3></div>
      <form id="rvf" ref={form} onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
        <p className="mono-muted">The review covers revision {Number(A.BASE.meta.revision) + 1}, the one you save next. Any later change shows as a change since the review.</p>
        <div className="fg">
          <Fld label="Reviewed by" wide={2}><input name="reviewedBy" type="text" defaultValue={rv.reviewedBy || ''} autoFocus /></Fld>
          <Fld label="Reviewed on" wide={2}><input name="reviewedOn" type="date" defaultValue={today} /></Fld>
          <Fld label="Approved by" wide={2}><input name="approvedBy" type="text" defaultValue={rv.approvedBy || ''} /></Fld>
          <Fld label="Approved on" wide={2}><input name="approvedOn" type="date" defaultValue="" /></Fld>
          <Fld label="Next review" wide={2} hint={'blank: ' + mo + ' months after the review'}><input name="nextReview" type="date" defaultValue="" /></Fld>
        </div>
        <div className="ferr">{err}</div>
        <div className="macts"><span className="tabsp" /><button className="btn" type="button" onClick={close}>Cancel</button><button className="btn pri" type="submit">Record review</button></div>
      </form>
    </Modal>);
}

export function AuditSheet() {
  const { A, st, redraw, select, go, exportDialog, print } = useAA();
  const [rev, setRev] = useState(false);
  const DB = A.DB, m = DB.meta, rv = m.review || {}, xw = A.crosswalk();
  const fw = st.xwf || '', rows = xw.filter((x: Any) => !fw || x.fw === fw);
  const n = (s: string) => rows.filter((x: Any) => x.status === s).length;
  const inH = A.inScopeHosts(), conn = DB.hosts.filter((h: Any) => !A.isDecoy(h) && A.scopeOf(h) === 'connected');
  const ago = A.monthsSince(rv.reviewedOn), stale = !rv.reviewedOn || (ago != null && ago >= (+m.reviewMonths || 6)) || (rv.nextReview && rv.nextReview < A.isoToday());
  const cols: Col[] = [['fw', 'Framework', 'nw', r => A.FRAMEWORKS.findIndex((f: Any) => f[0] === r.fw), r => r.fwName], ['ref', 'Ref.', 'nw', r => r.fw + r.ref.padStart(8, '0'), r => <b>{r.ref}</b>],
    ['t', 'Requirement', '', r => r.title, r => r.title], ['c', 'What the atlas checks', '', r => r.check, r => <span className="mono-muted">{r.check}</span>],
    ['s', 'Status', 'nw', r => ['gap', 'partial', 'met'].indexOf(r.status), r => <XwTag s={r.status} />],
    ['f', 'Against it', '', r => r.open.length, r => r.miss || r.open.length || r.acc.length ? <div className="xwf">{r.miss ? <div className="bad">{r.miss}</div> : null}
      {r.open.slice(0, 5).map((f: Any) => <div key={f.key}><SevTag s={f.sev} /> <a className="lnk" onClick={print ? undefined : () => { if (f.id !== 'meta' && A.kindOf(String(f.id).split(/[>:]/)[0])) select(String(f.id).split(/[>:]/)[0]); else { st.fcat = f.cat; go('findings'); } }}>{f.title}</a> <span className="mono-muted">{f.ref}</span></div>)}
      {r.open.length > 5 ? <div className="mono-muted">and {r.open.length - 5} more</div> : null}{r.acc.length ? <div className="mono-muted">{A.plural(r.acc.length, 'accepted risk')}</div> : null}</div> : <span className="mono-muted">Nothing open</span>]];
  return (
    <Page n={SHEET_NO.audit} title="Audit crosswalk" wide lede={<>Each requirement an assessor tests the network against, with what the atlas checks and whether the register meets it today. A requirement is met when nothing that counts against it is open and its evidence is recorded. The atlas checks the register, not the network itself: it shows where the records and the rules fall short, and the assessor still samples the real configuration.</>}>
      <Tiles list={[['Met', n('met'), false, 'of ' + rows.length], ['Partly met', n('partial'), n('partial') > 0, 'medium or low open'], ['Gaps', n('gap'), n('gap') > 0, 'critical, high or no evidence'],
        [m.scopeName + ' hosts', inH.length, !inH.length, conn.length + ' connected'], ['Data flows', DB.flows.filter((f: Any) => f.scoped).length, !DB.flows.some((f: Any) => f.scoped), 'carry ' + String(m.scopeData || 'in-scope data').toLowerCase()],
        ['Last review', rv.reviewedOn ? A.fmtD(rv.reviewedOn).replace(/, \d{4}$/, '') : 'None', !!stale, rv.reviewedOn ? (rv.nextReview ? 'next ' + A.fmtD(rv.nextReview) : '') : 'not recorded']]} />
      <div className="fig"><Tab n="4.1" title="Review and sign-off" cap="Printed in the title block of Figs. 2.1 and 3.1. PCI DSS 1.2.3 and 1.2.4 want the diagrams kept current; 12.5.2 wants the scope confirmed at least every 12 months." />
        <table className="t narrow kvt"><tbody>
          <tr><th>Reviewed</th><td className={rv.reviewedOn ? '' : 'bad'}>{rv.reviewedOn ? (rv.reviewedBy || 'Not named') + ', ' + A.fmtD(rv.reviewedOn) : 'Not reviewed'}</td></tr>
          <tr><th>Approved</th><td className={rv.approvedOn ? '' : 'warnc'}>{rv.approvedOn ? (rv.approvedBy || 'Not named') + ', ' + A.fmtD(rv.approvedOn) : 'Not approved'}</td></tr>
          <tr><th>Next review</th><td className={rv.nextReview && rv.nextReview < A.isoToday() ? 'bad' : ''}>{rv.nextReview ? A.fmtD(rv.nextReview) : 'Not set'}</td></tr>
          <tr><th>Covers</th><td>{rv.revision ? 'Revision ' + rv.revision + (+m.revision > +rv.revision ? '. The register has changed since: revision ' + m.revision + '.' : '') : 'Not recorded'}</td></tr>
        </tbody></table>
        {print ? null : <div className="acts"><Btn cls="sm" onClick={() => setRev(true)}>Record review</Btn></div>}</div>
      <div className="fig"><Tab n="4.2" title="Requirements" cap="Titles are short paraphrases. The standard's own wording governs." />
        {print ? null : <div className="subtabs"><button type="button" className={'btn sm' + (!fw ? ' on' : '')} onClick={() => { st.xwf = ''; redraw(); }}>All <span className="mono-muted">{xw.length}</span></button>
          {A.FRAMEWORKS.filter((f: Any) => xw.some((x: Any) => x.fw === f[0])).map((f: Any) => <button key={f[0]} type="button" className={'btn sm' + (fw === f[0] ? ' on' : '')} onClick={() => { st.xwf = f[0]; redraw(); }}>{f[1]} <span className="mono-muted">{xw.filter((x: Any) => x.fw === f[0]).length}</span></button>)}
          <span className="tabsp" /><Btn cls="sm" onClick={() => exportDialog('xw')}>Export</Btn></div>}
        {rows.length ? <SortTable k="xw" cols={cols} rows={rows} rowAttrs={r => ({ cls: 'xwr-' + r.status })} /> : <p className="mono-muted">No frameworks are switched on. Pick them in Settings.</p>}</div>
      <div className="fig"><Tab n="4.3" title={'What is in the ' + m.scopeName} cap={<>{A.plural(inH.length, 'host')} in scope and {A.plural(conn.length, 'host')} connected or security-impacting. A host is in scope by its network unless its own record says otherwise.</>} />
        <SortTable k="scope" rows={inH} rowAttrs={r => ({ id: r.id })} cols={[['id', 'ID', 'nw mono-muted', r => r.id, r => r.id], ['n', 'Host', '', r => r.name, r => r.name], ['a', 'Address', 'nw', r => r.address || '', r => r.address],
          ['s', 'Network', '', r => A.nameOf(r.subnet), r => <Ref id={r.subnet} />], ['w', 'In scope by', '', r => r.scope ? 0 : 1, r => r.scope ? 'Its own record' : 'Its network'],
          ['f', 'Data flows', 'r', r => DB.flows.filter((f: Any) => f.from === r.id || f.to === r.id).length, r => DB.flows.filter((f: Any) => f.scoped && (f.from === r.id || f.to === r.id)).length || <span className="mono-muted">·</span>],
          ['c', 'Network scope', '', r => (A.subnetOf(r) || {}).scope || '', r => <ScopeTag sc={(A.subnetOf(r) || {}).scope || ''} />]]} /></div>
      {rev ? <ReviewForm close={() => setRev(false)} /> : null}
    </Page>);
}
