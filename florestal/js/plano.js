// Plano de ação: cada ação nasce de um achado e tem o efeito recalculado pelo motor. Só calcula.
import * as D from './motor.js';
import * as G from './geo.js';
import * as C from './catalogo.js';

export const PRIOS = { imediato: 'Imediato', antes_da_seca: 'Antes da seca', proximo_ciclo: 'Próximo ciclo', melhoria: 'Melhoria contínua' };
const OP = Object.keys(PRIOS), iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function prazo(prio, hoje = new Date(), limite = null) {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()), m = d.getMonth() + 1, mais = (n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  let r = { imediato: () => mais(7), antes_da_seca: () => (m >= 6 && m <= 10 ? mais(15) : new Date(d.getFullYear() + (m > 10 ? 1 : 0), 4, 31)), proximo_ciclo: () => { const a = new Date(d.getFullYear(), 3, 30); while (a < mais(120)) a.setFullYear(a.getFullYear() + 1); return a; }, melhoria: () => mais(365) }[prio]();
  r = iso(r); return limite && limite > iso(d) && r > limite ? limite : r;
}
const val = (t, k) => t?.[k] ?? 0;

// ---------- gerar ----------
export function gerarAcoes(v, itens, B, regras, P, porteId, { equipe = 5, pacote = 'essencial' } = {}) {
  const d = D.diagnosticar(v, itens, B, 'seca'), conf = porteId ? D.conformidade(v, itens, regras, porteId) : null, ac = [], por = (t) => itens.filter((i) => i.tipo === t), nome = C.tituloItem, prop = B.propagacao;
  const add = (id, x) => ac.push({ id, regras: [], itens: [], efeito: [], vida: false, prio: 'antes_da_seca', alvo: null, aviso: '', ...x });
  const patch = (i, dados) => ({ id: i.id, dados });

  for (const t of d.talhoes) {
    const i = t.item, x = i.dados, tipo = x.vegetacao;
    if (D.classe(t.a.P, B) === 'Alto' || D.classe(t.a.P, B) === 'Crítico') {
      const [k, m] = Object.entries(P.vegetacao).find(([, y]) => y.tipos.includes(tipo)) || []; if (m) {
        const muda = Object.fromEntries(Object.entries(m.alvo).filter(([c, a]) => val(prop[c], a) < val(prop[c], x[c])));
        if (k === 'nativa' || Object.keys(muda).length) add(`veg:${i.id}`, { titulo: m.titulo, local: nome(i), alvo: i.id, problema: 'Vegetação que espalha o fogo com força na seca.', medida: m.medida, efeito: Object.keys(muda).length ? [patch(i, muda)] : [], itens: m.preco ? [{ chave: m.preco, qtd: +t.area.toFixed(1) }] : [], aviso: k === 'nativa' ? 'Depende de orientação técnica e pode exigir autorização ambiental.' : x.erosao && x.erosao !== 'nao' ? 'Há erosão: não deixar o solo nu.' : '' });
      }
    }
    for (const [f, c] of Object.entries(x.fontes || {})) {
      const m = P.fontes[f]; if (!m || c === m.para || (B.ignicao.controle[c] ?? 1) <= 0.3) continue; const F = C.FONTES.find((y) => y.id === f);
      add(`fonte:${i.id}:${f}`, { titulo: f === 'historico_5_anos' ? 'Apurar incêndios anteriores' : `Reduzir risco: ${F.nome.toLowerCase()}`, local: nome(i), alvo: i.id, problema: `${F.nome}: ${C.opcaoFonte(f, c)?.nome.toLowerCase() || 'sem cuidado'}.`, medida: m.medida, prio: f === 'queima_lixo' ? 'imediato' : 'antes_da_seca', regras: f === 'queima_lixo' ? ['COM-01'] : f === 'maquinas' ? ['COM-13'] : [], efeito: m.para ? [patch(i, { fontes: { [f]: m.para } })] : [] });
    }
  }
  for (const t of d.trechos) {
    const i = t.item, x = i.dados, tem = x['aceiro.existe'], sem = B.campo.semCombustivel; if (tem !== 'sim' && tem !== 'nao') continue;
    const H = B.campo.alturaMetros, alt = Math.max(H[x['vizinho.altura']] && !sem.includes(x['vizinho.vegetacao']) ? H[x['vizinho.altura']] : 0, H[x['dentro.altura']] && !sem.includes(x['dentro.vegetacao']) ? H[x['dentro.altura']] : 0);
    const alvo = Math.min(P.alvos.aceiroMax, Math.max(P.alvos.aceiroMin, Math.ceil(P.alvos.aceiroRazaoAltura * alt))), larg = tem === 'sim' ? x['aceiro.larguraMinima'] ?? null : 0, L = G.comprimento(i.geom.coordinates);
    const ruim = tem === 'nao' || (larg !== null && larg < alvo) || ['parcial', 'sujo'].includes(x['aceiro.limpeza']) || ['poucas_falhas', 'interrompido'].includes(x['aceiro.continuidade']);
    if (alt && ruim && D.NIVEIS.indexOf(t.max) >= 1) {
      const er = x.erosao && x.erosao !== 'nao', ing = ['20_40', 'acima_40'].includes(x['dentro.declive']), nat = ['mata', 'cerrado', 'varzea'], perto = nat.includes(x['dentro.vegetacao']) || nat.includes(x['vizinho.vegetacao']), rocar = er || ing, falta = [];
      if (tem === 'nao') falta.push(`${rocar ? 'abrir faixa roçada' : 'abrir aceiro'} de ${alvo} m`); else { if (larg !== null && larg < alvo) falta.push(`alargar de ${larg.toLocaleString('pt-BR')} para ${alvo} m`); if (x['aceiro.limpeza'] !== 'limpo') falta.push('limpar'); if (x['aceiro.continuidade'] !== 'sem_interrupcao') falta.push('fechar as falhas'); }
      const novo = Math.max(0, alvo - (larg || 0)), its = []; if (novo) its.push({ chave: rocar ? 'aceiro_manut' : 'aceiro_novo', qtd: Math.round(L * novo) }); if (tem === 'sim' && x['aceiro.limpeza'] !== 'limpo' && larg) its.push({ chave: 'aceiro_manut', qtd: Math.round(L * larg) });
      add(`aceiro:${i.id}`, { titulo: tem === 'nao' ? (rocar ? 'Abrir faixa roçada na divisa' : 'Abrir aceiro na divisa') : 'Adequar o aceiro', local: nome(i), alvo: i.id, problema: tem === 'nao' ? 'Divisa sem nenhuma barreira ao fogo.' : 'O aceiro atual segura pouco o fogo.', medida: `${falta.join(', ').replace(/^./, (c) => c.toUpperCase())}, em ${Math.round(L).toLocaleString('pt-BR')} m de divisa. Manter limpo toda a seca.${rocar ? ' Usar roçada, sem raspar o solo, por causa da erosão ou da inclinação.' : ''}`, regras: ['COM-04'], itens: its, aviso: perto ? 'Há vegetação nativa junto à divisa: consultar o órgão ambiental antes.' : '',
        efeito: [patch(i, { 'aceiro.existe': 'sim', 'aceiro.larguraMinima': Math.max(larg || 0, alvo), 'aceiro.limpeza': rocar && x['aceiro.limpeza'] !== 'limpo' ? 'parcial' : 'limpo', 'aceiro.continuidade': 'sem_interrupcao' })] });
    }
    const fz = Object.keys(x['vizinho.fontes'] || {}).filter((f) => f !== 'raio'); if (x.coopera !== 'sim' && (fz.length || D.NIVEIS.indexOf(t.max) >= 2)) add(`vizinho:${i.id}`, { titulo: 'Combinar prevenção com o vizinho', local: nome(i), alvo: i.id, problema: 'Parte do perigo está do outro lado da cerca.', medida: 'Conversar com o vizinho, mostrar o mapa de risco, combinar limpeza dos dois lados e troca de contatos. Registrar por escrito.', regras: ['TEC-06', 'COM-17'], aviso: 'O efeito não foi somado ao cenário "depois do plano", porque depende do vizinho.' });
  }
  for (const i of por('bem')) {
    const x = i.dados, gente = ['moradia', 'trabalhadores'].includes(x.tipo);
    if (gente && x.saidas != null && Number(x.saidas) < 2) add(`saida:${i.id}`, { titulo: 'Criar segunda saída', local: nome(i), alvo: i.id, vida: 3, prio: 'imediato', problema: `${Number(x.saidas) ? 'Uma só saída' : 'Nenhuma saída'} para quem está no local.`, medida: 'Abrir um segundo caminho, para lado diferente, livre e sinalizado. Até ficar pronto: definir área segura sem vegetação e retirar as pessoas cedo em dia crítico.', regras: ['TEC-01'], itens: [{ chave: 'saida', qtd: 1 }], efeito: [patch(i, { saidas: '2' })] });
    if (x.mobilidade === 'sim') add(`retirada:${i.id}`, { titulo: 'Plano de retirada assistida', local: nome(i), alvo: i.id, vida: 2, prio: 'imediato', problema: 'Há pessoas que não saem sozinhas.', medida: 'Definir quem ajuda cada pessoa, com qual veículo e para onde. Treinar antes da seca.' });
    if (['parcial', 'exposto'].includes(x.exposicao) && ['moradia', 'trabalhadores', 'animais_confinados', 'galpao_maquinas', 'combustivel_glp', 'silo_armazem', 'irrigacao_energia'].includes(x.tipo)) add(`faixa:${i.id}`, { titulo: 'Limpar em volta', local: nome(i), alvo: i.id, vida: gente || x.tipo === 'combustivel_glp', prio: 'imediato', problema: x.exposicao === 'exposto' ? 'Vegetação seca encostando.' : 'Limpo só em alguns lados.', medida: 'Retirar capim, folhas e entulho em toda a volta e manter assim na seca. Limpar telhado e calhas e fechar frestas por onde entram fagulhas. A largura deve ser definida pelo responsável técnico.', regras: x.tipo === 'combustivel_glp' ? ['TEC-03'] : ['TEC-02'], itens: [{ chave: 'faixa_construcao', qtd: 1 }], efeito: [patch(i, { exposicao: 'protegido' })] });
  }
  for (const i of por('recurso')) { const x = i.dados; if (x.teste === 'nao' || x.condicao === 'ruim') add(`reparo:${i.id}`, { titulo: 'Reparar e testar equipamento', local: nome(i), alvo: i.id, problema: 'Não funcionou no teste ou está quebrado.', medida: 'Reparar ou substituir, testar e anotar a data. Repetir o teste todo mês na seca.', regras: ['COM-05'], itens: [{ chave: 'reparo', qtd: 1 }], efeito: [patch(i, { teste: 'sim' })] }); else if (x.teste === 'nao_testado') add(`teste:${i.id}`, { titulo: 'Testar equipamento', local: nome(i), alvo: i.id, prio: 'imediato', problema: 'Ninguém confirmou se funciona.', medida: 'Ligar, acionar e anotar o resultado. Atualizar a vistoria.', regras: ['COM-05'] }); }

  const bons = (ts) => por('recurso').filter((i) => ts.includes(i.dados.tipo) && i.dados.teste === 'sim').reduce((s, i) => s + (Number(i.dados.quantidade) || 0), 0), compra = [];
  for (const n of ['essencial', 'recomendado', 'avancado']) { for (const e of P.pacotes[n]) { const q = (e.fixo ?? Math.ceil(equipe * e.porPessoa)) - bons(e.tipos); if (q > 0) compra.push({ chave: e.chave, qtd: q, espec: e.espec }); } if (n === pacote) break; }
  if (compra.length) add('equipamentos', { titulo: 'Completar os equipamentos de primeira resposta', local: 'Fazenda', problema: `Falta equipamento aprovado em teste para uma equipe de ${equipe} pessoas.`, medida: 'Adquirir o que falta, guardar em local único e sinalizado e testar todo mês na seca. Pode ser compartilhado com vizinhos, sindicato ou cooperativa.', regras: ['COM-05', 'COM-19', ...(pacote !== 'essencial' ? ['COM-07'] : [])], itens: compra, efeito: [{ novo: compra.map((c) => ({ tipo: 'recurso', numero: 0, dados: { tipo: c.chave, quantidade: c.qtd, teste: 'sim', condicao: 'bom' } })) }], aviso: 'Só comprar o que a equipe sabe usar e consegue manter.' });
  const nn = v.normas || {}; if (nn['COM-03'] === 'nao' || nn['COM-18'] === 'nao') add('treinamento', { titulo: 'Treinar a equipe e definir um responsável', local: 'Fazenda', vida: true, problema: 'Não há equipe treinada.', medida: 'Treinar proprietário e funcionários com entidade credenciada, nomear o responsável e registrar presença e validade. Incluir simulado de saída.', regras: ['COM-03', 'COM-18', 'COM-11'], itens: [{ chave: 'treinamento', qtd: 1 }], efeito: [{ normas: { 'COM-03': 'sim', 'COM-18': 'sim' } }] });
  const ag = por('agua'), boa = ag.some((i) => i.dados.seca === 'sim' && i.dados.acesso === 'sim' && i.dados.captacao && i.dados.captacao !== 'sem_meio'), cand = ag.find((i) => i.dados.seca === 'sim');
  if (!boa && (v.naoExiste?.agua || ag.some((i) => i.dados.seca))) add('agua', { titulo: cand ? 'Dar acesso e captação ao ponto de água' : 'Garantir água para a seca', local: cand ? nome(cand) : 'Fazenda', alvo: cand?.id || null, problema: cand ? 'Há água, mas o caminhão não consegue usar.' : 'Não há água confirmada de maio a outubro.', medida: cand ? 'Abrir acesso e espaço de manobra e deixar motobomba e engates disponíveis.' : 'Instalar reservatório ou adequar ponto de captação, com acesso de caminhão e bomba.', regras: ['TEC-04', 'COM-16'], itens: [{ chave: 'agua', qtd: 1 }], efeito: cand ? [patch(cand, { acesso: 'sim', captacao: 'motobomba' })] : [{ novo: [{ tipo: 'agua', numero: 0, dados: { tipo: 'reservatorio', seca: 'sim', acesso: 'sim', captacao: 'motobomba' } }] }] });
  for (const i of por('rota')) { const x = i.dados, p = []; if (x.situacao === 'obstruida') p.push('desobstruir'); if (x.caminhao === 'nao') p.push('adequar para a passagem do caminhão'); if (x.trancada === 'sim') p.push('deixar chave com mais de uma pessoa e cópia em local combinado'); if (x.sinalizada === 'nao') p.push('sinalizar'); if (p.length) add(`rota:${i.id}`, { titulo: 'Corrigir rota ou acesso', local: nome(i), alvo: i.id, vida: x.situacao === 'obstruida' ? 2 : false, prio: x.situacao === 'obstruida' ? 'imediato' : 'antes_da_seca', problema: 'Atrasa a saída das pessoas ou a chegada do socorro.', medida: p.join('; ').replace(/^./, (c) => c.toUpperCase()) + '.', regras: ['TEC-05'], itens: [...(x.caminhao === 'nao' ? [{ chave: 'acesso', qtd: 1 }] : []), ...(x.sinalizada === 'nao' ? [{ chave: 'sinalizacao', qtd: 1 }] : [])] }); }

  // exigências e recomendações ainda sem ação própria
  if (conf) for (const c of conf.lista) {
    const r = c.regra; if (!['vermelho', 'amarelo', 'azul'].includes(c.status) || P.semAcao.includes(r.id) || ac.some((a) => a.regras.includes(r.id)) || !P.regras[r.id]) continue;
    add(`regra:${r.id}`, { titulo: r.titulo, local: 'Fazenda', problema: c.alerta || r.explicacao, medida: P.regras[r.id], prio: r.prioridade, vida: r.vidaEmRisco && r.prioridade === 'imediato', regras: [r.id], itens: r.id === 'COM-08' ? [{ chave: 'plano_mif', qtd: 1 }] : [] });
  }
  for (const a of ac) {
    const ls = (conf?.lista || []).filter((c) => a.regras.includes(c.regra.id) && c.obrigatoria === true && ['vermelho', 'amarelo'].includes(c.status));
    a.obrigatoria = ls.length > 0; a.base = ls.length ? ls.map((c) => `${regras.fontes.find((f) => f.id === c.regra.fonte).sigla}, ${c.regra.item}`).join('; ') : 'Recomendação técnica'; a.limite = ls.some((c) => c.regra.fonte === 'COMIF-3') ? regras.porte.prazoAdequacao : null;
  }
  return { acoes: ac, base: d, conf };
}

// ---------- simular ----------
export function aplicar(v, itens, acoes) {
  const v2 = structuredClone(v), it = structuredClone(itens); v2.normas ||= {};
  for (const a of acoes) for (const e of a.efeito || []) {
    if (e.normas) Object.assign(v2.normas, e.normas); if (e.novo) it.push(...e.novo.map((n, k) => ({ id: `${a.id}#${k}`, fotos: [], geom: { type: 'Point', coordinates: [0, 0] }, ...structuredClone(n) })));
    if (e.id) { const i = it.find((x) => x.id === e.id); if (i) { const { fontes, ...d } = e.dados; Object.assign(i.dados, d); if (fontes) i.dados.fontes = { ...i.dados.fontes, ...fontes }; } }
  }
  return { v: v2, itens: it };
}
export const simular = (v, itens, B, acoes) => { const x = aplicar(v, itens, acoes); return D.diagnosticar(x.v, x.itens, B, 'seca'); };
const peso = (d) => { const a = d.talhoes.reduce((s, t) => s + t.area, 0) || 1; return d.talhoes.reduce((s, t) => s + t.b.ordem * t.area, 0) / a; };
// Efeito de cada ação sozinha: queda média ponderada pela área e quantos talhões mudam de nível.
export function efeitos(v, itens, B, acoes, base) {
  const p0 = peso(base), n0 = new Map(base.talhoes.map((t) => [t.item.id, D.NIVEIS.indexOf(t.max)]));
  for (const a of acoes) { if (!a.efeito.length) { a.queda = 0; a.descem = 0; continue; } const d = simular(v, itens, B, [a]); a.queda = Math.max(0, p0 - peso(d)); a.descem = d.talhoes.filter((t) => D.NIVEIS.indexOf(t.max) < n0.get(t.item.id)).length; }
  return acoes;
}

// Pior talhão pelo que já é certo; "podeChegar" avisa se um talhão sem dados pode ser ainda pior.
export function piorTalhao(d) {
  const n = (x) => D.NIVEIS.indexOf(x), p = d.talhoes.reduce((m, z) => (!m || n(z.min) > n(m.min) || (n(z.min) === n(m.min) && m.nivel === D.NV && z.nivel !== D.NV) ? z : m), null); if (!p) return null;
  const mx = d.talhoes.reduce((m, z) => Math.max(m, n(z.max)), 0); return { t: p, podeChegar: p.nivel !== D.NV && mx > n(p.nivel) ? D.NIVEIS[mx] : null };
}
// ---------- custo e ordem ----------
export function custo(a, reg, precos) {
  if (reg?.custoMin != null || reg?.custoMax != null) { const x = reg.custoMin ?? reg.custoMax, y = reg.custoMax ?? reg.custoMin; return { min: Math.min(x, y), max: Math.max(x, y), manual: true }; }
  if (!a.itens?.length) return null; let min = 0, max = 0; const falta = [];
  for (const i of a.itens) { const p = precos?.[i.chave]; if (p?.min == null && p?.max == null) { falta.push(i.chave); continue; } const x = p.min ?? p.max, y = p.max ?? p.min; min += i.qtd * Math.min(x, y); max += i.qtd * Math.max(x, y); }
  return falta.length === a.itens.length ? { falta } : { min, max, falta };
}
export function ordenar(acoes, reg, precos) {
  const q = (a) => OP.indexOf(reg[a.id]?.prio || a.prio), cs = acoes.filter((a) => a.queda > 0), porReal = cs.length && cs.every((a) => { const c = custo(a, reg[a.id], precos); return c && c.max > 0 && !c.falta?.length; });
  const ef = (a) => (porReal && a.queda > 0 ? a.queda / custo(a, reg[a.id], precos).max : a.queda || 0);
  return [...acoes].sort((a, b) => q(a) - q(b) || b.vida - a.vida || (b.obrigatoria ? 1 : 0) - (a.obrigatoria ? 1 : 0) || ef(b) - ef(a) || a.id.localeCompare(b.id));
}
