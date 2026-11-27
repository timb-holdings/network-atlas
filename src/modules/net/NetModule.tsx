// The Network Atlas inside The Atlas Series. There is no web atlas to vendor: the
// engine (engine.ts) works out every figure from the register, and the sheets draw it
// in the atlas family's style, with the network map up front.
import { createNetAtlas } from './engine';
import './atlas.generated.css';
import { AuditSheet } from './Audit';
import { DfdSheet, NetDiagramSheet } from './Diagrams';
import { CoverageSheet, CredSheet, DeceptionSheet, FindingsSheet, PathSheet, SegSheet } from './Analysis';
import { Dossier } from './Dossier';
import { AcceptForm, RecordForm } from './Forms';
import { ImportDialog } from './Import';
import { MapSheet } from './MapSheet';
import { SimSheet } from './Sim';
import { StudioSheet } from './Studio';
import { WorkbenchSheet } from './Workbench';
import { Overlay } from './Overlay';
import { RegisterSheet } from './Register';
import { ExportDialog } from './Report';
import { SettingsSheet } from './Settings';
import { DataSheet, RevisionsSheet } from './Store';
import { Shell, type AtlasConfig, type ShellProps } from '../kit/Shell';
import { SHEET_NO, useAA, type Any } from './ui';

function Filters({ set }: { set(k: string, v: Any): void }) {
  const { A, st } = useAA();
  const DB = A.DB;
  const sel = (id: string, k: string, label: string, opts: [string, string][]) =>
    <label>{label} <select id={id} value={st[k] || ''} onChange={e => set(k, e.target.value)}><option value="">All</option>{opts.map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select></label>;
  return <>
    {sel('fsub', 'subnet', 'Subnet', DB.subnets.map((s: Any) => [s.id, s.id + ' · ' + s.name]))}
    {sel('fvlan', 'vlan', 'VLAN', DB.vlans.map((v: Any) => [v.id, (v.tag != null ? v.tag + ' · ' : '') + v.name]))}
    {sel('fkind', 'kind', 'Kind', A.HOST_KINDS.map((k: string) => [k, k]))}
    {sel('fcov', 'cov', 'Coverage', [['high', 'High'], ['partial', 'Partial'], ['none', 'None']])}
  </>;
}

export const netAtlas: AtlasConfig = {
  id: 'net', dom: 'net', create: (reg: unknown) => createNetAtlas(reg), plateKey: 'netatlas.plate',
  views: ([['map', 'Map'], ['netdiag', 'Network diagram'], ['dfd', 'Data flows'], ['audit', 'Audit'], ['register', 'Register'], ['seg', 'Segmentation'], ['paths', 'Attack paths'], ['creds', 'Credentials'],
    ['coverage', 'Coverage'], ['deception', 'Deception'], ['sim', 'Simulation'], ['studio', 'Studio'], ['workbench', 'Workbench'], ['findings', 'Findings'], ['revisions', 'Revisions']] as [string, string][]).map(v => [v[0], SHEET_NO[v[0]], v[1]] as [string, string, string])
    .concat([['settings', 'S', 'Settings'], ['data', 'A', 'Data']]),
  lbl: 'Client', sub: 'where an attacker can go',
  kpis: A => {
    const K = A.kpiData(), r = K.route, cv = K.cov;
    return [
      ['hosts', 'Hosts', K.hosts, K.decoys + ' decoys', false, 'Open the host register'],
      ['path', 'Path to objective', r ? (r.reached ? r.hops : '·') : '·', r ? (r.reached ? 'hops' : 'not reached') : 'none set', !!(r && r.reached), r ? (r.reached ? r.f.name + ' reaches ' + r.o.name + ' in ' + A.plural(r.hops, 'hop') : r.f.name + ' does not reach ' + r.o.name) : 'Record a foothold and an objective'],
      ['trip', 'First tripwire', r && r.tripwire != null ? r.tripwire : '·', r && r.tripwire != null ? 'hop' : 'none', !!(r && r.reached && (r.tripwire == null || r.tripwire >= r.hops)), 'The first decoy or honey credential an attacker meets on the way'],
      ['cov', 'Coverage', cv.pl ? cv.pct : '·', cv.pl ? '%' : 'no sensors', !cv.pl || cv.pct < (+A.DB.meta.coverageTarget || 0), cv.pl ? 'Hosts a sensor watches under ' + cv.pl.name : 'No sensor placement recorded'],
      ['gaps', 'Audit gaps', K.gaps, 'of ' + K.xw.length + ' requirements', K.gaps > 0, 'Requirements the register does not meet today: a critical or high finding is open, or the evidence is missing'],
      ['tier0', 'Tier 0 exposed', K.tier0, K.tier0 === 1 ? 'credential' : 'credentials', K.tier0 > 0, 'Domain-wide credentials held outside tier 0'],
      ['findings', 'Crit./high findings', K.ch.length, 'of ' + K.F.length + ' open', K.ch.length > 0, 'Critical and high open findings, of all open findings' + (K.acc ? '; ' + K.acc + ' more accepted' : '')]];
  },
  kpi: (A, k) => { if (k === 'hosts') A.st.reg = 'hosts'; if (k === 'findings') A.st.fsev = ''; return ({ hosts: 'register', path: 'paths', trip: 'deception', cov: 'coverage', tier0: 'creds', findings: 'findings', gaps: 'audit' } as Record<string, string>)[k] || 'register'; },
  clearFilters: st => { st.q = ''; st.subnet = ''; st.vlan = ''; st.kind = ''; st.cov = ''; st.flag = false; },
  Filters,
  count: A => { const n = A.DB.hosts.length, v = A.visibleHosts().length; return v === n ? A.plural(n, 'host') : v + ' of ' + A.plural(n, 'host') + ' shown'; },
  addKinds: [['host', 'Host'], ['subnet', 'Subnet'], ['vlan', 'VLAN'], ['device', 'Network device'], ['rule', 'Firewall rule'], ['flow', 'Data flow'], ['trust', 'Trust connection'], ['principal', 'Principal'], ['holding', 'Credential holding'],
    ['session', 'Session policy'], ['sensor', 'Sensor'], ['placement', 'Sensor placement'], ['site', 'Site'], ['link', 'Site link'], ['foothold', 'Foothold'], ['objective', 'Objective'], ['persona', 'Attacker persona'], ['decoyset', 'Decoy set'], ['window', 'Activity window']],
  importLabel: 'Import', findHint: 'ID, name, address, OS, service', flag: ['flag', 'Path and critical or high only'],
  noFilter: ['netdiag', 'dfd', 'audit', 'sim', 'studio', 'workbench'],
  sheets: { map: MapSheet, netdiag: NetDiagramSheet, dfd: DfdSheet, audit: AuditSheet, register: RegisterSheet, seg: SegSheet, paths: PathSheet, creds: CredSheet, coverage: CoverageSheet, deception: DeceptionSheet, sim: SimSheet, studio: StudioSheet, workbench: WorkbenchSheet, findings: FindingsSheet,
    revisions: RevisionsSheet, settings: SettingsSheet, data: DataSheet },
  Dossier, RecordForm, AcceptForm, ImportDialog, ExportDialog, Overlay
};

export function NetModule(p: ShellProps) { return <Shell cfg={netAtlas} {...p} />; }
