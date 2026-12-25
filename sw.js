// Service worker: guarda a casca do app para abrir offline. Dados ficam no cache do Firestore.
const V = 'c26-v34';
const CASCA = ['./', './index.html', './css/app.css', './js/app.js', './js/fb.js', './js/plano.js', './js/config.js', './js/edital.js', './js/cartoes.js', './js/marcas.js', './js/vendor/perfect-freehand.mjs', './fonts/source-serif-4-latin-600-normal.woff2', './fonts/source-serif-4-latin-700-normal.woff2', './fonts/source-sans-3-latin-400-normal.woff2', './fonts/source-sans-3-latin-600-normal.woff2', './fonts/source-sans-3-latin-700-normal.woff2', './js/vendor/ts-fsrs.mjs', './dados/glossario.json', './dados/numeros.json', './dados/leis-da.json', './dados/transcricao.json', './dados/banco-tr.json', './dados/correcoes.json', './dados/discursivas.json', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(CASCA.map((u) => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    // rede primeiro (pega atualizações), cache como reserva
    // no-cache: sempre confere com o servidor (o iPad guardava a versão antiga por até 10 min)
    e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => { const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
  } else if (u.hostname.endsWith('gstatic.com') || u.hostname.endsWith('googleapis.com')) {
    if (u.pathname.includes('/firebasejs/') || u.hostname.startsWith('fonts')) e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => { const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); return r; })));
  }
});
