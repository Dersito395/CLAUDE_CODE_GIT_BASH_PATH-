// Catálogo de interface (não normativo): cômodos, equipamentos, riscos e classes de fogo.
// O que é exigido por norma fica em data/regras.json.

export const CATEGORIAS = {
  residencial_uni: { nome: 'Residencial unifamiliar', curto: 'Casa' },
  residencial_multi: { nome: 'Residencial multifamiliar', curto: 'Condomínio / prédio' },
  comercial: { nome: 'Comercial', curto: 'Comercial' },
};

export const COMODOS = [
  { id: 'sala', nome: 'Sala', classes: ['A'] },
  { id: 'quarto', nome: 'Quarto', classes: ['A'] },
  { id: 'cozinha', nome: 'Cozinha', classes: ['A', 'B', 'C'] },
  { id: 'banheiro', nome: 'Banheiro', classes: [] },
  { id: 'garagem', nome: 'Garagem', classes: ['A', 'B', 'C'] },
  { id: 'area_servico', nome: 'Área de serviço', classes: ['A', 'C'] },
  { id: 'escritorio', nome: 'Escritório', classes: ['A', 'C'] },
  { id: 'salao_vendas', nome: 'Salão de vendas', classes: ['A', 'C'] },
  { id: 'estoque', nome: 'Estoque', classes: ['A'] },
  { id: 'cozinha_industrial', nome: 'Cozinha industrial', classes: ['A', 'B', 'C', 'K'] },
  { id: 'corredor', nome: 'Corredor / rota de fuga', classes: ['A'] },
  { id: 'escada', nome: 'Escada', classes: ['A'] },
  { id: 'area_externa', nome: 'Área externa', classes: ['A', 'B'] },
];
export const comodoInfo = (id) => COMODOS.find((c) => c.id === id) || { id, nome: id, classes: [] };

// campos: quais perguntas aparecem no levantamento de cada equipamento
const CAMPOS_EXT = ['capacidade', 'validade', 'inmetro', 'altura', 'desobstruido', 'sinalizado', 'estado'];
export const EQUIPAMENTOS = [
  { id: 'extintor_abc', nome: 'Extintor ABC (pó)', curto: 'ABC', grupo: 'extintor', classes: ['A', 'B', 'C'], capacidades: ['4 kg', '6 kg', '8 kg', '12 kg'], campos: CAMPOS_EXT },
  { id: 'extintor_ap', nome: 'Extintor AP (água)', curto: 'AP', grupo: 'extintor', classes: ['A'], capacidades: ['10 L'], campos: CAMPOS_EXT },
  { id: 'extintor_co2', nome: 'Extintor CO₂', curto: 'CO₂', grupo: 'extintor', classes: ['B', 'C'], capacidades: ['4 kg', '6 kg'], campos: CAMPOS_EXT },
  { id: 'extintor_k', nome: 'Extintor Classe K', curto: 'K', grupo: 'extintor', classes: ['K'], capacidades: ['2 L', '6 L'], campos: CAMPOS_EXT },
  { id: 'extintor_litio', nome: 'Extintor p/ baterias de lítio', curto: 'Lítio', grupo: 'extintor', classes: ['Li'], capacidades: ['2 L', '6 L', '9 L'], campos: CAMPOS_EXT },
  { id: 'detector_fumaca', nome: 'Detector de fumaça', curto: 'Detector', grupo: 'detector', classes: [], capacidades: ['Autônomo (bateria)', 'Endereçável', 'Convencional'], campos: ['capacidade', 'validade', 'estado'], rotuloValidade: 'Troca de bateria / teste' },
  { id: 'placa_saida', nome: 'Placa de saída / rota de fuga', curto: 'Saída', grupo: 'placa', classes: [], capacidades: ['Fotoluminescente', 'Comum (não brilha)'], campos: ['capacidade', 'tamanho', 'distancia', 'altura', 'desobstruido', 'estado'] },
  { id: 'placa_equipamento', nome: 'Placa de equipamento', curto: 'Placa equip.', grupo: 'placa', classes: [], capacidades: ['Fotoluminescente', 'Comum (não brilha)'], campos: ['capacidade', 'tamanho', 'distancia', 'altura', 'desobstruido', 'estado'] },
  { id: 'placa_alerta', nome: 'Placa de alerta', curto: 'Alerta', grupo: 'placa', classes: [], capacidades: ['Choque elétrico', 'Inflamável', 'Proibido fumar', 'Outro'], campos: ['capacidade', 'desobstruido', 'estado'] },
  { id: 'iluminacao_emergencia', nome: 'Iluminação de emergência', curto: 'Iluminação', grupo: 'iluminacao', classes: [], capacidades: ['Bloco autônomo LED (até 30 V)', 'Luminária de tomada', 'Central de baterias'], ajuda: 'Referência: LED até 30 V e autonomia mínima de 1 hora (IT 18/2026 item 5.3; ABNT NBR 10898)', campos: ['capacidade', 'validade', 'desobstruido', 'estado'], rotuloValidade: 'Último teste / bateria' },
];
export const equipInfo = (id) => EQUIPAMENTOS.find((e) => e.id === id) || { id, nome: id, curto: id, campos: [], capacidades: [] };
export const grupoAltura = (tipo) => (tipo.startsWith('extintor') ? 'extintor' : tipo);

export const RISCOS = [
  { id: 'oleo', nome: 'Cozinha com óleo / fritura', classe: 'K', localPadrao: 'cozinha' },
  { id: 'glp', nome: 'Botijão de GLP', classe: 'B', localPadrao: 'area_servico', comQuantidade: true },
  { id: 'painel_eletrico', nome: 'Painel / quadro elétrico', classe: 'C', localPadrao: 'corredor' },
  { id: 'veiculo_eletrico', nome: 'Bicicleta, patinete ou carro elétrico', classe: 'Li', localPadrao: 'garagem' },
  { id: 'carregador_ve', nome: 'Carregador de veículo elétrico', classe: 'Li', localPadrao: 'garagem' },
  { id: 'solar_baterias', nome: 'Sistema solar com baterias', classe: 'Li', localPadrao: 'area_externa' },
  { id: 'powerbanks', nome: 'Power banks / baterias em carga', classe: 'Li', localPadrao: 'quarto' },
  { id: 'material_combustivel', nome: 'Depósito de material combustível', classe: 'A', localPadrao: 'estoque' },
  { id: 'inflamaveis', nome: 'Produtos inflamáveis', classe: 'B', localPadrao: 'area_servico' },
];
export const riscoInfo = (id) => RISCOS.find((r) => r.id === id);

export const BOTIJOES = [
  { id: 'P13', kg: 13 }, { id: 'P20', kg: 20 }, { id: 'P45', kg: 45 }, { id: 'P90', kg: 90 },
];

export const CLASSES_FOGO = {
  A: { nome: 'Classe A', desc: 'sólidos (madeira, papel, tecido)' },
  B: { nome: 'Classe B', desc: 'líquidos e gases inflamáveis' },
  C: { nome: 'Classe C', desc: 'equipamentos elétricos energizados' },
  K: { nome: 'Classe K', desc: 'óleo e gordura de cozinha' },
  Li: { nome: 'Lítio', desc: 'baterias de íon-lítio' },
};

// Classes de fogo de um cômodo: base do tipo + riscos marcados para aquele local.
export function classesDoComodo(comodo, riscos = {}) {
  const set = new Set(comodoInfo(comodo.tipo).classes);
  for (const r of RISCOS) {
    const reg = riscos[r.id];
    if (reg && reg.ativo && (reg.local || r.localPadrao) === comodo.tipo) set.add(r.classe);
  }
  if (comodo.tipo === 'cozinha' && riscos.oleo?.ativo) set.add('K');
  return ['A', 'B', 'C', 'K', 'Li'].filter((c) => set.has(c));
}

export const STATUS = {
  verde: { nome: 'Conforme', cor: '#1E8E4E', curto: 'Conforme' },
  vermelho: { nome: 'Exigência não atendida', cor: '#D8231B', curto: 'Não conforme' },
  amarelo: { nome: 'Precisa de ajuste', cor: '#E9A100', curto: 'Ajustar' },
  azul: { nome: 'Recomendação preventiva', cor: '#1E6FD9', curto: 'Recomendado' },
  cinza: { nome: 'Não verificado', cor: '#8A9099', curto: 'Não verificado' },
};
export const PRIORIDADES = {
  imediato: { nome: 'Imediato', desc: 'risco à vida' },
  curto: { nome: 'Curto prazo', desc: 'corrigir nas próximas semanas' },
  melhoria: { nome: 'Melhoria preventiva', desc: 'reduz o risco' },
};

export const EMPRESA = {
  nome: 'Fire Command',
  slogan: 'Proteção que salva. Tecnologia que previne.',
  regiao: 'Centro-Oeste Paulista',
  telefone: '(14) 99861-9590',
  whatsapp: '5514998619590',
  email: 'firecommandbr@gmail.com',
  instagram: '@firecommand_br',
};

export const AVISO_LEGAL = 'Este relatório é um diagnóstico orientativo de prevenção. Não substitui o AVCB/CLCB, a vistoria do Corpo de Bombeiros nem projeto técnico elaborado por profissional legalmente habilitado.';

// Glossário mostrado no app e no relatório
export const SIGLAS = [
  ['MJ', 'Megajoule: unidade de energia (1 milhão de joules). Mede quanto calor um material libera ao queimar. Ex.: 1 kg de madeira libera cerca de 19 MJ (IT 14/2026, item 4.6).'],
  ['GJ', 'Gigajoule: 1.000 MJ. Usado para a carga de incêndio total do prédio.'],
  ['MJ/m²', 'Carga de incêndio específica: energia que pode ser liberada por metro quadrado de piso. É ela que define a classe de risco.'],
  ['Carga total', 'Carga específica (MJ/m²) × área construída (m²). Mostrada em GJ.'],
  ['Classe de risco', 'Baixo (até 300 MJ/m²), médio (acima de 300 até 1.200 MJ/m²) ou alto (acima de 1.200 MJ/m²). Define, por exemplo, a distância máxima até um extintor (Decreto 69.118/2024, Tabela 3). Não é o mesmo "risco da atividade econômica" usado para a licença de funcionamento.'],
  ['Grupo / divisão', 'Código da ocupação no Regulamento (ex.: A-1 casa, C-1 comércio de baixa carga, F-8 restaurante, I-2 indústria de média carga).'],
  ['AVCB', 'Auto de Vistoria do Corpo de Bombeiros: licença emitida após vistoria (processo PT).'],
  ['CLCB', 'Certificado de Licença do Corpo de Bombeiros: licença do processo simplificado (PTS).'],
  ['PT / PTS', 'Projeto Técnico / Projeto Técnico Simplificado: tipos de processo de licenciamento no Corpo de Bombeiros.'],
  ['IT', 'Instrução Técnica do Corpo de Bombeiros da Polícia Militar do Estado de São Paulo (CBPMESP).'],
  ['GLP', 'Gás liquefeito de petróleo (gás de cozinha). P13 = botijão de 13 kg.'],
  ['SAVE', 'Sistema de alimentação de veículo elétrico (carregador de carro elétrico).'],
  ['UP', 'Unidade de passagem: 0,55 m de largura de saída, usada para calcular corredores, portas e escadas (IT 11).'],
  ['lux', 'Unidade de iluminação. A iluminação de emergência deve garantir 3 lux em corredores e 5 lux em escadas (IT 18).'],
  ['2-A, 20-B:C', 'Capacidade extintora: o número indica a força do extintor e a letra a classe de fogo (A sólidos, B líquidos, C equipamentos energizados, K óleo de cozinha).'],
  ['DR / DPS', 'Dispositivo diferencial-residual (protege contra choque) / dispositivo de proteção contra surtos.'],
];
