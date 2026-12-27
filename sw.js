// Service worker do Rachou: deixa o app instalável e abre a "casca" do app mesmo sem internet.
// Estratégia: rede primeiro (para sempre pegar a versão nova) e, sem rede, a cópia guardada.
// Dados da viagem (Supabase) e /api nunca passam pelo cache.
const CACHE = 'rachou-v4';
const SHELL = ['/', '/index.html', '/assets/app.css', '/assets/app.js', '/assets/base-mercado.js', '/assets/mercado.js', '/assets/conta.js', '/assets/icon.svg', '/manifest.webmanifest'];

// Biblioteca do Supabase (versão fixa, igual à do index.html): sem ela o app não abre fora do ar.
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/dist/umd/supabase.js';
const guardarLib = c => fetch(LIB, {mode:'no-cors'}).then(r => c.put(LIB, r)).catch(() => {});

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).then(() => guardarLib(c))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', ev => {
  const req = ev.request, url = new URL(req.url);
  if (req.url === LIB){
    ev.respondWith(caches.match(LIB).then(r => r || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(LIB, copy)); return res; })));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  ev.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('/index.html') : Response.error())))
  );
});
