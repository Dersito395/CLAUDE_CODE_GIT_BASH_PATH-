import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../js/geo.js';
const perto = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b} (±${tol})`);
const ref = JSON.parse(readFileSync(new URL('./referencia-geo.json', import.meta.url)));
test('distância, área e UTM conferem com o PROJ', () => {
  for (const r of ref.casos) { perto(G.distancia(r.a, r.b), r.dist, r.dist * 1e-5 + 0.01); const u = G.paraUTM(...r.a); perto(u[0], r.utm[0], 0.02); perto(u[1], r.utm[1], 0.02); }
  perto(G.areaHa({ type: 'Polygon', coordinates: [ref.poligono] }), ref.areaHa, ref.areaHa * 2e-4);
});
test('quadrícula Sentinel-2', () => assert.deepEqual(G.quadriculaMGRS(-50.10, -22.40), { zona: 22, banda: 'K', quadrado: 'EA' }));
const q = { type: 'Polygon', coordinates: [[[-50, -22], [-49.99, -22], [-49.99, -21.99], [-50, -21.99], [-50, -22]]] };
const per = G.comprimento(q.coordinates[0]);
test('trecho pega o caminho curto e o contrário', () => {
  const a = G.trechoEntre(q, [-49.998, -22.0001], [-49.99, -21.995]), b = G.trechoEntre(q, [-49.998, -22.0001], [-49.99, -21.995], true);
  perto(a.metros + b.metros, per, 0.5); assert.ok(a.metros < b.metros); perto(G.comprimento(a.coords), a.metros, 0.5); perto(G.comprimento(b.coords), b.metros, 0.5);
});
test('cobertura soma sem contar sobreposição e aponta o que falta', () => {
  const a = G.trechoEntre(q, [-49.998, -22], [-49.99, -21.995]), b = G.trechoEntre(q, [-49.992, -22], [-49.995, -21.99]);
  const c = G.cobertura(q, [a.coords, b.coords]);
  perto(c.coberto + c.faltas.reduce((s, f) => s + f.metros, 0), per, 1); assert.equal(c.faltas.length, 1); assert.ok(c.coberto < a.metros + b.metros);
  const resto = G.trechoEntre(q, [-49.998, -22], [-49.995, -21.99]);
  perto(G.cobertura(q, [a.coords, b.coords, resto.coords]).coberto, per, 1);
  assert.equal(G.cobertura(q, []).coberto, 0);
});
test('cobertura com trecho que passa pelo ponto inicial', () => {
  const t = G.trechoEntre(q, [-50, -21.997], [-49.997, -22]); const c = G.cobertura(q, [t.coords]); perto(c.coberto, t.metros, 0.5);
});
test('dois polígonos: cada trecho conta no seu', () => {
  const m = { type: 'MultiPolygon', coordinates: [q.coordinates, [q.coordinates[0].map(([x, y]) => [x + 0.05, y])]] };
  const t = G.trechoEntre(m, [-49.948, -22], [-49.94, -21.995]); assert.equal(t.anel, 1); perto(G.cobertura(m, [t.coords]).coberto, t.metros, 0.5);
});
test('dentro, furo e polígono cruzado', () => {
  assert.ok(G.dentro(q, [-49.995, -21.995])); assert.ok(!G.dentro(q, [-49.98, -21.995]));
  assert.ok(G.seCruza([[0, 0], [1, 1], [1, 0], [0, 1]])); assert.ok(!G.seCruza(q.coordinates[0]));
});
test('coordenada colada: decimal, graus e links do Google', () => {
  const p = [-50.1, -22.4], c = (t) => G.lerCoordenada(t)?.map((x) => +x.toFixed(4));
  for (const t of ['-22.400000, -50.100000', '-22,4 -50,1', `22°24'00.0"S 50°06'00.0"W`, 'https://www.google.com/maps/@-22.4,-50.1,15z', 'https://www.google.com/maps/place/X/@-22.41,-50.11,17z/data=!3d-22.4!4d-50.1', 'https://maps.google.com/?q=-22.4,-50.1']) assert.deepEqual(c(t), p, t);
  for (const t of ['', 'Marília', '-50.1, -122.4', 'https://maps.app.goo.gl/abc']) assert.equal(G.lerCoordenada(t), null, t);
});
