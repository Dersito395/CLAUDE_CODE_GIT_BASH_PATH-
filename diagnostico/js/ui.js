// Utilidades de interface: escape, toast, modal, medidor, contadores.
import { icon } from './icons.js';
import { STATUS } from './catalogo.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function dataBR(iso) {
  if (!iso) return '—';
  const d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
  return isNaN(d) ? '—' : d.toLocaleDateString('pt-BR');
}
export const num = (v, casas = 0) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const reais = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

let tTimer;
export function toast(msg, erro = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'on' + (erro ? ' erro' : '');
  clearTimeout(tTimer);
  tTimer = setTimeout(() => { t.className = ''; }, erro ? 4200 : 2400);
}

export function abrirModal(titulo, corpo, { icone = 'info', rodape = '' } = {}) {
  const raiz = document.getElementById('modal-raiz');
  raiz.innerHTML = `<div class="modal-fundo" data-a="fechar-modal-fundo"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
    <div class="cab-modal">${icon(icone)}<h2>${esc(titulo)}</h2><button class="btn-ic" data-a="fechar-modal" aria-label="Fechar">${icon('x')}</button></div>
    <div class="corpo-modal">${corpo}</div>${rodape ? `<div class="linha" style="margin-top:16px">${rodape}</div>` : ''}</div></div>`;
  const m = raiz.querySelector('.modal');
  m.querySelector('input,textarea,select')?.focus();
  return m;
}
export function fecharModal() {
  document.getElementById('modal-raiz').innerHTML = '';
}

export function confirmar(titulo, texto, rotuloOk = 'Confirmar', perigo = false) {
  return new Promise((res) => {
    const m = abrirModal(titulo, `<p>${texto}</p>`, {
      icone: perigo ? 'alerta' : 'pergunta',
      rodape: `<button class="btn" data-r="0">Cancelar</button><button class="btn ${perigo ? 'perigo' : 'prim'}" data-r="1">${esc(rotuloOk)}</button>`,
    });
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      fecharModal();
      res(b.dataset.r === '1');
    });
  });
}

export function selo(status, texto) {
  return `<span class="selo ${status}">${esc(texto || STATUS[status]?.curto || status)}</span>`;
}

export function seloValidacao(st) {
  if (!st) return '';
  return st === 'VALIDADA' ? '<span class="validar validada">VALIDADA</span>' : '<span class="validar">A VALIDAR</span>';
}

export function contador(bind, valor, { passo = 1, min = 0, un = '', decimal = false } = {}) {
  return `<div class="contador" data-contador="${bind}" data-passo="${passo}" data-min="${min}">
    <button type="button" data-a="cont" data-d="-1" aria-label="Diminuir">${icon('menos')}</button>
    <input type="number" inputmode="${decimal ? 'decimal' : 'numeric'}" data-b="${bind}" data-t="num" value="${esc(valor)}" min="${min}" step="${decimal ? 'any' : passo}">
    ${un ? `<span class="un">${un}</span>` : ''}
    <button type="button" data-a="cont" data-d="1" aria-label="Aumentar">${icon('mais')}</button></div>`;
}

export function simNao(bind, valor, { invertido = false } = {}) {
  // invertido: "Sim" é o ruim (ex.: obstruído). Aqui guardamos sempre o valor "bom" = true.
  return `<div class="chips">
    <button type="button" class="chip ${valor === true ? 'on ' + (invertido ? 'nao' : 'sim') : ''}" data-a="set" data-b="${bind}" data-v="true">${icon('check')} Sim</button>
    <button type="button" class="chip ${valor === false ? 'on ' + (invertido ? 'sim' : 'nao') : ''}" data-a="set" data-b="${bind}" data-v="false">${icon('x')} Não</button></div>`;
}

// Medidor (velocímetro) de 0 a 100
export function medidor(nota, nivel) {
  const cores = ['#1E8E4E', '#E9A100', '#F47A1F', '#D8231B'];
  const fx = [0, 25, 50, 75, 100];
  const cx = 150, cy = 150, r = 115;
  const ang = (v) => Math.PI * (1 - v / 100);
  const pt = (v, rr = r) => [cx + rr * Math.cos(ang(v)), cy - rr * Math.sin(ang(v))];
  let arcos = '';
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = pt(fx[i] + 0.6), [x2, y2] = pt(fx[i + 1] - 0.6);
    arcos += `<path d="M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}" stroke="${cores[i]}" stroke-width="26" fill="none"/>`;
  }
  const [px, py] = pt(nota, r - 28);
  const corNivel = { Baixo: cores[0], Moderado: cores[1], Alto: cores[2], 'Crítico': cores[3] }[nivel] || '#8A9099';
  return `<div class="medidor"><svg viewBox="0 0 300 205" role="img" aria-label="Nota de risco ${nota} de 100, nível ${esc(nivel)}">
    ${arcos}
    <g class="ponteiro" style="transform-origin:150px 150px; transition: transform .8s cubic-bezier(.3,1.4,.6,1)">
      <line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="#2B2D31" stroke-width="6" stroke-linecap="round"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="12" fill="#2B2D31"/>
    <text x="150" y="200" text-anchor="middle" font-size="44" font-weight="900" fill="#2B2D31" font-family="Inter,Arial,sans-serif">${nota}</text>
    <text x="22" y="170" font-size="12" fill="#6F737C" font-family="Inter,Arial">0</text><text x="262" y="170" font-size="12" fill="#6F737C" font-family="Inter,Arial">100</text>
  </svg><div class="nivel" style="color:${corNivel}">Risco ${esc(nivel)}</div><div class="peq mudo">nota de risco de 0 a 100</div></div>`;
}

export function lerArquivo(accept, { capture = false, multiplo = false } = {}) {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    if (capture) i.capture = 'environment';
    i.multiple = multiplo;
    i.className = 'oculto';
    i.onchange = () => { res(multiplo ? [...i.files] : i.files[0] || null); i.remove(); };
    document.body.appendChild(i);
    i.click();
  });
}

export async function sha256(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// caminho "a.b.0.c" -> leitura/escrita em objeto
export function getPath(o, p) {
  return p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
}
export function setPath(o, p, v) {
  const ks = p.split('.');
  let a = o;
  for (let i = 0; i < ks.length - 1; i++) {
    if (a[ks[i]] == null) a[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    a = a[ks[i]];
  }
  a[ks[ks.length - 1]] = v;
}
