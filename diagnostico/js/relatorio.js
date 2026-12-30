// Tela 7: relatório final em PDF (gerado no aparelho), proposta comercial opcional e WhatsApp.
import { icon } from './icons.js';
import { STATUS, PRIORIDADES, EMPRESA, AVISO_LEGAL, comodoInfo, equipInfo, RISCOS, CLASSES_FOGO, CATEGORIAS, SIGLAS } from './catalogo.js';
import { itensSugeridos, kgGLP, localDoRisco, nomeOcupacao, statusClassificacao, estimarLotacao } from './motor.js';
import { esc, toast, dataBR, num, reais, medidor, selo } from './ui.js';
import { db } from './db.js';
import { mapaParaImagem } from './mapa.js';
import { urlFoto, agendarSalvar, salvarAgora, render } from './app.js';
import { frasePainel } from './painel.js';

// ---------------------------------------------------------------- pontos principais
export function pontosPrincipais(av) {
  const out = [];
  for (const a of av.plano.imediato.slice(0, 3)) out.push(a.texto);
  if (av.riscosAtivos.length) out.push('Riscos presentes no local: ' + av.riscosAtivos.map((r) => r.nome).join('; ') + '.');
  if (av.contagem.verde) out.push(`${av.contagem.verde} ${av.contagem.verde === 1 ? 'item já está conforme' : 'itens já estão conformes'} e devem ser mantidos com manutenção periódica.`);
  if (out.length < 3 && av.plano.curto.length) out.push(`${av.plano.curto.length} ajuste(s) de curto prazo para regularizar equipamentos e sinalização.`);
  if (out.length < 3 && av.plano.melhoria.length) out.push(`${av.plano.melhoria.length} melhoria(s) preventiva(s) recomendada(s).`);
  if (out.length < 3) out.push('Manter extintores, iluminação e sinalização inspecionados e dentro da validade.');
  return out.slice(0, 5);
}

const CHAVE_INST = 'servico:instalacao';
const valorLinha = (l) => (Number(l.quantidade) || 0) * (Number(l.preco) || 0);

function linhasProposta(S) {
  const sug = itensSugeridos(S.av);
  const salvos = new Map((S.D.proposta.itens || []).map((i) => [i.chave, i]));
  const precos = S.precos || {};
  const linhas = sug.map((s) => {
    const sv = salvos.get(s.chave);
    return { chave: s.chave, descricao: s.descricao, quantidade: sv?.quantidade ?? s.quantidade, preco: sv?.preco ?? precos[s.chave] ?? '', incluir: sv?.incluir ?? true };
  });
  for (const sv of S.D.proposta.itens || []) if (sv.manual) linhas.push(sv);
  // serviço de instalação: sempre a última linha, com valor próprio
  const si = salvos.get(CHAVE_INST);
  linhas.push({ chave: CHAVE_INST, servico: true, descricao: si?.descricao ?? 'Serviço de instalação (mão de obra)', quantidade: si?.quantidade ?? 1, preco: si?.preco ?? precos[CHAVE_INST] ?? '', incluir: si?.incluir ?? true });
  return linhas;
}

function textoTotal(linhas) {
  const inc = linhas.filter((x) => x.incluir);
  const equip = inc.filter((x) => !x.servico).reduce((s, x) => s + valorLinha(x), 0);
  const inst = inc.filter((x) => x.servico).reduce((s, x) => s + valorLinha(x), 0);
  return `Equipamentos: ${reais(equip)} • Instalação: ${reais(inst)} • Total: ${reais(equip + inst)}`;
}

export async function telaRelatorio(S) {
  const D = S.D, av = S.av;
  S.precos = (await db.config('precos')) || {};
  const pp = pontosPrincipais(av);
  const prop = D.proposta || (D.proposta = { ativa: false, itens: [] });
  let tabProp = '';
  if (prop.ativa) {
    const linhas = linhasProposta(S);
    const total = linhas.filter((l) => l.incluir).reduce((s, l) => s + (Number(l.quantidade) || 0) * (Number(l.preco) || 0), 0);
    tabProp = `<div class="tab-rolagem"><table class="tabela"><thead><tr><th></th><th>Item</th><th class="num">Qtd.</th><th class="num">Preço unit. (R$)</th><th class="num">Total</th></tr></thead><tbody>
      ${linhas.map((l, i) => `<tr${l.servico ? ' class="linha-servico"' : ''}><td><input type="checkbox" style="width:24px;min-height:24px" data-prop="${i}" data-campo="incluir" ${l.incluir ? 'checked' : ''}></td>
        <td>${l.manual || l.servico ? `<input data-prop="${i}" data-campo="descricao" value="${esc(l.descricao)}">` : esc(l.descricao)}${l.servico ? '<div class="peq mudo">Valor do serviço de instalação. Desmarque se não for cobrado.</div>' : ''}</td>
        <td class="num" style="width:80px"><input type="number" inputmode="numeric" min="0" data-prop="${i}" data-campo="quantidade" value="${esc(l.quantidade)}"></td>
        <td class="num" style="width:130px"><input type="number" inputmode="decimal" min="0" step="0.01" data-prop="${i}" data-campo="preco" value="${esc(l.preco)}" placeholder="0,00"></td>
        <td class="num" data-total-linha="${i}">${reais((Number(l.quantidade) || 0) * (Number(l.preco) || 0))}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="linha entre" style="margin-top:8px"><button class="btn peq" data-a="prop-add">${icon('mais')} Item avulso</button><div class="total" data-total-prop>${textoTotal(linhas)}</div></div>
      <button class="btn bloco" style="margin-top:12px" data-a="proposta-pdf">${icon('pdf')} Gerar proposta comercial (PDF à parte)</button>`;
  }
  return `<div class="cab-tela"><h1>Relatório final</h1><p>PDF gerado no próprio aparelho, pronto para enviar ao cliente.</p></div>
  <div class="cartao"><div class="linha" style="align-items:flex-start">
    <div style="flex:1 1 260px"><img src="img/logo.png" alt="Fire Command" style="width:110px"><h2 style="margin-top:8px">${esc(D.cliente.nome)}</h2>
      <p class="mudo">${esc(D.cliente.endereco || '')} ${D.cliente.municipio ? '– ' + esc(D.cliente.municipio) : ''}<br>Visita em ${dataBR(D.visita.data)} • Técnico: ${esc(D.visita.tecnico || '—')}</p></div>
    <div style="flex:0 1 240px">${medidor(av.nota, av.nivel)}</div></div>
    <div class="prev-sec"><h3>Resumo executivo</h3><p>${esc(nomeOcupacao(av.classificacao))} • ${num(av.classificacao.area)} m² • ${esc(av.classificacao.processo?.nome || '')}</p>
      <ul>${pp.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
    <div class="prev-sec"><h3>Conteúdo do PDF</h3><p class="peq">Capa • Resumo executivo • Dados coletados (estrutura, cômodos, fotos, planta marcada) • Tabela de conformidade colorida • Orientações normativas com citação da IT • Recomendações técnicas • Plano de ação (Imediato / Curto prazo / Melhoria preventiva) • Contatos e aviso legal em todas as páginas.</p></div>
    <div class="grade g2" style="margin-top:14px">
      <button class="btn prim bloco" data-a="pdf">${icon('pdf')} Baixar PDF do relatório</button>
      <button class="btn zap bloco" data-a="zap">${icon('whatsapp')} Enviar ao cliente no WhatsApp</button>
    </div>
    <p class="legal">${esc(AVISO_LEGAL)}</p>
  </div>
  <div class="cartao tec"><label class="consent ${prop.ativa ? 'ok' : ''}"><input type="checkbox" data-a-prop-toggle ${prop.ativa ? 'checked' : ''}><span><b>Incluir proposta comercial</b><br><span class="peq mudo">Lista de equipamentos e serviços sugeridos, com preço, em um PDF separado do relatório técnico.</span></span></label>
    ${tabProp ? `<div style="margin-top:14px">${tabProp}</div>` : ''}</div>
  <div class="cartao"><h3>${icon('whatsapp')} Fire Command</h3><p class="mudo">${EMPRESA.telefone} • ${EMPRESA.email} • ${EMPRESA.instagram}</p>
    <button class="btn zap" data-a="falar-zap">${icon('whatsapp')} Falar no WhatsApp</button></div>`;
}

// eventos de edição da proposta (delegados aqui para manter app.js enxuto)
document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.hasAttribute('data-a-prop-toggle')) {
    const { S } = await import('./app.js');
    S.D.proposta.ativa = el.checked;
    agendarSalvar();
    render();
  }
});
document.addEventListener('input', async (ev) => {
  const el = ev.target;
  if (!el.dataset.prop) return;
  const { S } = await import('./app.js');
  const linhas = linhasProposta(S);
  const l = linhas[Number(el.dataset.prop)];
  if (!l) return;
  const c = el.dataset.campo;
  l[c] = c === 'incluir' ? el.checked : c === 'descricao' ? el.value : el.value === '' ? '' : Number(el.value);
  S.D.proposta.itens = linhas;
  if (c === 'preco' && !l.manual) { S.precos[l.chave] = l.preco; db.setConfig('precos', S.precos); }
  agendarSalvar();
  const tl = document.querySelector(`[data-total-linha="${el.dataset.prop}"]`);
  if (tl) tl.textContent = reais((Number(l.quantidade) || 0) * (Number(l.preco) || 0));
  const tt = document.querySelector('[data-total-prop]');
  if (tt) tt.textContent = textoTotal(linhas);
});

export async function acaoRelatorio(a, el, S) {
  if (a === 'pdf' || a === 'zap') {
    await salvarAgora();
    toast('Gerando PDF…');
    const doc = await gerarRelatorioPDF(S);
    const nome = `Diagnostico-FireCommand-${slug(S.D.cliente.nome)}-${S.D.visita.data || ''}.pdf`;
    S.D.concluido = true;
    agendarSalvar();
    if (a === 'pdf') { doc.save(nome); toast('PDF gerado'); return true; }
    await compartilhar(doc, nome, S);
    return true;
  }
  if (a === 'proposta-pdf') {
    await salvarAgora();
    const doc = await gerarPropostaPDF(S);
    doc.save(`Proposta-FireCommand-${slug(S.D.cliente.nome)}.pdf`);
    return true;
  }
  if (a === 'prop-add') {
    const linhas = linhasProposta(S);
    linhas.splice(linhas.length - 1, 0, { chave: 'manual:' + Date.now(), descricao: 'Novo item', quantidade: 1, preco: '', incluir: true, manual: true });
    S.D.proposta.itens = linhas;
    agendarSalvar();
    render();
    return true;
  }
  if (a === 'falar-zap') {
    window.open(`https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent('Olá, Fire Command! Gostaria de falar sobre prevenção e proteção contra incêndio.')}`, '_blank', 'noopener');
    return true;
  }
  return false;
}

const slug = (s) => String(s || 'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

function telefoneZap(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length <= 11) d = '55' + d;
  return d;
}

async function compartilhar(doc, nome, S) {
  const blob = doc.output('blob');
  const arquivo = new File([blob], nome, { type: 'application/pdf' });
  const texto = `Olá, ${S.D.cliente.nome}! Segue o diagnóstico de risco de incêndio realizado pela Fire Command em ${dataBR(S.D.visita.data)}. Nota de risco: ${S.av.nota}/100 (${S.av.nivel}). Qualquer dúvida, fale com a gente: ${EMPRESA.telefone}.`;
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: 'Diagnóstico de Risco de Incêndio', text: texto });
      return;
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  // sem compartilhamento de arquivos: baixa o PDF e abre a conversa com o texto
  doc.save(nome);
  const tel = telefoneZap(S.D.cliente.telefone);
  toast('PDF baixado. Anexe o arquivo na conversa do WhatsApp.');
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
}

// ---------------------------------------------------------------- PDF
const COR = { grafite: [43, 45, 49], fogo: [227, 38, 28], laranja: [244, 122, 31], floresta: [31, 77, 58], mudo: [111, 115, 124], linha: [226, 224, 218], fundo: [245, 244, 241] };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// fontes padrão do PDF não têm alguns símbolos
const t = (s) => String(s ?? '').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/₂/g, '2').replace(/→/g, '->').replace(/[✓✔]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\u00a0/g, ' ');

let logoCache = {};
async function imagemDataUrl(src) {
  if (logoCache[src]) return logoCache[src];
  const r = await fetch(src);
  const b = await r.blob();
  const u = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
  DIMS.set(u, await dims(u));
  logoCache[src] = u;
  return u;
}
// Desenha a logo dentro da caixa sem distorcer: usa a proporção real do arquivo,
// medida quando a imagem é carregada (imagemDataUrl).
const DIMS = new Map();
function imagemNaCaixa(doc, url, x, y, w, h) {
  const d = DIMS.get(url) || { w: 1, h: 1 };
  const k = Math.min(w / d.w, h / d.h);
  doc.addImage(url, 'PNG', x + (w - d.w * k) / 2, y + (h - d.h * k) / 2, d.w * k, d.h * k);
}
function dims(url) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res({ w: i.width, h: i.height }); i.onerror = () => res({ w: 4, h: 3 }); i.src = url; });
}

function novoDoc() {
  const { jsPDF } = window.jspdf;
  return new jsPDF({ unit: 'mm', format: 'a4', compress: true });
}

const W = 210, H = 297, M = 16;

function cabecalho(doc, logo, titulo) {
  imagemNaCaixa(doc, logo, M, 6, 15, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COR.mudo);
  doc.text(doc.splitTextToSize(t(titulo), 120)[0], W - M, 17, { align: 'right' });
  doc.setDrawColor(...COR.fogo);
  doc.setLineWidth(0.8);
  doc.line(M, 25, W - M, 25);
}

async function rodapes(doc, S, titulo = 'Diagnóstico de Risco de Incêndio', comCapa = true) {
  const logo = await imagemDataUrl('img/logo.png');
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    if (i > 1 || !comCapa) cabecalho(doc, logo, titulo + (S.D.cliente.nome ? ' – ' + S.D.cliente.nome : ''));
    doc.setDrawColor(...COR.linha);
    doc.setLineWidth(0.3);
    doc.line(M, H - 22, W - M, H - 22);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(...COR.mudo);
    doc.text(doc.splitTextToSize(t(AVISO_LEGAL), W - 2 * M), M, H - 18);
    doc.setFont('helvetica', 'normal');
    doc.text(t(`Fire Command • ${EMPRESA.telefone} (WhatsApp) • ${EMPRESA.email} • ${EMPRESA.instagram}`), M, H - 9);
    doc.text(`${i} / ${n}`, W - M, H - 9, { align: 'right' });
  }
}

function tituloSecao(doc, y, txt) {
  doc.setFillColor(...COR.fogo);
  doc.rect(M, y - 4.5, 2.2, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COR.grafite);
  doc.text(t(txt), M + 5, y);
  return y + 8;
}

function paragrafo(doc, y, txt, { tam = 10, cor = COR.grafite, estilo = 'normal', larg = W - 2 * M, x = M, entre = 1.2 } = {}) {
  doc.setFont('helvetica', estilo);
  doc.setFontSize(tam);
  doc.setTextColor(...cor);
  const ls = doc.splitTextToSize(t(txt), larg);
  for (const l of ls) {
    if (y > H - 30) { doc.addPage(); y = 34; }
    doc.text(l, x, y);
    y += tam * 0.42 * entre + 0.6;
  }
  return y;
}

function garantir(doc, y, alto, S, logo) {
  if (y + alto > H - 28) { doc.addPage(); return 34; }
  return y;
}

function desenharMedidor(doc, cx, cy, r, nota, nivel) {
  const cores = ['#1E8E4E', '#E9A100', '#F47A1F', '#D8231B'];
  doc.setLineWidth(r * 0.22);
  for (let i = 0; i < 4; i++) {
    doc.setDrawColor(...hex(cores[i]));
    const a0 = i * 25 + 0.8, a1 = (i + 1) * 25 - 0.8;
    for (let v = a0; v < a1; v += 1) {
      const p = (x) => Math.PI * (1 - x / 100);
      doc.line(cx + r * Math.cos(p(v)), cy - r * Math.sin(p(v)), cx + r * Math.cos(p(Math.min(a1, v + 1.05))), cy - r * Math.sin(p(Math.min(a1, v + 1.05))));
    }
  }
  const ang = Math.PI * (1 - nota / 100);
  doc.setDrawColor(...COR.grafite);
  doc.setLineWidth(1.4);
  doc.line(cx, cy, cx + (r - 6) * Math.cos(ang), cy - (r - 6) * Math.sin(ang));
  doc.setFillColor(...COR.grafite);
  doc.circle(cx, cy, 2.4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(String(nota), cx, cy + 10.5, { align: 'center' });
  const corN = { Baixo: cores[0], Moderado: cores[1], Alto: cores[2], 'Crítico': cores[3] }[nivel] || '#8A9099';
  doc.setTextColor(...hex(corN));
  doc.setFontSize(13);
  doc.text(t('Risco ' + nivel), cx, cy + 17, { align: 'center' });
  doc.setTextColor(...COR.mudo);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text('nota de risco de 0 a 100', cx, cy + 21, { align: 'center' });
}

export async function gerarRelatorioPDF(S) {
  const D = S.D, av = S.av, cls = av.classificacao;
  const doc = novoDoc();
  const logo = await imagemDataUrl('img/logo.png');
  const logoEsc = await imagemDataUrl('img/logo-escuro.png');
  doc.setProperties({ title: `Diagnóstico de Risco de Incêndio – ${t(D.cliente.nome)}`, author: 'Fire Command', subject: 'Diagnóstico orientativo de prevenção', creator: 'Fire Command – Diagnóstico' });

  // ---------- capa
  doc.setFillColor(...COR.grafite);
  doc.rect(0, 0, W, 118, 'F');
  doc.setFillColor(...COR.fogo);
  doc.rect(0, 118, W, 3, 'F');
  doc.setFillColor(...COR.laranja);
  doc.rect(0, 121, W, 1.2, 'F');
  imagemNaCaixa(doc, logoEsc, M, 14, 50, 50);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text(t('Diagnóstico de Risco'), M, 80);
  doc.text(t('de Incêndio'), M, 92);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(t(`${CATEGORIAS[D.edificacao.categoria]?.nome || ''} • ${nomeOcupacao(cls)}`), M, 104);
  let y = 142;
  doc.setTextColor(...COR.mudo);
  doc.setFontSize(9);
  doc.text('CLIENTE', M, y);
  doc.setTextColor(...COR.grafite);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  y = paragrafo(doc, y + 8, D.cliente.nome, { tam: 18, estilo: 'bold', larg: W - 2 * M });
  doc.setFont('helvetica', 'normal');
  y = paragrafo(doc, y + 1, `${D.cliente.endereco || ''}${D.cliente.municipio ? ' – ' + D.cliente.municipio : ''} – SP`, { tam: 11, larg: W - 2 * M });
  y += 6;
  const info = [['Data da visita', dataBR(D.visita.data)], ['Técnico responsável', D.visita.tecnico || '—'], ['Contato do cliente', [D.cliente.telefone, D.cliente.email].filter(Boolean).join(' • ') || '—']];
  for (const [k, v] of info) {
    doc.setFontSize(8.5); doc.setTextColor(...COR.mudo); doc.setFont('helvetica', 'normal'); doc.text(t(k.toUpperCase()), M, y);
    doc.setFontSize(11); doc.setTextColor(...COR.grafite); doc.setFont('helvetica', 'bold'); doc.text(t(v), M, y + 5.5);
    y += 14;
  }
  doc.setFillColor(...COR.fundo);
  doc.roundedRect(M, 236, W - 2 * M, 22, 3, 3, 'F');
  paragrafo(doc, 244, 'Base normativa: Decreto Estadual nº 69.118/2024 (Regulamento de Segurança Contra Incêndios) e Instruções Técnicas do Corpo de Bombeiros da Polícia Militar do Estado de São Paulo (CBPMESP).', { tam: 9, cor: COR.grafite, larg: W - 2 * M - 10, x: M + 5 });

  // ---------- resumo executivo
  doc.addPage();
  y = tituloSecao(doc, 36, 'Resumo executivo');
  desenharMedidor(doc, M + 34, y + 32, 28, av.nota, av.nivel);
  const cont = [['verde', av.contagem.verde, 'Conformes'], ...(av.casa ? [] : [['vermelho', av.contagem.vermelho, 'Não conformes']]), ['amarelo', av.contagem.amarelo, 'Ajustes'], ['azul', av.contagem.azul, 'Recomendações']];
  let cx = 92;
  const lw = (W - M - cx - (cont.length - 1) * 3) / cont.length;
  for (const [st, n, rot] of cont) {
    doc.setFillColor(...hex(STATUS[st].cor));
    doc.roundedRect(cx, y + 6, lw, 24, 3, 3, 'F');
    doc.setTextColor(st === 'amarelo' ? 43 : 255, st === 'amarelo' ? 33 : 255, st === 'amarelo' ? 0 : 255);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(String(n), cx + 3, y + 16);
    doc.setFontSize(cont.length > 3 ? 6.2 : 7.5); doc.text(t(rot), cx + 3, y + 24);
    cx += lw + 3;
  }
  paragrafo(doc, y + 40, frasePainel(av) + '.', { tam: 9.5, cor: COR.grafite, x: 92, larg: W - M - 92 });
  y += 62;
  if (av.casa) {
    doc.setFillColor(234, 242, 253);
    doc.roundedRect(M, y, W - 2 * M, 16, 2, 2, 'F');
    paragrafo(doc, y + 6, 'Residência unifamiliar: não há exigência de licenciamento no Corpo de Bombeiros. Todos os itens deste relatório são RECOMENDAÇÕES PREVENTIVAS.', { tam: 9.5, cor: [17, 64, 126], larg: W - 2 * M - 8, x: M + 4, estilo: 'bold' });
    y += 22;
  }
  const lotIT = estimarLotacao(D, S.base);
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'grid',
    head: [[{ content: 'Classificação da edificação', colSpan: 2 }]],
    body: [
      ['Ocupação', t(`Grupo ${cls.ocupacao?.grupo || ''} • ${nomeOcupacao(cls)}`)],
      ['Área construída', `${num(cls.area)} m²`],
      ['Pavimentos / altura considerada', t(`${D.edificacao.pavimentos || 1} pavimento(s) • ${cls.alturaConsiderada ? num(cls.alturaConsiderada, 1) + ' m' : 'térrea'} (Tipo ${cls.alturaClasse.tipo} – ${cls.alturaClasse.nome})`)],
      ['Lotação estimada', t(`${D.edificacao.lotacao ? `${D.edificacao.lotacao} pessoas` : '—'}${lotIT?.total ? ` • mínimo pela IT 42/2026, Anexo A: ${lotIT.total} pessoas (${lotIT.texto})` : ''}`)],
      ['Carga de incêndio', t(`${num(cls.cargaEspecifica)} MJ/m²${cls.cargaInformada ? ' (informada pelo técnico)' : ' (valor de tabela)'} • total ${num(cls.cargaTotalMJ / 1000, 1)} GJ • ${cls.risco?.nome || 'risco não definido'}`)],
      ['Pontos a confirmar na classe de risco', t(cls.alertas.map((a) => '- ' + a).join('\n'))],
      ['Processo aplicável', t(`${cls.processo?.nome || '—'}${cls.vigencia ? ` • validade da licença: ${cls.vigencia.texto}` : ''}`)],
      ['Fontes', t(cls.referencias.join('; ') + (statusClassificacao(cls, S.base) === 'VALIDADA' ? '' : ' (A VALIDAR)'))],
    ],
    styles: { fontSize: 8.5, cellPadding: 2, textColor: COR.grafite, lineColor: COR.linha },
    headStyles: { fillColor: COR.grafite, textColor: 255 },
    columnStyles: { 0: { cellWidth: 52, fontStyle: 'bold' } },
  });
  y = doc.lastAutoTable.finalY + 10;
  const lev = D.edificacao.levantamentoCarga;
  if (lev?.itens?.length) {
    y = garantir(doc, y, 14 + 7 * (lev.itens.length + 4), S, logo);
    doc.autoTable({
      startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'grid',
      head: [[{ content: t(`Levantamento da carga de incêndio – IT 14/2026, Anexo C: qfi = soma (Mi × Hi) ÷ Af${lev.aplicado === Number(D.edificacao.cargaInformada) ? '' : ' – não usado na classificação'}`), colSpan: 4 }], ['Material', 'Hi (MJ/kg)', 'Massa (kg)', 'Energia (MJ)']],
      body: lev.itens.map((i) => [t(i.nome), num(i.hi, 1), num(i.kg, 1), num(Math.round(i.kg * i.hi))]),
      foot: [[t(`Área do piso: ${num(lev.area)} m²`), '', 'Total', num(lev.totalMJ)], [t('Carga de incêndio específica (qfi)'), '', '', `${num(lev.qfi)} MJ/m²`]],
      styles: { fontSize: 8.5, cellPadding: 2, textColor: COR.grafite, lineColor: COR.linha },
      headStyles: { fillColor: COR.grafite, textColor: 255 },
      footStyles: { fillColor: [245, 244, 241], textColor: COR.grafite, fontStyle: 'bold' },
      showFoot: 'lastPage',
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    });
    y = doc.lastAutoTable.finalY + 10;
  }
  y = garantir(doc, y, 30, S, logo);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...COR.grafite);
  doc.text('Pontos principais', M, y);
  y += 6;
  for (const p of pontosPrincipais(av)) {
    y = garantir(doc, y, 10, S, logo);
    doc.setFillColor(...COR.laranja);
    doc.circle(M + 1.5, y - 1.2, 1.1, 'F');
    y = paragrafo(doc, y, p, { tam: 10, x: M + 5, larg: W - 2 * M - 5 }) + 1.5;
  }

  // ---------- dados coletados
  doc.addPage();
  y = tituloSecao(doc, 36, 'Dados coletados');
  const riscos = RISCOS.filter((r) => D.edificacao.riscos[r.id]?.ativo).map((r) => {
    const loc = comodoInfo(localDoRisco(D, r.id)).nome;
    return [t(r.nome), t(`${loc}${r.id === 'glp' ? ` • ${Object.entries(D.edificacao.riscos.glp.botijoes || {}).filter(([, q]) => q).map(([k, q]) => `${q}× ${k}`).join(', ')} (${num(kgGLP(D))} kg)` : ''}`)];
  });
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'striped',
    head: [['Item de risco presente', 'Local / detalhe']],
    body: riscos.length ? riscos : [['Nenhum item de risco especial informado', '']],
    styles: { fontSize: 8.5, cellPadding: 2 }, headStyles: { fillColor: COR.floresta },
  });
  y = doc.lastAutoTable.finalY + 6;
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'striped',
    head: [['Cômodo / ambiente', 'Área', 'Classes de fogo', 'Equipamentos encontrados', 'Observações']],
    body: D.comodos.map((m) => [t(m.nome), m.area ? `${num(m.area)} m²` : '—', (av.porComodo[m.id]?.classes || []).join(' '),
      t((m.equipamentos || []).map((e) => `${e.quantidade || 1}× ${equipInfo(e.tipo).curto}${e.capacidade ? ' ' + e.capacidade : ''}`).join(', ') || 'Nenhum'), t(m.obs || '')]),
    styles: { fontSize: 8.5, cellPadding: 2 }, headStyles: { fillColor: COR.floresta },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 38 }, 1: { cellWidth: 16 }, 2: { cellWidth: 20 } },
  });
  y = doc.lastAutoTable.finalY + 6;
  paragrafo(doc, y, 'Classes de fogo: ' + Object.entries(CLASSES_FOGO).map(([k, v]) => `${k} = ${v.desc}`).join('; ') + '.', { tam: 7.5, cor: COR.mudo });
  y += 10;

  // planta marcada
  const pl = D.edificacao.planta;
  if (pl) {
    const url = await urlFoto(pl.fotoId);
    const im = url && (await mapaParaImagem(url, D, av));
    if (im) {
      const larg = W - 2 * M;
      let alt = (im.altura / im.largura) * larg;
      const maxAlt = H - 34 - 40;
      let lg = larg;
      if (alt > maxAlt) { lg = (larg * maxAlt) / alt; alt = maxAlt; }
      if (y + alt + 14 > H - 28) { doc.addPage(); y = 34; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...COR.grafite);
      doc.text('Planta com marcações', M, y); y += 4;
      doc.addImage(im.dataUrl, 'JPEG', M + (larg - lg) / 2, y, lg, alt);
      y += alt + 4;
      let lx = M;
      doc.setFontSize(8); doc.setFont('helvetica', 'normal');
      for (const s of ['verde', ...(av.casa ? [] : ['vermelho']), 'amarelo', 'azul']) {
        doc.setFillColor(...hex(STATUS[s].cor)); doc.circle(lx + 1.5, y - 1, 1.5, 'F');
        doc.setTextColor(...COR.grafite); doc.text(t(STATUS[s].nome), lx + 4.5, y); lx += doc.getTextWidth(t(STATUS[s].nome)) + 12;
      }
      y += 8;
    }
  }
  // fotos
  const fotos = [];
  for (const m of D.comodos) {
    for (const f of m.fotos || []) fotos.push({ id: f, leg: m.nome });
    for (const e of m.equipamentos || []) if (e.fotoId) fotos.push({ id: e.fotoId, leg: `${equipInfo(e.tipo).curto} – ${m.nome}` });
  }
  if (fotos.length) {
    y = garantir(doc, y, 60, S, logo);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...COR.grafite);
    doc.text('Registro fotográfico', M, y); y += 4;
    const col = 3, gap = 4, fw = (W - 2 * M - gap * (col - 1)) / col, fh = fw * 0.75;
    let i = 0;
    for (const f of fotos.slice(0, 18)) {
      const url = await urlFoto(f.id);
      if (!url) continue;
      if (i % col === 0 && i) y += fh + 9;
      if (i % col === 0) { const ny = garantir(doc, y, fh + 9, S, logo); y = ny; }
      const x = M + (i % col) * (fw + gap);
      const d = await dims(url);
      const k = Math.min(fw / d.w, fh / d.h);
      doc.setFillColor(...COR.fundo); doc.rect(x, y, fw, fh, 'F');
      doc.addImage(url, 'JPEG', x + (fw - d.w * k) / 2, y + (fh - d.h * k) / 2, d.w * k, d.h * k);
      doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(...COR.mudo);
      doc.text(doc.splitTextToSize(t(f.leg), fw)[0], x, y + fh + 4);
      i++;
    }
  }

  // ---------- tabela de conformidade
  doc.addPage();
  y = tituloSecao(doc, 36, 'Tabela de conformidade');
  y = paragrafo(doc, y, 'Comparação entre o que existe no local, o que a norma exige e o que é recomendado de forma preventiva.', { tam: 9, cor: COR.mudo }) + 2;
  const ordem = { vermelho: 0, amarelo: 1, azul: 2, cinza: 3, verde: 4 };
  const res = [...av.resultados].sort((a, b) => ordem[a.status] - ordem[b.status]);
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'grid',
    head: [['Situação', 'Item / local', 'Existente', 'Exigido pela norma', 'Recomendado']],
    body: res.map((r) => [t(STATUS[r.status].curto), t(`${r.titulo}\n${r.local}`), t(r.existente || '—'), t(r.exigido || (av.casa ? 'Não exigido (casa)' : '—')), t(r.recomendado || '—')]),
    styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: COR.linha, valign: 'top' },
    headStyles: { fillColor: COR.grafite, textColor: 255 },
    columnStyles: { 0: { cellWidth: 22, fontStyle: 'bold', halign: 'center' }, 1: { cellWidth: 38, fontStyle: 'bold' } },
    didParseCell: (d) => {
      if (d.section === 'body' && d.column.index === 0) {
        const st = res[d.row.index].status;
        d.cell.styles.fillColor = hex(STATUS[st].cor);
        d.cell.styles.textColor = st === 'amarelo' ? [43, 33, 0] : [255, 255, 255];
      }
    },
  });

  // ---------- orientações normativas
  doc.addPage();
  y = tituloSecao(doc, 36, 'Orientações normativas');
  y = paragrafo(doc, y, av.casa
    ? 'Para residência unifamiliar as exigências abaixo não são obrigatórias; são apresentadas como referência de boas práticas e recomendação preventiva.'
    : 'Exigências aplicáveis a esta edificação, conforme o Decreto 69.118/2024 e as Instruções Técnicas do CBPMESP.', { tam: 9, cor: COR.mudo }) + 3;
  const vistas = new Set();
  const regrasAplic = av.resultados.filter((r) => r.regra && !vistas.has(r.regraId) && vistas.add(r.regraId));
  const blocoRegra = (r) => {
    y = garantir(doc, y, 22, S, logo);
    const obrig = r.tipoEfetivo === 'OBRIGATORIA';
    doc.setFillColor(...(obrig ? hex(STATUS.vermelho.cor) : hex(STATUS.azul.cor)));
    doc.roundedRect(M, y - 3.6, 22, 5, 1, 1, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5);
    doc.text(obrig ? 'OBRIGATÓRIA' : 'RECOMENDADA', M + 11, y, { align: 'center' });
    doc.setTextColor(...COR.grafite); doc.setFontSize(10);
    doc.text(t(r.titulo), M + 25, y);
    y += 5;
    y = paragrafo(doc, y, (r.regra.exigencia?.texto || ''), { tam: 9, x: M + 25, larg: W - 2 * M - 25 });
    y = paragrafo(doc, y, r.explicacao, { tam: 8.5, cor: COR.mudo, x: M + 25, larg: W - 2 * M - 25 });
    y = paragrafo(doc, y, `Referência: ${r.referencia}${r.validacao !== 'VALIDADA' ? ' (A VALIDAR)' : ''}`, { tam: 8, estilo: 'italic', cor: COR.floresta, x: M + 25, larg: W - 2 * M - 25 }) + 3;
  };
  regrasAplic.filter((r) => r.tipoOriginal === 'OBRIGATORIA').forEach(blocoRegra);
  if (regrasAplic.some((r) => r.tipoOriginal === 'RECOMENDADA')) {
    y = garantir(doc, y, 20, S, logo) + 2;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...COR.grafite);
    doc.text('Recomendações preventivas (além da norma)', M, y); y += 7;
    regrasAplic.filter((r) => r.tipoOriginal === 'RECOMENDADA').forEach(blocoRegra);
  }

  // ---------- recomendações técnicas (equipamentos existentes)
  const itensProb = Object.values(av.itens).filter((i) => i.problemas.length);
  y = garantir(doc, y + 4, 40, S, logo);
  y = tituloSecao(doc, y + 4, 'Recomendações técnicas');
  y = paragrafo(doc, y, 'Ajustes e melhorias nos equipamentos que já existem no local.', { tam: 9, cor: COR.mudo }) + 2;
  if (!itensProb.length) y = paragrafo(doc, y, 'Os equipamentos existentes estão em boas condições. Recomenda-se manter a inspeção e a manutenção periódicas.', { tam: 9.5 });
  else {
    doc.autoTable({
      startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'grid',
      head: [['Equipamento / local', 'Situação encontrada', 'Recomendação', 'Referência']],
      body: itensProb.flatMap((i) => i.problemas.map((p) => [t(`${equipInfo(i.item.tipo).nome}${i.item.capacidade ? ' ' + i.item.capacidade : ''}\n${i.comodo.nome}`), t(p.titulo), t(acaoTexto(p.chave)), t(p.referencia)])),
      styles: { fontSize: 7.8, cellPadding: 1.8, lineColor: COR.linha }, headStyles: { fillColor: COR.floresta },
      columnStyles: { 0: { cellWidth: 42, fontStyle: 'bold' }, 3: { cellWidth: 48, textColor: COR.mudo } },
    });
    y = doc.lastAutoTable.finalY + 6;
  }

  // ---------- plano de ação
  doc.addPage();
  y = tituloSecao(doc, 36, 'Plano de ação por prioridade');
  const coresPrio = { imediato: STATUS.vermelho.cor, curto: STATUS.amarelo.cor, melhoria: STATUS.azul.cor };
  for (const [k, p] of Object.entries(PRIORIDADES)) {
    const acoes = av.plano[k];
    y = garantir(doc, y, 18, S, logo);
    doc.setFillColor(...hex(coresPrio[k]));
    doc.roundedRect(M, y - 5, W - 2 * M, 8, 2, 2, 'F');
    doc.setTextColor(k === 'curto' ? 43 : 255, k === 'curto' ? 33 : 255, k === 'curto' ? 0 : 255);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
    doc.text(t(`${p.nome.toUpperCase()} – ${p.desc} (${acoes.length})`), M + 3, y + 0.5);
    y += 9;
    if (!acoes.length) { y = paragrafo(doc, y, 'Nenhuma ação nesta prioridade.', { tam: 9, cor: COR.mudo }) + 3; continue; }
    acoes.forEach((a, i) => {
      y = garantir(doc, y, 12, S, logo);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...COR.grafite);
      doc.text(`${i + 1}.`, M + 1, y);
      y = paragrafo(doc, y, a.texto, { tam: 9.5, x: M + 7, larg: W - 2 * M - 7, estilo: 'bold' });
      y = paragrafo(doc, y, a.referencias.join('; '), { tam: 7.5, x: M + 7, larg: W - 2 * M - 7, cor: COR.mudo, estilo: 'italic' }) + 1.8;
    });
    y += 4;
  }

  // ---------- glossário
  y = garantir(doc, y + 4, 40, S, logo);
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'grid',
    head: [[{ content: 'Siglas e unidades usadas neste relatório', colSpan: 2 }]],
    body: SIGLAS.map(([s, d]) => [t(s), t(d)]),
    styles: { fontSize: 7.8, cellPadding: 1.6, textColor: COR.grafite, lineColor: COR.linha },
    headStyles: { fillColor: COR.grafite, textColor: 255 },
    columnStyles: { 0: { cellWidth: 30, fontStyle: 'bold' } },
  });
  y = doc.lastAutoTable.finalY + 10;
  // ---------- encerramento
  y = garantir(doc, y + 6, 68, S, logo);
  doc.setFillColor(...COR.fundo);
  doc.roundedRect(M, y, W - 2 * M, 58, 3, 3, 'F');
  imagemNaCaixa(doc, logo, M + 14, y + 5, 32, 32);
  doc.setTextColor(...COR.grafite); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(t('Fale com a Fire Command'), 80, y + 10);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  doc.text(t(`WhatsApp: ${EMPRESA.telefone}`), 80, y + 17);
  doc.text(t(`E-mail: ${EMPRESA.email}`), 80, y + 23);
  doc.text(t(`Instagram: ${EMPRESA.instagram} • ${EMPRESA.regiao}`), 80, y + 29);
  doc.setFillColor(31, 175, 84);
  doc.roundedRect(80, y + 33, 56, 9, 2, 2, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold');
  doc.text('Falar no WhatsApp', 108, y + 39, { align: 'center' });
  doc.link(80, y + 33, 56, 9, { url: `https://wa.me/${EMPRESA.whatsapp}` });
  doc.setDrawColor(...COR.grafite); doc.setLineWidth(0.3);
  doc.line(M + 6, y + 49, M + 54, y + 49);
  doc.setTextColor(...COR.mudo); doc.setFontSize(7.5); doc.setFont('helvetica', 'normal');
  doc.text(t(`${D.visita.tecnico || 'Técnico'} – Fire Command`), M + 6, y + 53);

  await rodapes(doc, S);
  return doc;
}

const ACOES_ITEM = {
  vencido: 'Recarregar ou substituir o equipamento por empresa registrada.',
  vencendo: 'Programar a recarga/inspeção antes do vencimento.',
  semInmetro: 'Substituir por equipamento com selo de conformidade Inmetro.',
  obstruido: 'Retirar obstáculos e manter o acesso sempre livre.',
  estadoRuim: 'Substituir ou enviar para revisão completa.',
  estadoRegular: 'Fazer manutenção preventiva.',
  semSinalizacao: 'Instalar placa fotoluminescente de identificação.',
  alturaFora: 'Reposicionar na altura indicada pela norma.',
  naoFotoluminescente: 'Substituir por placa fotoluminescente.',
};
const acaoTexto = (k) => ACOES_ITEM[k] || 'Corrigir';

export async function gerarPropostaPDF(S) {
  const D = S.D;
  const doc = novoDoc();
  const logo = await imagemDataUrl('img/logo.png');
  let y = tituloSecao(doc, 38, 'Proposta comercial');
  y = paragrafo(doc, y, `Cliente: ${D.cliente.nome}`, { tam: 11, estilo: 'bold' });
  y = paragrafo(doc, y, `${D.cliente.endereco || ''}${D.cliente.municipio ? ' – ' + D.cliente.municipio : ''}`, { tam: 9.5, cor: COR.mudo });
  y = paragrafo(doc, y, `Referente ao diagnóstico de ${dataBR(D.visita.data)} • Emitida em ${dataBR(new Date().toISOString())}`, { tam: 9.5, cor: COR.mudo }) + 4;
  const todas = linhasProposta(S).filter((l) => l.incluir && Number(l.quantidade) > 0);
  const linhas = todas.filter((l) => !l.servico);
  const inst = todas.find((l) => l.servico);
  const subtotal = linhas.reduce((s, l) => s + valorLinha(l), 0);
  const total = subtotal + (inst ? valorLinha(inst) : 0);
  const foot = [];
  if (inst) {
    const cl = (c, i) => ({ content: c, styles: { fillColor: [243, 241, 237], textColor: COR.grafite, halign: i >= 3 ? 'right' : 'left' } });
    foot.push(['', '', '', 'Subtotal equipamentos', reais(subtotal)].map(cl));
    foot.push(['', t(inst.descricao), '', '', inst.preco === '' ? 'a definir' : reais(valorLinha(inst))].map(cl));
  }
  foot.push(['', '', '', 'Total', reais(total)]);
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: 30, bottom: 28 }, rowPageBreak: 'avoid', theme: 'striped',
    head: [['#', 'Equipamento / serviço', 'Qtd.', 'Preço unit.', 'Total']],
    body: linhas.map((l, i) => [i + 1, t(l.descricao), l.quantidade, l.preco === '' ? 'a definir' : reais(l.preco), l.preco === '' ? '—' : reais(l.quantidade * l.preco)]),
    foot,
    styles: { fontSize: 9, cellPadding: 2.2 }, headStyles: { fillColor: COR.grafite }, footStyles: { fillColor: COR.fogo, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 8 }, 2: { halign: 'right', cellWidth: 14 }, 3: { halign: 'right', cellWidth: 28 }, 4: { halign: 'right', cellWidth: 30 } },
  });
  y = doc.lastAutoTable.finalY + 8;
  y = paragrafo(doc, y, `Condições: proposta válida por 15 dias. ${inst && inst.preco !== '' ? 'Serviço de instalação incluído no valor acima.' : 'Instalação a combinar.'} Prazos e forma de pagamento a combinar. Equipamentos com certificação Inmetro. Itens marcados "a definir" serão orçados após confirmação das quantidades.`, { tam: 9, cor: COR.mudo }) + 4;
  y = paragrafo(doc, y, `Fire Command • ${EMPRESA.telefone} (WhatsApp) • ${EMPRESA.email}`, { tam: 10, estilo: 'bold' });
  doc.setTextColor(31, 175, 84);
  doc.textWithLink('Falar no WhatsApp', M, y + 2, { url: `https://wa.me/${EMPRESA.whatsapp}` });
  await rodapes(doc, S, 'Proposta comercial', false);
  return doc;
}

// Utilidades de PDF usadas por outros módulos (ficha de licenciamento).
export const pdfUtil = { novoDoc, rodapes, tituloSecao, paragrafo, COR, t, W, H, M };
export async function compartilharArquivoPDF(doc, nome, texto, telefone = '') {
  const blob = doc.output('blob');
  const arquivo = new File([blob], nome, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: nome, text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  doc.save(nome);
  toast('PDF baixado. Anexe o arquivo na conversa do WhatsApp.');
  window.open(`https://wa.me/${telefoneZap(telefone)}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
}
