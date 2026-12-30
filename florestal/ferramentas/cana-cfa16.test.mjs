import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { T, pontuar, maximoPreventivo } from './cana-cfa16.mjs';
import { porteCOMIF } from './calculo-referencia.mjs';
const ok = (largura, adequada = true) => ({ largura, adequada });
const base = { I: ok(10), II: ok(7), III: 'indicios', IV: 'existentes', V: 'sem_ocorrencia', VI: 'acima_25', VII: 'dois_ou_mais', VIII: 'inexistente', IX: 'nao_identificado', X: 'acima_1_5m', XI: 'nao_lindeiro', XII: ok(3), XIII: ok(3), XIV: 'nao_signatario' };
const i = (id, v) => pontuar({ ...base, [id]: v }).itens[id];
test('14 critérios e soma', () => { assert.equal(T.criterios.length, 14); const r = pontuar(base); assert.equal(r.soma, 21); assert.equal(r.situacao, 'atinge o mínimo'); });
test('limites das larguras', () => {
  assert.deepEqual([5.9, 6, 9.9, 10].map((l) => i('I', ok(l))), [1, 3, 3, 5]);
  assert.deepEqual([5.9, 6, 9.9, 10].map((l) => i('I', ok(l, false))), [-2, -2, -2, 0]);
  assert.deepEqual([2.9, 3, 6.9, 7].map((l) => i('II', ok(l))), [1, 3, 3, 5]);
  assert.deepEqual([14, 15, 15.1].map((l) => i('XI', ok(l))), [0, 0, 3]);
  assert.deepEqual([3, 8, 15, 15.1].map((l) => i('XII', ok(l))), [1, 1, 1, 4]);
  assert.deepEqual([2.9, 3].map((l) => i('XIII', ok(l))), [0, 3]);
});
test('soma 15 fica abaixo; 16 atinge', () => {
  const r = { ...base, II: 'nao_lindeiro', VII: 'um' }; assert.equal(pontuar(r).soma, 15); assert.equal(pontuar(r).situacao, 'abaixo do mínimo');
  assert.equal(pontuar({ ...r, XIV: 'signatario' }).situacao, 'atinge o mínimo');
});
test('área protegida continua exposta com aceiro estreito ou sujo, mesmo com soma suficiente', () => {
  const r = pontuar({ ...base, I: ok(5), III: 'mais_de_uma_equipe' }); assert.ok(r.soma >= 16 && r.areaProtegidaExposta);
  assert.ok(pontuar({ ...base, I: ok(12, false) }).areaProtegidaExposta); assert.ok(!pontuar(base).areaProtegidaExposta);
});
test('critério sem resposta deixa incompleto', () => assert.equal(pontuar({ ...base, VIII: null }).situacao, 'incompleto'));
test('máximo preventivo', () => assert.deepEqual([maximoPreventivo(), maximoPreventivo({ lindeiros: false })], [28, 15]));
test('módulos fiscais: 645 municípios e porte em Marília', () => {
  const m = JSON.parse(readFileSync(new URL('../data/modulos-fiscais.json', import.meta.url))).municipios;
  assert.equal(Object.keys(m).length, 645);
  assert.deepEqual([m['Marília'], m.Bauru, m.Assis, m['Tupã'], m.Lins, m.Ourinhos], [14, 12, 20, 20, 22, 20]);
  assert.deepEqual([56, 57, 210, 211].map((ha) => porteCOMIF(ha, m['Marília']).porte), ['pequena', 'media', 'media', 'grande']);
});
