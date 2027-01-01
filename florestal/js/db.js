// Banco local (IndexedDB). Cada item é gravado sozinho, a cada resposta, com confirmação em disco.
const NOME = 'firecommand-florestal', VERSAO = 1;
let dbp = null;
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

function abrir() {
  dbp ||= new Promise((ok, falha) => {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('vistorias', { keyPath: 'id' });
      for (const s of ['itens', 'fotos', 'trilha']) d.createObjectStore(s, { keyPath: 'id' }).createIndex('vistoriaId', 'vistoriaId');
      d.createObjectStore('mapas', { keyPath: 'id' });
      d.createObjectStore('config', { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); };
    r.onerror = () => { dbp = null; falha(r.error); };
    r.onblocked = () => falha(new Error('Feche as outras janelas do app e tente de novo.'));
  });
  return dbp;
}
async function tx(stores, modo, fn) {
  const d = await abrir();
  return new Promise((ok, falha) => {
    // "strict" espera o dado chegar ao disco antes de confirmar
    const t = d.transaction(stores, modo, modo === 'readwrite' ? { durability: 'strict' } : undefined);
    let req; try { req = fn(...[].concat(stores).map((s) => t.objectStore(s))); } catch (e) { t.abort(); falha(e); return; }
    t.oncomplete = () => ok(req?.result);
    t.onerror = t.onabort = () => falha(t.error?.name === 'QuotaExceededError' ? new Error('Memória do aparelho cheia. Exporte o backup e libere espaço.') : t.error || new Error('Falha ao gravar'));
  });
}
const doIndice = (s, id) => tx(s, 'readonly', (o) => o.index('vistoriaId').getAll(id));

export const db = {
  vistorias: () => tx('vistorias', 'readonly', (s) => s.getAll()),
  vistoria: (id) => tx('vistorias', 'readonly', (s) => s.get(id)),
  salvarVistoria: (v) => tx('vistorias', 'readwrite', (s) => s.put(v)),
  itens: async (id, { excluidos = false } = {}) => (await doIndice('itens', id)).filter((i) => excluidos || !i.excluidoEm).sort((a, b) => a.numero - b.numero || a.id.localeCompare(b.id)),
  salvarItem: (i) => tx('itens', 'readwrite', (s) => s.put(i)),
  fotos: (id) => doIndice('fotos', id),
  foto: (id) => tx('fotos', 'readonly', (s) => s.get(id)),
  salvarFoto: (f) => tx('fotos', 'readwrite', (s) => s.put(f)),
  excluirFoto: (id) => tx('fotos', 'readwrite', (s) => s.delete(id)),
  // foto e item na mesma transação: ou grava os dois, ou nenhum
  salvarFotoEItem: (f, i) => tx(['fotos', 'itens'], 'readwrite', (a, b) => { a.put(f); return b.put(i); }),
  trilha: async (id) => (await doIndice('trilha', id)).sort((a, b) => a.t - b.t),
  salvarPontoTrilha: (p) => tx('trilha', 'readwrite', (s) => s.put(p)),
  mapa: (id) => tx('mapas', 'readonly', (s) => s.get(id)),
  // do menos para o mais detalhado
  mapas: async (id) => (await Promise.all([id, id + ':sp', id + ':orto'].map((x) => tx('mapas', 'readonly', (s) => s.get(x))))).filter(Boolean),
  pecas: (id) => tx('mapas', 'readonly', (s) => s.getAll(IDBKeyRange.bound(id + ':p:', id + ':p:\uffff'))),
  // troca a foto do Estado de uma vez: se o download falhar no meio, a anterior continua valendo
  trocarEstado: (id, geral, novas) => tx('mapas', 'readwrite', (s) => { s.delete(IDBKeyRange.bound(id + ':p:', id + ':p:\uffff')); novas.forEach((p, n) => s.put({ id: `${id}:p:${n}`, ...p })); return s.put({ id: id + ':sp', ...geral }); }),
  excluirMapa: (id) => tx('mapas', 'readwrite', (s) => s.delete(id)),
  salvarMapa: (m) => tx('mapas', 'readwrite', (s) => s.put(m)),
  config: async (id) => (await tx('config', 'readonly', (s) => s.get(id)))?.valor,
  setConfig: (id, valor) => tx('config', 'readwrite', (s) => s.put({ id, valor })),
  excluirVistoria: (id) => tx(['vistorias', 'itens', 'fotos', 'trilha', 'mapas'], 'readwrite', (v, ...r) => {
    v.delete(id); r[3].delete(id); r[3].delete(id + ':orto'); r[3].delete(id + ':sp'); r[3].delete(IDBKeyRange.bound(id + ':p:', id + ':p:\uffff'));
    for (const s of r.slice(0, 3)) s.index('vistoriaId').openKeyCursor(id).onsuccess = (e) => { const c = e.target.result; if (c) { s.delete(c.primaryKey); c.continue(); } };
  }),
  // Restaura um backup inteiro de uma vez; se algo falhar, nada muda.
  restaurar: (b) => tx(['vistorias', 'itens', 'fotos', 'trilha'], 'readwrite', (v, i, f, t) => {
    const novo = (s, x) => { s.get(x.id).onsuccess = (e) => { const a = e.target.result; if (!a || (x.atualizadoEm || '') > (a.atualizadoEm || '')) s.put(x); }; };
    b.vistorias.forEach((x) => novo(v, x)); b.itens.forEach((x) => novo(i, x)); b.fotos.forEach((x) => f.put(x)); b.trilha.forEach((x) => t.put(x));
  }),
};

export function comprimirImagem(arquivo, max = 1600, q = 0.8) {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : falha(new Error('Não foi possível preparar a foto'))), 'image/jpeg', q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('Não foi possível ler a imagem')); };
    img.src = url;
  });
}
