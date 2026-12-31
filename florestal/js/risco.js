// Telas do diagnóstico: mapa de risco, "Por quê?" e conformidade. As contas ficam em motor.js.
import * as D from './motor.js';
import * as M from './mapa.js';
import * as C from './catalogo.js';
import * as G from './geo.js';
import { $, esc, num, metros, dataBR, folha, ic } from './ui.js';

export const COR = { Baixo: '#1E8E4E', Moderado: '#E9A100', Alto: '#E8590C', 'Crítico': '#A50E0E', [D.NV]: '#6B7078' };
const selo = (n, x = '') => `<span class="nivel" style="--n:${COR[n]}">${n}${x}</span>`;
const NOMECEN = { hoje: 'Hoje', seca: 'Pior da seca' };
const calcular = ({ S }) => D.diagnosticar(S.v, S.itens, S.risco, S.cen);
const faixaTxt = (t) => (t.nivel !== D.NV ? '' : t.min === t.max ? `Pelo que já se sabe, no mínimo ${t.min}` : `Pelo que já se sabe, entre ${t.min} e ${t.max}`);
const barra = (n, t, a, b, B) => `<div class="barra"><span>${t}</span><div><i style="left:${a}%;width:${Math.max(2, b - a)}%;background:${a === b ? COR[D.classe(b, B)] : COR[D.NV]}" class="${a === b ? 'cheia' : ''}"></i></div><b>${Math.round(a) === Math.round(b) ? `${num(b)} · ${D.classe(b, B)}` : `${num(a)} a ${num(b)}`}</b></div>`.replace(/left:[\d.]+%;width:[\d.]+%(;background:[^"]+" class="cheia")/, `left:0;width:${b}%$1`);
const barras = (t, B) => barra('I', 'Começar ou entrar fogo', t.a.I, t.b.I, B) + barra('P', 'Espalhar', t.a.P, t.b.P, B) + barra('C', 'O que se perde', t.a.C, t.b.C, B);
const aviso = (S) => (S.risco.status === 'VALIDADA' ? '' : '<p class="alerta-validar"><b>Uso interno.</b> Pesos e regras ainda não foram validados por especialista. Não entregue este resultado ao cliente.</p>');
const lista = (l, max = 6) => `<ul>${l.slice(0, max).map((x) => `<li>${esc(x)}</li>`).join('')}${l.length > max ? `<li>e mais ${l.length - max}</li>` : ''}</ul>`;

export async function telaRisco(x) {
  if (!x.naTela('risco')) return; const { S, app, topo, abas, linhaTopo, rota, porte, normas } = x, d = calcular(x), B = S.risco, p = porte();
  const cf = D.confianca(S.v, S.itens, B, normas().length, d.cobertura), con = p && D.conformidade(S.v, S.itens, S.regras, p.id), destaque = (t, r) => (t ? `<button class="cartao" data-a="por-que" data-i="${t.item.id}"><span>${r}</span><b>${esc(C.tituloItem(t.item))}</b>${selo(t.nivel)}<span class="mudo">${faixaTxt(t)}</span></button>` : '');
  app.innerHTML = `${topo('Risco', linhaTopo(), '#/')}<div id="mapa-risco"></div><section class="corpo">${aviso(S)}
  <div class="seg cen" role="group" aria-label="Cenário">${Object.entries(NOMECEN).map(([k, t]) => `<button data-a="cenario" data-k="${k}" class="${S.cen === k ? 'on' : ''}" aria-pressed="${S.cen === k}">${t}</button>`).join('')}</div>
  <p class="mudo">${S.cen === 'seca' ? 'Como a fazenda fica com a vegetação no ponto mais seco do ano, mantendo altura e quantidade vistas na visita.' : `Com a vegetação como estava na visita de ${dataBR(S.v.data)}.`}</p>
  <div class="leg">${[...D.NIVEIS, D.NV].map((n) => `<span><i style="background:${COR[n]}"></i>${n}</span>`).join('')}</div>
  ${d.talhoes.length ? `<h2>Onde está o pior</h2>${destaque(d.piorPessoas, 'Pior talhão com pessoas')}${d.pior !== d.piorPessoas ? destaque(d.pior, 'Pior talhão da fazenda') : ''}${d.piorPessoas ? '' : '<p class="mudo">Nenhum local com pessoas registrado perto dos talhões.</p>'}
  <h2>Área por nível</h2><div class="dist" role="img" aria-label="${Object.entries(d.distribuicao).filter(([, v]) => v > 0.05).map(([n, v]) => `${n}: ${num(v, 1)} hectares`).join(', ')}">${Object.entries(d.distribuicao).filter(([, v]) => v > 0.05).map(([n, v]) => `<i style="flex:${v};background:${COR[n]}"></i>`).join('')}</div>
  <ul class="dist-l">${Object.entries(d.distribuicao).filter(([, v]) => v > 0.05).map(([n, v]) => `<li><i style="background:${COR[n]}"></i>${n}: <b>${num(v, 1)} ha</b>${d.areaTotal ? ` (${num((v / d.areaTotal) * 100)}%)` : ''}</li>`).join('')}</ul>${d.semTalhao > d.areaTotal * 0.05 ? `<p class="atencao">${num(d.semTalhao, 1)} ha ainda sem talhão registrado.</p>` : ''}
  <h2>Talhões <small>${d.talhoes.length}</small></h2>${d.talhoes.map((t) => `<button class="cartao" data-a="por-que" data-i="${t.item.id}"><b>${esc(C.tituloItem(t.item))} <small class="mudo">${num(t.area, 1)} ha</small></b>${selo(t.nivel)}<span class="mudo">${faixaTxt(t)}</span>${barras(t, B)}<span class="link">Por quê?</span></button>`).join('')}` : `<p class="estado">Registre os talhões no mapa para calcular o risco.</p><button class="btn prim largo" data-a="novo-item" data-k="talhao">Registrar talhão</button>`}
  ${d.trechos.length ? `<h2>Divisa</h2>${d.trechos.map((t) => `<button class="cartao" data-a="por-que-trecho" data-i="${t.item.id}"><b>${esc(C.tituloItem(t.item))} <small class="mudo">${metros(G.comprimento(t.item.geom.coordinates))}</small></b><span>Fogo que entra ${selo(t.entra)}</span><span>Fogo que sai ${selo(t.sai)}</span><span class="link">Por quê?</span></button>`).join('')}` : ''}
  <h2>Capacidade de resposta</h2><div class="cartao"><b>${num(d.R)} de 100</b><span>Equipamentos: ${NIV[d.resposta.recursos]} · Água: ${NIV[d.resposta.agua]} · Pessoas: ${NIV[d.resposta.pessoas]} · Socorro: ${d.resposta.falta.includes('tempo de chegada dos bombeiros') ? 'não informado' : NIV[d.resposta.tempo]}</span><span class="mudo">Só conta equipamento aprovado no teste. A partir de ${B.resposta.minimoParaReduzir}, reduz um nível, nunca de Crítico.${d.resposta.falta.length ? ` Sem informação, conta como zero: ${d.resposta.falta.join(', ')}.` : ''}</span></div>
  <h2>Conformidade</h2>${con ? `<button class="cartao" data-a="ir" data-h="${rota('conformidade')}"><b>${con.conta.vermelho ? `${con.conta.vermelho} exigência${con.conta.vermelho > 1 ? 's' : ''} não atendida${con.conta.vermelho > 1 ? 's' : ''}` : 'Nenhuma exigência marcada como não atendida'}</b><span>${con.conta.verde} atendidas · ${con.conta.amarelo} para conferir · ${con.conta.cinza} não verificadas</span><span class="link">Ver itens</span></button>` : '<p class="mudo">Informe o município e a área no cadastro.</p>'}
  <h2>Confiança do diagnóstico</h2><div class="cartao"><b>${cf.total}% · ${cf.final && !d.incompleto ? 'dados suficientes' : 'preliminar'}</b><span>Respostas: ${num(cf.completude * 100)}% · Visita há ${cf.dias} dia${cf.dias === 1 ? '' : 's'} · Com GPS ou foto: ${num(cf.evidencia * 100)}%</span>${d.incompleto ? '<span class="mudo">Fica preliminar enquanto houver área ou talhão não verificado.</span>' : ''}</div>
  <p class="aviso">Estimativa preventiva. Risco baixo não é ausência de risco. Não prevê hora de chegada do fogo e não orienta combate. Emergência: <b>193</b>.</p></section>${abas('risco')}`;
  const T = new Map(d.talhoes.map((t) => [t.item.id, t])), R = new Map(d.trechos.map((t) => [t.item.id, t]));
  await M.abrirMapa($('#mapa-risco'), S.v, S.itens.filter((i) => T.has(i.id) || R.has(i.id)), { aoTocarItem: (id) => (T.has(id) ? folhaTalhao(x, id) : folhaTrecho(x, id)), risco: (i) => { const n = (T.get(i.id) || R.get(i.id)).nivel; return { cor: COR[n], nv: n === D.NV, rotulo: `${i.numero} · ${n}` }; } });
}
const NIV = { nenhum: 'não há', parcial: 'parcial', adequado: 'adequado' };
const opNome = (k, v) => C.TIPOS.talhao.perguntas.find((p) => p.id === k)?.opcoes?.find((o) => o.id === v)?.nome || '—';
const vegTxt = (v) => (v ? `<table><tbody>${[['Quantidade', 'carga'], ['Altura', 'altura'], ['No chão', 'continuidade'], ['Até as copas', 'vertical'], ['Secura', 'secura'], ['Inclinação', 'declive'], ['Vento', 'vento']].map(([n, k]) => `<tr><td>${n}</td><td>${esc(opNome(k, v[k]))}</td></tr>`).join('')}</tbody></table>` : '<p>Sem vegetação que propague fogo.</p>');

export function folhaTalhao(x, id) {
  const { S } = x, B = S.risco, d = calcular(x), t = d.talhoes.find((y) => y.item.id === id); if (!t) return; const b = t.b, nv = t.nivel === D.NV, k = (v) => D.classe(v, B);
  folha(C.tituloItem(t.item), `<p>${selo(t.nivel)} <span class="mudo">${NOMECEN[S.cen]}</span></p>${nv ? `<p><b>${faixaTxt(t)}.</b></p>` : ''}
  ${t.falta.length ? `<div class="cartao"><b>Falta saber</b>${lista(t.falta)}${nv ? '' : '<p class="mudo">O nível não muda com essas respostas, mas elas melhoram o plano.</p>'}<button class="btn largo" data-a="ir" data-h="${x.rota('pendencias')}">Ver pendências</button></div>` : ''}
  ${t.pesa.length ? `<h3>O que mais pesa aqui</h3><ol>${t.pesa.map((p) => `<li><b>${esc(p.nome)}</b>${p.vida ? ' · <span class="vida">risco à vida</span>' : ''}${p.desce ? ` · sem isso, o nível seria ${p.nivel}` : ''}</li>`).join('')}</ol>` : ''}
  ${b.gatilhos.length && !nv ? `<h3>Situações de atenção</h3>${b.gatilhos.map((g) => { const y = B.gatilhos.find((z) => z.id === g); return `<p class="gat">${esc(y.titulo)}. <b>Nível mínimo: ${y.nivelMinimo}.</b></p>`; }).join('')}` : ''}
  <h3>As três notas</h3>${barras(t, B)}
  ${nv ? '' : `<details class="cartao"><summary><b>Como chegou a ${t.nivel}</b></summary>${t.falta.length ? '<p class="mudo">Conta feita com o pior caso do que falta saber.</p>' : ''}
  <p><b>1. Perigo.</b> Começar fogo ${k(b.I)} × espalhar ${k(b.P)} = <b>${b.perigo}</b>.</p><p><b>2. Risco.</b> Perigo ${b.perigo} × perda ${k(b.C)} = <b>${b.base}</b>.</p>
  <p><b>3. Resposta.</b> ${num(b.R)} de 100: ${b.reduzido ? 'reduziu um nível.' : 'não reduziu o nível.'}</p>${b.gatilhos.length ? `<p><b>4. Situações de atenção</b> elevam para no mínimo ${b.gatilhos.map((g) => B.gatilhos.find((z) => z.id === g).nivelMinimo).reduce(D.pior)}.</p>` : ''}<p><b>Resultado: ${t.nivel}.</b></p></details>
  <details class="cartao"><summary><b>Dados usados</b></summary><h3>Vegetação</h3>${vegTxt(t.entrada.veg)}<h3>Início de fogo</h3>${esc(C.valorTexto(C.TIPOS.talhao.perguntas.find((p) => p.id === 'fontes'), t.item.dados))}<h3>Divisa ligada a este talhão</h3>${t.trechos.length ? lista(t.trechos.map((y) => C.tituloItem(y)), 20) : '<p>Nenhum trecho encosta neste talhão.</p>'}<h3>O que se perde (até ${B.campo.vinculoMetros.bem} m)</h3>${lista(t.entrada.bens.map((y) => `${y.nome}: ${{ protegido: 'protegido', parcial: 'parcial', exposto: 'exposto' }[y.exposicao]}`), 20)}</details>`}
  <p class="mudo">Natureza: estimativa de modelo. Pesos ${esc(B.versao)}, ${B.status.toLowerCase()}.</p><button class="btn largo" data-a="ir" data-h="#/v/${S.v.id}/item/${id}">Abrir o registro</button>`);
}
export function folhaTrecho(x, id) {
  const { S } = x, t = calcular(x).trechos.find((y) => y.item.id === id); if (!t) return; const e = t.det, d = t.item.dados;
  const lado = (n, s, nivel) => `<div class="cartao"><b>${n}</b> ${selo(nivel)}${nivel === D.NV ? '' : `<p>Chance de começar: ${num(s.i)}. Força da vegetação de origem: ${s.direto ? 'não se aplica, a faísca cai direto na borda' : num(s.p)}. Depois do aceiro, passam ${num(s.passagem)} de 100.</p>`}</div>`;
  folha(C.tituloItem(t.item), `<p class="mudo">${NOMECEN[S.cen]}</p>${lado('Fogo que entra', e.entra, t.entra)}${lado('Fogo que sai', e.sai, t.sai)}${t.falta.length ? `<div class="cartao"><b>Falta saber</b>${lista(t.falta)}</div>` : ''}
  <div class="cartao"><b>Aceiro</b><p>${d['aceiro.existe'] === 'sim' ? (t.falta.some((f) => /aceiro/.test(f)) ? 'Existe, com dados incompletos.' : `Largura mínima de ${num(d['aceiro.larguraMinima'], 1)} m. Segura cerca de ${num(e.eficacia * 100)}% neste modelo. Nenhum aceiro passa de 80%, porque fagulhas podem pular.`) : d['aceiro.existe'] === 'nao' ? 'Não existe neste trecho.' : 'Não verificado.'}</p>${d.erosao && d.erosao !== 'nao' ? '<p class="atencao">Há erosão no local. Antes de abrir ou alargar aceiro, avaliar roçada ou outra faixa que não exponha o solo.</p>' : ''}</div>
  <p class="mudo">Largura exigida por norma é verificada à parte. Natureza: estimativa de modelo.</p><button class="btn largo" data-a="ir" data-h="#/v/${S.v.id}/item/${id}">Abrir o registro</button>`);
}

const ST = { vermelho: ['Exigência não atendida', '#D8231B'], amarelo: ['Conferir', '#8A5A00'], cinza: ['Não verificado', '#5F636C'], azul: ['Recomendação', '#1E6FD9'], verde: ['Atendida', '#17703D'] };
export function telaConformidade(x) {
  if (!x.naTela('conformidade')) return; const { S, app, topo, linhaTopo, rota, porte } = x, p = porte(), c = p && D.conformidade(S.v, S.itens, S.regras, p.id);
  app.innerHTML = `${topo('Conformidade', linhaTopo(), rota('risco'))}<section class="corpo">${aviso(S)}${!c ? '<p class="info">Informe o município e a área no cadastro.</p>' : `<p class="info"><b>${p.nome} propriedade</b> · ${num(p.mf, 1)} módulos fiscais. Prazo de adequação da Resolução COMIF nº 3/2025: <b>${dataBR(S.regras.porte.prazoAdequacao)}</b>${c.dias > 0 ? `, faltam ${num(c.dias)} dias` : ', já vencido'}.</p><p class="mudo">Baseado no que foi respondido e visto na visita. Não substitui análise do órgão ambiental.</p>
  ${Object.entries(ST).map(([k, [t, cor]]) => { const l = c.lista.filter((y) => y.status === k); return l.length ? `<h2><i class="bol" style="background:${cor}"></i>${t} <small>${l.length}</small></h2>${l.map((y) => `<div class="cartao conf" style="--n:${cor}"><b>${esc(y.regra.titulo)}</b><span>${y.obrigatoria === true ? 'Exigência legal' : y.obrigatoria === null ? 'Pode ser exigência: falta responder "Sobre a fazenda"' : y.regra.fonte === 'TEC' ? 'Recomendação técnica' : 'Recomendada, não obrigatória neste caso'} · ${esc(S.regras.fontes.find((f) => f.id === y.regra.fonte).sigla)}${y.regra.item ? ', ' + esc(y.regra.item) : ''}</span>${y.alerta ? `<span class="atencao">Respondido "Sim", mas: ${esc(y.alerta)}</span>` : ''}<span class="mudo">${esc(y.regra.explicacao)}</span></div>`).join('')}` : ''; }).join('')}
  <button class="btn largo" data-a="ir" data-h="${rota('normas')}">Rever respostas</button>`}</section>`;
}
