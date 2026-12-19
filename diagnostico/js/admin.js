// Administração: base de regras normativas (editável, sem código), nuvem e backup.
import { icon } from './icons.js';
import { esc, toast, abrirModal, fecharModal, confirmar, seloValidacao, lerArquivo, dataBR, $ } from './ui.js';
import { db } from './db.js';
import { salvarBase, render, sincronizarSilencioso } from './app.js';
import * as nuvem from './sync.js';
import { secoesValidacao } from './motor.js';

const hoje = () => new Date().toISOString().slice(0, 10);

export async function telaAdmin(S) {
  const B = S.base;
  const meta = (await db.config('regrasMeta')) || { origem: 'padrão (arquivo do app)' };
  const cfg = await nuvem.configNuvem();
  const sess = await nuvem.sessao().catch(() => null);
  const busca = (S.adminBusca || '').toLowerCase();
  const fst = S.adminFiltro || 'todas';
  const regras = B.regras.filter((r) => (fst === 'todas' || (fst === 'validar' ? r.status !== 'VALIDADA' : r.status === 'VALIDADA')) &&
    (!busca || [r.id, r.titulo, r.referencia, r.equipamento].join(' ').toLowerCase().includes(busca)));
  const nVal = B.regras.filter((r) => r.status === 'VALIDADA').length;
  const uso = await db.usoEstimado();
  return `<div class="cab-tela"><h1>Administração</h1><p>Base de regras normativas, nuvem e dados do aparelho.</p></div>
  <div class="aviso laranja">${icon('alerta')}<div><b>${nVal} de ${B.regras.length} regras validadas.</b> Confira cada regra com o texto oficial do Decreto 69.118/2024 e das ITs do CBPMESP em vigor. Depois de conferir, toque em <b>Validar</b>: a data da verificação fica registrada e a marca "A VALIDAR" some do relatório.</div></div>
  <div class="cartao"><h3>${icon('lista')} Base de regras <span class="peq mudo">versão ${esc(B.versao)} • origem: ${esc(meta.origem)}${meta.atualizadoEm ? ' • ' + new Date(meta.atualizadoEm).toLocaleString('pt-BR') : ''}</span></h3>
    <div class="linha" style="margin:10px 0">
      <button class="btn peq prim" data-a="adm-nova">${icon('mais')} Nova regra</button>
      <button class="btn peq" data-a="adm-json" data-sec="ocupacoes">Ocupações</button>
      <button class="btn peq" data-a="adm-json" data-sec="classificacao">Classificação / processos</button>
      <button class="btn peq" data-a="adm-json" data-sec="pesosNota">Pesos da nota</button>
      <button class="btn peq" data-a="adm-json" data-sec="verificacoesItem">Verificações de equipamento</button>
      <button class="btn peq" data-a="adm-json" data-sec="fontes">Fontes</button>
    </div>
    <div class="linha" style="margin-bottom:10px">
      <button class="btn peq" data-a="adm-exportar">${icon('download')} Exportar JSON</button>
      <button class="btn peq" data-a="adm-importar">${icon('upload')} Importar JSON</button>
      <button class="btn peq perigo" data-a="adm-restaurar">${icon('sync')} Restaurar base do app</button>
      ${nuvem.nuvemConfigurada() && sess ? `<button class="btn peq flor" data-a="adm-publicar">${icon('nuvem')} Publicar para todos os técnicos</button>` : ''}
    </div>
    <label class="busca">${icon('lista')}<input data-a-input="adm-busca" placeholder="Buscar por código, título, IT…" value="${esc(S.adminBusca || '')}"></label>
    <div class="filtros">${[['todas', 'Todas'], ['validar', 'A validar'], ['validadas', 'Validadas']].map(([k, r]) => `<button class="chip ${fst === k ? 'on' : ''}" data-a="adm-filtro" data-f="${k}">${r}</button>`).join('')}</div>
    ${regras.map((r) => `<div class="regra-linha">
      <code>${esc(r.id)}</code>
      <div><b>${esc(r.titulo)}</b> ${r.ativa === false ? '<span class="peq mudo">(desativada)</span>' : ''}<br>
        <span class="${r.tipo === 'OBRIGATORIA' ? 'tipo-o' : 'tipo-r'}">${r.tipo}</span> <span class="peq mudo">• ${esc(r.referencia)}</span> ${seloValidacao(r.status)}
        ${r.verificadoEm ? `<span class="peq mudo">• verificada em ${dataBR(r.verificadoEm)}</span>` : ''}</div>
      <div class="linha">${r.status !== 'VALIDADA' ? `<button class="btn peq flor" data-a="adm-validar" data-id="${esc(r.id)}">${icon('check')} Validar</button>` : ''}
        <button class="btn-ic" data-a="adm-editar" data-id="${esc(r.id)}" aria-label="Editar">${icon('editar')}</button></div></div>`).join('') || '<p class="mudo">Nenhuma regra encontrada.</p>'}
  </div>
  <div class="cartao"><h3>${icon('escudo')} Classificação, ocupações e verificações</h3>
    <p class="peq mudo">Além das regras, estes valores também aparecem como "A VALIDAR" até serem conferidos. Para conferir ou corrigir os valores, use os botões de edição acima; depois, valide a seção inteira.</p>
    ${secoesValidacao(B).map((sec) => { const nv = sec.itens.filter((x) => x.status === 'VALIDADA').length; return `<div class="regra-linha">
      <code>${nv}/${sec.itens.length}</code>
      <div><b>${esc(sec.nome)}</b><br>${seloValidacao(nv === sec.itens.length ? 'VALIDADA' : 'A VALIDAR')}</div>
      <div class="linha">${nv < sec.itens.length ? `<button class="btn peq flor" data-a="adm-validar-sec" data-sec="${sec.id}">${icon('check')} Validar seção</button>` : ''}</div></div>`; }).join('')}
  </div>
  <div class="cartao"><h3>${icon('nuvem')} Nuvem (Supabase)</h3>
    <p class="peq mudo">Informe a URL do projeto e a chave pública (anon). Elas ficam só neste aparelho. Antes, rode o arquivo <code>sql/supabase.sql</code> no SQL Editor do Supabase.</p>
    <div class="grade g2"><label class="campo"><span>URL do projeto</span><input id="sb-url" placeholder="https://xxxx.supabase.co" value="${esc(cfg.url)}"></label>
    <label class="campo"><span>Chave pública (anon key)</span><input id="sb-key" value="${esc(cfg.anonKey)}" autocomplete="off"></label></div>
    <div class="linha" style="margin-top:10px"><button class="btn peq prim" data-a="adm-nuvem-salvar">${icon('check')} Salvar configuração</button>
      ${nuvem.nuvemConfigurada() ? (sess ? `<span class="peq">Conectado como <b>${esc(sess.user.email)}</b></span><button class="btn peq" data-a="sync">${icon('sync')} Sincronizar agora</button>` : `<button class="btn peq" data-a="adm-login">${icon('usuario')} Entrar na conta</button>`) : ''}</div>
    ${(await db.config('ultimaSync')) ? `<p class="peq mudo" style="margin-top:8px">Última sincronização: ${new Date(await db.config('ultimaSync')).toLocaleString('pt-BR')}</p>` : ''}
  </div>
  <div class="cartao"><h3>${icon('escudo')} Dados do aparelho</h3>
    <p class="peq mudo">${uso ? `Espaço usado: ${(uso.usage / 1048576).toFixed(1)} MB de ${(uso.quota / 1048576).toFixed(0)} MB disponíveis.` : ''} Os diagnósticos ficam no aparelho mesmo sem internet. Faça backup regularmente se não usar a nuvem.</p>
    <div class="linha"><button class="btn peq" data-a="adm-backup">${icon('download')} Backup completo (com fotos)</button><button class="btn peq" data-a="adm-restaurar-backup">${icon('upload')} Restaurar backup</button></div>
  </div>`;
}

function formRegra(r) {
  const j = (o) => esc(JSON.stringify(o ?? {}, null, 2));
  return `<div class="grade" style="gap:10px">
    <div class="grade g2"><label class="campo"><span>Código</span><input id="r-id" value="${esc(r.id)}" ${r._nova ? '' : 'readonly'}></label>
      <label class="campo"><span>Equipamento</span><input id="r-equip" value="${esc(r.equipamento)}" placeholder="extintor, detector_fumaca, verificacao…"></label></div>
    <label class="campo"><span>Título</span><input id="r-tit" value="${esc(r.titulo)}"></label>
    <div class="grade g2"><label class="campo"><span>Tipo</span><select id="r-tipo"><option ${r.tipo === 'OBRIGATORIA' ? 'selected' : ''}>OBRIGATORIA</option><option ${r.tipo === 'RECOMENDADA' ? 'selected' : ''}>RECOMENDADA</option></select></label>
      <label class="campo"><span>Prioridade quando faltar</span><select id="r-prio">${['imediato', 'curto', 'melhoria'].map((p) => `<option ${r.prioridade === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label></div>
    <div class="linha"><label class="linha"><input type="checkbox" id="r-vida" ${r.vidaEmRisco ? 'checked' : ''} style="width:22px;height:22px"> Risco à vida (vai para "Imediato")</label>
      <label class="linha"><input type="checkbox" id="r-ativa" ${r.ativa === false ? '' : 'checked'} style="width:22px;height:22px"> Regra ativa</label></div>
    <label class="campo"><span>Referência normativa (IT e item)</span><input id="r-ref" value="${esc(r.referencia)}"></label>
    <label class="campo"><span>Texto explicativo (linguagem simples)</span><textarea id="r-exp">${esc(r.explicacao)}</textarea></label>
    <div class="grade g2"><label class="campo"><span>Situação</span><select id="r-st"><option ${r.status !== 'VALIDADA' ? 'selected' : ''}>A VALIDAR</option><option ${r.status === 'VALIDADA' ? 'selected' : ''}>VALIDADA</option></select></label>
      <label class="campo"><span>Data da última verificação</span><input type="date" id="r-ver" value="${esc(r.verificadoEm || '')}"></label></div>
    <label class="campo"><span>Condição (JSON) – categorias, ocupacoes, areaMin/Max, alturaMin/Max, lotacaoMin, riscos, escopo (edificacao | comodo | comodo_risco | verificacao), comodos, glpKgMin, temComodo</span><textarea class="mono" id="r-cond">${j(r.condicao)}</textarea></label>
    <label class="campo"><span>Exigência (JSON) – aceita, quantidadeMinima, minimoPorPavimento, areaPorUnidade, distanciaMaxima, capacidade, texto, sugestao, pergunta…</span><textarea class="mono" id="r-exig">${j(r.exigencia)}</textarea></label>
  </div>`;
}

function lerFormRegra(base) {
  let condicao, exigencia;
  try { condicao = JSON.parse($('#r-cond').value || '{}'); } catch (e) { throw new Error('Condição: JSON inválido – ' + e.message); }
  try { exigencia = JSON.parse($('#r-exig').value || '{}'); } catch (e) { throw new Error('Exigência: JSON inválido – ' + e.message); }
  const id = $('#r-id').value.trim();
  if (!id) throw new Error('Informe o código da regra');
  return {
    ...base, id, equipamento: $('#r-equip').value.trim(), titulo: $('#r-tit').value.trim(),
    condicao, exigencia, tipo: $('#r-tipo').value, referencia: $('#r-ref').value.trim(), prioridade: $('#r-prio').value,
    vidaEmRisco: $('#r-vida').checked, ativa: $('#r-ativa').checked, explicacao: $('#r-exp').value.trim(),
    status: $('#r-st').value, verificadoEm: $('#r-ver').value || null, _nova: undefined,
  };
}

function baixar(nome, conteudo, tipo = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function validarBase(b) {
  if (!b || !Array.isArray(b.regras) || !Array.isArray(b.ocupacoes) || !b.classificacao || !b.pesosNota || !b.verificacoesItem) throw new Error('Arquivo não parece uma base de regras válida.');
  const ids = new Set();
  for (const r of b.regras) {
    if (!r.id || ids.has(r.id)) throw new Error('Código de regra ausente ou repetido: ' + r.id);
    ids.add(r.id);
  }
}

export async function acaoAdmin(a, el, S) {
  if (!a.startsWith('adm-')) return false;
  const B = JSON.parse(JSON.stringify(S.base));
  switch (a) {
    case 'adm-filtro': S.adminFiltro = el.dataset.f; render(); return true;
    case 'adm-validar-sec': {
      const sec = secoesValidacao(B).find((x) => x.id === el.dataset.sec);
      if (!(await confirmar('Validar seção', `Confirma que todos os itens de <b>${esc(sec.nome)}</b> (${sec.itens.length}) foram conferidos com o texto oficial do Decreto 69.118/2024 e das ITs, e que valores e referências estão corretos?`, 'Sim, validar'))) return true;
      for (const x of sec.itens) { x.status = 'VALIDADA'; x.verificadoEm = hoje(); }
      await salvarBase(B);
      toast('Seção validada');
      render();
      return true;
    }
    case 'adm-validar': {
      const r = B.regras.find((x) => x.id === el.dataset.id);
      if (!(await confirmar('Validar regra', `Confirma que <b>${esc(r.id)} – ${esc(r.titulo)}</b> foi conferida com o texto oficial (${esc(r.referencia)}) e que valores e item estão corretos?`, 'Sim, validar'))) return true;
      r.status = 'VALIDADA';
      r.verificadoEm = hoje();
      await salvarBase(B);
      toast('Regra validada');
      render();
      return true;
    }
    case 'adm-nova': case 'adm-editar': {
      const r = a === 'adm-nova'
        ? { _nova: true, id: 'NOVA-' + (B.regras.length + 1), equipamento: '', titulo: '', condicao: { categorias: ['residencial_multi', 'comercial'], escopo: 'edificacao' }, exigencia: { aceita: [], quantidadeMinima: 1, texto: '' }, tipo: 'OBRIGATORIA', referencia: 'IT __ – item __', prioridade: 'curto', vidaEmRisco: false, explicacao: '', status: 'A VALIDAR', verificadoEm: null }
        : B.regras.find((x) => x.id === el.dataset.id);
      const m = abrirModal(a === 'adm-nova' ? 'Nova regra' : 'Editar regra ' + r.id, formRegra(r), {
        icone: 'editar',
        rodape: `${a === 'adm-editar' ? `<button class="btn perigo" data-m="excluir">${icon('lixo')} Excluir</button>` : ''}<span class="espaco"></span><button class="btn" data-m="cancelar">Cancelar</button><button class="btn prim" data-m="salvar">${icon('check')} Salvar</button>`,
      });
      m.addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-m]');
        if (!b) return;
        if (b.dataset.m === 'cancelar') return fecharModal();
        if (b.dataset.m === 'excluir') {
          fecharModal();
          if (!(await confirmar('Excluir regra', `Excluir a regra ${esc(r.id)}? Prefira desativar se ela puder voltar a valer.`, 'Excluir', true))) return;
          B.regras = B.regras.filter((x) => x.id !== r.id);
          await salvarBase(B); toast('Regra excluída'); render();
          return;
        }
        try {
          const nova = lerFormRegra(r);
          delete nova._nova;
          if (r._nova) {
            if (B.regras.some((x) => x.id === nova.id)) throw new Error('Já existe uma regra com este código');
            B.regras.push(nova);
          } else B.regras[B.regras.findIndex((x) => x.id === r.id)] = nova;
          await salvarBase(B);
          fecharModal();
          toast('Regra salva');
          render();
        } catch (e) { toast(e.message, true); }
      });
      return true;
    }
    case 'adm-json': {
      const sec = el.dataset.sec;
      const m = abrirModal('Editar: ' + sec, `<p class="peq mudo">Edição avançada. Mantenha o formato JSON; os campos "status" e "referencia" devem acompanhar cada valor normativo.</p><label class="campo"><textarea class="mono" id="j-sec" style="min-height:52vh">${esc(JSON.stringify(B[sec], null, 2))}</textarea></label>`, {
        icone: 'editar', rodape: `<span class="espaco"></span><button class="btn" data-m="cancelar">Cancelar</button><button class="btn prim" data-m="salvar">Salvar</button>`,
      });
      m.addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-m]');
        if (!b) return;
        if (b.dataset.m === 'cancelar') return fecharModal();
        try {
          B[sec] = JSON.parse($('#j-sec').value);
          validarBase(B);
          await salvarBase(B);
          fecharModal(); toast('Salvo'); render();
        } catch (e) { toast('JSON inválido: ' + e.message, true); }
      });
      return true;
    }
    case 'adm-exportar': {
      B.atualizadoEm = hoje();
      baixar(`regras-firecommand-${hoje()}.json`, JSON.stringify(B, null, 2));
      return true;
    }
    case 'adm-importar': {
      const f = await lerArquivo('application/json,.json');
      if (!f) return true;
      try {
        const nb = JSON.parse(await f.text());
        validarBase(nb);
        if (!(await confirmar('Importar base de regras', `Substituir a base atual (${S.base.regras.length} regras) pela do arquivo (${nb.regras.length} regras, versão ${esc(nb.versao)})?`, 'Importar'))) return true;
        await salvarBase(nb);
        toast('Base importada');
        render();
      } catch (e) { toast(e.message, true); }
      return true;
    }
    case 'adm-restaurar': {
      if (!(await confirmar('Restaurar base do app', 'As alterações e validações feitas neste aparelho serão perdidas (exporte antes, se precisar). Continuar?', 'Restaurar', true))) return true;
      await db.setConfig('regras', null);
      await db.setConfig('regrasMeta', null);
      S.base = S.baseOriginal;
      toast('Base original restaurada');
      render();
      return true;
    }
    case 'adm-publicar': {
      if (!(await confirmar('Publicar base de regras', 'Todos os técnicos passarão a usar esta base na próxima sincronização. Somente administradores podem publicar.', 'Publicar'))) return true;
      try { await salvarBase(B, { publicar: true }); toast('Base publicada na nuvem'); } catch (e) { toast('Não foi possível publicar: ' + e.message, true); }
      render();
      return true;
    }
    case 'adm-nuvem-salvar': {
      const url = $('#sb-url').value.trim().replace(/\/$/, '');
      const anonKey = $('#sb-key').value.trim();
      if (url && !/^https:\/\/.+/.test(url)) return toast('A URL deve começar com https://', true), true;
      await db.setConfig('supabase', { url, anonKey });
      await nuvem.iniciarNuvem();
      toast(url ? 'Nuvem configurada' : 'Nuvem desativada');
      render();
      return true;
    }
    case 'adm-login': {
      const m = abrirModal('Entrar na conta', `<label class="campo"><span>E-mail</span><input id="l-email" type="email" autocomplete="username"></label><label class="campo" style="margin-top:10px"><span>Senha</span><input id="l-senha" type="password" autocomplete="current-password"></label>`, {
        icone: 'usuario', rodape: `<span class="espaco"></span><button class="btn prim" data-m="ok">Entrar</button>`,
      });
      m.addEventListener('click', async (ev) => {
        if (!ev.target.closest('[data-m="ok"]')) return;
        try {
          await nuvem.entrar($('#l-email').value.trim(), $('#l-senha').value);
          S.perfil = await nuvem.perfil();
          await db.setConfig('perfilCache', S.perfil);
          fecharModal(); toast('Conectado'); render();
          sincronizarSilencioso(true);
        } catch (e) { toast(e.message, true); }
      });
      return true;
    }
    case 'adm-backup': {
      const diags = await db.listar();
      const { fotosDe } = await import('./db.js');
      const fotos = {};
      for (const d of diags) for (const f of fotosDe(d)) fotos[f] = await db.foto(f);
      baixar(`backup-firecommand-${hoje()}.json`, JSON.stringify({ tipo: 'backup-firecommand', versao: 1, criadoEm: new Date().toISOString(), diagnosticos: diags, fotos, regras: S.base }));
      toast('Backup gerado. Guarde em local seguro: contém dados pessoais (LGPD).');
      return true;
    }
    case 'adm-restaurar-backup': {
      const f = await lerArquivo('application/json,.json');
      if (!f) return true;
      try {
        const bk = JSON.parse(await f.text());
        if (bk.tipo !== 'backup-firecommand') throw new Error('Arquivo não é um backup do app');
        if (!(await confirmar('Restaurar backup', `Importar ${bk.diagnosticos.length} diagnóstico(s)? Diagnósticos com o mesmo código serão substituídos.`, 'Restaurar'))) return true;
        for (const [id, url] of Object.entries(bk.fotos || {})) if (url) await db.salvarFoto(id, url);
        for (const d of bk.diagnosticos) await db.salvar(d);
        toast('Backup restaurado');
        render();
      } catch (e) { toast(e.message, true); }
      return true;
    }
  }
  return false;
}

document.addEventListener('input', async (ev) => {
  if (ev.target.dataset.aInput !== 'adm-busca') return;
  const { S } = await import('./app.js');
  S.adminBusca = ev.target.value;
  clearTimeout(S.tAdm);
  S.tAdm = setTimeout(async () => { await render(); const i = document.querySelector('[data-a-input="adm-busca"]'); i?.focus(); i?.setSelectionRange(i.value.length, i.value.length); }, 250);
});
