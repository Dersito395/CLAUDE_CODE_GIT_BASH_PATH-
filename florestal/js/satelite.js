// Mapa de fundo guardado no aparelho: Sentinel-2 (10 m), CBERS-4A/INPE (2 m) ou ortofoto do drone.
import { paraUTM, quadriculaMGRS } from './geo.js';
const S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/', CB = 'https://brazil-eosats.s3.us-west-2.amazonaws.com/';
const buscar = async (u, como) => { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('O servidor de imagens respondeu com erro ' + r.status); return r[como](); };
const pastas = async (base, pre) => [...(await buscar(`${base}?list-type=2&delimiter=/&prefix=${pre}`, 'text')).matchAll(/<Prefix>([^<]+\/([^/<]+)\/)<\/Prefix>/g)].filter((x) => x[1] !== pre).map((x) => [x[1], x[2]]);

// ---------- área e projeção ----------
export function area([o, s, l, n], folga = 1000) {
  const lat = (s + n) / 2, kx = 111320 * Math.cos((lat * Math.PI) / 180), dy = folga / 111000, dx = folga / kx; [o, s, l, n] = [o - dx, s - dy, l + dx, n + dy];
  const A = { o, s, l, n, lat, lon: (o + l) / 2, larg: (l - o) * kx, alt: (n - s) * 111000 }; if (A.larg > 42000 || A.alt > 42000) throw new Error('A área passa de 40 km. Confira o perímetro.'); return A;
}
const my = (f) => Math.log(Math.tan(Math.PI / 4 + (f * Math.PI) / 360));
const caixa = (A, zona) => { const c = [[A.o, A.s], [A.l, A.s], [A.o, A.n], [A.l, A.n]].map(([x, y]) => (zona ? paraUTM(x, y, zona) : [x, y])); return [Math.min(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[0])), Math.max(...c.map((p) => p[1]))]; };
// Percorre a tela em Mercator e devolve, para cada ponto, a coordenada na projeção da imagem. Exata a cada 16 pontos e interpolada entre eles.
function varrer(A, W, H, zona, f) {
  const P = 16, ym = my(A.s), yn = my(A.n), cols = Math.ceil(W / P) + 1, lat = (j) => (Math.atan(Math.exp(yn - ((j + 0.5) / H) * (yn - ym))) * 360) / Math.PI - 90, pt = (i, j) => { const x = A.o + ((i + 0.5) / W) * (A.l - A.o), y = lat(j); return zona ? paraUTM(x, y, zona) : [x, y]; };
  let a = Array.from({ length: cols }, (_, c) => pt(c * P, 0));
  for (let j0 = 0; j0 < H; j0 += P) { const b = Array.from({ length: cols }, (_, c) => pt(c * P, j0 + P)); for (let j = j0; j < Math.min(H, j0 + P); j++) { const v = (j - j0) / P; for (let i = 0; i < W; i++) { const c = (i / P) | 0, u = (i - c * P) / P, p = a[c], q = a[c + 1], r = b[c], s = b[c + 1]; f(i, j, (p[0] * (1 - u) + q[0] * u) * (1 - v) + (r[0] * (1 - u) + s[0] * u) * v, (p[1] * (1 - u) + q[1] * u) * (1 - v) + (r[1] * (1 - u) + s[1] * u) * v); } } a = b; }
}
// Lê só o recorte, no nível de detalhe mais próximo do pedido.
async function recorte(tif, cx, res, faixas) {
  const base = await tif.getImage(0), [X0, Y0] = base.getOrigin(), R0 = Math.abs(base.getResolution()[0]), n = await tif.getImageCount(); let img = base, r = R0;
  for (let i = 1; i < n; i++) { const t = await tif.getImage(i), rr = (R0 * base.getWidth()) / t.getWidth(); if (t.fileDirectory.NewSubfileType === 4 || Math.abs(t.getWidth() / t.getHeight() - base.getWidth() / base.getHeight()) > 0.02) continue; if (rr > res * 1.05) break; img = t; r = rr; }
  const ry = (Math.abs(base.getResolution()[1]) * base.getHeight()) / img.getHeight(), w = [Math.max(0, Math.floor((cx[0] - X0) / r) - 2), Math.max(0, Math.floor((Y0 - cx[3]) / ry) - 2), Math.min(img.getWidth(), Math.ceil((cx[2] - X0) / r) + 2), Math.min(img.getHeight(), Math.ceil((Y0 - cx[1]) / ry) + 2)];
  if (w[2] <= w[0] || w[3] <= w[1]) return null;
  const k = Math.max(1, Math.floor((res * 1.05) / r)), W = Math.ceil((w[2] - w[0]) / k), H = Math.ceil((w[3] - w[1]) / k), d = await img.readRasters({ window: w, samples: faixas, ...(k > 1 ? { width: W, height: H } : {}) });
  return { d, W, H, x0: X0 + w[0] * r, y0: Y0 - w[1] * ry, rx: ((w[2] - w[0]) * r) / W, ry: ((w[3] - w[1]) * ry) / H };
}
const amostra = (g, b, x, y) => { const u = (x - g.x0) / g.rx - 0.5, v = (g.y0 - y) / g.ry - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= g.W - 1 || j >= g.H - 1) return 0; const k = j * g.W + i, a = b[k], c = b[k + 1], d = b[k + g.W], e = b[k + g.W + 1]; if (!a || !c || !d || !e) return 0; const p = u - i, q = v - j; return (a * (1 - p) + c * p) * (1 - q) + (d * (1 - p) + e * p) * q; };
async function pronta(cv, A, x) { const blob = await new Promise((ok) => { cv.toBlob(ok, 'image/webp', 0.86); }); return { blob, limites: [A.o, A.s, A.l, A.n], ...x }; }
const tela = (W, H) => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'); return { cv, cx, im: cx.createImageData(W, H) }; };

// ---------- Sentinel-2: rápido, cores boas, pouco detalhe ----------
async function cenas(q, hoje) {
  const out = [];
  for (let m = 0; m < 6 && out.length < 4; m++) {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - m, 1)), ids = await pastas(S2, `sentinel-s2-l2a-cogs/${q.zona}/${q.banda}/${q.quadrado}/${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/`);
    const infos = await Promise.all(ids.map(async ([p, id]) => { try { const j = JSON.parse(await buscar(`${S2}${p}${id}.json`, 'text')); return { p, id, nuvem: j.properties['eo:cloud_cover'], data: j.properties.datetime }; } catch { return null; } }));
    out.push(...infos.filter((x) => x && x.nuvem < 20).sort((a, b) => a.nuvem - b.nuvem));
  }
  return out;
}
export async function baixarMapa(lim, aviso = () => {}, hoje = new Date()) {
  const A = area(lim), W = Math.round(A.larg / 10), H = Math.round(A.alt / 10); aviso('Procurando imagem recente e sem nuvem…');
  const q = quadriculaMGRS(A.lon, A.lat), lista = await cenas(q, hoje); if (!lista.length) throw new Error('Não achei imagem sem nuvem nos últimos 6 meses.'); let falha;
  for (const c of lista.slice(0, 4)) {
    try {
      aviso(`Baixando imagem de ${new Date(c.data).toLocaleDateString('pt-BR')}…`); const g = await recorte(await window.GeoTIFF.fromUrl(`${S2}${c.p}TCI.tif`), caixa(A, q.zona), 10), { cv, cx, im } = tela(W, H); let vazio = 0;
      varrer(A, W, H, q.zona, (i, j, x, y) => { const a = Math.floor((x - g.x0) / g.rx), b = Math.floor((g.y0 - y) / g.ry), k = (j * W + i) * 4, z = b * g.W + a; if (a < 0 || b < 0 || a >= g.W || b >= g.H || !(g.d[0][z] || g.d[1][z] || g.d[2][z])) { vazio++; return; } im.data[k] = g.d[0][z]; im.data[k + 1] = g.d[1][z]; im.data[k + 2] = g.d[2][z]; im.data[k + 3] = 255; });
      if (vazio / (W * H) > 0.4) throw new Error('Imagem incompleta nesta área'); cx.putImageData(im, 0, 0); return await pronta(cv, A, { cena: c.id, data: c.data, metros: 10, credito: 'Contém dados Copernicus Sentinel', parcial: vazio / (W * H) > 0.02, _cv: cv });
    } catch (e) { falha = e; }
  }
  throw falha;
}

// ---------- CBERS-4A: 2 m, com as cores ajustadas pelo Sentinel ----------
const estat = (v) => { let n = 0, s = 0, q = 0; for (const x of v) if (x > 0) { n++; s += x; q += x * x; } const m = s / n; return { m, d: Math.sqrt(Math.max(1e-6, q / n - m * m)), cheio: n / v.length }; };
export async function baixarDetalhe(lim, cobertura, base, aviso = () => {}) {
  const A = area(lim), cand = cobertura.cenas.filter(([, , o, s, l, n]) => o < A.o && l > A.l && s < A.s && n > A.n); if (!cand.length) throw new Error('Esta área não está na lista de cenas do INPE.'); aviso('Procurando imagem detalhada do INPE…');
  const abrir = (c, b) => window.GeoTIFF.fromUrl(`${CB}${c.p}${c.id}_BAND${b}.tif`, { blockSize: 262144, cacheSize: 200 }), ids = (await Promise.all(cand.map(([a, b]) => pastas(CB, `CBERS4A/WPM/${a}/${b}/`).catch(() => [])))).flat().map(([p, id]) => ({ p, id, dia: id.split('_')[3] })).sort((a, b) => b.dia.localeCompare(a.dia)).slice(0, 10);
  const testes = (await Promise.all(ids.map(async (c) => { try { const t = await abrir(c, 1), z = (await t.getImage()).getGeoKeys().ProjectedCSTypeGeoKey - 32700, g = await recorte(t, caixa(A, z), 32, [0]); if (!g) return null; const e = estat(g.d[0]); return e.cheio > 0.985 ? { ...c, z, m: e.m, d: e.d } : null; } catch { return null; } }))).filter(Boolean);
  if (!testes.length) throw new Error('Não achei imagem detalhada completa desta área.');
  // nuvem é clara: fica com as cenas perto da mais escura e, entre elas, a mais recente
  const esc = Math.min(...testes.map((t) => t.m)), boas = testes.filter((t) => t.m <= esc * 1.3); let falha;
  for (const c of boas.slice(0, 3)) {
    try {
      const data = `${c.dia.slice(0, 4)}-${c.dia.slice(4, 6)}-${c.dia.slice(6, 8)}T12:00:00Z`; aviso(`Baixando imagem detalhada de ${new Date(data).toLocaleDateString('pt-BR')}…`);
      const res = Math.max(2, Math.max(A.larg, A.alt) / 4000), W = Math.round(A.larg / res), H = Math.round(A.alt / res), cx0 = caixa(A, c.z), rc = Math.max(8, res), [pan, r, g, b] = await Promise.all([abrir(c, 0).then((t) => recorte(t, cx0, res, [0])), ...[3, 2, 1].map((n) => abrir(c, n).then((t) => recorte(t, cx0, rc, [0])))]);
      // pancromática borrada no tamanho das bandas de cor: a razão entre as duas é só o detalhe
      const k = Math.max(1, Math.round(r.rx / pan.rx)), bw = Math.ceil(pan.W / k), bh = Math.ceil(pan.H / k), bd = new Float32Array(bw * bh), bn = new Float32Array(bw * bh); for (let j = 0; j < pan.H; j++) for (let i = 0; i < pan.W; i++) { const z = ((j / k) | 0) * bw + ((i / k) | 0); bd[z] += pan.d[0][j * pan.W + i]; bn[z]++; } for (let z = 0; z < bd.length; z++) bd[z] /= bn[z]; const bor = { W: bw, H: bh, x0: pan.x0, y0: pan.y0, rx: pan.rx * k, ry: pan.ry * k };
      const cor = [r, g, b].map((x) => estat(x.d[0])), ref = base?._cv ? (() => { const d = base._cv.getContext('2d').getImageData(0, 0, base._cv.width, base._cv.height).data; return [0, 1, 2].map((n) => estat(d.filter((_, i) => i % 4 === n))); })() : cor.map((_, n) => ({ m: [95, 90, 70][n], d: 28 })), { cv, cx, im } = tela(W, H); let vazio = 0;
      // cor do Sentinel, um pouco mais clara para enxergar na tela sob sol e no papel
      varrer(A, W, H, c.z, (i, j, x, y) => { const p = amostra(pan, pan.d[0], x, y), q = amostra(bor, bd, x, y), z = (j * W + i) * 4; if (!p || !q) { vazio++; return; } const f = Math.min(2.2, Math.max(0.4, (p / q) ** 1.7)); // realça carreadores, cercas e curvas de nível
        for (let n = 0; n < 3; n++) { const o = [r, g, b][n], v = amostra(o, o.d[0], x, y); im.data[z + n] = Math.max(0, ref[n].m + ((v - cor[n].m) / cor[n].d) * ref[n].d) * f * 1.25 + 8; } im.data[z + 3] = 255; });
      if (vazio / (W * H) > 0.05) throw new Error('Imagem detalhada incompleta'); cx.putImageData(im, 0, 0); return await pronta(cv, A, { cena: c.id, data, metros: +res.toFixed(1), credito: 'Imagem CBERS-4A/WPM, INPE', parcial: false });
    } catch (e) { falha = e; }
  }
  throw falha;
}

// ---------- ortofoto oficial do Estado de São Paulo, 25 cm (IGC, IDE-SP) ----------
const IGC = 'https://www.idesp.sp.gov.br/geoimage/idesp_raster/wms?service=WMS&version=1.1.1&request=GetMap&layers=ORTOFOTOS_SP_2023_2024&styles=&srs=EPSG:3857&format=image/jpeg', RT = 6378137, LADO = 1024, MAX_PECAS = 120;
// A foto original é escura e apagada: clareia e realça para ler sob sol e no papel.
const REALCE = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * (v / 255) ** 0.8 * 1.06);
function realcar(d) { let branco = 0; for (let k = 0; k < d.length; k += 4) { const a = d[k], b = d[k + 1], c = d[k + 2]; if (a > 252 && b > 252 && c > 252) branco++; const m = (a + b + c) / 3; for (let n = 0; n < 3; n++) d[k + n] = REALCE[Math.max(0, Math.min(255, Math.round(m + (d[k + n] - m) * 1.35)))]; } return branco / (d.length / 4); }
// Guarda uma visão geral (até 4000 pontos) e, se a fazenda for maior que isso, também os pedaços em detalhe.
export async function baixarEstado(lim, guardarPeca, aviso = () => {}) {
  const A = area(lim, 500), k = 1 / Math.cos((A.lat * Math.PI) / 180), rad = Math.PI / 180, res = Math.max(0.25, Math.sqrt((A.larg * A.alt) / (MAX_PECAS * 0.85 * LADO * LADO))), lado = LADO * res * k;
  const x0 = RT * A.o * rad, y1 = RT * my(A.n), nx = Math.ceil((RT * A.l * rad - x0) / lado), ny = Math.ceil((y1 - RT * my(A.s)) / lado), f = Math.min(1, 4000 / (Math.max(nx, ny) * LADO)), p = Math.floor(LADO * f), pecas = f < 0.85 ? nx * ny : 0;
  const lon = (x) => x / RT / rad, lat = (y) => (Math.atan(Math.exp(y / RT)) * 360) / Math.PI - 90, g = document.createElement('canvas'); g.width = nx * p; g.height = ny * p; const gx = g.getContext('2d'); gx.imageSmoothingQuality = 'high';
  let fila = 0, prontas = 0, vazio = 0, falha = null; aviso('Baixando a foto aérea do Estado, de 25 cm…');
  const uma = async () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = LADO; const cx = cv.getContext('2d', { willReadFrequently: true });
    while (fila < nx * ny && !falha) {
      const n = fila++, i = n % nx, j = (n / nx) | 0, b = [x0 + i * lado, y1 - (j + 1) * lado, x0 + (i + 1) * lado, y1 - j * lado];
      try {
        let bl; for (let t = 0; ; t++) { try { bl = await buscar(`${IGC}&width=${LADO}&height=${LADO}&bbox=${b.join(',')}`, 'blob'); if (!bl.type.startsWith('image/')) throw new Error('O servidor do Estado não devolveu a imagem'); break; } catch (e) { if (t >= 2) throw e; await new Promise((ok) => { setTimeout(ok, 800 * (t + 1)); }); } }
        const im = await createImageBitmap(bl); cx.drawImage(im, 0, 0); im.close(); const d = cx.getImageData(0, 0, LADO, LADO); vazio += realcar(d.data); cx.putImageData(d, 0, 0); gx.drawImage(cv, i * p, j * p, p, p);
        if (pecas) await guardarPeca(n, { blob: await new Promise((ok) => { cv.toBlob(ok, 'image/jpeg', 0.82); }), limites: [lon(b[0]), lat(b[1]), lon(b[2]), lat(b[3])] });
        aviso(`Baixando a foto aérea do Estado… ${Math.round((++prontas / (nx * ny)) * 100)}%`);
      } catch (e) { falha = e; }
    }
  };
  await Promise.all(Array.from({ length: 6 }, uma)); if (falha) throw falha;
  if (vazio / (nx * ny) > 0.2) throw new Error('O Estado não tem foto aérea completa desta área.');
  const blob = await new Promise((ok) => { g.toBlob(ok, 'image/jpeg', 0.85); }); return { blob, limites: [lon(x0), lat(y1 - ny * lado), lon(x0 + nx * lado), lat(y1)], cena: 'ORTOFOTOS_SP_2023_2024', data: '2024-01-01T12:00:00Z', quando: '2023/2024', metros: +(res / (p / LADO)).toFixed(2), detalhe: +res.toFixed(2), pecas, credito: 'Ortofoto IGC-SP / IDE-SP', parcial: false };
}

// ---------- ortofoto do drone (GeoTIFF) ----------
export async function importarOrtofoto(arquivo, aviso = () => {}) {
  aviso('Lendo a ortofoto…'); let tif; try { tif = await window.GeoTIFF.fromBlob(arquivo); } catch { throw new Error('O arquivo não é um GeoTIFF válido.'); }
  const img = await tif.getImage(), gk = img.getGeoKeys() || {}; let bb; try { bb = img.getBoundingBox(); } catch { throw new Error('A imagem não tem coordenadas. Exporte a ortofoto como GeoTIFF no programa do drone.'); }
  const e = gk.ProjectedCSTypeGeoKey, geo = gk.GTModelTypeGeoKey === 2 || (!e && gk.GeographicTypeGeoKey), zona = e >= 32718 && e <= 32725 ? e - 32700 : e >= 31978 && e <= 31985 ? e - 31960 : null; if (!geo && !zona) throw new Error(`Sistema de coordenadas não aceito (${e || 'desconhecido'}). Use WGS 84 ou SIRGAS 2000, geográfico ou UTM Sul.`);
  // limites em latitude e longitude, por busca inversa simples
  const inv = (x, y) => { if (!zona) return [x, y]; let lo = zona * 6 - 183, la = -22; for (let i = 0; i < 12; i++) { const [a, b] = paraUTM(lo, la, zona), c = paraUTM(lo + 1e-4, la, zona), d = paraUTM(lo, la + 1e-4, zona), m = (c[0] - a) / 1e-4, n = (d[0] - a) / 1e-4, p = (c[1] - b) / 1e-4, q = (d[1] - b) / 1e-4, D = m * q - n * p; lo += (q * (x - a) - n * (y - b)) / D; la += (-p * (x - a) + m * (y - b)) / D; } return [lo, la]; };
  const c = [[bb[0], bb[1]], [bb[2], bb[1]], [bb[0], bb[3]], [bb[2], bb[3]]].map((p) => inv(...p)), lim = [Math.min(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[0])), Math.max(...c.map((p) => p[1]))], A = area(lim, 0), res = Math.max(A.larg, A.alt) / Math.min(4000, Math.max(img.getWidth(), img.getHeight())), W = Math.max(1, Math.round(A.larg / res)), H = Math.max(1, Math.round(A.alt / res));
  aviso('Ajustando ao mapa…'); const ns = img.getSamplesPerPixel(), sp = ns >= 3 ? [0, 1, 2, ...(ns >= 4 ? [3] : [])] : [0], g = await recorte(tif, caixa(A, zona), zona ? res : res / (111320 * Math.cos((A.lat * Math.PI) / 180)), sp), { cv, cx, im } = tela(W, H); if (!(g.d[0] instanceof Uint8Array || g.d[0] instanceof Uint8ClampedArray)) throw new Error('Exporte a ortofoto em cores comuns (RGB de 8 bits).');
  varrer(A, W, H, zona, (i, j, x, y) => { const a = Math.floor((x - g.x0) / g.rx), b = Math.floor((g.y0 - y) / g.ry); if (a < 0 || b < 0 || a >= g.W || b >= g.H) return; const z = b * g.W + a, k = (j * W + i) * 4; if (g.d[3] && !g.d[3][z]) return; for (let n = 0; n < 3; n++) im.data[k + n] = g.d[Math.min(n, g.d.length - 1)][z]; im.data[k + 3] = 255; });
  cx.putImageData(im, 0, 0); return pronta(cv, A, { cena: arquivo.name, data: new Date(arquivo.lastModified).toISOString(), metros: +res.toFixed(2), credito: 'Ortofoto de drone', parcial: false, orto: true });
}
