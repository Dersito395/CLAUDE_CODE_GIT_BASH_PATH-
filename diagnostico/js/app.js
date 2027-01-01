// Fire Command – Diagnóstico de Risco de Incêndio
// App principal: estado, navegação, salvamento automático e telas 1 a 5.
import { icon, equipIcon } from './icons.js';
import { COMODOS, EQUIPAMENTOS, RISCOS, BOTIJOES, CATEGORIAS, comodoInfo, equipInfo, grupoAltura, CLASSES_FOGO, EMPRESA, SIGLAS } from './catalogo.js';
import { avaliar, classificar, kgGLP, alturaConsiderada, sugestaoPorClasses, nomeOcupacao, tamanhoMinimoPlaca, statusClassificacao, secoesValidacao, estimarLotacao } from './motor.js';
import { db, comprimirImagem, pdfParaImagem, fotosDe } from './db.js';
import { esc, toast, abrirModal, fecharModal, confirmar, selo, seloValidacao, contador, simNao, lerArquivo, sha256, getPath, setPath, dataBR, num, $, $$ } from './ui.js';
import { htmlMapa, ativarMapa, localizarPino } from './mapa.js';
import { novoDiagnostico, exemploRestaurante, plantaExemplo, uid } from './exemplo.js';
import { telaPainel, modalPorque } from './painel.js';
import { telaRelatorio, acaoRelatorio } from './relatorio.js';
import { telaAdmin, acaoAdmin } from './admin.js';
import { abrirCalculadora } from './calccarga.js';
import { telaLicenciamento, acaoLicenciamento, atualizarParciaisLic, aoDefinirLic, analisarLicenca } from './licenciamento.js';
import * as nuvem from './sync.js';
import { MUNICIPIOS_SP } from './municipios.js';

export const S = {
  base: null, baseOriginal: null, D: null, av: null,
  fotos: new Map(), lista: [],
  apresentacao: false, comodoSel: null, mapaSel: null, mapaModo: false, filtro: 'todos',
  perfil: null, tecnicoLocal: null, desbloqueado: false, salvando: false, pendente: false,
};

const ETAPAS = [
  { n: 1, nome: 'Cliente', ic: 'usuario' },
  { n: 2, nome: 'Edificação', ic: 'predio' },
  { n: 3, nome: 'Estrutura', ic: 'fogo' },
  { n: 4, nome: 'Cômodos', ic: 'mapa' },
  { n: 5, nome: 'Equipamentos', ic: 'escudo' },
  { n: 6, nome: 'Painel', ic: 'olho' },
  { n: 7, nome: 'Relatório', ic: 'pdf' },
];

// ---------------------------------------------------------------- base de regras
async function carregarBase() {
  try {
    const r = await fetch('data/regras.json', { cache: 'no-cache' });
    S.baseOriginal = await r.json();
  } catch {
    S.baseOriginal = (await db.config('regrasOriginalCache')) || null;
  }
  if (S.baseOriginal) await db.setConfig('regrasOriginalCache', S.baseOriginal);
  const local = await db.config('regras');
  S.base = local || S.baseOriginal;
}
export async function salvarBase(base, { publicar = false } = {}) {
  S.base = base;
  await db.setConfig('regras', base);
  await db.setConfig('regrasMeta', { atualizadoEm: new Date().toISOString(), origem: 'local' });
  if (publicar) await nuvem.publicarRegras(base);
}

// ---------------------------------------------------------------- fotos
export function fotoAttr(id) {
  if (!id) return '';
  return S.fotos.has(id) ? `src="${S.fotos.get(id)}"` : `data-foto="${id}" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="`;
}
export async function urlFoto(id) {
  if (!id) return null;
  if (!S.fotos.has(id)) { const u = await db.foto(id); if (u) S.fotos.set(id, u); }
  return S.fotos.get(id) || null;
}
async function preencherFotos() {
  for (const img of $$('img[data-foto]')) {
    const u = await urlFoto(img.dataset.foto);
    if (u) { img.src = u; img.removeAttribute('data-foto'); }
  }
}
async function novaFoto(arquivo) {
  const { dataUrl } = await comprimirImagem(arquivo);
  const id = 'f' + uid();
  await db.salvarFoto(id, dataUrl);
  S.fotos.set(id, dataUrl);
  return id;
}

// ---------------------------------------------------------------- salvar
let tSalvar;
export function agendarSalvar() {
  S.pendente = true;
  atualizarIndicador();
  clearTimeout(tSalvar);
  tSalvar = setTimeout(salvarAgora, 350);
}
export async function salvarAgora() {
  clearTimeout(tSalvar);
  if (!S.D) return;
  try {
    const av = avaliar(S.D, S.base);
    S.D.resumo = { nota: av.nota, nivel: av.nivel, contagem: av.contagem };
    await db.salvar(S.D);
    S.pendente = false;
  } catch (e) {
    toast('Não foi possível salvar no aparelho: ' + e.message, true);
  }
  atualizarIndicador();
}
function atualizarIndicador() {
  const el = $('#indicador');
  if (!el) return;
  el.className = 'salvo' + (S.pendente ? ' pendente' : '');
  el.innerHTML = `<i class="ponto"></i>${S.pendente ? 'Salvando…' : navigator.onLine ? 'Salvo' : 'Salvo offline'}`;
}

// ---------------------------------------------------------------- navegação
const rota = () => (location.hash.replace(/^#\/?/, '') || '').split('/');
export const ir = (h) => { location.hash = h; };
function etapaValida(n, D = S.D) {
  if (n >= 2 && !(D.cliente.nome?.trim() && D.cliente.consentimento)) return 1;
  if (n >= 3 && !(D.edificacao.categoria && D.edificacao.ocupacaoId)) return 2;
  if (n >= 3) {
    const oc = S.base?.ocupacoes.find((o) => o.id === D.edificacao.ocupacaoId);
    if (oc?.atividades?.length && !oc.atividades.some((a) => a.id === D.edificacao.atividadeId)) return 2;
  }
  if (n >= 4 && !(Number(D.edificacao.area) > 0)) return 3;
  return 0;
}
const MSG_ETAPA = { 1: 'Preencha o nome do cliente e marque o consentimento LGPD.', 2: 'Escolha o tipo de edificação e, quando pedido, a atividade específica.', 3: 'Informe a área construída.' };
function irEtapa(n) {
  const falta = etapaValida(n);
  if (falta && falta < n) { toast(MSG_ETAPA[falta], true); n = falta; }
  S.D.etapa = Math.max(S.D.etapa || 1, n);
  agendarSalvar();
  ir(`d/${S.D.id}/${n}`);
}

// ---------------------------------------------------------------- render
export async function render() {
  const [r0, r1, r2] = rota();
  const y = window.scrollY;
  const mesmaTela = render.ultima === location.hash;
  render.ultima = location.hash;
  if (!S.desbloqueado) return telaEntrar();
  if (r0 === 'admin') return montar(await telaAdmin(S), { titulo: 'Administração', sub: 'Base de regras e nuvem' });
  if (r0 === 'comparar') return montar(await telaComparar(r1, r2), { titulo: 'Antes × depois', sub: 'Comparação de diagnósticos' });
  if (r0 === 'd' && r1) {
    if (!S.D || S.D.id !== r1) {
      const d = await db.obter(r1);
      if (!d) { toast('Diagnóstico não encontrado', true); return ir(''); }
      S.D = d; S.comodoSel = null; S.mapaSel = null; S.mapaModo = false;
    }
    if (r2 === 'lic') {
      S.av = avaliar(S.D, S.base);
      montar(await telaLicenciamento(S), { titulo: S.D.cliente.nome || 'Licenciamento', sub: 'Licenciamento no Corpo de Bombeiros', lic: true });
      if (S.pendente) agendarSalvar();
      if (mesmaTela) window.scrollTo(0, y); else window.scrollTo(0, 0);
      return;
    }
    const n = Math.min(7, Math.max(1, Number(r2) || S.D.etapa || 1));
    S.av = avaliar(S.D, S.base);
    const html = await [null, tela1, tela2, tela3, tela4, tela5, () => telaPainel(S), async () => (await telaRelatorio(S)) + cartaoLicenca(S.D)][n]();
    montar(html, { titulo: S.D.cliente.nome || 'Novo diagnóstico', sub: `${dataBR(S.D.visita.data)} • ${S.D.cliente.municipio || 'Município não informado'}`, etapa: n });
    if (mesmaTela) window.scrollTo(0, y); else window.scrollTo(0, 0);
    posRender(n);
    return;
  }
  S.D = null;
  montar(await telaInicio(), { titulo: 'Diagnóstico de Risco de Incêndio', sub: S.perfil?.nome || S.tecnicoLocal?.nome || '' });
  if (mesmaTela) window.scrollTo(0, y);
}

function montar(conteudo, { titulo, sub, etapa = 0, lic = false }) {
  document.body.classList.toggle('apresentacao', S.apresentacao && etapa === 6);
  const topo = `<header class="topo">
    <button class="btn-ic" data-a="nav" data-h="" aria-label="Início">${icon('historico')}</button>
    <img class="marca" src="img/logo-escuro.png" alt="Fire Command">
    <div class="titulo"><b>${esc(titulo)}</b><span>${esc(sub || '')}</span></div>
    ${etapa || lic ? `<span id="indicador" class="salvo tec"></span>` : ''}
    ${etapa && S.D?.edificacao?.categoria && S.D.edificacao.categoria !== 'residencial_uni' ? `<button class="btn-ic tec" data-a="nav" data-h="d/${S.D.id}/lic" aria-label="Licenciamento no Corpo de Bombeiros" title="Licenciamento (AVCB/CLCB)">${icon('escudo')}</button>` : ''}
    ${etapa === 6 ? `<button class="btn-ic" data-a="apresentacao" aria-label="Modo apresentação" title="Modo apresentação">${icon(S.apresentacao ? 'editar' : 'apresentar')}</button>` : ''}
  </header>`;
  let etapas = '';
  if (etapa) {
    const pct = ((etapa - 1) / 6) * 100;
    etapas = `<nav class="etapas" aria-label="Etapas"><div class="barra"><i style="width:${pct}%"></i></div><ol>${ETAPAS.map((e) => `<li><button data-a="etapa" data-n="${e.n}" class="${e.n === etapa ? 'atual' : e.n < (S.D.etapa || 1) || e.n < etapa ? 'feita' : ''}" ${e.n === etapa ? 'aria-current="step"' : ''}><span class="n">${e.n < etapa ? icon('check', 'peq') : e.n}</span><span class="rot">${e.nome}</span></button></li>`).join('')}</ol></nav>`;
  }
  let rodape = '';
  if (etapa) {
    const prox = { 1: 'Avançar', 2: 'Avançar', 3: 'Avançar', 4: 'Equipamentos', 5: 'Ver painel', 6: 'Relatório', 7: null }[etapa];
    rodape = `<div class="rodape-acao">
      <button class="btn" data-a="etapa" data-n="${etapa - 1 || 1}" ${etapa === 1 ? 'data-h="" data-a2="inicio"' : ''}>${icon('voltar')} ${etapa === 1 ? 'Início' : 'Voltar'}</button>
      ${prox ? `<button class="btn prim" data-a="etapa" data-n="${etapa + 1}" data-parcial="btn-prox" ${etapaValida(etapa + 1) && etapaValida(etapa + 1) <= etapa ? 'disabled' : ''}>${prox} ${icon('avancar')}</button>` : `<button class="btn flor" data-a="nav" data-h="">${icon('check')} Concluir</button>`}
    </div>`;
  }
  $('#app').innerHTML = topo + etapas + `<main>${conteudo}</main>` + rodape;
  atualizarIndicador();
  preencherFotos();
}

function posRender(n) {
  const raiz = $('#app');
  if (n === 4 || n === 5) {
    ativarMapa(raiz, S.D, {
      obterSel: () => S.mapaSel,
      aoPosicionar: (chave, p) => {
        const alvo = localizarPino(S.D, chave);
        if (!alvo) return;
        alvo.pino = { x: +p.x.toFixed(2), y: +p.y.toFixed(2) };
        agendarSalvar();
        S.mapaSel = null;
        render();
      },
      aoMover: (chave, p) => {
        const alvo = localizarPino(S.D, chave);
        if (!alvo) return;
        if (p) { alvo.pino = { x: +p.x.toFixed(2), y: +p.y.toFixed(2) }; agendarSalvar(); }
        else { S.mapaSel = S.mapaSel === chave ? null : chave; render(); }
      },
    });
  }
}

// ---------------------------------------------------------------- entrar / bloqueio
async function telaEntrar() {
  const nuvemOk = nuvem.nuvemConfigurada();
  const tl = S.tecnicoLocal;
  let corpo;
  if (tl && tl.pinHash) {
    corpo = `<h2>Olá, ${esc(tl.nome)}</h2><p class="mudo">Digite seu PIN para abrir os diagnósticos guardados neste aparelho.</p>
      <label class="campo"><span>PIN</span><input id="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8"></label>
      <button class="btn prim bloco" style="margin-top:12px" data-a="desbloquear">${icon('escudo')} Entrar</button>
      <button class="btn bloco" style="margin-top:8px" data-a="trocar-tecnico">Trocar de técnico</button>`;
  } else {
    corpo = `<h2>Identificação do técnico</h2>
      ${nuvemOk ? `<p class="mudo">Entre com sua conta da Fire Command para sincronizar os diagnósticos.</p>
      <label class="campo"><span>E-mail</span><input id="email" type="email" autocomplete="username"></label>
      <label class="campo" style="margin-top:10px"><span>Senha</span><input id="senha" type="password" autocomplete="current-password"></label>
      <button class="btn prim bloco" style="margin-top:12px" data-a="login">${icon('nuvem')} Entrar</button>
      <p class="peq mudo" style="margin:16px 0 8px">Sem internet? Use o modo local; você sincroniza depois.</p>` : `<p class="mudo">Os dados ficam protegidos neste aparelho por um PIN. A conta na nuvem pode ser configurada depois, em Administração.</p>`}
      <label class="campo"><span>Seu nome</span><input id="nome-tec" autocomplete="name" value="${esc(tl?.nome || '')}"></label>
      <label class="campo" style="margin-top:10px"><span>Crie um PIN (4 a 8 números)</span><input id="pin-novo" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label>
      <button class="btn ${nuvemOk ? '' : 'prim'} bloco" style="margin-top:12px" data-a="local">${icon('usuario')} Usar neste aparelho</button>`;
  }
  document.body.classList.remove('apresentacao');
  $('#app').innerHTML = `<main style="max-width:480px;padding-top:28px"><div class="hero" style="text-align:center"><img src="img/logo-escuro.png" alt="Fire Command"><p style="margin-top:8px">Diagnóstico de Risco de Incêndio</p></div><div class="cartao">${corpo}</div>
    <p class="peq mudo" style="text-align:center">Dados pessoais tratados conforme a LGPD (Lei 13.709/2018).</p></main>`;
  $('#pin, #email, #nome-tec')?.focus();
}

async function acaoEntrar(a) {
  if (a === 'desbloquear') {
    const pin = $('#pin').value;
    if ((await sha256('fc:' + pin)) !== S.tecnicoLocal.pinHash) return toast('PIN incorreto', true);
    S.desbloqueado = true;
    sessionStorage.setItem('fc-desbloq', S.tecnicoLocal.pinHash);
    return render();
  }
  if (a === 'trocar-tecnico') {
    if (!(await confirmar('Trocar de técnico', 'O PIN atual será removido. Os diagnósticos continuam no aparelho e o novo técnico precisará criar um PIN.', 'Trocar'))) return;
    S.tecnicoLocal = null;
    await db.setConfig('tecnicoLocal', null);
    return render();
  }
  if (a === 'login') {
    try {
      await nuvem.entrar($('#email').value.trim(), $('#senha').value);
      S.perfil = await nuvem.perfil();
      await db.setConfig('perfilCache', S.perfil);
      S.tecnicoLocal = { nome: S.perfil?.nome || $('#email').value, pinHash: null };
      await db.setConfig('tecnicoLocal', S.tecnicoLocal);
      S.desbloqueado = true;
      toast('Bem-vindo(a), ' + (S.perfil?.nome || ''));
      render();
      sincronizarSilencioso();
    } catch (e) { toast(e.message, true); }
    return;
  }
  if (a === 'local') {
    const nome = $('#nome-tec').value.trim();
    const pin = $('#pin-novo').value.trim();
    if (!nome) return toast('Informe seu nome', true);
    if (!/^\d{4,8}$/.test(pin)) return toast('O PIN deve ter de 4 a 8 números', true);
    S.tecnicoLocal = { nome, pinHash: await sha256('fc:' + pin) };
    await db.setConfig('tecnicoLocal', S.tecnicoLocal);
    sessionStorage.setItem('fc-desbloq', S.tecnicoLocal.pinHash);
    S.desbloqueado = true;
    render();
  }
}

export async function sincronizarSilencioso(mostrar = false) {
  if (!nuvem.nuvemConfigurada() || !navigator.onLine) { if (mostrar) toast(navigator.onLine ? 'Configure a nuvem em Administração.' : 'Sem internet: os dados seguem salvos no aparelho.', !navigator.onLine ? false : true); return; }
  try {
    if (S.D) await salvarAgora();
    const r = await nuvem.sincronizar((m) => mostrar && toast(m));
    if (r.regras) await carregarBase();
    if (mostrar) toast(`Sincronizado: ${r.enviados} enviado(s), ${r.recebidos} recebido(s)${r.exclusoesPendentes ? `. ${r.exclusoesPendentes} exclusão(ões) ainda não aceita(s) pela nuvem; o app tentará de novo` : ''}`);
    if (!S.D) render();
  } catch (e) { if (mostrar) toast(e.message, true); }
}

// ---------------------------------------------------------------- início / histórico
async function telaInicio() {
  S.lista = (await db.listar()).sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''));
  const grupos = new Map();
  for (const d of S.lista) { if (!grupos.has(d.clienteId)) grupos.set(d.clienteId, []); grupos.get(d.clienteId).push(d); }
  const filtro = (S.buscaInicio || '').toLowerCase();
  const pendentes = S.lista.filter((d) => d.pendenteSync).length;
  const cards = [...grupos.values()].filter((g) => !filtro || [g[0].cliente?.nome, g[0].cliente?.municipio, g[0].cliente?.endereco].join(' ').toLowerCase().includes(filtro)).map((g) => {
    const d = g[0];
    const nv = d.resumo?.nivel;
    const ord = [...g].sort((a, b) => (a.visita?.data || '').localeCompare(b.visita?.data || ''));
    return `<div class="cartao cliente-card">
      <div><h3 style="margin:0">${esc(d.cliente?.nome || 'Sem nome')}</h3>
        <div class="peq mudo">${esc(d.cliente?.endereco || '')}${d.cliente?.municipio ? ' – ' + esc(d.cliente.municipio) : ''}</div>
        ${(() => { const A = d.licenca ? resumoLicenca(d) : null; return A && A.sit.cod !== 'nao_informada' ? `<div class="peq"><span class="lic-tag c-${A.sit.cor}">${esc(d.licenca.tipoAtual || A.PROC.licenca || 'Licença')}: ${esc(A.sit.texto.split(' – ')[0])}</span></div>` : ''; })()}
        <div class="peq mudo">${g.length} diagnóstico(s) • último em ${dataBR(d.visita?.data)} ${d.pendenteSync && nuvem.nuvemConfigurada() ? '• <b style="color:var(--laranja)">não sincronizado</b>' : ''}</div></div>
      <div class="nota-badge n-${nv || 'sem'}">${d.resumo?.nota ?? '–'}<small>${esc(nv || 'em andamento')}</small></div>
      <div class="linha" style="grid-column:1/-1">
        <button class="btn peq prim" data-a="abrir" data-id="${d.id}">${icon('editar')} Abrir</button>
        <button class="btn peq" data-a="reavaliar" data-id="${d.id}">${icon('sync')} Reavaliar</button>
        ${resumoLicenca(d) ? `<button class="btn peq" data-a="nav" data-h="d/${d.id}/lic">${icon('escudo')} Licença</button>` : ''}
        ${g.length > 1 ? `<button class="btn peq" data-a="nav" data-h="comparar/${ord[ord.length - 2].id}/${ord[ord.length - 1].id}">${icon('comparar')} Antes × depois</button>` : ''}
      </div>
      ${g.length > 1 ? `<div class="hist">${g.map((x) => `<div class="linha"><span class="peq"><b>${dataBR(x.visita?.data)}</b> • nota ${x.resumo?.nota ?? '–'} ${esc(x.resumo?.nivel || '')}${x.anteriorId ? ' • reavaliação' : ''}</span><span class="espaco"></span>
        <button class="btn-ic peq" data-a="abrir" data-id="${x.id}" aria-label="Abrir">${icon('avancar')}</button>
        <button class="btn-ic peq perigo" data-a="excluir" data-id="${x.id}" aria-label="Excluir">${icon('lixo')}</button></div>`).join('')}</div>`
        : `<div class="linha" style="grid-column:1/-1;justify-content:flex-end"><button class="btn-ic peq perigo" data-a="excluir" data-id="${d.id}" aria-label="Excluir">${icon('lixo')}</button></div>`}
    </div>`;
  }).join('');
  return `<div class="hero"><img src="img/logo-escuro.png" alt="Fire Command"><h1>Diagnóstico de Risco de Incêndio</h1>
    <p>Compare o que existe no local com o que a norma do Estado de São Paulo exige e com o que é recomendado. Funciona sem internet.</p>
    <div class="linha" style="margin-top:14px"><button class="btn prim" data-a="novo">${icon('mais')} Novo diagnóstico</button>
    <button class="btn" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)" data-a="exemplo">${icon('olho')} Carregar exemplo</button></div></div>
    ${(() => { if (!S.base) return ''; const nr = S.base.regras.filter((r) => r.status !== 'VALIDADA').length; const ns = secoesValidacao(S.base).filter((x) => x.itens.some((i) => i.status !== 'VALIDADA')).length;
      return nr || ns ? `<div class="aviso laranja">${icon('alerta')}<div><b>Base normativa em validação.</b> ${nr ? `${nr} de ${S.base.regras.length} regras` : ''}${nr && ns ? ' e ' : ''}${ns ? `${ns} seç${ns > 1 ? 'ões' : 'ão'} de classificação` : ''} ainda estão marcadas "A VALIDAR". Confira em Administração antes de usar com clientes.</div></div>` : ''; })()}
    <div class="linha entre" style="margin:18px 0 10px"><h2 style="margin:0">Clientes</h2>
      <div class="linha">${nuvem.nuvemConfigurada() ? `<button class="btn peq" data-a="sync">${icon('sync')} Sincronizar${pendentes ? ` (${pendentes})` : ''}</button>` : ''}
      <button class="btn peq" data-a="nav" data-h="admin">${icon('config')} Administração</button></div></div>
    <label class="busca">${icon('lista')}<input data-a-input="busca-inicio" placeholder="Buscar cliente, endereço ou município" value="${esc(S.buscaInicio || '')}"></label>
    ${cards || `<div class="vazio">${icon('predio')}<p>Nenhum diagnóstico ainda.<br>Toque em <b>Novo diagnóstico</b> para começar.</p></div>`}
    <p class="peq mudo" style="margin-top:20px">Técnico: <b>${esc(S.perfil?.nome || S.tecnicoLocal?.nome || '')}</b> ${S.perfil ? '(conta na nuvem)' : '(modo local)'} • <button class="btn peq" data-a="sair">${icon('sair')} Sair</button></p>`;
}

// cartão-resumo do licenciamento (relatório e início)
function resumoLicenca(D) {
  if (!S.base || !D?.edificacao?.categoria || D.edificacao.categoria === 'residencial_uni') return null;
  try { return analisarLicenca(D, S.base); } catch { return null; }
}
function cartaoLicenca(D) {
  const A = resumoLicenca(D);
  if (!A) return '';
  return `<div class="cartao tec"><h3>${icon('escudo')} Licenciamento no Corpo de Bombeiros</h3>
    <div class="lic-sit c-${A.sit.cor}"><b>${esc(A.PROC.titulo)} • ${esc(A.sit.texto)}</b><span>${esc(A.acao)}</span></div>
    <div class="linha" style="margin-top:12px"><button class="btn prim" data-a="nav" data-h="d/${D.id}/lic">${icon('avancar')} Abrir licenciamento</button></div></div>`;
}

// ---------------------------------------------------------------- tela 1: cliente
function tela1() {
  const c = S.D.cliente, v = S.D.visita;
  const campo = (rot, b, val, extra = '') => `<label class="campo"><span>${rot}</span><input data-b="${b}" value="${esc(val)}" ${extra}></label>`;
  return `<div class="cab-tela"><h1>Dados do cliente</h1><p>Quem recebe o diagnóstico e onde fica a edificação.</p></div>
  <div class="cartao"><div class="grade g2">
    ${campo('Nome do cliente / empresa *', 'cliente.nome', c.nome, 'autocomplete="name" data-parcial-gatilho')}
    ${campo('Telefone / WhatsApp', 'cliente.telefone', c.telefone, 'type="tel" inputmode="tel" autocomplete="tel" placeholder="(14) 99999-9999"')}
    ${campo('E-mail', 'cliente.email', c.email, 'type="email" inputmode="email" autocomplete="email"')}
    ${campo('Endereço', 'cliente.endereco', c.endereco, 'autocomplete="street-address"')}
    ${campo('Município', 'cliente.municipio', c.municipio, 'list="municipios"')}
    ${campo('Data da visita', 'visita.data', v.data, 'type="date"')}
    ${campo('Técnico responsável', 'visita.tecnico', v.tecnico)}
  </div>
  <datalist id="municipios">${MUNICIPIOS_SP.map((m) => `<option value="${esc(m)}">`).join('')}</datalist></div>
  <div class="cartao"><h3>${icon('escudo')} Proteção de dados (LGPD)</h3>
    <label class="consent ${c.consentimento ? 'ok' : ''}"><input type="checkbox" data-b="cliente.consentimento" data-t="bool" ${c.consentimento ? 'checked' : ''}>
    <span>O cliente autoriza a Fire Command a registrar os dados acima, fotos e informações da edificação <b>apenas</b> para elaborar este diagnóstico e o relatório, e para contato sobre ele. Os dados podem ser excluídos a pedido do cliente.</span></label>
    ${c.consentimentoEm ? `<p class="peq mudo" style="margin-top:8px">Consentimento registrado em ${new Date(c.consentimentoEm).toLocaleString('pt-BR')}.</p>` : ''}
  </div>`;
}

// ---------------------------------------------------------------- tela 2: tipo
function tela2() {
  const e = S.D.edificacao;
  const res = e.categoria?.startsWith('residencial');
  const com = e.categoria === 'comercial';
  const grupo = res ? 'residencial' : com ? 'comercial' : S.grupoTipo || '';
  const ocs = S.base.ocupacoes;
  let sub = '';
  if (grupo === 'residencial') {
    sub = `<h3 style="margin-top:18px">Qual tipo de residência?</h3><div class="grade g2">
      ${ocs.filter((o) => o.categoria.startsWith('residencial')).map((o) => `<button class="escolha ${e.ocupacaoId === o.id ? 'on' : ''}" data-a="ocup" data-id="${o.id}"><span class="tag">${esc(o.divisao)}</span>${icon(o.icone)}${esc(o.nome)}<small>${esc(o.descricao)}</small></button>`).join('')}</div>`;
  } else if (grupo === 'comercial') {
    sub = `<h3 style="margin-top:18px">Qual é a atividade do local?</h3><div class="grade g3">
      ${ocs.filter((o) => o.categoria === 'comercial').map((o) => `<button class="escolha ${e.ocupacaoId === o.id ? 'on' : ''}" data-a="ocup" data-id="${o.id}"><span class="tag">${esc(o.divisao)}</span>${icon(o.icone)}${esc(o.nome)}</button>`).join('')}</div>
      <p class="peq mudo" style="margin-top:8px">Grupo/divisão conforme a tabela de classificação do Decreto 69.118/2024 ${seloValidacao(ocs.filter((o) => o.categoria === 'comercial').every((o) => o.status === 'VALIDADA') ? 'VALIDADA' : 'A VALIDAR')}</p>`;
    const sel = ocs.find((o) => o.id === e.ocupacaoId);
    if (sel?.atividades?.length) {
      sub += `<h3 style="margin-top:18px">Qual a atividade específica? <span class="peq mudo">(${esc(sel.nome)})</span></h3>
      <p class="peq mudo">A carga de incêndio e a classe de risco dependem do que é vendido ou fabricado (IT 14/2026, Anexo A).</p>
      <div class="chips">${sel.atividades.map((a) => `<button class="chip ${e.atividadeId === a.id ? 'on' : ''}" data-a="set" data-b="edificacao.atividadeId" data-v='"${esc(a.id)}"'>${esc(a.nome)} <span class="mudo">• ${esc(a.divisao)} • ${num(a.cargaIncendio)} MJ/m²</span></button>`).join('')}</div>`;
    }
  }
  const avisoCasa = e.categoria === 'residencial_uni' ? `<div class="aviso azul" style="margin-top:16px">${icon('info')}<div><b>Casa unifamiliar não precisa de licenciamento no Corpo de Bombeiros.</b><br>Por isso, todo este diagnóstico é apresentado como <b>recomendação preventiva</b>: nada aqui é "obrigatório", mas cada item reduz o risco para a família.</div></div>` : '';
  return `<div class="cab-tela"><h1>Tipo de edificação</h1><p>Toque na opção que descreve o local.</p></div>
    <div class="grade g2">
      <button class="escolha grande ${grupo === 'residencial' ? 'on' : ''}" data-a="grupo" data-g="residencial">${icon('residencial')}RESIDENCIAL<small>Casa ou condomínio / prédio</small></button>
      <button class="escolha grande ${grupo === 'comercial' ? 'on' : ''}" data-a="grupo" data-g="comercial">${icon('comercial')}COMERCIAL<small>Loja, escritório, restaurante, oficina, pequena indústria…</small></button>
    </div>${sub}${avisoCasa}`;
}

// ---------------------------------------------------------------- tela 3: estrutura
function htmlClassif() {
  const cls = classificar(S.D, S.base);
  const oc = cls.ocupacao;
  if (!oc) return '';
  const casa = S.D.edificacao.categoria === 'residencial_uni';
  const h = cls.alturaConsiderada;
  return `<div class="cartao classif"><h3>${icon('balanca')} Classificação da edificação</h3>
    <dl>
      <div><dt>Ocupação</dt><dd>${esc(nomeOcupacao(cls))}</dd></div>
      <div><dt>Área construída</dt><dd>${num(cls.area)} m²</dd></div>
      <div><dt>Altura considerada</dt><dd>${h ? num(h, 1) + ' m' : 'Térrea'} <span class="peq">(Tipo ${esc(cls.alturaClasse.tipo)})</span></dd></div>
      <div><dt>Carga de incêndio ${cls.cargaInformada ? 'informada' : 'de tabela'}</dt><dd>${cls.cargaEspecifica ? num(cls.cargaEspecifica) + ' MJ/m²' : '—'}</dd></div>
      <div><dt>Carga total</dt><dd>${num(cls.cargaTotalMJ / 1000, 1)} GJ</dd></div>
      <div><dt>Classe de risco</dt><dd>${esc(cls.risco?.nome || '—')}</dd></div>
    </dl>
    ${cls.processo ? `<div class="proc"><b>${esc(cls.processo.nome)}</b><br><span class="peq">${esc(cls.processo.descricao)}</span>${cls.vigencia ? `<br><span class="peq">Validade da licença (AVCB/CLCB) para esta ocupação: <b>${esc(cls.vigencia.texto)}</b>.</span>` : ''}</div>` : ''}
    ${cls.alertas.length ? `<div class="aviso laranja" style="margin-top:12px">${icon('alerta')}<div><b>Pontos a confirmar antes de afirmar a classe de risco</b><ul style="margin:6px 0 0;padding-left:18px">${cls.alertas.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div></div>` : ''}
    <details class="siglas" style="margin-top:10px"><summary><b>O que significam MJ, GJ e as outras siglas?</b></summary><dl class="peq">${SIGLAS.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></details>
    <div class="refs">Fontes: ${cls.referencias.map(esc).join(' • ')} ${seloValidacao(statusClassificacao(cls, S.base))}</div></div>`;
}

function htmlSugestaoLotacao() {
  const l = estimarLotacao(S.D, S.base);
  if (!l) return '';
  if (!l.total) return `<small class="peq mudo">IT 42/2026, Anexo A: ${esc(l.texto)}. ${esc(l.aviso || '')}</small>`;
  const atual = Number(S.D.edificacao.lotacao) || 0;
  const base = l.base === 'comodos' ? 'pela área dos cômodos' : l.base === 'dormitorios' ? 'pelos quartos cadastrados' : 'pela área construída';
  return `<div class="sug-lot ${atual && atual < l.total ? 'baixo' : ''}">
    <small class="peq">Mínimo pela IT 42/2026 (Anexo A): <b>${num(l.total)} pessoas</b>, ${base} (${esc(l.texto)}${l.base === 'comodos' ? '; ' + l.linhas.map((x) => `${esc(x.nome)} ${num(x.area)} m² ÷ ${num(x.m2PorPessoa, x.m2PorPessoa % 1 ? 1 : 0)} = ${num(x.pessoas)}`).join(' + ') : ''}${l.base === 'comodos' && l.linhas.some((x) => x.m2PorPessoa !== l.regra.m2PorPessoa) ? '; ' + esc(S.base.lotacao.comodosApoio.texto) : ''}).${l.aviso ? ' ' + esc(l.aviso) : ''}${atual && atual < l.total ? ' <b>A lotação informada está abaixo do mínimo.</b>' : ''}</small>
    ${atual !== l.total ? `<button class="btn peq" data-a="usar-lotacao" data-n="${l.total}">${icon('check')} Usar ${num(l.total)}</button>` : ''}</div>`;
}

function tela3() {
  const e = S.D.edificacao;
  const locais = COMODOS.filter((c) => !['banheiro'].includes(c.id));
  const riscos = RISCOS.map((r) => {
    const reg = e.riscos[r.id] || {};
    const on = !!reg.ativo;
    const local = reg.local || r.localPadrao;
    let det = '';
    if (on) {
      det = `<div class="det"><span class="peq mudo">Onde fica?</span><div class="chips">${locais.map((c) => `<button class="chip ${local === c.id ? 'on' : ''}" data-a="set" data-b="edificacao.riscos.${r.id}.local" data-v='"${c.id}"'>${esc(c.nome)}</button>`).join('')}</div>`;
      if (r.comQuantidade) det += `<span class="peq mudo">Quantidade de botijões (total ${num(kgGLP(S.D))} kg)</span><div class="linha">${BOTIJOES.map((b) => `<div><div class="peq" style="font-weight:700">${b.id} <span class="mudo">(${b.kg} kg)</span></div>${contador(`edificacao.riscos.glp.botijoes.${b.id}`, reg.botijoes?.[b.id] || 0)}</div>`).join('')}</div>`;
      det += '</div>';
    }
    return `<div class="risco ${on ? 'on' : ''}"><button data-a="risco" data-id="${r.id}" aria-pressed="${on}">${icon(r.id)}<span>${esc(r.nome)}</span><i class="sw"></i></button>${det}</div>`;
  }).join('');
  const pl = e.planta;
  return `<div class="cab-tela"><h1>Características da estrutura</h1><p>Tamanho, ocupação e riscos presentes no local.</p></div>
  <div class="cartao"><div class="grade g2">
    <div class="campo"><span>Área construída</span>${contador('edificacao.area', e.area, { passo: 10, un: 'm²' })}</div>
    <div class="campo"><span>Número de pavimentos</span>${contador('edificacao.pavimentos', e.pavimentos || 1, { min: 1 })}</div>
    <div class="campo"><span>Altura aproximada (piso do térreo ao piso do último andar)</span>${contador('edificacao.altura', e.altura, { passo: 1, un: 'm', decimal: true })}<small class="peq mudo" data-parcial="altura">${alturaConsiderada(S.D) ? 'Considerada: ' + num(alturaConsiderada(S.D), 1) + ' m' : 'Edificação térrea'}</small></div>
    <div class="campo"><span>Ocupantes / lotação estimada</span>${contador('edificacao.lotacao', e.lotacao, { passo: 5, un: 'pessoas' })}<div data-parcial="lotacao">${htmlSugestaoLotacao()}</div></div>
    <div class="campo"><span>Carga de incêndio do projeto ou levantamento (opcional)</span>${contador('edificacao.cargaInformada', e.cargaInformada, { passo: 50, un: 'MJ/m²' })}<small class="peq mudo">Deixe vazio para usar o valor de tabela da IT 14. Preencha se houver projeto aprovado ou levantamento dos materiais.</small>
      <button class="btn peq" data-a="calc-carga" style="margin-top:8px">${icon('balanca')} Calcular pela massa dos materiais (IT 14, Anexo C)</button>
      ${e.levantamentoCarga?.itens?.length ? `<small class="peq mudo cc-resumo">Levantamento salvo: ${e.levantamentoCarga.itens.length} material(is), ${num(e.levantamentoCarga.totalMJ)} MJ em ${num(e.levantamentoCarga.area)} m² = <b>${num(e.levantamentoCarga.qfi)} MJ/m²</b>${Number(e.cargaInformada) === e.levantamentoCarga.aplicado ? ' (em uso)' : ' (não está em uso)'}.</small>` : ''}</div>
  </div></div>
  <h2>Itens de risco</h2><p class="mudo">Ligue o que existe no local.</p>
  <div class="grade g2" style="margin-bottom:16px">${riscos}</div>
  <div class="cartao"><h3>${icon('mapa')} Planta ou croqui (opcional)</h3>
    <p class="peq mudo">Imagem, PDF (usa a 1ª página) ou foto de um croqui feito à mão. Depois você posiciona os cômodos e equipamentos sobre ela.</p>
    ${pl ? `<div style="max-width:420px"><img ${fotoAttr(pl.fotoId)} alt="Planta" style="border-radius:12px;border:1.5px solid var(--linha)"></div><p class="peq mudo">${esc(pl.nomeArquivo || '')}</p>
      <div class="linha"><button class="btn peq" data-a="planta-up">${icon('upload')} Trocar</button><button class="btn peq perigo" data-a="planta-rem">${icon('lixo')} Remover</button></div>`
    : `<div class="linha"><button class="btn" data-a="planta-up">${icon('upload')} Enviar planta (imagem ou PDF)</button><button class="btn" data-a="planta-foto">${icon('camera')} Fotografar croqui</button></div>`}
  </div>
  <div data-parcial="classif">${htmlClassif()}</div>`;
}

// ---------------------------------------------------------------- tela 4: cômodos
function editorMapa(modo) {
  const pl = S.D.edificacao.planta;
  if (!pl) return `<div class="aviso azul tec">${icon('mapa')}<div>Sem planta. Envie uma na etapa <b>Estrutura</b> para montar o mapa visual com pinos.</div></div>`;
  let chips = '';
  if (modo === 'comodos') {
    chips = S.D.comodos.map((m) => {
      const k = 'c:' + m.id;
      return `<button class="chip ${S.mapaSel === k ? 'on' : ''}" data-a="mapa-sel" data-k="${k}">${icon(m.tipo)} ${esc(m.nome || comodoInfo(m.tipo).nome)} ${m.pino ? '✓' : ''}</button>`;
    }).join('');
  } else {
    const m = S.D.comodos.find((x) => x.id === S.comodoSel);
    chips = m ? (m.equipamentos || []).map((e, i) => {
      const k = `e:${m.id}:${e.id}`;
      return `<button class="chip ${S.mapaSel === k ? 'on' : ''}" data-a="mapa-sel" data-k="${k}">${equipIcon(e.tipo, 'ic')} ${esc(equipInfo(e.tipo).curto)} ${i + 1} ${e.pino ? '✓' : ''}</button>`;
    }).join('') : '';
  }
  const selPos = S.mapaSel && localizarPino(S.D, S.mapaSel)?.pino;
  return `<div class="cartao"><div class="linha entre"><h3 style="margin:0">${icon('pino')} Mapa da planta</h3>
      <button class="btn peq ${S.mapaModo ? 'graf' : ''}" data-a="mapa-modo">${icon(S.mapaModo ? 'check' : 'pino')} ${S.mapaModo ? 'Concluir mapa' : 'Posicionar no mapa'}</button></div>
    ${S.mapaModo ? `<p class="peq mudo" style="margin:8px 0">1) toque em um item abaixo; 2) toque no lugar dele na planta. Arraste os pinos para ajustar.</p>
      <div class="paleta-mapa">${chips || '<span class="peq mudo">Nada para posicionar ainda.</span>'}</div>
      ${selPos ? `<button class="btn peq perigo" style="margin-bottom:8px" data-a="mapa-rem">${icon('lixo')} Tirar este pino do mapa</button>` : ''}` : ''}
    <div style="margin-top:10px">${htmlMapa(S.D, S.av, fotoAttr(pl.fotoId), { editavel: S.mapaModo, sel: S.mapaSel })}</div></div>`;
}

function tela4() {
  const cs = S.D.comodos;
  const lista = cs.map((m, i) => {
    const st = S.av.porComodo[m.id];
    const cls = st?.classes || [];
    return `<div class="cartao comodo st-${st?.status || 'cinza'}">
      <div class="cab">${icon(m.tipo)}<input data-b="comodos.${i}.nome" value="${esc(m.nome)}" aria-label="Nome do cômodo">
        <button class="btn-ic perigo" data-a="rem-comodo" data-i="${i}" aria-label="Remover cômodo">${icon('lixo')}</button></div>
      <div class="grade g2" style="margin-top:12px">
        <div class="campo"><span>Área aproximada</span>${contador(`comodos.${i}.area`, m.area, { passo: 1, un: 'm²', decimal: true })}</div>
        <div class="campo"><span>Classes de fogo do ambiente</span><div class="linha">${cls.length ? cls.map((c) => `<span class="classe ${c}" title="${esc(CLASSES_FOGO[c].desc)}">${c}</span>`).join('') : '<span class="peq mudo">—</span>'}</div></div>
      </div>
      <label class="campo" style="margin-top:12px"><span>Observações</span><textarea data-b="comodos.${i}.obs" rows="2" placeholder="Ex.: porta trancada, fiação aparente…">${esc(m.obs)}</textarea></label>
      <div class="campo" style="margin-top:12px"><span>Fotos (até 3)</span><div class="fotos">
        ${(m.fotos || []).map((f, j) => `<div class="foto"><img ${fotoAttr(f)} alt="Foto do cômodo"><button data-a="rem-foto" data-i="${i}" data-j="${j}" aria-label="Remover foto">${icon('x')}</button></div>`).join('')}
        ${(m.fotos || []).length < 3 ? `<button class="add-foto" data-a="foto-comodo" data-i="${i}">${icon('camera')}Adicionar</button>` : ''}</div></div>
    </div>`;
  }).join('');
  return `<div class="cab-tela"><h1>Cômodos e ambientes</h1><p>Toque nos ícones para adicionar os ambientes do local.</p></div>
    <div class="cartao"><div class="paleta">${COMODOS.map((c) => `<button data-a="add-comodo" data-t="${c.id}">${icon(c.id)}${esc(c.nome)}</button>`).join('')}</div></div>
    ${cs.length ? editorMapa('comodos') : ''}
    ${lista || `<div class="vazio">${icon('mapa')}<p>Nenhum cômodo adicionado.</p></div>`}`;
}

// ---------------------------------------------------------------- tela 5: equipamentos
function editorItem(m, mi, e, ei) {
  const info = equipInfo(e.tipo);
  const it = S.av.itens[e.id];
  const st = it?.status || 'verde';
  const b = (c) => `comodos.${mi}.equipamentos.${ei}.${c}`;
  const campos = info.campos || [];
  const alt = S.base.verificacoesItem.alturas?.[grupoAltura(e.tipo)];
  const f = [];
  f.push(`<div class="campo"><span>Quantidade</span>${contador(b('quantidade'), e.quantidade ?? 1, { min: 1 })}</div>`);
  if (campos.includes('capacidade')) f.push(`<div class="campo"><span>${e.tipo.startsWith('placa') || e.tipo === 'detector_fumaca' || e.tipo === 'iluminacao_emergencia' ? 'Tipo' : 'Capacidade / carga'}</span><div class="chips">${info.capacidades.map((c) => `<button class="chip ${e.capacidade === c ? 'on' : ''}" data-a="set" data-b="${b('capacidade')}" data-v='${JSON.stringify(c).replace(/'/g, '&#39;')}'>${esc(c)}</button>`).join('')}</div>${info.ajuda ? `<small class="peq mudo">${esc(info.ajuda)}</small>` : ''}</div>`);
  if (campos.includes('validade')) f.push(`<label class="campo"><span>${esc(info.rotuloValidade || 'Validade / próxima recarga')}</span><input type="date" data-b="${b('validade')}" value="${esc(e.validade)}"></label>`);
  if (campos.includes('inmetro')) f.push(`<div class="campo"><span>Selo Inmetro?</span>${simNao(b('inmetro'), e.inmetro)}</div>`);
  if (campos.includes('tamanho')) {
    const tams = [...(S.base.verificacoesItem?.placaPequena?.tamanhosReferencia?.[e.tipo] || []).map(([w, h]) => `${w}x${h}`), ...(e.tipo === 'placa_saida' ? ['30x15', '40x20', '50x25'] : ['15x20'])];
    const area = (t) => t.split('x').reduce((x, y) => x * y, 1);
    const unicos = [...new Set(tams)].sort((x, y) => area(x) - area(y));
    f.push(`<div class="campo"><span>Tamanho da placa (cm)</span><div class="chips">${unicos.map((t) => `<button class="chip ${e.tamanho === t ? 'on' : ''}" data-a="set" data-b="${b('tamanho')}" data-v='"${t}"'>${t.replace('x', '×')}</button>`).join('')}</div></div>`);
  }
  if (campos.includes('distancia')) {
    const L = Number(e.distancia) || 0;
    const ref = L ? tamanhoMinimoPlaca(e.tipo, L, S.base.verificacoesItem) : '';
    f.push(`<label class="campo"><span>Maior distância de onde a placa precisa ser vista (m)</span><input type="number" inputmode="decimal" step="0.5" data-b="${b('distancia')}" value="${esc(e.distancia ?? '')}" placeholder="ex.: 12"><small class="peq mudo" data-dica-placa="${esc(e.tipo)}">IT 20/2026, Anexo A: área da placa &gt; L²/2000.${ref ? ` Para ${num(L, 1)} m: a partir de ${ref} cm.` : ''}</small></label>`);
  }
  if (campos.includes('altura')) f.push(`<label class="campo"><span>${esc(alt?.rotulo ? alt.rotulo[0].toUpperCase() + alt.rotulo.slice(1) : 'Altura de instalação (m)')}</span><input type="number" inputmode="decimal" step="0.05" data-b="${b('altura')}" value="${esc(e.altura)}" placeholder="ex.: 1,50">${alt ? `<small class="peq mudo">Referência: ${esc(alt.texto)}</small>` : ''}</label>`);
  if (campos.includes('desobstruido')) f.push(`<div class="campo"><span>Desobstruído e visível?</span>${simNao(b('desobstruido'), e.desobstruido)}</div>`);
  if (campos.includes('sinalizado')) f.push(`<div class="campo"><span>Tem placa de sinalização?</span>${simNao(b('sinalizado'), e.sinalizado)}</div>`);
  if (campos.includes('estado')) f.push(`<div class="campo"><span>Estado geral</span><div class="chips">${[['bom', 'Bom', 'sim'], ['regular', 'Regular', 'reg'], ['ruim', 'Ruim', 'nao']].map(([v, r, c]) => `<button class="chip ${e.estado === v ? 'on ' + c : ''}" data-a="set" data-b="${b('estado')}" data-v='"${v}"'>${r}</button>`).join('')}</div></div>`);
  f.push(`<div class="campo"><span>Foto</span><div class="fotos">${e.fotoId ? `<div class="foto"><img ${fotoAttr(e.fotoId)} alt="Foto do equipamento"><button data-a="rem-foto-eq" data-i="${mi}" data-j="${ei}" aria-label="Remover foto">${icon('x')}</button></div>` : `<button class="add-foto" data-a="foto-eq" data-i="${mi}" data-j="${ei}">${icon('camera')}Foto</button>`}</div></div>`);
  return `<div class="item-eq st-${st}" id="eq-${e.id}">
    <div class="cab">${equipIcon(e.tipo)}<b>${esc(info.nome)}</b><span data-parcial="st-${e.id}">${htmlStatusItem(e.id)}</span>
      <button class="btn-ic perigo" data-a="rem-eq" data-i="${mi}" data-j="${ei}" aria-label="Remover equipamento">${icon('lixo')}</button></div>
    <div class="campos">${f.join('')}</div></div>`;
}
function htmlStatusItem(id) {
  const it = S.av.itens[id];
  if (!it) return '';
  return `${selo(it.status, it.problemas.length ? undefined : 'Conforme')}${it.problemas.length ? `<div class="peq" style="margin-top:4px;color:var(--grafite-2)">${it.problemas.map((p) => esc(p.titulo)).join(' • ')}</div>` : ''}`;
}

function tela5() {
  const cs = S.D.comodos;
  if (!cs.length) return `<div class="cab-tela"><h1>Equipamentos existentes</h1></div><div class="vazio">${icon('mapa')}<p>Adicione os cômodos primeiro.</p><button class="btn prim" data-a="etapa" data-n="4">Ir para Cômodos</button></div>`;
  if (!S.comodoSel || !cs.some((m) => m.id === S.comodoSel)) S.comodoSel = cs[0].id;
  const mi = cs.findIndex((m) => m.id === S.comodoSel);
  const m = cs[mi];
  const pc = S.av.porComodo[m.id];
  const abas = cs.map((c) => `<button class="aba ${c.id === m.id ? 'on' : ''}" data-a="sel-comodo" data-id="${c.id}">${icon(c.tipo)}${esc(c.nome || comodoInfo(c.tipo).nome)}<i class="bolinha" style="background:var(--st-${S.av.porComodo[c.id]?.status || 'cinza'})"></i></button>`).join('');
  const faltando = (pc?.faltando || []).map((f) => `<button class="chip" data-a="add-eq" data-t="${f.equipamento}" data-q="${f.falta}" style="border-color:var(--st-${f.status})">${equipIcon(f.equipamento, 'ic')} ${esc(equipInfo(f.equipamento).curto)} ×${f.falta} ${icon('mais')}</button>`).join('');
  const verifs = S.av.resultados.filter((r) => r.ehVerificacao);
  return `<div class="cab-tela"><h1>Equipamentos existentes</h1><p>Escolha o ambiente e registre o que foi encontrado.</p></div>
    <div class="abas">${abas}</div>
    <div class="cartao comodo st-${pc?.status || 'cinza'}">
      <div class="dica">${icon('fogo')} Classes de fogo aqui: ${(pc?.classes || []).map((c) => `<span class="classe ${c}">${c}</span>`).join('') || '—'}
        ${pc?.classes?.length ? `<span>→ extintor indicado: <b>${esc(sugestaoPorClasses(pc.classes))}</b></span>` : ''}</div>
      ${faltando ? `<div style="margin-top:12px"><span class="peq" style="font-weight:700">Faltando neste ambiente (toque para registrar se existir):</span><div class="chips" style="margin-top:6px">${faltando}</div></div>` : ''}
      <h3 style="margin-top:16px">Adicionar equipamento encontrado</h3>
      <div class="paleta">${EQUIPAMENTOS.map((q) => `<button data-a="add-eq" data-t="${q.id}">${equipIcon(q.id)}${esc(q.nome)}</button>`).join('')}</div>
    </div>
    ${(m.equipamentos || []).map((e, ei) => editorItem(m, mi, e, ei)).join('') || `<div class="vazio">${icon('escudo')}<p>Nenhum equipamento registrado em <b>${esc(m.nome)}</b>.</p></div>`}
    ${editorMapa('equip')}
    ${verifs.length ? `<div class="cartao"><h3>${icon('lista')} Verificações gerais da edificação</h3>${verifs.map((r) => {
      const v = S.D.verificacoes[r.regraId];
      return `<div class="verif"><p>${esc(r.regra.exigencia.pergunta)}<br><span class="peq mudo">${esc(r.referencia)} ${r.tipoEfetivo === 'RECOMENDADA' ? '• recomendação' : ''}</span></p>
        <div class="chips"><button class="chip ${v === true ? 'on sim' : ''}" data-a="verif" data-id="${r.regraId}" data-v="true">${icon('check')} Sim</button>
        <button class="chip ${v === false ? 'on nao' : ''}" data-a="verif" data-id="${r.regraId}" data-v="false">${icon('x')} Não</button></div></div>`;
    }).join('')}</div>` : ''}`;
}

// ---------------------------------------------------------------- comparar antes × depois
async function telaComparar(idA, idB) {
  const A = await db.obter(idA), B = await db.obter(idB);
  if (!A || !B) return `<div class="vazio">Diagnósticos não encontrados.</div>`;
  const a = avaliar(A, S.base), b = avaliar(B, S.base);
  const { medidor } = await import('./ui.js');
  const mapA = new Map(a.resultados.map((r) => [r.chave, r]));
  const mapB = new Map(b.resultados.map((r) => [r.chave, r]));
  const chaves = [...new Set([...mapA.keys(), ...mapB.keys()])];
  const ord = { vermelho: 0, amarelo: 1, azul: 2, cinza: 3, verde: 4 };
  const linhas = chaves.map((k) => {
    const ra = mapA.get(k), rb = mapB.get(k);
    const r = rb || ra;
    const sa = ra?.status || '—', sb = rb?.status || '—';
    const mud = ra && rb && sa !== sb ? (ord[sb] > ord[sa] ? '<span class="seta-melhora">▲ melhorou</span>' : '<span class="seta-piora">▼ piorou</span>') : !ra ? '<span class="peq mudo">novo</span>' : !rb ? '<span class="peq mudo">removido</span>' : '';
    return `<tr><td>${esc(r.titulo)}<br><span class="peq mudo">${esc(r.local)}</span></td><td>${ra ? selo(sa) : '—'}</td><td>${rb ? selo(sb) : '—'}</td><td>${mud}</td></tr>`;
  }).join('');
  const dif = b.nota - a.nota;
  return `<div class="cab-tela"><h1>${esc(B.cliente.nome)}</h1><p>Antes (${dataBR(A.visita.data)}) × depois (${dataBR(B.visita.data)})</p></div>
    <div class="comp"><div class="cartao"><h3>Antes • ${dataBR(A.visita.data)}</h3>${medidor(a.nota, a.nivel)}</div><div class="cartao"><h3>Depois • ${dataBR(B.visita.data)}</h3>${medidor(b.nota, b.nivel)}</div></div>
    <div class="aviso ${dif <= 0 ? 'verde' : 'laranja'}">${icon(dif <= 0 ? 'check' : 'alerta')}<div><b>${dif < 0 ? `A nota de risco caiu ${-dif} pontos.` : dif > 0 ? `A nota de risco subiu ${dif} pontos.` : 'A nota de risco não mudou.'}</b>
      Conformes: ${a.contagem.verde} → ${b.contagem.verde} • Não conformes: ${a.contagem.vermelho} → ${b.contagem.vermelho} • Ajustes: ${a.contagem.amarelo} → ${b.contagem.amarelo} • Recomendações: ${a.contagem.azul} → ${b.contagem.azul}</div></div>
    <div class="cartao tab-rolagem"><table class="tabela"><thead><tr><th>Item</th><th>Antes</th><th>Depois</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
    <div class="linha"><button class="btn" data-a="abrir" data-id="${A.id}">Abrir "antes"</button><button class="btn prim" data-a="abrir" data-id="${B.id}">Abrir "depois"</button></div>`;
}

// ---------------------------------------------------------------- ações
async function acao(a, el) {
  const D = S.D;
  switch (a) {
    case 'nav': if (el.dataset.a2 === 'inicio') await salvarAgora(); return ir(el.dataset.h || '');
    case 'etapa': {
      if (el.dataset.a2 === 'inicio') { await salvarAgora(); return ir(''); }
      return irEtapa(Number(el.dataset.n));
    }
    case 'fechar-modal': return fecharModal();
    case 'usar-lotacao':
      D.edificacao.lotacao = Number(el.dataset.n);
      agendarSalvar();
      toast(`Lotação de ${num(D.edificacao.lotacao)} pessoas aplicada.`);
      return render();
    case 'calc-carga':
      return abrirCalculadora(D, S.base, async (lev) => {
        D.edificacao.levantamentoCarga = lev;
        D.edificacao.cargaInformada = lev.aplicado;
        await salvarAgora();
        toast(`Carga de ${num(lev.aplicado)} MJ/m² aplicada ao diagnóstico.`);
        render();
      });
    case 'novo': {
      const d = novoDiagnostico(S.perfil?.nome || S.tecnicoLocal?.nome || '');
      await db.salvar(d);
      S.D = d;
      return ir(`d/${d.id}/1`);
    }
    case 'exemplo': {
      const d = exemploRestaurante(S.perfil?.nome || S.tecnicoLocal?.nome || 'Técnico');
      const fid = 'f' + uid();
      const url = plantaExemplo();
      await db.salvarFoto(fid, url);
      S.fotos.set(fid, url);
      d.edificacao.planta = { fotoId: fid, nomeArquivo: 'planta-exemplo.jpg', largura: 1200, altura: 800 };
      await db.salvar(d);
      toast('Exemplo carregado (dados fictícios)');
      return ir(`d/${d.id}/6`);
    }
    case 'abrir': { const d = await db.obter(el.dataset.id); return ir(`d/${d.id}/${d.etapa || 1}`); }
    case 'reavaliar': {
      const o = await db.obter(el.dataset.id);
      const d = JSON.parse(JSON.stringify(o));
      Object.assign(d, { id: uid(), anteriorId: o.id, criadoEm: new Date().toISOString(), etapa: 5, concluido: false, pendenteSync: true, resumo: null });
      d.visita = { data: new Date().toISOString().slice(0, 10), tecnico: S.perfil?.nome || S.tecnicoLocal?.nome || o.visita.tecnico };
      await db.salvar(d);
      toast('Reavaliação criada: atualize o que mudou');
      return ir(`d/${d.id}/5`);
    }
    case 'excluir': {
      if (!(await confirmar('Excluir diagnóstico', 'O diagnóstico e as fotos dele serão apagados deste aparelho (e da nuvem na próxima sincronização). Use esta opção também para atender pedidos de exclusão de dados (LGPD).', 'Excluir', true))) return;
      await db.excluir(el.dataset.id);
      toast('Diagnóstico excluído');
      return render();
    }
    case 'sync': return sincronizarSilencioso(true);
    case 'sair': {
      sessionStorage.removeItem('fc-desbloq');
      if (S.perfil) { await nuvem.sair(); S.perfil = null; await db.setConfig('perfilCache', null); }
      S.desbloqueado = false;
      return render();
    }
    case 'desbloquear': case 'trocar-tecnico': case 'login': case 'local': return acaoEntrar(a);
    case 'set': {
      setPath(D, el.dataset.b, JSON.parse(el.dataset.v));
      if (el.dataset.b.startsWith('licenca.')) aoDefinirLic(D, el.dataset.b);
      break;
    }
    case 'cont': {
      const box = el.closest('[data-contador]');
      const inp = box.querySelector('input');
      const passo = Number(box.dataset.passo) || 1, min = Number(box.dataset.min) || 0;
      const v = Math.max(min, Math.round(((Number(inp.value) || 0) + Number(el.dataset.d) * passo) * 100) / 100);
      inp.value = v;
      setPath(D, box.dataset.contador, v);
      agendarSalvar();
      return atualizarParciais(box.dataset.contador);
    }
    case 'grupo': {
      S.grupoTipo = el.dataset.g;
      const atual = D.edificacao.categoria;
      if (atual && !(atual.startsWith(el.dataset.g))) { D.edificacao.categoria = ''; D.edificacao.ocupacaoId = ''; }
      break;
    }
    case 'ocup': {
      const o = S.base.ocupacoes.find((x) => x.id === el.dataset.id);
      if (D.edificacao.ocupacaoId !== o.id) D.edificacao.atividadeId = '';
      D.edificacao.ocupacaoId = o.id;
      D.edificacao.categoria = o.categoria;
      break;
    }
    case 'risco': {
      const r = D.edificacao.riscos[el.dataset.id] || {};
      r.ativo = !r.ativo;
      if (el.dataset.id === 'glp' && r.ativo && !r.botijoes) r.botijoes = { P13: 1 };
      D.edificacao.riscos[el.dataset.id] = r;
      break;
    }
    case 'planta-up': case 'planta-foto': {
      const f = await lerArquivo(a === 'planta-foto' ? 'image/*' : 'image/*,application/pdf', { capture: a === 'planta-foto' });
      if (!f) return;
      try {
        toast('Processando planta…');
        let r;
        if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { r = await pdfParaImagem(f); if (r.paginas > 1) toast(`PDF com ${r.paginas} páginas: usando a 1ª.`); }
        else r = await comprimirImagem(f, 1800, 0.85);
        const id = 'f' + uid();
        await db.salvarFoto(id, r.dataUrl);
        S.fotos.set(id, r.dataUrl);
        D.edificacao.planta = { fotoId: id, nomeArquivo: f.name, largura: r.largura, altura: r.altura };
      } catch (e) { return toast('Não foi possível ler o arquivo: ' + e.message, true); }
      break;
    }
    case 'planta-rem': {
      if (!(await confirmar('Remover planta', 'Os pinos posicionados também serão removidos.', 'Remover', true))) return;
      D.edificacao.planta = null;
      D.comodos.forEach((m) => { m.pino = null; (m.equipamentos || []).forEach((e) => { e.pino = null; }); });
      break;
    }
    case 'add-comodo': {
      const t = el.dataset.t;
      const n = D.comodos.filter((m) => m.tipo === t).length;
      const nome = comodoInfo(t).nome.split(' /')[0] + (n ? ` ${n + 1}` : '');
      D.comodos.push({ id: uid(), tipo: t, nome, area: '', obs: '', fotos: [], pino: null, equipamentos: [] });
      toast(`${nome} adicionado`);
      break;
    }
    case 'rem-comodo': {
      const m = D.comodos[Number(el.dataset.i)];
      if (!(await confirmar('Remover cômodo', `Remover "${esc(m.nome)}" e os ${(m.equipamentos || []).length} equipamento(s) registrados nele?`, 'Remover', true))) return;
      D.comodos.splice(Number(el.dataset.i), 1);
      break;
    }
    case 'foto-comodo': case 'foto-eq': {
      const f = await lerArquivo('image/*', { capture: true });
      if (!f) return;
      const id = await novaFoto(f);
      const m = D.comodos[Number(el.dataset.i)];
      if (a === 'foto-comodo') (m.fotos = m.fotos || []).push(id);
      else m.equipamentos[Number(el.dataset.j)].fotoId = id;
      break;
    }
    case 'rem-foto': D.comodos[Number(el.dataset.i)].fotos.splice(Number(el.dataset.j), 1); break;
    case 'rem-foto-eq': D.comodos[Number(el.dataset.i)].equipamentos[Number(el.dataset.j)].fotoId = null; break;
    case 'mapa-modo': S.mapaModo = !S.mapaModo; S.mapaSel = null; break;
    case 'mapa-sel': S.mapaSel = S.mapaSel === el.dataset.k ? null : el.dataset.k; break;
    case 'mapa-rem': { const alvo = localizarPino(D, S.mapaSel); if (alvo) alvo.pino = null; S.mapaSel = null; break; }
    case 'sel-comodo': S.comodoSel = el.dataset.id; S.mapaSel = null; break;
    case 'add-eq': {
      const m = D.comodos.find((x) => x.id === S.comodoSel);
      const info = equipInfo(el.dataset.t);
      const novo = { id: uid(), tipo: el.dataset.t, quantidade: Number(el.dataset.q) || 1, capacidade: info.capacidades[0] || '', validade: '', inmetro: null, altura: '', desobstruido: null, sinalizado: null, estado: 'bom', fotoId: null, pino: null };
      (m.equipamentos = m.equipamentos || []).push(novo);
      agendarSalvar();
      await render();
      document.getElementById('eq-' + novo.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('#eq-' + novo.id + ' .selo')?.classList.add('pulsa');
      return;
    }
    case 'rem-eq': {
      const m = D.comodos[Number(el.dataset.i)];
      if (!(await confirmar('Remover equipamento', `Remover ${esc(equipInfo(m.equipamentos[Number(el.dataset.j)].tipo).nome)} de "${esc(m.nome)}"?`, 'Remover', true))) return;
      m.equipamentos.splice(Number(el.dataset.j), 1);
      break;
    }
    case 'verif': {
      const v = el.dataset.v === 'true';
      D.verificacoes[el.dataset.id] = D.verificacoes[el.dataset.id] === v ? undefined : v;
      break;
    }
    case 'apresentacao': S.apresentacao = !S.apresentacao; toast(S.apresentacao ? 'Modo apresentação: só o painel visual' : 'Modo técnico'); return render();
    case 'filtro': S.filtro = el.dataset.f; return render();
    case 'porque': return modalPorque(S, el.dataset.k);
    default: {
      const rl = await acaoLicenciamento(a, el, S);
      if (rl === 'render') break;
      if (rl) return;
      if (await acaoRelatorio(a, el, S)) return;
      if (await acaoAdmin(a, el, S)) return;
      return;
    }
  }
  agendarSalvar();
  // destaca mudança de status do item tocado
  const antes = el.closest('.item-eq')?.id;
  const stAntes = antes ? S.av?.itens[antes.slice(3)]?.status : null;
  await render();
  if (antes && stAntes !== S.av.itens[antes.slice(3)]?.status) $('#' + antes + ' .selo')?.classList.add('pulsa');
}

// atualizações parciais (sem redesenhar a tela inteira, para não perder o foco do teclado)
function atualizarParciais(caminho = '') {
  if (!S.D) return;
  S.av = avaliar(S.D, S.base);
  if (caminho.startsWith('licenca.')) return atualizarParciaisLic(S);
  const p = $('[data-parcial="classif"]');
  if (p) p.innerHTML = htmlClassif();
  for (const el of $$('[data-dica-placa]')) {
    const L = Number(String(el.previousElementSibling?.value || '').replace(',', '.')) || 0;
    const ref = L ? tamanhoMinimoPlaca(el.dataset.dicaPlaca, L, S.base.verificacoesItem) : '';
    el.textContent = `IT 20/2026, Anexo A: área da placa > L²/2000.${ref ? ` Para ${num(L, 1)} m: a partir de ${ref} cm.` : ''}`;
  }
  const pl = $('[data-parcial="lotacao"]');
  if (pl) { const novo = htmlSugestaoLotacao(); if (pl.innerHTML !== novo) pl.innerHTML = novo; }
  const h = $('[data-parcial="altura"]');
  if (h) h.textContent = alturaConsiderada(S.D) ? 'Considerada: ' + num(alturaConsiderada(S.D), 1) + ' m' : 'Edificação térrea';
  for (const el of $$('[data-parcial^="st-"]')) {
    const id = el.dataset.parcial.slice(3);
    const novo = htmlStatusItem(id);
    if (el.innerHTML !== novo) {
      const mudou = el.querySelector('.selo')?.textContent !== S.av.itens[id]?.status;
      el.innerHTML = novo;
      const box = el.closest('.item-eq');
      if (box) box.className = `item-eq st-${S.av.itens[id]?.status || 'verde'}`;
      if (mudou) el.querySelector('.selo')?.classList.add('pulsa');
    }
  }
  const btn = $('[data-parcial="btn-prox"]');
  if (btn) {
    const n = Number(btn.dataset.n);
    const f = etapaValida(n);
    btn.disabled = !!(f && f < n);
  }
  if (caminho.startsWith('edificacao.riscos.glp')) {
    const lbl = $$('.risco.on .det .peq.mudo').find((x) => x.textContent.startsWith('Quantidade'));
    if (lbl) lbl.textContent = `Quantidade de botijões (total ${num(kgGLP(S.D))} kg)`;
  }
}

// ---------------------------------------------------------------- eventos
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  if (el.dataset.a === 'fechar-modal-fundo') { if (ev.target === el) fecharModal(); return; }
  if (el.tagName === 'INPUT') return;
  ev.preventDefault();
  try { await acao(el.dataset.a, el); } catch (e) { console.error(e); toast('Erro: ' + e.message, true); }
});

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset.aInput === 'busca-inicio') {
    S.buscaInicio = el.value;
    clearTimeout(S.tBusca);
    S.tBusca = setTimeout(async () => { await render(); const i = $('[data-a-input="busca-inicio"]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250);
    return;
  }
  if (!el.dataset.b || !S.D) return;
  let v = el.value;
  if (el.dataset.t === 'num') v = v === '' ? '' : Number(v);
  if (el.dataset.t === 'bool') v = el.checked;
  setPath(S.D, el.dataset.b, v);
  if (el.dataset.b === 'cliente.consentimento') {
    S.D.cliente.consentimentoEm = v ? new Date().toISOString() : null;
    el.closest('.consent')?.classList.toggle('ok', v);
  }
  agendarSalvar();
  if (el.dataset.relayout !== undefined) return render();
  atualizarParciais(el.dataset.b);
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') fecharModal();
  if (ev.key === 'Enter' && ev.target.id === 'pin') acaoEntrar('desbloquear');
  if (ev.key === 'Enter' && ev.target.id === 'senha') acaoEntrar('login');
});

window.addEventListener('hashchange', () => { fecharModal(); render(); });
window.addEventListener('online', () => { atualizarIndicador(); sincronizarSilencioso(); });
window.addEventListener('offline', atualizarIndicador);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') salvarAgora(); });

// ---------------------------------------------------------------- início do app
async function iniciar() {
  await new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r)));
  await carregarBase();
  if (!S.base) { $('#app').innerHTML = '<main><div class="aviso laranja">Não foi possível carregar a base de regras. Abra o app uma vez com internet.</div></main>'; return; }
  await nuvem.iniciarNuvem();
  S.tecnicoLocal = (await db.config('tecnicoLocal')) || null;
  const sess = await nuvem.sessao().catch(() => null);
  if (sess) {
    S.perfil = (navigator.onLine ? await nuvem.perfil().catch(() => null) : null) || (await db.config('perfilCache')) || { nome: sess.user.email };
    S.desbloqueado = true;
  } else if (S.tecnicoLocal?.pinHash && sessionStorage.getItem('fc-desbloq') === S.tecnicoLocal.pinHash) {
    S.desbloqueado = true;
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Quando uma versão nova do app assume o controle, avisa para recarregar
    // (sem isso o aparelho continua com o código antigo até fechar todas as abas).
    const tinhaVersao = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinhaVersao) avisoAtualizacao(); });
    navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => {});
  }
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  await render();
  if (S.desbloqueado && S.perfil) sincronizarSilencioso();
}
iniciar();

// usados por outros módulos
export { avaliar, fotosDe, EMPRESA, CATEGORIAS, getPath };

function avisoAtualizacao() {
  if (document.getElementById('aviso-versao')) return;
  const el = document.createElement('div');
  el.id = 'aviso-versao';
  el.className = 'aviso-versao';
  el.innerHTML = '<span>Nova versão do app disponível.</span><button type="button" class="btn prim">Atualizar agora</button>';
  el.querySelector('button').addEventListener('click', () => location.reload());
  document.body.appendChild(el);
}
