// node --test florestal/ferramentas/calculo-referencia.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, NIVEIS, avaliar, exemplo, trecho, porteCOMIF, propagacao, resposta, classe } from './calculo-referencia.mjs';

const ix = (r) => NIVEIS.indexOf(r.nivel);
test('1. pasto seco contínuo, sem aceiro, junto à rodovia: ignição e propagação altas', () => {
  const t = exemplo('seca'); t.trechos[0].aceiro = null; t.fontes.push({ tipo: 'rodovia', controle: 'nenhum' });
  const r = avaliar(t); assert.ok(r.I >= 50 && r.P >= 50, `${r.I} ${r.P}`);
});
test('2. pasto rebaixado e aceiro limpo reduzem a propagação', () => {
  const a = avaliar(exemplo('seca')), d = avaliar(exemplo('depois'));
  assert.ok(d.P < a.P && d.trechos[0].entra.passagem < a.trechos[0].entra.passagem);
});
test('3. moradia com saída única junto a combustível contínuo: crítico mesmo com ignição baixa e resposta boa', () => {
  const t = exemplo('depois'); t.saidas = 1; t.fontes = []; t.bens.push({ tipo: 'moradia', exposicao: 'protegido' });
  const r = avaliar(t); assert.equal(r.nivel, 'Crítico'); assert.ok(r.gatilhos.includes('G1'));
});
test('4. dado ausente vira não verificado, nunca baixo', () => {
  for (const campo of ['carga', 'altura', 'vertical', 'continuidade', 'secura', 'declive', 'vento']) {
    const t = exemplo('hoje'); t.vegetacao[campo] = null; assert.equal(avaliar(t).nivel, 'Não verificado', campo);
  }
  const s = exemplo('hoje'); s.fontes = null; assert.equal(avaliar(s).nivel, 'Não verificado');
  const b = exemplo('hoje'); b.bens = null; assert.equal(avaliar(b).nivel, 'Não verificado');
  const v = exemplo('hoje'); v.trechos[0].vizinho.carga = null; assert.equal(avaliar(v).nivel, 'Não verificado');
  const q = exemplo('hoje'); q.saidas = null; q.bens.push({ tipo: 'moradia', exposicao: 'protegido' }); assert.equal(avaliar(q).nivel, 'Não verificado', 'saídas');
  const a = exemplo('hoje'); a.trechos[0].aceiro = undefined; assert.equal(avaliar(a).nivel, 'Não verificado', 'aceiro');
});
test('5. equipamento que não passou no teste não conta', () => {
  const x = { recursos: 'adequado', agua: 'nenhum', pessoas: 'nenhum', tempo: 'nenhum' };
  assert.equal(resposta({ ...x, recursosTestados: false }), 0); assert.equal(resposta({ ...x, recursosTestados: true }), 30);
});
test('6. porte nos limites', () => {
  const p = (m) => porteCOMIF(m * 14, 14).porte;
  assert.deepEqual([3.9, 4, 4.1, 15, 15.1].map(p), ['pequena', 'pequena', 'media', 'media', 'grande']);
});
test('7. cana colhida × madura no vizinho muda a pressão', () => {
  const t = exemplo('seca').trechos[0];
  const m = trecho(t).entra.pressao;
  const c = trecho({ ...t, vizinho: { ...t.vizinho, carga: 'baixa', altura: 'ate_20cm', vertical: 'sem_escada' } }).entra.pressao;
  assert.ok(c < m);
});
test('melhorar qualquer medida nunca aumenta o risco (20 mil fazendas aleatórias)', () => {
  let s = 7; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const P = B.propagacao; const nomes = ['carga', 'altura', 'vertical', 'continuidade', 'secura', 'declive', 'vento'];
  const k = (o) => Object.keys(o).filter((x) => x !== 'descricao'); const pick = (a) => a[Math.floor(rnd() * a.length)];
  const melhor = (o, atual) => { const m = k(o).filter((x) => o[x] < o[atual]); return m.length ? pick(m) : atual; };
  const veg = () => Object.fromEntries(nomes.map((n) => [n, pick(k(P[n]))]));
  const fontes = () => Array.from({ length: Math.floor(rnd() * 4) }, () => ({ tipo: pick(k(B.ignicao.forca)), controle: pick(k(B.ignicao.controle)) }));
  const nivel = ['nenhum', 'parcial', 'adequado'];
  for (let i = 0; i < 20000; i++) {
    const v = veg(), f = fontes();
    const t = { vegetacao: v, fontes: f, saidas: pick([1, 2]),
      bens: Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ tipo: pick(k(B.consequencia.valor)), exposicao: pick(k(B.consequencia.exposicao)) })),
      trechos: [{ dentro: { ...v, fontes: f }, vizinho: { ...veg(), fontes: fontes() }, alturaM: pick([0.3, 1, 2, 3]),
        aceiro: { larguraMinima: pick([1, 3, 6, 10]), limpeza: pick(k(B.aceiro.limpeza)), continuidade: pick(k(B.aceiro.continuidade)) } }],
      resposta: { recursos: pick(nivel), recursosTestados: rnd() > 0.5, agua: pick(nivel), pessoas: pick(nivel), tempo: pick(nivel) } };
    const d = structuredClone(t); const a = d.trechos[0].aceiro;
    switch (i % 9) {
      case 0: { const n = pick(nomes); d.vegetacao[n] = melhor(P[n], v[n]); d.trechos[0].dentro[n] = d.vegetacao[n]; break; }
      case 1: a.larguraMinima += 5; break;
      case 2: a.limpeza = 'limpo'; break;
      case 3: a.continuidade = 'sem_interrupcao'; break;
      case 4: d.fontes = d.fontes.map((x) => ({ ...x, controle: 'bom' })); break;
      case 5: d.bens[0].exposicao = 'protegido'; break;
      case 6: d.resposta = { recursos: 'adequado', recursosTestados: true, agua: 'adequado', pessoas: 'adequado', tempo: 'adequado' }; break;
      case 7: d.saidas = 2; break;
      case 8: { const n = pick(nomes); d.trechos[0].vizinho[n] = melhor(P[n], t.trechos[0].vizinho[n]); break; }
    }
    const x = avaliar(t), y = avaliar(d);
    assert.ok(ix(y) <= ix(x) && y.ordem <= x.ordem + 1e-9, JSON.stringify([i % 9, x.nivel, y.nivel, t, d]));
  }
});
test('vizinho crítico impede nível Baixo, mesmo com aceiro e resposta bons', () => {
  const r = avaliar(exemplo('depois')); assert.equal(r.nivel, 'Moderado'); assert.deepEqual(r.gatilhos, ['G4']);
});
test('classes nos limites', () => assert.deepEqual([0, 24, 25, 49, 50, 74, 75, 100].map(classe), ['Baixo', 'Baixo', 'Moderado', 'Moderado', 'Alto', 'Alto', 'Crítico', 'Crítico']));
