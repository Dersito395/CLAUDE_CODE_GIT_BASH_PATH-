// Backup completo (com fotos), GeoJSON e KML.
import { db } from './db.js';
import { TIPOS, ativas, valorTexto, tituloItem } from './catalogo.js';
const b64 = (blob) => new Promise((ok, falha) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = () => falha(f.error); f.readAsDataURL(blob); });
export const nomeArquivo = (v, ext) => `${(v.imovel.nome || 'fazenda').normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'fazenda'}-${v.data}.${ext}`;

export async function backup(v) {
  const partes = [`{"formato":"firecommand-florestal","versao":1,"geradoEm":${JSON.stringify(new Date().toISOString())},"vistorias":[${JSON.stringify(v)}],"itens":${JSON.stringify(await db.itens(v.id, { excluidos: true }))},"trilha":${JSON.stringify(await db.trilha(v.id))},"fotos":[`];
  const fotos = await db.fotos(v.id);
  for (let i = 0; i < fotos.length; i++) { const { blob, ...m } = fotos[i]; partes.push((i ? ',' : '') + JSON.stringify({ ...m, base64: await b64(blob) })); }
  partes.push(']}');
  return new Blob(partes, { type: 'application/json' });
}
export async function restaurar(arquivo) {
  let o; try { o = JSON.parse(await arquivo.text()); } catch { throw new Error('O arquivo está corrompido ou não é um backup.'); }
  if (o.formato !== 'firecommand-florestal' || !Array.isArray(o.vistorias) || !['itens', 'fotos', 'trilha'].every((k) => Array.isArray(o[k]))) throw new Error('Este arquivo não é um backup do Fire Command Florestal.');
  if (o.versao > 1) throw new Error('Backup feito em versão mais nova. Atualize o app.');
  if (o.itens.some((i) => !TIPOS[i.tipo] || !i.id || typeof i.dados !== 'object')) throw new Error('O backup tem registros que este app não reconhece.');
  o.fotos = o.fotos.map(({ base64, ...m }) => ({ ...m, blob: new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }) }));
  await db.restaurar(o); return o;
}
function propriedades(i) {
  const p = { titulo: tituloItem(i), tipo: TIPOS[i.tipo].nome, atualizado_em: i.atualizadoEm, precisao_m: i.precisao ?? null, origem: i.origem };
  for (const q of ativas(i.tipo, i.dados)) { p[q.id] = i.dados[q.id] ?? null; if (i.dados[`${q.id}_outro`]) p[`${q.id}_outro`] = i.dados[`${q.id}_outro`]; }
  return p;
}
const trilhas = (pts) => Object.values(Object.groupBy ? Object.groupBy(pts, (p) => p.seg) : pts.reduce((m, p) => ((m[p.seg] ||= []).push(p), m), {})).filter((s) => s.length > 1).map((s) => s.map((p) => p.c));
export async function geojson(v) {
  const f = []; if (v.imovel.perimetro) f.push({ type: 'Feature', properties: { titulo: 'Perímetro', tipo: 'perimetro' }, geometry: v.imovel.perimetro });
  for (const i of await db.itens(v.id)) f.push({ type: 'Feature', id: i.id, properties: propriedades(i), geometry: i.geom });
  for (const c of trilhas(await db.trilha(v.id))) f.push({ type: 'Feature', properties: { titulo: 'Trilha percorrida', tipo: 'trilha' }, geometry: { type: 'LineString', coordinates: c } });
  return new Blob([JSON.stringify({ type: 'FeatureCollection', name: v.imovel.nome, features: f })], { type: 'application/geo+json' });
}
const x = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cs = (l) => l.map((c) => `${c[0]},${c[1]},0`).join(' ');
function geomKml(g) {
  if (!g) return '';
  const pol = (p) => `<Polygon>${p.map((r, i) => `<${i ? 'inner' : 'outer'}BoundaryIs><LinearRing><coordinates>${cs(r)}</coordinates></LinearRing></${i ? 'inner' : 'outer'}BoundaryIs>`).join('')}</Polygon>`;
  return { Point: () => `<Point><coordinates>${cs([g.coordinates])}</coordinates></Point>`, LineString: () => `<LineString><tessellate>1</tessellate><coordinates>${cs(g.coordinates)}</coordinates></LineString>`, Polygon: () => pol(g.coordinates), MultiPolygon: () => `<MultiGeometry>${g.coordinates.map(pol).join('')}</MultiGeometry>` }[g.type]();
}
export async function kml(v) {
  const marca = (n, d, g) => `<Placemark><name>${x(n)}</name><description>${x(d)}</description>${geomKml(g)}</Placemark>`;
  const itens = await db.itens(v.id);
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(v.imovel.nome)}</name>${v.imovel.perimetro ? marca('Perímetro', '', v.imovel.perimetro) : ''}${itens.map((i) => marca(tituloItem(i), ativas(i.tipo, i.dados).map((p) => `${p.texto} ${valorTexto(p, i.dados)}`).join('\n'), i.geom)).join('')}${trilhas(await db.trilha(v.id)).map((c) => marca('Trilha percorrida', '', { type: 'LineString', coordinates: c })).join('')}</Document></kml>`], { type: 'application/vnd.google-earth.kml+xml' });
}
export async function entregar(blob, nome) {
  const f = new File([blob], nome, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f], title: nome }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
