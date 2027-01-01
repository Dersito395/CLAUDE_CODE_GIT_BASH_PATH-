import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../js/piloto.js';
import * as M from '../js/motor.js';
import { exemplo } from '../js/exemplo.js';
const J = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url))), B = J('../data/risco.json'), R = J('../data/regras.json'), PL = J('../data/plano.json');
const faz = (v0 = {}) => { const { v, itens } = exemplo('TECNICO-X'); Object.assign(v, { pilotoCego: true }, v0); for (const [n, o] of [[1, 'Alto'], [2, 'Alto'], [3, 'Baixo']]) Object.assign(itens.find((i) => i.tipo === 'talhao' && i.numero === n).dados, { olhar: o, _olharEm: '2027-01-02T10:00:00Z' }); return { v, itens, d: M.diagnosticar(v, itens, B) }; };
test('compara só opinião independente; não verificado fica fora', () => { const { v, d } = faz(), c = P.comparar(v, d); assert.deepEqual([c.total, c.iguais, c.menor, c.maior], [2, 0, 1, 1]); assert.equal(c.linhas.find((l) => l.n === 3).dif, null); });
test('opinião dada depois de ver o app não conta; vistoria antiga também não', () => { assert.equal(P.comparar(...(({ v, d }) => [v, d])(faz({ viuRiscoEm: '2027-01-02T09:00:00Z' }))).total, 0); assert.equal(P.comparar(...(({ v, d }) => [v, d])(faz({ viuRiscoEm: '2027-01-02T11:00:00Z' }))).total, 2); assert.equal(P.comparar(...(({ v, d }) => [v, d])(faz({ pilotoCego: undefined }))).total, 0); });
test('a opinião não muda o cálculo', () => { const a = faz(), b = exemplo('T'), d = M.diagnosticar(b.v, b.itens, B); assert.deepEqual(a.d.talhoes.map((t) => [t.nivel, t.b.ordem]), d.talhoes.map((t) => [t.nivel, t.b.ordem])); });
test('arquivo do piloto não leva nomes, textos nem localização', () => {
  const { v, itens } = faz(); Object.assign(v.cliente, { nome: 'FULANO-SECRETO', telefone: '14999990000' }); Object.assign(v.imovel, { nome: 'FAZENDA-SECRETA', car: 'SP-CAR-1', culturaOutra: 'CULTURA-X' }); v.emergencia = { coordenador: 'BELTRANO' };
  for (const i of itens) { i.dados.obs = 'OBS-SECRETA'; if (i.tipo === 'bem') i.dados.nome = 'CASA-DO-ZE'; if (i.tipo === 'recurso') Object.assign(i.dados, { operador: 'CICRANO', modelo: 'MODELO-Y' }); }
  const t = JSON.stringify(P.dadosPiloto(v, itens, B, R, PL, { id: 'grande', ha: 362.6 })); for (const s of ['SECRET', 'BELTRANO', 'CASA-DO-ZE', 'CICRANO', 'MODELO-Y', 'CULTURA-X', 'SP-CAR', 'TECNICO-X', '14999990000', 'Marília', '-50.', '-22.', 'Colônia']) assert.ok(!t.includes(s), s);
  assert.ok(t.includes('"olhar":"Alto"') && t.includes('"saidas":"1"'));
});
