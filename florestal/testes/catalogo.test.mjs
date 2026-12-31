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
test('"Não sei" é diferente de pergunta em branco, mas nenhum dos dois conta como verificado', () => {
  const d = { tipo: 'acude', seca: null, acesso: 'sim', _ns: { seca: true } };
  assert.deepEqual(C.emBranco('agua', d).map((x) => x.id), ['captacao']); assert.deepEqual(C.aConfirmar('agua', d).map((x) => x.id), ['seca']); assert.equal(C.faltam('agua', d).length, 2);
});
test('versão mostrada na tela é a mesma do cache', () => { const l = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'); assert.equal(l('../js/ui.js').match(/VERSAO_APP = '(\d+)'/)[1], l('../sw.js').match(/fc-florestal-v(\d+)/)[1]); });
test('"Outra" só conta com o texto escrito', () => { const q = C.TIPOS.talhao.perguntas[0]; assert.ok(!C.respondida(q, { vegetacao: 'outra' })); assert.ok(C.respondida(q, { vegetacao: 'outra', vegetacao_outro: 'Seringueira' })); assert.equal(C.valorTexto(q, { vegetacao: 'outra', vegetacao_outro: 'Seringueira' }), 'Seringueira'); });
