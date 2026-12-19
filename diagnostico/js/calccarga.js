// Calculadora de carga de incêndio (IT 14/2026, Anexo C e Tabela C.1)
import { icon } from './icons.js';
import { esc, abrirModal, fecharModal, toast, num } from './ui.js';
import { calcularLevantamento } from './motor.js';

let st = null; // { lev, base, aoAplicar }

function linha(i, idx) {
  return `<div class="cc-linha">
    <div class="cc-nome"><b>${esc(i.nome)}</b><small class="mudo">${num(i.hi, 1)} MJ/kg</small></div>
    <label class="cc-kg"><input type="number" inputmode="decimal" min="0" step="any" value="${i.kg ?? ''}" data-cc="kg" data-i="${idx}" aria-label="Massa de ${esc(i.nome)} em kg"><span>kg</span></label>
    <span class="cc-mj" data-cc-mj="${idx}">${num((Number(i.kg) || 0) * i.hi)} MJ</span>
    <button class="btn-ic" data-cc-rem="${idx}" aria-label="Remover ${esc(i.nome)}">${icon('lixo')}</button>
  </div>`;
}

function htmlResultado() {
  const r = calcularLevantamento(st.lev, st.base);
  const faixas = st.base.classificacao.riscoPorCarga.faixas;
  const max = 1500;
  const pos = Math.min(r.qfi, max) / max * 100;
  const cor = r.risco ? ({ baixo: 'verde', medio: 'amarelo', alto: 'vermelho' }[r.risco.nivel] || '') : '';
  return `<div class="cc-res">
    <div class="cc-num"><b>${r.qfi ? num(Math.round(r.qfi)) : '—'}</b> <span>MJ/m²</span>
      ${r.risco ? `<span class="cc-selo ${cor}">${esc(r.risco.nome)}</span>` : ''}</div>
    <div class="cc-barra"><i style="width:${300 / max * 100}%" class="verde"></i><i style="width:${900 / max * 100}%" class="amarelo"></i><i style="width:${300 / max * 100}%" class="vermelho"></i>
      ${r.qfi ? `<em style="left:${pos}%"></em>` : ''}</div>
    <div class="cc-esc"><span style="left:0">0</span><span style="left:20%">300</span><span style="left:80%">1.200</span><span style="left:100%">1.500+</span></div>
    <p class="peq mudo">Carga total ${num(Math.round(r.totalMJ))} MJ ÷ ${num(r.area)} m² = ${num(Math.round(r.qfi))} MJ/m². Faixas: ${faixas.map((f) => esc(f.nome)).join(' • ')} (Decreto 69.118/2024, Tabela 3).</p>
  </div>`;
}

function render() {
  const m = document.querySelector('.modal');
  if (!m) return;
  m.querySelector('[data-cc-chips]').innerHTML = st.comuns.filter((c) => !st.lev.itens.some((i) => i.nome === c.nome))
    .map((c) => `<button class="chip" data-cc-add="${esc(c.nome)}">${icon('mais')} ${esc(c.nome)}</button>`).join('');
  m.querySelector('[data-cc-lista]').innerHTML = st.lev.itens.length ? st.lev.itens.map(linha).join('') : '<p class="mudo peq">Escolha os materiais abaixo.</p>';
  atualizar();
}
function atualizar() {
  const m = document.querySelector('.modal');
  st.lev.itens.forEach((i, idx) => { const x = m.querySelector(`[data-cc-mj="${idx}"]`); if (x) x.textContent = `${num(Math.round((Number(i.kg) || 0) * i.hi))} MJ`; });
  m.querySelector('[data-cc-res]').innerHTML = htmlResultado();
}

function adicionar(nome) {
  const mat = st.base.calculadoraCarga.materiais.find((x) => x.nome === nome);
  if (!mat) return;
  if (st.lev.itens.some((i) => i.nome === nome)) return toast('Esse material já está na lista.');
  st.lev.itens.push({ nome: mat.nome, hi: mat.hi, kg: '' });
  render();
  const ins = document.querySelectorAll('[data-cc="kg"]');
  ins[ins.length - 1]?.focus();
}

export function abrirCalculadora(D, base, aoAplicar) {
  const cfg = base.calculadoraCarga;
  const ant = D.edificacao.levantamentoCarga;
  st = { base, aoAplicar, lev: { area: ant?.area || D.edificacao.area || '', itens: (ant?.itens || []).map((i) => ({ ...i })) } };
  st.comuns = cfg.comuns.map((n) => cfg.materiais.find((x) => x.nome === n)).filter(Boolean);
  const corpo = `
    <p class="peq mudo">Informe a área do piso e a massa (kg) de cada material. Fórmula: <b>qfi = Σ(Mi × Hi) ÷ Af</b> (IT 14/2026, Anexo C), com o potencial calorífico Hi da Tabela C.1.</p>
    <label class="campo"><span>Área do piso considerada (m²)</span><input type="number" inputmode="decimal" min="0" step="any" value="${st.lev.area}" data-cc="area"></label>
    <div data-cc-lista class="cc-lista"></div>
    <div class="campo"><span>Adicionar material</span>
      <div class="chips" data-cc-chips></div>
      <select data-cc="outro" aria-label="Outro material da Tabela C.1"><option value="">Outro material da Tabela C.1…</option>${cfg.materiais.map((x) => `<option>${esc(x.nome)}</option>`).join('')}</select>
    </div>
    <div data-cc-res class="cc-fixo"></div>
    <ul class="cc-avisos">${cfg.avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`;
  const m = abrirModal('Calculadora de carga de incêndio', corpo, {
    icone: 'fogo',
    rodape: `<button class="btn" data-cc-fechar>Cancelar</button><button class="btn prim" data-cc-aplicar>${icon('check')} Usar no diagnóstico</button>`,
  });
  m.classList.add('modal-calc');
  render();
  m.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.dataset.cc === 'area') { st.lev.area = el.value === '' ? '' : Number(el.value); atualizar(); }
    if (el.dataset.cc === 'kg') { st.lev.itens[Number(el.dataset.i)].kg = el.value === '' ? '' : Number(el.value); atualizar(); }
  });
  m.addEventListener('change', (ev) => {
    if (ev.target.dataset.cc === 'outro' && ev.target.value) { adicionar(ev.target.value); ev.target.value = ''; }
  });
  m.addEventListener('click', (ev) => {
    const add = ev.target.closest('[data-cc-add]');
    if (add) { ev.preventDefault(); ev.stopPropagation(); return adicionar(add.dataset.ccAdd); }
    const rem = ev.target.closest('[data-cc-rem]');
    if (rem) { ev.preventDefault(); ev.stopPropagation(); st.lev.itens.splice(Number(rem.dataset.ccRem), 1); return render(); }
    if (ev.target.closest('[data-cc-fechar]')) { ev.stopPropagation(); return fecharModal(); }
    if (ev.target.closest('[data-cc-aplicar]')) {
      ev.stopPropagation();
      const r = calcularLevantamento(st.lev, st.base);
      if (!(r.area > 0) || !(r.totalMJ > 0)) return toast('Informe a área e a massa de pelo menos um material.', true);
      const valor = Math.round(r.qfi);
      const lev = { area: r.area, itens: st.lev.itens.filter((i) => Number(i.kg) > 0), totalMJ: Math.round(r.totalMJ), qfi: valor, aplicado: valor, data: new Date().toISOString() };
      fecharModal();
      st.aoAplicar(lev);
    }
  });
}
