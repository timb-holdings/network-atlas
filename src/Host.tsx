// The page: one atlas, in the shell it shares with the desktop app, on the browser backend.
import { useEffect, useMemo, useState } from 'react';
import { boot, api, clearAll, demo, keep_, keeping, unkept } from './api';
import { ATLAS } from './atlas';
import { CONFIG } from './config';
import { asCore } from './modules/kit/ui';
import { Shell, type AtlasConfig } from './modules/kit/Shell';
import type { Client } from './types';

/** the change list for a revision, worked out by the atlas's own engine */
function diff(before: unknown, after: unknown): string[] {
  const E = asCore(CONFIG.create(JSON.parse(JSON.stringify(before))), ATLAS.id);
  const lines = E.diffLines(E.normalise(JSON.parse(JSON.stringify(before))), E.normalise(JSON.parse(JSON.stringify(after)))) as { text?: string }[];
  return lines.map(l => String(l.text ?? l));
}

export function Host() {
  const [s, setS] = useState<{ client: Client; base: Client; rev: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const cfg = useMemo<AtlasConfig>(() => ({ ...CONFIG, views: CONFIG.views.filter(v => !ATLAS.drop.includes(v[0])) }), []);
  useEffect(() => { document.title = ATLAS.name; boot(diff).then(setS).catch(e => setErr(String((e as Error).message || e))); }, []);
  const fail = (e: unknown) => { const m = String((e as Error)?.message || e); if (m !== 'cancelled') setErr(m); };
  const [kept, setKept] = useState(false);
  useEffect(() => { if (s) setKept(keeping()); }, [s]);
  // with nothing kept, leaving or refreshing loses the work: the browser asks first
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (unkept()) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, []);
  const toggle = async (on: boolean) => {
    if (!on && !window.confirm('Stop keeping this register in this browser?\n\nWhat this browser holds for the ' + ATLAS.name + ' is removed now. The register stays on screen until you refresh or close the page; save it with Export JSON file on the Data sheet to keep a copy.')) return;
    setKept(on); // tick at once; undone below if the browser refuses
    try { await keep_(on); } catch (e) { setKept(!on); fail(e); }
  };
  const reset = async () => { if (!window.confirm('Start again from the sample?\n\nThis forgets the register and every revision this browser keeps for the ' + ATLAS.name + '. Save the register to a file from the Data sheet first if you want it.')) return; await clearAll(); location.reload(); };
  return (
    <>
      <main className="webmain">
      <h1 className="webh1">{ATLAS.name}</h1>
      {s ? <Shell cfg={cfg} client={s.client} base={s.base} rev={s.rev}
        setClient={c => setS(x => x && { ...x, client: c })}
        onSave={async (note, c) => { const h = await api().Save(JSON.stringify(c), s.rev, note); setS({ client: c, base: c, rev: h.rev }); }}
        onRestore={js => setS(x => x && { ...x, client: JSON.parse(js) })}
        onSelect={() => undefined} onError={fail} /> : null}
      </main>
      {err ? <div className="webmsg" role="alert"><span>{err}</span>
        <button type="button" onClick={() => setErr(null)}>Close</button>
        {!s ? <button type="button" onClick={reset}>Start again from the sample</button> : null}</div> : null}
      <footer className="webfoot">{demo()
        ? <>Demo: nothing is kept, and nothing leaves this page. A refresh starts again from the sample; save your work with Export JSON file on the Data sheet.</>
        : <><label className="webkeep"><input type="checkbox" checked={kept} onChange={e => toggle(e.target.checked)} /> Keep in this browser</label>
          {kept ? ' Your register and revisions are kept here, on this computer only; nothing leaves this page.' : ' Off: a refresh or closing the page starts again from the sample. Nothing leaves this page; save your work with Export JSON file on the Data sheet.'}
          {kept ? <button type="button" onClick={reset}>Start again from the sample</button> : null}</>}</footer>
    </>);
}
