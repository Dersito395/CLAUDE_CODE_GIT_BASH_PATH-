import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../js/catalogo.js';
const B = JSON.parse(readFileSync(new URL('../data/risco.json', import.meta.url)));
const p = C.TIPOS.talhao.perguntas.find((x) => x.id === 'fontes');
test('toda resposta tem peso na metodologia', () => {
  assert.deepEqual(C.FONTES.map((f) => f.id).sort(), Object.keys(B.ignicao.forca).sort());
  for (const f of C.FONTES) for (const o of f.opcoes) assert.ok(o.id in B.ignicao.controle, `${f.id}.${o.id}`);
  for (const q of C.TIPOS.talhao.perguntas) { const t = B.propagacao[q.id]; if (t && q.opcoes) assert.deepEqual(q.opcoes.map((o) => o.id).sort(), Object.keys(t).sort(), q.id); }
});
test('fonte marcada sem resposta fica pendente', () => {
  assert.ok(!C.respondida(p, { fontes: { rodovia: '' } })); assert.ok(C.respondida(p, { fontes: { rodovia: 'bom', raio: 'presente' } })); assert.ok(C.respondida(p, { fontes: {} }));
});
test('resposta antiga sem sentido ("bem cuidado" para incêndio passado) pede confirmação, sem ser reinterpretada', () => {
  const d = { fontes: { historico_5_anos: 'bom', rodovia: 'parcial' } };
  assert.ok(!C.respondida(p, d)); assert.equal(C.valorTexto(p, d), 'Já pegou fogo nos últimos 5 anos (falta responder); Rodovia (roçada em parte)');
});
test('erosão tem legenda em cada termo', () => { for (const t of ['talhao', 'trecho']) for (const o of C.TIPOS[t].perguntas.find((x) => x.id === 'erosao').opcoes.slice(1)) assert.ok(o.dica); });
