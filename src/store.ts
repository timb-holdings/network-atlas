// Where this page keeps its register. By default nowhere: it lives in memory and is gone on a
// refresh. With "Keep in this browser" switched on, it goes to IndexedDB (or localStorage where
// IndexedDB is refused), so a refresh or a later visit picks it up. A page built for the demo
// site keeps nothing, ever, and offers no switch. Nothing leaves the browser either way. Each
// atlas has its own key, so several atlases opened from files do not collide.
import { ATLAS } from './atlas';

export interface StoredRevision { rev: number; date: string; note: string; changes: string[]; total: number; seal: string; prev: string; snapshot: unknown }
export interface Stored { working: unknown | null; revisions: StoredRevision[] }

const KEY = 'atlas-web.' + ATLAS.id + '.v1', PREF = 'atlas-web.' + ATLAS.id + '.keep';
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

async function idbDelete(): Promise<void> {
  const db = await idb();
  return new Promise((ok, fail) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(KEY); t.oncomplete = () => ok(); t.onerror = () => fail(t.error); });
}

let mode: 'idb' | 'local' | 'memory' = 'idb';
let memory: Stored = EMPTY;
let persist = false;

/** a page built for the demo site: it keeps nothing and has no switch */
export const demo = () => document.querySelector('meta[name="atlas-keep"]')?.getAttribute('content') === 'never';
/** whether the register is being kept in this browser */
export const keeping = () => persist;
const prefOn = () => { try { return localStorage.getItem(PREF) === '1'; } catch { return false; } };

export async function load(): Promise<Stored> {
  if (demo()) { mode = 'memory'; return EMPTY; }
  let found: Stored | null = null;
  try { const v = await idbGet(); mode = 'idb'; found = v || fromLocal(); } catch { found = fromLocal(); mode = found ? 'local' : probeLocal(); }
  // a register kept before the switch existed counts as switched on, so nothing kept is hidden
  persist = prefOn() || !!found;
  if (persist) { try { localStorage.setItem(PREF, '1'); } catch { /* the preference is a courtesy */ } }
  return persist && found ? found : EMPTY;
}
const probeLocal = (): 'local' | 'memory' => { try { localStorage.setItem(KEY + '.probe', '1'); localStorage.removeItem(KEY + '.probe'); return 'local'; } catch { return 'memory'; } };

/** switch keeping on (write what is on screen now) or off (forget what this browser holds) */
export async function setKeeping(on: boolean, now: Stored): Promise<void> {
  if (demo()) return;
  if (on) {
    if (mode === 'memory') throw new Error('This browser keeps no storage for this page (a private window, or storage turned off), so the register cannot be kept here. Save it with Export JSON file instead.');
    persist = true; try { localStorage.setItem(PREF, '1'); } catch { /* as above */ }
    await save(now);
    return;
  }
  persist = false;
  try { localStorage.removeItem(PREF); localStorage.removeItem(KEY); } catch { /* nothing to remove */ }
  try { await idbDelete(); } catch { /* nothing to remove */ }
}
function fromLocal(): Stored | null {
  try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) as Stored : null; } catch { return null; }
}
export async function save(v: Stored): Promise<void> {
  memory = v;
  if (!persist) return;
  if (mode === 'idb') { try { await idbPut(v); return; } catch (e) { if (/full|quota/i.test(String(e))) throw full(); mode = 'local'; } }
  if (mode === 'local') { try { localStorage.setItem(KEY, JSON.stringify(v)); return; } catch { throw full(); } }
}
export const peekMemory = () => memory;
const full = () => new Error('This browser has no room left to keep the register. Save it with Export JSON file on the Data sheet.');
