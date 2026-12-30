// Importa o perímetro: KML, KMZ, GeoJSON ou shapefile (.zip do CAR). Tudo no aparelho, sem internet.
import { areaHa, limites } from './geo.js';

const erro = (m) => { throw new Error(m); };

export async function lerZip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) erro('O arquivo ZIP está incompleto ou corrompido.');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); const out = {};
  for (let i = 0; i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) erro('O arquivo ZIP está corrompido.');
    const met = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), real = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    if (real > 200e6) erro('Arquivo grande demais para abrir no aparelho.');
    if (!nome.endsWith('/')) {
      const ini = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), bruto = u.slice(ini, ini + tam);
      out[nome] = async () => {
        if (met === 0) return bruto.buffer;
        if (met !== 8) erro('Compactação do ZIP não reconhecida.');
        return new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
      };
    }
    p += 46 + nl + el + cl;
  }
  return out;
}

export function lerShp(buf) {
  const v = new DataView(buf);
  if (buf.byteLength < 100 || v.getInt32(0) !== 9994) erro('O arquivo .shp não é válido.');
  const pols = []; let p = 100;
  const area = (r) => r.reduce((s, q, i) => { const a = r[(i + 1) % r.length]; return s + q[0] * a[1] - a[0] * q[1]; }, 0) / 2;
  const contem = (r, q) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > q[1]) !== (r[j][1] > q[1]) && q[0] < ((r[j][0] - r[i][0]) * (q[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
  while (p + 12 <= buf.byteLength) {
    const tam = v.getInt32(p + 4) * 2, c = p + 8, tipo = v.getInt32(c, true);
    if ([5, 15, 25].includes(tipo)) {
      const np = v.getInt32(c + 36, true), nt = v.getInt32(c + 40, true), base = c + 44 + np * 4, ext = [], furos = [];
      for (let i = 0; i < np; i++) {
        const a = v.getInt32(c + 44 + i * 4, true), b = i + 1 < np ? v.getInt32(c + 48 + i * 4, true) : nt, r = [];
        for (let k = a; k < b; k++) r.push([v.getFloat64(base + k * 16, true), v.getFloat64(base + k * 16 + 8, true)]);
        (area(r) <= 0 ? ext : furos).push(r); // no shapefile, anel externo é horário
      }
      if (!ext.length) ext.push(...furos.splice(0));
      const g = ext.map((r) => [r]);
      for (const f of furos) (g.find((x) => contem(x[0], f[0])) || g[0]).push(f);
      pols.push(...g);
    } else if (tipo !== 0) erro('O shapefile precisa ser de polígonos (área do imóvel).');
    p = c + tam;
  }
  return pols;
}

export function lerKml(txt) {
  const doc = new DOMParser().parseFromString(txt, 'text/xml');
  if (doc.querySelector('parsererror')) erro('O arquivo KML está corrompido.');
  const tag = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const coords = (n) => (tag(n, 'coordinates')[0]?.textContent || '').trim().split(/\s+/).map((s) => s.split(',').slice(0, 2).map(Number)).filter((c) => c.length === 2 && c.every(Number.isFinite));
  const pols = tag(doc, 'Polygon').map((pg) => [...tag(pg, 'outerBoundaryIs'), ...tag(pg, 'innerBoundaryIs')].map(coords).filter((r) => r.length >= 4)).filter((p) => p.length);
  if (pols.length) return pols;
  // muitos produtores desenham o limite como caminho fechado
  return tag(doc, 'LineString').map(coords).filter((l) => l.length >= 4 && Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 0.0005).map((l) => [[...l.slice(0, -1), l[0]]]);
}

export function lerGeoJson(o) {
  const g = []; const anda = (x) => {
    if (!x) return;
    if (x.type === 'FeatureCollection') x.features.forEach(anda);
    else if (x.type === 'Feature') anda(x.geometry);
    else if (x.type === 'GeometryCollection') x.geometries.forEach(anda);
    else if (x.type === 'Polygon') g.push(x.coordinates);
    else if (x.type === 'MultiPolygon') g.push(...x.coordinates);
  }; anda(o);
  return g.map((p) => p.map((r) => r.map((c) => c.slice(0, 2))));
}

function conferir(pols) {
  if (!pols.length) erro('Não encontrei nenhuma área (polígono) no arquivo.');
  const geom = { type: 'MultiPolygon', coordinates: pols }, b = limites([geom]);
  if (!b.every(Number.isFinite) || b[0] < -180 || b[2] > 180 || b[1] < -90 || b[3] > 90) erro('As coordenadas do arquivo não estão em latitude e longitude. Exporte em WGS 84 ou SIRGAS 2000 geográfico.');
  if (b[0] < -75 || b[2] > -28 || b[1] < -34.5 || b[3] > 6) erro('O perímetro ficou fora do Brasil. Confira se latitude e longitude não estão trocadas.');
  return { geometria: geom, areaHa: areaHa(geom), areas: pols.map((p) => ({ geometria: { type: 'MultiPolygon', coordinates: [p] }, areaHa: areaHa({ type: 'Polygon', coordinates: p }) })).sort((x, y) => y.areaHa - x.areaHa) };
}

export async function importarArquivo(arq) {
  const nome = arq.name.toLowerCase(), buf = await arq.arrayBuffer(), txt = (b) => new TextDecoder().decode(b);
  if (nome.endsWith('.zip') || nome.endsWith('.kmz')) {
    const z = await lerZip(buf), ns = Object.keys(z), acha = (e) => ns.filter((n) => n.toLowerCase().endsWith(e));
    const kml = acha('.kml')[0]; if (kml) return conferir(lerKml(txt(await z[kml]())));
    const shps = acha('.shp'); if (!shps.length) erro('O ZIP não tem arquivo .shp nem .kml.');
    // no CAR vêm vários temas; a área do imóvel tem "imovel" no nome
    const shp = shps.find((n) => /area.*imovel|imovel/i.test(n)) || shps[0];
    if (shps.length > 1 && !/imovel/i.test(shp)) erro('O ZIP tem vários mapas. Envie só o da área do imóvel.');
    const prj = ns.find((n) => n.toLowerCase() === shp.toLowerCase().replace(/shp$/, 'prj'));
    if (prj && /^\s*PROJCS/i.test(txt(await z[prj]()))) erro('O shapefile está em metros (UTM). Exporte em WGS 84 ou SIRGAS 2000 geográfico.');
    return conferir(lerShp(await z[shp]()));
  }
  if (nome.endsWith('.shp')) return conferir(lerShp(buf));
  if (nome.endsWith('.kml')) return conferir(lerKml(txt(buf)));
  if (nome.endsWith('.json') || nome.endsWith('.geojson')) { let o; try { o = JSON.parse(txt(buf)); } catch { erro('O arquivo GeoJSON está corrompido.'); } return conferir(lerGeoJson(o)); }
  erro('Formato não aceito. Use KML, KMZ, GeoJSON ou o ZIP do shapefile.');
}
