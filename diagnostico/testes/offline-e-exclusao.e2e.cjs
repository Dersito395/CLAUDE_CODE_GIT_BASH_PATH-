// Reproduz os dois defeitos corrigidos em 01/2027. Uso: node diagnostico/testes/offline-e-exclusao.e2e.cjs
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const raiz = path.join(__dirname, '../..'), mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
(async () => {
  const s = http.createServer((q, r) => { let p = path.join(raiz, decodeURI(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[p.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(8135), U = 'http://localhost:8135/';
  const b = await chromium.launch(); let falhas = 0; const caso = async (n, f) => { try { await f(); console.log('ok  ' + n); } catch (e) { falhas++; console.log('FALHOU  ' + n + ': ' + e.message.split('\n').slice(0, 2).join(' ')); } };

  await caso('abrir o Painel de Campo não apaga o modo offline do diagnóstico', async () => {
    const c = await b.newContext(), p = await c.newPage(); await p.goto(U + 'diagnostico/'); await p.waitForFunction(async () => (await caches.keys()).some((k) => k.startsWith('fc-diag-')) && !!(await navigator.serviceWorker.ready).active);
    await p.evaluate(async () => { await caches.open('painel-de-campo-v0'); }); await p.goto(U); await p.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration('/'); return r?.active?.state === 'activated' && new URL(r.active.scriptURL).pathname === '/sw.js'; }); await p.waitForTimeout(500);
    const ks = await p.evaluate(() => caches.keys()); assert(ks.some((k) => k.startsWith('fc-diag-')), 'sobraram só: ' + ks.join(', ')); assert(!ks.includes('painel-de-campo-v0'), 'versão antiga do próprio Painel deveria sair');
    await c.setOffline(true); await p.goto(U + 'diagnostico/'); await p.waitForFunction(() => !document.querySelector('.carregando')); await c.close();
  });

  // nuvem de mentira: uma lista em memória, com falha de exclusão controlada
  const c = await b.newContext({ serviceWorkers: 'block' }), p = await c.newPage(); await p.goto(U + 'diagnostico/');
  await p.evaluate(async () => {
    const { db } = await import('./js/db.js'), sync = await import('./js/sync.js'); window.N = { remoto: new Map(), erro: null, semPermissao: false };
    const tab = (t) => ({ select: () => { const r = Promise.resolve({ data: t === 'diagnosticos' ? [...N.remoto.values()].map((d) => ({ id: d.id, atualizado_em: d.atualizadoEm })) : [], error: null }); r.eq = (_, id) => ({ single: async () => ({ data: N.remoto.has(id) ? { dados: N.remoto.get(id) } : null }), maybeSingle: async () => ({ data: null }) }); return r; }, upsert: async (x) => { if (t === 'diagnosticos') N.remoto.set(x.id, x.dados); return { error: null }; }, delete: () => ({ eq: async (_, id) => { if (N.erro) return { error: { message: N.erro } }; if (!N.semPermissao) N.remoto.delete(id); return { error: null }; } }) });
    window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u' } } } }) }, from: tab, storage: { from: () => ({}) } }) };
    await db.setConfig('supabase', { url: 'x', anonKey: 'y' }); await sync.iniciarNuvem();
    window.novo = async (id) => { const d = { id, clienteId: 'c', cliente: { nome: id }, comodos: [], edificacao: {} }; await db.salvar(d); await sync.sincronizar(); };
    window.estado = async () => ({ local: (await db.listar()).map((d) => d.id).sort(), nuvem: [...N.remoto.keys()].sort(), fila: (await db.config('excluidos')) || [] }); window.sinc = () => sync.sincronizar(); window.excluir = (id) => db.excluir(id); window.salvarLocal = (id) => db.salvar({ id, clienteId: 'c', cliente: { nome: id }, comodos: [], edificacao: {} });
  });
  const ev = (f, a) => p.evaluate(f, a);
  await caso('exclusão normal: sai do aparelho e da nuvem', async () => { await ev(() => novo('a')); await ev(async () => { await excluir('a'); await sinc(); }); assert.deepEqual(await ev(() => estado()), { local: [], nuvem: [], fila: [] }); });
  await caso('falha na nuvem: o excluído não volta, e a exclusão é tentada de novo', async () => { await ev(() => novo('b')); const r = await ev(async () => { N.erro = 'timeout'; await excluir('b'); return sinc(); }); let e = await ev(() => estado()); assert.deepEqual(e.local, [], 'voltou para o aparelho'); assert.deepEqual(e.fila, ['b']); assert.equal(r.exclusoesPendentes, 1); await ev(async () => { N.erro = null; await sinc(); }); assert.deepEqual(await ev(() => estado()), { local: [], nuvem: [], fila: [] }); });
  await caso('nuvem recusa sem dar erro (sem permissão): também não volta', async () => { await ev(() => novo('c')); await ev(async () => { N.semPermissao = true; await excluir('c'); await sinc(); }); const e = await ev(() => estado()); assert.deepEqual([e.local, e.fila], [[], ['c']]); await ev(async () => { N.semPermissao = false; await sinc(); }); assert.deepEqual((await ev(() => estado())).fila, []); });
  await caso('restaurado de um backup depois de excluído: não é apagado da nuvem', async () => { await ev(() => novo('d')); await ev(async () => { await excluir('d'); await salvarLocal('d'); await sinc(); }); assert.deepEqual(await ev(() => estado()), { local: ['d'], nuvem: ['d'], fila: [] }); });
  await b.close(); s.close(); process.exit(falhas ? 1 : 0);
})();
