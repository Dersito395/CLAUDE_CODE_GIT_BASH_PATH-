// Piloto: compara o nível do app com o de quem vistoriou e reúne o que falhou, sem dados pessoais.
import * as D from './motor.js';
import * as C from './catalogo.js';
import * as G from './geo.js';
import { VERSAO_APP, esc, num } from './ui.js';

const ix = (n) => D.NIVEIS.indexOf(n);
// "Cego": a pessoa respondeu antes de ver o nível do app.
export function comparar(v, diag) {
  const l = diag.talhoes.filter((t) => t.item.dados.olhar).map((t) => { const q = t.item.dados, cego = !!v.pilotoCego && (!v.viuRiscoEm || (!!q._olharEm && q._olharEm < v.viuRiscoEm)); return { n: t.item.numero, item: t.item, olhar: q.olhar, app: t.nivel, dif: t.nivel === D.NV ? null : ix(t.nivel) - ix(q.olhar), cego }; }), k = l.filter((x) => x.cego && x.dif !== null);
  return { linhas: l, total: k.length, iguais: k.filter((x) => x.dif === 0).length, menor: k.filter((x) => x.dif < 0).length, maior: k.filter((x) => x.dif > 0).length };
}
export const PERGUNTAS = [['gps', 'O GPS e a trilha funcionaram na volta inteira?', [['sim', 'Sim'], ['parte', 'Em parte'], ['nao', 'Não']]], ['sol', 'Deu para ler a tela sob sol?', [['sim', 'Sim'], ['parte', 'Com esforço'], ['nao', 'Não']]], ['mapa', 'O mapa serviu para marcar os pontos?', [['sim', 'Sim'], ['parte', 'Em parte'], ['nao', 'Não']]], ['perda', 'Algum dado se perdeu?', [['nao', 'Não'], ['sim', 'Sim']]], ['plano', 'O plano de ação faz sentido para esta fazenda?', [['sim', 'Sim'], ['parte', 'Em parte'], ['nao', 'Não']]], ['produtor', 'O produtor entendeu o plano de emergência?', [['sim', 'Sim'], ['parte', 'Em parte'], ['nao', 'Não'], ['na', 'Não mostrei']]]];
const horas = (ms) => `${Math.floor(ms / 3600000)}h${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}`;
const duracao = (itens) => { const t = itens.map((i) => Date.parse(i.criadoEm)).filter(Boolean); return t.length > 1 ? Math.max(...t) - Math.min(...t) : 0; };
const falta = (x) => x.dif === null ? '' : x.dif === 0 ? 'Igual' : x.dif < 0 ? 'App viu menos risco' : 'App viu mais risco';

export function telaPiloto(x) {
  if (!x.naTela('piloto')) return; const { S, app, topo, linhaTopo, rota } = x, v = S.v, p = v.piloto || {}, d = D.diagnosticar(v, S.itens, S.risco, 'seca'), c = comparar(v, d), sem = d.talhoes.filter((t) => !t.item.dados.olhar).length, ver = !!v.viuRiscoEm, t = duracao(S.itens);
  app.innerHTML = `${topo('Piloto', linhaTopo(), rota('mais'))}<section class="corpo"><p class="mudo">Serve para ajustar o app, não vai para o cliente.</p>
  <h2>O app e o seu olhar</h2>${sem ? `<p class="estado">Falta a sua opinião em ${sem} talhão${sem > 1 ? 'ões' : ''}.${ver ? '' : ' Responda no registro de cada um, antes de abrir a aba Risco.'}</p>` : ''}
  ${!ver ? `<p class="info">Os níveis do app aparecem aqui depois que você abrir a aba <b>Risco</b>. Até lá ficam escondidos, para a sua opinião ser independente.</p>` : c.linhas.length ? `<p class="info"><b>${c.iguais} de ${c.total}</b> iguais · app viu menos risco em <b>${c.menor}</b> · mais risco em <b>${c.maior}</b></p>${c.linhas.map((l) => `<button class="cartao" data-a="ir" data-h="#/v/${v.id}/item/${l.item.id}"><b>${esc(C.tituloItem(l.item))}</b><span>Você: <b style="display:inline">${l.olhar}</b> · App: <b style="display:inline">${l.app}</b></span><span class="${l.dif < 0 ? 'atencao' : 'mudo'}">${falta(l)}${l.cego ? '' : `${l.dif === null ? '' : ' · '}respondido depois de ver o app, não conta`}</span></button>`).join('')}` : '<p class="mudo">Nenhuma opinião registrada.</p>'}
  ${c.menor ? '<p class="atencao">Casos em que o app viu menos risco são os mais importantes. Explique abaixo.</p>' : ''}
  <label class="campo">Onde discordou, por quê?<textarea rows="4" data-v="piloto.motivo">${esc(p.motivo || '')}</textarea></label>
  <h2>Uso em campo</h2>${t ? `<p>Tempo entre o primeiro e o último registro: <b>${horas(t)}</b></p>` : ''}${PERGUNTAS.map(([i, q, o]) => `<div class="cartao"><b>${q}</b><div class="seg">${o.map(([k, n]) => `<button data-a="piloto-resp" data-i="${i}" data-k="${k}" class="${p[i] === k ? 'on' : ''}" aria-pressed="${p[i] === k}">${n}</button>`).join('')}</div></div>`).join('')}
  <label class="campo">Celular e navegador<input data-v="piloto.aparelho" value="${esc(p.aparelho || '')}" placeholder="Ex.: Galaxy A54, Chrome" /></label><label class="campo">O que travou, confundiu ou faltou?<textarea rows="4" data-v="piloto.problemas">${esc(p.problemas || '')}</textarea></label>
  <button class="btn prim largo" data-a="piloto-enviar">Gerar resultado do piloto</button><p class="mudo">O arquivo leva respostas e níveis, sem nome do cliente, da fazenda ou localização. Não escreva nomes de pessoas nos campos acima.</p></section>`;
}

// Só o necessário para calibrar: nada de nomes, textos livres da vistoria ou coordenadas.
export function dadosPiloto(v, itens, B, regras, medidas, porte) {
  const limpo = (i) => Object.fromEntries(C.ativas(i.tipo, i.dados).filter((p) => p.tipo !== 'texto' && p.tipo !== 'data' && p.id !== 'valor').map((p) => [p.id, i.dados[p.id] ?? (i.dados._ns?.[p.id] ? 'nao_sei' : null)])), hoje = D.diagnosticar(v, itens, B, 'hoje'), seca = D.diagnosticar(v, itens, B, 'seca'), c = comparar(v, seca);
  const res = (t) => ({ nivel: t.nivel, min: t.min, max: t.max, I: +t.b.I.toFixed(1), P: +t.b.P.toFixed(1), C: +t.b.C.toFixed(1), R: +t.b.R.toFixed(1), situacoes: t.b.gatilhos, falta: t.falta.map((f) => f.split(':').slice(-1)[0].trim()) });
  return { formato: 'fc-florestal-piloto', versao: 1, app: VERSAO_APP, pesos: B.versao, regras: regras.versao, medidas: medidas.versao, mes: v.data.slice(0, 7), porte: porte && { tamanho: porte.id, hectares: Math.round(porte.ha) }, culturas: v.imovel.culturas, comparacao: { total: c.total, iguais: c.iguais, menor: c.menor, maior: c.maior }, tempoMin: Math.round(duracao(itens) / 60000), divisa: seca.cobertura && Math.round((seca.cobertura.coberto / seca.cobertura.total) * 100),
    talhoes: seca.talhoes.map((t) => { const l = c.linhas.find((y) => y.item === t.item); return { n: t.item.numero, ha: +t.area.toFixed(1), olhar: l?.olhar || null, independente: l?.cego ?? null, seca: res(t), hoje: res(hoje.talhoes.find((h) => h.item === t.item)), divisas: t.trechos.map((y) => y.numero), bens: t.bens.map((y) => y.numero), dados: limpo(t.item) }; }),
    outros: itens.filter((i) => i.tipo !== 'talhao' && i.tipo !== 'ponto').map((i) => ({ tipo: i.tipo, n: i.numero, ...(i.geom.type === 'LineString' ? { metros: Math.round(G.comprimento(i.geom.coordinates)) } : {}), gps: i.origem === 'gps' ? Math.round(i.precisao || 0) : null, dados: limpo(i) })), condicoes: v.condicoes || {}, normas: v.normas || {}, plano: v.plano ? { retiradas: Object.entries(v.plano.reg).filter(([, r]) => r.fora).map(([k]) => k.split(':')[0]), acrescentadas: v.plano.extras.length } : null, uso: v.piloto || {} };
}
export function arquivoPiloto({ S, porte }) { const o = dadosPiloto(S.v, S.itens, S.risco, S.regras, S.medidas, porte()); return { blob: new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }), nome: `piloto-${o.culturas[0] || 'fazenda'}-${S.v.data}.json` }; }
