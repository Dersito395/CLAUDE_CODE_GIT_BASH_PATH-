// Posição, tela acesa e trilha. A trilha marca falhas em vez de ligar pontos distantes com uma reta.
import { db, uid } from './db.js';
import { distancia } from './geo.js';
const PRECISAO_MAX = 30, PASSO = 5, FALHA_MS = 60000;
export const gps = { pos: null, erro: '', trilha: null, rumo: null };
let watch = null, trava = null, ouvir = () => {}, ultimo = null;

export function ligarGPS(aoMudar) {
  if (aoMudar) ouvir = aoMudar;
  if (watch != null) return;
  if (!navigator.geolocation) { gps.erro = 'Este aparelho não tem GPS disponível.'; ouvir('erro'); return; }
  watch = navigator.geolocation.watchPosition(receber, (e) => {
    gps.erro = e.code === 1 ? 'Permita o acesso à localização nas configurações do navegador.' : 'Procurando sinal de GPS…';
    if (e.code === 1) { navigator.geolocation.clearWatch(watch); watch = null; }
    ouvir('erro');
  }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
}
async function receber(p) {
  gps.erro = ''; gps.pos = { c: [p.coords.longitude, p.coords.latitude], prec: p.coords.accuracy, t: Date.now() };
  ouvir('pos');
  if (!gps.trilha || gps.pos.prec > PRECISAO_MAX) return;
  const { c, prec, t } = gps.pos;
  if (ultimo && t - ultimo.t > FALHA_MS && distancia(ultimo.c, c) > 30) { gps.trilha.seg++; ouvir('falha', Math.round((t - ultimo.t) / 60000)); } else if (ultimo && distancia(ultimo.c, c) < Math.max(PASSO, prec / 3)) { ultimo.t = t; return; }
  const pt = { id: uid(), vistoriaId: gps.trilha.vistoriaId, seg: gps.trilha.seg, c, prec, t };
  ultimo = { c, t };
  try { await db.salvarPontoTrilha(pt); ouvir('trilha', pt); } catch (e) { ouvir('gravacao', e.message); }
}
// Posição só vale para marcar ponto se for recente.
export const posAtual = () => (gps.pos && Date.now() - gps.pos.t < 20000 ? gps.pos : null);

async function telaAcesa() {
  try { trava = await navigator.wakeLock?.request('screen'); } catch { trava = null; }
}
export async function iniciarTrilha(vistoriaId) {
  const pts = await db.trilha(vistoriaId);
  ultimo = null; gps.trilha = { vistoriaId, seg: pts.reduce((m, p) => Math.max(m, p.seg), -1) + 1 };
  await db.setConfig('trilhaAtiva', vistoriaId); ligarGPS(); await telaAcesa();
}
export async function pararTrilha() { gps.trilha = null; ultimo = null; await db.setConfig('trilhaAtiva', null); try { await trava?.release(); } catch { /* já liberada */ } trava = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && gps.trilha) telaAcesa(); });
addEventListener('deviceorientationabsolute', (e) => { if (e.alpha != null) gps.rumo = Math.round((360 - e.alpha) % 360); });
