// Motor de regras: lê a base (data/regras.json, editável na tela de administração),
// classifica a edificação e compara EXISTENTE × EXIGIDO × RECOMENDADO.
// Nenhuma exigência normativa está escrita aqui: tudo vem da base.

import { equipInfo, comodoInfo, riscoInfo, RISCOS, BOTIJOES, grupoAltura, classesDoComodo } from './catalogo.js';

const ORDEM = { vermelho: 4, amarelo: 3, azul: 2, cinza: 1, verde: 0 };
const PRIO = { imediato: 3, curto: 2, melhoria: 1 };
export const pior = (a, b) => (ORDEM[a] >= ORDEM[b] ? a : b);
const maiorPrio = (a, b) => (!a ? b : !b ? a : PRIO[a] >= PRIO[b] ? a : b);

export const ehCasa = (D) => D.edificacao.categoria === 'residencial_uni';

export function riscoAtivo(D, id) {
  const r = D.edificacao.riscos?.[id];
  return !!(r && r.ativo);
}
export function localDoRisco(D, id) {
  return D.edificacao.riscos?.[id]?.local || riscoInfo(id)?.localPadrao;
}
export function kgGLP(D) {
  const b = D.edificacao.riscos?.glp?.botijoes || {};
  return BOTIJOES.reduce((s, t) => s + (Number(b[t.id]) || 0) * t.kg, 0);
}

// ---------------- classificação ----------------
export function alturaConsiderada(D) {
  const e = D.edificacao;
  const pav = Math.max(1, Number(e.pavimentos) || 1);
  if (pav <= 1) return 0;
  const h = Number(e.altura);
  return Number.isFinite(h) && h > 0 ? h : (pav - 1) * 3;
}

// Levantamento pela fórmula do Anexo C da IT 14: qfi = Σ(Mi × Hi) ÷ Af
export function calcularLevantamento(lev, base) {
  const area = Number(lev?.area) || 0;
  const itens = (lev?.itens || []).map((i) => ({ ...i, mj: (Number(i.kg) || 0) * (Number(i.hi) || 0) }));
  const totalMJ = itens.reduce((s, i) => s + i.mj, 0);
  const qfi = area > 0 ? totalMJ / area : 0;
  const risco = qfi > 0 ? faixa(base.classificacao.riscoPorCarga.faixas, qfi) : null;
  return { area, itens, totalMJ, qfi, risco };
}

// População mínima pelo Anexo A da IT 42 (tabela da IT 11)
export function estimarLotacao(D, base) {
  const cfg = base.lotacao;
  const e = D.edificacao;
  const oc = base.ocupacoes.find((o) => o.id === e.ocupacaoId);
  if (!cfg || !oc) return null;
  const at = oc.atividades?.find((a) => a.id === e.atividadeId);
  const divisao = (at?.divisao || oc.divisao || '').split('/')[0].trim();
  const regra = cfg.regras.find((r) => (!r.ocupacoes || r.ocupacoes.includes(oc.id)) && (!r.grupos || r.grupos.includes(oc.grupo)) && (!r.divisoes || r.divisoes.includes(divisao)));
  if (!regra) return null;
  const comodos = D.comodos || [];
  if (regra.pessoasPorDormitorio) {
    const nq = comodos.filter((m) => m.tipo === 'quarto').length;
    if (!nq) return { total: null, regra, divisao, base: 'dormitorios', linhas: [], texto: regra.texto, referencia: cfg.referencia, nota: cfg.nota, aviso: 'Cadastre os quartos na etapa Cômodos para calcular.' };
    const dorm = nq + (nq <= 2 && comodos.some((m) => m.tipo === 'sala') ? 1 : 0);
    return { total: dorm * regra.pessoasPorDormitorio, regra, divisao, base: 'dormitorios', linhas: [{ nome: `${dorm} dormitório(s)`, pessoas: dorm * regra.pessoasPorDormitorio }], texto: regra.texto, referencia: cfg.referencia, nota: cfg.nota };
  }
  const apoio = cfg.comodosApoio;
  const comArea = comodos.filter((m) => Number(m.area) > 0 && !cfg.comodosSemPopulacao.includes(m.tipo));
  let linhas;
  let baseCalc;
  if (comArea.length) {
    baseCalc = 'comodos';
    linhas = comArea.map((m) => {
      const k = apoio && apoio.tipos.includes(m.tipo) && apoio.grupos.includes(oc.grupo) ? apoio.m2PorPessoa : regra.m2PorPessoa;
      return { nome: m.nome || m.tipo, area: Number(m.area), m2PorPessoa: k, pessoas: Math.ceil(Number(m.area) / k) };
    });
  } else {
    const area = Number(e.area) || 0;
    if (!area) return null;
    baseCalc = 'area';
    linhas = [{ nome: 'Área construída', area, m2PorPessoa: regra.m2PorPessoa, pessoas: Math.ceil(area / regra.m2PorPessoa) }];
  }
  return { total: linhas.reduce((s, l) => s + l.pessoas, 0), regra, divisao, base: baseCalc, linhas, texto: regra.texto, referencia: cfg.referencia, nota: cfg.nota, aviso: regra.aviso };
}

// Itens da base que ainda não foram conferidos pelo especialista (fora as regras)
export function secoesValidacao(base) {
  const c = base.classificacao || {};
  return [
    { id: 'ocupacoes', nome: 'Ocupações e atividades (grupo, divisão e carga de incêndio)', itens: base.ocupacoes || [] },
    { id: 'classificacao', nome: 'Classificação: altura, classe de risco, processos e lotação', itens: [c.altura, c.riscoPorCarga, ...(c.processos || []), c.vigencia, base.lotacao].filter(Boolean) },
    { id: 'verificacoesItem', nome: 'Verificações de equipamento (validade, Inmetro, altura, placa…)', itens: Object.values(base.verificacoesItem || {}).filter((x) => x && typeof x === 'object' && 'status' in x) },
  ];
}
export function statusClassificacao(cls, base) {
  const c = base.classificacao || {};
  const itens = [cls.ocupacao, c.altura, c.riscoPorCarga, cls.processo, cls.vigencia ? c.vigencia : null].filter(Boolean);
  return itens.length && itens.every((x) => x.status === 'VALIDADA') ? 'VALIDADA' : 'A VALIDAR';
}

function faixa(faixas, valor) {
  return faixas.find((f) => f.ate === null || valor <= f.ate) || faixas[faixas.length - 1];
}

export function classificar(D, base) {
  const e = D.edificacao;
  const oc = base.ocupacoes.find((o) => o.id === e.ocupacaoId) || null;
  const area = Number(e.area) || 0;
  const h = alturaConsiderada(D);
  const atividade = oc?.atividades?.find((a) => a.id === e.atividadeId) || null;
  const informada = Number(e.cargaInformada) || 0;
  const cargaTabela = Number(atividade?.cargaIncendio ?? oc?.cargaIncendio) || 0;
  const carga = informada > 0 ? informada : cargaTabela;
  const risco = oc && carga > 0 ? faixa(base.classificacao.riscoPorCarga.faixas, carga) : null;
  const divisao = atividade?.divisao || oc?.divisao || '';
  const grupoOc = oc?.grupo || '';
  // o que ainda pode mudar a classe de risco indicada
  const alertas = [];
  if (oc?.atividades?.length && !atividade && !informada) {
    const cs = oc.atividades.map((a) => a.cargaIncendio);
    alertas.push(`Escolha a atividade específica: neste tipo de ocupação a carga varia de ${Math.min(...cs)} a ${Math.max(...cs)} MJ/m², e a classe de risco pode mudar.`);
  }
  if (!informada && (oc?.grupo === 'J' || e.riscos?.material_combustivel?.ativo)) alertas.push('Há estoque ou depósito: a carga real depende do material e da altura de armazenamento (IT 14/2026, Anexo B). Para confirmar, informe a carga do projeto ou faça o levantamento.');
  if (informada && e.levantamentoCarga?.aplicado === informada && grupoOc && !['L', 'M'].includes(grupoOc)) alertas.push('A carga informada veio do levantamento dos materiais (IT 14/2026, Anexo C). Para esta ocupação a IT manda usar o valor do Anexo A (ou o Anexo B em depósitos): use o levantamento como conferência e confirme com o projeto.');
  if (informada && cargaTabela && informada !== cargaTabela) alertas.push(`A carga informada (${informada} MJ/m²) é diferente da carga de tabela (${cargaTabela} MJ/m²): a divisão da ocupação (${divisao}) pode mudar. Confira no Decreto 69.118/2024.`);
  if (e.riscos?.inflamaveis?.ativo) alertas.push('Há produtos inflamáveis: em quantidade relevante eles aumentam a carga de incêndio e podem exigir IT específica.');
  if (!informada) alertas.push('Se o prédio tiver mais de uma atividade (ex.: loja com depósito ou fábrica com escritório): atividades secundárias de até 750 m² seguem a atividade principal; acima disso é ocupação mista e valem as exigências de maior rigor (Decreto 69.118/2024, art. 4º, §§ 3º a 5º).');
  const alt = faixa(base.classificacao.altura.faixas, h);
  const parcial = { ocupacao: oc, area, alturaConsiderada: h, risco };
  const processo = base.classificacao.processos.find((p) => atende(p.condicao || {}, D, parcial));
  const lot = estimarLotacao(D, base);
  if (lot?.total && Number(e.lotacao) > 0 && Number(e.lotacao) < lot.total) alertas.push(`A lotação informada (${e.lotacao} pessoas) está abaixo do mínimo calculado pela IT 42/2025, Anexo A (${lot.total} pessoas: ${lot.texto}). A lotação define iluminação, brigada, barra antipânico e o tipo de processo.`);
  for (const al of processo?.alertas || []) if (atende(al.condicao || {}, D, parcial)) alertas.push(al.texto);
  const vg = base.classificacao.vigencia;
  const vigencia = vg && processo && processo.id !== 'isento'
    ? { texto: vg.porDivisao?.[divisao] || `${vg.anosPadrao} anos`, nota: vg.nota, referencia: vg.referencia } : null;
  return {
    ocupacao: oc,
    atividade,
    divisao,
    cargaInformada: informada > 0,
    cargaTabela,
    alertas,
    categoria: e.categoria,
    area,
    alturaConsiderada: h,
    alturaClasse: alt,
    cargaEspecifica: carga,
    cargaTotalMJ: carga * area,
    risco,
    processo,
    vigencia,
    referencias: [
      informada > 0 ? `Carga de incêndio informada pelo técnico (projeto ou levantamento): ${informada} MJ/m²` : null,
      atividade?.referencia,
      oc?.referencia,
      base.classificacao.riscoPorCarga.referencia,
      base.classificacao.altura.referencia,
      processo?.referencia,
      vigencia?.referencia,
    ].filter(Boolean),
  };
}

// ---------------- problemas de cada equipamento ----------------
function diasAte(dataISO, hoje) {
  if (!dataISO) return null;
  const d = new Date(dataISO + 'T12:00:00');
  if (isNaN(d)) return null;
  return Math.floor((d - hoje) / 86400000);
}

export function problemasItem(item, base, casa, hoje = new Date()) {
  const V = base.verificacoesItem;
  const info = equipInfo(item.tipo);
  const campos = info.campos || [];
  const out = [];
  const add = (chave, extra = {}) => {
    const v = V[chave];
    if (!v) return;
    let cor = v.cor;
    if (casa && cor === 'vermelho') cor = 'amarelo'; // casa: nada é exigência normativa
    out.push({ chave, cor, corOriginal: v.cor, titulo: v.titulo, explicacao: v.explicacao, referencia: v.referencia, prioridade: v.prioridade, status: v.status, ...extra });
  };
  if (campos.includes('validade') && item.validade) {
    const d = diasAte(item.validade, hoje);
    if (d !== null && d < 0) add('vencido');
    else if (d !== null && d <= (V.vencendo?.dias ?? 60)) add('vencendo', { dias: d });
  }
  if (campos.includes('inmetro') && item.inmetro === false) add('semInmetro');
  if (campos.includes('desobstruido') && item.desobstruido === false) add('obstruido');
  if (item.estado === 'ruim') add('estadoRuim');
  else if (item.estado === 'regular') add('estadoRegular');
  if (campos.includes('sinalizado') && item.sinalizado === false) add('semSinalizacao');
  if ((item.tipo === 'placa_saida' || item.tipo === 'placa_equipamento') && /não brilha/i.test(item.capacidade || '')) add('naoFotoluminescente');
  if (campos.includes('tamanho') && item.tamanho && Number(item.distancia) > 0 && V.placaPequena) {
    const [w, h] = String(item.tamanho).split(/[x×]/i).map(Number);
    const L = Number(String(item.distancia).replace(',', '.'));
    const min = (L * L) / (V.placaPequena.divisor || 2000);
    if (w > 0 && h > 0 && (w * h) / 10000 < min) {
      const ref = tamanhoMinimoPlaca(item.tipo, L, V);
      add('placaPequena', { detalhe: `A ${num2(L)} m de distância a placa precisa ter mais de ${num2(min, 3)} m²; ${w}×${h} cm tem ${num2((w * h) / 10000, 3)} m².${ref ? ` Sugestão: ${ref} cm ou maior.` : ''}`, sugerido: ref });
    }
  }
  if (campos.includes('altura') && item.altura !== '' && item.altura != null) {
    const lim = V.alturas?.[grupoAltura(item.tipo)];
    const a = Number(String(item.altura).replace(',', '.'));
    if (lim && Number.isFinite(a) && ((lim.max != null && a > lim.max) || (lim.min != null && a < lim.min))) add('alturaFora', { detalhe: lim.texto });
  }
  return out;
}

const num2 = (n, d = 1) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: d });
// menor tamanho da Tabela A-1 (IT 20) que atende à distância
export function tamanhoMinimoPlaca(tipo, L, V) {
  const lista = V?.placaPequena?.tamanhosReferencia?.[tipo] || [];
  const min = (L * L) / (V?.placaPequena?.divisor || 2000);
  const t = lista.find(([w, h]) => (w * h) / 10000 > min);
  return t ? `${t[0]}×${t[1]}` : '';
}

const ACAO_PROBLEMA = {
  vencido: 'Recarregar ou substituir (prazo vencido)',
  vencendo: 'Programar recarga / inspeção',
  semInmetro: 'Substituir por equipamento com selo Inmetro',
  obstruido: 'Desobstruir e manter acesso livre',
  estadoRuim: 'Substituir ou revisar (estado ruim)',
  estadoRegular: 'Fazer manutenção preventiva',
  semSinalizacao: 'Instalar placa de sinalização do equipamento',
  alturaFora: 'Reposicionar na altura correta',
  naoFotoluminescente: 'Trocar por placa fotoluminescente',
  placaPequena: 'Trocar por placa maior (tamanho conforme a distância de visualização)',
};

export function statusItem(probs) {
  return probs.reduce((s, p) => pior(s, p.cor), 'verde');
}

// ---------------- avaliação das regras ----------------
function condicaoAtende(regra, D, cls) {
  return atende(regra.condicao || {}, D, cls);
}

// Decreto 69.118/2024: "pequeno porte" = área ≤ 750 m² e altura ≤ 12 m (Tabela 5); acima disso, Tabelas 6
export const portePequeno = (cls) => cls.area <= 750 && cls.alturaConsiderada <= 12;

function atende(c, D, cls) {
  const e = D.edificacao;
  if (c.porte && (c.porte === 'pequeno') !== portePequeno(cls)) return false;
  const grupo = cls.ocupacao?.grupo || '';
  if (c.grupos && !c.grupos.includes(grupo)) return false;
  if (c.gruposExceto && c.gruposExceto.includes(grupo)) return false;
  if (c.algum && !c.algum.some((x) => atende(x, D, cls))) return false;
  if (c.nenhum && c.nenhum.some((x) => atende(x, D, cls))) return false;
  if (c.categorias && !c.categorias.includes(e.categoria)) return false;
  if (c.ocupacoes && !c.ocupacoes.includes(e.ocupacaoId)) return false;
  if (c.areaMin != null && cls.area < c.areaMin) return false;
  if (c.areaMax != null && cls.area > c.areaMax) return false;
  if (c.alturaMin != null && cls.alturaConsiderada < c.alturaMin) return false;
  if (c.alturaMax != null && cls.alturaConsiderada > c.alturaMax) return false;
  if (c.pavimentosMin != null && (Number(e.pavimentos) || 1) < c.pavimentosMin) return false;
  if (c.pavimentosMax != null && (Number(e.pavimentos) || 1) > c.pavimentosMax) return false;
  if (c.lotacaoMin != null && (Number(e.lotacao) || 0) < c.lotacaoMin) return false;
  if (c.riscoNivel && cls.risco && !c.riscoNivel.includes(cls.risco.nivel)) return false;
  if (c.riscos && c.riscos.length && !c.riscos.some((r) => riscoAtivo(D, r))) return false;
  if (c.glpKgMin != null && kgGLP(D) < c.glpKgMin) return false;
  if (c.temComodo && !D.comodos.some((m) => c.temComodo.includes(m.tipo))) return false;
  return true;
}

const porNivel = (v, nivel) => (v && typeof v === 'object' ? v[nivel] ?? v.medio : v);

export function textoExigencia(regra, cls, qtd) {
  const x = regra.exigencia || {};
  const nivel = cls.risco?.nivel || 'medio';
  const partes = [];
  if (qtd != null) partes.push(`${qtd} un.`);
  if (x.texto) partes.push(x.texto);
  const cap = porNivel(x.capacidade, nivel);
  if (cap) partes.push(`capacidade mín. ${cap}`);
  const dist = porNivel(x.distanciaMaxima, nivel);
  if (dist) partes.push(`distância máx. a percorrer ${dist} m`);
  if (x.alturaInstalacao) partes.push(x.alturaInstalacao);
  return partes.join(' • ');
}

function itensDe(comodos, aceita) {
  const out = [];
  for (const m of comodos) for (const it of m.equipamentos || []) if (aceita.includes(it.tipo)) out.push({ item: it, comodo: m });
  return out;
}
const somaQtd = (lista) => lista.reduce((s, x) => s + (Number(x.item.quantidade) || 1), 0);

export function avaliar(D, base, hoje = new Date()) {
  const cls = classificar(D, base);
  const casa = ehCasa(D);
  const area = cls.area;
  const pav = Math.max(1, Number(D.edificacao.pavimentos) || 1);
  const nivel = cls.risco?.nivel || 'medio';
  const comodos = D.comodos || [];

  // problemas por item
  const itens = {};
  for (const m of comodos) for (const it of m.equipamentos || []) {
    const probs = problemasItem(it, base, casa, hoje);
    itens[it.id] = { item: it, comodo: m, problemas: probs, status: statusItem(probs), usado: false };
  }

  const resultados = [];
  const registrar = (regra, { comodo = null, local = null, qtdExigida = null, lista = [], ehVerificacao = false, verificacao }) => {
    const tipoEf = casa ? 'RECOMENDADA' : regra.tipo;
    const r = {
      chave: regra.id + (comodo ? ':' + comodo.id : local ? ':' + local : ''),
      origem: 'regra', regra, regraId: regra.id, titulo: regra.titulo,
      comodoId: comodo?.id || null,
      local: comodo ? (comodo.nome || comodoInfo(comodo.tipo).nome) : local || 'Edificação',
      tipoOriginal: regra.tipo, tipoEfetivo: tipoEf,
      vidaEmRisco: !!regra.vidaEmRisco,
      referencia: regra.referencia, explicacao: regra.explicacao, validacao: regra.status,
      exigido: null, recomendado: null, existente: '', qtdExistente: 0, qtdExigida, falta: 0,
      problemas: [], acoes: [], status: 'verde', prioridade: null,
      sugestao: regra.exigencia?.sugestao || null,
    };
    const prioFalta = regra.vidaEmRisco || regra.prioridade === 'imediato' ? 'imediato' : (tipoEf === 'OBRIGATORIA' ? 'curto' : regra.prioridade || 'melhoria');
    if (ehVerificacao) {
      r.ehVerificacao = true;
      r.existente = verificacao === true ? 'Sim' : verificacao === false ? 'Não' : 'Não verificado';
      const txt = regra.exigencia?.texto || '';
      if (tipoEf === 'OBRIGATORIA') r.exigido = txt; else r.recomendado = txt;
      if (verificacao === true) r.status = 'verde';
      else if (verificacao === false) {
        r.status = tipoEf === 'OBRIGATORIA' ? 'vermelho' : 'azul';
        r.falhaVerificacao = true;
        r.acoes.push({ texto: 'Corrigir: ' + txt, prioridade: prioFalta, status: r.status });
      } else r.status = 'cinza';
    } else {
      lista.forEach((x) => { if (itens[x.item.id]) itens[x.item.id].usado = true; });
      const qtd = somaQtd(lista);
      r.qtdExistente = qtd;
      r.falta = Math.max(0, qtdExigida - qtd);
      const desc = textoExigencia(regra, cls, qtdExigida);
      if (tipoEf === 'OBRIGATORIA') {
        r.exigido = desc;
        if (r.sugestao) r.recomendado = r.sugestao.descricao;
      } else {
        r.recomendado = desc + (r.sugestao ? ` — sugestão: ${r.sugestao.descricao}` : '');
        if (regra.tipo === 'OBRIGATORIA') r.exigido = 'Não exigido para casa unifamiliar';
      }
      const tipos = {};
      lista.forEach((x) => { const n = equipInfo(x.item.tipo).curto; tipos[n] = (tipos[n] || 0) + (Number(x.item.quantidade) || 1); });
      r.existente = qtd ? Object.entries(tipos).map(([n, q]) => `${q}× ${n}`).join(', ') : 'Nenhum';
      let corProb = 'verde';
      for (const x of lista) for (const p of itens[x.item.id]?.problemas || []) {
        r.problemas.push({ ...p, itemId: x.item.id, onde: x.comodo.nome || comodoInfo(x.comodo.tipo).nome, equip: equipInfo(x.item.tipo).nome });
        corProb = pior(corProb, p.cor);
      }
      if (r.falta > 0) {
        r.status = tipoEf === 'OBRIGATORIA' ? 'vermelho' : 'azul';
        r.acoes.push({ texto: `Instalar ${r.falta}× ${r.sugestao?.descricao || equipInfo(regra.exigencia.aceita[0]).nome}` + (comodo ? ` (${r.local})` : local ? ` (${local})` : ''), prioridade: prioFalta, status: r.status, falta: r.falta });
        if (ORDEM[corProb] > ORDEM[r.status]) r.status = corProb;
      } else r.status = corProb;
      for (const p of r.problemas) r.acoes.push({ texto: `${ACAO_PROBLEMA[p.chave] || p.titulo}: ${p.equip} (${p.onde})`, prioridade: p.prioridade, status: p.cor });
      if (qtd && r.problemas.length) r.existente += ` — ${[...new Set(r.problemas.map((p) => p.titulo.toLowerCase()))].join(', ')}`;
    }
    r.prioridade = r.status === 'verde' || r.status === 'cinza' ? null : r.acoes.reduce((p, a) => maiorPrio(p, a.prioridade), null);
    resultados.push(r);
  };

  for (const regra of base.regras) {
    if (regra.ativa === false) continue;
    if (!condicaoAtende(regra, D, cls)) continue;
    const c = regra.condicao || {};
    const x = regra.exigencia || {};
    const esc = c.escopo || 'edificacao';
    if (esc === 'verificacao') {
      registrar(regra, { ehVerificacao: true, verificacao: D.verificacoes?.[regra.id] });
      continue;
    }
    const aceita = x.aceita || [];
    if (esc === 'edificacao') {
      let q = Number(x.quantidadeMinima) || 0;
      if (x.minimoPorPavimento) {
        const ap = area / pav;
        const exc = (x.excecaoAreaPavimentoMenorQue && ap < x.excecaoAreaPavimentoMenorQue) || (x.excecaoAreaPavimentoAte && ap <= x.excecaoAreaPavimentoAte);
        const porPav = exc ? x.quantidadeExcecao ?? 1 : x.minimoPorPavimento;
        q = Math.max(q, porPav * pav);
      }
      const apu = porNivel(x.areaPorUnidade, nivel);
      if (apu && area) q = Math.max(q, Math.ceil(area / apu));
      if (x.quantidadeIgualAoTotalDe) q = Math.max(q, somaQtd(itensDe(comodos, x.quantidadeIgualAoTotalDe)));
      if (q <= 0) continue;
      registrar(regra, { qtdExigida: q, lista: itensDe(comodos, aceita) });
    } else if (esc === 'comodo') {
      for (const m of comodos.filter((m) => (c.comodos || []).includes(m.tipo))) {
        const apu = porNivel(x.areaPorUnidade, nivel);
        let q = Math.max(Number(x.quantidadeMinima) || 1, apu && Number(m.area) ? Math.ceil(Number(m.area) / apu) : 0);
        registrar(regra, { comodo: m, qtdExigida: q, lista: itensDe([m], aceita) });
      }
    } else if (esc === 'comodo_risco') {
      const locais = new Map(); // tipo de cômodo -> riscos
      for (const rid of c.riscos || []) if (riscoAtivo(D, rid)) {
        const loc = localDoRisco(D, rid);
        if (!locais.has(loc)) locais.set(loc, []);
        locais.get(loc).push(rid);
      }
      for (const [loc, rids] of locais) {
        const ms = comodos.filter((m) => m.tipo === loc);
        const q = Number(x.quantidadeMinima) || 1;
        if (ms.length) ms.forEach((m) => registrar(regra, { comodo: m, qtdExigida: q, lista: itensDe([m], aceita) }));
        else registrar(regra, { local: `${comodoInfo(loc).nome} (${rids.map((r) => riscoInfo(r).nome.toLowerCase()).join(', ')})`, qtdExigida: q, lista: itensDe(comodos, aceita) });
      }
    }
  }

  // equipamentos que nenhuma regra contou: avaliados só pelo estado
  for (const k in itens) {
    const it = itens[k];
    if (it.usado) continue;
    const info = equipInfo(it.item.tipo);
    const r = {
      chave: 'ITEM:' + it.item.id, origem: 'item', regra: null, regraId: null,
      titulo: info.nome, comodoId: it.comodo.id, local: it.comodo.nome || comodoInfo(it.comodo.tipo).nome,
      tipoOriginal: null, tipoEfetivo: null, vidaEmRisco: false,
      referencia: it.problemas[0]?.referencia || '', explicacao: it.problemas[0]?.explicacao || 'Equipamento adicional em boas condições.',
      exigido: '—', recomendado: '—', existente: `${Number(it.item.quantidade) || 1}× ${info.curto}${it.problemas.length ? ' — ' + it.problemas.map((p) => p.titulo.toLowerCase()).join(', ') : ''}`,
      qtdExistente: Number(it.item.quantidade) || 1, qtdExigida: null, falta: 0,
      problemas: it.problemas.map((p) => ({ ...p, itemId: it.item.id, onde: it.comodo.nome || comodoInfo(it.comodo.tipo).nome, equip: info.nome })),
      acoes: it.problemas.map((p) => ({ texto: `${ACAO_PROBLEMA[p.chave] || p.titulo}: ${info.nome} (${it.comodo.nome || comodoInfo(it.comodo.tipo).nome})`, prioridade: p.prioridade, status: p.cor })),
      status: it.status, prioridade: it.problemas.reduce((p, x) => maiorPrio(p, x.prioridade), null), sugestao: null,
    };
    resultados.push(r);
  }

  // contagem, nota, plano
  const contagem = { verde: 0, vermelho: 0, amarelo: 0, azul: 0, cinza: 0 };
  resultados.forEach((r) => contagem[r.status]++);
  const P = base.pesosNota;
  const S = P.severidade;
  let total = 0, falhas = 0;
  for (const r of resultados) {
    if (r.origem !== 'regra' || r.status === 'cinza') continue;
    const peso = r.vidaEmRisco ? P.pesoVida : r.tipoOriginal === 'OBRIGATORIA' ? P.pesoObrigatoria : P.pesoRecomendada;
    total += peso;
    if (r.falta > 0 || r.falhaVerificacao) {
      const sev = r.tipoEfetivo === 'OBRIGATORIA' ? S.vermelho : r.tipoOriginal === 'OBRIGATORIA' || r.vidaEmRisco ? S.azulExigenciaEmCasa : S.azulRecomendacao;
      falhas += peso * sev;
    }
  }
  // cada equipamento pesa uma vez só (mesmo que conte em várias regras)
  for (const k in itens) {
    const it = itens[k];
    total += P.pesoEquipamento;
    if (it.status === 'vermelho') falhas += P.pesoEquipamento * S.vermelho;
    else if (it.status === 'amarelo') falhas += P.pesoEquipamento * (it.problemas.some((p) => p.corOriginal === 'vermelho') ? S.amareloGraveEmCasa : S.amarelo);
  }
  const razao = total ? falhas / total : 0;
  const riscosAtivos = RISCOS.filter((r) => riscoAtivo(D, r.id));
  const pontosRisco = Math.min(P.maxRiscos, riscosAtivos.reduce((s, r) => s + (P.riscos[r.id] || 0), 0));
  let nota = P.fatorConformidade * razao + pontosRisco * (0.4 + 0.6 * razao);
  if (!total) nota = pontosRisco * 0.4;
  nota = Math.max(0, Math.min(100, Math.round(nota)));
  const nivelNota = (P.faixas.find((f) => nota <= f.ate) || P.faixas[P.faixas.length - 1]).nivel;

  // plano de ação: ações sem repetição, na maior prioridade em que aparecem
  const acoes = new Map();
  for (const r of resultados) for (const a of r.acoes) {
    const at = acoes.get(a.texto);
    if (!at) acoes.set(a.texto, { ...a, referencias: [r.referencia].filter(Boolean), titulos: [r.titulo], chaves: [r.chave] });
    else {
      at.prioridade = maiorPrio(at.prioridade, a.prioridade);
      at.status = pior(at.status, a.status);
      if (r.referencia && !at.referencias.includes(r.referencia)) at.referencias.push(r.referencia);
      if (!at.titulos.includes(r.titulo)) at.titulos.push(r.titulo);
      at.chaves.push(r.chave);
    }
  }
  const plano = { imediato: [], curto: [], melhoria: [] };
  for (const a of acoes.values()) plano[a.prioridade || 'melhoria'].push(a);
  Object.values(plano).forEach((l) => l.sort((x, y) => ORDEM[y.status] - ORDEM[x.status]));

  // situação por cômodo (para cards e mapa)
  const porComodo = {};
  for (const m of comodos) {
    const rs = resultados.filter((r) => r.comodoId === m.id && r.origem === 'regra');
    let st = rs.reduce((s, r) => (r.status === 'cinza' ? s : pior(s, r.status)), 'verde');
    for (const it of m.equipamentos || []) st = pior(st, itens[it.id]?.status || 'verde');
    porComodo[m.id] = {
      status: (m.equipamentos || []).length || rs.length ? st : 'cinza',
      faltando: rs.filter((r) => r.falta > 0).map((r) => ({ equipamento: r.sugestao?.equipamento || r.regra.exigencia.aceita[0], falta: r.falta, status: r.status, chave: r.chave })),
      classes: classesDoComodo(m, D.edificacao.riscos),
    };
  }

  return { classificacao: cls, casa, resultados, itens, contagem, nota, nivel: nivelNota, plano, porComodo, riscosAtivos, comodosTipos: comodos.map((m) => m.tipo), propostaComercial: base.propostaComercial };
}

// Sugestão de extintor a partir das classes de fogo do ambiente
export function sugestaoPorClasses(classes) {
  const s = [];
  const has = (c) => classes.includes(c);
  if (has('A') && (has('B') || has('C'))) s.push('ABC');
  else if (has('A')) s.push('AP ou ABC');
  else if (has('B') || has('C')) s.push(has('C') && !has('B') ? 'CO₂' : 'ABC ou CO₂');
  if (has('K')) s.push('Classe K');
  if (has('Li')) s.push('para lítio');
  return s.join(' + ');
}

// Proposta comercial: itens sugeridos a partir das faltas e problemas
export function itensSugeridos(av) {
  const mapa = new Map();
  const add = (chave, desc, qtd, equipamento) => {
    const atual = mapa.get(chave) || { chave, descricao: desc, quantidade: 0, equipamento };
    atual.quantidade += qtd;
    mapa.set(chave, atual);
  };
  // faltas: dentro do mesmo escopo, várias regras pedindo o mesmo item contam pelo maior número
  const faltas = new Map();
  for (const r of av.resultados) {
    if (!(r.falta > 0 && r.sugestao && (r.status !== 'verde'))) continue;
    const k = r.sugestao.descricao + '|' + (r.comodoId || r.local);
    faltas.set(k, { r, q: Math.max(faltas.get(k)?.q || 0, r.falta) });
  }
  for (const { r, q } of faltas.values()) add('novo:' + r.sugestao.descricao, r.sugestao.descricao, q, r.sugestao.equipamento);
  const vistos = new Set();
  for (const k in av.itens) {
    const { item: it, problemas } = av.itens[k];
    const q = Number(it.quantidade) || 1;
    for (const p of problemas) {
      const v = it.id + ':' + p.chave;
      if (vistos.has(v)) continue;
      vistos.add(v);
      if (p.chave === 'vencido' || p.chave === 'vencendo') add('srv:recarga:' + it.tipo, `Recarga / inspeção – ${equipInfo(it.tipo).nome}`, q, it.tipo);
      else if (p.chave === 'semInmetro' || p.chave === 'estadoRuim') add('troca:' + it.tipo, `${equipInfo(it.tipo).nome}${it.capacidade ? ' ' + it.capacidade : ''} (substituição)`, q, it.tipo);
      else if (p.chave === 'semSinalizacao') { if (![...mapa.values()].some((x) => x.equipamento === 'placa_equipamento' && x.chave.startsWith('novo:'))) add('novo:placa', 'Placa fotoluminescente de extintor', q, 'placa_equipamento'); }
      else if (p.chave === 'naoFotoluminescente') add('troca:' + it.tipo, `${equipInfo(it.tipo).nome} fotoluminescente (substituição)`, q, it.tipo);
      else if (p.chave === 'placaPequena') add('troca:tam:' + it.tipo + ':' + (p.sugerido || ''), `${equipInfo(it.tipo).nome} fotoluminescente${p.sugerido ? ' ' + p.sugerido + ' cm' : ' maior'} (substituição por tamanho)`, q, it.tipo);
      else if (p.chave === 'estadoRegular') add('srv:manut:' + it.tipo, `Manutenção – ${equipInfo(it.tipo).nome}`, q, it.tipo);
    }
  }
  // detector de fumaça: sempre na proposta quando o local não tem nenhum
  const pc = av.propostaComercial;
  if (pc?.detectorSempre) {
    const temDetector = Object.values(av.itens).some(({ item }) => item.tipo === 'detector_fumaca');
    const jaSugerido = [...mapa.values()].filter((x) => x.equipamento === 'detector_fumaca').reduce((s, x) => s + x.quantidade, 0);
    if (!temDetector) {
      const n = Math.max(1, (av.comodosTipos || []).filter((t) => (pc.detectorComodos || []).includes(t)).length);
      const existente = [...mapa.values()].find((x) => x.equipamento === 'detector_fumaca');
      if (n > jaSugerido) {
        if (existente) existente.quantidade += n - jaSugerido;
        else add('novo:detector-proposta', pc.detectorDescricao || 'Detector de fumaça autônomo', n, 'detector_fumaca');
      }
    }
  }
  return [...mapa.values()];
}

// "C-1 – Loja / comércio varejista (Roupas e acessórios)"
export function nomeOcupacao(cls) {
  if (!cls?.ocupacao) return '';
  return `${cls.divisao} – ${cls.ocupacao.nome}${cls.atividade ? ` (${cls.atividade.nome})` : ''}`;
}
