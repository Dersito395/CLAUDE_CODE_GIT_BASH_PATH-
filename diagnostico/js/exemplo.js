// Diagnóstico de demonstração (dados fictícios) para apresentar o protótipo.
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function novoDiagnostico(tecnico = '') {
  const hoje = new Date().toISOString().slice(0, 10);
  return {
    id: uid(), clienteId: uid(), anteriorId: null,
    criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(),
    etapa: 1, concluido: false,
    cliente: { nome: '', telefone: '', email: '', endereco: '', municipio: '', consentimento: false, consentimentoEm: null },
    visita: { data: hoje, tecnico },
    edificacao: { categoria: '', ocupacaoId: '', atividadeId: '', cargaInformada: '', area: '', pavimentos: 1, altura: '', lotacao: '', riscos: {}, planta: null },
    comodos: [],
    verificacoes: {},
    proposta: { ativa: false, itens: [] },
  };
}

function eq(tipo, extra = {}) {
  return { id: uid(), tipo, quantidade: 1, capacidade: '', validade: '', inmetro: true, altura: '', desobstruido: true, sinalizado: true, estado: 'bom', fotoId: null, pino: null, ...extra };
}
function comodo(tipo, nome, area, equipamentos = [], pino = null) {
  return { id: uid(), tipo, nome, area, obs: '', fotos: [], pino, equipamentos };
}

export function exemploRestaurante(tecnico = 'Técnico Fire Command') {
  const D = novoDiagnostico(tecnico);
  const d = (dias) => new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10);
  D.cliente = { nome: 'Lanchonete Sabor do Centro (exemplo)', telefone: '(14) 90000-0000', email: 'contato@exemplo.com.br', endereco: 'Rua Exemplo, 123 – Centro', municipio: 'Marília', consentimento: true, consentimentoEm: new Date().toISOString() };
  D.edificacao = {
    categoria: 'comercial', ocupacaoId: 'restaurante', area: 180, pavimentos: 1, altura: '', lotacao: 115, planta: null,
    riscos: {
      oleo: { ativo: true, local: 'cozinha_industrial' },
      glp: { ativo: true, local: 'area_externa', botijoes: { P13: 1, P45: 1 } },
      painel_eletrico: { ativo: true, local: 'corredor' },
      veiculo_eletrico: { ativo: true, local: 'area_externa' },
    },
  };
  D.comodos = [
    comodo('salao_vendas', 'Salão de atendimento', 110, [
      eq('extintor_abc', { capacidade: '4 kg', validade: d(200), altura: '1.55' }),
      eq('placa_saida', { capacidade: 'Comum (não brilha)', altura: '2.1' }),
    ], { x: 33, y: 45 }),
    comodo('cozinha_industrial', 'Cozinha', 35, [
      eq('extintor_abc', { capacidade: '4 kg', validade: d(-40), sinalizado: false, altura: '1.5', pino: { x: 78, y: 30 } }),
    ], { x: 78, y: 22 }),
    comodo('corredor', 'Corredor de saída', 15, [], { x: 45, y: 80 }),
    comodo('area_externa', 'Área dos fundos', 20, [], { x: 85, y: 78 }),
  ];
  D.verificacoes = { 'SAI-001': false, 'GLP-001': true, 'GLP-002': false, 'ELE-001': true, 'SAI-003': true, 'EXT-008': true };
  D.etapa = 6;
  return D;
}

// Planta simples desenhada para a demonstração (salão, cozinha, corredor e área dos fundos).
export function plantaExemplo() {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 800;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#2B2D31'; g.lineWidth = 10;
  g.strokeRect(40, 40, 1120, 720);
  g.lineWidth = 6;
  const linha = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  linha(760, 40, 760, 470);   // salão | cozinha
  linha(760, 400, 1160, 400); // cozinha / fundos
  linha(40, 560, 760, 560);   // salão / corredor
  linha(760, 470, 760, 760);
  g.clearRect(380, 553, 120, 14); g.clearRect(753, 200, 14, 110); g.clearRect(753, 600, 14, 100); // portas
  g.fillStyle = '#2B2D31'; g.font = 'bold 34px Arial'; g.textAlign = 'center';
  g.fillText('SALÃO', 400, 300); g.fillText('COZINHA', 960, 220); g.fillText('CORREDOR', 400, 680); g.fillText('FUNDOS', 960, 600);
  g.font = '22px Arial'; g.fillStyle = '#6F737C';
  g.fillText('Planta ilustrativa – exemplo', 600, 790);
  g.strokeStyle = '#E3261C'; g.lineWidth = 4; linha(40, 640, 0, 640); g.fillStyle = '#E3261C'; g.font = 'bold 20px Arial'; g.textAlign = 'left'; g.fillText('SAÍDA', 50, 630);
  return c.toDataURL('image/jpeg', 0.85);
}
