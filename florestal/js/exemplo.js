// Fazenda fictícia, só para demonstração e treinamento.
import { uid } from './db.js';
import { trechoEntre } from './geo.js';
export function exemplo(tecnico) {
  const agora = new Date().toISOString(), id = uid(), n = {};
  const anel = [[-50.110, -22.410], [-50.092, -22.412], [-50.088, -22.396], [-50.106, -22.392], [-50.110, -22.410]];
  const per = { type: 'MultiPolygon', coordinates: [[anel]] };
  const v = { id, demo: true, data: agora.slice(0, 10), tecnico, criadoEm: agora, atualizadoEm: agora, versao: 1, cliente: { nome: 'Cliente de demonstração', telefone: '', consentimentoEm: agora }, imovel: { nome: 'Fazenda Exemplo', municipio: 'Marília', car: '', areaDeclarada: null, perimetro: per, origemPerimetro: 'exemplo', culturas: ['pasto', 'cana'] }, naoExiste: {}, normas: {} };
  const it = (tipo, geom, dados) => { n[tipo] = (n[tipo] || 0) + 1; return { id: uid(), vistoriaId: id, tipo, numero: n[tipo], geom, dados, fotos: [], origem: 'exemplo', precisao: null, autor: tecnico, versao: 1, criadoEm: agora, atualizadoEm: agora }; };
  const pt = (x, y) => ({ type: 'Point', coordinates: [x, y] });
  const v1 = { estagio: 'sujo', altura: '50_100cm', carga: 'media', continuidade: 'continua', vertical: 'parcial', secura: 'transicao', declive: '10_20', vento: 'exposto' };
  const p = (k, o) => Object.fromEntries(Object.entries(o).map(([a, b]) => [`${k}.${a}`, b]));
  return { v, itens: [
    it('talhao', { type: 'Polygon', coordinates: [[[-50.110, -22.410], [-50.101, -22.411], [-50.0985, -22.3937], [-50.106, -22.392], [-50.110, -22.410]]] }, { vegetacao: 'pasto', ...v1, fontes: { rede_eletrica: 'parcial', maquinas: 'nenhum' }, erosao: 'sulcos' }),
    it('talhao', { type: 'Polygon', coordinates: [[[-50.101, -22.411], [-50.092, -22.412], [-50.088, -22.396], [-50.0985, -22.3937], [-50.101, -22.411]]] }, { vegetacao: 'cana', estagio: 'maduro', altura: 'acima_2m' }),
    it('trecho', { type: 'LineString', coordinates: trechoEntre(per, anel[0], anel[1]).coords }, { 'vizinho.vegetacao': 'abandonada', ...p('vizinho', { ...v1, altura: '1_2m', carga: 'alta' }), 'vizinho.fontes': { rodovia: 'nenhum', historico_5_anos: 'nenhum' }, 'dentro.vegetacao': 'pasto', ...p('dentro', v1), 'aceiro.existe': 'sim', 'aceiro.larguraMinima': 3, 'aceiro.larguraMedia': 4, 'aceiro.limpeza': 'parcial', 'aceiro.continuidade': 'poucas_falhas', 'aceiro.trafegavel': 'nao', erosao: 'nao', coopera: 'sem_contato' }),
    it('bem', pt(-50.104, -22.404), { tipo: 'moradia', nome: 'Colônia', pessoas: 9, mobilidade: 'sim', saidas: '1', exposicao: 'parcial', faixaLimpa: 8 }),
    it('recurso', pt(-50.1035, -22.4045), { tipo: 'trator_tanque', quantidade: 1, capacidade: 4000, condicao: 'regular', teste: 'nao' }),
    it('agua', pt(-50.098, -22.400), { tipo: 'acude', seca: 'sim', acesso: 'nao', captacao: 'motobomba' }),
  ] };
}
