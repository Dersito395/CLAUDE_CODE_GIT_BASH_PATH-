// Mostrada na tela inicial. Deve ser igual ao número em sw.js (há teste para isso).
export const VERSAO_APP = '7';
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = (v, c = 0) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
export const metros = (m) => (m >= 1000 ? `${num(m / 1000, 1)} km` : `${num(m)} m`);
export const dataBR = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');
const P = {
  chama: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-7 1 1 2 2 2 4 1-2 2-4 1-8Z',
  mapa: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14', lista: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', alerta: 'M12 3 2 20h20L12 3Zm0 7v4m0 3h.01', mais: 'M5 12h.01M12 12h.01M19 12h.01',
  adicionar: 'M12 5v14M5 12h14', voltar: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6 6 18', mira: 'M12 2v4m0 12v4M2 12h4m12 0h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z', trilha: 'M5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm14-12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7 18h8a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h8',
  camera: 'M4 7h3l2-3h6l2 3h3v13H4V7Zm8 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z', satelite: 'M12 3 3 8l9 5 9-5-9-5ZM3 13l9 5 9-5', ok: 'M5 12l5 5L20 7', lixo: 'M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13', copiar: 'M9 9h11v11H9V9ZM5 15H4V4h11v1', baixar: 'M12 4v11m-4-4 4 4 4-4M4 20h16', desfazer: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', trocar: 'M7 4 3 8l4 4M3 8h14m0 4 4 4-4 4m4-4H7', pergunta: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
};
export const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
let tt;
export function toast(m, erro = false) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (erro ? ' erro' : ''); clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, erro ? 6000 : 2800); }
export function folha(titulo, corpo) {
  $('#folha').innerHTML = `<div class="fundo" data-a="fechar-folha"></div><section class="folha" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><header><h2>${esc(titulo)}</h2><button class="bi" data-a="fechar-folha" aria-label="Fechar">${ic('x')}</button></header>${corpo}</section>`;
  $('#folha .folha').tabIndex = -1; $('#folha .folha').focus();
}
export const fecharFolha = () => { $('#folha').innerHTML = ''; };
export function confirmar(titulo, texto, sim, perigo = false) {
  return new Promise((ok) => {
    folha(titulo, `<p>${esc(texto)}</p><div class="linha"><button class="btn" data-r="0">Cancelar</button><button class="btn ${perigo ? 'perigo' : 'prim'}" data-r="1">${esc(sim)}</button></div>`);
    const raiz = $('#folha'), fim = (v) => { raiz.removeEventListener('click', f, true); fecharFolha(); ok(v); };
    const f = (e) => { const b = e.target.closest('[data-r]'); if (b) { e.stopPropagation(); fim(b.dataset.r === '1'); } else if (e.target.closest('[data-a="fechar-folha"]')) { e.stopPropagation(); fim(false); } };
    raiz.addEventListener('click', f, true);
  });
}
