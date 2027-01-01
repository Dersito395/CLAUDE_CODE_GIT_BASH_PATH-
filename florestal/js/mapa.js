// Tela do mapa: camadas, posição e desenho (ponto, área, trecho de divisa).
import * as G from './geo.js';
import { db } from './db.js';
import { TIPOS, tituloItem, faltam, codigo } from './catalogo.js';
import { gps, posAtual } from './gps.js';
const L = window.L, ll = (c) => [c[1], c[0]], gj = (e) => [e.lng, e.lat];
let m = null, urlFundo = [], cam = {}, desenho = null, eu = null, halo = null, avisar = () => {};
const visao = {};

export function fecharMapa() {
  if (!m) return; visao[m.vid] = { c: m.getCenter(), z: m.getZoom() };
  m.stop(); m.remove(); m = null; desenho = null; eu = halo = null; urlFundo.forEach((u) => URL.revokeObjectURL(u)); urlFundo = [];
}
export async function abrirMapa(el, v, itens, { aoTocarItem, aoDesenhar, risco = null }) {
  fecharMapa(); avisar = aoDesenhar || (() => {});
  const mapa = L.map(el, { zoomControl: false, zoomSnap: 0.25, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false, attributionControl: true, maxZoom: 22, minZoom: 4, tap: false }); m = mapa; m.vid = v.id; window.__mapa = m;
  m.attributionControl.setPrefix(''); L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(m);
  cam = { trilha: L.layerGroup().addTo(m), per: L.layerGroup().addTo(m), itens: L.layerGroup().addTo(m), des: L.layerGroup().addTo(m) };
  const lim = G.limites([v.imovel.perimetro, ...itens.map((i) => i.geom)].filter(Boolean));
  if (visao[v.id]) m.setView(visao[v.id].c, visao[v.id].z, { animate: false });
  else if (lim) m.fitBounds([[lim[1], lim[0]], [lim[3], lim[2]]], { padding: [30, 30], maxZoom: 19, animate: false });
  else if (gps.pos) m.setView(ll(gps.pos.c), 16, { animate: false }); else m.setView([-22.3, -49.9], 8, { animate: false });
  // nomes dos pontos só aparecem de perto, para não amontoar
  const perto = () => el.classList.toggle('perto', mapa.getZoom() >= 18); mapa.on('zoomend', perto); perto();
  m.on('click', (e) => { if (desenho) tocar(gj(e.latlng)); });
  desenharItens(v, itens, aoTocarItem, risco); if (!risco) mostrarPosicao();
  const [fundos, pts] = await Promise.all([db.mapas(v.id), db.trilha(v.id)]);
  if (m !== mapa) return; if (risco) pts.length = 0;
  const sp = fundos.find((f) => f.id === v.id + ':sp'), recente = v.fundo === 'recente';
  fundos.filter((f) => f !== sp || !recente).forEach((f) => { const k = fundos.indexOf(f) * 2; const u = URL.createObjectURL(f.blob), [o, s, l, n] = f.limites; urlFundo.push(u); L.imageOverlay(u, [[s, o], [n, l]], { zIndex: k + 1, attribution: sp && !recente && f !== sp ? creditoMapa(f).replace('Imagem CBERS-4A/WPM, ', '') : creditoMapa(f) }).addTo(m); });
  if (sp?.pecas && !recente) pedacos(mapa, await db.pecas(v.id));
  if (m !== mapa) return; const seg = {}; pts.forEach((p) => (seg[p.seg] ||= []).push(ll(p.c)));
  for (const [k, s] of Object.entries(seg)) linhaTrilha(k, s);
}
// Só os pedaços visíveis ficam na tela: uma fazenda grande não cabe na memória do celular.
function pedacos(mapa, l) {
  if (m !== mapa) return; const vis = new Map();
  const ver = () => { if (m !== mapa) return; const b = mapa.getBounds().pad(0.15), longe = mapa.getZoom() < 16.5; l.forEach((p, n) => { const [o, s, e, t] = p.limites, q = !longe && b.intersects([[s, o], [t, e]]), c = vis.get(n); if (q && !c) { const u = URL.createObjectURL(p.blob); vis.set(n, { u, k: L.imageOverlay(u, [[s, o], [t, e]], { zIndex: 3 }).addTo(mapa) }); } else if (!q && c) { c.k.remove(); URL.revokeObjectURL(c.u); vis.delete(n); } }); };
  mapa.on('moveend', ver); mapa.on('unload', () => vis.forEach((c) => URL.revokeObjectURL(c.u))); ver();
}
export const quandoMapa = (f) => f.quando || new Date(f.data).toLocaleDateString('pt-BR');
export const creditoMapa = (f) => `${f.credito || 'Contém dados Copernicus Sentinel'} · ${quandoMapa(f)}`;
const linhas = {};
function linhaTrilha(seg, pts) { linhas[seg] = L.polyline(pts, { color: '#fff', weight: 3, opacity: 0.9, dashArray: '1 6', interactive: false }).addTo(cam.trilha); }
export function novoPontoTrilha(p) { if (!m || m.vid !== p.vistoriaId) return; if (linhas[p.seg] && cam.trilha.hasLayer(linhas[p.seg])) linhas[p.seg].addLatLng(ll(p.c)); else linhaTrilha(p.seg, [ll(p.c)]); }

function desenharItens(v, itens, aoTocar, risco) {
  const p = v.imovel.perimetro;
  if (p) {
    G.poligonos(p).forEach((pol) => L.polygon(pol.map((r) => r.map(ll)), { color: '#FFD23F', weight: 3, fill: false, interactive: false }).addTo(cam.per));
    // o que falta percorrer aparece tracejado: vermelho na coleta, cinza no mapa de risco
    for (const f of G.cobertura(p, itens.filter((i) => i.tipo === 'trecho').map((i) => i.geom.coordinates)).faltas) L.polyline(f.coords.map(ll), { color: risco ? '#6B7078' : '#D8231B', weight: 5, dashArray: '2 10', interactive: false }).addTo(cam.per);
  }
  for (const i of [...itens].sort((a, b) => 'talhao trecho'.indexOf(a.tipo) - 'talhao trecho'.indexOf(b.tipo))) {
    const T = TIPOS[i.tipo], falta = faltam(i.tipo, i.dados).length, z = risco?.(i); let c;
    if (i.geom.type === 'Point') c = L.marker(ll(i.geom.coordinates), { icon: L.divIcon({ className: '', iconSize: [40, 40], html: `<span class="pino${falta ? ' falta' : ''}" style="--c:${T.cor}">${codigo(i)}</span><span class="nome">${tituloItem(i).replace(/[<>&]/g, '')}</span>` }), title: tituloItem(i), alt: tituloItem(i) });
    else if (i.geom.type === 'LineString') c = L.polyline(i.geom.coordinates.map(ll), { color: z?.cor || T.cor, weight: 7, opacity: 0.95, dashArray: z?.nv ? '4 12' : null });
    else c = L.polygon(i.geom.coordinates.map((r) => r.map(ll)), z ? { color: '#fff', weight: 2, fillColor: z.cor, fillOpacity: 0.45, dashArray: z.nv ? '6 6' : null } : { color: T.cor, weight: 3, fillOpacity: 0.08, dashArray: falta ? '6 6' : null });
    if (i.geom.type !== 'Point' && !z) c.bindTooltip(codigo(i), { permanent: true, direction: 'center', className: 'rot-risco' });
    if (z && i.tipo === 'talhao') c.bindTooltip(z.rotulo, { permanent: true, direction: 'center', className: 'rot-risco' });
    c.on('click', (e) => { L.DomEvent.stop(e); if (desenho) tocar(gj(e.latlng)); else aoTocar(i.id); }).addTo(cam.itens);
  }
}
export function mostrarPosicao() {
  if (!m || !gps.pos) return; const p = ll(gps.pos.c);
  if (!eu) { halo = L.circle(p, { radius: gps.pos.prec, color: '#1E6FD9', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(m); eu = L.circleMarker(p, { radius: 8, color: '#fff', weight: 3, fillColor: '#1E6FD9', fillOpacity: 1, interactive: false }).addTo(m); }
  eu.setLatLng(p); halo.setLatLng(p).setRadius(gps.pos.prec);
}
export function centralizar() { if (!m || !gps.pos) return false; m.setView(ll(gps.pos.c), Math.max(m.getZoom(), 17), { animate: false }); return true; }
// Área visível, limitada, para baixar imagem antes de existir perímetro.
export function areaVisivel() {
  if (!m) return null; const c = m.getCenter(), z = m.getZoom(); if (z < 12) return null;
  const b = m.getBounds(), k = 111320 * Math.cos((c.lat * Math.PI) / 180), meio = (v) => Math.min(6000, Math.max(1000, v)), x = meio(((b.getEast() - b.getWest()) * k) / 2) / k, y = meio(((b.getNorth() - b.getSouth()) * 111000) / 2) / 111000;
  return [c.lng - x, c.lat - y, c.lng + x, c.lat + y];
}
export const centro = () => { const c = m?.getCenter(); return c ? { c: [c.lng, c.lat], z: m.getZoom() } : null; };
export const irPara = (c, z = 15) => m?.setView(ll(c), z, { animate: false });
export const zoom = (d) => m?.setZoom(m.getZoom() + d, { animate: false });

// ---------- desenho ----------
export function comecar(tipo, geom, perimetro) { desenho = { tipo, geom, perimetro, pts: [], origem: 'mapa', outro: false }; m.doubleClickZoom.disable(); pintar(); }
export function cancelar() { desenho = null; cam.des?.clearLayers(); m?.doubleClickZoom.enable(); ajustar(0); }
// Encolhe o mapa para o painel de desenho não esconder a fazenda.
export function ajustar(px) {
  if (!m) return; const el = m.getContainer(), alvo = px ? px + 'px' : ''; if (el.style.bottom === alvo) return;
  const per = desenho?.perimetro && G.limites([desenho.perimetro]), b = per && L.latLngBounds([per[1], per[0]], [per[3], per[2]]), via = b && m.getBounds().contains(b);
  el.style.bottom = alvo; m.invalidateSize({ animate: false }); if (via) m.fitBounds(b, { padding: [24, 24], animate: false });
}
function tocar(c, pos) {
  const d = desenho;
  if (d.geom === 'ponto') d.pts = [c]; else if (d.geom === 'divisa') d.pts = d.pts.length >= 2 ? [c] : [...d.pts, c]; else d.pts.push(c);
  d.origem = pos ? 'gps' : 'mapa'; d.precisao = pos ? Math.max(pos.prec, d.pts.length > 1 ? d.precisao || 0 : 0) : null; pintar();
}
export function marcarAqui() { const p = posAtual(); if (!p) return null; tocar(p.c, p); m.setView(ll(p.c), Math.max(m.getZoom(), 16), { animate: false }); return p; }
export function desfazer() { desenho.pts.pop(); pintar(); }
export function outroLado() { desenho.outro = !desenho.outro; pintar(); }
function pintar() {
  const d = desenho; cam.des.clearLayers();
  const est = { color: '#00E5FF', weight: 5 }; d.res = null; d.msg = '';
  if (d.geom === 'ponto' && d.pts[0]) d.res = { type: 'Point', coordinates: d.pts[0] };
  if (d.geom === 'area') {
    if (d.pts.length > 1) (d.pts.length > 2 ? L.polygon : L.polyline)(d.pts.map(ll), { ...est, interactive: false }).addTo(cam.des);
    if (d.pts.length > 2) { if (G.seCruza(d.pts)) d.msg = 'As linhas estão se cruzando. Desfaça ou arraste um ponto.'; else { d.res = { type: 'Polygon', coordinates: [G.fechar(d.pts)] }; d.msg = `${G.areaHa(d.res).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ha`; } }
  }
  if (d.geom === 'divisa' && d.pts.length) {
    const longe = d.pts.map((p) => G.projetarNoPerimetro(d.perimetro, p)).find((x) => x.dist > 200);
    if (d.pts.length === 2) {
      const t = G.trechoEntre(d.perimetro, ...d.pts, d.outro); L.polyline(t.coords.map(ll), { ...est, weight: 10, interactive: false }).addTo(cam.des); d.msg = G.comprimento(t.coords) >= 1000 ? `${(t.metros / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km` : `${Math.round(t.metros)} m`;
      if (t.metros < 5) d.msg = 'Trecho curto demais.'; else d.res = { type: 'LineString', coordinates: t.coords };
    }
    if (longe) { d.msg = `Ponto a ${Math.round(longe.dist)} m da divisa. Marque mais perto dela.`; d.res = null; }
  }
  d.pts.forEach((p, i) => {
    const k = L.marker(ll(p), { draggable: true, icon: L.divIcon({ className: '', iconSize: [28, 28], html: `<span class="vertice">${i + 1}</span>` }) }).addTo(cam.des);
    k.on('dragend', () => { d.pts[i] = gj(k.getLatLng()); d.origem = 'mapa'; d.precisao = null; pintar(); });
  });
  avisar(d);
}
export const resultado = () => desenho;
