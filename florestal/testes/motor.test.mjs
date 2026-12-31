import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/motor.js';
import * as Ref from '../ferramentas/calculo-referencia.mjs';
import { exemplo } from '../js/exemplo.js';
import { trechoEntre } from '../js/geo.js';
const J = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url))), B = J('../data/risco.json'), Rg = J('../data/regras.json');
const k = (o) => Object.keys(o).filter((x) => typeof o[x] === 'number'); let s = 11; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(rnd() * a.length)];
const ix = (n) => M.NIVEIS.indexOf(n);

test('motor do app = cálculo de referência aprovado (10 mil casos)', () => {
  const P = B.propagacao, veg = () => Object.fromEntries(['carga', 'altura', 'vertical', 'continuidade', 'secura', 'declive', 'vento'].map((n) => [n, pick(k(P[n]))])), fs = () => Array.from({ length: Math.floor(rnd() * 4) }, () => ({ tipo: pick(k(B.ignicao.forca)), controle: pick(k(B.ignicao.controle)) })), nv = ['nenhum', 'parcial', 'adequado'];
  for (let n = 0; n < 10000; n++) {
    const v = veg(), f = fs(), w = veg(), g = fs(), a = rnd() < 0.2 ? null : { larguraMinima: pick([1, 3, 6, 10]), limpeza: pick(k(B.aceiro.limpeza)), continuidade: pick(k(B.aceiro.continuidade)) }, alturaM = pick([0.5, 1, 2, 3]);
    const bens = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ tipo: pick(k(B.consequencia.valor)), exposicao: pick(k(B.consequencia.exposicao)) })), saidas = pick([0, 1, 2]), resposta = { recursos: pick(nv), recursosTestados: rnd() > 0.5, agua: pick(nv), pessoas: pick(nv), tempo: pick(nv) };
    const r = Ref.avaliar({ vegetacao: v, fontes: f, saidas, bens, resposta, trechos: [{ dentro: { ...v, fontes: f }, vizinho: { ...w, fontes: g }, alturaM, aceiro: a }] });
    const m = M.avaliar({ veg: v, fontes: f, saidas, bens, resposta, trechos: [{ dentro: { veg: v, fontes: f }, vizinho: { veg: w, fontes: g }, alturaM, aceiro: a }] }, B);
    for (const c of ['I', 'P', 'C', 'R']) assert.ok(Math.abs(r[c] - m[c]) < 1e-9, c); assert.equal(m.nivel, r.nivel); assert.deepEqual(m.gatilhos, r.gatilhos);
  }
});

// fazenda completa, com um talhão que ocupa tudo e quatro trechos iguais
function fazenda(mud = {}) {
  const { v, itens } = exemplo('T'), anel = v.imovel.perimetro.coordinates[0][0], molde = itens.find((i) => i.tipo === 'trecho'), tal = itens.find((i) => i.tipo === 'talhao'), bem = itens.find((i) => i.tipo === 'bem');
  tal.geom = { type: 'Polygon', coordinates: [anel] }; Object.assign(tal.dados, mud.tal); Object.assign(bem.dados, { saidas: '2', exposicao: 'protegido' }, mud.bem);
  const tr = [0, 1, 2, 3].map((n) => ({ ...structuredClone(molde), id: 't' + n, numero: n + 1, geom: { type: 'LineString', coordinates: trechoEntre(v.imovel.perimetro, anel[n], anel[n + 1]).coords } })); tr.forEach((t) => Object.assign(t.dados, mud.tr));
  return { v: { ...v, ...mud.v }, itens: [tal, bem, ...tr, ...itens.filter((i) => ['recurso', 'agua'].includes(i.tipo))] };
}
const d = (f, c = 'seca') => M.diagnosticar(f.v, f.itens, B, c);

test('vistoria completa gera nível; seca nunca é melhor que hoje', () => {
  const f = fazenda(), a = d(f, 'hoje'), b = d(f); assert.deepEqual(a.talhoes[0].falta, []); assert.notEqual(a.talhoes[0].nivel, M.NV); assert.ok(ix(b.talhoes[0].nivel) >= ix(a.talhoes[0].nivel)); assert.equal(b.talhoes[0].trechos.length, 4); assert.ok(!b.incompleto); assert.ok(b.talhoes[0].pesa.length);
});
test('apagar qualquer resposta: nunca dá nível menor que o real; ou fica não verificado', () => {
  const real = d(fazenda()).talhoes[0].nivel;
  for (const [g, tipo] of [['tal', 'talhao'], ['tr', 'trecho'], ['bem', 'bem']]) for (const c of Object.keys(fazenda().itens.find((i) => i.tipo === tipo).dados)) {
    const t = d(fazenda({ [g]: { [c]: null } })).talhoes[0];
    assert.ok(ix(t.min) <= ix(real) && ix(real) <= ix(t.max), `${tipo}.${c}: ${t.min}–${t.max}, real ${real}`); if (t.nivel !== M.NV) assert.equal(t.nivel, real, `${tipo}.${c}`);
  }
});
test('talhão sem nenhum dado é não verificado, com faixa até Crítico', () => { const f = fazenda(); f.itens[0].dados = {}; const t = d(f).talhoes[0]; assert.equal(t.nivel, M.NV); assert.equal(t.max, 'Crítico'); });
test('divisa sem vistoria impede nível fechado e aparece no motivo', () => { const f = fazenda({ tal: { carga: 'muito_baixa', altura: 'ate_20cm' }, tr: { 'vizinho.vegetacao': 'agua', 'vizinho.fontes': {} } }); assert.notEqual(d(f).talhoes[0].nivel, M.NV); f.itens = f.itens.filter((i) => i.id !== 't2'); const t = d(f).talhoes[0]; assert.ok(t.falta.some((x) => x.startsWith('Divisa sem vistoria'))); assert.equal(t.nivel, M.NV); });
test('saída única com pasto contínuo é crítica', () => { const t = d(fazenda({ bem: { saidas: '1' } }), 'hoje').talhoes[0]; assert.equal(t.nivel, 'Crítico'); assert.ok(t.b.gatilhos.includes('G1')); assert.ok(t.pesa[0].vida); const z = d(fazenda({ bem: { saidas: '1' } }), 'seca').talhoes[0]; assert.ok(z.pesa[0].vida, 'aparece mesmo se já for crítico por outros motivos'); });
test('vizinho estrada: a rodovia continua contando como início de fogo', () => {
  const semFogo = d(fazenda({ tr: { 'vizinho.vegetacao': 'estrada', 'vizinho.fontes': {} } })).talhoes[0], com = d(fazenda({ tr: { 'vizinho.vegetacao': 'estrada', 'vizinho.fontes': { rodovia: 'nenhum' } } })).talhoes[0];
  assert.deepEqual(com.falta, []); assert.ok(com.b.I > semFogo.b.I + 5);
});
test('solo sem vegetação não propaga', () => { const t = d(fazenda({ tal: { vegetacao: 'solo_exposto' } })).talhoes[0]; assert.equal(t.b.P, 0); });
test('equipamento reprovado ou não testado não conta', () => { const f = fazenda(), r = f.itens.find((i) => i.tipo === 'recurso'); for (const x of ['nao', 'nao_testado', undefined]) { r.dados.teste = x; assert.equal(M.lerResposta(f.v, f.itens, B).recursos, 'nenhum'); } r.dados.teste = 'sim'; assert.equal(M.lerResposta(f.v, f.itens, B).recursos, 'parcial'); });
test('áreas somam o total da fazenda', () => { const { v, itens } = exemplo('T'), x = M.diagnosticar(v, itens, B); assert.ok(Math.abs(Object.values(x.distribuicao).reduce((a, b) => a + b, 0) - x.areaTotal) < x.areaTotal * 0.01); });

const conf = (v, p, it = []) => Object.fromEntries(M.conformidade({ imovel: { culturas: [] }, normas: {}, ...v }, it, Rg, p, new Date('2026-12-31T12:00:00Z')).lista.map((x) => [x.regra.id, x]));
test('conformidade: porte e condições definem o que é obrigatório', () => {
  const n = { 'COM-04': 'nao', 'COM-08': 'nao', 'TEC-01': 'nao', 'COM-01': 'nao' };
  assert.equal(conf({ normas: n }, 'pequena')['COM-04'].status, 'amarelo'); assert.equal(conf({ normas: n, condicoes: { areaRisco: 'sim' } }, 'pequena')['COM-04'].status, 'vermelho'); assert.equal(conf({ normas: n, condicoes: { areaRisco: 'nao' } }, 'pequena')['COM-04'].status, 'azul'); assert.equal(conf({ normas: n }, 'media')['COM-04'].status, 'vermelho');
  assert.equal(conf({ normas: n, condicoes: { afetado: 'sim' } }, 'grande')['COM-08'].status, 'vermelho'); assert.equal(conf({ normas: n, condicoes: { afetado: 'nao', areaRisco: 'nao', usaFogo: 'nao' } }, 'grande')['COM-08'].status, 'azul'); assert.equal(conf({ normas: n }, 'grande')['TEC-01'].status, 'azul'); assert.equal(conf({}, 'grande')['COM-01'].status, 'cinza');
  assert.ok(!('COM-07' in conf({}, 'media')) && 'COM-07' in conf({}, 'grande'));
});
test('conformidade: "Sim" que contraria a vistoria vira alerta', () => { const x = conf({ normas: { 'COM-05': 'sim' } }, 'media', [{ tipo: 'recurso', dados: { teste: 'nao' } }])['COM-05']; assert.equal(x.status, 'amarelo'); assert.ok(x.alerta); });
test('confiança cai com dado faltando e com o tempo', () => { const f = fazenda(), c = (v, i, h) => M.confianca(v, i, B, 30, d(f).cobertura, h).total, h = new Date(f.v.data + 'T15:00:00'); const cheio = c(f.v, f.itens, h); assert.ok(c(f.v, f.itens, new Date(+h + 200 * 864e5)) < cheio); f.itens[0].dados = {}; assert.ok(c(f.v, f.itens, h) < cheio); });
test('trecho que passa por dois talhões: cada um conta com a própria vegetação', () => {
  const { v, itens } = exemplo('T'), r = M.diagnosticar(v, itens, B), t = (n) => r.talhoes.find((x) => x.item.numero === n);
  assert.ok(t(1).b.gatilhos.includes('G3')); assert.ok(!t(2).b.gatilhos.includes('G3'), 'palhada baixa não é combustível alto'); assert.equal(t(2).nivel, 'Moderado');
});
