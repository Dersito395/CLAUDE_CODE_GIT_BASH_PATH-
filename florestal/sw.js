/* Fire Command Florestal: guarda o app inteiro para uso sem internet. Dados e mapas ficam no IndexedDB. */
const VERSAO = 'fc-florestal-v9';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './css/app.css', './lib/leaflet.css', './lib/leaflet.js', './lib/geotiff.js', './lib/jspdf.umd.min.js', './lib/jspdf.plugin.autotable.min.js',
  './js/app.js', './js/catalogo.js', './js/db.js', './js/exemplo.js', './js/exportar.js', './js/geo.js', './js/gps.js', './js/importar.js', './js/mapa.js', './js/entrega.js', './js/motor.js', './js/pdf.js', './js/piloto.js', './js/plano.js', './js/risco.js', './js/satelite.js', './js/ui.js',
  './data/regras.json', './data/risco.json', './data/plano.json', './data/cbers-sp.json', './data/modulos-fiscais.json', './img/logo.png', './img/icon-192.png', './img/icon-512.png'];
// Outro app do mesmo site pode apagar este cache; por isso o app pede a conferência a cada abertura.
async function completar() {
  const c = await caches.open(VERSAO); const falta = [];
  for (const a of ARQUIVOS) if (!(await c.match(a))) falta.push(a);
  if (falta.length) await c.addAll(falta.map((a) => new Request(a, { cache: 'reload' })));
}
self.addEventListener('install', (e) => e.waitUntil(completar()));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fc-florestal-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => {
  if (e.data === 'atualizar') self.skipWaiting();
  if (e.data === 'conferir') e.waitUntil(completar().then(() => true, () => false).then((ok) => e.ports[0].postMessage(ok)));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('./index.html'))) || fetch(e.request)));
});
