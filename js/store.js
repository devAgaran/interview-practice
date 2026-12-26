// Everything the site remembers. Progress is one small JSON record in localStorage.
// Recordings are kept apart, in IndexedDB, so losing a recording never loses a score.
// Nothing here ever leaves the device.
import { mergeStates } from './rules.js';

const KEY = 'interview-practice.progress';
const SHAPE = 1;

export const fresh = () => ({
  shape: SHAPE,
  made: new Date().toISOString(),
  me: { switching: false, fields: [], video: false },
  step: 2,               // pressure ladder: sound recorded is the everyday setting
  stepSince: null,
  today: null,           // { day, q } once today's drill has begun
  sessions: [],          // every spoken or typed answer
  baselines: [],         // day 1, and later day 30
  topics: {},            // phrases picked for a topic
  told: {},              // notes already shown once
});

function readable(x) {
  return x && x.shape === SHAPE && Array.isArray(x.sessions) && Array.isArray(x.baselines) && x.me && Array.isArray(x.me.fields);
}

export let state = fresh();
export let canSave = true;

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { canSave = false; }
  if (raw) {
    try {
      const x = JSON.parse(raw);
      if (readable(x)) { state = { ...fresh(), ...x }; return; }
      throw new Error('unknown shape');
    } catch {
      // Never overwrite something we could not read. Put it aside first.
      try { localStorage.setItem(`${KEY}.unread.${Date.now()}`, raw); } catch { /* full or blocked */ }
    }
  }
  save();
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); canSave = true; }
  catch { canSave = false; }
  return canSave;
}

export function update(fn) { fn(state); return save(); }

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Another tab may have saved since this one loaded. Take its copy before showing a page. */
addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  try { const x = JSON.parse(e.newValue); if (readable(x)) { state = { ...fresh(), ...x }; dispatchEvent(new Event('progress-changed')); } } catch { /* ignore */ }
});

export const exportText = () => JSON.stringify({ app: 'interview-practice', saved: new Date().toISOString(), progress: state }, null, 1);

export function readExport(text) {
  let x; try { x = JSON.parse(text); } catch { return null; }
  const p = x?.app === 'interview-practice' ? x.progress : null;
  return readable(p) ? { ...fresh(), ...p } : null;
}

export function addExport(theirs) { state = mergeStates(state, theirs); return save(); }

export async function eraseAll() {
  state = fresh();
  try { localStorage.removeItem(KEY); } catch { /* nothing saved */ }
  await recordings.clear();
  save();
}

/** Ask the browser not to clear this site when the phone runs low on space. Call it from a tap. */
export async function protect() {
  try { if (navigator.storage?.persist) return await navigator.storage.persisted() || await navigator.storage.persist(); } catch { /* not offered */ }
  return false;
}
export async function isProtected() { try { return !!(await navigator.storage?.persisted?.()); } catch { return false; } }

// ---------- recordings ----------
let dbp = null; const spare = new Map();   // used only when IndexedDB is not available
function db() {
  dbp ??= new Promise((ok, no) => {
    let r; try { r = indexedDB.open('interview-practice', 1); } catch (e) { no(e); return; }
    r.onupgradeneeded = () => r.result.createObjectStore('recordings', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
  return dbp;
}
async function run(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction('recordings', mode), q = fn(t.objectStore('recordings'));
    t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error);
  });
}
export const recordings = {
  /** Returns false when the browser would not keep it past this visit. */
  async put(rec) { try { await run('readwrite', s => s.put(rec)); return true; } catch { spare.set(rec.id, rec); return false; } },
  async get(id) { if (!id) return null; if (spare.has(id)) return spare.get(id); try { return await run('readonly', s => s.get(id)) || null; } catch { return null; } },
  async all() { let x = []; try { x = await run('readonly', s => s.getAll()); } catch { /* none */ } return [...x, ...spare.values()].sort((a, b) => a.at < b.at ? 1 : -1); },
  async remove(id) { spare.delete(id); try { await run('readwrite', s => s.delete(id)); } catch { /* gone already */ } },
  async clear() { spare.clear(); try { await run('readwrite', s => s.clear()); } catch { /* none */ } },
};
