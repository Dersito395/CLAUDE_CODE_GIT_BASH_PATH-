// Aba "Licenciamento": situação da licença do Corpo de Bombeiros (AVCB/CLCB),
// enquadramento (PTS com CLCB, PTS com AVCB ou Projeto Técnico), cadastro
// pré-preenchido e ficha na mesma ordem do formulário do Via Fácil Bombeiros.
// O app NÃO envia nada ao Corpo de Bombeiros: o técnico transcreve a ficha no Via Fácil.
import { icon } from './icons.js';
import { esc, toast, dataBR, num, simNao, getPath, $ } from './ui.js';
import { classificar, kgGLP } from './motor.js';
import { db } from './db.js';
import { pdfUtil, compartilharArquivoPDF } from './relatorio.js';
import { MUNICIPIOS_SP } from './municipios.js';

export const URL_VFB_PTS = 'https://viafacil2.policiamilitar.sp.gov.br/sgsci/SolicitacaoPTS/FiltroCLCB.aspx';
export const URL_VFB = 'https://viafacil2.policiamilitar.sp.gov.br/VFB_WEB/Default.aspx';

// Grupos de ocupação do Decreto 69.118/2024, Tabela 1 (nomes como aparecem no Via Fácil)
const GRUPOS = {
  A: 'Residencial', B: 'Serviço de hospedagem', C: 'Comercial', D: 'Serviço profissional', E: 'Educacional e cultura física',
  F: 'Local de reunião de público', G: 'Serviço automotivo e assemelhados', H: 'Serviço de saúde e institucional',
  I: 'Indústria', J: 'Depósito', K: 'Energia', L: 'Explosivos', M: 'Especial',
};
const RISCO_NOME = { baixo: 'Baixo', medio: 'Médio', alto: 'Alto' };
const USOS_SUBSOLO = [
  { id: 'estacionamento', nome: 'Só estacionamento' },
  { id: 'ate50', nome: 'Outro uso até 50 m²' },
  { id: 'mais50', nome: 'Outro uso acima de 50 m²' },
  { id: 'F', nome: 'Reunião de público (F)' },
];
const STATUS_SOL = [
  { id: 'preparando', nome: 'Em preparação' },
  { id: 'enviada', nome: 'Solicitação feita no Via Fácil' },
  { id: 'emitida', nome: 'Licença emitida' },
];

const hojeISO = () => new Date().toISOString().slice(0, 10);
const somaDias = (iso, d) => { const x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
const somaAnos = (iso, a) => { const x = new Date(iso + 'T12:00:00'); x.setFullYear(x.getFullYear() + a); return x.toISOString().slice(0, 10); };
const diasAte = (iso, hoje = new Date()) => Math.round((new Date(iso + 'T12:00:00') - new Date(hoje.toISOString().slice(0, 10) + 'T12:00:00')) / 86400000);

// "Rua Exemplo, 123 – Centro" -> { logradouro, numero, bairro }
function separarEndereco(txt = '') {
  const m = String(txt).match(/^(.*?),\s*(\d+[\w-]*|s\/?n)\s*(?:[-–,]\s*(.*))?$/i);
  return m ? { logradouro: m[1].trim(), numero: m[2], bairro: (m[3] || '').trim() } : { logradouro: String(txt).trim(), numero: '', bairro: '' };
}

// Cria D.licenca na primeira vez, já preenchida com o que o diagnóstico tem.
export function garantirLicenca(D, rtPadrao) {
  if (D.licenca) return D.licenca;
  const end = separarEndereco(D.cliente.endereco);
  const pessoa = { tipo: 'PF', doc: '', nome: '', email: '', telefone: '' };
  D.licenca = {
    possui: null, tipoAtual: '', numero: '', emissao: '', validade: '',
    areaDescontar: 0, subsolo: null, usoSubsolo: '',
    inflamaveis1000: null, glpCentral190: null, revendaGlp: null,
    saidaDireta: null, semAberturas: null,
    endereco: { logradouro: end.logradouro, numero: end.numero, cep: '', complemento: '', bairro: end.bairro, municipio: D.cliente.municipio || '', uf: 'SP' },
    proprietario: { ...pessoa, nome: D.cliente.nome || '', email: D.cliente.email || '', telefone: D.cliente.telefone || '' },
    proprietarioUsa: true,
    usuario: { ...pessoa },
    rt: { nome: '', email: '', telefone: '', cpf: '', crea: '', art: '', ...(rtPadrao || {}), art: '' },
    descricao: '',
    docs: {},
    status: 'preparando', enviadaEm: '', protocolo: '', emitidaEm: '', obs: '',
  };
  return D.licenca;
}

// Valor efetivo de uma resposta do enquadramento: o que o técnico marcou ou, se não marcou, o que o diagnóstico indica.
function resp(L, campo, padrao) { return L[campo] == null ? padrao : L[campo]; }

export function analisarLicenca(D, base, hoje = new Date()) {
  const L = D.licenca || {};
  const e = D.edificacao;
  const cls = classificar(D, base);
  const grupo = cls.ocupacao?.grupo || '';
  const area = Number(e.area) || 0;
  const areaEf = Math.max(0, area - (Number(L.areaDescontar) || 0));
  const kg = kgGLP(D);
  const glp190 = resp(L, 'glpCentral190', kg > 190);
  const inf1000 = resp(L, 'inflamaveis1000', false);
  const revenda = resp(L, 'revendaGlp', false);
  const motivos = [];
  let proc;

  if (e.categoria === 'residencial_uni') {
    proc = 'isento';
    motivos.push('Residência unifamiliar: não precisa de licença do Corpo de Bombeiros (Decreto 69.118/2024, art. 4º, § 1º).');
  } else {
    const app = cls.processo?.id;
    const subsoloPT = L.subsolo === true && (L.usoSubsolo === 'F' || L.usoSubsolo === 'mais50');
    const risco1 = e.categoria === 'comercial' && areaEf > 0 && areaEf <= 100 && Number(e.pavimentos || 1) === 1 && grupo !== 'F'
      && L.saidaDireta === true && L.semAberturas === true && kg <= 13 && !inf1000 && !revenda && !L.subsolo;
    if (app === 'pt' || subsoloPT) {
      proc = 'pt';
      if (app === 'pt') motivos.push(`Pelo diagnóstico, a edificação não se enquadra como PTS: ${cls.processo.descricao || cls.processo.nome}.`);
      if (subsoloPT) motivos.push('Subsolo usado como local de reunião de público ou com outro uso acima de 50 m² (IT 42, item 4.1.3).');
    } else if (risco1) {
      proc = 'risco1';
      motivos.push('Até 100 m², um único pavimento térreo, saída direta para a rua e sem aberturas para vizinhos (IT 42, item 6.3.3).');
      motivos.push('Confirme também: no máximo 1 botijão de 13 kg e só para uso não comercial, até 50 L de líquidos inflamáveis, nenhum outro gás combustível e nenhum produto perigoso (item 6.3.5).');
    } else {
      const impedeCLCB = [];
      if (inf1000) impedeCLCB.push('mais de 1.000 L de líquidos inflamáveis ou combustíveis (item 4.2.3, letra q)');
      if (glp190) impedeCLCB.push(`GLP acima de 190 kg${kg ? ` (${num(kg)} kg informados no diagnóstico)` : ''} (item 4.2.3, letra o)`);
      if (revenda) impedeCLCB.push('revenda de GLP (item 4.2.3, letra n)');
      if (app === 'pts_clcb' && !impedeCLCB.length) {
        proc = 'clcb';
        motivos.push('Até 750 m² e até 3 pavimentos, sem as ocupações e características do item 4.2.3 (IT 42, item 4.2).');
      } else {
        proc = 'avcb_pts';
        if (app === 'pts_avcb') motivos.push(cls.processo.descricao || 'PTS acima de 750 m², ou com característica que impede o CLCB (IT 42, itens 4.1 e 5.3).');
        if (impedeCLCB.length) motivos.push('Não cabe CLCB por: ' + impedeCLCB.join('; ') + '.');
      }
    }
    for (const a of cls.alertas.filter((x) => /IT 42/.test(x))) motivos.push('Confirmar: ' + a);
  }

  const PROC = {
    isento: { titulo: 'Licença não exigida', sub: 'Residência unifamiliar', licenca: '', cor: 'azul' },
    risco1: { titulo: 'Pode ser dispensada (nível de risco I)', sub: 'Informar no portal Facilita SP (JUCESP), sem licença do Corpo de Bombeiros – IT 42, itens 6.2 a 6.4', licenca: '', cor: 'azul' },
    clcb: { titulo: 'CLCB por PTS', sub: 'Certificado de Licença – solicitado e emitido pelo Via Fácil, sem vistoria prévia (IT 42, itens 4.2 e 5.4)', licenca: 'CLCB', cor: 'verde' },
    avcb_pts: { titulo: 'AVCB por PTS', sub: 'Sem projeto para análise; o Corpo de Bombeiros faz vistoria em até 30 dias (IT 42, item 5.3)', licenca: 'AVCB', cor: 'amarelo' },
    pt: { titulo: 'AVCB por Projeto Técnico', sub: 'Precisa de projeto aprovado por profissional habilitado antes da vistoria (IT 42, item 5.2; IT 01)', licenca: 'AVCB', cor: 'vermelho' },
  }[proc];

  // vigência pelo Anexo K da IT 01 (anos)
  const anos = Number(String(cls.vigencia?.texto || '').match(/\d+/)?.[0]) || base.classificacao.vigencia?.anosPadrao || 3;

  // situação da licença atual
  let sit;
  if (proc === 'isento' || proc === 'risco1') sit = { cod: 'nao_exigida', texto: 'Licença do Corpo de Bombeiros não exigida', cor: 'azul' };
  else if (L.possui === 'nao') sit = { cod: 'sem', texto: 'Não possui licença', cor: 'vermelho' };
  else if (L.possui === 'sim') {
    const validade = L.validade || (L.emissao ? somaAnos(L.emissao, anos) : '');
    if (!validade) sit = { cod: 'indefinida', texto: 'Possui licença – informe a validade', cor: 'cinza' };
    else {
      const d = diasAte(validade, hoje);
      sit = d < 0 ? { cod: 'vencida', texto: `Vencida há ${num(-d)} dia(s) (${dataBR(validade)})`, cor: 'vermelho', validade, dias: d }
        : d <= 90 ? { cod: 'vencendo', texto: `Vence em ${num(d)} dia(s) (${dataBR(validade)})`, cor: 'amarelo', validade, dias: d }
        : { cod: 'vigente', texto: `Vigente até ${dataBR(validade)}`, cor: 'verde', validade, dias: d };
      if (!L.validade && L.emissao) sit.texto += ` – estimada pela emissão + ${anos} ano(s)`;
    }
  } else sit = { cod: 'nao_informada', texto: 'Situação não informada', cor: 'cinza' };
  if (sit.cod !== 'nao_exigida' && L.possui === 'sim' && L.tipoAtual && PROC.licenca && L.tipoAtual !== PROC.licenca) {
    sit.aviso = `A licença atual é ${L.tipoAtual}, mas pelo diagnóstico o enquadramento hoje é ${PROC.licenca}. Pode ter havido ampliação ou mudança de uso: na renovação, solicite pelo enquadramento atual.`;
  }

  // o que fazer
  let acao = '';
  const precisa = ['sem', 'vencida', 'vencendo', 'nao_informada'].includes(sit.cod);
  if (proc === 'clcb') acao = precisa ? 'Solicitar o CLCB (PTS) no Via Fácil Bombeiros.' : 'Licença em dia. Programe a renovação antes do vencimento.';
  else if (proc === 'avcb_pts') acao = precisa ? (sit.cod === 'sem' || sit.cod === 'nao_informada' ? 'Solicitar a vistoria de PTS para emissão do AVCB no Via Fácil.' : 'Solicitar a renovação do AVCB (vistoria de PTS) no Via Fácil.') : 'Licença em dia. Programe a renovação antes do vencimento.';
  else if (proc === 'pt') acao = precisa ? 'Contratar profissional habilitado para o Projeto Técnico (ou usar o projeto já aprovado) e solicitar a vistoria no Via Fácil.' : 'Licença em dia. Programe a renovação antes do vencimento.';
  else if (proc === 'risco1') acao = 'Confirmar os requisitos e registrar as informações no Facilita SP. Mantenha os equipamentos de segurança mesmo sem licença.';
  else acao = 'Diagnóstico apresentado como recomendação preventiva.';

  // prazo de resposta do Corpo de Bombeiros
  let prazo = '';
  if (L.status === 'enviada' && L.enviadaEm) {
    if (proc === 'clcb') prazo = 'O CLCB é liberado no Via Fácil depois que o pagamento da taxa é reconhecido (dia útil seguinte) e os documentos são enviados (IT 42, item 5.4.8).';
    else prazo = `O Corpo de Bombeiros tem até 30 dias corridos após o protocolo para a vistoria: até ${dataBR(somaDias(L.enviadaEm, 30))}.`;
  }

  return { cls, grupo, area, areaEf, kg, glp190, inf1000, revenda, proc, PROC, motivos, anos, sit, acao, prazo };
}

// ---------------------------------------------------------------- documentos
function listaDocs(D, A) {
  const e = D.edificacao, div = A.cls.divisao || '';
  const r = (id) => e.riscos?.[id]?.ativo;
  const L = [];
  if (A.proc === 'pt') {
    L.push({ id: 'pt_projeto', t: 'Projeto Técnico aprovado pelo Corpo de Bombeiros (ou protocolo de análise)', ref: 'IT 01; IT 42, item 5.2' });
    L.push({ id: 'pt_art_proj', t: 'ART/RRT/TRT do responsável pela elaboração do Projeto Técnico', ref: 'IT 01' });
    L.push({ id: 'pt_plantas', t: 'Plantas das medidas de segurança e de implantação em .dwf + Formulário de Envio de Plantas assinado digitalmente', ref: 'IT 01, item 6.2.4.2' });
  }
  if (['clcb', 'avcb_pts', 'pt'].includes(A.proc)) {
    L.push({ id: 'formulario', t: 'Formulário de Segurança contra Incêndio preenchido no Via Fácil', ref: 'IT 42, itens 5.3.3 a / 5.4.4 a' });
    L.push({ id: 'art_inst', t: 'ART/RRT/TRT de instalação e/ou manutenção das medidas de segurança (extintores, iluminação, sinalização…)', ref: 'IT 42, itens 5.3.3 b / 5.4.4 b' });
    if (A.grupo === 'F') L.push({ id: 'art_saidas', t: 'ART/RRT/TRT do dimensionamento das saídas de emergência (grupo F)', ref: 'IT 42, itens 5.3.3 c / 5.4.4 c' });
    if (r('glp')) L.push({ id: 'art_gas', t: 'ART/RRT/TRT da instalação de gás (GLP) – riscos específicos', ref: 'IT 42, itens 5.3.3 d / 5.4.4 d; IT 28, item 4.3.2' });
    L.push({ id: 'art_riscos', t: 'Outros riscos específicos, se houver: acabamento e revestimento (CMAR) que não seja classe I, vasos sob pressão', ref: 'IT 42, itens 5.3.3 d / 5.4.4 d' });
    if (r('carregador_ve')) L.push({ id: 'art_save', t: 'ART/RRT do carregador de veículo elétrico (SAVE), com a conformidade do SAVE nas observações', ref: 'IT 41, item 5.9.3' });
    if (A.proc !== 'clcb' && ['H-2', 'H-3', 'H-5'].includes(div)) L.push({ id: 'brigada', t: 'Atestado de formação de brigada de incêndio', ref: 'IT 42, item 5.3.3 e' });
    if (A.proc === 'avcb_pts' && A.areaEf > 750) {
      L.push({ id: 'eletrica', t: 'Atestado de conformidade das instalações elétricas', ref: 'IT 42, item 7.2.1.4.1 d; IT 41' });
      L.push({ id: 'hidrantes', t: 'ART/RRT/TRT de instalação e/ou manutenção do sistema de hidrantes', ref: 'IT 42, item 7.2.1.4.1 g' });
      L.push({ id: 'brigada750', t: 'Atestado de brigada de incêndio, quando exigido', ref: 'IT 42, item 7.2.1.4.3; IT 17' });
    }
    L.push({ id: 'taxa', t: 'Taxa do serviço paga (boleto/DARE gerado no Via Fácil)', ref: 'IT 42, itens 5.3.3 f / 5.4.4 e' });
  }
  return L;
}

// ---------------------------------------------------------------- ficha na ordem do Via Fácil
function ficha(D, A) {
  const L = D.licenca, e = D.edificacao;
  const p = L.proprietario, u = L.proprietarioUsa ? p : L.usuario, rt = L.rt;
  const cls = A.cls;
  const desc = L.descricao || descricaoPadrao(D, A);
  const alt = cls.alturaConsiderada ? num(cls.alturaConsiderada, 2) : '0';
  const sim = (v) => (v ? 'Sim' : 'Não');
  const sec = [
    { t: 'Dados da edificação (1ª tela – enquadramento)', c: [
      ['Área total construída (m²)', num(A.area, 2), true],
      ['Área a descontar (m²)', num(Number(L.areaDescontar) || 0, 2), false],
      ['Nº de pavimentos', String(e.pavimentos || 1), true],
      ['Risco (carga de incêndio)', RISCO_NOME[cls.risco?.nivel] || '', true],
      ['Altura (só se a área menos o desconto passar de 750 m²)', A.areaEf > 750 ? alt : '—', A.areaEf > 750],
      ['Ocupação principal – grupo', A.grupo ? `${A.grupo} - ${GRUPOS[A.grupo] || ''}` : '', true],
      ['Ocupação principal – divisão', cls.divisao ? `${cls.divisao}${cls.ocupacao ? ' – ' + cls.ocupacao.nome : ''}` : '', true],
      ['Possui subsolo?', L.subsolo == null ? '' : sim(L.subsolo), true],
    ] },
    { t: 'Informações adicionais', c: [
      ['Líquidos inflamáveis ou combustíveis acima de 1.000 L (tanques aéreos ou recipientes)?', sim(A.inf1000), true],
      ['GLP (central) acima de 190 kg, para qualquer finalidade?', sim(A.glp190), true],
      ['Comercialização ou revenda de GLP?', sim(A.revenda), true],
    ] },
    { t: 'Identificação da edificação e/ou área de risco', c: [
      ['Logradouro público', L.endereco.logradouro, true], ['Número', L.endereco.numero, true], ['CEP', L.endereco.cep, true],
      ['Complemento', L.endereco.complemento, false], ['Bairro', L.endereco.bairro, true], ['Município', L.endereco.municipio, true], ['UF', 'SP', true],
    ] },
    { t: 'Dados do proprietário', c: [
      ['Pessoa física ou jurídica', p.tipo === 'PJ' ? 'Pessoa jurídica' : 'Pessoa física', true], [p.tipo === 'PJ' ? 'CNPJ' : 'CPF', p.doc, true],
      ['Nome', p.nome, true], ['E-mail', p.email, true], ['Telefone', p.telefone, true],
      ['O proprietário é também o responsável pelo uso', sim(L.proprietarioUsa), true],
    ] },
    { t: 'Dados do responsável pelo uso', c: [
      ['Pessoa física ou jurídica', u.tipo === 'PJ' ? 'Pessoa jurídica' : 'Pessoa física', true], [u.tipo === 'PJ' ? 'CNPJ' : 'CPF', u.doc, true],
      ['Nome', u.nome, true], ['E-mail', u.email, true], ['Telefone', u.telefone, true],
    ] },
    { t: 'Dados do responsável técnico', c: [
      ['Nome', rt.nome, true], ['E-mail', rt.email, true], ['Telefone', rt.telefone, true], ['CPF', rt.cpf, true],
      ['CREA/CAU', rt.crea, true], ['Nº ART/RRT/TRT', rt.art, true],
    ] },
    { t: 'Dados da edificação (cadastro)', c: [
      ['Ocupação do subsolo (se houver)', L.subsolo ? (USOS_SUBSOLO.find((x) => x.id === L.usoSubsolo)?.nome || '') : '—', !!L.subsolo],
      ['Descrever as ocupações (até 200 caracteres)', desc.slice(0, 200), true],
    ] },
  ];
  for (const s of sec) s.c = s.c.map(([rot, v, obrig]) => ({ rot, v: v == null ? '' : String(v), obrig, falta: obrig && !String(v ?? '').trim() }));
  return sec;
}

function descricaoPadrao(D, A) {
  const cls = A.cls;
  const partes = [cls.ocupacao?.nome, cls.atividade?.nome].filter(Boolean).join(' – ');
  const pav = Number(D.edificacao.pavimentos || 1);
  return `${partes}${partes ? '. ' : ''}${pav} pavimento(s), ${num(A.area)} m² de área construída.`.slice(0, 200);
}

// ---------------------------------------------------------------- tela
export async function telaLicenciamento(S) {
  const D = S.D;
  if (!D.licenca) { garantirLicenca(D, await db.config('rtPadrao')); S.pendente = true; }
  const L = D.licenca;
  const A = analisarLicenca(D, S.base);
  const isento = A.proc === 'isento';
  const campo = (rot, b, extra = '') => `<label class="campo"><span>${rot}</span><input data-b="licenca.${b}" value="${esc(getPath(L, b) ?? '')}" ${extra}></label>`;
  const chipsSel = (b, opcoes) => `<div class="chips">${opcoes.map((o) => `<button type="button" class="chip ${getPath(L, b) === o.id ? 'on' : ''}" data-a="set" data-b="licenca.${b}" data-v='${JSON.stringify(o.id)}'>${esc(o.nome)}</button>`).join('')}</div>`;
  const pessoa = (pre, titulo) => `<h4 style="margin:14px 0 8px">${titulo}</h4>
    ${chipsSel(pre + '.tipo', [{ id: 'PF', nome: 'Pessoa física' }, { id: 'PJ', nome: 'Pessoa jurídica' }])}
    <div class="grade g2" style="margin-top:10px">
      ${campo(getPath(L, pre + '.tipo') === 'PJ' ? 'CNPJ' : 'CPF', pre + '.doc', 'inputmode="numeric"')}
      ${campo('Nome', pre + '.nome')}
      ${campo('E-mail', pre + '.email', 'type="email" inputmode="email"')}
      ${campo('Telefone', pre + '.telefone', 'type="tel" inputmode="tel"')}
    </div>`;

  const docs = listaDocs(D, A);
  const feitos = docs.filter((x) => L.docs[x.id]).length;
  const sec = isento || A.proc === 'risco1' ? [] : ficha(D, A);
  const faltam = sec.flatMap((s) => s.c).filter((c) => c.falta).length;

  return `<div class="cab-tela"><h1>${icon('escudo')} Licenciamento no Corpo de Bombeiros</h1>
    <p>Situação da licença (AVCB ou CLCB), enquadramento e ficha pronta para transcrever no Via Fácil Bombeiros.</p>
    <div class="linha"><button class="btn peq" data-a="nav" data-h="d/${D.id}/${D.etapa || 1}">${icon('voltar')} Voltar ao diagnóstico</button></div></div>

  <div class="cartao"><h3>${icon('historico')} 1. Situação da licença atual</h3>
    ${isento ? '' : `<p class="peq mudo">O local já tem AVCB ou CLCB?</p>
    ${chipsSel('possui', [{ id: 'nao', nome: 'Não possui' }, { id: 'sim', nome: 'Possui' }])}
    ${L.possui === 'sim' ? `<div class="grade g2" style="margin-top:12px">
      <div class="campo"><span>Tipo da licença</span>${chipsSel('tipoAtual', [{ id: 'AVCB', nome: 'AVCB' }, { id: 'CLCB', nome: 'CLCB' }])}</div>
      ${campo('Número da licença', 'numero')}
      ${campo('Data de emissão', 'emissao', 'type="date"')}
      ${campo('Validade (se constar na licença)', 'validade', 'type="date"')}
    </div>` : ''}`}
    <div data-parcial="lic-situacao">${htmlSituacao(A)}</div>
  </div>

  <div class="cartao"><h3>${icon('balanca')} 2. Enquadramento</h3>
    <div data-parcial="lic-enquadramento">${htmlEnquadramento(A)}</div>
    ${isento ? '' : `<p class="peq mudo" style="margin-top:12px">Perguntas do Via Fácil que o diagnóstico não tem. Sem resposta, o app usa o que o diagnóstico indica.</p>
    <div class="grade g2">
      <label class="campo"><span>Área a descontar (m²) – telheiros até 10 m², beirais, passagens cobertas, caixas d'água, piscinas, banheiros… (IT 42, item 4.1.2.1)</span>
        <input type="number" inputmode="decimal" data-b="licenca.areaDescontar" data-t="num" value="${esc(L.areaDescontar ?? 0)}" min="0"></label>
      <div class="campo"><span>Possui subsolo?</span>${simNao('licenca.subsolo', L.subsolo)}</div>
    </div>
    ${L.subsolo ? `<div class="campo" style="margin-top:10px"><span>Uso do subsolo</span>${chipsSel('usoSubsolo', USOS_SUBSOLO)}</div>` : ''}
    <div class="grade g2" style="margin-top:10px">
      <div class="campo"><span>Líquidos inflamáveis ou combustíveis acima de 1.000 L (fora de tanque enterrado)?</span>${simNao('licenca.inflamaveis1000', L.inflamaveis1000 ?? A.inf1000, { invertido: true })}</div>
      <div class="campo"><span>GLP (central) acima de 190 kg?${A.kg ? ` <small class="mudo">Diagnóstico: ${num(A.kg)} kg</small>` : ''}</span>${simNao('licenca.glpCentral190', L.glpCentral190 ?? A.glp190, { invertido: true })}</div>
      <div class="campo"><span>Comercialização ou revenda de GLP?</span>${simNao('licenca.revendaGlp', L.revendaGlp ?? A.revenda, { invertido: true })}</div>
    </div>
    ${D.edificacao.categoria === 'comercial' && A.areaEf <= 100 && Number(D.edificacao.pavimentos || 1) === 1 ? `<h4 style="margin:14px 0 6px">Até 100 m² térreo: pode ser nível de risco I (sem licença)?</h4>
    <div class="grade g2">
      <div class="campo"><span>Saída direta dos ocupantes para a via pública?</span>${simNao('licenca.saidaDireta', L.saidaDireta)}</div>
      <div class="campo"><span>Sem portas ou janelas para edificações vizinhas?</span>${simNao('licenca.semAberturas', L.semAberturas)}</div>
    </div>` : ''}`}
  </div>

  ${isento || A.proc === 'risco1' ? '' : `
  <div class="cartao"><h3>${icon('usuario')} 3. Cadastro</h3>
    <h4 style="margin:4px 0 8px">Identificação da edificação</h4>
    <div class="grade g2">
      ${campo('Logradouro público', 'endereco.logradouro')}
      ${campo('Número', 'endereco.numero', 'inputmode="numeric"')}
      ${campo('CEP', 'endereco.cep', 'inputmode="numeric" placeholder="00000-000"')}
      ${campo('Complemento', 'endereco.complemento')}
      ${campo('Bairro', 'endereco.bairro')}
      ${campo('Município', 'endereco.municipio', 'list="municipios-lic"')}
    </div>
    ${pessoa('proprietario', 'Proprietário')}
    <label class="consent ${L.proprietarioUsa ? 'ok' : ''}" style="margin-top:10px"><input type="checkbox" data-b="licenca.proprietarioUsa" data-t="bool" data-relayout ${L.proprietarioUsa ? 'checked' : ''}><span>O proprietário é também o responsável pelo uso</span></label>
    ${L.proprietarioUsa ? '' : pessoa('usuario', 'Responsável pelo uso')}
    <h4 style="margin:14px 0 8px">Responsável técnico</h4>
    <div class="grade g2">
      ${campo('Nome', 'rt.nome')}
      ${campo('E-mail', 'rt.email', 'type="email" inputmode="email"')}
      ${campo('Telefone', 'rt.telefone', 'type="tel" inputmode="tel"')}
      ${campo('CPF', 'rt.cpf', 'inputmode="numeric"')}
      ${campo('CREA/CAU', 'rt.crea')}
      ${campo('Nº ART/RRT/TRT desta edificação', 'rt.art')}
    </div>
    <div class="linha" style="margin-top:10px"><button class="btn peq" data-a="lic-rt-salvar">${icon('check')} Salvar responsável técnico como padrão</button>
      <button class="btn peq" data-a="lic-rt-usar">${icon('usuario')} Usar o responsável técnico padrão</button></div>
    <label class="campo" style="margin-top:12px"><span>Descrever as ocupações (até 200 caracteres)</span>
      <textarea data-b="licenca.descricao" maxlength="200" placeholder="${esc(descricaoPadrao(D, A))}">${esc(L.descricao || '')}</textarea></label>
    <p class="peq mudo">Os dados de CPF/CNPJ ficam só neste aparelho (e na nuvem da Fire Command, se a sincronização estiver ligada) e servem apenas para preencher a solicitação, conforme o consentimento do cliente (LGPD).</p>
  </div>

  <div class="cartao"><h3>${icon('lista')} 4. Documentos para anexar no Via Fácil <span class="selo ${feitos === docs.length ? 'verde' : 'amarelo'}" style="margin-left:auto">${feitos}/${docs.length}</span></h3>
    ${docs.map((x) => `<label class="consent ${L.docs[x.id] ? 'ok' : ''}" style="margin-bottom:8px"><input type="checkbox" data-b="licenca.docs.${x.id}" data-t="bool" data-relayout ${L.docs[x.id] ? 'checked' : ''}><span>${esc(x.t)} <small class="mudo">– ${esc(x.ref)}</small></span></label>`).join('')}
  </div>

  <div class="cartao"><h3>${icon('copiar')} 5. Ficha para o Via Fácil ${faltam ? `<span class="selo amarelo" style="margin-left:auto">${faltam} campo(s) faltando</span>` : '<span class="selo verde" style="margin-left:auto">completa</span>'}</h3>
    <p class="peq mudo">Mesma ordem do formulário do Via Fácil. Toque em ${icon('copiar', 'peq')} para copiar cada valor e colar no formulário.</p>
    ${sec.map((s) => `<h4 style="margin:14px 0 6px">${esc(s.t)}</h4><div class="ficha">${s.c.map((c) => `<div class="ficha-l ${c.falta ? 'falta' : ''}"><span class="rot">${esc(c.rot)}</span><b>${c.v ? esc(c.v) : (c.falta ? 'faltando' : '—')}</b>${c.v && c.v !== '—' ? `<button class="btn-ic peq" data-a="lic-copiar" data-v="${esc(c.v)}" aria-label="Copiar ${esc(c.rot)}">${icon('copiar')}</button>` : '<span></span>'}</div>`).join('')}</div>`).join('')}
    <div class="linha" style="margin-top:14px">
      ${A.proc === 'pt' ? `<a class="btn prim" href="${URL_VFB}" target="_blank" rel="noopener">${icon('avancar')} Abrir o Via Fácil Bombeiros</a>`
        : `<a class="btn prim" href="${URL_VFB_PTS}" target="_blank" rel="noopener">${icon('avancar')} Abrir o formulário de PTS no Via Fácil</a>`}
      <button class="btn" data-a="lic-pdf">${icon('pdf')} Ficha em PDF</button>
      <button class="btn" data-a="lic-enviar">${icon('whatsapp')} Enviar ficha</button>
    </div>
    <p class="peq mudo" style="margin-top:8px">O Via Fácil exige login e não permite preenchimento automático por outros sistemas: o app prepara tudo e o técnico transcreve.</p>
  </div>`}

  ${isento ? '' : `<div class="cartao"><h3>${icon('sync')} 6. Acompanhamento da solicitação</h3>
    ${chipsSel('status', STATUS_SOL)}
    ${L.status === 'enviada' ? `<div class="grade g2" style="margin-top:12px">${campo('Data da solicitação / protocolo', 'enviadaEm', 'type="date"')}${campo('Nº do protocolo ou da solicitação', 'protocolo')}</div>` : ''}
    ${L.status === 'emitida' ? `<div class="grade g2" style="margin-top:12px">${campo('Número da licença emitida', 'numero')}${campo('Data de emissão', 'emissao', 'type="date"')}${campo('Validade', 'validade', 'type="date"')}</div>
      <p class="peq mudo">Ao marcar "Licença emitida", a situação da licença passa para "Possui" com os dados acima.</p>` : ''}
    <div data-parcial="lic-prazo">${A.prazo ? `<div class="aviso">${icon('info')}<div>${esc(A.prazo)}</div></div>` : ''}</div>
    <label class="campo" style="margin-top:10px"><span>Observações</span><textarea data-b="licenca.obs">${esc(L.obs || '')}</textarea></label>
  </div>`}
  <datalist id="municipios-lic">${MUNICIPIOS_SP.map((m) => `<option value="${esc(m)}">`).join('')}</datalist>`;
}

function htmlSituacao(A) {
  const s = A.sit;
  return `<div class="lic-sit c-${s.cor}" style="margin-top:12px"><b>${esc(s.texto)}</b><span>${esc(A.acao)}</span></div>
    ${s.aviso ? `<div class="aviso laranja" style="margin-top:8px">${icon('alerta')}<div>${esc(s.aviso)}</div></div>` : ''}`;
}

function htmlEnquadramento(A) {
  return `<div class="lic-proc c-${A.PROC.cor}"><small>Tipo de solicitação</small><b>${esc(A.PROC.titulo)}</b><span>${esc(A.PROC.sub)}</span>
    ${A.proc !== 'isento' && A.proc !== 'risco1' ? `<span class="peq">Validade da licença: ${A.anos} ano(s) (IT 01, Anexo K).</span>` : ''}</div>
    <ul class="lic-motivos">${A.motivos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
    <p class="peq mudo">Área considerada: ${num(A.areaEf, 2)} m²${A.areaEf !== A.area ? ` (${num(A.area, 2)} m² menos o desconto)` : ''}. Base: IT 42 (PTS) e IT 01 – A VALIDAR pelo especialista.</p>`;
}

// atualiza só os quadros calculados (sem redesenhar os campos que estão sendo digitados)
export function atualizarParciaisLic(S) {
  if (!S.D?.licenca) return;
  const A = analisarLicenca(S.D, S.base);
  const set = (k, html) => { const el = $(`[data-parcial="${k}"]`); if (el && el.innerHTML !== html) el.innerHTML = html; };
  set('lic-situacao', htmlSituacao(A));
  set('lic-enquadramento', htmlEnquadramento(A));
}

// ---------------------------------------------------------------- ações
export async function acaoLicenciamento(a, el, S) {
  const D = S.D;
  if (!a.startsWith('lic-') || !D?.licenca) return false;
  const L = D.licenca;
  if (a === 'lic-copiar') {
    const v = el.dataset.v;
    try { await navigator.clipboard.writeText(v); toast('Copiado: ' + (v.length > 40 ? v.slice(0, 40) + '…' : v)); }
    catch { toast('Não foi possível copiar. Selecione o texto e copie manualmente.', true); }
    return true;
  }
  if (a === 'lic-rt-salvar') {
    const { art, ...rt } = L.rt;
    await db.setConfig('rtPadrao', rt);
    toast('Responsável técnico salvo como padrão neste aparelho.');
    return true;
  }
  if (a === 'lic-rt-usar') {
    const rt = await db.config('rtPadrao');
    if (!rt) { toast('Nenhum responsável técnico padrão salvo ainda.', true); return true; }
    L.rt = { ...L.rt, ...rt };
    return 'render';
  }
  if (a === 'lic-pdf' || a === 'lic-enviar') {
    const doc = await gerarFichaPDF(S);
    const nome = `Ficha-ViaFacil-${String(D.cliente.nome || 'cliente').normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}.pdf`;
    if (a === 'lic-pdf') { doc.save(nome); toast('Ficha gerada'); return true; }
    const A = analisarLicenca(D, S.base);
    await compartilharArquivoPDF(doc, nome, `Ficha para solicitação no Via Fácil Bombeiros – ${D.cliente.nome}: ${A.PROC.titulo}.`, L.rt.telefone);
    return true;
  }
  return false;
}

// Ao mudar status para "emitida", leva os dados para a situação atual.
export function aoDefinirLic(D, caminho) {
  const L = D.licenca;
  if (!L) return;
  if (caminho === 'licenca.status' && L.status === 'emitida') {
    L.possui = 'sim';
    if (!L.emitidaEm) L.emitidaEm = hojeISO();
  }
  if (caminho === 'licenca.status' && L.status === 'enviada' && !L.enviadaEm) L.enviadaEm = hojeISO();
}

// ---------------------------------------------------------------- PDF da ficha
export async function gerarFichaPDF(S) {
  const D = S.D, L = D.licenca;
  const A = analisarLicenca(D, S.base);
  const { novoDoc, rodapes, tituloSecao, paragrafo, COR, t, W, M } = pdfUtil;
  const doc = novoDoc();
  doc.setProperties({ title: `Ficha Via Fácil – ${t(D.cliente.nome)}`, author: 'Fire Command' });
  let y = tituloSecao(doc, 36, 'Ficha para solicitação no Via Fácil Bombeiros');
  y = paragrafo(doc, y, `${A.PROC.titulo} – ${A.PROC.sub}`, { tam: 11, estilo: 'bold' });
  y = paragrafo(doc, y + 1, `Situação da licença atual: ${A.sit.texto}. ${A.acao}`, { tam: 9.5 });
  y = paragrafo(doc, y + 1, `Formulário: ${A.proc === 'pt' ? URL_VFB : URL_VFB_PTS}`, { tam: 8.5, cor: COR.mudo });
  for (const s of ficha(D, A)) {
    doc.autoTable({
      startY: y + 3, head: [[t(s.t), '']], body: s.c.map((c) => [t(c.rot), t(c.v || (c.falta ? 'FALTANDO' : '—'))]),
      theme: 'grid', margin: { left: M, right: M, top: 32, bottom: 28 },
      styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: COR.linha, textColor: COR.grafite },
      headStyles: { fillColor: COR.grafite, textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 82, textColor: COR.mudo }, 1: { fontStyle: 'bold' } },
      didParseCell: (h) => { if (h.section === 'body' && h.column.index === 1 && h.cell.raw === 'FALTANDO') h.cell.styles.textColor = COR.fogo; },
    });
    y = doc.lastAutoTable.finalY;
  }
  const docs = listaDocs(D, A);
  if (docs.length) {
    doc.autoTable({
      startY: y + 6, head: [['', t('Documentos para anexar'), t('Referência')]],
      body: docs.map((x) => [L.docs[x.id] ? 'OK' : '', t(x.t), t(x.ref)]),
      theme: 'grid', margin: { left: M, right: M, top: 32, bottom: 28 },
      styles: { fontSize: 8, cellPadding: 1.8, lineColor: COR.linha, textColor: COR.grafite },
      headStyles: { fillColor: COR.grafite, textColor: 255 },
      columnStyles: { 0: { cellWidth: 10, halign: 'center', fontStyle: 'bold', textColor: COR.floresta }, 2: { cellWidth: 48, textColor: COR.mudo } },
    });
    y = doc.lastAutoTable.finalY;
  }
  paragrafo(doc, y + 6, 'Ficha de apoio preparada pela Fire Command a partir do diagnóstico. O enquadramento segue a IT 42 e a IT 01 do CBPMESP e deve ser confirmado pelo responsável técnico no momento da solicitação.', { tam: 8, cor: COR.mudo, larg: W - 2 * M });
  await rodapes(doc, S, 'Ficha Via Fácil', false);
  return doc;
}
