# Fontes de dados: resultado do teste real

Testes feitos em 30/12/2026, por requisição direta. Ponto de teste: 22,40° S, 50,10° O (zona rural entre Marília e Assis). "CORS" indica se o navegador consegue ler a fonte sem servidor intermediário.

## Aprovadas

| Fonte | O que entrega | Resultado | CORS | Limites | Uso |
| --- | --- | --- | --- | --- | --- |
| **INPE, focos (WFS)** `terrabrasilis.dpi.inpe.br/queimadas/geoserver/wfs`, camada `dados_abertos:focos_48h_br_todosats` | Focos das últimas 48 h em GeoJSON, com satélite, município, dias sem chuva, risco, vegetação e FRP | Filtro por área respondeu em 0,7 s | **Sim** | GetCapabilities demorou 22 s: não chamar no app | **Focos na área de influência** |
| **INPE, focos (CSV)** `dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/` | Arquivos de 10 min, diários, mensais e anuais (há pasta por estado) | OK | **Sim** | O mensal do Brasil de ago/2026 tem 104 MB: usar só o anual de SP. SP 2025 não abriu | Histórico |
| **INPE, risco de fogo previsto** `…/riscofogo_meteorologia/previsto/risco_fogo/RF.PREV.T0–T3.tif` | Risco 0 a 1, célula de cerca de 1 km | Lido no ponto: 0,01 | **Sim** | ~20 MB por dia, do continente inteiro; o arquivo não traz a data interna, usar a do cabeçalho HTTP; aceita leitura parcial | **Perigo diário**, com recorte no servidor |
| **INPE, observado** (dias sem chuva, umidade, chuva, temperatura) | NetCDF e TIF diários | Lido: 0 dia sem chuva | **Sim** | Dias sem chuva em célula de ~11 km: é da região, não do talhão | Contexto e calibração |
| **NASA FIRMS** | VIIRS/MODIS. O arquivo de 24 h da América do Sul abre sem chave | CSV de 1 MB lido; a API pede chave gratuita | Não | Exige servidor intermediário | Reserva do INPE |
| **Sentinel-2** `sentinel-cogs.s3.us-west-2.amazonaws.com` | Imagem de 10 m; NDVI e NDMI | NDMI mediano da área: **0,34 em 03/04/2026 → 0,17 em 01/08/2026**, coerente com a seca | **Sim** | Nuvens; 10 m não mostra aceiro estreito | Secura e mapa de fundo offline |
| **Ortofotos SP 2023/2024, IGC** `www.idesp.sp.gov.br/geoimage/idesp_raster/wms`, camada `ORTOFOTOS_SP_2023_2024` | Foto aérea oficial de **25 cm**, estado de São Paulo | Testada em 02/01/2027 em 4 pontos do interior: mostra linha de plantio, carreador e copa de árvore. 1 pedaço de 1024 pontos em 2 a 4 s | **Sim** | Fotos de 2023/2024, não mostram mudança recente. Fora do estado vem em branco. Licença: o serviço declara "Fees NONE, AccessConstraints NONE", mas a ficha oficial diz "Direitos autorais" e "Outras restrições", sem detalhar. **Pedir confirmação ao IGC** (atendimentoigc@sp.gov.br) antes de entregar documento ao cliente com essa imagem | **Mapa de fundo principal** |
| **CBERS-4A WPM, INPE** `brazil-eosats.s3.us-west-2.amazonaws.com` | Imagem de **2 m** (pancromática 2 m + cor 8 m), cerca de uma por mês | Testada em 01/2027 com cena de 29/07/2026: mostra carreadores, curvas de nível e árvores. Posição conferida com erro de até 1 ponto em relação ao arquivo do INPE | **Sim** | Arquivos de até 3 GB: o app lê só o recorte. Nuvens. A posição do próprio INPE pode variar alguns metros no terreno | Imagem recente, e reserva quando a do Estado falha |
| **Copernicus DEM 30 m** (AWS) | Relevo | 422 a 686 m; declividade mediana 16% | Não | É modelo de superfície: a borda de mata aparece como degrau falso | Declividade inicial, confirmada em campo |
| **MapBiomas** | Uso do solo e cicatrizes de fogo | Site abre e declara **CC BY 4.0**. Não encontrei link direto do dado de fogo; o acesso indicado é pela plataforma ou pelo Earth Engine | – | Usa Landsat (30 m): perde fogo pequeno | Preparar recorte da região fora do app |

## Não aprovadas ou não testadas

| Fonte | Situação | O que fazemos |
| --- | --- | --- |
| **SICAR (CAR)** | Servidor não respondeu a partir daqui (erro 502, host liberado). Segundo a busca, o download por município pede captcha | **Importar arquivo** trazido pelo proprietário. Não automatizar captcha |
| **INMET** | Rede desta sessão não permite; não testado | Usar umidade e chuva do INPE; testar depois |
| **Open-Meteo** | Não testado. Segundo os termos, o plano gratuito é **só para uso não comercial** | Não usar sem assinar plano |
| **DataGEO-SP, IBGE, ICMBio, OpenStreetMap** | Rede não permite; não testados | Fase 5 |
| **Textos legais** | Rede não permite | Lidos nos PDFs enviados: ver `NORMAS.md` |
| **Google Maps** | Decisão: não armazenar imagens | Só link "abrir no mapa" |

## Licenças
Sentinel: uso comercial permitido, com crédito "Contém dados Copernicus Sentinel [ano]". DEM GLO-30: gratuito, com crédito à DLR. MapBiomas: CC BY 4.0. INPE: a coleção fusionada do CBERS-4A é indicada como CC BY 4.0; para os focos e as bandas originais, condições **a confirmar**. O app sempre mostra o crédito. As licenças Copernicus e Open-Meteo vieram de busca, não do texto integral.

## O que os dados já mostram sobre a região
Focos do satélite de referência em 20 municípios (Marília, Bauru, Assis, Tupã, Lins, Ourinhos e vizinhos), 2015 a 2024, total de **1.658**:

| Jan | Fev | Mar | Abr | Mai | Jun | Jul | Ago | Set | Out | Nov | Dez |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 38 | 30 | 44 | 48 | 121 | 95 | 234 | **405** | **465** | 151 | 13 | 14 |

- **81% ocorreram de junho a outubro**; 52% só em agosto e setembro. Preparação precisa terminar em **maio**.
- 2024 foi o pior ano (372), cerca de 2,2 vezes a média do período (166).
- Um satélite de referência passa poucas vezes ao dia: o número serve para comparar meses e anos, não para contar incêndios.
