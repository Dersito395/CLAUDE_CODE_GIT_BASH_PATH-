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
| Registro rápido de ocorrência, com provas do combate | Sem ele, canavial isolado não alcança 16 pontos na CFA 16 |
| Cálculo de referência com testes, sem telas | Evitar números errados na metodologia |

## Fase 1 (30/12/2026)

| Decisão | Motivo |
| --- | --- |
| Trecho marcado por dois toques sobre a divisa | Mais rápido que desenhar, e permite medir quanto da divisa falta |
| Uma gravação por resposta, com confirmação em disco | O aparelho pode desligar a qualquer momento |
| "Não sei" conta como respondido, mas fica em lista à parte e sai como "não verificado" | Dado ausente nunca pode parecer risco baixo, e o técnico não deve ser cobrado pelo que já respondeu |
| Perguntas da norma só registram respostas | A avaliação de conformidade é da Fase 2, após validação |
| Sem nuvem nesta fase | Falta decidir se será o mesmo Supabase do app atual |
| Sem áudio nas observações | O teclado do celular já tem ditado |

### Ajustes após o primeiro teste do cliente
- Cada fonte de ignição tem pergunta e opções próprias; "bem cuidado" não servia para "já pegou fogo". Novas chaves e pesos em `risco.json › ignicao.controle` (**A VALIDAR**): 2 ou mais incêndios 1,0; um 0,6; um com causa resolvida 0,3; queima sempre 1,0; às vezes 0,6; parou 0,3.
- Respostas antigas dessas duas fontes voltam como pendência, para não mudar de sentido sem o técnico confirmar.
- Água na seca: o período perguntado é de maio a outubro (definição do cliente).
- Google Maps e Earth abrem por link, no ponto do mapa. As imagens do Google não são guardadas no app, por causa dos termos de uso; o perímetro volta do Earth em KML.
- Resposta digitada é salva durante a digitação e ao sair da tela. Antes, número só era salvo ao tocar em "Próxima".
- Versão nova é aplicada ao abrir o app, ou por aviso em qualquer tela.
- Legendas nas opções técnicas e botão "Próximo passo" ao fim de cada registro.

## Fase 2 (31/12/2026)

| Decisão | Motivo |
| --- | --- |
| Aviso fixo de "uso interno" até `risco.json › status` ser `VALIDADA` | Pesos sem validação não podem chegar ao cliente |
| Quatro perguntas novas sobre a fazenda | Definem o que é obrigatório (COMIF 3, art. 4º e 6º) e o tempo de socorro |
| "Sim" que contraria o que foi visto vira "Conferir" | Evita conformidade só no papel |
| Risco à vida sempre em primeiro no "O que mais pesa" | Some da conta quando o talhão já é crítico por outros motivos |
| Resultado calculado na hora, sem gravar | A cópia do cálculo será guardada com o relatório, na Fase 3 |

## Fase 3 (01/01/2027)

| Decisão | Motivo |
| --- | --- |
| Nenhum preço vem preenchido | Não há fonte confiável; sem preço, sai "a orçar" |
| Validação do especialista registrada com nome, registro, data e versões | Libera o relatório; se pesos, regras ou medidas mudarem de versão, perde a validade |
| "Laudo técnico" só com validação, registro e ART/TRT | Evita documento com valor que não tem |
| Plano de emergência sem marca de uso interno | Não usa os pesos; protege pessoas já |
| Proposta separada, com aviso de livre escolha de fornecedor | Separa necessidade técnica de venda |
| Cópia do resultado guardada a cada relatório | Saber o que foi entregue e com quais pesos |

## Mapas legíveis (01/01/2027)

| Decisão | Motivo |
| --- | --- |
| Foto aérea do Estado, de 25 cm, como fundo principal (02/01/2027) | 2 m ainda não bastava para apontar cerca, casa e carreador |
| O técnico escolhe entre "Nítida" (2023/2024) e "Recente" (INPE) | A nítida não mostra mudança de cultura ou obra nova |
| Fazenda grande guardada em até cerca de 120 pedaços, só os visíveis na tela | Não cabe inteira na memória do celular |
| CBERS-4A de 2 m como imagem recente, com cores ajustadas pelo Sentinel | O Sentinel, de 10 m, vira borrão em fazenda pequena |
| Ortofoto do drone por GeoTIFF | Detalhe de centímetros, da própria Fire Command, sem limite de uso |
| Google, Esri e Mapbox fora do app | Pelas informações encontradas, os termos restringem guardar e usar sem internet |
| No PDF, imagem grossa demais para a escala não entra | Mapa limpo é mais útil que borrão |
| Mesmo código no mapa e no PDF (T, D, B, E, A, R, O) | Conferir o documento em campo |

## Fase 4, preparação do piloto (02/01/2027)

| Decisão | Motivo |
| --- | --- |
| O técnico dá o próprio nível por talhão, antes de ver o do app | Opinião dada depois de ver o resultado copia o resultado |
| Vistorias anteriores à Versão 9 não entram na comparação | Não há como saber se o nível do app já tinha sido visto |
| Arquivo do piloto sem nomes, textos da vistoria nem coordenadas | Pode ser enviado para análise sem expor o cliente |
| Pesos só mudam com a resposta do especialista e as três fazendas | Ajustar por um caso só piora os outros |

## Falta você validar ou enviar

**Documentos**
- Recebidos e lidos: COMIF 2 e 3/2025, Portaria CFA 16/2017, SEMIL 21/2024, módulos fiscais. Resumo em `NORMAS.md`
- **IT 17/2025, Anexo G** (veio a IT 21, de extintores)
- Decreto 6.514/2008 consolidado, art. 58-A em diante (multas)

**Confirmar com a SEMIL ou a Polícia Ambiental**
- A Portaria CFA 16/2017 continua em uso depois da SEMIL 21/2024?
- Aceiro mecânico, sem fogo, precisa de autorização? Em que casos?
- Quais municípios da região são "área de risco" ou "prioritária"?
- Há retificação da COMIF 3/2025 posterior ao texto original de 01/09/2025?

**Validação por especialista** (engenheiro florestal ou agrônomo com prática em incêndio)
- Pesos e faixas de `data/risco.json`, em especial carga (t/ha), força das ignições e eficácia dos aceiros
- As duas matrizes e os quatro gatilhos
- As 30 regras de `data/regras.json`

**Conferir com o CREA-SP e o CFTA**
- Quais profissionais podem validar os pesos e assinar o laudo, e se cabe ART ou TRT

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
