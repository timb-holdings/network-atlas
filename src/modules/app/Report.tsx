// Export: the printable report, CSVs and JSON (web/js/11-report.js), in React.
// The report draws the same React sheets the app shows, to static markup, then
// strips what is interactive, as the original's renderOff does.
import { useRef, useState, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ATLAS_CSS } from './atlas.css.generated';
import { DepsSheet, FindingsSheet, LifeSheet, OwnSheet, ResSheet } from './Analysis';
import { DossierBody } from './Dossier';
import { Fld, Modal, Sel } from './Forms';
import { MapSVG } from './MapSheet';
import { TimeSheet } from './TimeSheet';
import { REG_TABS, RegTable } from './Register';
import { AA, SevTag, Tab, Tiles, type Any, type Ctx, useAA, WEB } from './ui';

export const REPORT_SECTIONS: [string, string, boolean][] = [
  ['summary', 'Executive summary', true], ['map', 'Fig. 1 Application map', true], ['deps', 'Dependencies and single points of failure', true], ['life', 'Lifecycle and support', true],
  ['res', 'Resilience fit', true], ['own', 'Owners, vendors and cost', true], ['findings', 'Findings', true], ['time', 'TIME quadrant', true], ['register', 'Register tables', true], ['dossiers', 'Application files', true], ['history', 'Revision history', true]];

/** the fonts, inlined, so a report opened from a file or printed headless looks the same */
let fontCSS: string | null = null;
export async function fonts(): Promise<string> {
  if (fontCSS != null) return fontCSS;
  // a single-page build carries its fonts in its own stylesheet, as data: take them from there
  if (WEB) {
    const faces: string[] = [];
    for (const sh of Array.from(document.styleSheets)) { try { for (const r of Array.from(sh.cssRules)) if (r.constructor.name === 'CSSFontFaceRule' && r.cssText.includes('data:')) faces.push(r.cssText); } catch { /* another origin's sheet */ } }
    return (fontCSS = faces.length ? '<style>' + faces.join('\n') + '</style>' : '');
  }
  const faces: [string, number, string, string][] = [['IBM Plex Mono', 400, 'normal', 'ibm-plex-mono-latin-400-normal'], ['IBM Plex Mono', 500, 'normal', 'ibm-plex-mono-latin-500-normal'],
    ['IBM Plex Mono', 600, 'normal', 'ibm-plex-mono-latin-600-normal'], ['IBM Plex Serif', 400, 'italic', 'ibm-plex-serif-latin-400-italic'], ['IBM Plex Serif', 500, 'italic', 'ibm-plex-serif-latin-500-italic'],
    ['IBM Plex Serif', 500, 'normal', 'ibm-plex-serif-latin-500-normal'], ['IBM Plex Serif', 600, 'normal', 'ibm-plex-serif-latin-600-normal']];
  try {
    const out = await Promise.all(faces.map(async ([fam, w, s, f]) => {
      const b = await (await fetch('fonts/' + f + '.woff2')).blob();
      const url = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });
      return `@font-face{font-family:"${fam}";font-weight:${w};font-style:${s};font-display:swap;src:url("${url}") format("woff2")}`;
    }));
    fontCSS = '<style>' + out.join('\n') + '</style>';
  } catch { fontCSS = ''; }
  return fontCSS;
}

export function renderOff(ctx: Ctx, el: ReactElement): string {
  const html = renderToStaticMarkup(<AA.Provider value={{ ...ctx, print: true }}>{el}</AA.Provider>);
  const div = document.createElement('div'); div.innerHTML = html;
  div.querySelectorAll('.scn select,.revnote,.btn,#discard,.mapbar,.subtabs,.scn .chk').forEach(x => x.remove());
  div.querySelectorAll('[tabindex]').forEach(x => x.removeAttribute('tabindex'));
  div.querySelectorAll('[data-fail],[data-scen],#vfile,[data-trace],[data-vfile]').forEach(x => x.remove());
  const svg = div.querySelector('#sch'); if (svg) svg.setAttribute('id', 'rsch');
  return div.innerHTML;
}

function Cover({ opts, scopeText, draft }: { opts: Any; scopeText: string; draft: boolean }) {
  const { A } = useAA();
  const m = A.DB.meta;
  return (
    <div className="rtb">
      <div className="rt"><div className="lbl">Report · {opts.forOrg || m.org}</div><div className="ttl">{m.title || 'Application Atlas'} <i>applications, services and inventory</i></div><div>{scopeText}</div></div>
      <div><div className="lbl">Revision</div><div className="v">{m.revision}{draft ? ' draft' : ''}</div></div>
      <div><div className="lbl">Dated</div><div className="v">{A.fmtD(m.updated)}</div></div>
      <div><div className="lbl">Prepared by</div><div className="v">{m.preparedBy}</div></div>
      <div><div className="lbl">Marking</div><div className="v">{opts.mark || 'None'}</div></div>
    </div>);
}

function Summary({ opts, scopeText, draft }: { opts: Any; scopeText: string; draft: boolean }) {
  const { A } = useAA();
  const { DB } = A;
  const K = A.kpiData(), F = A.activeFindings(), C = A.costs(), SP = A.spofs().filter((s: Any) => !s.internal), nAcc = A.findings().length - F.length;
  const top = F.filter((f: Any) => f.sev === 'Critical' || f.sev === 'High').slice(0, 12);
  const can = (h: number) => isFinite(h) ? A.hrs(h) + ' achievable' : 'no recovery path';
  const gaps = K.gaps.map((a: Any) => { const r = A.resilience(a.id); return a.id + ' ' + a.name + ': RTO ' + A.hrs(r.req.rto) + ' needed, ' + can(r.rto) + (r.rpoGap ? '; RPO ' + A.hrs(r.req.rpo) + ' needed, ' + can(r.rpo) : ''); });
  return (
    <section className="rcover">
      <Cover opts={opts} scopeText={scopeText} draft={draft} />
      <Tiles list={[['Applications', DB.apps.length, false, K.live.length + ' live'], ['Services', DB.services.length, false, ''], ['Inventory records', DB.assets.length, false, A.sum(DB.assets.map((a: Any) => a.count || 1)) + ' units'],
        ['Single points', SP.length, SP.length > 0, 'no redundancy'], ['Out of support', K.eos.length, K.eos.length > 0, 'carrying live apps'], ['RTO or RPO gaps', K.gaps.length, K.gaps.length > 0, ''], ['Run cost', A.moneyK(C.all), false, 'a month']]} />
      <div className="rsum">
        <div><h2><b>1</b>Highest-severity findings</h2>
          <ol className="kf">{top.map((f: Any) => <li key={f.key}><SevTag s={f.sev} /> <b>{f.id ? f.id + ' ' + A.nameOf(f.id) : 'Register'}</b>: {f.title}. <span className="mono-muted">{f.detail}</span></li>)}</ol>
          {F.length > top.length || nAcc ? <p className="mono-muted">{A.plural(F.length, 'open finding') + (nAcc ? ' and ' + nAcc + ' accepted' : '')}; the full list is in the Findings section.</p> : null}</div>
        <div><h2><b>2</b>Where recovery falls short</h2>
          {gaps.length ? <ul className="kf">{gaps.map((g: string, i: number) => <li key={i}>{g}</li>)}</ul> : <p>Every live application can meet its RTO and RPO on the components mapped.</p>}
          <h2 style={{ marginTop: 12 }}><b>3</b>Single points of failure</h2>
          {SP.length ? <ul className="kf">{SP.slice(0, 8).map((s: Any) => <li key={s.id}><b>{s.id + ' ' + A.nameOf(s.id)}</b>: stops {s.b.apps.map((a: Any) => a.id).join(', ')}</li>)}</ul> : <p>None found.</p>}
          <h2 style={{ marginTop: 12 }}><b>4</b>Method</h2>
          <p>Every figure is worked out from the register by fixed rules: failure is propagated through the dependency map, honouring redundancy; recovery and data loss use recorded restore times and backup intervals; severity follows the tier of the most critical live application an item carries. The same register always gives the same report.</p></div>
      </div>
    </section>);
}

/** buildReport */
export async function buildReport(ctx: Ctx, opts: { scope: string; sections: string[]; mark: string; forOrg: string }): Promise<string> {
  const { A, st } = ctx;
  const keep = { q: st.q, unit: st.unit, tier: st.tier, cls: st.cls, site: st.site, flag: st.flag, sel: st.sel, sort: st.sort, reg: st.reg, fsev: st.fsev, fcat: st.fcat };
  if (opts.scope !== 'filter') { st.q = ''; st.unit = ''; st.tier = ''; st.cls = ''; st.site = ''; st.flag = false; }
  st.sel = null; st.sort = {}; st.fsev = ''; st.fcat = '';
  const body: string[] = [], draft = A.isDirty(), gen = new Date(), esc = A.esc;
  const off = (el: ReactElement) => renderOff(ctx, el);
  try {
    const scopeText = opts.scope === 'filter' ? 'Filtered view: ' + [st.unit && ('unit ' + st.unit), st.tier && ('tier ' + st.tier), st.cls && ('class ' + st.cls), st.site && ('site ' + st.site), st.flag && 'critical and high findings only', st.q && ('search “' + st.q + '”')].filter(Boolean).join(', ') : 'Whole register';
    if (opts.sections.indexOf('summary') >= 0) body.push(off(<Summary opts={opts} scopeText={scopeText} draft={draft} />));
    else body.push(off(<section className="rcover slim"><Cover opts={opts} scopeText={scopeText} draft={draft} /></section>));
    A.bust();
    REPORT_SECTIONS.forEach(s => {
      if (opts.sections.indexOf(s[0]) < 0) return;
      if (s[0] === 'map') {
        /* one page per unit, so labels stay legible on paper; an overview first when the whole map is small enough */
        const units: string[] = A.uniq(A.DB.apps.filter(A.appPass).map((a: Any) => A.DB.units.indexOf(a.unit) >= 0 ? a.unit : ''));
        const k2 = { unit: st.unit, open: st.open, shut: st.shut, iso: st.iso, zoom: st.zoom }; st.iso = false; st.zoom = 1;
        const whole = Object.keys(A.mapModel()).length;
        if (whole <= 80 || units.length < 2) body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">SHEET 01</div><h1>Application map</h1><p>Applications on the left, grouped by unit; the shared services, platform and network items they depend on to the right. Lines run from each item to what it depends on.</p></div>' + off(<MapSVG hostW={1420} hostH={0} />) + '</div></section>');
        if (units.length > 1) units.forEach(u => {
          st.unit = u; st.open = {}; st.shut = {}; A.bust();
          body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">SHEET 01 · ' + esc((u || 'No unit').toUpperCase()) + '</div><h1>Application map: ' + esc(u || 'applications with no unit') + '</h1><p>The applications in this unit and everything they depend on.</p></div>' + off(<MapSVG hostW={1420} hostH={0} />) + '</div></section>');
        });
        Object.assign(st, k2); A.bust();
      } else if (s[0] === 'deps') body.push('<section class="rsec">' + off(<DepsSheet />) + '</section>');
      else if (s[0] === 'life') body.push('<section class="rsec">' + off(<LifeSheet />) + '</section>');
      else if (s[0] === 'res') body.push('<section class="rsec">' + off(<ResSheet />) + '</section>');
      else if (s[0] === 'own') body.push('<section class="rsec">' + off(<OwnSheet />) + '</section>');
      else if (s[0] === 'findings') body.push('<section class="rsec">' + off(<FindingsSheet />) + '</section>');
      else if (s[0] === 'time') body.push('<section class="rsec">' + off(<TimeSheet />) + '</section>');
      else if (s[0] === 'register') {
        body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">SHEET 02</div><h1>Register</h1></div>' +
          REG_TABS.map((t, i) => '<div class="fig">' + off(<><Tab n={'2.' + (i + 1)} title={t[1]} /><RegTable which={t[0]} /></>) + '</div>').join('') + '</div></section>');
      }
    });
    if (opts.sections.indexOf('dossiers') >= 0) {
      const apps = A.DB.apps.filter((a: Any) => A.liveApp(a) && A.appPass(a)).sort((a: Any, b: Any) => A.TIER_ORDER.indexOf(a.criticality) - A.TIER_ORDER.indexOf(b.criticality) || a.id.localeCompare(b.id));
      body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">APPENDIX A</div><h1>Application files</h1><p>One file per live application in scope, most critical first.</p></div><div class="dzgrid">' +
        apps.map((a: Any) => '<div class="dzcard">' + off(<DossierBody id={a.id} />) + '</div>').join('') + '</div></div></section>');
    }
    if (opts.sections.indexOf('history') >= 0) {
      const H = (ctx.history || []).slice(0, 25);
      body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">APPENDIX B</div><h1>Revision history</h1><p>The ' + A.plural(H.length, 'most recent revision') + ' of this client, newest first.</p></div>' +
        (H.length ? H.map((r: Any) => '<div class="rev"><div class="revh"><b>Rev. ' + esc(r.rev) + '</b> · ' + esc(A.fmtD(String(r.date).slice(0, 10))) + (r.by ? ' · ' + esc(r.by) : '') + (r.note ? ' · <i>' + esc(r.note) + '</i>' : '') + ' <span class="mono-muted">' + A.plural(r.total || 0, 'change') + '</span></div>' +
          ((r.changes || []).length ? '<ul class="chg">' + r.changes.slice(0, 30).map((c: string) => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '') + '</div>').join('') : '<p class="mono-muted">No revisions recorded.</p>') +
        (draft ? '<h2 style="margin-top:14px"><b>DRAFT</b>Changes not yet saved</h2><ul class="chg">' + A.diffLines(A.BASE, A.DB).map((l: Any) => '<li class="c-' + l.t + '">' + esc(l.text) + '</li>').join('') + '</ul>' : '') + '</div></section>');
    }
  } finally {
    Object.assign(st, keep); A.bust();
  }
  const mark = esc(opts.mark || ''), title = esc((opts.forOrg || A.DB.meta.org) + ' · Application Atlas · Rev. ' + A.DB.meta.revision + (draft ? ' draft' : ''));
  return '<!DOCTYPE html>\n<html lang="en-GB" data-plate="paper">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + title + '</title>\n' + (await fonts()) + '\n<style>' + ATLAS_CSS + A.REPORT_CSS + '</style>\n</head>\n<body class="report">\n' +
    '<div class="screen-note">Print or save as PDF from your browser (Cmd+P or Ctrl+P). Landscape and background graphics are set for you.</div>' +
    body.map(b => b.replace(/^<section class="(rsec|rcover[^"]*)">/, x => x + '<div class="rfoot"><span>' + title + '</span><span>' + mark + '</span><span>Generated ' + esc(A.fmtDate(gen)) + '</span></div>')).join('\n') + '\n</body>\n</html>\n';
}

/** exportDialog */
export function ExportDialog({ close }: { close(): void }) {
  const ctx = useAA();
  const { A, desktop, saveFile, flash } = ctx;
  const form = useRef<HTMLFormElement>(null);
  const [fmt, setFmt] = useState(desktop ? 'pdf' : 'html');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const filtered = A.filtersOn(), dirty = A.isDirty();
  const rep = fmt === 'html' || fmt === 'pdf';
  const formats = (desktop ? [['pdf', 'Report: PDF']] : []).concat([['html', 'Report: print-ready HTML' + (desktop ? '' : ' (save as PDF from the browser)')], ['findings', 'Findings: CSV'], ['app', 'Applications: CSV'], ['svc', 'Services: CSV'],
    ['asset', 'Inventory: CSV'], ['vendor', 'Vendors: CSV'], ['contract', 'Contracts: CSV'], ['edges', 'Dependency links: CSV'], ['json', 'Whole register: JSON (imports into the atlas)']]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = A.formVals(form.current), name = A.fileStem();
    const opts = { scope: v.scope, sections: v.sec || [], mark: (v.mark || '').trim(), forOrg: (v['for'] || '').trim() };
    let ids: Record<string, 1> | null = null;
    if (v.scope === 'filter') { ids = {}; A.DB.apps.forEach((a: Any) => { if (A.appPass(a)) ids![a.id] = 1; }); A.DB.services.concat(A.DB.assets).forEach((o: Any) => { if (A.nodePass(o.id)) ids![o.id] = 1; }); }
    let out: { name: string; text: string; pdf?: boolean; html?: boolean };
    try {
      if (['app', 'svc', 'asset', 'vendor', 'contract'].indexOf(v.fmt) >= 0) out = { name: name + '-' + A.CSV_KIND_NAME[v.fmt] + '.csv', text: A.kindCSV(v.fmt, ids) };
      else if (v.fmt === 'edges') out = { name: name + '-dependencies.csv', text: A.edgesCSV() };
      else if (v.fmt === 'findings') out = { name: name + '-findings.csv', text: A.findingsCSV() };
      else if (v.fmt === 'json') out = { name: name + '.json', text: JSON.stringify(A.DB, null, 1) };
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
    } catch (er) { setBusy(false); setErr((out.pdf ? 'PDF failed: ' + er + '. Choose the HTML report instead and print it from your browser.' : 'Export failed: ' + er)); }
  };
  return (
    <Modal>
      <div className="mhd"><span className="sn">EXPORT</span><h3>Export from {A.DB.meta.org}, rev. {A.DB.meta.revision}</h3></div>
      <form id="exf" ref={form} onSubmit={submit}>
        <div className="fg">
          <Fld label="Format" wide={2}><select name="fmt" value={fmt} onChange={e => setFmt(e.target.value)}>{formats.map(f => <option key={f[0]} value={f[0]}>{f[1]}</option>)}</select></Fld>
          <label className="fl w2" style={{ display: rep || ['app', 'svc', 'asset'].indexOf(fmt) >= 0 ? '' : 'none' }}><span>Scope</span>
            <Sel name="scope" opts={[['all', 'Whole register'], ['filter', 'Current filter only' + (filtered ? '' : ' (no filter set)')]]} val="all" /></label>
          <div className="fl wide" id="exsec" style={{ display: rep ? '' : 'none' }}><span>Report sections</span>
            <div className="cks">{REPORT_SECTIONS.map(s => <label key={s[0]} className="ck"><input type="checkbox" name="sec" value={s[0]} defaultChecked={s[2]} /> <span>{s[1]}</span></label>)}</div></div>
          <Fld label="Classification marking" wide={2} hint="printed on every page"><input name="mark" type="text" defaultValue="Confidential" /></Fld>
          <Fld label="Prepared for" wide={2}><input name="for" type="text" defaultValue={A.DB.meta.org || ''} /></Fld>
        </div>
        {dirty ? <p className="bad">You have unsaved changes. The export includes them and is labelled as a draft of rev. {Number(A.BASE.meta.revision) + 1}.</p> : null}
        <div className="ferr" id="ferr">{err}</div>
        <div className="macts"><span className="tabsp" /><button className="btn" type="button" id="exCan" onClick={close}>Cancel</button><button className="btn pri" type="submit" disabled={busy}>{busy ? 'Working…' : 'Export'}</button></div>
      </form>
    </Modal>);
}
