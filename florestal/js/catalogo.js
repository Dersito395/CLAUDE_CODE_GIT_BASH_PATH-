// Perguntas de campo. As chaves das respostas são as mesmas de data/risco.json, para o cálculo da Fase 2.
export const EMPRESA = 'Fire Command';
const op = (id, nome, dica) => ({ id, nome, dica });

export const VEGETACAO = [op('pasto', 'Pasto'), op('cana', 'Cana'), op('soja_milho', 'Soja ou milho'), op('cafe', 'Café'), op('laranja', 'Laranja'), op('abacate', 'Abacate'), op('eucalipto_pinus', 'Eucalipto ou pinus'), op('cerrado', 'Cerrado'), op('mata', 'Mata'), op('varzea', 'Várzea ou brejo'), op('abandonada', 'Área abandonada'), op('solo_exposto', 'Solo sem vegetação'), op('construcoes', 'Construções'), op('outra', 'Outra')];
const COMBUSTIVEL = [
  { id: 'estagio', texto: 'Em que fase está?', tipo: 'opcoes', opcoes: [op('crescendo', 'Crescendo, verde'), op('maduro', 'Maduro ou pronto para colher'), op('palhada', 'Colhido, com palhada'), op('rebaixado', 'Baixo ou roçado'), op('sujo', 'Alto e sujo (macega)'), op('nativa', 'Vegetação nativa')] },
  { id: 'altura', texto: 'Qual a altura do que pode queimar?', dica: 'Compare com o seu corpo.', tipo: 'opcoes', opcoes: [op('ate_20cm', 'Até 20 cm', 'tornozelo'), op('20_50cm', '20 a 50 cm', 'joelho'), op('50_100cm', '50 cm a 1 m', 'cintura'), op('1_2m', '1 a 2 m', 'cabeça'), op('acima_2m', 'Mais de 2 m', 'acima da cabeça')] },
  { id: 'carga', texto: 'Quanto material fino há para queimar?', dica: 'Estimativa visual: folhas, capim, palha e galhos finos.', tipo: 'opcoes', opcoes: [op('muito_baixa', 'Muito pouco', 'até 2 t/ha · quase se vê só chão'), op('baixa', 'Pouco', '2 a 5 t/ha · chão aparece entre as plantas'), op('media', 'Médio', '5 a 10 t/ha · chão quase não aparece'), op('alta', 'Muito', '10 a 20 t/ha · camada fofa ao pisar'), op('muito_alta', 'Excessivo', 'mais de 20 t/ha · difícil de andar')] },
  { id: 'continuidade', texto: 'O material é contínuo no chão?', tipo: 'opcoes', opcoes: [op('continua', 'Contínuo', 'sem falhas'), op('quase_continua', 'Quase contínuo', 'poucas falhas'), op('falhada', 'Falhado', 'manchas separadas'), op('isolada', 'Isolado', 'o fogo teria de pular')] },
  { id: 'vertical', texto: 'O fogo consegue subir para as copas?', dica: 'Capim alto, cipó e galhos baixos formam uma escada.', tipo: 'opcoes', opcoes: [op('sem_escada', 'Não'), op('parcial', 'Em alguns pontos'), op('completa', 'Sim, do chão à copa')] },
  { id: 'secura', texto: 'Como está hoje?', tipo: 'opcoes', opcoes: [op('verde', 'Verde'), op('transicao', 'Secando', 'verde e seco misturados'), op('seco', 'Seco'), op('muito_seco', 'Muito seco', 'quebra na mão')] },
];
const TERRENO = [
  { id: 'declive', texto: 'Qual a inclinação do terreno?', tipo: 'opcoes', opcoes: [op('ate_10', 'Plano ou suave', 'até 10%'), op('10_20', 'Ondulado', '10 a 20%'), op('20_40', 'Forte', '20 a 40%'), op('acima_40', 'Muito forte', 'mais de 40%')] },
  { id: 'vento', texto: 'Como o local recebe o vento?', tipo: 'opcoes', opcoes: [op('protegido', 'Protegido', 'baixada ou atrás de mata'), op('normal', 'Normal'), op('exposto', 'Exposto', 'topo ou campo aberto')] },
];
export const FONTES = [op('rodovia', 'Rodovia'), op('estrada_publica', 'Estrada de uso público'), op('ferrovia', 'Ferrovia'), op('rede_eletrica', 'Rede elétrica'), op('divisa_urbana', 'Divisa com cidade ou bairro'), op('maquinas', 'Máquinas trabalhando'), op('queima_lixo', 'Queima de lixo ou restos'), op('pesca_acampamento', 'Pesca, fogueira, acampamento'), op('historico_5_anos', 'Já pegou fogo em 5 anos'), op('raio', 'Raios frequentes')];
const pFontes = (texto) => ({ id: 'fontes', texto, dica: 'Marque o que existe e se há algum cuidado. Limpeza, poda, placa e vigilância contam.', tipo: 'fontes' });
const pref = (p, ps) => ps.map((q) => ({ ...q, id: `${p}.${q.id}` }));
const sn = (id, texto, extra = {}) => ({ id, texto, tipo: 'opcoes', opcoes: [op('sim', 'Sim'), op('nao', 'Não')], ...extra });
const temAceiro = (d) => d['aceiro.existe'] === 'sim';
const obs = { id: 'obs', texto: 'Alguma observação?', tipo: 'texto', opcional: true };
const queima = (k) => (d) => !['solo_exposto', 'construcoes'].includes(d[k]);
const se = (ps, f) => ps.map((p) => ({ ...p, se: f }));

export const TIPOS = {
  talhao: { nome: 'Talhão', plural: 'Talhões', geom: 'area', cor: '#2E6B52', ajuda: 'Área com a mesma vegetação', perguntas: [
    { id: 'vegetacao', texto: 'O que há neste talhão?', tipo: 'opcoes', opcoes: VEGETACAO }, ...se([...COMBUSTIVEL], queima('vegetacao')), ...TERRENO, pFontes('O que pode começar um fogo aqui?'),
    { id: 'erosao', texto: 'Há sinais de erosão?', dica: 'Importa antes de recomendar aceiro em solo nu.', tipo: 'opcoes', opcoes: [op('nao', 'Não'), op('sulcos', 'Sulcos'), op('ravina', 'Ravina'), op('vocoroca', 'Voçoroca')] }, obs] },
  trecho: { nome: 'Trecho de divisa', plural: 'Trechos de divisa', geom: 'divisa', cor: '#F47A1F', ajuda: 'Pedaço da divisa com a mesma situação', perguntas: [
    { id: 'vizinho.vegetacao', texto: 'O que há do lado do VIZINHO?', dica: 'Observe da divisa. Não entre sem autorização.', tipo: 'opcoes', opcoes: [...VEGETACAO, op('estrada', 'Estrada ou rodovia'), op('agua', 'Rio ou represa')] },
    ...se(pref('vizinho', [...COMBUSTIVEL, ...TERRENO]).map((q) => ({ ...q, texto: `Vizinho: ${q.texto[0].toLowerCase()}${q.texto.slice(1)}` })), (d) => !['solo_exposto', 'construcoes', 'estrada', 'agua'].includes(d['vizinho.vegetacao'])),
    { ...pFontes('O que pode começar um fogo do lado de lá?'), id: 'vizinho.fontes' },
    { id: 'dentro.vegetacao', texto: 'E do lado de DENTRO da fazenda?', tipo: 'opcoes', opcoes: VEGETACAO },
    ...se(pref('dentro', [...COMBUSTIVEL, ...TERRENO]).map((q) => ({ ...q, texto: `Dentro: ${q.texto[0].toLowerCase()}${q.texto.slice(1)}` })), queima('dentro.vegetacao')),
    sn('aceiro.existe', 'Existe aceiro ou carreador limpo na divisa?'),
    { id: 'aceiro.larguraMinima', texto: 'Largura no ponto mais ESTREITO', dica: 'Meça com trena. O GPS do celular não serve para isso.', tipo: 'numero', un: 'm', max: 100, se: temAceiro },
    { id: 'aceiro.larguraMedia', texto: 'Largura mais comum', tipo: 'numero', un: 'm', max: 100, se: temAceiro },
    { id: 'aceiro.limpeza', texto: 'Como está a limpeza do aceiro?', tipo: 'opcoes', opcoes: [op('limpo', 'Limpo', 'só terra ou capim muito baixo'), op('parcial', 'Parcial'), op('sujo', 'Sujo', 'tem o que queimar')], se: temAceiro },
    { id: 'aceiro.continuidade', texto: 'O aceiro tem interrupções?', tipo: 'opcoes', opcoes: [op('sem_interrupcao', 'Nenhuma'), op('poucas_falhas', 'Poucas falhas'), op('interrompido', 'Interrompido')], se: temAceiro },
    sn('aceiro.trafegavel', 'Caminhão ou trator passa pelo aceiro?', { se: temAceiro }),
    { id: 'erosao', texto: 'Há erosão junto à divisa?', tipo: 'opcoes', opcoes: [op('nao', 'Não'), op('sulcos', 'Sulcos'), op('ravina', 'Ravina'), op('vocoroca', 'Voçoroca')] },
    { id: 'coopera', texto: 'O vizinho coopera na prevenção?', tipo: 'opcoes', opcoes: [op('sim', 'Sim'), op('sem_contato', 'Sem contato'), op('nao', 'Não')] }, obs] },
  bem: { nome: 'Pessoas e bens', plural: 'Pessoas e bens', geom: 'ponto', cor: '#D8231B', ajuda: 'Casa, galpão, tanque, animais, mata', perguntas: [
    { id: 'tipo', texto: 'O que precisa ser protegido?', tipo: 'opcoes', opcoes: [op('moradia', 'Casa ou colônia'), op('trabalhadores', 'Local de trabalho'), op('animais_confinados', 'Animais confinados'), op('galpao_maquinas', 'Galpão ou máquinas'), op('combustivel_glp', 'Combustível, gás ou defensivo'), op('silo_armazem', 'Silo ou armazém'), op('irrigacao_energia', 'Irrigação ou energia'), op('app_reserva', 'APP ou Reserva Legal'), op('cultura_perene', 'Café, fruta ou floresta plantada'), op('cana', 'Cana'), op('graos', 'Grãos'), op('pasto_cerca', 'Pasto e cercas')] },
    { id: 'nome', texto: 'Como vocês chamam este local?', tipo: 'texto', opcional: true },
    { id: 'pessoas', texto: 'Quantas pessoas ficam aqui?', tipo: 'numero', un: 'pessoas', max: 5000, se: (d) => ['moradia', 'trabalhadores'].includes(d.tipo) },
    sn('mobilidade', 'Há alguém com dificuldade para sair sozinho?', { dica: 'Criança, idoso, pessoa com deficiência.', se: (d) => ['moradia', 'trabalhadores'].includes(d.tipo) }),
    { id: 'saidas', texto: 'Quantas saídas independentes?', dica: 'Caminhos que levam a lugares diferentes. Se o fogo fechar um, o outro continua livre.', tipo: 'opcoes', opcoes: [op('0', 'Nenhuma'), op('1', 'Uma'), op('2', 'Duas ou mais')], se: (d) => ['moradia', 'trabalhadores'].includes(d.tipo) },
    { id: 'exposicao', texto: 'Como está em volta?', tipo: 'opcoes', opcoes: [op('protegido', 'Protegido', 'faixa limpa em toda a volta'), op('parcial', 'Parcial', 'limpo só em alguns lados'), op('exposto', 'Exposto', 'mato ou palha encostando')] },
    { id: 'faixaLimpa', texto: 'Largura da faixa limpa no ponto mais estreito', tipo: 'numero', un: 'm', max: 500 },
    { id: 'valor', texto: 'Valor aproximado', tipo: 'numero', un: 'R$', max: 1e10, opcional: true }, obs] },
  recurso: { nome: 'Equipamento', plural: 'Equipamentos', geom: 'ponto', cor: '#1E6FD9', ajuda: 'O que existe para combater o fogo', perguntas: [
    { id: 'tipo', texto: 'Qual equipamento?', tipo: 'opcoes', opcoes: [op('abafador', 'Abafador'), op('bomba_costal', 'Bomba costal'), op('soprador', 'Soprador'), op('manual', 'Enxada, rastelo, McLeod'), op('motosserra', 'Motosserra ou roçadeira'), op('caminhao_pipa', 'Caminhão-pipa'), op('trator_tanque', 'Trator com tanque'), op('kit_pickup', 'Kit para caminhonete'), op('motobomba', 'Motobomba'), op('mangueira', 'Mangueiras e engates'), op('grade_lamina', 'Grade ou lâmina'), op('epi', 'EPI florestal'), op('radio', 'Rádio ou sirene'), op('monitoramento', 'Câmera ou estação'), op('extintor', 'Extintor'), op('pinga_fogo', 'Pinga-fogo', 'só registro'), op('outro', 'Outro')] },
    { id: 'quantidade', texto: 'Quantos?', tipo: 'numero', un: 'un.', max: 10000 },
    { id: 'modelo', texto: 'Marca, modelo e ano', tipo: 'texto', opcional: true },
    { id: 'capacidade', texto: 'Capacidade do tanque', tipo: 'numero', un: 'litros', max: 1e6, se: (d) => ['bomba_costal', 'caminhao_pipa', 'trator_tanque', 'kit_pickup'].includes(d.tipo) },
    { id: 'vazao', texto: 'Vazão da bomba', tipo: 'numero', un: 'L/min', max: 1e5, opcional: true, se: (d) => ['caminhao_pipa', 'trator_tanque', 'kit_pickup', 'motobomba'].includes(d.tipo) },
    { id: 'condicao', texto: 'Estado de conservação', tipo: 'opcoes', opcoes: [op('bom', 'Bom'), op('regular', 'Regular'), op('ruim', 'Ruim')] },
    { id: 'teste', texto: 'Funcionou no teste de HOJE?', dica: 'Ligue, acione, confira. Sem teste aprovado, não conta como recurso.', tipo: 'opcoes', opcoes: [op('sim', 'Sim, funcionou'), op('nao', 'Não funcionou'), op('nao_testado', 'Não foi testado')] },
    { id: 'operador', texto: 'Quem sabe operar?', dica: 'Função ou primeiro nome.', tipo: 'texto', opcional: true },
    { id: 'manutencao', texto: 'Data da última manutenção', tipo: 'data', opcional: true }, obs] },
  agua: { nome: 'Ponto de água', plural: 'Pontos de água', geom: 'ponto', cor: '#0E8FA8', ajuda: 'Açude, rio, caixa, poço', perguntas: [
    { id: 'tipo', texto: 'De onde vem a água?', tipo: 'opcoes', opcoes: [op('acude', 'Açude ou represa'), op('rio', 'Rio ou córrego'), op('reservatorio', 'Caixa ou reservatório'), op('poco', 'Poço'), op('hidrante', 'Hidrante')] },
    sn('seca', 'Tem água em agosto e setembro?', { dica: 'Pergunte a quem mora na fazenda.' }),
    { id: 'volume', texto: 'Volume útil na seca', dica: '1.000 litros = 1 m³', tipo: 'numero', un: 'litros', max: 1e10, opcional: true },
    sn('acesso', 'Caminhão chega e consegue manobrar?'),
    { id: 'captacao', texto: 'Como tirar a água?', tipo: 'opcoes', opcoes: [op('bomba_fixa', 'Bomba fixa'), op('motobomba', 'Precisa de motobomba'), op('gravidade', 'Por gravidade'), op('sem_meio', 'Não há como')] }, obs] },
  rota: { nome: 'Rota ou acesso', plural: 'Rotas e acessos', geom: 'ponto', cor: '#7A3FB5', ajuda: 'Saída, porteira, ponte, ponto de encontro', perguntas: [
    { id: 'tipo', texto: 'O que é?', tipo: 'opcoes', opcoes: [op('saida', 'Saída da fazenda'), op('porteira', 'Porteira'), op('ponte', 'Ponte ou mata-burro'), op('ponto_encontro', 'Ponto de encontro'), op('area_segura', 'Área segura', 'sem nada que queime'), op('sem_saida', 'Estrada sem saída')] },
    { id: 'largura', texto: 'Largura livre', tipo: 'numero', un: 'm', max: 100, se: (d) => ['saida', 'porteira', 'ponte'].includes(d.tipo) },
    { id: 'peso', texto: 'Peso máximo que suporta', dica: 'Só preencha se houver placa ou projeto.', tipo: 'numero', un: 't', max: 200, se: (d) => d.tipo === 'ponte' },
    sn('caminhao', 'Um caminhão dos bombeiros passa?', { se: (d) => ['saida', 'porteira', 'ponte'].includes(d.tipo) }),
    sn('trancada', 'Costuma ficar trancada?', { se: (d) => ['saida', 'porteira'].includes(d.tipo) }),
    { id: 'chave', texto: 'Quem tem a chave?', tipo: 'texto', opcional: true, se: (d) => d.trancada === 'sim' },
    { id: 'situacao', texto: 'Situação no dia da visita', tipo: 'opcoes', opcoes: [op('livre', 'Livre'), op('obstruida', 'Obstruída')] },
    sn('sinalizada', 'Está sinalizada?'), { id: 'celular', texto: 'Pega sinal de celular aqui?', tipo: 'opcoes', opcoes: [op('sim', 'Sim'), op('fraco', 'Fraco'), op('nao', 'Não')] }, obs] },
  ponto: { nome: 'Observação', plural: 'Observações', geom: 'ponto', cor: '#4A4D55', ajuda: 'Qualquer coisa que chame atenção', perguntas: [
    { id: 'assunto', texto: 'Sobre o quê?', tipo: 'opcoes', opcoes: [op('ignicao', 'Possível início de fogo'), op('lixo', 'Lixo ou restos de poda'), op('rede', 'Rede elétrica'), op('erosao', 'Erosão'), op('fogo_antigo', 'Marca de fogo antigo'), op('invasao', 'Acesso de estranhos'), op('outro', 'Outro')] },
    { id: 'obs', texto: 'Descreva o que viu', tipo: 'texto' }] },
};
// Vistoria completa precisa ter estes registros, ou a confirmação de que não existem.
export const ESPERADOS = ['talhao', 'trecho', 'bem', 'recurso', 'agua', 'rota'];
export const PODE_NAO_EXISTIR = ['recurso', 'agua'];

export const ativas = (tipo, d) => TIPOS[tipo].perguntas.filter((p) => !p.se || p.se(d));
export const respondida = (p, d) => { const v = d[p.id]; return v !== undefined && v !== null && v !== ''; };
export const faltam = (tipo, d) => ativas(tipo, d).filter((p) => !p.opcional && !respondida(p, d));
const nomeOp = (p, v) => p.opcoes?.find((o) => o.id === v)?.nome;
export function valorTexto(p, d) {
  if (!respondida(p, d)) return 'Não verificado';
  const v = d[p.id];
  if (p.tipo === 'fontes') return Object.keys(v).length ? Object.entries(v).map(([k, c]) => `${FONTES.find((f) => f.id === k)?.nome || k} (${{ nenhum: 'sem cuidado', parcial: 'cuidado parcial', bom: 'bem cuidado' }[c]})`).join(', ') : 'Nenhuma';
  if (p.tipo === 'numero') return `${p.un === 'R$' ? 'R$ ' : ''}${Number(v).toLocaleString('pt-BR')}${p.un === 'R$' ? '' : ' ' + p.un}`;
  if (p.tipo === 'data') return v.split('-').reverse().join('/');
  return nomeOp(p, v) || String(v);
}
export function tituloItem(i) {
  const d = i.dados, T = TIPOS[i.tipo], t = (id) => { const p = T.perguntas.find((x) => x.id === id); return d[id] ? nomeOp(p, d[id]) : ''; };
  const s = { talhao: () => t('vegetacao'), trecho: () => t('vizinho.vegetacao') && `vizinho: ${t('vizinho.vegetacao')}`, bem: () => d.nome || t('tipo'), recurso: () => t('tipo') && `${d.quantidade ? d.quantidade + ' × ' : ''}${t('tipo')}`, agua: () => t('tipo'), rota: () => t('tipo'), ponto: () => t('assunto') }[i.tipo]();
  return i.tipo === 'talhao' || i.tipo === 'trecho' ? `${T.nome} ${i.numero}${s ? ' · ' + s : ''}` : s || `${T.nome} ${i.numero}`;
}
