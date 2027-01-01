// Telas do plano de ação, preços, validação e documentos.
import { db, uid, comprimirImagem } from './db.js';
import * as D from './motor.js';
import * as PL from './plano.js';
import * as PDF from './pdf.js';
import * as C from './catalogo.js';
import { entregar, nomeArquivo } from './exportar.js';
import { COR } from './risco.js';
import { $, esc, num, dataBR, folha, fecharFolha, toast, ic } from './ui.js';

const selo = (n) => `<span class="nivel" style="--n:${COR[n]}">${n}</span>`, hojeISO = () => new Date().toLocaleDateString('sv');
export const validado = (S) => { const x = S.validacao; return x && x.risco === S.risco.versao && x.regras === S.regras.versao && x.plano === S.medidas.versao ? x : null; };
const SIT = { pendente: 'Pendente', andamento: 'Em andamento', feita: 'Feita' };

// Junta ações calculadas, escolhas do técnico e ações escritas à mão.
export function montar({ S, porte }) {
  const v = S.v, p = (v.plano ||= { reg: {}, extras: [], equipe: 5, pacote: 'essencial' }), g = PL.gerarAcoes(v, S.itens, S.risco, S.regras, S.medidas, porte()?.id, p); PL.efeitos(v, S.itens, S.risco, g.acoes, g.base);
  const todas = [...g.acoes, ...p.extras.map((e) => ({ regras: [], itens: [], efeito: [], vida: false, problema: '', aviso: '', obrigatoria: false, base: 'Opinião do técnico', queda: 0, descem: 0, extra: true, ...e }))];
  for (const a of todas) { const r = p.reg[a.id] || {}; a.prioF = r.prio || a.prio; a.prazo = r.prazo || PL.prazo(a.prioF, new Date(), a.limite); a.fora = r.fora === true; a.sit = r.sit || 'pendente'; }
  const ord = PL.ordenar(todas, p.reg, S.precos), sel = ord.filter((a) => !a.fora); return { ...g, todas: ord, sel, depois: PL.simular(v, S.itens, S.risco, sel), p };
}
const nivelTxt = (p) => (p ? `${selo(p.t.nivel)}${p.t.nivel === D.NV ? `<small>entre ${p.t.min} e ${p.t.max}</small>` : p.podeChegar ? `<small>até ${p.podeChegar} onde faltam dados</small>` : ''}` : '<small>sem talhões</small>');
function total(S, m) { let min = 0, max = 0, orc = 0; for (const a of m.sel) { const c = PL.custo(a, m.p.reg[a.id], S.precos); if (c?.max !== undefined) { min += c.min; max += c.max; if (c.falta?.length) orc++; } else if (c) orc++; } return { min, max, orc }; }

export function telaPlano(x) {
  if (!x.naTela('plano')) return; x.marcarVisto(); const { S, app, topo, linhaTopo, rota } = x, m = montar(x), hoje = D.diagnosticar(S.v, S.itens, S.risco, 'hoje'), c = total(S, m), hj = hojeISO(), feitas = m.sel.filter((a) => a.sit === 'feita').length;
  app.innerHTML = `${topo('Plano de ação', linhaTopo(), rota('risco'))}<section class="corpo">${x.avisoUso()}
  <div class="tres">${[['Hoje', hoje], ['Pior da seca', m.base], ['Depois do plano', m.depois]].map(([n, d]) => `<div><span>${n}</span>${nivelTxt(PL.piorTalhao(d))}</div>`).join('')}</div><p class="mudo">Pior talhão em cada cenário. "Depois" supõe as ações marcadas feitas e mantidas, na seca. O que depende do vizinho não é somado.</p>
  ${m.depois.talhoes.length > 1 ? `<details class="cartao"><summary><b>Ver por talhão</b></summary><table><tbody>${m.base.talhoes.map((t) => { const d = m.depois.talhoes.find((z) => z.item.id === t.item.id), n = (z) => (z.nivel === D.NV ? 'Não verif.' : z.nivel); return `<tr><td>${esc(C.tituloItem(t.item))}</td><td>${n(t)} → <b>${n(d)}</b></td></tr>`; }).join('')}</tbody></table></details>` : ''}
  <p class="info"><b>${m.sel.length} ações</b> · ${feitas} feitas<br>Custo estimado: <b>${c.max ? `${PDF.reais(c.min)} a ${PDF.reais(c.max)}` : 'a orçar'}</b>${c.orc && c.max ? `, mais ${c.orc} a orçar` : ''}</p>
  <div class="linha"><button class="btn" data-a="ir" data-h="${rota('precos')}">Preços</button><button class="btn" data-a="ir" data-h="${rota('documentos')}">Documentos</button></div>
  <h2>Equipe e pacote de equipamentos</h2><div class="cartao"><label class="campo">Pessoas na equipe de primeira resposta<input id="equipe" inputmode="numeric" value="${m.p.equipe}" /></label><div class="seg">${[['essencial', 'Essencial'], ['recomendado', 'Recomendado'], ['avancado', 'Avançado']].map(([k, n]) => `<button data-a="pacote" data-k="${k}" class="${m.p.pacote === k ? 'on' : ''}" aria-pressed="${m.p.pacote === k}">${n}</button>`).join('')}</div></div>
  ${Object.entries(PL.PRIOS).map(([k, n]) => { const l = m.todas.filter((a) => a.prioF === k); return l.length ? `<h2>${n} <small>${l.filter((a) => !a.fora).length}</small></h2>${l.map((a) => cartao(S, m, a, hj)).join('')}` : ''; }).join('')}
  <button class="btn largo" data-a="acao-nova">${ic('adicionar')} Acrescentar ação</button>
  <p class="aviso">Ações marcadas como "exigência legal" vêm da norma; as demais são recomendação técnica. O efeito é estimativa do modelo.</p></section>`;
}
const ativo = (a) => (a.vida > 1 ? 'Indispensável para proteger pessoas' : a.efeito.length ? (a.descem ? `Baixa o nível de ${a.descem} talhão${a.descem > 1 ? 'ões' : ''}` : a.queda > 0.05 ? 'Reduz o risco' : 'Efeito pequeno no cálculo') : 'Efeito não calculado');
const cartao = (S, m, a, hj) => `<div class="cartao acao ${a.fora ? 'fora' : ''} ${a.sit === 'feita' ? 'feita' : ''}"><label class="incluir"><input type="checkbox" data-a="acao-incluir" data-i="${esc(a.id)}" ${a.fora ? '' : 'checked'} aria-label="Incluir no plano: ${esc(a.titulo)}" /></label><button class="limpo" data-a="acao" data-i="${esc(a.id)}"><b>${esc(a.titulo)}</b><span>${esc(a.local)}</span><span>${a.vida ? '<em class="tagv">risco à vida</em> ' : ''}${a.obrigatoria ? '<em class="tago">exigência legal</em> ' : ''}<span class="mudo">${ativo(a)}</span></span><span class="${a.sit !== 'feita' && a.prazo < hj ? 'atencao' : 'mudo'}">${SIT[a.sit]} · até ${dataBR(a.prazo)} · ${PDF.faixaCusto(PL.custo(a, m.p.reg[a.id], S.precos))}</span></button></div>`;

export async function folhaAcao(x, id) {
  const { S } = x, m = montar(x), a = m.todas.find((y) => y.id === id); if (!a) return; const r = m.p.reg[id] || {}, c = PL.custo(a, r, S.precos), nm = (k) => S.medidas.precos.find((p) => p.id === k), fot = [...(r.fotos || [])];
  folha(a.titulo, `<p class="mudo">${esc(a.local)}</p>${a.extra ? `<label class="campo">Ação<input data-ac="titulo" data-i="${id}" value="${esc(a.titulo)}" /></label><label class="campo">O que fazer<textarea rows="3" data-ac="medida" data-i="${id}">${esc(a.medida)}</textarea></label>` : `<p><b>Problema.</b> ${esc(a.problema)}</p><p><b>O que fazer.</b> ${esc(a.medida)}</p>`}${a.aviso ? `<p class="gat">${esc(a.aviso)}</p>` : ''}<p class="mudo">Base: ${esc(a.base)}. ${ativo(a)}.</p>
  ${a.itens.length ? `<table><tbody>${a.itens.map((i) => `<tr><td>${esc(nm(i.chave).nome)}${i.espec ? `<br><small class="mudo">${esc(i.espec)}</small>` : ''}</td><td>${num(i.qtd, i.qtd % 1 ? 1 : 0)} ${nm(i.chave).un}</td></tr>`).join('')}</tbody></table>` : ''}
  <p>Custo: <b>${PDF.faixaCusto(c)}</b>${c?.falta?.length ? ` <button class="link" data-a="ir" data-h="${x.rota('precos')}">Informar preços</button>` : ''}</p>
  <div class="linha"><label class="campo">Custo mínimo (R$)<input inputmode="decimal" data-ac="custoMin" data-i="${id}" value="${r.custoMin ?? ''}" /></label><label class="campo">Custo máximo (R$)<input inputmode="decimal" data-ac="custoMax" data-i="${id}" value="${r.custoMax ?? ''}" /></label></div><p class="mudo">Preencha só se quiser trocar o cálculo por um valor seu.</p>
  <label class="campo">Responsável<input data-ac="resp" data-i="${id}" value="${esc(r.resp || '')}" /></label><label class="campo">Prazo<input type="date" data-ac="prazo" data-i="${id}" value="${a.prazo}" /></label>
  <p><b>Prioridade</b></p><div class="ops duas">${Object.entries(PL.PRIOS).map(([k, n]) => `<button class="op ${a.prioF === k ? 'on' : ''}" data-a="acao-prio" data-i="${id}" data-k="${k}"><b>${n}</b></button>`).join('')}</div>
  <p style="margin-top:14px"><b>Situação</b></p><div class="seg">${Object.entries(SIT).map(([k, n]) => `<button class="${a.sit === k ? 'on' : ''}" data-a="acao-sit" data-i="${id}" data-k="${k}">${n}</button>`).join('')}</div>${a.sit === 'feita' ? '<p class="mudo">Atualize também o registro da vistoria, para o risco de hoje refletir a melhoria.</p>' : ''}
  <p style="margin-top:14px"><b>Fotos do depois</b></p><div class="fotos" id="fotos-acao"></div><button class="btn largo" data-a="acao-foto" data-i="${id}">${ic('camera')} Acrescentar foto</button>
  ${a.alvo ? `<button class="btn largo" data-a="ir" data-h="#/v/${S.v.id}/item/${a.alvo}">Abrir o registro</button>` : ''}${a.extra ? `<button class="btn perigo largo" data-a="acao-excluir" data-i="${id}">${ic('lixo')} Excluir ação</button>` : ''}<button class="btn prim largo" data-a="acao-ok">Concluir</button>`);
  const cx = $('#fotos-acao'); for (const f of fot) { const b = await db.foto(f); if (b && cx?.isConnected) { const u = URL.createObjectURL(b.blob); cx.insertAdjacentHTML('beforeend', `<figure><img src="${u}" alt="Depois" /></figure>`); } }
}

export function telaPrecos(x) {
  if (!x.naTela('precos')) return; const { S, app, topo, linhaTopo, rota } = x;
  app.innerHTML = `${topo('Preços', linhaTopo(), rota('plano'))}<section class="corpo"><p class="info">Informe os preços da sua região. Eles ficam neste aparelho e valem para todas as vistorias. O app não traz valores prontos.</p>${S.medidas.precos.map((p) => { const r = S.precos[p.id] || {}; return `<div class="cartao"><b>${esc(p.nome)}</b><span class="mudo">por ${p.un}</span><div class="linha">${[['min', 'Custo mín.'], ['max', 'Custo máx.'], ...(p.oferta ? [['venda', 'Seu preço']] : [])].map(([k, n]) => `<label class="campo">${n}<input inputmode="decimal" data-preco="${p.id}" data-k="${k}" value="${r[k] ?? ''}" /></label>`).join('')}</div></div>`; }).join('')}<p class="mudo">"Seu preço" é o valor da Fire Command e entra só na proposta.</p></section>`;
}

const linhasProposta = (S, m) => { const p = (S.v.proposta ||= { itens: {}, validade: 15, obs: '' }), q = {}; for (const a of m.sel) for (const i of a.itens) { const k = S.medidas.precos.find((z) => z.id === i.chave); if (k.oferta) { (q[k.id] ||= { k, qtd: 0, espec: i.espec }).qtd += i.qtd; } } return Object.values(q).map(({ k, qtd, espec }) => { const r = p.itens[k.id] || {}; return { id: k.id, desc: k.nome + (espec ? `. ${espec}` : ''), un: k.un, qtd: r.qtd ?? qtd, preco: r.preco ?? S.precos[k.id]?.venda ?? null, incluir: r.incluir !== false }; }); };
const EM = [['acesso', 'Como chegar (estrada, km, referência)'], ['coordenador', 'Quem coordena'], ['chama', 'Quem liga 193 e recebe os bombeiros'], ['retira', 'Quem retira e conta as pessoas'], ['animais', 'Quem cuida dos animais'], ['energia', 'Quem desliga energia e gás']];
export function telaDocumentos(x) {
  if (!x.naTela('documentos')) return; const { S, app, topo, linhaTopo, rota } = x, v = S.v, m = montar(x), val = validado(S), rt = v.rt || {}, e = (v.emergencia ||= {}), l = linhasProposta(S, m), ct = (e.contatos ||= []); while (ct.length < 4) ct.push({ papel: '', nome: '', tel: '' }); const fe = EM.filter(([k]) => !e[k]).length;
  app.innerHTML = `${topo('Documentos', linhaTopo(), rota('plano'))}<section class="corpo">${x.avisoUso()}
  <h2>1. Relatório</h2><p class="mudo">${val ? `Pesos e regras validados por ${esc(val.nome)}, ${esc(val.registro)}, em ${dataBR(val.em)}.` : 'Sem validação do especialista, o PDF sai com a marca "USO INTERNO".'}</p><button class="btn largo" data-a="ir" data-h="${rota('validacao')}">${val ? 'Ver validação' : 'Registrar validação do especialista'}</button>
  <details class="cartao" ${rt.nome ? 'open' : ''}><summary><b>Responsável técnico (para laudo)</b></summary><p class="mudo">Só com validação, nome, registro e ART/TRT o documento se chama "Laudo técnico". Sem isso, é "Relatório de diagnóstico preventivo".</p>${[['nome', 'Nome'], ['titulo', 'Formação'], ['registro', 'Registro profissional'], ['art', 'Número da ART ou TRT']].map(([k, n]) => `<label class="campo">${n}<input data-v="rt.${k}" value="${esc(rt[k] || '')}" /></label>`).join('')}</details>
  <button class="btn prim largo" data-a="pdf" data-k="relatorio">Gerar relatório em PDF</button>
  <h2>2. Plano de emergência</h2><p class="mudo">Uma página, para imprimir e plastificar. Pode ser entregue já: não depende dos pesos.</p><details class="cartao" ${fe ? 'open' : ''}><summary><b>Dados do plano${fe ? ` · faltam ${fe}` : ''}</b></summary>${EM.map(([k, n]) => `<label class="campo">${n} ${x.OB}<input data-v="emergencia.${k}" value="${esc(e[k] || '')}" /></label>`).join('')}<label class="campo">Coordenada da entrada (se diferente do mapa)<input data-v="emergencia.coordEntrada" value="${esc(e.coordEntrada || '')}" /></label><b>Contatos</b>${ct.map((c, i) => `<div class="linha contato">${[['papel', 'Função'], ['nome', 'Nome'], ['tel', 'Telefone']].map(([k, n]) => `<input data-v="emergencia.contatos.${i}.${k}" aria-label="${n} do contato ${i + 1}" placeholder="${n}" value="${esc(c[k] || '')}" ${k === 'tel' ? 'type="tel"' : ''} />`).join('')}</div>`).join('')}</details><button class="btn prim largo" data-a="pdf" data-k="emergencia">Gerar plano de emergência</button>
  <h2>3. Proposta comercial</h2><p class="mudo">Separada do diagnóstico. O documento avisa que o cliente pode comprar de qualquer fornecedor.</p>${l.length ? l.map((i) => `<div class="cartao"><label class="marcar sem"><input type="checkbox" data-a="prop-incluir" data-i="${i.id}" ${i.incluir ? 'checked' : ''} /><span><b>${esc(i.desc)}</b></span></label><div class="linha"><label class="campo">Quantidade (${i.un})<input inputmode="decimal" data-prop="${i.id}" data-k="qtd" value="${i.qtd}" /></label><label class="campo">Preço unitário (R$)<input inputmode="decimal" data-prop="${i.id}" data-k="preco" value="${i.preco ?? ''}" /></label></div></div>`).join('') : '<p class="mudo">O plano não tem itens de fornecimento.</p>'}<label class="campo">Observações<textarea rows="3" data-v="proposta.obs">${esc(v.proposta.obs)}</textarea></label><button class="btn prim largo" data-a="pdf" data-k="proposta" ${l.some((i) => i.incluir) ? '' : 'disabled'}>Gerar proposta em PDF</button></section>`;
}
export function telaValidacao(x) {
  if (!x.naTela('validacao')) return; const { S, app, topo, linhaTopo, rota } = x, a = S.validacao, val = validado(S);
  app.innerHTML = `${topo('Validação do especialista', linhaTopo(), rota('documentos'))}<section class="corpo">${val ? `<p class="estado ok">Validado por ${esc(val.nome)}, ${esc(val.registro)}, em ${dataBR(val.em)}.</p>` : a ? '<p class="estado">A validação anterior era de outra versão dos pesos ou regras. É preciso validar de novo.</p>' : ''}
  <p>Deve ser feita por profissional habilitado e com prática em incêndio florestal, depois de revisar:</p><ul><li>Pesos do risco: versão <b>${S.risco.versao}</b></li><li>Regras legais: versão <b>${S.regras.versao}</b></li><li>Medidas do plano: versão <b>${S.medidas.versao}</b></li></ul><p class="mudo">O nome sai no relatório como responsável pela validação. Registrar sem a revisão ter sido feita engana o cliente e o profissional citado.</p>
  <label class="campo">Nome do profissional ${x.OB}<input id="val-nome" /></label><label class="campo">Registro (ex.: CREA-SP e número) ${x.OB}<input id="val-reg" /></label><label class="marcar"><input type="checkbox" id="val-ok" /><span>O profissional acima revisou e aprovou as três versões listadas. ${x.OB}</span></label><button class="btn prim largo" data-a="validar" style="margin-top:14px">Registrar validação</button>${a ? '<button class="btn perigo largo" data-a="invalidar">Remover validação</button>' : ''}</section>`;
}

// ---------- ações dos botões ----------
export function acoes(ctx, { salvarV, gravar, escolher, confirmar, ir }) {
  const S = ctx().S, reg = (id) => ((S.v.plano.reg[id] ||= {})), abre = (i) => folhaAcao(ctx(), i);
  const refaz = (f) => { const y = scrollY; f(ctx()); scrollTo(0, y); };
  return {
    async 'acao-incluir'(e) { reg(e.dataset.i).fora = !e.checked; await salvarV(); refaz(telaPlano); }, acao: (e) => abre(e.dataset.i), 'acao-ok': () => { fecharFolha(); refaz(telaPlano); },
    async 'acao-prio'(e) { const r = reg(e.dataset.i); r.prio = e.dataset.k; delete r.prazo; await salvarV(); await abre(e.dataset.i); }, async 'acao-sit'(e) { const r = reg(e.dataset.i); r.sit = e.dataset.k; r.feitaEm = e.dataset.k === 'feita' ? hojeISO() : null; await salvarV(); await abre(e.dataset.i); },
    async 'acao-nova'() { const id = 'extra:' + uid(); montar(ctx()); S.v.plano.extras.push({ id, titulo: 'Nova ação', medida: '', local: 'Fazenda', prio: 'antes_da_seca' }); await salvarV(); await abre(id); },
    async 'acao-excluir'(e) { const id = e.dataset.i; S.v.plano.extras = S.v.plano.extras.filter((a) => a.id !== id); delete S.v.plano.reg[id]; await salvarV(); fecharFolha(); refaz(telaPlano); },
    async 'acao-foto'(e) { const id = e.dataset.i, f = await escolher('image/*', true); if (!f) return; const foto = { id: uid(), vistoriaId: S.v.id, itemId: 'acao:' + id, blob: await comprimirImagem(f), tiradaEm: new Date().toISOString(), c: null }; if (await gravar(() => db.salvarFoto(foto))) { (reg(id).fotos ||= []).push(foto.id); await salvarV(); await abre(id); } },
    async pacote(e) { S.v.plano.pacote = e.dataset.k; await salvarV(); refaz(telaPlano); },
    async 'prop-incluir'(e) { (S.v.proposta.itens[e.dataset.i] ||= {}).incluir = e.checked; await salvarV(); refaz(telaDocumentos); },
    async validar() { const nome = $('#val-nome').value.trim(), registro = $('#val-reg').value.trim(); if (!nome || !registro || !$('#val-ok').checked) return toast('Preencha nome, registro e confirme a revisão.', true); S.validacao = { nome, registro, em: hojeISO(), risco: S.risco.versao, regras: S.regras.versao, plano: S.medidas.versao, registradoPor: S.tecnico }; await db.setConfig('validacao', S.validacao); toast('Validação registrada.'); ir(ctx().rota('documentos')); },
    async invalidar() { if (!(await confirmar('Remover a validação?', 'Os relatórios voltam a sair com a marca "USO INTERNO".', 'Remover', true))) return; S.validacao = null; await db.setConfig('validacao', null); telaValidacao(ctx()); },
    async pdf(e) {
      const k = e.dataset.k, x = ctx(), v = S.v, m = montar(x); e.disabled = true; toast('Gerando o PDF…');
      try {
        await salvarV(); let doc, nome = k;
        if (k === 'relatorio') {
          const cf = D.confianca(v, S.itens, S.risco, x.normas().length, m.base.cobertura), r = await PDF.relatorio({ v, itens: S.itens, B: S.risco, regras: S.regras, porte: x.porte(), plano: m, sel: m.sel, depois: m.depois, conf: m.conf, confianca: cf, precos: S.precos, reg: m.p.reg, validacao: validado(S) }); doc = r.doc; nome = r.laudo ? 'laudo' : 'relatorio';
          // cópia do resultado, para saber depois o que foi entregue
          const f = (d) => d.talhoes.map((t) => ({ talhao: t.item.numero, nivel: t.nivel, min: t.min, max: t.max, I: +t.b.I.toFixed(1), P: +t.b.P.toFixed(1), C: +t.b.C.toFixed(1) })); (v.relatorios ||= []).push({ em: new Date().toISOString(), por: S.tecnico, laudo: r.laudo, versoes: { risco: S.risco.versao, regras: S.regras.versao, plano: S.medidas.versao }, validacao: validado(S), confianca: cf.total, seca: f(m.base), depois: f(m.depois), conformidade: m.conf?.conta || null, acoes: m.sel.map((a) => a.id) }); await salvarV();
        } else if (k === 'emergencia') doc = await PDF.emergencia({ v, itens: S.itens }); else doc = await PDF.proposta({ v, linhas: linhasProposta(S, m), validade: v.proposta.validade, obs: v.proposta.obs });
        await entregar(doc.output('blob'), nomeArquivo(v, 'pdf').replace('.pdf', `-${nome}.pdf`)); const fe = k === 'emergencia' ? EM.filter(([q]) => !v.emergencia?.[q]).length : 0; toast(fe ? `PDF pronto, mas faltam ${fe} dados: saíram como PREENCHER.` : 'PDF pronto.', fe > 0);
      } catch (er) { console.error(er); toast(`Não consegui gerar: ${er.message}`, true); } finally { e.disabled = false; }
    },
  };
}
const lerNum = (s) => { s = s.trim(); if (!s) return null; const n = Number(/,/.test(s) ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); return Number.isFinite(n) && n >= 0 ? n : undefined; };
// Campos digitados nas telas de entrega. Devolve true se tratou o campo.
export function aoDigitar(e, S, { salvarV, depois }) {
  const ok = (n) => { e.classList.toggle('invalido', n === undefined); return n !== undefined; };
  if (e.dataset.ac) { const k = e.dataset.ac, id = e.dataset.i, ex = S.v.plano.extras.find((a) => a.id === id), r = (S.v.plano.reg[id] ||= {}); if (k.startsWith('custo')) { const n = lerNum(e.value); if (ok(n)) r[k] = n; } else if (ex && ['titulo', 'medida'].includes(k)) ex[k] = e.value; else if (k !== 'prazo' || e.value) r[k] = e.value; depois(salvarV); return true; }
  if (e.dataset.preco) { const n = lerNum(e.value); if (ok(n)) { (S.precos[e.dataset.preco] ||= {})[e.dataset.k] = n; depois(() => db.setConfig('precos', S.precos)); } return true; }
  if (e.dataset.prop) { const n = lerNum(e.value); if (ok(n)) { (S.v.proposta.itens[e.dataset.prop] ||= {})[e.dataset.k] = n; depois(salvarV); } return true; }
  if (e.id === 'equipe') { const n = lerNum(e.value); if (ok(n && n <= 200 && Number.isInteger(n) ? n : undefined)) { S.v.plano.equipe = n; depois(salvarV); } return true; }
  return false;
}
