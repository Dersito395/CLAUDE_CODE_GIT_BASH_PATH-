// Tela 6: painel de conformidade (mostrado ao cliente) e o "Por quê?" de cada item.
import { icon, equipIcon } from './icons.js';
import { STATUS, comodoInfo, equipInfo, CLASSES_FOGO, PRIORIDADES } from './catalogo.js';
import { esc, medidor, selo, seloValidacao, abrirModal, dataBR, num } from './ui.js';
import { htmlMapa } from './mapa.js';
import { fotoAttr } from './app.js';

const ORD = { vermelho: 0, amarelo: 1, azul: 2, cinza: 3, verde: 4 };

export function frasePainel(av) {
  const c = av.contagem;
  const partes = [`${c.verde} ${c.verde === 1 ? 'item conforme' : 'itens conformes'}`];
  if (!av.casa) partes.push(`${c.vermelho} não ${c.vermelho === 1 ? 'conforme' : 'conformes'}`);
  partes.push(`${c.amarelo} ${c.amarelo === 1 ? 'ajuste' : 'ajustes'}`);
  partes.push(`${c.azul} ${c.azul === 1 ? 'recomendação' : 'recomendações'}`);
  return partes.join(', ');
}

export function telaPainel(S) {
  const D = S.D, av = S.av, c = av.contagem, cls = av.classificacao;
  const f = S.filtro || 'todos';
  const pl = D.edificacao.planta;
  const conts = [
    ['verde', c.verde, c.verde === 1 ? 'Conforme' : 'Conformes'],
    ...(av.casa ? [] : [['vermelho', c.vermelho, c.vermelho === 1 ? 'Não conforme' : 'Não conformes']]),
    ['amarelo', c.amarelo, c.amarelo === 1 ? 'Precisa de ajuste' : 'Precisam de ajuste'],
    ['azul', c.azul, c.azul === 1 ? 'Recomendação' : 'Recomendações'],
  ];
  const cardsComodos = D.comodos.map((m) => {
    const pc = av.porComodo[m.id] || { status: 'cinza', faltando: [], classes: [] };
    const eqs = (m.equipamentos || []).map((e) => {
      const st = av.itens[e.id]?.status || 'cinza';
      return `<button class="eqb ${st}" data-a="porque" data-k="item:${e.id}" title="${esc(equipInfo(e.tipo).nome)} – ${esc(STATUS[st].nome)}">${equipIcon(e.tipo)}${Number(e.quantidade) > 1 ? `<span class="q">${e.quantidade}</span>` : ''}</button>`;
    }).join('');
    const faltas = pc.faltando.map((x) => `<button class="eqb falta ${x.status}" data-a="porque" data-k="${esc(x.chave)}" title="Falta: ${esc(equipInfo(x.equipamento).nome)}">${equipIcon(x.equipamento)}<span class="q">+${x.falta}</span></button>`).join('');
    return `<div class="cc st-${pc.status}"><div class="cab">${icon(m.tipo)}<div style="flex:1"><b>${esc(m.nome || comodoInfo(m.tipo).nome)}</b>${m.area ? `<div class="peq mudo">${num(m.area)} m²</div>` : ''}</div>${selo(pc.status)}</div>
      ${pc.classes.length ? `<div class="linha peq" style="margin-bottom:10px">Classes de fogo: ${pc.classes.map((k) => `<span class="classe ${k}" title="${esc(CLASSES_FOGO[k].desc)}">${k}</span>`).join('')}</div>` : ''}
      <div class="equips">${eqs}${faltas}${!eqs && !faltas ? '<span class="peq mudo">Nenhum equipamento exigido ou encontrado.</span>' : ''}</div></div>`;
  }).join('');

  const lista = av.resultados.filter((r) => f === 'todos' || r.status === f).sort((a, b) => ORD[a.status] - ORD[b.status] || (a.local || '').localeCompare(b.local || ''));
  const linhas = lista.map((r) => `<div class="resultado"><i style="background:${STATUS[r.status].cor}"></i><div class="corpo">
      <div class="tit"><b>${esc(r.titulo)}</b>${selo(r.status)}</div>
      <div class="peq mudo">${icon('pino', 'peq')} ${esc(r.local)}${r.prioridade ? ` • prioridade: <b>${esc(PRIORIDADES[r.prioridade].nome)}</b>` : ''}</div>
      <div class="tri"><div><small>Existente</small>${esc(r.existente || '—')}</div><div><small>Exigido pela norma</small>${esc(r.exigido || (av.casa ? 'Não exigido (casa)' : '—'))}</div><div><small>Recomendado</small>${esc(r.recomendado || '—')}</div></div>
      <div class="linha" style="margin-top:8px"><span class="peq mudo tec">${esc(r.referencia || '')} ${r.validacao ? seloValidacao(r.validacao) : ''}</span><span class="espaco"></span>
        ${r.status !== 'verde' ? `<button class="btn peq" data-a="porque" data-k="${esc(r.chave)}">${icon('pergunta')} Por quê?</button>` : ''}</div>
    </div></div>`).join('');

  const plano = av.plano;
  return `
  <div class="so-apres" style="margin-bottom:14px"><div class="linha"><img src="img/logo.png" alt="Fire Command" style="height:56px"><div><h1 style="margin:0">${esc(D.cliente.nome)}</h1><div class="mudo">${esc(D.cliente.endereco || '')} ${D.cliente.municipio ? '– ' + esc(D.cliente.municipio) : ''} • ${dataBR(D.visita.data)}</div></div></div></div>
  <div class="cab-tela tec"><h1>Painel de conformidade</h1><p>Existente × exigido pela norma × recomendado. Toque em um número para filtrar.</p></div>
  ${av.casa ? `<div class="aviso azul">${icon('info')}<div><b>Residência unifamiliar:</b> não há exigência de licenciamento no Corpo de Bombeiros. Tudo o que aparece aqui é <b>recomendação preventiva</b> para proteger a família.</div></div>` : ''}
  <div class="painel-topo">
    <div class="cartao">${medidor(av.nota, av.nivel)}</div>
    <div class="cartao"><div class="contadores">${conts.map(([st, n, rot]) => `<button class="cont ${st} ${f !== 'todos' && f !== st ? 'off' : ''}" data-a="filtro" data-f="${f === st ? 'todos' : st}"><b>${n}</b><span>${rot}</span></button>`).join('')}</div>
      <p class="frase">${esc(frasePainel(av))}.</p>
      <p class="peq mudo" style="margin:6px 0 0">${esc(cls.ocupacao?.divisao || '')} – ${esc(cls.ocupacao?.nome || '')} • ${num(cls.area)} m² • ${esc(cls.risco?.nome || '')} • ${esc(cls.processo?.nome || '')}</p>
      ${c.cinza ? `<p class="peq tec" style="margin:6px 0 0;color:var(--grafite-2)">${c.cinza} verificação(ões) ainda sem resposta na etapa Equipamentos.</p>` : ''}
    </div>
  </div>
  <div class="cartao"><div class="linha entre"><h3 style="margin:0">${icon('alerta')} Prioridades</h3></div>
    <div class="grade g3" style="margin-top:10px">${Object.entries(PRIORIDADES).map(([k, p]) => `<div style="background:${k === 'imediato' ? '#FDF0EF' : k === 'curto' ? '#FFF8E5' : '#EEF4FD'};border-radius:12px;padding:12px"><b style="font-size:1.6rem">${plano[k].length}</b><div style="font-weight:700">${p.nome}</div><div class="peq mudo">${p.desc}</div></div>`).join('')}</div>
  </div>
  <div class="legenda" style="margin:6px 0 12px">${['verde', ...(av.casa ? [] : ['vermelho']), 'amarelo', 'azul'].map((s) => `<span><i style="background:${STATUS[s].cor}"></i>${STATUS[s].nome}</span>`).join('')}</div>
  ${pl ? `<div class="cartao"><h3>${icon('mapa')} Mapa da edificação</h3>${htmlMapa(D, av, fotoAttr(pl.fotoId))}</div>` : ''}
  ${D.comodos.length ? `<h2>Por ambiente</h2><div class="cards-comodos" style="margin-bottom:18px">${cardsComodos}</div>` : ''}
  <h2>Existente × exigido × recomendado</h2>
  <div class="filtros">${[['todos', 'Todos'], ['vermelho', 'Não conformes'], ['amarelo', 'Ajustes'], ['azul', 'Recomendações'], ['verde', 'Conformes'], ['cinza', 'Não verificados']].filter(([k]) => !(av.casa && k === 'vermelho')).map(([k, r]) => `<button class="chip ${f === k ? 'on' : ''}" data-a="filtro" data-f="${k}">${r}</button>`).join('')}</div>
  ${linhas || '<div class="vazio">Nada neste filtro.</div>'}
  ${S.apresentacao ? `<div class="linha" style="justify-content:center;margin-top:18px"><button class="btn graf" data-a="apresentacao">${icon('editar')} Voltar ao modo técnico</button></div>` : ''}`;
}

export function modalPorque(S, chave) {
  const av = S.av;
  if (chave.startsWith('item:')) {
    const it = av.itens[chave.slice(5)];
    if (!it) return;
    const info = equipInfo(it.item.tipo);
    const corpo = `<div class="linha" style="margin-bottom:10px">${equipIcon(it.item.tipo)}<div><b>${esc(info.nome)}</b><div class="peq mudo">${esc(it.comodo.nome)} • ${esc(it.item.capacidade || '')} ${it.item.validade ? '• validade ' + dataBR(it.item.validade) : ''}</div></div><span class="espaco"></span>${selo(it.status)}</div>
      ${it.problemas.length ? it.problemas.map((p) => `<div class="cartao" style="box-shadow:none;border:1.5px solid var(--linha);border-left:6px solid ${STATUS[p.cor].cor}"><b>${esc(p.titulo)}</b><p style="margin:6px 0">${esc(p.explicacao)}</p>${p.detalhe ? `<p class="peq">Referência de altura: ${esc(p.detalhe)}</p>` : ''}<p class="peq mudo" style="margin:0">${esc(p.referencia)} ${seloValidacao(p.status)}</p></div>`).join('')
      : '<div class="aviso verde">' + icon('check') + '<div>Equipamento em boas condições: dentro da validade, desobstruído e em bom estado.</div></div>'}
      ${av.casa && it.problemas.some((p) => p.corOriginal === 'vermelho') ? `<p class="peq mudo">Em casa unifamiliar isso não é exigência normativa, mas o equipamento precisa estar em condições de uso para proteger a família.</p>` : ''}`;
    return abrirModal('Por quê?', corpo, { icone: 'pergunta' });
  }
  const r = av.resultados.find((x) => x.chave === chave);
  if (!r) return;
  const corpo = `<div class="linha" style="margin-bottom:6px"><b style="flex:1">${esc(r.titulo)}</b>${selo(r.status)}</div>
    <p class="peq mudo">${icon('pino', 'peq')} ${esc(r.local)}${r.prioridade ? ` • prioridade <b>${esc(PRIORIDADES[r.prioridade].nome)}</b>` : ''}</p>
    <div class="aviso ${r.status === 'vermelho' ? 'laranja' : r.status === 'azul' ? 'azul' : 'laranja'}">${icon(r.vidaEmRisco ? 'alerta' : 'info')}<div><b>Em palavras simples</b><br>${esc(r.explicacao)}</div></div>
    ${r.problemas.length ? `<h3>O que foi encontrado</h3><ul>${r.problemas.map((p) => `<li><b>${esc(p.titulo)}</b> – ${esc(p.equip)} (${esc(p.onde)})</li>`).join('')}</ul>` : ''}
    <div class="tri" style="margin-bottom:12px"><div><small>Existente</small>${esc(r.existente || '—')}</div><div><small>Exigido pela norma</small>${esc(r.exigido || '—')}</div><div><small>Recomendado</small>${esc(r.recomendado || '—')}</div></div>
    ${r.acoes.length ? `<h3>Como resolver</h3><ul>${r.acoes.map((a) => `<li>${esc(a.texto)}</li>`).join('')}</ul>` : ''}
    <h3>Referência</h3><p>${esc(r.referencia || '—')} ${seloValidacao(r.validacao)}</p>
    ${r.tipoOriginal === 'OBRIGATORIA' && av.casa ? '<p class="peq mudo">Para edificações com licenciamento isto é exigência; em casa unifamiliar é recomendação preventiva.</p>' : ''}
    ${r.tipoEfetivo === 'RECOMENDADA' && r.tipoOriginal === 'RECOMENDADA' ? '<p class="peq mudo">Não é exigido pela norma: é uma recomendação técnica da Fire Command para reduzir o risco.</p>' : ''}`;
  abrirModal('Por quê?', corpo, { icone: 'pergunta' });
}
