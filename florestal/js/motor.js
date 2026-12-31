// Motor de risco (docs/METODOLOGIA.md). Só calcula: não lê tela nem banco. Pesos em data/risco.json.
// Dado ausente nunca é chutado: o cálculo roda no melhor e no pior caso e mostra a faixa possível.
import * as G from './geo.js';
import * as C from './catalogo.js';

export const NIVEIS = ['Baixo', 'Moderado', 'Alto', 'Crítico'];
export const NV = 'Não verificado';
const ix = (n) => NIVEIS.indexOf(n), teto = (v) => Math.min(100, Math.max(0, v));
export const pior = (a, b) => (ix(a) >= ix(b) ? a : b);
export const classe = (v, B) => B.classes.find((c) => Math.round(v) <= c.ate).nivel;

// ---------- núcleo: as fórmulas da metodologia ----------
export function ignicao(fontes, secura, B, extra = 0) {
  const t = B.ignicao;
  return teto(100 * (1 - fontes.reduce((p, f) => p * (1 - t.forca[f.tipo] * t.controle[f.controle]), 1 - extra)) * t.receptividade[secura]);
}
export function propagacao(v, B) {
  if (!v) return 0; const p = B.propagacao;
  return teto(100 * (p.pesos.carga * p.carga[v.carga] + p.pesos.altura * p.altura[v.altura] + p.pesos.vertical * p.vertical[v.vertical]) * p.continuidade[v.continuidade] * p.secura[v.secura] * p.declive[v.declive] * p.vento[v.vento]);
}
export function eficaciaAceiro(a, alturaM, B) {
  if (!a || !(alturaM > 0)) return 0; const r = a.larguraMinima / alturaM;
  return B.aceiro.razaoLarguraAltura.find((x) => r <= x.ate + 0.0099).eficacia * B.aceiro.limpeza[a.limpeza] * B.aceiro.continuidade[a.continuidade];
}
const alto = (v) => !!v && ['quase_continua', 'continua'].includes(v.continuidade) && ['50_100cm', '1_2m', 'acima_2m'].includes(v.altura);
export function trecho(t, B) {
  const ef = eficaciaAceiro(t.aceiro, t.alturaM, B);
  const sentido = (o, d) => {
    // origem sem vegetação (estrada, rio): a faísca cai direto na borda do outro lado
    if (!o.veg) { const i = ignicao(o.fontes, d.veg?.secura || 'verde', B), p = propagacao(d.veg, B); return { i, p: 0, passagem: p * (1 - ef), pressao: d.veg ? i * (1 - ef) : 0, direto: true }; }
    const i = ignicao(o.fontes, o.veg.secura, B), p = propagacao(o.veg, B); return { i, p, passagem: p * (1 - ef), pressao: (i / 100) * p * (1 - ef) };
  };
  const entra = sentido(t.vizinho, t.dentro), sai = sentido(t.dentro, t.vizinho);
  const perigo = (x) => B.matrizPerigo[classe(x.i, B)][ix(classe(x.passagem, B))];
  return { eficacia: ef, entra: { ...entra, nivel: perigo(entra) }, sai: { ...sai, nivel: perigo(sai) }, G3: alto(t.dentro.veg) && alto(t.vizinho.veg) && ef < 0.35 };
}
export function consequencia(bens, B) {
  const c = B.consequencia, v = bens.map((b) => c.valor[b.tipo] * c.exposicao[b.exposicao]).sort((a, b) => b - a);
  return v.length ? teto(v[0] + c.fracaoDemais * v.slice(1).reduce((s, x) => s + x, 0)) : 0;
}
export function resposta(r, B) {
  const { pesos: p, nivel: n } = B.resposta;
  return p.recursos * n[r.recursosTestados ? r.recursos : 'nenhum'] + p.agua * n[r.agua] + p.pessoas * n[r.pessoas] + p.tempo * n[r.tempo];
}
export function avaliar(e, B) {
  const ts = e.trechos.map((t) => trecho(t, B)), pressao = Math.max(0, ...ts.map((t) => t.entra.pressao)), extra = (B.ignicao.transmissaoDivisa * pressao) / 100;
  const I = e.veg ? ignicao(e.fontes, e.veg.secura, B, extra) : 0, P = propagacao(e.veg, B), K = consequencia(e.bens, B), R = resposta(e.resposta, B);
  const perigo = B.matrizPerigo[classe(I, B)][ix(classe(P, B))], base = B.matrizRisco[perigo][ix(classe(K, B))], g = []; let nivel = base;
  if (e.bens.some((b) => ['moradia', 'trabalhadores'].includes(b.tipo)) && e.saidas < 2 && e.veg && ['quase_continua', 'continua'].includes(e.veg.continuidade)) g.push('G1');
  if (e.bens.some((b) => b.tipo === 'combustivel_glp' && b.exposicao === 'exposto')) g.push('G2');
  if (ts.some((t) => t.G3)) g.push('G3');
  if (e.veg && ts.some((t) => classe(t.entra.p, B) === 'Crítico')) g.push('G4');
  const reduzido = R >= B.resposta.minimoParaReduzir && !g.length && !['Crítico', 'Baixo'].includes(nivel); if (reduzido) nivel = NIVEIS[ix(nivel) - 1];
  for (const id of g) nivel = pior(B.gatilhos.find((x) => x.id === id).nivelMinimo, nivel);
  return { I, P, C: K, R, extra, perigo, base, nivel, reduzido, gatilhos: g, ordem: Math.cbrt(I * P * K), trechos: ts };
}

// ---------- da vistoria para a entrada do cálculo ----------
const extremo = (tab, modo) => Object.entries(tab).filter(([, v]) => typeof v === 'number').sort((a, b) => (modo === 'pior' ? b[1] - a[1] : a[1] - b[1]))[0][0];
const pega = (tab, k, modo, nome, falta) => { if (k != null && k in tab) return k; falta.add(nome); return extremo(tab, modo); };
const NOMES = { carga: 'quantidade de material', altura: 'altura', vertical: 'ligação com as copas', continuidade: 'continuidade no chão', secura: 'secura', declive: 'inclinação', vento: 'vento' };

function vegetacao(d, pre, cen, modo, B, falta, onde) {
  const g = (k) => d[pre + k], tipo = g('vegetacao'), P = B.propagacao, S = B.campo.seca;
  if (tipo && B.campo.semCombustivel.includes(tipo)) return null;
  if (!tipo) { falta.add(`${onde}: o que há no local`); if (modo === 'melhor') return null; }
  const v = {}; for (const k of ['carga', 'altura', 'vertical', 'continuidade', 'declive', 'vento']) v[k] = pega(P[k], g(k), modo, `${onde}: ${NOMES[k]}`, falta);
  if (cen === 'seca') { const s = S[tipo] || S.padrao, h = g('secura'); v.secura = h in P.secura && P.secura[h] > P.secura[s] ? h : s; } else v.secura = pega(P.secura, g('secura'), modo, `${onde}: secura`, falta);
  return v;
}
function fontes(f, modo, B, falta, onde) {
  if (!f) { falta.add(`${onde}: fontes de fogo`); return modo === 'pior' ? Object.keys(B.ignicao.forca).map((tipo) => ({ tipo, controle: 'nenhum' })) : []; }
  return Object.entries(f).map(([tipo, c]) => { const x = C.FONTES.find((y) => y.id === tipo); if (!x.opcoes.length || C.opcaoFonte(tipo, c)) return { tipo, controle: c in B.ignicao.controle ? c : 'nenhum' }; falta.add(`${onde}: ${x.nome.toLowerCase()}`); return { tipo, controle: modo === 'pior' ? 'nenhum' : 'bom' }; });
}
// vegDentro: vegetação do próprio talhão. Um trecho pode passar por vários talhões, e cada um conta com a sua.
export function entradaTrecho(i, cen, modo, B, falta, vegDentro) {
  const d = i.dados, n = `Trecho ${i.numero}`, lado = (p, o) => ({ veg: vegetacao(d, p, cen, modo, B, falta, `${n}, ${o}`) });
  const viz = { ...lado('vizinho.', 'vizinho'), fontes: fontes(d['vizinho.fontes'], modo, B, falta, `${n}, vizinho`) }, den = { ...(vegDentro === undefined ? lado('dentro.', 'dentro') : { veg: vegDentro }), fontes: [] };
  const H = B.campo.alturaMetros, alturaM = Math.max(0, H[viz.veg?.altura] || 0, H[den.veg?.altura] || 0); let aceiro = null;
  if (d['aceiro.existe'] === 'sim') { let l = d['aceiro.larguraMinima']; if (l == null) { falta.add(`${n}: largura do aceiro`); l = modo === 'pior' ? 0 : 100; } aceiro = { larguraMinima: l, limpeza: pega(B.aceiro.limpeza, d['aceiro.limpeza'], modo === 'pior' ? 'melhor' : 'pior', `${n}: limpeza do aceiro`, falta), continuidade: pega(B.aceiro.continuidade, d['aceiro.continuidade'], modo === 'pior' ? 'melhor' : 'pior', `${n}: falhas do aceiro`, falta) }; } else if (d['aceiro.existe'] !== 'nao') { falta.add(`${n}: existe aceiro?`); aceiro = modo === 'pior' ? null : { larguraMinima: 100, limpeza: 'limpo', continuidade: 'sem_interrupcao' }; }
  return { vizinho: viz, dentro: den, aceiro, alturaM };
}
function distPoligono(g, p) { return G.dentro(g, p) ? 0 : Math.min(...G.aneis(g).map((a) => G.projetar(a, p).dist)); }
function metrosJunto(g, linha, raio) { // quantos metros da linha passam a até "raio" metros do talhão
  let s = 0; for (let i = 1; i < linha.length; i++) { const a = linha[i - 1], b = linha[i], c = G.distancia(a, b), n = Math.max(1, Math.ceil(c / 25)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; if (distPoligono(g, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) <= raio) s += c / n; } } return s;
}
export function lerResposta(v, itens, B) {
  const K = B.campo, falta = [], rec = itens.filter((i) => i.tipo === 'recurso'), ok = new Set(rec.filter((i) => i.dados.teste === 'sim' && i.dados.quantidade !== 0).map((i) => i.dados.tipo)), tem = (l) => l.some((x) => ok.has(x));
  const recursos = tem(K.recursosComAgua) && tem(K.recursosManuais) ? 'adequado' : tem(K.recursosComAgua) || tem(K.recursosManuais) ? 'parcial' : 'nenhum';
  const ag = itens.filter((i) => i.tipo === 'agua' && i.dados.seca === 'sim'), agua = ag.some((i) => i.dados.acesso === 'sim' && i.dados.captacao && i.dados.captacao !== 'sem_meio') ? 'adequado' : ag.length ? 'parcial' : 'nenhum';
  const n = K.regrasPessoas.map((r) => v.normas?.[r]); if (n.some((x) => !x)) falta.push('treinamento e equipe');
  const s = n.filter((x) => x === 'sim').length, pessoas = s === n.length ? 'adequado' : s ? 'parcial' : 'nenhum', tempo = K.tempoBombeiros[v.condicoes?.tempoBombeiros]; if (!tempo) falta.push('tempo de chegada dos bombeiros');
  if (rec.some((i) => i.dados.teste !== 'sim' && i.dados.teste !== 'nao')) falta.push('teste dos equipamentos');
  return { recursos, recursosTestados: ok.size > 0, agua, pessoas, tempo: tempo || 'nenhum', falta };
}

// ---------- diagnóstico ----------
export function diagnosticar(v, itens, B, cen = 'seca') {
  const per = v.imovel.perimetro, tr = itens.filter((i) => i.tipo === 'trecho'), bens = itens.filter((i) => i.tipo === 'bem'), R = lerResposta(v, itens, B), L = B.campo.vinculoMetros;
  const cob = per ? G.cobertura(per, tr.map((i) => i.geom.coordinates)) : null;
  const faixa = (f) => { const F = new Set(), a = f('melhor', F), b = f('pior', F); return [a, b, [...F]]; };
  const trechos = tr.map((i) => {
    const [a, b, falta] = faixa((m, F) => trecho(entradaTrecho(i, cen, m, B, F), B)), s = (k) => (a[k].nivel === b[k].nivel ? a[k].nivel : NV);
    return { item: i, falta, entra: s('entra'), sai: s('sai'), min: pior(a.entra.nivel, a.sai.nivel), max: pior(b.entra.nivel, b.sai.nivel), nivel: s('entra') === NV || s('sai') === NV ? NV : pior(a.entra.nivel, a.sai.nivel), det: b };
  });
  const talhoes = itens.filter((i) => i.tipo === 'talhao').map((i) => {
    const meus = tr.filter((t) => metrosJunto(i.geom, t.geom.coordinates, L.trecho) >= 30), perto = bens.filter((b) => distPoligono(i.geom, b.geom.coordinates) <= L.bem);
    const semVist = cob ? cob.faltas.reduce((s, f) => s + metrosJunto(i.geom, f.coords, L.trecho), 0) : 0, d = i.dados, veg = d.vegetacao;
    const montar = (m, F) => {
      const veg0 = vegetacao(d, '', cen, m, B, F, 'Talhão'), e = { veg: veg0, fontes: fontes(d.fontes, m, B, F, 'Talhão'), trechos: meus.map((t) => entradaTrecho(t, cen, m, B, F, veg0)), resposta: R, saidas: 2, bens: [] };
      if (!per) F.add('Perímetro da fazenda');
      if (semVist > L.faltaDivisa || !per) { if (per) F.add(`Divisa sem vistoria: ${Math.round(semVist)} m`); if (m === 'pior') { const w = {}; e.trechos.push({ vizinho: { veg: vegetacao(w, 'x.', cen, 'pior', B, new Set(), ''), fontes: fontes(null, 'pior', B, new Set(), '') }, dentro: { veg: e.veg, fontes: [] }, aceiro: null, alturaM: 3 }); } }
      const pv = B.campo.valorVegetacao[veg]; if (pv || (!veg && m === 'pior')) e.bens.push({ tipo: pv || 'cultura_perene', exposicao: 'exposto', nome: 'A própria vegetação' });
      for (const b of perto) {
        const x = b.dados, n = C.tituloItem(b), tipo = pega(B.consequencia.valor, x.tipo, m, `${n}: o que é`, F); e.bens.push({ tipo, exposicao: pega(B.consequencia.exposicao, x.exposicao, m, `${n}: proteção em volta`, F), nome: n });
        if (['moradia', 'trabalhadores'].includes(tipo)) { let s = x.saidas == null ? null : Number(x.saidas); if (s == null) { F.add(`${n}: número de saídas`); s = m === 'pior' ? 0 : 2; } e.saidas = Math.min(e.saidas, s); }
      }
      if (!bens.length) { F.add('Pessoas e bens: nada registrado'); if (m === 'pior') { e.bens.push({ tipo: 'moradia', exposicao: 'exposto', nome: '' }); e.saidas = 1; } }
      return e;
    };
    const Fa = new Set(), ea = montar('melhor', Fa), eb = montar('pior', Fa), a = avaliar(ea, B), b = avaliar(eb, B), falta = [...Fa], fechado = a.nivel === b.nivel && !falta.some((x) => x.startsWith('Talhão:')); // sem os dados do próprio talhão, não fecha nível
    return { item: i, area: G.areaHa(i.geom), pessoas: perto.some((x) => ['moradia', 'trabalhadores'].includes(x.dados.tipo)), nivel: fechado ? b.nivel : NV, min: a.nivel, max: b.nivel, falta, a, b, entrada: eb, trechos: meus, bens: perto, pesa: fechado ? oQuePesa(eb, b, B, meus) : [] };
  }).sort((x, y) => ix(y.max) - ix(x.max) || y.b.ordem - x.b.ordem);
  const areaTotal = per ? G.areaHa(per) : 0, soma = talhoes.reduce((s, t) => s + t.area, 0), dist = Object.fromEntries([...NIVEIS, NV].map((n) => [n, talhoes.filter((t) => t.nivel === n).reduce((s, t) => s + t.area, 0)])); dist[NV] += Math.max(0, areaTotal - soma);
  const piorDe = (l) => l.reduce((p, t) => (!p || ix(t.min) > ix(p.min) ? t : p), null), semDado = talhoes.some((t) => t.nivel === NV) || !talhoes.length || (areaTotal && soma < areaTotal * 0.95);
  return { cen, talhoes, trechos, resposta: R, R: resposta(R, B), distribuicao: dist, areaTotal, semTalhao: Math.max(0, areaTotal - soma), pior: piorDe(talhoes), piorPessoas: piorDe(talhoes.filter((t) => t.pessoas)), incompleto: !!semDado, cobertura: cob };
}
// Quanto o risco cairia se cada fator estivesse no melhor estado: mostra o que mais pesa, sem propor obra.
function oQuePesa(e, r, B, meus) {
  if (!e.veg) return []; const alt = [], P = B.propagacao, veg = (k, n) => { const m = extremo(P[k], 'melhor'); if (e.veg[k] !== m) alt.push([n, { ...e, veg: { ...e.veg, [k]: m } }]); };
  veg('carga', 'Quantidade de material para queimar'); veg('altura', 'Altura da vegetação'); veg('continuidade', 'Vegetação contínua no chão'); veg('vertical', 'Ligação do chão com as copas');
  e.fontes.forEach((f, k) => alt.push([C.FONTES.find((x) => x.id === f.tipo).nome, { ...e, fontes: e.fontes.filter((_, j) => j !== k) }]));
  e.trechos.forEach((t, k) => alt.push([meus[k] ? `Fogo vindo da divisa (trecho ${meus[k].numero})` : 'Divisa ainda sem vistoria', { ...e, trechos: e.trechos.filter((_, j) => j !== k) }]));
  e.bens.forEach((b, k) => { if (b.exposicao !== 'protegido' && b.nome !== 'A própria vegetação') alt.push([`${b.nome} sem proteção em volta`, { ...e, bens: e.bens.map((x, j) => (j === k ? { ...x, exposicao: 'protegido' } : x)) }]); });
  if (r.gatilhos.includes('G1')) alt.push(['Pessoas com menos de duas saídas', { ...e, saidas: 2 }, true]); // risco à vida: sempre aparece, e primeiro
  return alt.map(([nome, x, vida = false]) => { const y = avaliar(x, B); return { nome, vida, nivel: y.nivel, queda: r.ordem - y.ordem, desce: ix(r.nivel) - ix(y.nivel) }; }).filter((x) => x.vida || x.desce > 0 || x.queda > 0.5).sort((a, b) => b.vida - a.vida || b.desce - a.desce || b.queda - a.queda).slice(0, 4);
}

// ---------- conformidade ----------
export function conformidade(v, itens, regras, porteId, prazoHoje = new Date()) {
  const c = v.condicoes || {}, simNao = (k) => (c[k] === 'sim' ? true : c[k] === 'nao' ? false : null), tipos = (t) => itens.filter((i) => i.tipo === t).map((i) => i.dados);
  const conflito = {
    'COM-04': () => tipos('trecho').some((d) => d['aceiro.existe'] === 'nao') && 'Há trecho de divisa registrado sem aceiro.',
    'COM-05': () => tipos('recurso').length > 0 && !tipos('recurso').some((d) => d.teste === 'sim') && 'Nenhum equipamento registrado passou no teste.',
    'TEC-01': () => tipos('bem').some((d) => d.saidas != null && Number(d.saidas) < 2) && 'Há local com pessoas e menos de duas saídas.',
    'TEC-02': () => tipos('bem').some((d) => ['moradia', 'trabalhadores', 'galpao_maquinas'].includes(d.tipo) && d.exposicao === 'exposto') && 'Há construção registrada como exposta.',
    'TEC-03': () => tipos('bem').some((d) => d.tipo === 'combustivel_glp' && d.exposicao === 'exposto') && 'Há combustível, gás ou defensivo registrado como exposto.',
    'TEC-04': () => (v.naoExiste?.agua || (tipos('agua').length > 0 && !tipos('agua').some((d) => d.seca === 'sim' && d.acesso === 'sim'))) && 'Nenhum ponto de água registrado tem água na seca e acesso.',
    'TEC-05': () => tipos('rota').some((d) => d.caminhao === 'nao') && 'Há acesso registrado em que o caminhão não passa.',
  };
  const lista = regras.regras.filter((r) => r.ativa && r.condicao.portes.includes(porteId) && (!r.condicao.culturas || r.condicao.culturas.some((x) => (v.imovel.culturas || []).includes(x)))).map((r) => {
    let ob = r.tipo === 'OBRIGATORIA'; // true, false ou null (depende de resposta que falta)
    if (ob && porteId === 'pequena' && r.condicao.pequenaSoEmAreaDeRisco) ob = simNao('areaRisco');
    if (r.condicao.obrigatoriaSe) { const xs = [simNao('afetado'), simNao('areaRisco'), simNao('usaFogo')]; ob = xs.includes(true) ? true : xs.includes(null) ? null : false; }
    const resp = v.normas?.[r.id], alerta = resp === 'sim' ? conflito[r.id]?.() || null : null;
    const status = !resp ? 'cinza' : resp === 'sim' ? (alerta ? 'amarelo' : 'verde') : ob === true ? 'vermelho' : ob === null ? 'amarelo' : 'azul';
    return { regra: r, obrigatoria: ob, resposta: resp || null, alerta, status };
  });
  const conta = Object.fromEntries(['verde', 'vermelho', 'amarelo', 'azul', 'cinza'].map((k) => [k, lista.filter((x) => x.status === k).length]));
  return { lista, conta, dias: Math.ceil((new Date(regras.porte.prazoAdequacao + 'T23:59:59-03:00') - prazoHoje) / 86400000) };
}

export function confianca(v, itens, B, normasTotal, cob, hoje = new Date()) {
  const K = B.confianca; let tot = 0, ok = 0;
  for (const i of itens) { const a = C.ativas(i.tipo, i.dados).filter((p) => !p.opcional); tot += a.length; ok += a.length - C.faltam(i.tipo, i.dados).length; }
  for (const t of C.ESPERADOS) { tot += 5; if (itens.some((i) => i.tipo === t) || v.naoExiste?.[t]) ok += 5; }
  tot += 20 + normasTotal; ok += (cob ? 20 * (cob.coberto / cob.total) : 0) + Math.min(normasTotal, Object.keys(v.normas || {}).length);
  const comp = ok / tot, dias = Math.max(0, Math.floor((hoje - new Date(v.data + 'T12:00:00')) / 86400000)), idade = K.idadeDias.find((x) => dias <= x.ate).fator, ev = itens.length ? itens.filter((i) => i.origem === 'gps' || i.fotos.length).length / itens.length : 0;
  const total = Math.round(K.pesos.completude * comp + K.pesos.idade * idade + K.pesos.evidencia * ev);
  return { total, completude: comp, dias, idade, evidencia: ev, final: total >= K.minimaParaRelatorioFinal };
}
