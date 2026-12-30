# Fire Command – Diagnóstico de Risco de Incêndio

App de campo (PWA, funciona offline) para o técnico da Fire Command fazer o diagnóstico de risco de incêndio
de edificações residenciais e comerciais junto ao cliente, comparar **existente × exigido pela norma × recomendado**
e gerar o relatório em PDF.

Base normativa: Decreto Estadual nº 69.118/2024 e Instruções Técnicas do CBPMESP.
**A base de regras inicial está marcada "A VALIDAR"**: confira cada regra em *Administração* antes de usar com clientes.

Os números de item das ITs 11, 14, 18, 19, 20 e 21 (edição 2026, em vigor desde 07/12/2026) foram conferidos com o texto reproduzido em guiasegci.com.br. O Decreto 69.118/2024 também foi conferido no site da Alesp: classificação (Tabela 1), altura (Tabela 2), carga de incêndio (Tabela 3), dispensa da casa unifamiliar (art. 4º, §1º), ocupação mista (art. 4º, §§3º–5º) e exigências das Tabelas 5 e 6. A IT 01/2025 (Procedimentos administrativos) também foi conferida: quando o processo é Projeto Técnico (item 5.2.1), PTS e CLCB pela IT 42 (itens 5.3.1 e 6.5.1) e validade das licenças (item 6.6.1 e Anexo K). As ITs 17 (brigada), 22 (hidrantes) e 42 (PTS), edição 2025, também foram conferidas: o processo (PT, PTS com AVCB ou PTS com CLCB) segue os itens 4.1, 4.2 e 5 da IT 42. As ITs 28 (GLP, Portaria CCB-003/800/25) e 41 (elétrica e SAVE, atualizada pela Portaria CCB-003/970/2026), edição 2025, também foram conferidas: botijões (itens 4.4.1 e 4.4.4), central de GLP (4.3.3 a 4.3.12), quadro e tomadas (5.1.2 a 5.1.8) e carregador de veículo elétrico (5.3 a 5.9). Com isso, todas as fontes da base têm o texto conferido; falta só a validação do especialista.

## Como abrir

- Publicado no GitHub Pages: `https://<usuario>.github.io/<repo>/diagnostico/` → no celular/tablet, "Adicionar à tela inicial".
- Localmente:

```bash
python3 -m http.server 8080
```

Depois abra `http://localhost:8080/diagnostico/`.

Na primeira vez, o técnico informa o nome e cria um PIN. Toque em **Carregar exemplo** para ver um diagnóstico completo.

## Fluxo

1. Cliente (+ consentimento LGPD) → 2. Tipo de edificação → 3. Estrutura, riscos, planta e classificação →
4. Cômodos e mapa da planta → 5. Equipamentos e verificações → 6. Painel de conformidade (modo apresentação) →
7. Relatório PDF, proposta comercial e WhatsApp.

## Documentação

- `docs/ARQUITETURA.md`: arquitetura, modelo de dados, formato das regras, cálculo da nota, LGPD e Supabase.
- `docs/modelo-relatorio.pdf` e `docs/modelo-proposta.pdf`: exemplos gerados pelo app (dados fictícios).
- `data/regras.json`: base de regras (editável também pela tela de Administração).
- `sql/supabase.sql`: esquema do banco na nuvem.

## Calculadora de carga de incêndio

Na etapa Estrutura, o botão "Calcular pela massa dos materiais" aplica a fórmula do Anexo C da IT 14/2026 (qfi = soma de Mi × Hi ÷ Af), com os 108 materiais da Tabela C.1 (em `data/regras.json`, chave `calculadoraCarga`). O resultado pode ser usado como carga informada e o levantamento sai no relatório. Pela IT 14 (itens 4.1 a 4.4), a carga oficial da maioria das ocupações continua sendo a do Anexo A (ou Anexo B em depósitos); o app avisa isso quando o levantamento está em uso.

## Cálculo da lotação

Na etapa Estrutura, o app mostra a lotação mínima pela IT 42/2026, Anexo A (tabela da IT 11), conforme a ocupação: pela área construída ou, se os cômodos já tiverem área, cômodo a cômodo (cozinha de restaurante e hotel a 1 pessoa por 7 m², nota G; banheiros, circulações, garagem e área externa ficam fora). Em residências, 2 pessoas por dormitório. O botão "Usar" aplica o valor, e o app avisa quando a lotação informada fica abaixo do mínimo. Os fatores ficam em `data/regras.json`, chave `lotacao`.

## Licenciamento no Corpo de Bombeiros (aba à parte)

Em cada diagnóstico (botão de escudo no topo, cartão no Relatório ou botão "Licença" no início) há a aba **Licenciamento**:

1. **Situação da licença atual:** não possui / possui (AVCB ou CLCB, número, emissão e validade). Sem validade informada, o app estima pela emissão + prazo do Anexo K da IT 01. Mostra vigente, vence em até 90 dias ou vencida.
2. **Enquadramento:** CLCB por PTS, AVCB por PTS, AVCB por Projeto Técnico, nível de risco I (dispensa, IT 42 itens 6.2 a 6.4) ou residência unifamiliar. Usa a classificação do diagnóstico e as perguntas do Via Fácil (área a descontar, subsolo, líquidos acima de 1.000 L, GLP acima de 190 kg, revenda de GLP).
3. **Cadastro:** edificação, proprietário, responsável pelo uso e responsável técnico (o RT pode ser salvo como padrão no aparelho).
4. **Documentos** exigidos pela IT 42 (itens 5.3.3, 5.4.4 e 7.2.1.4) e pela IT 41 (SAVE), com lista de conferência.
5. **Ficha para o Via Fácil:** os dados na mesma ordem do formulário de PTS (https://viafacil2.policiamilitar.sp.gov.br/sgsci/SolicitacaoPTS/FiltroCLCB.aspx), com botão de copiar em cada campo, ficha em PDF e envio pelo WhatsApp.
6. **Acompanhamento:** em preparação, solicitação feita (data, protocolo e prazo de 30 dias para vistoria) e licença emitida.

O app **não envia** nada ao Via Fácil: o sistema exige login e não aceita preenchimento por outros sistemas. O técnico transcreve a ficha.
