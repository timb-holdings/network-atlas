// The Network Atlas's exports: the full report as PDF or HTML, a CSV of every list,
// the reach matrix, coverage and findings, and the register as JSON.
import { useRef, useState, type ReactElement } from 'react';
import { fonts, renderOff } from '../app/Report';
import { Fld, Modal } from '../app/Forms';
import { ATLAS_CSS } from './atlas.css.generated';
import { CoverageSheet, CredSheet, DeceptionSheet, FindingsSheet, PathSheet, SegSheet } from './Analysis';
import { AuditSheet } from './Audit';
import { DfdSheet, DfdSVG, NetDiagramSheet, NetDiagramSVG, ndViews, SitesSVG } from './Diagrams';
import { SimSheet } from './Sim';
import { briefingHTML, buildBriefing } from './briefing';
import { MapSVG } from './MapSheet';
import { REG_TABS, RegTable } from './Register';
import { SevTag, Tab, Tiles, useAA, type Any, type Ctx } from './ui';

export const REPORT_SECTIONS: [string, string, boolean][] = [
  ['summary', 'Executive summary', true], ['map', 'Fig. 1 Network map', true], ['netdiag', 'Fig. 2 Network diagram', true], ['dfd', 'Fig. 3 Data flow diagram', true], ['audit', 'Audit crosswalk', true], ['seg', 'Segmentation', true], ['paths', 'Attack paths', true], ['creds', 'Credentials', true],
  ['coverage', 'Sensor coverage', true], ['deception', 'Deception', true], ['sim', 'Simulation (the run on screen, or the last saved)', false], ['findings', 'Findings', true], ['register', 'Register tables', false], ['history', 'Revision history', true]];
const SHEETS: Record<string, () => ReactElement> = { seg: () => <SegSheet />, paths: () => <PathSheet />, creds: () => <CredSheet />, coverage: () => <CoverageSheet />, deception: () => <DeceptionSheet />, findings: () => <FindingsSheet />,
  netdiag: () => <NetDiagramSheet view={WIDE} />, dfd: () => <DfdSheet view={WIDE} />, audit: () => <AuditSheet />, sim: () => <SimSheet /> };

function Cover({ opts, scopeText, draft }: { opts: Any; scopeText: string; draft: boolean }) {
  const { A } = useAA();
  const m = A.DB.meta;
  return (
    <div className="rtb">
      <div className="rt"><div className="lbl">Report · {opts.forOrg || m.org}</div><div className="ttl">{m.title || 'Network Atlas'} <i>where an attacker can go</i></div><div>{scopeText}</div></div>
      <div><div className="lbl">Revision</div><div className="v">{m.revision}{draft ? ' draft' : ''}</div></div>
      <div><div className="lbl">Dated</div><div className="v">{A.fmtD(m.updated)}</div></div>
      <div><div className="lbl">Prepared by</div><div className="v">{m.preparedBy}</div></div>
      <div><div className="lbl">Marking</div><div className="v">{opts.mark || 'None'}</div></div>
    </div>);
}

function Summary({ opts, scopeText, draft }: { opts: Any; scopeText: string; draft: boolean }) {
  const { A } = useAA();
  const K = A.kpiData(), r = K.route, cv = K.cov, top = K.F.filter((f: Any) => f.sev === 'Critical' || f.sev === 'High').slice(0, 10);
  return (
    <section className="rcover">
      <Cover opts={opts} scopeText={scopeText} draft={draft} />
      <Tiles list={[['Hosts', K.hosts, false, K.decoys + ' decoys'], ['Path to objective', r ? (r.reached ? A.plural(r.hops, 'hop') : 'None') : 'Not set', !!(r && r.reached), r ? A.trunc(r.o.name, 24) : ''],
        ['First tripwire', r && r.tripwire != null ? 'hop ' + r.tripwire : 'None', !!(r && r.reached && (r.tripwire == null || r.tripwire >= r.hops))], ['Coverage', cv.pl ? cv.pct + '%' : 'None', !cv.pl || cv.pct < (+A.DB.meta.coverageTarget || 0), cv.pl ? cv.pl.name : ''],
        ['Tier 0 outside tier 0', K.tier0, K.tier0 > 0], ['Findings', K.ch.length, K.ch.length > 0, 'critical or high']]} />
      <div className="rsum">
        <div><h2><b>1</b>Highest-severity findings</h2>
          {top.length ? <ol className="kf">{top.map((f: Any) => <li key={f.key}><SevTag s={f.sev} /> <b>{f.title}</b>. <span className="mono-muted">{f.detail}</span></li>)}</ol> : <p>None open.</p>}</div>
        <div><h2><b>2</b>The path</h2>
          {r ? (r.reached ? <p>{r.f.name} reaches {r.o.name} in {A.plural(r.hops, 'hop')}: {r.path.map((s: Any) => A.nameOf(s.host)).join(' → ')}. {r.tripwire != null ? 'The first tripwire is at hop ' + r.tripwire + '.' : 'Nothing on the way would raise an alarm.'} {r.choke.filter((c: Any) => c.cut).length ? 'Every path goes through ' + r.choke.filter((c: Any) => c.cut).map((c: Any) => A.nameOf(c.host)).join(' and ') + '.' : ''}</p>
            : <p>{r.f.name} does not reach {r.o.name}.</p>) : <p>No foothold or objective is recorded.</p>}
          <h2 style={{ marginTop: 12 }}><b>3</b>Method</h2>
          <p>Every figure is worked out from the register by fixed rules. Firewall rules apply in order, then the default. An attacker keeps every credential found on a host it holds and moves on a lateral service where one of them logs on; a domain-wide credential works wherever it can reach. Coverage follows where each sensor sits. The same register always gives the same report.</p></div>
      </div>
    </section>);
}

export async function buildReport(ctx: Ctx, opts: Any) {
  const { A, st } = ctx;
  const keep = { q: st.q, subnet: st.subnet, vlan: st.vlan, kind: st.kind, cov: st.cov, flag: st.flag, sel: st.sel, sort: st.sort, open: st.open, pin: st.pin, fsev: st.fsev, fcat: st.fcat, chk: st.chk, ndSite: st.ndSite };
  if (opts.scope !== 'filter') { st.q = ''; st.subnet = ''; st.vlan = ''; st.kind = ''; st.cov = ''; st.flag = false; }
  st.sel = null; st.sort = {}; st.pin = null; st.fsev = ''; st.fcat = ''; st.chk = null;
  const body: string[] = [], draft = A.isDirty(), gen = new Date(), esc = A.esc;
  const off = (el: ReactElement) => renderOff(ctx, el);
  A.bust();
  try {
    const scopeText = opts.scope === 'filter' ? 'Filtered view: ' + [st.subnet && ('subnet ' + st.subnet), st.vlan && ('VLAN ' + st.vlan), st.kind && ('kind ' + st.kind), st.cov && ('coverage ' + st.cov), st.flag && 'path and critical or high findings only', st.q && ('search “' + st.q + '”')].filter(Boolean).join(', ') : 'Whole register';
    if (opts.bare) { /* a diagram on its own: no cover */ }
    else if (opts.sections.indexOf('summary') >= 0) body.push(off(<Summary opts={opts} scopeText={scopeText} draft={draft} />));
    else body.push(off(<section className="rcover slim"><Cover opts={opts} scopeText={scopeText} draft={draft} /></section>));
    REPORT_SECTIONS.forEach(s => {
      if (opts.sections.indexOf(s[0]) < 0) return;
      if (s[0] === 'map') { st.open = {}; body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">SHEET 01</div><h1>Network map</h1><p>Subnets from the least trusted to the most, under their sites, with the worked-out attack path and each host\'s sensor coverage.</p></div>' + off(<MapSVG hostW={1420} />) + '</div></section>'); }
      else if (s[0] === 'netdiag') netViews(A, opts.ndView ?? st.ndSite ?? '').forEach(v => { st.ndSite = v; body.push('<section class="rsec">' + off(SHEETS.netdiag()) + '</section>'); });
      else if (SHEETS[s[0]]) body.push('<section class="rsec">' + off(SHEETS[s[0]]()) + '</section>');
      else if (s[0] === 'register') body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">SHEET 05</div><h1>Register</h1></div>' + REG_TABS.map((r, i) => '<div class="fig">' + off(<><Tab n={'5.' + (i + 1)} title={r[1]} /><RegTable which={r[0]} /></>) + '</div>').join('') + '</div></section>');
      else if (s[0] === 'history') {
        const H = (ctx.history || []).slice(0, 25);
        body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">APPENDIX A</div><h1>Revision history</h1><p>The ' + A.plural(H.length, 'most recent revision') + ', newest first.</p></div>' +
          (H.length ? H.map((r: Any) => '<div class="rev"><div class="revh"><b>Rev. ' + esc(r.rev) + '</b> · ' + esc(A.fmtD(String(r.date).slice(0, 10))) + (r.by ? ' · ' + esc(r.by) : '') + (r.note ? ' · <i>' + esc(r.note) + '</i>' : '') + ' <span class="mono-muted">' + A.plural(r.total || 0, 'change') + '</span></div>' +
            ((r.changes || []).length ? '<ul class="chg">' + r.changes.slice(0, 30).map((c: string) => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '') + '</div>').join('') : '<p class="mono-muted">No revisions recorded.</p>') +
          (draft ? '<h2 style="margin-top:14px"><b>DRAFT</b>Changes not yet saved</h2><ul class="chg">' + A.diffLines(A.BASE, A.DB).map((l: Any) => '<li class="c-' + l.t + '">' + esc(l.text) + '</li>').join('') + '</ul>' : '') + '</div></section>');
      }
    });
  } finally { Object.assign(st, keep); A.bust(); }
  const title = esc((opts.forOrg || A.DB.meta.org) + ' · Network Atlas · Rev. ' + A.DB.meta.revision + (draft ? ' draft' : '')), mark = esc(opts.mark || '');
  return '<!DOCTYPE html>\n<html lang="en-GB" data-plate="paper">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + title + '</title>\n' + (await fonts()) + '\n<style>' + ATLAS_CSS + A.REPORT_CSS + '</style>\n</head>\n<body class="report">\n' +
    '<div class="screen-note">Print or save as PDF from your browser (Cmd+P or Ctrl+P). Landscape and background graphics are set for you.</div>' +
    body.map(b => b.replace(/^<section class="(rsec|rcover[^"]*)">/, x => x + '<div class="rfoot"><span>' + title + '</span><span>' + mark + '</span><span>Generated ' + esc(A.fmtDate(gen)) + '</span></div>')).join('\n') + '\n</body>\n</html>\n';
}

/** the network diagram views an export holds: one, or the overview followed by each site */
export function netViews(A: Any, v: string) {
  if (v === '__each') return A.DB.sites.length ? ['__sites', ...A.DB.sites.map((x: Any) => x.id)] : [''];
  return [ndViews(A).some(x => x[0] === v) ? v : ''];
}

const WIDE = { current: { clientWidth: 1420 } } as unknown as React.RefObject<HTMLDivElement>;

/** one audit diagram as a standalone SVG file, its styles inside it */
export function diagramSVG(ctx: Ctx, which: string, view = '') {
  const site = view && view !== '__sites' ? view : undefined;
  const html = renderOff(ctx, which !== 'net' ? <DfdSVG hostW={1420} idp="dfx" /> : view === '__sites' ? <SitesSVG hostW={1420} /> : <NetDiagramSVG hostW={1420} all site={site} />);
  const svg = html.slice(html.indexOf('<svg'), html.lastIndexOf('</svg>') + 6);
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + svg.replace(/^<svg([^>]*)>/, m => m + '<style><![CDATA[' + ATLAS_CSS + ']]></style>') + '\n';
}

export function ExportDialog({ close, vendor }: { close(): void; vendor?: string }) {
  const ctx = useAA();
  const { A, desktop, saveFile, flash } = ctx;
  const form = useRef<HTMLFormElement>(null);
  const [fmt, setFmt] = useState(() => { const v = vendor || (desktop ? 'pdf' : 'html'); return !desktop && /:pdf$/.test(v) ? v.replace(/pdf$/, 'html') : v; });
  const [err, setErr] = useState('');
  const [ndv, setNdv] = useState<string>(ctx.st.ndSite || '');
  const [busy, setBusy] = useState(false);
  const EXPORTS: [string, [string, string, string?][]][] = [
    ['Report', [['pdf', 'Full report: PDF', 'desk'], ['html', 'Full report: print-ready HTML']]],
    ['Briefing pack', [['brief:pdf', 'Briefing with citations: PDF', 'desk'], ['brief:html', 'Briefing with citations: print-ready HTML'], ['brief:json', 'Briefing with citations: JSON']]],
    ['Audit evidence', [['d:net:pdf', 'Network diagram: PDF', 'desk'], ['d:net:html', 'Network diagram: print-ready HTML'], ['d:net:svg', 'Network diagram: SVG'],
      ['d:dfd:pdf', 'Data flow diagram: PDF', 'desk'], ['d:dfd:html', 'Data flow diagram: print-ready HTML'], ['d:dfd:svg', 'Data flow diagram: SVG'],
      ['xw', 'Audit crosswalk: CSV'], ['cross', 'Connections across the scope boundary: CSV'], ['flows', 'Data flows with their rules: CSV']]],
    ['Analysis', [['reach', 'Reach between subnets: CSV'], ['coverage', 'Sensor coverage by host: CSV'], ['findings', 'Findings: CSV']]],
    ['Registers', A.CSV_KINDS.map((k: string) => ['k:' + k, A.KIND_NAME[k][0] + 's: CSV']).concat([['json', 'Whole register: JSON (loads back into the atlas)']])]];
  const rep = fmt === 'html' || fmt === 'pdf';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = A.formVals(form.current), name = A.fileStem();
    const opts = { scope: v.scope, sections: v.sec || [], mark: (v.mark || '').trim(), forOrg: (v['for'] || '').trim(), ndView: ndv };
    let out: { name: string; text: string; pdf?: boolean; html?: boolean };
    try {
      if (v.fmt.indexOf('k:') === 0) { const k = v.fmt.slice(2); out = { name: name + '-' + A.KIND_NAME[k][1].replace(/ /g, '-') + '.csv', text: A.kindCSV(k, k === 'host' && v.scope === 'filter' ? A.visibleHosts().map((h: Any) => h.id) : null) }; }
      else if (v.fmt === 'reach') out = { name: name + '-reach.csv', text: A.reachCSV() };
      else if (v.fmt === 'coverage') out = { name: name + '-coverage.csv', text: A.coverageCSV() };
      else if (v.fmt === 'findings') out = { name: name + '-findings.csv', text: A.findingsCSV() };
      else if (v.fmt === 'json') out = { name: name + '.json', text: JSON.stringify(A.DB, null, 1) };
      else if (v.fmt.indexOf('brief:') === 0) {
        const kind = v.fmt.slice(6), b = buildBriefing(A);
        out = kind === 'json' ? { name: name + '-briefing.json', text: JSON.stringify(b, null, 1) } : { name: name + '-briefing.' + kind, text: briefingHTML(A, b, ATLAS_CSS + A.REPORT_CSS, await fonts(), opts.mark), pdf: kind === 'pdf', html: kind !== 'pdf' };
      }
      else if (v.fmt === 'xw') out = { name: name + '-crosswalk.csv', text: A.crosswalkCSV() };
      else if (v.fmt === 'cross') out = { name: name + '-scope-crossings.csv', text: A.crossingsCSV() };
      else if (v.fmt === 'flows') out = { name: name + '-data-flows.csv', text: A.flowsCSV() };
      else if (v.fmt.indexOf('d:') === 0) {
        const [, which, kind] = v.fmt.split(':');
        const vtag = which !== 'net' || !ndv ? '' : ndv === '__each' ? '-all-sites' : ndv === '__sites' ? '-sites-overview' : '-' + String(A.nameOf(ndv)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const stem = name + (which === 'net' ? '-network-diagram' : '-data-flow-diagram') + vtag;
        if (kind === 'svg' && which === 'net' && ndv === '__each') { setErr('An SVG holds one drawing. Pick one view, or choose PDF or HTML for the overview and each site.'); return; }
        if (kind === 'svg') out = { name: stem + '.svg', text: diagramSVG(ctx, which, ndv) };
        else { setBusy(true); out = { name: stem + '.' + kind, text: await buildReport(ctx, { ...opts, bare: true, scope: 'all', sections: [which === 'net' ? 'netdiag' : 'dfd'] }), pdf: kind === 'pdf', html: kind !== 'pdf' }; }
      }
      else {
        if (!opts.sections.length) { setErr('Pick at least one section.'); return; }
        setBusy(true);
        out = { name: name + '-report.' + (v.fmt === 'pdf' ? 'pdf' : 'html'), text: await buildReport(ctx, opts), pdf: v.fmt === 'pdf', html: v.fmt !== 'pdf' };
      }
    } catch (er) { setBusy(false); setErr('Could not build the export: ' + ((er as Error)?.message || er)); return; }
    try {
      if (out.pdf) flash('Building the PDF…');
      const p = await saveFile(out.name, out.text, { html: out.html, pdf: out.pdf });
      setBusy(false);
      if (!p) { setErr('Export cancelled.'); return; }
      close(); flash(desktop ? (out.pdf ? 'Saved ' + p + '.' : 'Exported to ' + p + (out.html ? '. Opened in your browser: print to save as PDF.' : '.')) : 'Exported ' + p + '.', 'ok');
    } catch (er) { setBusy(false); setErr(out.pdf ? 'PDF failed: ' + er + '. Choose the HTML report instead and print it from your browser.' : 'Export failed: ' + er); }
  };
  return (
    <Modal>
      <div className="mhd"><span className="sn">EXPORT</span><h3>Export from {A.DB.meta.org}, rev. {A.DB.meta.revision}</h3></div>
      <form id="exf" ref={form} onSubmit={submit}>
        <div className="fg">
          <Fld label="Format" wide={2}><select name="fmt" value={fmt} onChange={e => setFmt(e.target.value)}>{EXPORTS.map(g => <optgroup key={g[0]} label={g[0]}>{g[1].filter(o => o[2] !== 'desk' || desktop).map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</optgroup>)}</select></Fld>
          {A.DB.sites.length ? <label className="fl w2" style={{ display: rep || fmt.indexOf('d:net:') === 0 ? '' : 'none' }}><span>Network diagram view</span><select name="ndview" id="exndv" value={ndv} onChange={e => setNdv(e.target.value)}>
            {ndViews(A).map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}<option value="__each">Sites overview, then each site</option></select></label> : null}
          <label className="fl w2" style={{ display: rep || fmt === 'k:host' ? '' : 'none' }}><span>Scope</span><select name="scope" defaultValue="all"><option value="all">Whole register</option><option value="filter">{'Current filter only' + (A.filtersOn() ? '' : ' (no filter set)')}</option></select></label>
          <div className="fl wide" id="exsec" style={{ display: rep ? '' : 'none' }}><span>Report sections</span>
            <div className="cks">{REPORT_SECTIONS.map(s => <label key={s[0]} className="ck"><input type="checkbox" name="sec" value={s[0]} defaultChecked={s[2]} /> <span>{s[1]}</span></label>)}</div></div>
          <Fld label="Classification marking" wide={2} hint="printed on every page"><input name="mark" type="text" defaultValue="Confidential" /></Fld>
          <Fld label="Prepared for" wide={2}><input name="for" type="text" defaultValue={A.DB.meta.org || ''} /></Fld>
        </div>
        {A.isDirty() ? <p className="bad">You have unsaved changes. The export includes them and is labelled as a draft of rev. {Number(A.BASE.meta.revision) + 1}.</p> : null}
        <div className="ferr" id="ferr">{err}</div>
        <div className="macts"><span className="tabsp" /><button className="btn" type="button" onClick={close}>Cancel</button><button className="btn pri" type="submit" disabled={busy}>{busy ? 'Working…' : 'Export'}</button></div>
      </form>
    </Modal>);
}
