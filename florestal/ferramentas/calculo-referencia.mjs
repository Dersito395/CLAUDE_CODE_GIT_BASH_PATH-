// Cálculo de referência da metodologia (Fase 0). Serve para conferir os números do
// docs/METODOLOGIA.md; o motor do app só será escrito depois da aprovação do método.
// Uso: node florestal/ferramentas/calculo-referencia.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const B = JSON.parse(readFileSync(new URL('../data/risco.json', import.meta.url)));
export const NIVEIS = ['Baixo', 'Moderado', 'Alto', 'Crítico'];
const idx = (n) => NIVEIS.indexOf(n);
const teto = (v) => Math.min(100, Math.max(0, v));
export const classe = (v) => B.classes.find((c) => Math.round(v) <= c.ate).nivel;

// Campo não verificado: falha explícita aqui; avaliar() transforma em "não verificado".
function val(tabela, chave, campo) {
  if (chave == null) throw Object.assign(new Error(campo), { faltando: campo });
  if (!(chave in tabela)) throw new Error(`Valor desconhecido em ${campo}: ${chave}`);
  return tabela[chave];
}

export function ignicao(fontes, secura, extra = 0) {
  if (fontes == null) throw Object.assign(new Error('fontes'), { faltando: 'fontes de ignição' });
  const nao = fontes.reduce((p, f) => p * (1 - val(B.ignicao.forca, f.tipo, 'fonte') * val(B.ignicao.controle, f.controle, 'controle')), 1 - extra);
  return teto(100 * (1 - nao) * val(B.ignicao.receptividade, secura, 'secura'));
}

export function propagacao(v) {
  const p = B.propagacao;
  const comb = p.pesos.carga * val(p.carga, v.carga, 'carga') + p.pesos.altura * val(p.altura, v.altura, 'altura')
    + p.pesos.vertical * val(p.vertical, v.vertical, 'vertical');
  return teto(100 * comb * val(p.continuidade, v.continuidade, 'continuidade') * val(p.secura, v.secura, 'secura')
    * val(p.declive, v.declive, 'declive') * val(p.vento, v.vento, 'vento'));
}

export function eficaciaAceiro(a, alturaM) {
  if (a === undefined) throw Object.assign(new Error('aceiro'), { faltando: 'aceiro da divisa' });
  if (a === null) return 0; // vistoriado: não existe aceiro
  if (!(a.larguraMinima >= 0) || !(alturaM > 0)) throw Object.assign(new Error('medida'), { faltando: 'largura do aceiro ou altura do combustível' });
  const r = a.larguraMinima / alturaM;
  return B.aceiro.razaoLarguraAltura.find((x) => r <= x.ate + 0.0099).eficacia
    * val(B.aceiro.limpeza, a.limpeza, 'limpeza') * val(B.aceiro.continuidade, a.continuidade, 'continuidade do aceiro');
}

// Trecho de divisa: pressão de fogo nos dois sentidos (0 a 100).
export function trecho({ dentro, vizinho, aceiro, alturaM }) {
  const ef = eficaciaAceiro(aceiro, alturaM);
  const sentido = (orig) => {
    const i = ignicao(orig.fontes, orig.secura); const p = propagacao(orig);
    return { i, p, passagem: p * (1 - ef), pressao: (i / 100) * p * (1 - ef) };
  };
  const cont = (v) => ['quase_continua', 'continua'].includes(v.continuidade) && ['50_100cm', '1_2m', 'acima_2m'].includes(v.altura);
  return { eficacia: ef, entra: sentido(vizinho), sai: sentido(dentro), G3: cont(dentro) && cont(vizinho) && ef < 0.35 };
}

export function consequencia(bens) {
  if (bens == null) throw Object.assign(new Error('bens'), { faltando: 'bens expostos' });
  const v = bens.map((b) => val(B.consequencia.valor, b.tipo, 'bem') * val(B.consequencia.exposicao, b.exposicao, 'exposição')).sort((a, b) => b - a);
  return v.length ? teto(v[0] + B.consequencia.fracaoDemais * v.slice(1).reduce((s, x) => s + x, 0)) : 0;
}

export function resposta(r) {
  const { pesos, nivel } = B.resposta;
  const rec = r.recursosTestados ? r.recursos : 'nenhum';
  return pesos.recursos * nivel[rec] + pesos.agua * nivel[r.agua] + pesos.pessoas * nivel[r.pessoas] + pesos.tempo * nivel[r.tempo];
}

export function avaliar(t) {
  try {
    const trechos = (t.trechos || []).map(trecho);
    const pressao = Math.max(0, ...trechos.map((x) => x.entra.pressao));
    const extra = (B.ignicao.transmissaoDivisa * pressao) / 100;
    const I = ignicao(t.fontes, t.vegetacao.secura, extra);
    const P = propagacao(t.vegetacao);
    const C = consequencia(t.bens);
    const R = resposta(t.resposta);
    const perigo = B.matrizPerigo[classe(I)][idx(classe(P))];
    let nivel = B.matrizRisco[perigo][idx(classe(C))];
    const base = nivel;
    const g = [];
    const pessoas = t.bens.some((b) => ['moradia', 'trabalhadores'].includes(b.tipo));
    if (pessoas && t.saidas == null) throw Object.assign(new Error('saidas'), { faltando: 'número de saídas' });
    if (pessoas && t.saidas < 2 && ['quase_continua', 'continua'].includes(t.vegetacao.continuidade)) g.push('G1');
    if (t.bens.some((b) => b.tipo === 'combustivel_glp' && b.exposicao === 'exposto')) g.push('G2');
    if (trechos.some((x) => x.G3)) g.push('G3');
    if (trechos.some((x) => classe(x.entra.p) === 'Crítico')) g.push('G4');
    // resposta boa reduz no máximo um nível, e nunca quando há gatilho ou nível crítico
    if (R >= B.resposta.minimoParaReduzir && !g.length && nivel !== 'Crítico' && nivel !== 'Baixo') nivel = NIVEIS[idx(nivel) - 1];
    for (const id of g) { const m = B.gatilhos.find((x) => x.id === id).nivelMinimo; if (idx(m) > idx(nivel)) nivel = m; }
    return { I, P, C, R, extra, perigo, base, nivel, gatilhos: g, ordem: Math.cbrt(I * P * C), trechos };
  } catch (e) {
    if (e.faltando) return { nivel: 'Não verificado', faltando: e.faltando };
    throw e;
  }
}

export function porteCOMIF(areaHa, moduloHa) {
  const mf = areaHa / moduloHa;
  return { mf, porte: mf <= 4 ? 'pequena' : mf <= 15 ? 'media' : 'grande' };
}

// ---------------- exemplo do documento ----------------
const pastoSeco = { carga: 'media', altura: '50_100cm', vertical: 'parcial', continuidade: 'continua', declive: '10_20', vento: 'exposto' };
const vizinho = (secura) => ({ carga: 'alta', altura: '1_2m', vertical: 'parcial', continuidade: 'continua', declive: '10_20', vento: 'exposto', secura,
  fontes: [{ tipo: 'rodovia', controle: 'nenhum' }, { tipo: 'historico_5_anos', controle: 'nenhum' }] });
export function exemplo(cenario) {
  const secura = cenario === 'hoje' ? 'transicao' : 'muito_seco';
  const depois = cenario === 'depois';
  const veg = { ...pastoSeco, secura, ...(depois ? { carga: 'baixa', altura: '20_50cm', vertical: 'sem_escada' } : {}) };
  const fontes = [{ tipo: 'rede_eletrica', controle: depois ? 'bom' : 'parcial' }, { tipo: 'maquinas', controle: depois ? 'bom' : 'nenhum' }];
  return {
    vegetacao: veg, fontes, saidas: 2,
    trechos: [{ dentro: { ...veg, fontes }, vizinho: vizinho(secura), alturaM: 1.5,
      aceiro: depois ? { larguraMinima: 10, limpeza: 'limpo', continuidade: 'sem_interrupcao' } : { larguraMinima: 3, limpeza: 'parcial', continuidade: 'poucas_falhas' } }],
    bens: [{ tipo: 'galpao_maquinas', exposicao: depois ? 'protegido' : 'parcial' }, { tipo: 'pasto_cerca', exposicao: 'exposto' }, { tipo: 'app_reserva', exposicao: depois ? 'parcial' : 'exposto' }],
    resposta: depois ? { recursos: 'adequado', recursosTestados: true, agua: 'adequado', pessoas: 'adequado', tempo: 'parcial' }
      : { recursos: 'parcial', recursosTestados: false, agua: 'parcial', pessoas: 'nenhum', tempo: 'parcial' },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const f = (x) => x.toFixed(1);
  for (const c of ['hoje', 'seca', 'depois']) {
    const r = avaliar(exemplo(c)); const t = r.trechos[0];
    console.log(`\n${c}: I=${f(r.I)} P=${f(r.P)} C=${f(r.C)} R=${f(r.R)} perigo=${r.perigo} base=${r.base} NÍVEL=${r.nivel} gatilhos=${r.gatilhos} ordem=${f(r.ordem)}`);
    console.log(`  divisa: eficácia=${t.eficacia.toFixed(3)} entra: I=${f(t.entra.i)} P=${f(t.entra.p)} passagem=${f(t.entra.passagem)} pressão=${f(t.entra.pressao)} | sai: I=${f(t.sai.i)} P=${f(t.sai.p)} passagem=${f(t.sai.passagem)} pressão=${f(t.sai.pressao)} | extra=${r.extra.toFixed(3)}`);
  }
}
