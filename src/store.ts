// Where this page keeps its register: IndexedDB, which holds far more than localStorage and
// works for a page opened from a file, with localStorage as the fallback. Nothing leaves the
// browser. Each atlas has its own key, so several atlases opened from files do not collide.
import { ATLAS } from './atlas';

export interface StoredRevision { rev: number; date: string; note: string; changes: string[]; total: number; seal: string; prev: string; snapshot: unknown }
export interface Stored { working: unknown | null; revisions: StoredRevision[] }

const KEY = 'atlas-web.' + ATLAS.id + '.v1';
const EMPTY: Stored = { working: null, revisions: [] };

function idb(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    if (typeof indexedDB === 'undefined') { fail(new Error('no IndexedDB')); return; }
    const r = indexedDB.open('atlas-web', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error || new Error('IndexedDB refused'));
  });
}
async function idbGet(): Promise<Stored | undefined> {
  const db = await idb();
  return new Promise((ok, fail) => { const q = db.transaction('kv').objectStore('kv').get(KEY); q.onsuccess = () => ok(q.result as Stored | undefined); q.onerror = () => fail(q.error); });
}
async function idbPut(v: Stored): Promise<void> {
  const db = await idb();
  return new Promise((ok, fail) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, KEY); t.oncomplete = () => ok(); t.onerror = () => fail(t.error); t.onabort = () => fail(t.error || new Error('storage is full')); });
}

let mode: 'idb' | 'local' | 'memory' = 'idb';
let memory: Stored = EMPTY;

export async function load(): Promise<Stored> {
  try { const v = await idbGet(); mode = 'idb'; return v || (fromLocal() ?? EMPTY); } catch { /* fall back */ }
  const v = fromLocal(); if (v) { mode = 'local'; return v; }
  try { localStorage.setItem(KEY + '.probe', '1'); localStorage.removeItem(KEY + '.probe'); mode = 'local'; } catch { mode = 'memory'; }
  return EMPTY;
}
function fromLocal(): Stored | null {
  try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) as Stored : null; } catch { return null; }
}
export async function save(v: Stored): Promise<void> {
  if (mode === 'idb') { try { await idbPut(v); return; } catch (e) { if (/full|quota/i.test(String(e))) throw full(); mode = 'local'; } }
  if (mode === 'local') { try { localStorage.setItem(KEY, JSON.stringify(v)); return; } catch { throw full(); } }
  memory = v;
}
export const where = () => mode === 'idb' || mode === 'local' ? 'this browser' : 'memory only (this browser keeps no storage for this page)';
export const peekMemory = () => memory;
const full = () => new Error('This browser has no room left to keep the register. Save it to a file from the Data sheet, then clear older revisions.');
