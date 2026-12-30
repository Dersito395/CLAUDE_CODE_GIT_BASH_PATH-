/* Service worker do Fire Command – Diagnóstico.
   Guarda o app inteiro (código, bibliotecas, ícones e base de regras) para funcionar offline.
   Os dados dos diagnósticos ficam no IndexedDB, não no cache. */
const VERSAO = 'fc-diag-v18';
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/admin.js', './js/catalogo.js', './js/db.js', './js/exemplo.js', './js/icons.js',
  './js/mapa.js', './js/calccarga.js', './js/licenciamento.js', './js/municipios.js', './js/motor.js', './js/painel.js', './js/relatorio.js', './js/sync.js', './js/ui.js',
  './data/regras.json',
  './img/logo.png', './img/logo-escuro.png', './img/icon-192.png', './img/icon-512.png',
  './lib/pdf.min.js', './lib/pdf.worker.min.js', './lib/jspdf.umd.min.js', './lib/jspdf.plugin.autotable.min.js', './lib/supabase.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fc-diag-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase e WhatsApp passam direto
  // base de regras e páginas: rede primeiro (pega atualizações), cache se offline
  const redePrimeiro = url.pathname.endsWith('/regras.json') || req.mode === 'navigate';
  if (redePrimeiro) {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then((k) => k.put(req, c)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
    return;
  }
  // demais arquivos: cache primeiro, atualizando em segundo plano
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((cache) => {
    const rede = fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then((k) => k.put(req, c)); } return r; }).catch(() => cache);
    return cache || rede;
  }));
});
