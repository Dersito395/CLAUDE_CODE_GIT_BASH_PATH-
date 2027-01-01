// Nuvem (Supabase): login do técnico e sincronização dos diagnósticos.
// O app funciona 100% offline; a sincronização roda quando há internet e login.
// URL e chave pública (anon) são informadas na tela de Administração e ficam só no aparelho.
import { db, fotosDe } from './db.js';

let cliente = null;
let cfgAtual = null;

export async function configNuvem() {
  return (await db.config('supabase')) || { url: '', anonKey: '' };
}

export async function iniciarNuvem() {
  const cfg = await configNuvem();
  cfgAtual = cfg;
  if (!cfg.url || !cfg.anonKey || !window.supabase) { cliente = null; return null; }
  cliente = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'fc-diag-auth' },
  });
  return cliente;
}

export const nuvemConfigurada = () => !!cliente;

export async function sessao() {
  if (!cliente) return null;
  const { data } = await cliente.auth.getSession();
  return data.session || null;
}

export async function entrar(email, senha) {
  if (!cliente) throw new Error('Nuvem não configurada');
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(traduzErro(error.message));
  return data.session;
}

export async function sair() {
  if (cliente) await cliente.auth.signOut();
}

export async function perfil() {
  const s = await sessao();
  if (!s) return null;
  const { data } = await cliente.from('tecnicos').select('nome, papel, ativo').eq('id', s.user.id).maybeSingle();
  return data ? { ...data, email: s.user.email, id: s.user.id } : { nome: s.user.email, papel: 'tecnico', email: s.user.email, id: s.user.id };
}

function traduzErro(m) {
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/fetch|network/i.test(m)) return 'Sem conexão com a internet.';
  return m;
}

function dataUrlParaBlob(u) {
  const [cab, b64] = u.split(',');
  const mime = cab.match(/:(.*?);/)[1];
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
function blobParaDataUrl(b) {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(b); });
}

// Sincroniza tudo. Retorna um resumo para mostrar ao técnico.
export async function sincronizar(aoProgresso = () => {}) {
  if (!cliente) throw new Error('Configure a nuvem na tela de Administração.');
  if (!navigator.onLine) throw new Error('Sem internet. Os dados continuam salvos no aparelho.');
  const s = await sessao();
  if (!s) throw new Error('Faça login para sincronizar.');
  const uid = s.user.id;
  const resumo = { enviados: 0, recebidos: 0, fotos: 0, excluidos: 0 };

  // 1) exclusões feitas offline
  // (se o diagnóstico voltou ao aparelho por um backup, a exclusão deixa de valer)
  const noAparelho = new Set((await db.listar()).map((d) => d.id));
  const excluidos = ((await db.config('excluidos')) || []).filter((id) => !noAparelho.has(id));
  for (const id of excluidos) await cliente.from('diagnosticos').delete().eq('id', id);

  // 2) envio dos diagnósticos alterados
  const enviadas = new Set((await db.config('fotosEnviadas')) || []);
  const locais = await db.listar();
  for (const d of locais.filter((x) => x.pendenteSync)) {
    aoProgresso(`Enviando ${d.cliente?.nome || 'diagnóstico'}…`);
    for (const fid of fotosDe(d)) {
      if (enviadas.has(fid)) continue;
      const url = await db.foto(fid);
      if (!url) continue;
      const { error } = await cliente.storage.from('fotos').upload(`${d.clienteId}/${fid}.jpg`, dataUrlParaBlob(url), { upsert: true, contentType: 'image/jpeg' });
      if (error) throw new Error('Falha ao enviar foto: ' + error.message);
      enviadas.add(fid);
      resumo.fotos++;
    }
    await db.setConfig('fotosEnviadas', [...enviadas]);
    const c = d.cliente || {};
    let r = await cliente.from('clientes').upsert({
      id: d.clienteId, nome: c.nome, telefone: c.telefone, email: c.email, endereco: c.endereco, municipio: c.municipio,
      consentimento_lgpd_em: c.consentimentoEm, atualizado_por: uid, atualizado_em: d.atualizadoEm,
    });
    if (r.error) throw new Error('Falha ao enviar cliente: ' + r.error.message);
    const dados = { ...d };
    delete dados.pendenteSync;
    r = await cliente.from('diagnosticos').upsert({
      id: d.id, cliente_id: d.clienteId, anterior_id: d.anteriorId, tecnico_id: uid,
      data_visita: d.visita?.data || null, categoria: d.edificacao?.categoria || null, ocupacao_id: d.edificacao?.ocupacaoId || null,
      nota: d.resumo?.nota ?? null, nivel: d.resumo?.nivel ?? null, dados, atualizado_em: d.atualizadoEm,
    });
    if (r.error) throw new Error('Falha ao enviar diagnóstico: ' + r.error.message);
    d.pendenteSync = false;
    d.sincronizadoEm = new Date().toISOString();
    await db.salvar(d, { sujo: false });
    resumo.enviados++;
  }

  // 3) recebimento do que mudou em outros aparelhos
  aoProgresso('Buscando atualizações…');
  const { data: remotos, error } = await cliente.from('diagnosticos').select('id, atualizado_em');
  if (error) throw new Error('Falha ao listar diagnósticos: ' + error.message);
  // A lista da nuvem confirma o que saiu mesmo. O que falhou continua na fila e não volta para o aparelho.
  const naNuvem = new Set((remotos || []).map((r) => r.id));
  const pendentes = new Set(excluidos.filter((id) => naNuvem.has(id)));
  const resolvidos = new Set([...noAparelho, ...excluidos.filter((id) => !pendentes.has(id))]);
  await db.setConfig('excluidos', ((await db.config('excluidos')) || []).filter((id) => !resolvidos.has(id)));
  resumo.excluidos = excluidos.length - pendentes.size;
  resumo.exclusoesPendentes = pendentes.size;
  const porId = new Map((await db.listar()).map((d) => [d.id, d]));
  for (const rm of remotos || []) {
    if (pendentes.has(rm.id)) continue;
    const lc = porId.get(rm.id);
    if (lc && (lc.pendenteSync || new Date(lc.atualizadoEm) >= new Date(rm.atualizado_em))) continue;
    const { data: linha } = await cliente.from('diagnosticos').select('dados').eq('id', rm.id).single();
    if (!linha) continue;
    const d = linha.dados;
    for (const fid of fotosDe(d)) {
      if (await db.foto(fid)) continue;
      const { data: blob } = await cliente.storage.from('fotos').download(`${d.clienteId}/${fid}.jpg`);
      if (blob) { await db.salvarFoto(fid, await blobParaDataUrl(blob)); enviadas.add(fid); }
    }
    d.pendenteSync = false;
    d.sincronizadoEm = new Date().toISOString();
    await db.salvar(d, { sujo: false });
    resumo.recebidos++;
  }
  await db.setConfig('fotosEnviadas', [...enviadas]);

  // 4) base de regras publicada pelo administrador
  const { data: rb } = await cliente.from('regras_base').select('dados, atualizado_em').eq('id', 'atual').maybeSingle();
  if (rb) {
    const local = await db.config('regrasMeta');
    if (!local || new Date(rb.atualizado_em) > new Date(local.atualizadoEm)) {
      await db.setConfig('regras', rb.dados);
      await db.setConfig('regrasMeta', { atualizadoEm: rb.atualizado_em, origem: 'nuvem' });
      resumo.regras = true;
    }
  }
  await db.setConfig('ultimaSync', new Date().toISOString());
  return resumo;
}

export async function publicarRegras(base) {
  if (!cliente) throw new Error('Configure a nuvem primeiro.');
  const s = await sessao();
  if (!s) throw new Error('Faça login para publicar.');
  const agora = new Date().toISOString();
  const { error } = await cliente.from('regras_base').upsert({ id: 'atual', dados: base, atualizado_em: agora, atualizado_por: s.user.id });
  if (error) throw new Error(error.message);
  await db.setConfig('regrasMeta', { atualizadoEm: agora, origem: 'nuvem' });
}

export const urlNuvem = () => cfgAtual?.url || '';
