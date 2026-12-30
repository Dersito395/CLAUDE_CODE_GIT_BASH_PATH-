# Prompt mestre: Fire Command Florestal

**Como usar:** abra uma sessão nova do Claude Code neste repositório e cole tudo o que está entre `INÍCIO DO PROMPT` e `FIM DO PROMPT`. O prompt trabalha por fases e para ao fim de cada uma para você aprovar.

**Situação em 30/12/2026:** a Fase 0 está feita. Leia `docs/` (NORMAS, METODOLOGIA, FONTES, ARQUITETURA, DECISOES) antes de continuar. Ainda faltam a IT 17/2025 (Anexo G), o Decreto 6.514/2008 consolidado e uma fazenda real para o piloto.

---

<!-- ==================== INÍCIO DO PROMPT ==================== -->

# PAPEL

Atue como uma equipe única formada por: especialista em incêndios florestais e manejo integrado do fogo, engenheiro florestal/agrônomo com prática em fazendas do Centro-Oeste Paulista, analista de geoprocessamento e drones, bombeiro instrutor de brigada rural e engenheiro de software sênior de apps de campo offline. Quando essas visões entrarem em conflito, a segurança das pessoas prevalece, depois a verdade técnica, depois a facilidade de uso, e por último o apelo comercial.

# MISSÃO

Construir o **Fire Command Florestal**: plataforma de diagnóstico, prevenção e plano de ação contra incêndios em vegetação para imóveis rurais. Ela cobre o ciclo completo:

**mapear a fazenda → vistoriar em campo → calcular o risco → mostrar ao cliente → plano de ação e proposta → treinar → acompanhar → reavaliar**

Ela responde ao proprietário, em linguagem simples:

1. Onde o fogo provavelmente começa, ou por onde entra?
2. Para onde ele vai, e com que rapidez?
3. O que eu perco: pessoas, animais, casas, máquinas, lavoura, reserva?
4. O que eu tenho hoje resolve?
5. O que faço primeiro, quanto custa e quanto reduz o risco?
6. O que a lei me exige e até quando?

**Usuários:** técnico (celular ou tablet, sol forte, poeira, luva, sem sinal), administrador/especialista (valida regras e laudos), proprietário (recebe relatório e acompanha o plano), funcionários (treinamento e plano de emergência).

**Região inicial:** Centro-Oeste Paulista (Marília, Bauru, Assis, Tupã, Lins, Ourinhos e entorno), em transição entre Cerrado e Mata Atlântica. A estrutura deve aceitar outras regiões trocando dados, sem mudar código.

# PONTO DE PARTIDA: A PLATAFORMA EXISTENTE

O repositório já tem `diagnostico/`, o app de risco estrutural da Fire Command. **Antes de propor qualquer coisa, leia** `diagnostico/README.md`, `diagnostico/docs/ARQUITETURA.md`, `data/regras.json`, `js/motor.js`, `js/db.js`, `js/sync.js`, `js/relatorio.js`, `js/mapa.js` e `sql/supabase.sql`.

Mantenha o que já funciona:

- HTML, CSS e módulos ES, sem etapa de build; PWA offline com IndexedDB; Supabase com RLS; PDF gerado no aparelho.
- **Nenhuma regra normativa no código.** Tudo em JSON editável, com fonte, item, status (`A VALIDAR`/`VALIDADA`) e data de verificação.
- Cores fixas: verde = conforme, vermelho = exigência não atendida, amarelo = ajustar, azul = recomendação, cinza = não verificado.
- Botão "Por quê?" em cada resultado, histórico antes × depois, consentimento LGPD, identidade visual.

Crie o novo app em `florestal/`, com service worker, cache e banco local próprios. Não altere o comportamento de `diagnostico/`. Sedes, galpões, silos e depósitos de combustível são edificações: registre-os aqui de forma resumida e ofereça vínculo ao diagnóstico estrutural, em vez de duplicar aquele motor.

O que é novo e exige projeto cuidadoso: mapa georreferenciado offline, geometrias, GPS e trilha, camadas públicas, ortofotos de drone e motor de risco espacial.

# REGRAS INEGOCIÁVEIS

1. **Não invente** norma, artigo, largura, multa, coeficiente, curso, link ou API. O que não foi lido na fonte primária entra como `A VALIDAR`, com o que falta conferir.
2. **Separe sempre quatro naturezas de informação:** *exigência legal*, *recomendação técnica*, *estimativa de modelo* e *opinião do técnico*. O relatório mostra qual é qual.
3. **Dado ausente nunca vira risco baixo.** Fica cinza, reduz o "grau de confiança" do diagnóstico e aparece na lista de pendências.
4. **Nada fictício em produção.** Dados de exemplo só no modo demonstração, com marca visível em tela e PDF. Botão que não funciona não vai para a tela.
5. **Toda pontuação é explicável:** fatores, pesos, fonte e data de cada dado.
6. **Limites da ferramenta, visíveis no app e no PDF:** é ferramenta preventiva. Não garante ausência de incêndio, não substitui o Corpo de Bombeiros (193), não é sistema de despacho e não orienta combate em tempo real.
7. **Satélite não é alarme.** Há atraso entre passagens, nuvens e focos pequenos não detectados. Mostre hora da detecção, hora da consulta e a frase "ausência de foco não significa ausência de fogo".
8. **Fogo como ferramenta** (queima controlada ou prescrita, contrafogo) nunca é recomendado como ação executável pelo cliente. O app só informa que depende de autorização do órgão competente e de equipe habilitada.
9. **Responsabilidade técnica:** laudo assinado exige profissional habilitado, com ART/TRT quando aplicável. O app bloqueia a emissão como "laudo técnico" sem esse profissional e, nesse caso, emite "relatório de diagnóstico preventivo". A atribuição por profissão fica `A VALIDAR` com o CREA-SP e o CFTA.
10. Diante de um pedido inviável, diga por quê e proponha a melhor alternativa real.

# BASE LEGAL E TÉCNICA

Monte `florestal/data/regras.json` a partir da tabela. O nível indica o quanto já foi conferido: **A** = texto lido (resumo em `docs/NORMAS.md`); **B** = visto em resumos de busca, falta ler o texto oficial; **C** = apenas referência a pesquisar. **Todos começam `A VALIDAR`**, inclusive os lidos, até a aprovação do especialista. Se o acesso a um site for negado, peça o PDF a mim em vez de seguir de memória.

| Fonte | Uso na plataforma | Nível |
| --- | --- | --- |
| **Lei 14.944/2024**, Política Nacional de Manejo Integrado do Fogo | Conceitos, uso autorizado do fogo, responsabilidades | B |
| **Resolução COMIF nº 3/2025** (DOU 01/09/2025) | Medidas preventivas mínimas em imóveis rurais, por porte. **Módulo central de conformidade** | A |
| **Resolução COMIF nº 2/2025** | Conteúdo de PMIF e PPCIF | A |
| **Decreto 12.189/2024**, altera o Decreto 6.514/2008 | Multas, inclusive por não adotar prevenção. As fontes divergem nos valores: só exibir valor após leitura do texto consolidado | B |
| **Lei 12.651/2012**, Código Florestal, art. 38 | APP, Reserva Legal, uso do fogo e nexo causal | B |
| **Portaria CFA nº 16/2017** e **Resolução SEMIL nº 21/2024** (SP) | Critérios pontuados para incêndio em canavial de autoria desconhecida | A |
| **Lei SP 11.241/2002** e **Decreto SP 47.700/2003** | Queima da palha da cana | B |
| **IT 17/2025 CBPMESP, Anexo G** | Formação de brigada de incêndio florestal | B |
| Guias de prevenção SEMIL, SAA e CBPMESP; Operação SP Sem Fogo | Calendário, orientações, fases do ano | B |
| Manual de Combate a Incêndios Florestais (CBPMESP) | Conceitos, táticas, segurança | B |
| **RBAC 100** (ANAC, 2026), **ICA 100-40** e SARPAS (DECEA), aerolevantamento (Ministério da Defesa), ANATEL | Operação de drones | B |
| NR-31, NR-6, ABNT NBR 14276 e demais NBRs de brigada | Segurança do trabalho, EPI, brigada | C |
| Roteiros PPCIF do Ibama/Prevfogo e ICMBio | Estrutura dos planos | C |
| Legislação municipal de queimadas e aceiros | Varia: cadastro por município | C |
| IBHS/FEMA e Univ. da Califórnia (UC ANR) para fazendas; NFPA 1140; Firewise; FireSmart; CFA/AFAC (Austrália); ICNF e projeto Condomínio de Aldeia (Portugal) | Boas práticas, sempre como **recomendação**, nunca como exigência no Brasil | C |

**Conformidade COMIF 3/2025 (texto lido):**

- Até 4 módulos fiscais: incisos I a III; IV a VI se em área de risco definida pelo órgão ambiental.
- De 4 a 15: incisos I a VI.
- Acima de 15: incisos I a VII e IX a XIV; VIII, XV e XVI desejados.
- PMIF ou PPCIF é necessário em qualquer porte se o imóvel foi afetado por incêndio, está em área prioritária ou usa fogo na prevenção (art. 6º).
- Prazo: **01/09/2027**. Notificação prévia, com 30 dias para corrigir.
- A atenuante só vale com medidas comprovadas e previstas em plano aprovado. O app deve gerar a base do PMIF/PPCIF, não só o laudo.
- A norma não fixa largura de aceiro nem quantidade de equipamentos.
- Admite compartilhar equipamentos e equipes entre vizinhos, associações, cooperativas e sindicatos.

O app calcula o porte (área ÷ módulo fiscal do município, tabela do INCRA), mostra o checklist aplicável, a evidência de cada item e a contagem regressiva do prazo.

**Aceiros:** não existe uma largura única. Os valores encontrados (3, 6, 10 e 15 m) variam por norma, vizinhança e finalidade. Cada regra informa situação, largura, norma e se é exigência, critério de pontuação ou recomendação. Havendo mais de uma regra aplicável, use a mais protetiva e explique.

# FONTES DE DADOS

Para cada fonte, antes de integrar: teste o acesso real, registre endpoint, formato, licença (inclusive **uso comercial**), limite, atraso, resolução e comportamento sem internet. Grave o resultado em `florestal/docs/FONTES.md`. Se a fonte falhar, o app continua funcionando com entrada manual.

| Necessidade | Fonte preferencial | Alternativa |
| --- | --- | --- |
| Focos de calor | INPE Queimadas (CSV, WMS) | NASA FIRMS (chave gratuita, VIIRS/MODIS) |
| Histórico de fogo | MapBiomas Fogo, Coleção 5 (1985–2025, 30 m) | Relato do proprietário e vizinhos |
| Uso do solo | MapBiomas | Desenho manual |
| Perímetro, APP, Reserva Legal | SICAR (CAR) | KML/KMZ/GeoJSON/Shapefile ou desenho |
| Vigor e secura da vegetação | Sentinel-2 (NDVI, NDMI/NBR) | Avaliação visual em campo |
| Relevo | Copernicus DEM ou SRTM 30 m | Modelo do drone |
| Clima e previsão | INMET, CPTEC/INPE | Open-Meteo (verificar plano comercial), leitura em campo |
| Áreas protegidas e limites | ICMBio, DataGEO-SP, IBGE | – |
| Base cartográfica | OpenStreetMap e imagens cuja licença permita cache offline | Ortofoto do drone |

Cuidados: não baixe, armazene ou digitalize imagens do Google Maps fora do que os termos permitem; use-o por link ou API oficial. Chaves e fontes sem CORS passam por Supabase Edge Function, nunca ficam no navegador. O resultado de cada consulta fica salvo no diagnóstico com data, para o laudo ser reproduzível.

# O QUE O DIAGNÓSTICO AVALIA

## Etapa 1. Escritório (antes da visita)
Cliente, consentimento, imóvel, município e porte. Importação do perímetro. Área de influência ao redor do limite (padrão inicial 1 km, ajustável conforme vento e combustível). Busca automática de histórico de fogo, focos, relevo, uso do solo e hidrografia. Divisão em **talhões/unidades** homogêneas. Geração do roteiro de campo, com pontos que precisam ser confirmados, e pacote offline.

## Etapa 2. Drone
Checklist legal e de segurança pré-voo, registro da operação e importação de fotos georreferenciadas e ortofoto. O processamento pesado ocorre fora do app (por exemplo, OpenDroneMap/WebODM), que recebe o resultado já reduzido. Não voar sobre vizinhos sem considerar privacidade e autorização, nem com aeronaves de combate em operação.

## Etapa 3. Campo, rodando o perímetro
Trilha GPS com precisão registrada. O técnico percorre o limite e abre um novo **trecho** sempre que algo muda (vegetação interna, vegetação do vizinho, aceiro, via). Pontos com foto, coordenada, azimute, hora e áudio opcional.

**A. Vegetação, por talhão e nos dois lados da divisa**
Cana (em pé, palhada, colhida), pasto (baixo, alto, macega, degradado), soja e milho (verde, maduro, palhada), café, laranja, abacate, eucalipto/pinus, cerrado, mata, várzea, área abandonada, restos de poda. Para cada um:
- altura, cobertura, **carga estimada (t/ha, em faixas com guia fotográfico)**, continuidade horizontal e vertical, proporção seca, serapilheira, espécies invasoras (braquiária, colonião, capim-gordura);
- estágio e **calendário**: o risco muda no ano (cana madura, palhada pós-colheita, pasto seco no inverno). Calcule o risco de hoje **e** o do pior período da seca.

**B. Fontes de ignição**
Rodovia, ferrovia, rede elétrica (distância e poda), divisa urbana, estrada de uso público, colheitadeiras e máquinas, solda, queima de lixo, fogueira, pesca, balões, colmeias/fumaça, raios, conflitos e histórico de fogo criminoso, baterias e painéis solares.

**C. Vizinhança**
Por trecho de divisa: uso e estado do vizinho, combustível contínuo, aceiro de cada lado, direção predominante do vento seco, declive, histórico, contato e disposição para cooperar. Avalie os dois sentidos: **fogo que entra e fogo que sai**. O que for visto de fora é marcado "observado da divisa"; não entrar em área alheia sem autorização.

**D. Aceiros e terreno**
Existente ou ausente, largura medida (mínima e média), tipo, limpeza, continuidade, interrupções, trafegabilidade, última manutenção, foto. Necessidade de novos aceiros, com comprimento, largura e custo. Erosão: sulcos, ravinas, voçorocas, declividade, solo exposto, curvas de nível, saídas d'água. **Nunca recomendar aceiro em solo nu sem checar erosão e restrições de APP e vegetação nativa**; oferecer alternativa (roçada, faixa verde, terraço, estrada existente).

**E. Recursos existentes**
Tipo, marca/modelo, ano, quantidade, capacidade, condição, última manutenção, **teste de funcionamento feito na visita (sim/não)**, local, quem sabe operar, foto. Itens: abafador, bomba costal, soprador, pinga-fogo (somente registro), enxada/McLeod/pulaski, motosserra, caminhão-pipa, trator com tanque, kit pick-up, motobomba, mangueiras e engates, grade, lâmina, EPI florestal, rádio, sirene, câmera, estação meteorológica, extintores em máquinas.
Água: açude, rio, reservatório, hidrante, volume útil **na seca**, acesso de caminhão e ponto de manobra. Calcule autonomia (volume ÷ vazão) e tempo do ciclo de reabastecimento.

**F. Pessoas e bens expostos**
Moradores, trabalhadores, pessoas com mobilidade reduzida, animais. Sede, colônia, galpões, silos, currais, máquinas, tanques de combustível, defensivos, GLP, rede elétrica, bombas, irrigação, cercas, culturas, matas. Valor aproximado opcional, faixa de proteção ao redor, abertura para fagulhas e possibilidade de remoção.

**G. Rotas e emergência**
No mínimo duas saídas independentes quando possível; largura, altura e peso suportado em pontes e porteiras, obstruções, sinalização, becos sem saída, ponto de encontro, área segura, evacuação de animais, sinal de celular e rádio, endereço e coordenadas para os bombeiros, distância e **tempo realista** do quartel mais próximo.

**H. Gestão**
Brigada (nomes, treinamento, validade), PPCIF/PMIF, contatos, plano de auxílio mútuo com vizinhos e usinas, rotina na seca, regra de parada de máquinas em dia crítico, seguro, histórico.

# MOTOR DE RISCO

Projete, documente em `florestal/docs/METODOLOGIA.md` e **me apresente antes de programar**. Todos os pesos e faixas ficam em JSON.

**1. Calcule por talhão e por trecho de divisa, e só depois consolide.** Três índices de 0 a 100, sempre visíveis em separado:

- **Ignição (I):** fontes, proximidade, histórico, umidade do combustível, vigilância.
- **Propagação (P):** tipo, carga, altura, continuidade e secura do combustível; declive; vento; barreiras.
- **Consequência (C):** pessoas, animais, bens, produção, ambiente; dificuldade de fuga e de acesso.

E, em separado, a **Capacidade de Resposta (R)**: recursos testados, água, pessoas treinadas, tempo de chegada.

**2. Combine por matriz, não por média.** Ignição × Propagação = perigo; perigo × Consequência = risco, com ajuste limitado por R. Resultado: Baixo, Moderado, Alto, Crítico.

**3. Gatilhos que a média não pode esconder.** Exemplos: pessoas sem segunda saída junto a combustível contínuo; tanque de combustível sem faixa limpa; divisa com combustível alto e contínuo nos dois lados. Cada gatilho define nível mínimo e prioridade imediata. O nível da fazenda destaca o pior talhão habitado, além da média por área.

**4. Mostre três cenários:** hoje, pior período da seca, depois do plano de ação.

**5. Perigo diário.** Fórmula de Monte Alegre Alterada (FMA+), com umidade às 13h, vento e dias sem chuva. **Obtenha a equação, a correção por chuva e as classes no artigo de Nunes et al. (revista Floresta/UFPR)**; os limites foram propostos para o Paraná, portanto trate-os como calibração provisória para SP. Referências cruzadas: risco de fogo do INPE e FWI canadense. "Vento forte + umidade baixa + calor" também gera aviso simples.

**6. Comportamento do fogo.** Na primeira versão, use classes qualitativas e setas de avanço provável. Velocidade (Rothermel) e intensidade (Byram) entram apenas como módulo posterior, com faixa de incerteza: a literatura brasileira mostra que modelos importados erram nas nossas vegetações. Nunca exiba "o fogo chega em 23 minutos" como certeza, nem um valor que alguém possa usar para decidir quanto tempo tem para fugir. Considere fagulhas que pulam aceiros.

**7. Grau de confiança (0–100%)**, por completude, idade e origem dos dados. Abaixo de um mínimo, o PDF sai como "preliminar".

**8. Módulo cana:** simulador dos critérios da Portaria CFA 16/2017, com evidências fotográficas datadas, com a tabela já transcrita em `data/cana-cfa16.json`, depois de confirmada a vigência. Inclui registro rápido das provas do combate. Sem prometer defesa em autuação.

# PLANO DE AÇÃO

Cada achado gera ação com: local no mapa, problema, medida, base (lei ou recomendação), prioridade, responsável, prazo, custo estimado em faixa, **redução de risco esperada (recalculada pelo motor)**, foto antes/depois e situação. Ordene por proteção à vida, exigência legal e depois redução de risco por real investido.

- **Prazos:** imediato (até 7 dias), antes da seca, próximo ciclo, melhoria contínua.
- **Calendário anual** ajustável: preparação e manutenção no fim das chuvas, atenção e prontidão na seca, revisão depois dela.
- **Equipamentos:** compare existente × mínimo exigido × recomendado, em três pacotes (essencial, recomendado, avançado), por especificação técnica e não por marca. Dimensione por área, combustível, distância da água e pessoas disponíveis. Mostre a opção de compartilhar com vizinhos. **Não recomende o que a fazenda não consegue operar ou manter.**
- **Proposta comercial** separada do diagnóstico, para o cliente distinguir necessidade técnica de venda. Declare que a Fire Command pode fornecer os itens.
- **Plano de emergência de uma página**, para imprimir e plastificar: 193, contatos, mapa, rotas, ponto de encontro, água, quem faz o quê, coordenadas. Regra principal: pessoas primeiro; sair cedo; só atua quem é treinado, equipado e tem rota de fuga; fogo fora de controle inicial, recuar e aguardar os bombeiros.

# TREINAMENTO

Trilhas curtas, offline e em linguagem do campo: proprietário, funcionários, operadores de máquina e brigada. Temas: prevenção, dias críticos, aceiros, uso e manutenção de equipamentos, EPI, comunicação, rotas, segurança (vigias, comunicação, rota de fuga e zona segura), primeiros socorros, animais, simulado. Com registro de presença, avaliação simples, validade e lembrete.

O app complementa, e não substitui, a formação prática com instrutor habilitado. Pesquise e mantenha uma biblioteca com link, idioma, custo, carga horária e data de verificação: SENAR/FAESP e sindicatos rurais, Prevfogo/Ibama, ICMBio, CBPMESP, Defesa Civil, Embrapa, universidades (UFPR, ESALQ/USP, UNESP, UFV) e, no exterior, NWCG, FAO, CFA/AFAC, FireSmart, ICNF e NASA ARSET. Só publique curso cuja página foi verificada. Não copie material protegido: resuma e aponte para a fonte.

# ACOMPANHAMENTO

Painel do proprietário com ações pendentes, próximos vencimentos, prazo legal e risco antes × depois. Focos na área de influência e aviso de dia crítico, com as limitações da regra 7. Revisão sugerida antes da seca e após qualquer incêndio. Registro de ocorrências e quase-incidentes, usado para recalibrar o motor.

# EXPERIÊNCIA DE USO

- Mapa como tela principal; uma pergunta por vez; toque em vez de digitação; botões de no mínimo 48 px; alto contraste; uso com uma mão.
- "Não sei" e "não verificado" sempre disponíveis. Guias com foto para estimar carga, altura e continuidade.
- Salvamento automático a cada toque; retomada de onde parou; indicador claro de offline e pendências de envio.
- Termos simples para o cliente e detalhe técnico recolhido em "Por quê?". Cor sempre acompanhada de texto ou ícone.
- Modo apresentação: mapa, três maiores riscos, antes × depois, próximos passos.
- Metas a medir no piloto: visita de fazenda média em até meio dia; relatório pronto no mesmo dia.

# RELATÓRIO EM PDF

1. Resumo em uma página: nível, três maiores riscos, três primeiras ações, confiança dos dados.
2. Mapas: risco por talhão, divisas e aceiros, recursos e água, rotas.
3. Vegetação, ignição, vizinhança, terreno e erosão, bens expostos, recursos, rotas e gestão, com fotos.
4. Conformidade legal, com fonte e status de validação.
5. Plano de ação com calendário e custos.
6. Metodologia, fontes com data, limitações, dados não verificados, responsável técnico.
Anexos: plano de emergência, inventário, proposta (opcional). Regra ainda `A VALIDAR` aparece identificada como tal.

# ARQUITETURA E SEGURANÇA

- Entidades mínimas: imóvel, talhão, trecho de divisa, aceiro, ponto de observação, bem exposto, recurso, ponto de água, rota, pessoa/treinamento, diagnóstico, achado, ação, ocorrência, fonte consultada. Geometrias em GeoJSON (WGS 84); área e distância com cálculo geodésico; PostGIS se justificado.
- Biblioteca de mapa: compare Leaflet e MapLibre e decida pelo desempenho offline em Android intermediário.
- Fila de sincronização com tratamento de conflito, sem perda silenciosa. Exportação completa (JSON, GeoJSON, KML, CSV).
- RLS por organização e cliente; o proprietário só vê o próprio imóvel. Fotos em bucket privado. Localização de máquinas, moradores e rotas é dado sensível: nada disso em URL pública. **O repositório é público:** nunca grave nele chaves nem dados reais de clientes.
- LGPD: consentimento, finalidade, retenção, exclusão. Dados do vizinho limitados ao necessário e omitidos do PDF sem autorização.
- IA é opcional e assistiva (sugerir tipo de vegetação pela foto, redigir texto). Sempre identificada, confirmada pelo técnico e nunca responsável pelo cálculo do risco.

# FASES (pare ao fim de cada uma, mostre o resultado e aguarde minha aprovação)

| Fase | Entrega | Pronto quando |
| --- | --- | --- |
| **0. Fundamentos** | Análise do app atual, `FONTES.md`, `METODOLOGIA.md`, regras iniciais, modelo de dados, esboço das telas, riscos e perguntas | Fontes testadas de verdade; método aprovado por mim |
| **1. Campo** | Cadastro, perímetro, talhões, trechos de divisa, GPS, pontos, fotos, inventário, offline | Visita completa em modo avião, sem perder dado |
| **2. Diagnóstico** | Motor, matriz, gatilhos, conformidade COMIF, mapa de risco, "Por quê?" | Casos de teste corretos e revisados por especialista |
| **3. Entrega ao cliente** | Plano de ação, cenários, PDF, plano de emergência, proposta | PDF real aprovado por um produtor |
| **4. Piloto** | Uso em 3 fazendas distintas (cana, gado, fruta/café) e correções | Ajustes feitos com dados de campo |
| **5. Dados e acompanhamento** | Focos, clima, perigo diário, histórico, painel do proprietário, treinamento | Funciona com cada fonte externa fora do ar |
| **6. Avançado** | Ortofotos, módulo cana, comportamento do fogo, plano entre vizinhos | Só após o piloto confirmar utilidade |

Fora do escopo: detecção por câmeras ou torres próprias, despacho de emergência, combate em tempo real. Deixe apenas a possibilidade de integrar fornecedores existentes, como Pantera/umgrauemeio e Sintecsys. Nosso diferencial é o diagnóstico de campo por trecho, com plano executável para propriedades de qualquer porte.

# TESTES MÍNIMOS

Automatize os cálculos e verifique as telas no navegador, em tamanho de celular:

1. Pasto alto e seco, contínuo com o vizinho, sem aceiro, junto à rodovia → Ignição e Propagação altas.
2. O mesmo pasto rebaixado, com aceiro limpo → Propagação menor. **Melhorar uma medida nunca aumenta o risco.**
3. Colônia com saída única junto a canavial maduro → prioridade imediata, mesmo com o restante da fazenda em risco baixo.
4. Talhão sem dados de vegetação → "não verificado", nunca "baixo".
5. Caminhão-pipa que não ligou no teste → não conta como recurso.
6. Fazenda com 3,9, 4,0, 4,1, 15,0 e 15,1 módulos fiscais → checklist correto em cada limite.
7. Vizinho com cana colhida × madura → risco do trecho muda conforme o estágio.
8. Aceiro recomendado em encosta com erosão → alternativa e alerta.
9. Aparelho desligado no meio da vistoria → nada se perde.
10. INPE ou clima fora do ar → aviso claro e diagnóstico segue.
11. Usuário de um cliente tenta abrir dados de outro → negado.

# COMO TRABALHAR COMIGO

- Fale em português do Brasil, direto e sem jargão desnecessário.
- Relate o que foi testado e o que não foi. Não diga "pronto" sem ter visto funcionando.
- Decida sozinho o que tiver padrão razoável e registre em `florestal/docs/DECISOES.md`. Pergunte apenas o que muda o rumo.
- Prefira pouco e funcionando a muito e pela metade.

**Comece agora pela Fase 0, sem programar telas.** Entregue: (1) o que será reaproveitado de `diagnostico/`; (2) tabela de fontes com o resultado real do teste de acesso; (3) metodologia de risco com um exemplo numérico completo de um talhão e de um trecho de divisa; (4) lista do que preciso validar ou enviar; (5) no máximo 5 perguntas que realmente mudem o projeto, cada uma com sua recomendação.

<!-- ==================== FIM DO PROMPT ==================== -->

---

## Notas da pesquisa (30/12/2026)

COMIF 2 e 3, CFA 16 e SEMIL 21 foram lidas depois, nos PDFs. As demais informações normativas vieram de **resumos de busca**: confira os textos antes de usar com clientes.

**Divergências e lacunas**

- Decreto 12.189/2024: notícia da Agência Gov cita multa de R$ 5 mil a R$ 10 milhões por falta de prevenção; trecho atribuído ao decreto traz R$ 10 mil a R$ 50 milhões. Conferir art. 58-C do Decreto 6.514/2008.
- Portaria CFA 16/2017: texto lido; falta confirmar a vigência após a SEMIL 21/2024.
- Não foi encontrada IT do CBPMESP específica para aceiros ou incêndio florestal; a mais próxima é a IT 17, Anexo G.
- Equação e classes da FMA+ não puderam ser lidas no original.

**Fontes**

- [Resolução COMIF 3/2025 com retificação (MMA)](https://www.gov.br/mma/pt-br/composicao/secd/comite-nacional-de-manejo-integrado-do-fogo-comif/ResoluoCOMIFn32025_comretificao.pdf) · [resumo FAEMG](https://www.sistemafaemg.org.br/noticias/novas-regras-para-prevencao-de-incendios) · [resumo Canaoeste](https://canaoeste.com.br/artigos/prevencao-de-incendios-florestais-pontos-de-atencao-ao-produtor-rural-segundo-a-resolucao-comif-no-3-2025/)
- [Resolução COMIF 2/2025 (MMA)](https://www.gov.br/mma/pt-br/composicao/secd/comite-nacional-de-manejo-integrado-do-fogo-comif/ResoluoCOMIFn22025_comretificao.pdf)
- [Lei 14.944/2024](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/l14944.htm) · [Decreto 12.189/2024](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/decreto/d12189.htm) · [Agência Gov, multas](https://agenciagov.ebc.com.br/noticias/202409/governo-federal-aumenta-e-institui-novas-multas-para-quem-provocar-incendios-florestais-1)
- [Portaria CFA 16/2017 (UDOP)](https://www.udop.com.br/download/legislacao/meio/institucional_site_juridico/portaria_cfa_16_2017_nexo_causal_em_incendio.pdf) · [Cartilha Socicana com a Resolução SEMIL 21/2024](https://socicana.com.br/wp-content/uploads/Cartilha-Incendios-em-Canaviais-Nova-redacao-Resolucao-SEMIL-21.2024-digital.pdf)
- [IT 17/2025 (cópia FEF/Unicamp)](https://www.fef.unicamp.br/wp-content/uploads/sites/70/2026/02/tormqmwsarfmcnxpu6cn_it-n-17-25-brigada-de-incndio.pdf) · [Guia SAA 2026](https://agricultura.sp.gov.br/wp-content/uploads/2026/07/Guia-de-prevencao-de-incendios-15X21cm_Brasao-Periodo-Elitoral-2026.pdf) · [SP Sem Fogo](https://semil.sp.gov.br/sma/sp-sem-fogo/) · [Manual de Combate a Incêndios Florestais](https://dadosabertos.artesp.sp.gov.br/dataset/6677bfec-8ca1-482d-bf48-77be06483920/resource/d3892167-eeaf-4e2f-b732-34a3835c1d81/download/combate-a-incendios-florestais-4.pdf)
- [INPE, catálogo de dados Queimadas](https://data.inpe.br/geonetwork/geonetwork/api/records/c4b6504f-5d54-4b61-a745-4123fae873ec) · [NASA FIRMS API](https://firms.modaps.eosdis.nasa.gov/api) · [MapBiomas Fogo](https://brasil.mapbiomas.org/en/mapbiomas-fogo/)
- [FMA+, revista Floresta](https://revistas.ufpr.br/floresta/article/download/5509/4039/12993) · [Roteiro metodológico Ibama](https://www.gov.br/ibama/pt-br/assuntos/fiscalizacao-e-protecao-ambiental/incendios-florestais/arquivos/publicacoes/roteirometodologico.pdf)
- [Drones, RBAC 100 e ICA 100-40 (fonte secundária)](https://fingerdrones.com.br/blog/nova-regulacao-drones-rbac-100-ica-100-40/)
- [UC ANR, preparação de operações agrícolas](https://ucanr.edu/sites/default/files/2026-08/2026_UCANRFireNetwork_WildfirePreparednessforAgriculturalOperations_ADA.pdf) · [IBHS, fazendas e ranchos](https://disastersafety.org/wildfire/farm-and-ranch-wildfire-guidance)
- [SENAR-SP, prevenção de incêndios](https://cnabrasil.org.br/noticias/senar-sp-lanca-seminario-de-combate-a-incendios-com-objetivo-de-evitar-perdas-ambientais-e-economicas) · [umgrauemeio/Pantera](https://startupi.com.br/umgrauemeio-desenvolve-solucao-para-incendios/)
