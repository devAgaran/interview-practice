// Keeps a copy of the site on the phone, so the daily drill works with no connection.
// The network always comes first, so a new version is never hidden behind an old copy.
// When you publish: raise the number here and in js/version.js.
const CACHE = 'interview-practice-0.5';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'fonts/anek-latin.woff2', 'fonts/tiro-tamil.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  'js/app.js', 'js/content.js', 'js/player.js', 'js/recorder.js', 'js/rules.js', 'js/shell.js', 'js/store.js', 'js/tree.js', 'js/tree-wood.js', 'js/ui.js', 'js/version.js', 'js/wave.js', 'js/zip.js',
  'js/vendor/marked.esm.js',
  'js/views/about.js', 'js/views/baseline.js', 'js/views/drill.js', 'js/views/guide.js', 'js/views/marking.js', 'js/views/practise.js', 'js/views/progress.js', 'js/views/speak.js', 'js/views/today.js', 'js/views/topics.js',
  'content/questions.json', 'content/baseline.json', 'content/rubric.json', 'content/ladder.json', 'content/daily-lines.json', 'content/topics.json', 'content/guide.md',
  'content/topics/3.1-tell-me-about-yourself.md', 'content/topics/12.8-speaking-in-a-second-language.md',
];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));   // skip GitHub's ten-minute copy
  await self.skipWaiting();
})()));

const removeOld = async () => { for (const k of await caches.keys()) if (k.startsWith('interview-practice-') && k !== CACHE) await caches.delete(k); };
self.addEventListener('activate', e => e.waitUntil((async () => { await removeOld(); await self.clients.claim(); })()));

// On a train the phone often shows a signal but gets no data. The first file waits three seconds to find that out.
// After that every file comes from the saved copy at once, until something gets through again.
const WAIT = 3000, REST = 20000;
let dead = 0;

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  let stored = null;
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(r => { dead = 0; if (r.ok) { const copy = r.clone(); stored = caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; });
  e.waitUntil(fresh.then(() => stored, () => {}));   // an answer that comes late is still kept for next time
  e.respondWith((async () => {
    const c = await caches.open(CACHE), saved = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('index.html') : undefined);
    if (!saved) return fresh;
    if (Date.now() < dead) return saved;
    try { const r = await Promise.race([fresh, new Promise(ok => setTimeout(ok, WAIT))]); if (r) return r; } catch { /* no connection */ }
    dead = Date.now() + REST;
    return saved;
  })());
});
