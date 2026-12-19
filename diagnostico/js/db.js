// Armazenamento local (IndexedDB): funciona offline; a sincronização com a nuvem lê daqui.
const NOME = 'firecommand-diagnostico';
const VERSAO = 1;
let dbp = null;

function abrir() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const req = indexedDB.open(NOME, VERSAO);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('diagnosticos')) {
        const s = db.createObjectStore('diagnosticos', { keyPath: 'id' });
        s.createIndex('clienteId', 'clienteId');
      }
      if (!db.objectStoreNames.contains('fotos')) db.createObjectStore('fotos', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('config')) db.createObjectStore('config', { keyPath: 'chave' });
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  return dbp;
}

async function tx(store, modo, fn) {
  const db = await abrir();
  return new Promise((res, rej) => {
    const t = db.transaction(store, modo);
    const s = t.objectStore(store);
    let out;
    Promise.resolve(fn(s)).then((v) => { out = v; });
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const pedido = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const db = {
  async listar() {
    return tx('diagnosticos', 'readonly', (s) => pedido(s.getAll()));
  },
  async obter(id) {
    return tx('diagnosticos', 'readonly', (s) => pedido(s.get(id)));
  },
  async salvar(d, { sujo = true } = {}) {
    d.atualizadoEm = new Date().toISOString();
    if (sujo) d.pendenteSync = true;
    return tx('diagnosticos', 'readwrite', (s) => pedido(s.put(JSON.parse(JSON.stringify(d)))));
  },
  async excluir(id) {
    const d = await this.obter(id);
    if (d) {
      // reavaliações compartilham fotos: só apaga as que nenhum outro diagnóstico usa
      const outros = new Set((await this.listar()).filter((x) => x.id !== id).flatMap(fotosDe));
      for (const f of fotosDe(d)) if (!outros.has(f)) await this.excluirFoto(f);
    }
    await tx('diagnosticos', 'readwrite', (s) => pedido(s.delete(id)));
    const lixo = (await this.config('excluidos')) || [];
    lixo.push(id);
    await this.setConfig('excluidos', lixo);
  },
  async foto(id) {
    if (!id) return null;
    const r = await tx('fotos', 'readonly', (s) => pedido(s.get(id)));
    return r ? r.dataUrl : null;
  },
  async salvarFoto(id, dataUrl, meta = {}) {
    return tx('fotos', 'readwrite', (s) => pedido(s.put({ id, dataUrl, ...meta, criadoEm: new Date().toISOString() })));
  },
  async excluirFoto(id) {
    return tx('fotos', 'readwrite', (s) => pedido(s.delete(id)));
  },
  async config(chave) {
    const r = await tx('config', 'readonly', (s) => pedido(s.get(chave)));
    return r ? r.valor : undefined;
  },
  async setConfig(chave, valor) {
    return tx('config', 'readwrite', (s) => pedido(s.put({ chave, valor })));
  },
  async usoEstimado() {
    if (navigator.storage?.estimate) return navigator.storage.estimate();
    return null;
  },
};

export function fotosDe(d) {
  const ids = [];
  if (d.edificacao?.planta?.fotoId) ids.push(d.edificacao.planta.fotoId);
  for (const m of d.comodos || []) {
    ids.push(...(m.fotos || []));
    for (const e of m.equipamentos || []) if (e.fotoId) ids.push(e.fotoId);
  }
  return ids;
}

// Reduz a imagem antes de guardar (fotos de campo podem ter 10 MB).
export function comprimirImagem(arquivoOuDataUrl, max = 1400, qualidade = 0.78) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      res({ dataUrl: c.toDataURL('image/jpeg', qualidade), largura: c.width, altura: c.height });
    };
    img.onerror = () => rej(new Error('Não foi possível ler a imagem'));
    if (typeof arquivoOuDataUrl === 'string') img.src = arquivoOuDataUrl;
    else {
      const fr = new FileReader();
      fr.onload = () => { img.src = fr.result; };
      fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(arquivoOuDataUrl);
    }
  });
}

// Planta em PDF: desenha a 1ª página com pdf.js (incluído no app, funciona offline).
export async function pdfParaImagem(arquivo) {
  const pdfjs = window.pdfjsLib;
  if (!pdfjs) throw new Error('Leitor de PDF não carregado');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf.worker.min.js', import.meta.url).href;
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: dados }).promise;
  const pag = await doc.getPage(1);
  const v1 = pag.getViewport({ scale: 1 });
  const escala = Math.min(3, 1800 / Math.max(v1.width, v1.height));
  const vp = pag.getViewport({ scale: escala });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width);
  c.height = Math.round(vp.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  await pag.render({ canvasContext: ctx, viewport: vp }).promise;
  return { dataUrl: c.toDataURL('image/jpeg', 0.85), largura: c.width, altura: c.height, paginas: doc.numPages };
}
