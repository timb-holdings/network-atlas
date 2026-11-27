// The Network Atlas's small renderers, with the kit's shared ones.
import type { ReactNode } from 'react';
import { Lnk, useAA, type Any } from '../kit/ui';
export * from '../kit/ui';

/** a host's coverage under the active placement: high, partial or none */
export function CovTag({ id, level }: { id?: string; level?: string }) {
  const { A } = useAA();
  const l = level || (id ? A.covLevel(id) : 'none');
  return <span className="nw"><i className={'cvt cv-' + l} />{({ high: 'High', partial: 'Partial', none: 'None' } as Record<string, string>)[l]}</span>;
}
export function TrustTag({ t }: { t: string }) {
  const { A } = useAA();
  return <span className={t === 'restricted' || t === 'management' ? 'good' : t === 'external' || t === 'dmz' ? 'warnc' : ''}>{A.TRUST_NAME[t] || t || 'Not set'}</span>;
}
export function PrivTag({ p }: { p: string }) {
  const { A } = useAA();
  return <span className={p === 'domain-admin' ? 'bad' : p === 'local-admin' ? 'warnc' : ''}>{A.PRIV_NAME[p] || p || 'Not set'}</span>;
}
/** any record by its name, with its ID muted before it */
export function Ref({ id, none }: { id: string; none?: ReactNode }) {
  const { A } = useAA();
  if (!id) return <span className="mono-muted">{none ?? 'None'}</span>;
  if (id === 'any' || id === '*') return <span>Any</span>;
  if (!A.kindOf(id)) return <span className="bad">{id} (unknown)</span>;
  const l = A.label(id);
  return l === id ? <Lnk id={id} text={id} /> : <><span className="mono-muted">{id}</span> <Lnk id={id} text={l} /></>;
}
export function Refs({ ids, max = 12 }: { ids: string[]; max?: number }) {
  if (!ids || !ids.length) return <span className="mono-muted">None</span>;
  return <>{ids.slice(0, max).map((i, k) => <span key={i}>{k ? ', ' : ''}<Ref id={i} /></span>)}{ids.length > max ? <span className="mono-muted"> and {ids.length - max} more</span> : null}</>;
}
export function KindTag({ h }: { h: Any }) {
  return <span className={h.kind === 'decoy' ? 'good' : ''}>{h.kind}</span>;
}
/** sheet numbers: the diagrams come first, as an auditor reads them */
export const SHEET_NO: Record<string, string> = { map: '01', netdiag: '02', dfd: '03', audit: '04', register: '05', seg: '06', paths: '07', creds: '08', coverage: '09', deception: '10', sim: '11', studio: '12', workbench: '13', findings: '14', revisions: '15' };
export const SHEET_NAME: Record<string, string> = { map: 'Map', netdiag: 'Network diagram', dfd: 'Data flow diagram', audit: 'Audit crosswalk', register: 'Register', seg: 'Segmentation', paths: 'Attack paths',
  creds: 'Credentials', coverage: 'Sensor coverage', deception: 'Deception', sim: 'Simulation', studio: 'Studio', workbench: 'Workbench', findings: 'Findings', revisions: 'Revisions', settings: 'Settings', data: 'Data' };
/** a host's or subnet's place against the scope boundary */
export function ScopeTag({ sc }: { sc: string }) {
  const { A } = useAA();
  return <span className={'sct sc-' + (sc || 'na')}>{A.scopeShort(sc)}</span>;
}
/** a crosswalk status: met, partly met or a gap */
export function XwTag({ s }: { s: string }) {
  const { A } = useAA();
  return <span className={'xw xw-' + s}>{A.XW_NAME[s]}</span>;
}
/** a page with its sheet head */
export function Page({ n, title, lede, wide, children }: { n: string; title: string; lede?: ReactNode; wide?: boolean; children: ReactNode }) {
  return <div className="page" style={wide ? { maxWidth: 'none' } : undefined}><div className="sheethd"><div className="sn">SHEET {n}</div><h1>{title}</h1>{lede ? <p>{lede}</p> : null}</div>{children}</div>;
}
