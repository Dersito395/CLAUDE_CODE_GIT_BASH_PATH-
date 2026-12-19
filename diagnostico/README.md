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

Na etapa Estrutura, o app mostra a lotação mínima pela IT 42/2025, Anexo A (tabela da IT 11), conforme a ocupação: pela área construída ou, se os cômodos já tiverem área, cômodo a cômodo (cozinha de restaurante e hotel a 1 pessoa por 7 m², nota G; banheiros, circulações, garagem e área externa ficam fora). Em residências, 2 pessoas por dormitório. O botão "Usar" aplica o valor, e o app avisa quando a lotação informada fica abaixo do mínimo. Os fatores ficam em `data/regras.json`, chave `lotacao`.
