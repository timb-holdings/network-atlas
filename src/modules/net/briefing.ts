// The briefing pack: a short account of where the network stands, every claim tied to
// the record, finding or run it rests on. It comes as print-ready HTML and as JSON.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
const SHEET: Record<string, [string, string]> = { host: ['05', 'Register'], subnet: ['05', 'Register'], rule: ['05', 'Register'], holding: ['08', 'Credentials'], principal: ['08', 'Credentials'],
  foothold: ['07', 'Attack paths'], objective: ['07', 'Attack paths'], placement: ['09', 'Sensor coverage'], flow: ['03', 'Data flow diagram'], device: ['02', 'Network diagram'], run: ['11', 'Simulation'] };
const FCAT_SHEET: Record<string, [string, string]> = { aud: ['04', 'Audit crosswalk'], seg: ['06', 'Segmentation'], path: ['07', 'Attack paths'], cred: ['08', 'Credentials'], cov: ['09', 'Sensor coverage'], dec: ['10', 'Deception'] };

export function buildBriefing(A: Any) {
  const cites: Any[] = [], ix: Record<string, number> = {};
  const cite = (key: string, entry: () => Any) => { if (ix[key] == null) { ix[key] = cites.length + 1; cites.push({ n: ix[key], ...entry() }); } return ix[key]; };
  const rec = (id: string) => cite('r:' + id, () => { const k = A.kindOf(id) || 'record', s = SHEET[k] || ['05', 'Register']; return { kind: A.KIND_NAME[k] ? A.KIND_NAME[k][0] : k, id, label: A.label(id), sheet: s[0], sheetName: s[1] }; });
  const fnd = (f: Any) => cite('f:' + f.key, () => { const s = FCAT_SHEET[f.cat] || ['14', 'Findings']; return { kind: 'Finding', id: f.ref, label: f.title, sheet: s[0], sheetName: s[1], severity: f.sev }; });
  const sheet = (no: string, name: string) => cite('s:' + no, () => ({ kind: 'Sheet', id: no, label: name, sheet: no, sheetName: name }));
  const P = (text: string, c: number[]) => ({ text, cites: Array.from(new Set(c)).sort((a, b) => a - b) });
  const m = A.DB.meta, K = A.kpiData(), r = K.route, cv = K.cov, xw = A.crosswalk(), gaps = xw.filter((x: Any) => x.status === 'gap');
  const sections: Any[] = [];
  // where things stand
  const pos: Any[] = [];
  if (r) {
    pos.push(r.reached ? P(r.f.name + ' reaches ' + r.o.name + ' in ' + A.plural(r.hops, 'hop') + ': ' + r.path.map((s: Any) => A.nameOf(s.host)).join(', then ') + '. ' +
      (r.tripwire != null ? 'The first decoy or honey credential sits at hop ' + r.tripwire + '.' : 'Nothing on the way would raise an alarm.'), [rec(r.f.id), rec(r.o.id), ...r.path.map((s: Any) => rec(s.host)), sheet('07', 'Attack paths')])
      : P(r.f.name + ' does not reach ' + r.o.name + ' under the recorded rules and credentials.', [rec(r.f.id), rec(r.o.id)]));
    const cut = r.choke.filter((c: Any) => c.cut);
    if (cut.length) pos.push(P('Every path from the foothold passes through ' + cut.map((c: Any) => A.nameOf(c.host)).join(' and ') + '.', cut.map((c: Any) => rec(c.host))));
  }
  if (cv.pl) pos.push(P('Under ' + cv.pl.name + ', sensors watch ' + cv.pct + '% of hosts and ' + cv.crownMon + ' of ' + cv.crown + ' crown hosts, against a target of ' + m.coverageTarget + '%.', [rec(cv.pl.id), sheet('09', 'Sensor coverage')]));
  pos.push(P(xw.length + ' audit requirements are tested: ' + xw.filter((x: Any) => x.status === 'met').length + ' met, ' + xw.filter((x: Any) => x.status === 'partial').length + ' partly met and ' + gaps.length + ' gaps.', [sheet('04', 'Audit crosswalk')]));
  sections.push({ title: 'Where the network stands', paras: pos });
  // the risks
  const top = K.F.filter((f: Any) => f.sev === 'Critical' || f.sev === 'High').slice(0, 8);
  sections.push({ title: 'The highest risks', paras: top.length ? top.map((f: Any) => P(f.sev + ': ' + f.title + '. ' + f.detail, [fnd(f)].concat(f.id !== 'meta' && A.kindOf(String(f.id).split(/[>:]/)[0]) ? [rec(String(f.id).split(/[>:]/)[0])] : []))) : [P('No critical or high finding is open.', [sheet('14', 'Findings')])] });
  // simulation
  const run = A.DB.runs[A.DB.runs.length - 1];
  if (run) {
    const x = run.result;
    sections.push({ title: 'How attackers fared in simulation', paras: [P(x.persona.name + ', run ' + x.n + ' times from seed ' + run.cfg.seed + ', reached the objective unseen in ' + x.rate.reached + '% of runs; a sensor saw it first in ' + x.rate.caught + '% and a decoy caught it first in ' + x.rate.tripped + '%.' +
      (x.firstAlarm != null ? ' The median first alarm came at move ' + x.firstAlarm + '.' : '') + (x.stoppedAt[0] ? ' Runs were most often stopped at ' + A.nameOf(x.stoppedAt[0].host) + '.' : ''),
      [cite('run:' + run.id, () => ({ kind: 'Saved run', id: run.id, label: run.name + ', ' + x.n + ' runs, seed ' + run.cfg.seed + ', register revision ' + run.revision, sheet: '11', sheetName: 'Simulation' }))].concat(x.stoppedAt[0] && A.kindOf(x.stoppedAt[0].host) ? [rec(x.stoppedAt[0].host)] : []))] });
  }
  // audit gaps
  if (gaps.length) sections.push({ title: 'Audit gaps', paras: gaps.map((g: Any) => P(g.fwName + ' ' + g.ref + ', ' + g.title.charAt(0).toLowerCase() + g.title.slice(1) + ': ' + (g.miss || g.open.slice(0, 3).map((f: Any) => f.title.toLowerCase()).join('; ')) + '.', [sheet('04', 'Audit crosswalk')].concat(g.open.slice(0, 3).map(fnd)))) });
  // what would change it
  const acts: Any[] = [];
  K.F.forEach((f: Any) => {
    const id = String(f.id).split(/[>:]/)[0];
    const say: Record<string, string> = { tier0: 'Remove the domain-wide credential from ' + A.label(f.id), crown: 'Put a sensor on ' + A.nameOf(f.id), pathgap: 'Put a sensor on ' + A.nameOf(f.id) + ', on the attack path',
      'flow-clear': 'Encrypt ' + f.id, 'flow-blocked': 'Reconcile ' + f.id + ' with the rules', 'rule-need': 'Record the business need for ' + f.id + ' or remove it', 'dev-review': 'Review the configuration of ' + A.nameOf(f.id),
      'scope-leak': 'Close what lets ' + A.nameOf(id) + ' reach the ' + m.scopeName, direct: 'Put a DMZ between the internet and ' + A.nameOf(String(f.id).split('>')[1] || id), choke: 'Watch ' + A.nameOf(String(f.id).split(':').pop()) + ' closely, or put a decoy beside it' };
    if (say[f.code] && acts.length < 10) acts.push(P(say[f.code] + '.', [fnd(f)].concat(A.kindOf(id) ? [rec(id)] : [])));
  });
  if (acts.length) sections.push({ title: 'What would change it', paras: acts });
  return { format: 'netatlas-briefing', version: 1, title: (m.org ? m.org + ': ' : '') + 'network briefing', org: m.org, revision: m.revision, draft: A.isDirty(), dated: A.isoToday(),
    preparedBy: m.preparedBy, timeContext: A.st.timeCtx ? A.nameOf(A.st.timeCtx) : 'Any time', sections, citations: cites };
}

export function briefingHTML(A: Any, b: Any, css: string, fontsHtml: string, mark: string) {
  const esc = A.esc, sup = (c: number[]) => c.length ? '<sup>[' + c.join(', ') + ']</sup>' : '';
  return '<!DOCTYPE html>\n<html lang="en-GB" data-plate="paper">\n<head>\n<meta charset="utf-8">\n<title>' + esc(b.title) + '</title>\n' + fontsHtml + '\n<style>' + css + '.brief{max-width:780px;margin:0 auto;padding:28px 36px;font-size:11pt;line-height:1.5}.brief h1{font-size:20pt;margin:4px 0 2px}.brief h2{margin-top:20px}.brief sup{color:var(--g2);font-size:8pt}.brief ol.cites{font-size:9pt}.brief .meta{color:var(--ink2);font-size:9pt}</style>\n</head>\n<body class="report">\n' +
    '<div class="screen-note">Print or save as PDF from your browser (Cmd+P or Ctrl+P).</div>' +
    '<div class="brief"><div class="sn">BRIEFING' + (mark ? ' · ' + esc(mark).toUpperCase() : '') + '</div><h1>' + esc(b.title) + '</h1>' +
    '<p class="meta">Network Atlas, revision ' + esc(b.revision) + (b.draft ? ' (draft)' : '') + ', ' + esc(A.fmtD(b.dated)) + (b.preparedBy ? ', prepared by ' + esc(b.preparedBy) : '') + '. Time of day: ' + esc(b.timeContext) + '. Numbers in brackets cite the record, finding or run each statement rests on.</p>' +
    b.sections.map((s: Any, i: number) => '<h2><b>' + (i + 1) + '</b>' + esc(s.title) + '</h2>' + (s.paras.length > 1 && i > 0 ? '<ul>' + s.paras.map((p: Any) => '<li>' + esc(p.text) + sup(p.cites) + '</li>').join('') + '</ul>' : s.paras.map((p: Any) => '<p>' + esc(p.text) + sup(p.cites) + '</p>').join(''))).join('') +
    '<h2><b>' + (b.sections.length + 1) + '</b>Citations</h2><ol class="cites">' + b.citations.map((c: Any) => '<li>' + esc(c.kind) + ' <b>' + esc(c.id) + '</b> ' + esc(c.label) + (c.severity ? ' (' + esc(c.severity) + ')' : '') + '. Sheet ' + esc(c.sheet) + ', ' + esc(c.sheetName) + '.</li>').join('') + '</ol></div>\n</body>\n</html>\n';
}
