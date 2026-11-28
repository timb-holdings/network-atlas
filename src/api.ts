// The backend this page runs on: the browser alone. It stands where the desktop app's Go
// side would, with the same calls, so the atlas code is the same in both. The register and
// its sealed revisions live in memory, and in this browser's storage only when "Keep in this
// browser" is on (see store.ts); exports are downloads; nothing is sent anywhere, and the
// page's Content Security Policy bars it from trying.
import type { Client, ClientRef, DiskProtection, Head, ImportResult, Info, Location, Opened, PortfolioEntry, Revision, TrustedKey, VerifyResult } from './types';
import { ATLAS, SAMPLE } from './atlas';
import { demo, keeping, load, save, setKeeping, type Stored } from './store';
import { sealOf } from './sha256';

const KEY = ATLAS.id + '.web';
const notHere = async (): Promise<never> => { throw new Error('This is part of the desktop app, not this page.'); };
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** the register wrapped as the client the atlas shell expects */
export function clientOf(register: unknown): Client {
  return { format: 'atlas-web/1', name: ATLAS.name, entities: [], ext: [], links: [], aliases: [], acceptances: [], lists: {}, settings: { [KEY]: register }, counters: {} };
}
const registerOf = (clientJSON: string): unknown => (JSON.parse(clientJSON) as Client).settings?.[KEY] ?? clone(SAMPLE);

let db: Stored = { working: null, revisions: [] };
let changesOf: (before: unknown, after: unknown) => string[] = () => [];
let writing: Promise<void> = Promise.resolve();
const keep = () => { const snap = clone(db); writing = writing.then(() => save(snap)); return writing; };
const head = () => db.revisions[db.revisions.length - 1];
const lastSaved = () => head() ? clone(head().snapshot) : clone(SAMPLE);

/** open the stored register: the client as last left (with unsaved edits), the base as last saved */
export async function boot(diff: (before: unknown, after: unknown) => string[]) {
  changesOf = diff;
  db = await load();
  const base = clientOf(lastSaved());
  const client = db.working ? clientOf(clone(db.working)) : base;
  return { client, base, rev: head()?.rev ?? 0 };
}

/** whether anything would be lost on a refresh: edits or revisions held only in memory */
export const unkept = () => !keeping() && (db.working != null || db.revisions.length > 0);
export { demo, keeping };
/** switch keeping in this browser on (writes what is on screen) or off (forgets what is kept) */
export async function keep_(on: boolean) { await setKeeping(on, JSON.parse(JSON.stringify(db))); }

/** forget everything this page keeps, and start again from the sample */
export async function clearAll() { db = { working: null, revisions: [] }; await keep(); }

export interface AIStatus { enabled: boolean; endpoint: string; model: string; timeoutSec: number; hasKey: boolean }

// the desktop app's backend interface, copied in by the build so the two stay in step
export interface Api {
  Info(): Promise<Info>;
  Locations(): Promise<Location[]>;
  AddFolder(): Promise<Location | null>;
  AddPostgres(name: string, url: string, region: string): Promise<Location>;
  RemoveLocation(id: string): Promise<void>;
  Clients(locationId: string): Promise<ClientRef[]>;
  CreateClient(locationId: string, name: string): Promise<Opened>;
  OpenClient(ref: ClientRef): Promise<Opened>;
  Save(clientJSON: string, baseRev: number, note: string): Promise<Head>;
  Revisions(): Promise<Revision[] | null>;
  Verify(): Promise<VerifyResult>;
  RestoreRevision(rev: number): Promise<string>;
  ArchiveClient(ref: ClientRef): Promise<void>;
  MoveClient(ref: ClientRef, toLocation: string): Promise<ClientRef>;
  ImportRegister(moduleId: string, clientJSON: string): Promise<ImportResult | null>;
  ExportRegister(moduleId: string, clientJSON: string): Promise<string>;
  ExportClient(clientJSON: string): Promise<string>;
  ModuleRegister(moduleId: string, clientJSON: string): Promise<string>;
  ModuleSync(moduleId: string, clientJSON: string, registerJSON: string): Promise<string>;
  SaveExport(name: string, content: string, openAfter: boolean): Promise<string>;
  ExportPDF(name: string, html: string): Promise<string>;
  SaveExportBase64(name: string, b64: string): Promise<string>;
  Portfolio(moduleId: string): Promise<PortfolioEntry[] | null>;
  OpenTextFile(title: string, pattern: string): Promise<string>;
  OpenURL?(url: string): Promise<void>;
  ExportFolder?(name: string, files: { name: string; content: string; pdf: boolean }[]): Promise<string>;
  AIConfig(): Promise<AIStatus>;
  SetAIConfig(enabled: boolean, endpoint: string, model: string, timeoutSec: number, key: string, clearKey: boolean): Promise<AIStatus>;
  AIChat(system: string, user: string, jsonMode: boolean): Promise<string>;
  /** unsaved changes the page holds, so quitting asks first */
  SetDirty?(n: number): Promise<void>;
  /** a native yes or no; the web view's own confirm() is not shown everywhere */
  Confirm?(title: string, message: string, yes: string): Promise<boolean>;
  SigningKey?(): Promise<string>;
  Trusted?(): Promise<TrustedKey[] | null>;
  Trust?(name: string, pub: string): Promise<void>;
  /** records the last edits joined to another atlas's by name alone, handed over once */
  TakeMatches?(): Promise<string[] | null>;
  Protection?(): Promise<DiskProtection>;
}

export const api = (): Api => browser as unknown as Api;
export const inDesktop = (): boolean => false;
export async function confirmAsk(title: string, message: string): Promise<boolean> { return window.confirm(title + '\n\n' + message); }

const browser: Partial<Api> = {
  ModuleRegister: async (_m: string, clientJSON: string) => JSON.stringify(registerOf(clientJSON)),
  // every edit is kept at once, as unsaved changes, so closing the page loses nothing
  ModuleSync: async (_m: string, clientJSON: string, registerJSON: string) => {
    const reg = JSON.parse(registerJSON);
    db.working = reg; keep().catch(() => undefined);
    return JSON.stringify({ ...(JSON.parse(clientJSON) as Client), settings: { [KEY]: reg } });
  },
  Save: async (clientJSON: string, baseRev: number, note: string): Promise<Head> => {
    const now = head()?.rev ?? 0;
    if (baseRev !== now) throw new Error('This register was saved in another tab since you opened it. Reload the page, then save again.');
    const reg = registerOf(clientJSON), before = lastSaved();
    let changes: string[] = [];
    try { changes = changesOf(before, reg); } catch { /* the list is a courtesy */ }
    const prev = head()?.seal ?? '', seal = sealOf(reg, prev), date = new Date().toISOString();
    db.revisions.push({ rev: now + 1, date, note, changes: changes.slice(0, 60), total: changes.length, seal, prev, snapshot: clone(reg) });
    db.working = null;
    await keep();
    return { rev: now + 1, updated: date, seal, records: 0 };
  },
  Revisions: async (): Promise<Revision[]> => db.revisions.map(r => ({ rev: r.rev, date: r.date, note: r.note, changes: r.changes, total: r.total, seal: r.seal, prev: r.prev, kept: true })),
  Verify: async (): Promise<VerifyResult> => {
    let prev = '';
    for (const r of db.revisions) {
      if (r.prev !== prev || sealOf(r.snapshot, prev) !== r.seal) return { ok: false, broken: r.rev, message: 'Revision ' + r.rev + ' no longer matches its seal: it was changed after it was saved.' };
      prev = r.seal;
    }
    return { ok: true, broken: 0, message: db.revisions.length ? 'All ' + db.revisions.length + ' revisions match their seals. Head seal ' + prev.slice(0, 16) + '.' : 'No revisions saved yet.' };
  },
  RestoreRevision: async (rev: number) => {
    const r = db.revisions.find(x => x.rev === rev);
    if (!r) throw new Error('There is no revision ' + rev + '.');
    return JSON.stringify(clientOf(clone(r.snapshot)));
  },
  SaveExport: async (name: string, content: string) => download(name, content),
  SaveExportBase64: async (name: string, b64: string) => downloadBytes(name, Uint8Array.from(atob(b64), c => c.charCodeAt(0))),
  ExportPDF: notHere, ExportFolder: notHere, OpenTextFile: notHere, Portfolio: notHere, OpenClient: notHere,
  AIConfig: async (): Promise<AIStatus> => ({ enabled: false, endpoint: '', model: '', timeoutSec: 60, hasKey: false }),
  SetAIConfig: notHere, AIChat: notHere,
  SetDirty: async () => undefined,
  TakeMatches: async () => null,
};

function save_(name: string, blob: Blob): string {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return name;
}
/** the browser's own download of a binary file */
export const downloadBytes = (name: string, bytes: Uint8Array): string => save_(name, new Blob([bytes as BlobPart]));
/** the browser's own download */
export function download(name: string, content: string): string {
  const type = name.endsWith('.html') ? 'text/html' : name.endsWith('.csv') ? 'text/csv' : name.endsWith('.svg') ? 'image/svg+xml' : 'application/json';
  return save_(name, new Blob([content], { type }));
}
