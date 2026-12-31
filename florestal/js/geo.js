// Geometria geográfica (WGS 84). Coordenadas sempre em [longitude, latitude], como no GeoJSON.
const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F);
const rad = Math.PI / 180;

// Raios de curvatura do elipsoide na latitude: precisão de centímetros em escala de fazenda.
function escala(lat) {
  const s = Math.sin(lat * rad), w = 1 - E2 * s * s;
  return { kx: (A / Math.sqrt(w)) * Math.cos(lat * rad) * rad, ky: ((A * (1 - E2)) / w ** 1.5) * rad };
}
export function distancia(a, b) {
  const { kx, ky } = escala((a[1] + b[1]) / 2);
  return Math.hypot((b[0] - a[0]) * kx, (b[1] - a[1]) * ky);
}
export function comprimento(linha) {
  let s = 0;
  for (let i = 1; i < linha.length; i++) s += distancia(linha[i - 1], linha[i]);
  return s;
}
const mesma = (a, b) => a[0] === b[0] && a[1] === b[1];
export const fechar = (anel) => (anel.length && !mesma(anel[0], anel[anel.length - 1]) ? [...anel, anel[0]] : anel);

export function areaAnel(anel) {
  const r = fechar(anel);
  if (r.length < 4) return 0;
  const lat0 = r.reduce((s, p) => s + p[1], 0) / r.length, { kx, ky } = escala(lat0);
  let s = 0;
  for (let i = 1; i < r.length; i++) {
    const [x1, y1, x2, y2] = [(r[i - 1][0] - r[0][0]) * kx, (r[i - 1][1] - r[0][1]) * ky, (r[i][0] - r[0][0]) * kx, (r[i][1] - r[0][1]) * ky];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s / 2);
}
export const poligonos = (g) => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
export const areaHa = (g) => poligonos(g).reduce((s, p) => s + areaAnel(p[0]) - p.slice(1).reduce((t, h) => t + areaAnel(h), 0), 0) / 10000;
export const aneis = (g) => poligonos(g).map((p) => fechar(p[0]));

export function todosPontos(g) {
  if (!g) return [];
  const out = [];
  (function anda(c) { if (typeof c[0] === 'number') out.push(c); else c.forEach(anda); })(g.coordinates);
  return out;
}
export function limites(gs) {
  const ps = gs.flatMap(todosPontos);
  if (!ps.length) return null;
  let [o, s, l, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of ps) { o = Math.min(o, x); l = Math.max(l, x); s = Math.min(s, y); n = Math.max(n, y); }
  return [o, s, l, n];
}

function cruza(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
export function seCruza(anel) {
  const r = fechar(anel), n = r.length - 1;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (cruza(r[i], r[i + 1], r[j], r[j + 1])) return true;
  }
  return false;
}

// ---------- perímetro como régua: posição em metros ao longo do anel ----------
export function projetar(anel, p) {
  const r = fechar(anel); let melhor = { dist: Infinity, pos: 0, ponto: r[0] }, ac = 0;
  const { kx, ky } = escala(p[1]);
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i], c = distancia(a, b);
    const dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * kx * dx + (p[1] - a[1]) * ky * dy) / l2)) : 0;
    const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = Math.hypot((p[0] - q[0]) * kx, (p[1] - q[1]) * ky);
    if (d < melhor.dist) melhor = { dist: d, pos: ac + c * t, ponto: q };
    ac += c;
  }
  return melhor;
}
export function projetarNoPerimetro(perimetro, p) {
  return aneis(perimetro).map((a, anel) => ({ anel, ...projetar(a, p) })).sort((x, y) => x.dist - y.dist)[0] || null;
}
function pontoEm(r, pos) {
  let ac = 0;
  for (let i = 1; i < r.length; i++) {
    const c = distancia(r[i - 1], r[i]);
    if (ac + c >= pos) { const t = c ? (pos - ac) / c : 0; return [r[i - 1][0] + (r[i][0] - r[i - 1][0]) * t, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * t]; }
    ac += c;
  }
  return r[r.length - 1];
}
// Parte do anel de "de" até "ate", sempre no sentido do desenho (dá a volta no fim).
export function recortar(anel, de, ate) {
  const r = fechar(anel), total = comprimento(r), fim = ate > de ? ate : ate + total;
  const out = [pontoEm(r, de)];
  for (let volta = 0; volta < 2; volta++) {
    let ac = volta * total;
    for (let i = 1; i < r.length; i++) { ac += distancia(r[i - 1], r[i]); if (ac > de + 0.01 && ac < fim - 0.01) out.push(r[i]); }
  }
  out.push(pontoEm(r, fim > total ? fim - total : fim));
  return out;
}
// Escolhe o caminho mais curto entre os dois pontos; "outro" pede o lado contrário.
export function trechoEntre(perimetro, p1, p2, outro = false) {
  const a = projetarNoPerimetro(perimetro, p1); if (!a) return null;
  const anel = aneis(perimetro)[a.anel], b = projetar(anel, p2), total = comprimento(anel);
  const frente = (b.pos - a.pos + total) % total, usarFrente = (frente <= total / 2) !== outro;
  const c = usarFrente ? recortar(anel, a.pos, b.pos) : recortar(anel, b.pos, a.pos);
  return { anel: a.anel, coords: c, metros: usarFrente ? frente : total - frente };
}
// Quanto do perímetro já tem trecho registrado e quais pedaços faltam.
export function cobertura(perimetro, linhas) {
  const res = { total: 0, coberto: 0, faltas: [] };
  aneis(perimetro).forEach((anel, n) => {
    const total = comprimento(anel); let iv = [];
    for (const l of linhas) {
      const m = projetarNoPerimetro(perimetro, l[Math.floor(l.length / 2)]);
      if (!m || m.anel !== n) continue;
      const a = projetar(anel, l[0]).pos, b = projetar(anel, l[l.length - 1]).pos, len = comprimento(l);
      const frente = (b - a + total) % total;
      const [i, t] = Math.abs(frente - len) <= Math.abs(total - frente - len) ? [a, frente] : [b, total - frente];
      if (i + t <= total) iv.push([i, i + t]); else iv.push([i, total], [0, i + t - total]);
    }
    iv.sort((x, y) => x[0] - y[0]);
    const j = [];
    for (const x of iv) { const u = j[j.length - 1]; if (u && x[0] <= u[1] + 0.5) u[1] = Math.max(u[1], x[1]); else j.push([...x]); }
    const cob = j.reduce((s, x) => s + x[1] - x[0], 0);
    res.total += total; res.coberto += cob;
    const f = []; let p = 0;
    for (const x of j) { if (x[0] - p > 1) f.push([p, x[0]]); p = x[1]; }
    if (total - p > 1) f.push([p, total]);
    if (f.length > 1 && f[0][0] === 0 && f[f.length - 1][1] === total) { const u = f.pop(); f[0] = [u[0], f[0][1]]; }
    for (const [x, y] of f) res.faltas.push({ anel: n, metros: (y - x + total) % total || total, coords: j.length ? recortar(anel, x, y) : anel });
  });
  return res;
}
export function dentro(g, p) {
  return poligonos(g).some((pol) => pol.reduce((ac, r, i) => {
    let d = false; const a = fechar(r);
    for (let k = 1; k < a.length; k++) { const [x1, y1] = a[k - 1], [x2, y2] = a[k]; if ((y1 > p[1]) !== (y2 > p[1]) && p[0] < ((x2 - x1) * (p[1] - y1)) / (y2 - y1) + x1) d = !d; }
    return i ? ac && !d : d;
  }, false));
}

// ---------- UTM / MGRS (para achar e ler a imagem Sentinel-2) ----------
export const zonaUTM = (lon) => Math.floor((lon + 180) / 6) + 1;
export function paraUTM(lon, lat, zona = zonaUTM(lon)) {
  const k0 = 0.9996, ep2 = E2 / (1 - E2), fi = lat * rad, s = Math.sin(fi), c = Math.cos(fi), t = Math.tan(fi);
  const N = A / Math.sqrt(1 - E2 * s * s), T = t * t, C = ep2 * c * c, a = (lon - (zona * 6 - 183)) * rad * c;
  const M = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * fi - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * fi)
    + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * fi) - (35 * E2 ** 3 / 3072) * Math.sin(6 * fi));
  const x = k0 * N * (a + (1 - T + C) * a ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * a ** 5 / 120) + 500000;
  const y = k0 * (M + N * t * (a * a / 2 + (5 - T + 9 * C + 4 * C * C) * a ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * a ** 6 / 720));
  return [x, lat < 0 ? y + 1e7 : y];
}
export function quadriculaMGRS(lon, lat) {
  const z = zonaUTM(lon), [x, y] = paraUTM(lon, lat, z);
  const banda = 'CDEFGHJKLMNPQRSTUVWX'[Math.min(19, Math.floor((lat + 80) / 8))];
  const col = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'][(z - 1) % 3][Math.floor(x / 1e5) - 1];
  const lin = 'ABCDEFGHJKLMNPQRSTUV'[(Math.floor(y / 1e5) + (z % 2 ? 0 : 5)) % 20];
  return { zona: z, banda, quadrado: col + lin };
}
export const coordTexto = (p) => (p ? `${p[1].toFixed(6)}, ${p[0].toFixed(6)}` : '');
// Aceita "-22.4, -50.1", "22°24'00"S 50°06'00"W" ou link completo do Google Maps/Earth.
export function lerCoordenada(t) {
  const ok = (la, lo) => (Number.isFinite(la) && Number.isFinite(lo) && la > -34.5 && la < 6 && lo > -75 && lo < -28 ? [lo, la] : null);
  t = decodeURIComponent(t.trim()); let k = t.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/) || t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || t.match(/[?&](?:q|query|center|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (k) return ok(+k[1], +k[2]);
  k = [...t.matchAll(/(\d+)\s*[°º]\s*(?:(\d+)\s*['’′]\s*)?(?:([\d.,]+)\s*["”″]\s*)?([NSLEOW])/gi)];
  if (k.length === 2) { const g = (x) => (+x[1] + (+x[2] || 0) / 60 + (parseFloat((x[3] || '0').replace(',', '.')) || 0) / 3600) * (/[SOW]/i.test(x[4]) ? -1 : 1); return ok(g(k[0]), g(k[1])); }
  k = t.match(/^(-?\d+[.,]\d+)\s*[,;\s]\s*(-?\d+[.,]\d+)$/); return k ? ok(+k[1].replace(',', '.'), +k[2].replace(',', '.')) : null;
}
