// Mapa de fundo: recorte do Sentinel-2 (10 m) baixado uma vez e guardado no aparelho.
import { paraUTM, quadriculaMGRS } from './geo.js';
const BASE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/';
const buscar = async (u, como) => { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('O servidor de imagens respondeu com erro ' + r.status); return r[como](); };

async function cenas(q, hoje) {
  const out = [];
  for (let m = 0; m < 6 && out.length < 4; m++) {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - m, 1));
    const pre = `sentinel-s2-l2a-cogs/${q.zona}/${q.banda}/${q.quadrado}/${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/`;
    const xml = await buscar(`${BASE}?list-type=2&delimiter=/&prefix=${pre}`, 'text');
    const ids = [...xml.matchAll(/<Prefix>([^<]+\/([^/<]+)\/)<\/Prefix>/g)].filter((x) => x[1] !== pre);
    const infos = await Promise.all(ids.map(async ([, p, id]) => { try { const j = JSON.parse(await buscar(`${BASE}${p}${id}.json`, 'text')); return { p, id, nuvem: j.properties['eo:cloud_cover'], data: j.properties.datetime }; } catch { return null; } }));
    out.push(...infos.filter((x) => x && x.nuvem < 20).sort((a, b) => a.nuvem - b.nuvem));
  }
  return out;
}

export async function baixarMapa([o, s, l, n], aviso = () => {}, hoje = new Date()) {
  const lat = (s + n) / 2, lon = (o + l) / 2, folga = 1000;
  const dy = folga / 111000, dx = folga / (111320 * Math.cos((lat * Math.PI) / 180));
  [o, s, l, n] = [o - dx, s - dy, l + dx, n + dy];
  const W = Math.round(((l - o) * 111320 * Math.cos((lat * Math.PI) / 180)) / 10), H = Math.round(((n - s) * 111000) / 10);
  if (W > 4000 || H > 4000) throw new Error('A área passa de 40 km. Confira o perímetro.');
  aviso('Procurando imagem recente e sem nuvem…');
  const q = quadriculaMGRS(lon, lat), lista = await cenas(q, hoje);
  if (!lista.length) throw new Error('Não achei imagem sem nuvem nos últimos 6 meses.');
  let falha;
  for (const c of lista.slice(0, 4)) {
    try {
      aviso(`Baixando imagem de ${new Date(c.data).toLocaleDateString('pt-BR')}…`);
      const tif = await window.GeoTIFF.fromUrl(`${BASE}${c.p}TCI.tif`), img = await tif.getImage();
      const [x0, y0] = img.getOrigin(), larg = img.getWidth(), alt = img.getHeight();
      const cs = [[o, s], [l, s], [o, n], [l, n]].map(([a, b]) => paraUTM(a, b, q.zona));
      const px = (x) => Math.floor((x - x0) / 10), py = (y) => Math.floor((y0 - y) / 10);
      const win = [Math.max(0, px(Math.min(...cs.map((p) => p[0]))) - 2), Math.max(0, py(Math.max(...cs.map((p) => p[1]))) - 2), Math.min(larg, px(Math.max(...cs.map((p) => p[0]))) + 3), Math.min(alt, py(Math.min(...cs.map((p) => p[1]))) + 3)];
      const w = win[2] - win[0], h = win[3] - win[1];
      const r = await img.readRasters({ window: win, interleave: true });
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const cx = cv.getContext('2d'), im = cx.createImageData(W, H);
      // reprojeta pixel a pixel para Mercator, que é a projeção da tela
      const my = (f) => Math.log(Math.tan(Math.PI / 4 + (f * Math.PI) / 360)), ym = my(s), yn = my(n); let vazio = 0;
      for (let j = 0; j < H; j++) {
        const f = (Math.atan(Math.exp(yn - ((j + 0.5) / H) * (yn - ym))) * 360) / Math.PI - 90;
        for (let i = 0; i < W; i++) {
          const [x, y] = paraUTM(o + ((i + 0.5) / W) * (l - o), f, q.zona), a = px(x) - win[0], b = py(y) - win[1], k = (j * W + i) * 4;
          if (a < 0 || b < 0 || a >= w || b >= h) { vazio++; continue; }
          const z = (b * w + a) * 3; if (!(r[z] || r[z + 1] || r[z + 2])) { vazio++; continue; }
          im.data[k] = r[z]; im.data[k + 1] = r[z + 1]; im.data[k + 2] = r[z + 2]; im.data[k + 3] = 255;
        }
      }
      if (vazio / (W * H) > 0.4) throw new Error('Imagem incompleta nesta área');
      cx.putImageData(im, 0, 0);
      const blob = await new Promise((ok) => { cv.toBlob(ok, 'image/webp', 0.85); });
      return { blob, limites: [o, s, l, n], cena: c.id, data: c.data, parcial: vazio / (W * H) > 0.02 };
    } catch (e) { falha = e; }
  }
  throw falha;
}
