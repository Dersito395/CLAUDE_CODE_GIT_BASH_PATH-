# Fire Command Florestal

App de vistoria de risco de incêndio em fazendas. Funciona sem internet. Coleta em campo (Fase 1) , cálculo do risco, mapa e conformidade (Fase 2) e plano de ação, relatório, plano de emergência e proposta em PDF (Fase 3). **O diagnóstico é de uso interno** até um especialista validar pesos, regras e medidas.

## Roteiro de uso
**Antes de sair, com internet:** abrir o app e esperar "Pronto para usar sem internet" → Nova vistoria → cadastro e autorização do cliente → importar o perímetro (KML, KMZ, GeoJSON ou ZIP do CAR) → baixar a imagem de satélite.

**Na fazenda:** iniciar a trilha → rodar a divisa registrando um trecho sempre que a situação mudar → talhões, pessoas e bens, equipamentos (testados), água, rotas → Pendências até zerar → **fazer o backup antes de ir embora**.

## Limites atuais
- Os dados ficam **só no aparelho**. Não há sincronização com a nuvem nem senha: use bloqueio de tela e faça backup. O backup não é criptografado.
- A trilha GPS para com a tela bloqueada ou com outro app na frente. O app mantém a tela acesa e marca a falha, sem inventar o caminho.
- Largura de aceiro se mede com trena, não com GPS.
- Fundo do mapa: foto aérea do Estado de SP (25 cm, 2023/2024) ou satélite do INPE (2 m, recente). A foto é antiga: confirme em campo. Meça aceiro com trena. Ortofoto do drone (GeoTIFF) também é aceita.
- O uso da foto do Estado em documento comercial depende de confirmação do IGC.
- Só municípios de SP.
- Testado em Chromium, em tamanho de celular. **Falta testar em aparelhos reais**, Android e iPhone.

## Arquivos
`js/app.js` telas · `motor.js` cálculo do risco · `risco.js` telas do risco · `plano.js` ações e simulação · `entrega.js` telas do plano e documentos · `pdf.js` PDFs · `piloto.js` comparação do piloto · `mapa.js` mapa e desenho · `catalogo.js` perguntas · `geo.js` geometria · `importar.js` arquivos · `satelite.js` imagem · `gps.js` posição e trilha · `db.js` banco local · `exportar.js` backup, KML, GeoJSON · `sw.js` uso offline (**mude `VERSAO` a cada publicação**) · `data/` regras e pesos.

## Testes
```bash
node --test florestal/testes/geo.test.mjs florestal/ferramentas/*.test.mjs
```
```bash
node florestal/testes/vistoria.e2e.cjs
```
```bash
node florestal/testes/pendencias.e2e.cjs
```
```bash
node florestal/testes/risco.e2e.cjs
```
```bash
node florestal/testes/entrega.e2e.cjs
```
```bash
node florestal/testes/piloto.e2e.cjs
```
```bash
node florestal/testes/mapas.e2e.cjs
```
O segundo faz uma vistoria inteira num navegador, com servidor desligado e o navegador encerrado à força no meio.
