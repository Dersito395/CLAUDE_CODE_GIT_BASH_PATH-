# Decisões e pendências

## Decisões tomadas (30/12/2026)

| Decisão | Motivo |
| --- | --- |
| Risco do INPE como perigo diário; FMA+ adiada | Fonte testada; artigo da FMA+ não abriu |
| Leaflet no mapa | Muito mais leve; suficiente para o uso |
| CAR por importação de arquivo | Servidor não respondeu e há relato de captcha |
| Sincronização por item | O modelo atual sobrescreve sem avisar |
| Mapas no IndexedDB | O cache pode ser apagado por outro app do site |
| Gatilho G4 (vizinho crítico) | O exemplo mostrou resultado otimista demais |
| Cálculo de referência com testes, sem telas | Evitar números errados na metodologia |

## Falta você validar ou enviar

**Documentos em PDF** (em ordem de impacto)
1. Resolução COMIF nº 3/2025 **com retificação**: define o módulo de conformidade
2. Portaria CFA nº 16/2017 e Resolução SEMIL nº 21/2024
3. IT 17/2025, Anexo G
4. Decreto 6.514/2008 consolidado, art. 58-A em diante
5. Resolução COMIF nº 2/2025
6. Tabela de módulos fiscais do INCRA para os municípios atendidos

**Validação por especialista** (engenheiro florestal ou agrônomo com prática em incêndio)
- Pesos e faixas de `data/risco.json`, em especial carga (t/ha), força das ignições e eficácia dos aceiros
- As duas matrizes e os quatro gatilhos
- As 19 regras de `data/regras.json`

**Para o piloto**
- Uma fazenda real com perímetro (KML, ou shapefile do CAR). **Não coloque o arquivo neste repositório, que é público**

## Riscos do projeto

| Risco | Como tratamos |
| --- | --- |
| Pesos sem calibração parecerem ciência exata | Marca "A VALIDAR", exibição dos fatores, comparação no piloto |
| Cliente entender "Baixo" como garantia | Aviso fixo; gatilhos; nível nunca sai sem dados |
| Trilha GPS parar com a tela bloqueada | Tela acesa, aviso de falha, teste de campo na Fase 1 |
| Fonte pública sair do ar | Resultado salvo no diagnóstico e entrada manual |
| Conflito de interesse (quem diagnostica também vende) | Proposta separada, critérios visíveis |
