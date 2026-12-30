// Cálculo de referência dos 14 critérios da Portaria CFA 16/2017 (dados em data/cana-cfa16.json).
import { readFileSync } from 'node:fs';
export const T = JSON.parse(readFileSync(new URL('../data/cana-cfa16.json', import.meta.url)));

export function pontuar(r) {
  let soma = 0; const itens = {}; const faltando = []; const avisos = [];
  for (const c of T.criterios) {
    const v = r[c.id];
    if (c.soSeLindeiro && v === 'nao_lindeiro') { itens[c.id] = 0; continue; }
    if (v == null) { faltando.push(c.id); continue; }
    if (c.tipo === 'situacao') {
      if (!(v in c.opcoes)) throw new Error(`Critério ${c.id}: ${v}`);
      itens[c.id] = c.opcoes[v];
    } else {
      const f = c.faixas.find((x) => v.largura >= x.min && (x.ate == null || v.largura < x.ate));
      itens[c.id] = v.adequada ? f.adequada : f.inadequada;
      if (c.id === 'XII' && v.largura > 3 && v.largura <= 15) avisos.push('XII: largura sem pontuação definida na norma');
    }
    soma += itens[c.id];
  }
  // Critério I, orientações 4 e 6: área protegida atingida é autuada mesmo com soma suficiente
  const p = r.I; const areaProtegidaExposta = !!p && p !== 'nao_lindeiro' && (p.largura < 6 || !p.adequada);
  return { soma, itens, faltando, avisos, areaProtegidaExposta,
    situacao: faltando.length ? 'incompleto' : soma < T.minimoSemNexo ? 'abaixo do mínimo' : 'atinge o mínimo' };
}

// Máximo que se consegue garantir antes de qualquer incêndio.
export function maximoPreventivo({ lindeiros = true } = {}) {
  return T.criterios.filter((c) => c.antesDoIncendio && (lindeiros || !c.soSeLindeiro))
    .reduce((s, c) => s + Math.max(...(c.tipo === 'situacao' ? Object.values(c.opcoes) : c.faixas.map((f) => f.adequada))), 0);
}
