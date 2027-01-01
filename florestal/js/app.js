import { db, uid, comprimirImagem } from './db.js';
import { $, esc, num, metros, dataBR, ic, toast, folha, fecharFolha, confirmar, VERSAO_APP } from './ui.js';
import * as C from './catalogo.js';
import * as G from './geo.js';
import * as M from './mapa.js';
import { gps, ligarGPS, posAtual, iniciarTrilha, pararTrilha } from './gps.js';
import { importarArquivo } from './importar.js';
import { baixarMapa, baixarDetalhe, baixarEstado, importarOrtofoto } from './satelite.js';
import * as X from './exportar.js';
import { exemplo } from './exemplo.js';
import { telaRisco, folhaTalhao, folhaTrecho, telaConformidade } from './risco.js';
import * as E from './entrega.js';
import { telaPiloto, arquivoPiloto } from './piloto.js';

const S = { v: null, itens: [], tecnico: '', regras: null, risco: null, medidas: null, precos: {}, validacao: null, cen: 'seca', mf: null, q: {}, pronto: null, novaVersao: null };
const app = $('#app'), hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ir = (h) => { if (location.hash === h) render(); else location.hash = h; };
// Uma gravação que termina depois da troca de tela não pode redesenhar a tela antiga.
const naTela = (t, id) => { const h = location.hash.split('/'); return h[3] === t && (!id || h[4] === id); };
const rota = (r) => `#/v/${S.v.id}/${r}`;

// ---------- gravação: nunca falha em silêncio ----------
function alarme(msg) { const a = $('#alarme'); a.hidden = !msg; a.textContent = msg || ''; }
async function gravar(fn) {
  try { await fn(); alarme(''); const s = $('.salvo'); if (s) s.textContent = 'Salvo'; return true; } catch (e) { alarme(`NÃO FOI SALVO: ${e.message}`); return false; }
}
const carimbar = (o) => { o.versao = (o.versao || 0) + 1; o.atualizadoEm = new Date().toISOString(); o.autor = S.tecnico; return o; };
const salvarV = () => gravar(() => db.salvarVistoria(carimbar(S.v)));
const salvarI = (i) => gravar(() => db.salvarItem(carimbar(i)));

// ---------- cálculos da tela ----------
function porte(v = S.v) {
  const ha = v.imovel.perimetro ? G.areaHa(v.imovel.perimetro) : Number(v.imovel.areaDeclarada) || 0, mod = S.mf[v.imovel.municipio];
  if (!ha || !mod) return null; const mf = ha / mod;
  return { ha, mod, mf, id: mf <= 4 ? 'pequena' : mf <= 15 ? 'media' : 'grande', nome: mf <= 4 ? 'Pequena' : mf <= 15 ? 'Média' : 'Grande' };
}
const cobre = () => (S.v.imovel.perimetro ? G.cobertura(S.v.imovel.perimetro, S.itens.filter((i) => i.tipo === 'trecho').map((i) => i.geom.coordinates)) : null);
function pendencias() {
  const p = [], c = cobre();
  if (!c) p.push({ t: 'Falta o perímetro da fazenda', d: 'Importe o arquivo ou desenhe no mapa.', h: rota('mapa') });
  else for (const f of c.faltas) p.push({ t: `Divisa sem vistoria: ${metros(f.metros)}`, d: 'Percorra e registre o trecho.', h: rota('mapa') });
  for (const k of C.ESPERADOS) if (!S.itens.some((i) => i.tipo === k) && !S.v.naoExiste[k] && !(k === 'trecho' && c)) p.push({ t: `Nada registrado em ${C.TIPOS[k].plural}`, d: C.TIPOS[k].ajuda, h: rota('mapa'), nao: C.PODE_NAO_EXISTIR.includes(k) ? k : null });
  for (const i of S.itens) for (const [f, conf] of [[C.emBranco(i.tipo, i.dados)], [C.aConfirmar(i.tipo, i.dados), true]]) if (f.length) p.push({ conf, t: C.tituloItem(i), d: f.map((x) => C.detalheFalta(x, i.dados)).join(' · '), i: i.id, q: f[0].id });
  for (const [l, conf] of [[normasEmBranco()], [normas().filter((r) => !S.v.normas[r.id] && S.v.normasNS?.[r.id]), true]]) if (l.length) p.push({ conf, t: `Perguntas da norma (${l.length})`, d: l.map((r) => r.titulo).join(' · '), h: rota('normas') });
  const cv = condVazias(); if (cv.length) p.push({ t: `Sobre a fazenda (${cv.length})`, d: cv.map((x) => x.texto).join(' · '), h: rota('normas') });
  return p;
}
// O que fazer depois de terminar um registro, na ordem do roteiro de campo.
function proximo() {
  const c = cobre();
  if (!c) return { t: 'Definir o perímetro', h: rota('cadastro') };
  for (const k of C.ESPERADOS) if (k === 'trecho' ? c.faltas.length : !S.itens.some((i) => i.tipo === k) && !S.v.naoExiste[k]) return { t: C.TIPOS[k].nome, d: k };
  const i = S.itens.find((x) => C.emBranco(x.tipo, x.dados).length); if (i) return { t: `Completar ${C.TIPOS[i.tipo].nome.toLowerCase()} ${i.numero}`, h: `#/v/${S.v.id}/item/${i.id}` };
  if (normasEmBranco().length || condVazias().length) return { t: 'Perguntas da norma', h: rota('normas') };
  return { t: 'Ver o risco', h: rota('risco') };
}
// Perguntas gerais: definem o que é obrigatório e quanto tempo o socorro leva.
const SN = [['sim', 'Sim'], ['nao', 'Não'], ['nao_sei', 'Não sei']];
const CONDICOES = [{ id: 'afetado', texto: 'A fazenda já foi atingida por incêndio?', op: SN }, { id: 'areaRisco', texto: 'O órgão ambiental classificou o local como área de risco ou prioritária?', op: SN }, { id: 'usaFogo', texto: 'A fazenda usa fogo para prevenir incêndios (queima autorizada, aceiro queimado)?', op: SN }, { id: 'tempoBombeiros', texto: 'Quanto tempo os bombeiros levam até a fazenda?', op: [['ate_15', 'Até 15 min'], ['15_40', '15 a 40 min'], ['acima_40', 'Mais de 40 min'], ['nao_sei', 'Não sei']] }];
const condVazias = () => CONDICOES.filter((x) => !S.v.condicoes?.[x.id]);
const normasEmBranco = () => normas().filter((r) => !S.v.normas[r.id] && !S.v.normasNS?.[r.id]);
function normas() {
  const p = porte(); if (!p) return [];
  return S.regras.regras.filter((r) => r.ativa && r.condicao.portes.includes(p.id) && (!r.condicao.culturas || r.condicao.culturas.some((c) => (S.v.imovel.culturas || []).includes(c))));
}

// ---------- molduras ----------
const topo = (t, s, volta, extra = '') => `<header class="topo"><button class="bi" data-a="ir" data-h="${volta}" aria-label="Voltar">${ic('voltar')}</button><div class="tit"><b>${esc(t)}</b><span>${s}</span></div>${extra}</header>${S.v?.demo ? '<p class="demo">DEMONSTRAÇÃO · dados fictícios</p>' : ''}`;
function abas(at) {
  const n = pendencias().filter((x) => !x.conf).length;
  return `<nav class="abas">${[['mapa', 'mapa', 'Mapa'], ['lista', 'lista', 'Registros'], ['pendencias', 'alerta', 'Pendências'], ['risco', 'chama', 'Risco'], ['mais', 'mais', 'Mais']].map(([r, i, t]) => `<a href="${rota(r)}" class="${at === r ? 'on' : ''}" ${at === r ? 'aria-current="page"' : ''}>${ic(i)}<span>${t}</span>${r === 'pendencias' && n ? `<em>${n}</em>` : ''}</a>`).join('')}</nav>`;
}
const OB = '<i class="ob" title="obrigatório">*</i>', LEGENDA = `<p class="mudo">${OB} preenchimento obrigatório</p>`;
const linhaTopo = () => `<i class="salvo">Salvo</i> · ${navigator.onLine ? 'com internet' : 'sem internet'}`;

// ---------- início ----------
async function telaInicio() {
  S.v = null; const vs = (await db.vistorias()).sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)), bk = (await db.config('backups')) || {};
  app.innerHTML = `<section class="inicio"><div class="capa"><img src="img/logo.png" alt="Fire Command" /><h1>Florestal</h1><p>Vistoria de risco de incêndio em fazendas</p></div>
  <div class="corpo"><p class="estado ${S.pronto ? 'ok' : ''}" id="offline">${S.pronto ? 'Pronto para usar sem internet' : S.pronto === false ? 'Ainda não está pronto para uso sem internet. Abra com conexão e aguarde.' : 'Preparando o uso sem internet…'}</p>
  <label class="campo">Técnico responsável ${OB}<input id="tecnico" value="${esc(S.tecnico)}" autocomplete="name" placeholder="Seu nome" /></label>
  <button class="btn prim largo" data-a="nova">${ic('adicionar')} Nova vistoria</button>
  <h2>Vistorias neste aparelho</h2>${vs.length ? vs.map((v) => `<button class="cartao" data-a="ir" data-h="#/v/${v.id}/${v.imovel.perimetro ? 'mapa' : 'cadastro'}"><b>${esc(v.imovel.nome || 'Fazenda sem nome')}${v.demo ? ' <small class="tag">demonstração</small>' : ''}</b><span>${esc(v.imovel.municipio || 'Município não informado')} · ${dataBR(v.data)}</span><span class="${bk[v.id] >= v.atualizadoEm ? 'mudo' : 'atencao'}">${v.demo ? '' : bk[v.id] ? `Último backup: ${new Date(bk[v.id]).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Sem backup fora do aparelho'}</span></button>`).join('') : '<p class="mudo">Nenhuma ainda. Comece uma vistoria ou veja o exemplo.</p>'}
  <div class="linha"><button class="btn" data-a="restaurar">Abrir backup</button><button class="btn" data-a="exemplo">Ver exemplo</button></div>
  <p class="aviso">Ferramenta preventiva. Não é alarme nem orienta combate. Em caso de fogo, ligue <b>193</b>.</p><p class="mudo">Versão ${VERSAO_APP}</p></div></section>`;
}

// ---------- cadastro ----------
function telaCadastro() {
  const v = S.v, c = v.cliente, i = v.imovel, p = porte();
  app.innerHTML = `${topo(i.nome || 'Nova vistoria', linhaTopo(), i.perimetro ? rota('mapa') : '#/')}<section class="corpo">
  ${LEGENDA}<h2>Cliente</h2><label class="campo">Nome<input data-v="cliente.nome" value="${esc(c.nome)}" /></label><label class="campo">Telefone<input data-v="cliente.telefone" type="tel" value="${esc(c.telefone)}" /></label>
  <label class="marcar"><input type="checkbox" data-a="consentir" ${c.consentimentoEm ? 'checked' : ''} /><span>O cliente autorizou o uso dos dados, das fotos e da localização da fazenda para este diagnóstico. ${OB}</span></label>
  <h2>Fazenda</h2><label class="campo">Nome da fazenda ${OB}<input data-v="imovel.nome" value="${esc(i.nome)}" /></label>
  <label class="campo">Município (SP) ${OB}<input data-v="imovel.municipio" list="munis" value="${esc(i.municipio)}" autocomplete="off" /><datalist id="munis">${Object.keys(S.mf).map((m) => `<option>${m}</option>`).join('')}</datalist></label>
  <label class="campo">Número do CAR (opcional)<input data-v="imovel.car" value="${esc(i.car)}" /></label>
  <label class="campo">Data da visita<input type="date" data-v="data" value="${v.data}" /></label>
  <fieldset><legend>O que a fazenda produz?</legend><div class="chips">${[['gado', 'Gado'], ...C.VEGETACAO.filter((x) => ['cana', 'soja_milho', 'cafe', 'laranja', 'abacate', 'eucalipto_pinus'].includes(x.id)).map((x) => [x.id, x.nome]), ['outra', 'Outra']].map(([k, n]) => `<button class="chip ${i.culturas.includes(k) ? 'on' : ''}" aria-pressed="${i.culturas.includes(k)}" data-a="cultura" data-k="${k}">${n}</button>`).join('')}</div><label class="campo" id="outra-cultura" ${i.culturas.includes('outra') ? '' : 'hidden'}>Qual outra produção? ${OB}<input data-v="imovel.culturaOutra" value="${esc(i.culturaOutra || '')}" placeholder="Ex.: amendoim, seringueira" /></label></fieldset>
  <h2>Perímetro</h2>${i.perimetro ? `<p><b>${num(G.areaHa(i.perimetro), 1)} ha</b> · divisa de ${metros(cobre().total)} · ${esc(i.origemPerimetro)}</p>` : `<p class="mudo">Traga o arquivo do CAR ou do Google Earth, ou desenhe no mapa.</p><label class="campo">Área declarada, em hectares (se ainda não houver perímetro)<input data-v="imovel.areaDeclarada" inputmode="decimal" value="${i.areaDeclarada ?? ''}" /></label>`}
  <div class="linha"><button class="btn" data-a="importar">${ic('baixar')} Importar arquivo</button><button class="btn" data-a="desenhar-perimetro">${ic('mapa')} Desenhar no mapa</button></div><p class="mudo">Aceita KML, KMZ, GeoJSON e shapefile em ZIP.</p>
  <div id="porte">${htmlPorte(p)}</div>
  <button class="btn prim largo" data-a="ir-mapa">Ir para o mapa</button></section>`;
}
const htmlPorte = (p) => (p ? `<p class="info"><b>${p.nome} propriedade</b>: ${num(p.mf, 2)} módulos fiscais (${num(p.ha, 1)} ha ÷ ${p.mod} ha).${Math.abs(p.mf - 4) < 0.05 || Math.abs(p.mf - 15) < 0.15 ? ' <b>Está no limite entre duas faixas: confirme a área.</b>' : ''} <small>Módulo a conferir no INCRA.</small></p>` : '');

// ---------- mapa ----------
let trocaPerimetro = false;
async function telaMapa() {
  const v = S.v, c = cobre();
  app.innerHTML = `${topo(v.imovel.nome || 'Fazenda', c ? `${linhaTopo()} · divisa ${Math.floor((c.coberto / c.total) * 100)}% vistoriada` : linhaTopo(), '#/')}<div class="mapa-cx"><div id="mapa"></div>
  <div class="gps" id="gps"></div><div class="ferr"><button class="bi" data-a="zoom" data-d="1" aria-label="Aproximar">+</button><button class="bi" data-a="zoom" data-d="-1" aria-label="Afastar">−</button><button class="bi" data-a="centralizar" aria-label="Ir para minha posição">${ic('mira')}</button><button class="bi" data-a="opcoes-mapa" aria-label="Opções do mapa">${ic('satelite')}</button><button class="bi ${gps.trilha ? 'gravando' : ''}" data-a="trilha" aria-label="${gps.trilha ? 'Parar' : 'Iniciar'} gravação da trilha">${ic('trilha')}</button></div>
  <div id="acao"></div></div>${abas('mapa')}`;
  barraMapa(); ligarGPS(eventoGPS); eventoGPS('pos');
  await M.abrirMapa($('#mapa'), v, S.itens, { aoTocarItem: (id) => ir(`#/v/${v.id}/item/${id}`), aoDesenhar: barraDesenho });
  if (S.desenhar) { const t = S.desenhar; S.desenhar = null; comecarDesenho(t); }
}
function barraMapa() { $('#acao').innerHTML = `<button class="btn prim registrar" data-a="registrar">${ic('adicionar')} Registrar</button>`; }
function eventoGPS(tipo, x) {
  const e = $('#gps');
  if (e) { const p = posAtual(); e.className = `gps ${p ? (p.prec <= 15 ? 'ok' : 'medio') : 'ruim'}`; e.textContent = `${p ? `GPS ±${Math.round(p.prec)} m` : gps.erro || 'Procurando GPS…'}${gps.trilha ? ' · gravando trilha' : ''}`; }
  if (tipo === 'pos') M.mostrarPosicao();
  if (tipo === 'trilha') M.novoPontoTrilha(x);
  if (tipo === 'falha') toast(`A trilha ficou ${x || 1} min sem sinal. A falha está marcada no mapa.`, true);
  if (tipo === 'gravacao') alarme(`A TRILHA NÃO ESTÁ SENDO SALVA: ${x}`);
}
function comecarDesenho(tipo) {
  const geom = tipo === 'perimetro' ? 'area' : C.TIPOS[tipo].geom; document.body.classList.add('desenhando');
  M.comecar(tipo, geom, S.v.imovel.perimetro);
}
function barraDesenho(d) {
  const ped = { ponto: 'Toque no mapa ou use sua posição', area: d.pts.length < 3 ? 'Toque nos cantos da área, em ordem' : 'Arraste os pontos para ajustar', divisa: ['Toque onde o trecho COMEÇA na divisa', 'Agora toque onde ele TERMINA', 'Confira o trecho destacado'][d.pts.length] }[d.geom];
  $('#acao').innerHTML = `<div class="desenho"><p><b>${d.tipo === 'perimetro' ? 'Perímetro' : C.TIPOS[d.tipo].nome}</b>: ${ped}${d.msg ? `<br><strong>${esc(d.msg)}</strong>` : ''}</p><div class="linha"><button class="btn" data-a="aqui">${ic('mira')} Estou aqui</button>${d.geom === 'divisa' && d.pts.length === 2 ? `<button class="btn" data-a="outro-lado">${ic('trocar')} Outro lado</button>` : ''}${d.pts.length && d.geom !== 'ponto' ? `<button class="btn" data-a="desfazer">${ic('desfazer')} Desfazer</button>` : ''}</div><div class="linha"><button class="btn" data-a="cancelar-desenho">Cancelar</button><button class="btn prim" data-a="concluir" ${d.res ? '' : 'disabled'}>Concluir</button></div></div>`;
  M.ajustar($('.desenho').offsetHeight);
}
const fimDesenho = () => { document.body.classList.remove('desenhando'); M.cancelar(); };

// ---------- item: uma pergunta por vez ----------
function telaItem(id) {
  if (!naTela('item', id)) return;
  const it = S.itens.find((i) => i.id === id); if (!it) return ir(rota('mapa'));
  const T = C.TIPOS[it.tipo], ps = C.ativas(it.tipo, it.dados); let n = S.q[id]; if (n === undefined) n = S.q[id] = 'resumo';
  if (n !== 'resumo' && n >= ps.length) n = S.q[id] = 'resumo';
  const falta = C.emBranco(it.tipo, it.dados).length, conf = C.aConfirmar(it.tipo, it.dados).length;
  if (n === 'resumo') {
    app.innerHTML = `${topo(C.tituloItem(it), linhaTopo(), rota(S.origem || 'mapa'))}<section class="corpo">
    <p class="estado ${falta ? '' : 'ok'}">${falta ? `${falta} ${falta > 1 ? 'respostas faltando' : 'resposta faltando'}` : conf ? `Tudo respondido · ${conf} "Não sei" para confirmar` : 'Registro completo'}</p>
    <p class="mudo">${it.geom.type === 'Point' ? `${G.coordTexto(it.geom.coordinates)}${it.precisao ? ` · GPS ±${Math.round(it.precisao)} m` : ` · marcado ${it.origem === 'gps' ? 'pelo GPS' : 'no mapa'}`}` : it.geom.type === 'LineString' ? `Extensão: ${metros(G.comprimento(it.geom.coordinates))}` : `Área: ${num(G.areaHa(it.geom), 2)} ha`}</p>
    <h2>Fotos</h2><div class="fotos" id="fotos"></div><div class="linha"><button class="btn" data-a="foto" data-c="1">${ic('camera')} Tirar foto</button><button class="btn" data-a="foto">Da galeria</button></div>
    <h2>Respostas</h2>${LEGENDA}<ul class="resp">${ps.map((p, k) => `<li><button data-a="pergunta" data-n="${k}"><span>${esc(p.texto)}${p.opcional ? '' : ' ' + OB}</span><b class="${C.respondida(p, it.dados) ? '' : p.opcional ? 'mudo' : 'nv'}">${esc(p.opcional && !C.respondida(p, it.dados) ? '—' : C.valorTexto(p, it.dados))}</b></button></li>`).join('')}</ul>
    <button class="btn perigo largo" data-a="excluir-item">${ic('lixo')} Excluir registro</button></section>
    <footer class="pe"><button class="btn" data-a="ir" data-h="${rota('mapa')}">Mapa</button><button class="btn" data-a="novo-item" data-k="${it.tipo}" aria-label="Registrar mais: ${T.nome}">${ic('adicionar')} Outro</button>${falta ? '<button class="btn prim" data-a="continuar">Responder</button>' : (() => { const x = proximo(); return `<button class="btn prim" ${x.d ? `data-a="novo-item" data-k="${x.d}"` : `data-a="ir" data-h="${x.h}"`}><span><small>Próximo passo</small>${esc(x.t)}</span></button>`; })()}</footer>`; scrollTo(0, 0);
    mostrarFotos(it); return;
  }
  const p = ps[n], v = it.dados[p.id], ns = it.dados._ns?.[p.id];
  const ant = n === 0 && !C.respondida(p, it.dados) ? S.itens.filter((i) => i.tipo === it.tipo && i.id !== id && C.faltam(i.tipo, i.dados).length < C.ativas(i.tipo, i.dados).length).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0] : null;
  let campo;
  if (p.tipo === 'opcoes') campo = `<div class="ops ${p.opcoes.length > 7 ? 'duas' : ''}">${p.opcoes.map((o) => `<button class="op ${v === o.id ? 'on' : ''}" aria-pressed="${v === o.id}" data-a="resp" data-o="${o.id}"><b>${esc(o.nome)}</b>${o.dica ? `<small>${esc(o.dica)}</small>` : ''}</button>`).join('')}</div>${C.ehOutro(p, v) ? `<label class="campo outro">Escreva qual ${OB}<input id="outro" value="${esc(it.dados[`${p.id}_outro`] || '')}" /></label>` : ''}`;
  else if (p.tipo === 'fontes') campo = `<div class="fontes">${C.FONTES.map((f) => { const tem = !!v && f.id in v, at = v?.[f.id]; return `<div class="fonte ${tem ? 'on' : ''}"><button class="op" aria-pressed="${tem}" data-a="fonte" data-f="${f.id}"><b>${esc(f.nome)}</b></button>${tem && f.opcoes.length ? `<p class="subp ${C.opcaoFonte(f.id, at) ? '' : 'atencao'}">${esc(f.pergunta)}</p><div class="seg">${f.opcoes.map((o) => `<button class="${at === o.id ? 'on' : ''}" aria-pressed="${at === o.id}" data-a="cuidado" data-f="${f.id}" data-k="${o.id}">${esc(o.nome)}</button>`).join('')}</div>` : ''}</div>`; }).join('')}</div><button class="op ${v && !Object.keys(v).length ? 'on' : ''}" data-a="sem-fontes"><b>Nenhuma destas</b></button>`;
  else if (p.tipo === 'numero') campo = `<label class="grande"><input id="num" inputmode="decimal" value="${v != null ? String(v).replace('.', ',') : ''}" aria-label="${esc(p.texto)}" /><span>${p.un}</span></label><p class="erro" id="erro"></p>`;
  else if (p.tipo === 'data') campo = `<label class="grande"><input id="dt" type="date" max="${hoje()}" value="${esc(v || '')}" aria-label="${esc(p.texto)}" /></label>`;
  else campo = `<textarea id="txt" rows="5" aria-label="${esc(p.texto)}">${esc(v || '')}</textarea>`;
  app.innerHTML = `${topo(C.tituloItem(it), linhaTopo(), rota(S.origem || 'mapa'), `<button class="bi" data-a="foto" data-c="1" aria-label="Tirar foto">${ic('camera')}${it.fotos.length ? `<em>${it.fotos.length}</em>` : ''}</button>`)}<div class="prog"><i style="width:${((n + 1) / ps.length) * 100}%"></i></div>
  <section class="corpo perg"><p class="mudo">${n + 1} de ${ps.length}</p><h1>${esc(p.texto)} ${p.opcional ? '<small class="mudo">(opcional)</small>' : OB}</h1>${p.dica ? `<p class="dica">${esc(p.dica)}</p>` : ''}${ant ? `<button class="btn largo" data-a="copiar" data-i="${ant.id}">${ic('copiar')} Igual a: ${esc(C.tituloItem(ant))}</button>` : ''}${campo}</section>
  <footer class="pe"><button class="btn" data-a="ant">${n ? 'Voltar' : 'Resumo'}</button><button class="btn ${ns ? 'on' : ''}" data-a="nao-sei">${p.opcional ? 'Pular' : 'Não sei'}</button><button class="btn prim" data-a="prox">Próxima</button></footer>`;
  scrollTo(0, 0); if (p.tipo === 'fontes' && v) $('.subp.atencao')?.scrollIntoView({ block: 'center' });
}
async function mostrarFotos(it) {
  const cx = $('#fotos'); if (!cx) return;
  if (!it.fotos.length) { cx.innerHTML = '<p class="mudo">Nenhuma foto ainda.</p>'; return; }
  const fs = await Promise.all(it.fotos.map((f) => db.foto(f))); if (!cx.isConnected) return;
  cx.innerHTML = '';
  for (const f of fs) {
    if (!f) { cx.insertAdjacentHTML('beforeend', '<p class="nv">Foto não encontrada</p>'); continue; }
    const u = URL.createObjectURL(f.blob); cx.insertAdjacentHTML('beforeend', `<figure><img src="${u}" alt="Foto do registro" /><figcaption>${new Date(f.tiradaEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${f.c ? '' : ' · sem posição'}${f.rumo != null ? ` · ${f.rumo}°` : ''}</figcaption><button class="bi" data-a="excluir-foto" data-f="${f.id}" aria-label="Excluir foto">${ic('x')}</button></figure>`);
    cx.lastElementChild.querySelector('img').onload = () => URL.revokeObjectURL(u);
  }
}
// Lê o que está digitado; devolve false se for inválido.
async function lerCampo() {
  const [, , , , id] = location.hash.split('/'), it = S.itens.find((i) => i.id === id), n = S.q[id]; if (!it || typeof n !== 'number') return true;
  const p = C.ativas(it.tipo, it.dados)[n]; let val;
  if ($('#num')) {
    const t = $('#num').value.trim(); if (!t) { val = null; } else {
      val = Number(/,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t);
      if (!Number.isFinite(val) || val < 0 || val > p.max) { $('#erro').textContent = `Digite um número entre 0 e ${num(p.max)}.`; return false; }
    }
  } else if ($('#outro')) val = $('#outro').value.trim() || null; else if ($('#txt')) val = $('#txt').value.trim() || null; else if ($('#dt')) val = $('#dt').value || null; else return true;
  const alvo = $('#outro') ? `${p.id}_outro` : p.id;
  if (val === (it.dados[alvo] ?? null)) return true;
  it.dados[alvo] = val; if (val !== null && it.dados._ns) delete it.dados._ns[p.id];
  return salvarI(it);
}

// ---------- listas ----------
function telaLista() {
  app.innerHTML = `${topo(S.v.imovel.nome || 'Fazenda', linhaTopo(), '#/')}<section class="corpo">${Object.entries(C.TIPOS).map(([k, T]) => { const l = S.itens.filter((i) => i.tipo === k); return `<h2><i class="bol" style="background:${T.cor}"></i>${T.plural} <small>${l.length}</small></h2>${l.map((i) => { const f = C.emBranco(k, i.dados).length, cf = C.aConfirmar(k, i.dados).length; return `<button class="cartao" data-a="ir" data-h="#/v/${S.v.id}/item/${i.id}"><b>${esc(C.tituloItem(i))}</b><span class="${f ? 'atencao' : 'certo'}">${f ? `${f} sem resposta` : cf ? `Respondido · ${cf} "Não sei"` : 'Completo'}${i.fotos.length ? ` · ${i.fotos.length} foto${i.fotos.length > 1 ? 's' : ''}` : ''}</span></button>`; }).join('') || `<p class="mudo">${S.v.naoExiste[k] ? 'Vistoriado: não existe na fazenda.' : T.ajuda}</p>`}`; }).join('')}</section>${abas('lista')}`;
}
function telaPendencias() {
  if (!naTela('pendencias')) return;
  const p = pendencias(), c = cobre(), falta = p.filter((x) => !x.conf), conf = p.filter((x) => x.conf);
  const cartao = (x) => `<div class="cartao"><button class="limpo" ${x.i ? `data-a="abrir-pergunta" data-i="${x.i}" data-q="${x.q}"` : `data-a="ir" data-h="${x.h}"`}><b>${esc(x.t)}</b><span>${esc(x.d)}</span></button>${x.nao ? `<button class="btn" data-a="nao-existe" data-k="${x.nao}">Vistoriei: não existe</button>` : ''}</div>`;
  app.innerHTML = `${topo('Pendências', linhaTopo(), '#/')}<section class="corpo">${c ? `<p>Divisa vistoriada: <b>${metros(c.coberto)} de ${metros(c.total)}</b></p><div class="prog alta"><i style="width:${(c.coberto / c.total) * 100}%"></i></div>` : ''}
  ${falta.length ? `<h2>Falta preencher <small>${falta.length}</small></h2>${falta.map(cartao).join('')}` : `<p class="estado ok">${conf.length ? 'Tudo foi preenchido.' : 'Vistoria completa.'} Faça o backup antes de sair da fazenda.</p><button class="btn prim largo" data-a="backup">Fazer backup</button><button class="btn largo" data-a="ir" data-h="${rota('risco')}">Ver o risco</button>`}
  ${conf.length ? `<h2>Respondido "Não sei"</h2><p class="mudo">Você já respondeu. Se conseguir confirmar depois, toque para trocar. Se não, sairá como "não verificado" no diagnóstico, nunca como risco baixo.</p>${conf.map(cartao).join('')}` : ''}
  ${Object.keys(S.v.naoExiste).filter((k) => S.v.naoExiste[k]).map((k) => `<p class="mudo">${C.TIPOS[k].plural}: não existe. <button class="link" data-a="nao-existe" data-k="${k}">Desfazer</button></p>`).join('')}</section>${abas('pendencias')}`;
}
function telaNormas(rolar) {
  if (!naTela('normas')) return;
  const l = normas(), p = porte(), branco = new Set(normasEmBranco().map((r) => r.id));
  app.innerHTML = `${topo('Perguntas da norma', linhaTopo(), rota('mais'))}<section class="corpo">${p ? `<p class="info">${p.nome} propriedade: ${l.length} perguntas. As regras ainda serão validadas pelo especialista; aqui só registramos as respostas.</p><p class="estado ${branco.size ? '' : 'ok'}">${branco.size ? `${branco.size} sem resposta, marcadas em laranja` : 'Todas respondidas'}</p>` : '<p class="info">Informe o município e o perímetro (ou a área) no cadastro para ver as perguntas certas para o tamanho da fazenda.</p>'}
  <h2>Sobre a fazenda</h2>${CONDICOES.map((x) => `<div class="cartao ${S.v.condicoes?.[x.id] ? '' : 'branco'}"><b>${x.texto} ${OB}</b><div class="seg">${x.op.map(([k, t]) => `<button data-a="condicao" data-i="${x.id}" data-k="${k}" class="${S.v.condicoes?.[x.id] === k ? 'on' : ''}" aria-pressed="${S.v.condicoes?.[x.id] === k}">${t}</button>`).join('')}</div></div>`).join('')}
  ${l.length ? '<h2>Prevenção</h2>' : ''}${l.map((r) => `<div class="cartao ${branco.has(r.id) ? 'branco' : ''}"><b>${esc(r.pergunta)} ${OB}</b><span class="mudo">${esc(r.titulo)} · ${esc(S.regras.fontes.find((f) => f.id === r.fonte)?.sigla || '')}${r.item ? ', ' + esc(r.item) : ''}</span><div class="seg">${[['sim', 'Sim'], ['nao', 'Não'], ['nao_sei', 'Não sei']].map(([k, t]) => `<button data-a="norma" data-i="${r.id}" data-k="${k}" class="${(S.v.normas[r.id] || (S.v.normasNS?.[r.id] ? 'nao_sei' : '')) === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`).join('')}</section>`;
  if (rolar && branco.size && branco.size < l.length) $('.cartao.branco').scrollIntoView({ block: 'center' });
}
async function telaMais() {
  const e = await navigator.storage?.estimate?.(), fs = (await db.fotos(S.v.id)).length, mapa = (await db.mapa(S.v.id + ':sp')) || (await db.mapa(S.v.id));
  app.innerHTML = `${topo(S.v.imovel.nome || 'Fazenda', linhaTopo(), '#/')}<section class="corpo">
  <button class="cartao" data-a="ir" data-h="${rota('cadastro')}"><b>Cadastro e perímetro</b><span>Cliente, município, área e arquivo do CAR</span></button>
  <button class="cartao" data-a="ir" data-h="${rota('normas')}"><b>Perguntas da norma</b><span>${normas().length ? `${normas().length - normasEmBranco().length} de ${normas().length} respondidas` : 'Falta município ou área'}</span></button>
  <button class="cartao" data-a="satelite"><b>Imagem de satélite</b><span>${mapa ? `Guardada no aparelho · ${mapa.detalhe ? `${num(mapa.detalhe * 100)} cm por ponto · ${mapa.quando}` : `${mapa.metros || 10} m por ponto · ${new Date(mapa.data).toLocaleDateString('pt-BR')} · baixe de novo para ter a foto de 25 cm`}` : 'Baixe antes de ir a campo'}</span></button>
  <button class="cartao" data-a="ir" data-h="${rota('plano')}"><b>Plano de ação</b><span>Prioridades, prazos, custos e cenário depois do plano</span></button>
  <button class="cartao" data-a="ir" data-h="${rota('documentos')}"><b>Documentos</b><span>Relatório, plano de emergência e proposta em PDF</span></button>
  <button class="cartao" data-a="ir" data-h="${rota('piloto')}"><b>Piloto</b><span>Comparar o app com o seu olhar e contar o que falhou</span></button>
  <h2>Tirar os dados do aparelho</h2><p class="mudo">Os dados ficam só neste aparelho até você exportar. ${fs} foto${fs === 1 ? '' : 's'} nesta vistoria.${e?.usage ? ` O app usa ${num(e.usage / 1048576)} MB.` : ''}</p>
  <button class="btn prim largo" data-a="backup">Fazer backup completo</button><div class="linha"><button class="btn" data-a="kml">Exportar KML</button><button class="btn" data-a="geojson">Exportar GeoJSON</button></div>
  <h2>Excluir</h2><button class="btn perigo largo" data-a="excluir-vistoria">${ic('lixo')} Excluir esta vistoria</button></section>${abas('mais')}`;
}

// ---------- risco (Fase 2) ----------
const avisoUso = () => (E.validado(S) ? '' : '<p class="alerta-validar"><b>Uso interno.</b> Pesos e regras ainda não foram validados por especialista. Não entregue este resultado ao cliente.</p>');
// Depois que o técnico vê o nível do app, a opinião dele deixa de ser independente.
const marcarVisto = () => { if (!S.v.viuRiscoEm) { S.v.viuRiscoEm = new Date().toISOString(); salvarV(); } };
const ctx = () => ({ S, app, topo, abas, linhaTopo, rota, porte, normas, naTela, avisoUso, OB, marcarVisto });

// ---------- rotas ----------
let vez = 0;
async function render() {
  if (!S.aberto) return; // as tabelas ainda estão carregando: a abertura desenha a tela no final
  const eu = ++vez, [, r, vid, tela, id] = location.hash.split('/'); fecharFolha(); document.body.classList.remove('desenhando');
  if (tela !== 'mapa' && tela !== 'risco') M.fecharMapa();
  if (r !== 'v') return telaInicio();
  if (S.v?.id !== vid) { const v = await db.vistoria(vid), its = await db.itens(vid); if (eu !== vez) return; if (!v) return ir('#/'); S.v = v; S.itens = its; S.q = {}; }
  if (['mapa', 'lista', 'pendencias', 'risco'].includes(tela)) S.origem = tela;
  return ({ cadastro: telaCadastro, mapa: telaMapa, item: () => telaItem(id), lista: telaLista, risco: () => telaRisco(ctx()), conformidade: () => telaConformidade(ctx()), plano: () => E.telaPlano(ctx()), precos: () => E.telaPrecos(ctx()), documentos: () => E.telaDocumentos(ctx()), validacao: () => E.telaValidacao(ctx()), piloto: () => telaPiloto(ctx()), pendencias: telaPendencias, normas: () => telaNormas(true), mais: telaMais }[tela] || telaMapa)();
}
const escolher = (accept, camera) => new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (camera) i.capture = 'environment'; i.style.display = 'none'; document.body.append(i); i.onchange = () => { ok(i.files[0]); i.remove(); }; i.oncancel = () => { ok(null); i.remove(); }; i.click(); });
const itemAtual = () => S.itens.find((i) => i.id === location.hash.split('/')[4]);
async function definirPerimetro(geom, origem) { const e = S.v.imovel; e.perimetro = geom.type === 'Polygon' ? { type: 'MultiPolygon', coordinates: [geom.coordinates] } : geom; e.origemPerimetro = origem; await salvarV(); }
async function podeTrocar() { return !S.v.imovel.perimetro || !S.itens.some((i) => i.tipo === 'trecho') || confirmar('Trocar o perímetro?', 'Os trechos de divisa já registrados continuam salvos, mas podem não encostar na nova divisa.', 'Trocar'); }
async function responder(it, p, val) { it.dados[p.id] = val; if (it.dados._ns) delete it.dados._ns[p.id]; return salvarI(it); }

const A = {
  // salva o que está digitado antes de sair; se for inválido, avisa e fica
  async ir(e) { if (naTela('item') && !(await lerCampo())) return; await descarregar(); ir(e.dataset.h); }, 'fechar-folha': fecharFolha,
  async 'piloto-resp'(e) { (S.v.piloto ||= {})[e.dataset.i] = e.dataset.k; const y = scrollY; await salvarV(); telaPiloto(ctx()); scrollTo(0, y); },
  'piloto-enviar': async () => { const { blob, nome } = arquivoPiloto(ctx()); if (await X.entregar(blob, nome)) toast('Resultado gerado, sem nomes nem localização.'); },
  async 'atualizar-app'() { if (naTela('item') && !(await lerCampo())) return; if ($('[data-v]')) { clearTimeout(espera); await salvarV(); } S.novaVersao.postMessage('atualizar'); },
  async nova() {
    if (!S.tecnico.trim()) { $('#tecnico').focus(); return toast('Informe o nome do técnico.', true); }
    const t = new Date().toISOString(), v = { id: uid(), data: hoje(), tecnico: S.tecnico, anteriorId: null, criadoEm: t, pilotoCego: true, cliente: { nome: '', telefone: '', consentimentoEm: null }, imovel: { nome: '', municipio: '', car: '', areaDeclarada: null, perimetro: null, origemPerimetro: '', culturas: [] }, naoExiste: {}, normas: {} };
    S.v = v; S.itens = []; S.q = {}; if (await salvarV()) ir(rota('cadastro')); navigator.storage?.persist?.();
  },
  async exemplo() { const { v, itens } = exemplo(S.tecnico || 'Demonstração'); if (await gravar(async () => { await db.salvarVistoria(v); for (const i of itens) await db.salvarItem(i); })) ir(`#/v/${v.id}/mapa`); },
  async restaurar() { const f = await escolher('.json,application/json'); if (!f) return; try { const o = await X.restaurar(f); toast(`Backup aberto: ${o.vistorias[0].imovel.nome || 'fazenda'}`); render(); } catch (e) { toast(e.message, true); } },
  async consentir(e) { S.v.cliente.consentimentoEm = e.checked ? new Date().toISOString() : null; await salvarV(); },
  async cultura(e) { const c = S.v.imovel.culturas, k = e.dataset.k, i = c.indexOf(k); if (i < 0) c.push(k); else c.splice(i, 1); e.classList.toggle('on', i < 0); e.setAttribute('aria-pressed', i < 0); if (k === 'outra') { const x = $('#outra-cultura'); x.hidden = i >= 0; if (i < 0) x.querySelector('input').focus(); } await salvarV(); },
  async importar() {
    const f = await escolher('.kml,.kmz,.zip,.shp,.json,.geojson'); if (!f) return;
    fecharFolha();
    try {
      const r = await importarArquivo(f);
      if (r.areas.length > 1) { S.areas = r; folha('Qual é a área da fazenda?', `<p>O arquivo tem ${r.areas.length} áreas, somando ${num(r.areaHa, 1)} ha.</p><button class="cartao" data-a="usar-area" data-n="todas"><b>Usar todas</b><span>A fazenda tem mais de uma gleba</span></button>${r.areas.slice(0, 12).map((a, i) => `<button class="cartao" data-a="usar-area" data-n="${i}"><b>${num(a.areaHa, 1)} ha</b><span>Usar só esta</span></button>`).join('')}`); return; }
      if (!(await podeTrocar())) return; await definirPerimetro(r.geometria, 'arquivo ' + f.name); toast(`Perímetro importado: ${num(r.areaHa, 1)} ha`); render();
    } catch (e) { toast(e.message, true); }
  },
  async 'usar-area'(e) { const r = S.areas, n = e.dataset.n; fecharFolha(); if (!(await podeTrocar())) return; await definirPerimetro(n === 'todas' ? r.geometria : r.areas[n].geometria, 'arquivo importado'); render(); },
  async 'desenhar-perimetro'() { if (!liberado()) return; if (await podeTrocar()) { S.desenhar = 'perimetro'; ir(rota('mapa')); } },
  'ir-mapa': () => { if (liberado()) ir(rota('mapa')); },
  zoom: (e) => M.zoom(Number(e.dataset.d)), centralizar: () => { if (!M.centralizar()) toast(gps.erro || 'Ainda procurando o GPS.', true); },
  async trilha() { if (gps.trilha) { await pararTrilha(); toast('Trilha encerrada.'); } else { await iniciarTrilha(S.v.id); toast('Gravando. Mantenha a tela ligada e o app aberto.'); } render(); },
  async 'opcoes-mapa'() {
    const temOrto = !!(await db.mapa(S.v.id + ':orto')), sp = await db.mapa(S.v.id + ':sp'), rec = await db.mapa(S.v.id), x = M.centro(), [lon, lat] = x.c, z = Math.round(x.z), alt = Math.round(40000000 / 2 ** z);
    folha('Mapa', `${sp && rec ? `<div class="cartao"><b>Imagem de fundo</b><div class="seg">${[['detalhe', `Nítida, ${num(sp.detalhe * 100)} cm<br>${sp.quando}`], ['recente', `Recente, ${rec.metros} m<br>${new Date(rec.data).toLocaleDateString('pt-BR')}`]].map(([k, n]) => `<button data-a="fundo" data-k="${k}" class="${(S.v.fundo || 'detalhe') === k ? 'on' : ''}" aria-pressed="${(S.v.fundo || 'detalhe') === k}">${n}</button>`).join('')}</div><span>Vale também para os PDFs</span></div>` : ''}
    <button class="cartao" data-a="satelite"><b>Baixar imagens para usar sem internet</b><span>${S.v.imovel.perimetro ? 'Área da fazenda e arredores' : 'Área que está na tela agora'}. Foto aérea de 25 cm e satélite recente de 2 m</span></button>
    <button class="cartao" data-a="ortofoto"><b>Importar ortofoto do drone</b><span>GeoTIFF com coordenadas. É o mapa mais nítido</span></button>${temOrto ? '<button class="btn perigo largo" data-a="tirar-orto">Remover ortofoto</button>' : ''}
    <a class="cartao" target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=map&center=${lat.toFixed(6)}%2C${lon.toFixed(6)}&zoom=${Math.min(21, z)}&basemap=satellite"><b>Abrir no Google Maps</b><span>Imagem detalhada deste ponto. Precisa de internet</span></a>
    <a class="cartao" target="_blank" rel="noopener" href="https://earth.google.com/web/@${lat.toFixed(6)},${lon.toFixed(6)},0a,${alt}d,35y,0h,0t,0r"><b>Abrir no Google Earth</b><span>Para desenhar o perímetro com imagem detalhada</span></a>
    <div class="cartao"><b>Ir para um lugar</b><label class="campo">Cole a coordenada ou o link do Google Maps<input id="coord" placeholder="-22.400000, -50.100000" autocomplete="off" /></label><button class="btn largo" data-a="ir-coord">Ir</button></div>
    <details class="cartao"><summary><b>Trazer o perímetro do Google Earth</b></summary><ol><li>No Google Earth, desenhe a área da fazenda (polígono).</li><li>Exporte o projeto como <b>KML</b>.</li><li>Volte aqui e toque em Importar arquivo.</li></ol><button class="btn largo" data-a="importar">${ic('baixar')} Importar arquivo</button></details>
    ${S.v.imovel.perimetro ? '' : `<button class="btn prim largo" data-a="perimetro-aqui">Desenhar o perímetro neste mapa</button>`}`);
  },
  async ortofoto() {
    const f = await escolher('.tif,.tiff,image/tiff'); if (!f) return; const vid = S.v.id; folha('Ortofoto do drone', '<p id="prog">Lendo…</p><p class="mudo">Arquivos grandes podem demorar.</p>');
    try { const r = await importarOrtofoto(f, (t) => { const p = $('#prog'); if (p) p.textContent = t; }); await db.salvarMapa({ id: vid + ':orto', ...r }); fecharFolha(); toast(`Ortofoto guardada: ${num(r.metros * 100)} cm por ponto.`); if (S.v?.id === vid) render(); } catch (e) { fecharFolha(); toast(`Não consegui importar: ${e.message}`, true); }
  },
  async 'tirar-orto'() { if (!(await confirmar('Remover a ortofoto?', 'O arquivo original não é apagado.', 'Remover', true))) return; await db.excluirMapa(S.v.id + ':orto'); render(); },
  'ir-coord'() { const t = $('#coord').value, c = G.lerCoordenada(t); if (!c) return toast(/goo\.gl/.test(t) ? 'Link curto não serve. No Google Maps, segure o dedo no local e copie os números.' : 'Não reconheci. Use, por exemplo: -22.400000, -50.100000', true); fecharFolha(); M.irPara(c); },
  'perimetro-aqui'() { fecharFolha(); if (liberado()) comecarDesenho('perimetro'); },
  async fundo(e) { S.v.fundo = e.dataset.k; await salvarV(); fecharFolha(); render(); },
  async satelite() {
    const lim = G.limites([S.v.imovel.perimetro].filter(Boolean)) || M.areaVisivel(); if (!lim) return toast(naTela('mapa') ? 'Aproxime o mapa até ver a região da fazenda e tente de novo.' : 'Abra o mapa e aproxime a região da fazenda.', true);
    if (!navigator.onLine) return toast('Sem internet. Baixe a imagem antes de ir a campo.', true);
    const vid = S.v.id; folha('Imagem de satélite', '<p id="prog">Preparando…</p><p class="mudo">Pode levar alguns minutos em fazenda grande. Mantenha o app aberto, de preferência no Wi-Fi.</p>');
    const av = (t) => { const p = $('#prog'); if (p) p.textContent = t; }, guardar = ({ _cv, ...r }) => db.salvarMapa({ id: vid, ...r }); let base = null, det = null, sp = null, erro = null, erroSp = null;
    // foto do Estado primeiro: é a que serve para marcar
    try { const novas = new Map(), g = await baixarEstado(lim, (n, p) => novas.set(n, p), av); await db.trocarEstado(vid, g, novas); sp = g; } catch (e) { erroSp = e; }
    // primeiro a imagem simples, que é rápida; depois a de 2 m, que a substitui
    try { base = await baixarMapa(lim, av); await guardar(base); } catch (e) { erro = e; }
    try { det = await baixarDetalhe(lim, await fetch('data/cbers-sp.json').then((r) => r.json()), base, av); await guardar(det); } catch (e) { erro = e; }
    fecharFolha(); const f = sp || det || base; if (!f) return toast(`Não consegui baixar: ${erroSp.message}`, true);
    toast(sp ? `Foto aérea de ${num(sp.detalhe * 100)} cm guardada no aparelho.${det ? '' : ' A imagem recente de satélite falhou; tente de novo depois.'}` : `A foto de 25 cm não veio: ${erroSp.message} Ficou a imagem de ${num(f.metros)} m.`, !sp); if (S.v?.id === vid) render();
  },
  registrar: () => folha('O que você quer registrar?', `<div class="tipos">${Object.entries(C.TIPOS).map(([k, T]) => `<button class="cartao" data-a="novo-item" data-k="${k}"><i class="bol" style="background:${T.cor}"></i><b>${T.nome}</b><span>${T.ajuda}</span></button>`).join('')}</div>`),
  'novo-item': (e) => { const k = e.dataset.k; fecharFolha(); if (C.TIPOS[k].geom === 'divisa' && !S.v.imovel.perimetro) return toast('Defina primeiro o perímetro, no Cadastro.', true); if (naTela('mapa')) comecarDesenho(k); else { S.desenhar = k; ir(rota('mapa')); } },
  aqui: () => { const p = M.marcarAqui(); if (!p) toast(gps.erro || 'Sem posição recente do GPS. Toque no mapa.', true); else if (p.prec > 30) toast(`GPS impreciso (±${Math.round(p.prec)} m). Aguarde ou ajuste no mapa.`, true); },
  desfazer: M.desfazer, 'outro-lado': M.outroLado, 'cancelar-desenho': () => { fimDesenho(); barraMapa(); },
  async concluir() {
    const d = M.resultado(); if (!d?.res) return;
    if (d.tipo === 'perimetro') { await definirPerimetro(d.res, d.origem === 'gps' ? 'marcado com GPS' : 'desenhado no mapa'); fimDesenho(); return render(); }
    const t = new Date().toISOString(), it = { id: uid(), vistoriaId: S.v.id, tipo: d.tipo, numero: Math.max(0, ...S.itens.filter((i) => i.tipo === d.tipo).map((i) => i.numero)) + 1, geom: d.res, dados: {}, fotos: [], origem: d.origem, precisao: d.precisao ?? null, criadoEm: t };
    if (!(await salvarI(it))) return; S.itens.push(it); if (S.v.naoExiste[d.tipo]) { delete S.v.naoExiste[d.tipo]; await salvarV(); }
    S.q[it.id] = 0; fimDesenho(); ir(`#/v/${S.v.id}/item/${it.id}`);
  },
  async resp(e) { const it = itemAtual(), n = S.q[it.id], p = C.ativas(it.tipo, it.dados)[n]; if (p.id === 'olhar') it.dados._olharEm = new Date().toISOString(); if (await responder(it, p, e.dataset.o)) { if (C.ehOutro(p, e.dataset.o)) { telaItem(it.id); $('#outro')?.focus(); return; } S.q[it.id] = n + 1; telaItem(it.id); } },
  async fonte(e) { const it = itemAtual(), p = C.ativas(it.tipo, it.dados)[S.q[it.id]], v = { ...(it.dados[p.id] || {}) }, f = e.dataset.f; if (f in v) delete v[f]; else v[f] = C.FONTES.find((x) => x.id === f).opcoes.length ? '' : 'presente'; const y = scrollY; await responder(it, p, Object.keys(v).length ? v : null); telaItem(it.id); scrollTo(0, y); },
  async cuidado(e) { const it = itemAtual(), p = C.ativas(it.tipo, it.dados)[S.q[it.id]]; const y = scrollY; await responder(it, p, { ...it.dados[p.id], [e.dataset.f]: e.dataset.k }); telaItem(it.id); scrollTo(0, y); },
  async 'sem-fontes'() { const it = itemAtual(), n = S.q[it.id]; if (await responder(it, C.ativas(it.tipo, it.dados)[n], {})) { S.q[it.id] = n + 1; telaItem(it.id); } },
  async 'nao-sei'() { const it = itemAtual(), n = S.q[it.id], p = C.ativas(it.tipo, it.dados)[n]; if (p.tipo !== 'fontes' || C.respondida(p, it.dados)) it.dados[p.id] = null; if (!p.opcional) (it.dados._ns ||= {})[p.id] = true; if (await salvarI(it)) { S.q[it.id] = n + 1; telaItem(it.id); } },
  async prox() { const it = itemAtual(), n = S.q[it.id], p = C.ativas(it.tipo, it.dados)[n]; if (p.tipo === 'fontes' && it.dados[p.id] && !C.respondida(p, it.dados)) { $('.subp.atencao')?.scrollIntoView({ block: 'center' }); return toast('Responda a pergunta destacada em laranja, ou toque em "Não sei".', true); } if ($('#outro') && !$('#outro').value.trim()) { $('#outro').focus(); return toast('Escreva qual é, ou escolha outra opção.', true); } if (!(await lerCampo())) return; S.q[it.id] = n + 1; telaItem(it.id); },
  async ant() { const it = itemAtual(), n = S.q[it.id]; if (!(await lerCampo())) return; S.q[it.id] = n ? n - 1 : 'resumo'; telaItem(it.id); },
  'abrir-pergunta': (e) => { const it = S.itens.find((i) => i.id === e.dataset.i); S.q[it.id] = C.ativas(it.tipo, it.dados).findIndex((p) => p.id === e.dataset.q); ir(`#/v/${S.v.id}/item/${it.id}`); },
  pergunta: (e) => { const it = itemAtual(); S.q[it.id] = Number(e.dataset.n); telaItem(it.id); },
  continuar: () => { const it = itemAtual(), f = C.emBranco(it.tipo, it.dados)[0]; S.q[it.id] = C.ativas(it.tipo, it.dados).findIndex((p) => p.id === f.id); telaItem(it.id); },
  async copiar(e) { const it = itemAtual(), o = S.itens.find((i) => i.id === e.dataset.i); const { obs, _ns, nome, olhar, _olharEm, ...d } = structuredClone(o.dados); it.dados = d; it.copiadoDe = o.id; if (await salvarI(it)) { S.q[it.id] = 'resumo'; telaItem(it.id); toast('Respostas copiadas. Confira uma a uma.'); } },
  async foto(e) {
    const it = itemAtual(), pos = posAtual(), antes = await lerCampo(); if (!antes) return; const f = await escolher('image/*', !!e.dataset.c); if (!f) return;
    try {
      const blob = await comprimirImagem(f), aqui = e.dataset.c ? posAtual() || pos : null;
      const foto = { id: uid(), vistoriaId: it.vistoriaId, itemId: it.id, blob, tiradaEm: (e.dataset.c ? new Date() : new Date(f.lastModified)).toISOString(), c: aqui?.c || null, prec: aqui?.prec ?? null, rumo: e.dataset.c ? gps.rumo : null, daGaleria: !e.dataset.c };
      it.fotos.push(foto.id); if (await gravar(() => db.salvarFotoEItem(foto, carimbar(it)))) { toast('Foto salva.'); if (itemAtual() === it) telaItem(it.id); } else it.fotos.pop();
    } catch (x) { toast(x.message, true); }
  },
  async 'excluir-foto'(e) { const it = itemAtual(); if (!(await confirmar('Excluir a foto?', 'Não dá para desfazer.', 'Excluir', true))) return; it.fotos = it.fotos.filter((f) => f !== e.dataset.f); if (await salvarI(it)) await gravar(() => db.excluirFoto(e.dataset.f)); telaItem(it.id); },
  async 'excluir-item'() { const it = itemAtual(); if (!(await confirmar('Excluir este registro?', `${C.tituloItem(it)} sai do mapa e do diagnóstico.`, 'Excluir', true))) return; it.excluidoEm = new Date().toISOString(); if (await salvarI(it)) { S.itens = S.itens.filter((i) => i !== it); toast('Registro excluído.'); ir(rota(S.origem || 'mapa')); } },
  async 'nao-existe'(e) { const k = e.dataset.k; if (S.v.naoExiste[k]) delete S.v.naoExiste[k]; else S.v.naoExiste[k] = new Date().toISOString(); await salvarV(); telaPendencias(); },
  async condicao(e) { (S.v.condicoes ||= {})[e.dataset.i] = e.dataset.k; const y = scrollY; await salvarV(); telaNormas(); scrollTo(0, y); },
  cenario: (e) => { S.cen = e.dataset.k; telaRisco(ctx()); }, 'por-que': (e) => folhaTalhao(ctx(), e.dataset.i), 'por-que-trecho': (e) => folhaTrecho(ctx(), e.dataset.i),
  async norma(e) { const { i, k } = e.dataset; S.v.normasNS ||= {}; if (k === 'nao_sei') { delete S.v.normas[i]; S.v.normasNS[i] = true; } else { S.v.normas[i] = k; delete S.v.normasNS[i]; } const y = scrollY; await salvarV(); telaNormas(); scrollTo(0, y); },
  async backup() { try { toast('Preparando o backup…'); const v = S.v, marca = v.atualizadoEm, ult = [marca, ...S.itens.map((i) => i.atualizadoEm)].sort().at(-1); if (await X.entregar(await X.backup(v), X.nomeArquivo(v, 'json'))) { await db.setConfig('backups', { ...((await db.config('backups')) || {}), [v.id]: ult > new Date().toISOString() ? ult : new Date().toISOString() }); toast('Backup gerado. Guarde fora do aparelho.'); } } catch (e) { toast(`Backup falhou: ${e.message}`, true); } },
  kml: async () => X.entregar(await X.kml(S.v), X.nomeArquivo(S.v, 'kml')), geojson: async () => X.entregar(await X.geojson(S.v), X.nomeArquivo(S.v, 'geojson')),
  async 'excluir-vistoria'() { const v = S.v; if (!(await confirmar('Excluir a vistoria inteira?', `"${v.imovel.nome || 'Fazenda'}", com registros, fotos e trilha, será apagada deste aparelho. Só um backup poderá recuperar.`, 'Excluir tudo', true))) return; if (gps.trilha?.vistoriaId === v.id) await pararTrilha(); if (await gravar(() => db.excluirVistoria(v.id))) { S.v = null; ir('#/'); toast('Vistoria excluída.'); } },
};
Object.assign(A, E.acoes(ctx, { salvarV, gravar, escolher, confirmar, ir }));
function liberado() {
  const f = [[S.v.imovel.nome, 'o nome da fazenda'], [S.mf[S.v.imovel.municipio], 'um município da lista'], [S.v.cliente.consentimentoEm, 'a autorização do cliente'], [!S.v.imovel.culturas.includes('outra') || S.v.imovel.culturaOutra?.trim(), 'qual é a outra produção']].find((x) => !x[0]);
  if (f) toast(`Falta informar ${f[1]}.`, true); return !f;
}
document.addEventListener('click', (ev) => { const e = ev.target.closest('[data-a]'); if (e && A[e.dataset.a]) Promise.resolve(A[e.dataset.a](e)).catch((x) => { console.error(x); toast(x.message || 'Algo deu errado.', true); }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharFolha(); if (e.key === 'Enter' && e.target.matches('#num,#outro')) A.prox(); });
let espera, esperaNum, salvarJa = null;
const descarregar = async () => { if (salvarJa) { const f = salvarJa; salvarJa = null; clearTimeout(espera); await f(); } };
document.addEventListener('input', (ev) => {
  const e = ev.target;
  if (E.aoDigitar(e, S, { salvarV, depois: (f) => { clearTimeout(espera); salvarJa = f; espera = setTimeout(() => { salvarJa = null; f(); }, 250); } })) return;
  if (e.id === 'tecnico') { S.tecnico = e.value; db.setConfig('tecnico', e.value); }
  if (e.dataset.v) {
    const c = e.dataset.v.split('.'), k = c.pop(), o = c.reduce((x, y) => (x[y] ||= {}), S.v); if (k === 'data' && !e.value) return;
    o[k] = k === 'areaDeclarada' ? Number(e.value.replace(/\.(?=\d{3})/g, '').replace(',', '.')) || null : e.value;
    const s = $('.salvo'); if (s) s.textContent = 'Salvando…'; clearTimeout(espera); salvarJa = salvarV; espera = setTimeout(() => { salvarJa = null; salvarV(); }, 250); const p = $('#porte'); if (p) p.innerHTML = htmlPorte(porte());
  }
  if (['txt', 'outro', 'dt'].includes(e.id)) { clearTimeout(espera); espera = setTimeout(lerCampo, 400); }
  if (e.id === 'num') { $('#erro').textContent = ''; clearTimeout(esperaNum); esperaNum = setTimeout(lerCampo, 500); }
});
// ao trocar de app ou bloquear a tela, grava o que ainda está no campo
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.v) { descarregar(); if ($('[data-v]')) { clearTimeout(espera); salvarV(); } else lerCampo(); } });
addEventListener('hashchange', render); addEventListener('online', () => { if (S.v && !document.body.classList.contains('desenhando')) atualizaRede(); }); addEventListener('offline', () => atualizaRede());
function atualizaRede() { const s = $('.topo .tit span'); if (s) s.innerHTML = s.innerHTML.replace(/(com|sem) internet/, navigator.onLine ? 'com internet' : 'sem internet'); }

async function prepararOffline() {
  if (!('serviceWorker' in navigator)) { S.pronto = false; return; }
  const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
  const conferir = (w) => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = (e) => ok(e.data); w.postMessage('conferir', [c.port2]); setTimeout(() => ok(false), 60000); });
  S.pronto = await conferir(reg.active);
  // Ao abrir, aplica a versão nova na hora; durante o uso, avisa em qualquer tela. As vistorias ficam no banco local.
  const nova = () => { if (!reg.waiting || !navigator.serviceWorker.controller) return; S.novaVersao = reg.waiting; if (performance.now() < 20000 && !document.body.classList.contains('desenhando') && !document.activeElement?.matches('input,textarea')) A['atualizar-app'](); else { const f = $('#nova'); f.hidden = false; f.innerHTML = '<button data-a="atualizar-app">Nova versão disponível. Toque para atualizar</button>'; } };
  nova(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', nova));
  let tinha = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && S.novaVersao) location.reload(); tinha = true; });
  if (!S.v) render();
}
(async () => {
  try {
    [S.medidas, S.risco, S.regras, S.mf] = await Promise.all([fetch('data/plano.json').then((r) => r.json()), fetch('data/risco.json').then((r) => r.json()), fetch('data/regras.json').then((r) => r.json()), fetch('data/modulos-fiscais.json').then((r) => r.json()).then((x) => x.municipios)]);
    S.tecnico = (await db.config('tecnico')) || ''; S.precos = (await db.config('precos')) || {}; S.validacao = (await db.config('validacao')) || null; const t = await db.config('trilhaAtiva');
    S.aberto = true; await render(); if (t && (await db.vistoria(t))) { await iniciarTrilha(t); ligarGPS(eventoGPS); toast('A gravação da trilha foi retomada.'); }
    prepararOffline().catch(() => { S.pronto = false; if (!S.v) render(); });
  } catch (e) { console.error(e); app.innerHTML = `<p class="carregando">Não foi possível abrir o app: ${esc(e.message)}</p>`; }
})();
