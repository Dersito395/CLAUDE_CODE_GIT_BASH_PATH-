// Ícones vetoriais do app. Linha (24×24, currentColor) para cômodos, riscos e interface;
// ilustrações coloridas (48×48) para os equipamentos.

const L = {
  // ---- interface
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  avancar: '<path d="M9 5l7 7-7 7"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  pergunta: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17v.5"/>',
  compartilhar: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  pdf: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
  mapa: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  nuvem: '<path d="M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 17.5 18z"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  historico: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  comparar: '<path d="M8 3v18M16 3v18M3 8h5M16 16h5M3 16l5-4-5-4M21 8l-5 4 5 4"/>',
  pino: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  sair: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L16 9.5"/>',
  alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  whatsapp: '<path d="M4 20l1.3-4A8 8 0 1 1 8 19z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8c-1-.4-2.4-1.8-2.8-2.8l.8-1-1-2z"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 13a8 8 0 0 0 14 4.5l2-2.5"/><path d="M4 4v5h5M20 20v-5h-5"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
  apresentar: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4"/><path d="M10 8l4 2-4 2z"/>',
  balanca: '<path d="M12 4v16M5 20h14M5 8h14M7 8l-3 6a3 3 0 0 0 6 0zM17 8l-3 6a3 3 0 0 0 6 0z"/>',
  fogo: '<path d="M12 21c-4 0-7-2.8-7-6.5 0-3 2-5 3.5-6.5.3 1.8 1.2 3 2.5 3.5-.5-3.5 1-6.5 4-8.5-.2 3 1.5 4.8 3 6.5 1.2 1.4 2 3 2 5C20 18.2 16 21 12 21z"/>',

  // ---- cômodos
  sala: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 12a1.8 1.8 0 0 1 3.6 0v2h10.8v-2a1.8 1.8 0 0 1 3.6 0v5H3z"/><path d="M5 17v2M19 17v2"/>',
  quarto: '<path d="M3 19V6M3 14h18v5M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5"/><circle cx="7" cy="11" r="1.8"/>',
  cozinha: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M4 13h16M8 16.5h.01M12 16.5h.01M16 16.5h.01"/><path d="M8 6.5c0-1 1-1 1-2.2M12 6.5c0-1 1-1 1-2.2M16 6.5c0-1 1-1 1-2.2"/>',
  banheiro: '<path d="M3 12h18v2.5A4.5 4.5 0 0 1 16.5 19h-9A4.5 4.5 0 0 1 3 14.5z"/><path d="M6 12V5.5a2 2 0 0 1 4 0V6M7 19l-1 2M17 19l1 2"/>',
  garagem: '<path d="M3 10l9-6 9 6"/><path d="M5 20v-5l1.5-3.5h11L19 15v5z"/><path d="M5 15h14M8 17.5h.01M16 17.5h.01"/>',
  area_servico: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><circle cx="12" cy="13" r="4.5"/><path d="M5 7h14M8 5h.01"/>',
  escritorio: '<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M9 19h6M12 15v4"/><path d="M7 8h6M7 11h4"/>',
  salao_vendas: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 11v9h14v-9M10 20v-5h4v5"/>',
  estoque: '<path d="M3 21V9l9-5 9 5v12"/><rect x="7" y="13" width="5" height="4"/><rect x="12" y="13" width="5" height="4"/><rect x="9.5" y="9" width="5" height="4"/><path d="M3 21h18"/>',
  cozinha_industrial: '<path d="M7 14a4 4 0 0 1-.8-7.9 5 5 0 0 1 9.6 0A4 4 0 0 1 17 14"/><path d="M7 14v6h10v-6M7 17h10"/>',
  corredor: '<path d="M3 4l6 5v6l-6 5M21 4l-6 5v6l6 5M9 9h6M9 15h6"/>',
  escada: '<path d="M3 20h5v-4h4v-4h4V8h5"/><path d="M3 20V4"/>',
  area_externa: '<circle cx="17" cy="6" r="2.5"/><path d="M8 21v-5M4 16h8l-4-9z"/><path d="M2 21h20"/>',

  // ---- riscos
  oleo: '<path d="M3 12h12a0 0 0 0 1 0 0 6 6 0 0 1-12 0z"/><path d="M15 12h6"/><path d="M8 3c0 2-2 2-2 4a2 2 0 0 0 4 0c0-2-2-2-2-4z"/>',
  glp: '<path d="M8 6V4h8v2"/><rect x="6" y="6" width="12" height="15" rx="4"/><path d="M6 11h12"/><path d="M12 14c-.8 1-1.5 1.6-1.5 2.5a1.5 1.5 0 0 0 3 0c0-.9-.7-1.5-1.5-2.5z"/>',
  painel_eletrico: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M13 6l-4 6h4l-2 6 4-7h-4z"/>',
  veiculo_eletrico: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-7h6l3 7M9.5 9.5L8 6H6M15.5 9.5L14 6h2.5"/><path d="M12 12.5l-1 2h2l-1 2"/>',
  carregador_ve: '<rect x="4" y="3" width="10" height="18" rx="1.5"/><path d="M14 9h2.5a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-2-2"/><path d="M10 7l-2.5 4h3L8 15"/>',
  solar_baterias: '<path d="M3 13l2-8h14l2 8z"/><path d="M4 9h16M9.5 5L9 13M14.5 5l.5 8"/><rect x="7" y="16" width="10" height="5" rx="1"/><path d="M10 16v-1.5M14 16v-1.5"/>',
  powerbanks: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M19 10.5h2v3h-2"/><path d="M12 9l-2.5 3.5h3L10 15"/>',
  material_combustivel: '<path d="M3 21V11h8v10M11 21v-7h8v7M6 11V6h7v5"/><path d="M3 21h18"/>',
  inflamaveis: '<path d="M12 2l10 10-10 10L2 12z"/><path d="M12 17c-2 0-3.2-1.3-3.2-3 0-1.4 1-2.4 1.7-3.1.2.8.6 1.4 1.2 1.6-.2-1.6.5-3 1.8-3.9 0 1.4.7 2.2 1.4 3 .5.6.9 1.4.9 2.3 0 1.7-1.8 3.1-3.8 3.1z"/>',

  // ---- ocupações
  casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  predio: '<rect x="5" y="3" width="14" height="18"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10.5 21v-3h3v3"/>',
  loja: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 11v9h14v-9M10 20v-5h4v5"/>',
  mercado: '<path d="M3 4h2.5l2.2 11h11L21 7H6.5"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>',
  farmacia: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  salao: '<circle cx="6.5" cy="17" r="2.8"/><circle cx="17.5" cy="17" r="2.8"/><path d="M8.5 15L19 4M15.5 15L5 4"/>',
  clinica: '<path d="M7 3v5a4 4 0 0 0 8 0V3"/><path d="M11 12v3a5 5 0 0 0 10 0v-2"/><circle cx="21" cy="11" r="1.6"/>',
  restaurante: '<path d="M6 3v7a2 2 0 0 0 4 0V3M8 10v11"/><path d="M17 21V3c-2 1.5-3 4-3 7h3"/>',
  oficina: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L3.5 17.5a1.8 1.8 0 0 0 2.5 2.5l5.7-5.7a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.3-.5-.5-2.3z"/>',
  industria: '<path d="M3 21V11l5 3v-3l5 3v-3l5 3V4h3v17z"/><path d="M7 17h2M12 17h2"/>',
  deposito: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8M7 16h10"/>',
  academia: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  escola: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6"/>',
  hotel: '<path d="M3 19V7M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="12" r="1.8"/>',
  igreja: '<path d="M12 2v5M10 4h4M5 21V12l7-5 7 5v9z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  residencial: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  comercial: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 11v9h14v-9M10 20v-5h4v5"/>',
};

export function icon(nome, cls = '') {
  const p = L[nome] || L.info;
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// Extintor ilustrado: corpo vermelho, faixa/etiqueta com a sigla do agente.
function extintor(sigla, etiqueta, texto = '#fff', bico = 'mangueira') {
  const saida = bico === 'difusor'
    ? '<path d="M30 11h6l4 9h-5z" fill="#2B2D31"/>'
    : '<path d="M30 11c5 0 7 3 7 8v4" fill="none" stroke="#2B2D31" stroke-width="2.4" stroke-linecap="round"/>';
  return `<rect x="20" y="6" width="9" height="5" rx="1" fill="#55585F"/>
    <path d="M17 9h14" stroke="#2B2D31" stroke-width="2.4" stroke-linecap="round"/>${saida}
    <rect x="14" y="12" width="20" height="32" rx="7" fill="#D8231B"/>
    <rect x="14" y="12" width="5" height="32" rx="2.5" fill="#fff" opacity=".18"/>
    <rect x="15.5" y="21" width="17" height="12" rx="2" fill="${etiqueta}"/>
    <text x="24" y="30" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="${sigla.length > 2 ? 7 : 9}" fill="${texto}">${sigla}</text>`;
}

const E = {
  extintor_abc: extintor('ABC', '#FFD23F', '#1E1F22'),
  extintor_ap: extintor('AP', '#1E73BE'),
  extintor_co2: extintor('CO₂', '#2B2D31', '#fff', 'difusor'),
  extintor_k: extintor('K', '#F47A1F'),
  extintor_litio: extintor('Li', '#0E8A72'),
  detector_fumaca: `<rect x="6" y="8" width="36" height="5" rx="1.5" fill="#B9BDC4"/>
    <path d="M10 13h28l-3 13a3 3 0 0 1-3 2.4H16a3 3 0 0 1-3-2.4z" fill="#F4F5F7" stroke="#9AA0A8" stroke-width="1.2"/>
    <path d="M16 18h16M17 22h14" stroke="#C5CAD1" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="31" cy="25.5" r="1.8" fill="#E3261C"/>
    <path d="M18 34c2-2 4 2 6 0s4 2 6 0M20 39c1.5-1.5 3 1.5 4.5 0s3 1.5 4.5 0" stroke="#9AA0A8" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  placa_saida: `<rect x="4" y="12" width="40" height="24" rx="2.5" fill="#118C4F"/>
    <circle cx="18" cy="17" r="2.6" fill="#fff"/>
    <path d="M13 32l3.5-5 1-5 4 2.5 3 1M17.5 22l-3 2.5M17 27l3.5 2.5 1 3.5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M28 24h11M35 20l4 4-4 4" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  placa_equipamento: `<rect x="8" y="8" width="32" height="32" rx="2.5" fill="#D8231B"/>
    <rect x="20" y="17" width="9" height="18" rx="3.5" fill="#fff"/>
    <rect x="21.5" y="13.5" width="5" height="3" fill="#fff"/>
    <path d="M26 15h4c1.5 0 2 1.5 2 3v5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  placa_alerta: `<path d="M24 6l20 35H4z" fill="#FFD23F" stroke="#1E1F22" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M24 18v11" stroke="#1E1F22" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="35" r="2.3" fill="#1E1F22"/>`,
  iluminacao_emergencia: `<rect x="6" y="18" width="36" height="14" rx="3" fill="#F4F5F7" stroke="#9AA0A8" stroke-width="1.3"/>
    <rect x="10" y="21" width="10" height="8" rx="2" fill="#FFE38A"/><rect x="28" y="21" width="10" height="8" rx="2" fill="#FFE38A"/>
    <circle cx="24" cy="25" r="1.6" fill="#11A05C"/>
    <path d="M12 14l-2-5M24 13V7M36 14l2-5M14 36l-2 5M24 37v5M34 36l2 5" stroke="#F4B000" stroke-width="2" stroke-linecap="round"/>`,
};

export function equipIcon(tipo, cls = '') {
  return `<svg class="eq ${cls}" viewBox="0 0 48 48" aria-hidden="true">${E[tipo] || E.extintor_abc}</svg>`;
}
