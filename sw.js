// Keeps a copy of the site on the phone, so the daily drill works with no connection.
// The network always comes first, so a new version is never hidden behind an old copy.
// When you publish: raise the number here and in js/version.js.
const CACHE = 'interview-practice-0.1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'fonts/anek-latin.woff2', 'fonts/tiro-tamil.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  'js/app.js', 'js/content.js', 'js/player.js', 'js/recorder.js', 'js/rules.js', 'js/shell.js', 'js/store.js', 'js/tree.js', 'js/tree-wood.js', 'js/ui.js', 'js/version.js', 'js/wave.js', 'js/zip.js',
  'js/vendor/marked.esm.js',
  'js/views/about.js', 'js/views/baseline.js', 'js/views/drill.js', 'js/views/marking.js', 'js/views/practise.js', 'js/views/progress.js', 'js/views/speak.js', 'js/views/today.js', 'js/views/topics.js',
  'content/questions.json', 'content/baseline.json', 'content/rubric.json', 'content/ladder.json', 'content/daily-lines.json',
  'content/topics/3.1-tell-me-about-yourself.md',
];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));   // skip GitHub's ten-minute copy
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('interview-practice-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), saved = () => c.match(e.request, { ignoreSearch: true });
    try {
      // On a very slow connection, show the saved copy after four seconds and let the fresh one arrive for next time.
      const fresh = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
      const slow = new Promise(ok => setTimeout(async () => ok(await saved()), 4000));
      return await Promise.race([fresh, slow.then(r => r || fresh)]);
    } catch {
      return await saved() || (e.request.mode === 'navigate' ? await c.match('index.html') : null) || Response.error();
    }
  })());
});
