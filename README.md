# Painel de Campo — Registro de Campanha

App de registro rápido de atividades de campanha, com painel de acompanhamento.
Funciona offline e guarda os dados no próprio navegador (`localStorage`).

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `index.html` | O app inteiro — HTML, CSS e JS, sem dependências |
| `manifest.webmanifest` | Metadados de PWA (nome, ícone, cores) |
| `sw.js` | Service worker: guarda o app em cache para abrir offline |
| `icon.svg` | Ícone do app |

## Como usar

**Uso simples:** abra o `index.html` direto no navegador. Tudo funciona, menos
a instalação como app (que exige um servidor).

**Instalar no celular:** publique a pasta em qualquer hospedagem estática
(GitHub Pages, Netlify, Vercel) e acesse pelo celular. O navegador vai oferecer
"Adicionar à tela inicial" — a partir daí o app abre em tela cheia e funciona
sem internet.

Para testar localmente com o service worker ativo:

```bash
npx http-server -p 8080 .
# abra http://localhost:8080
```

## Funcionalidades

**Registro** — seis tipos de atividade (apoiadores, reuniões, financeiro, redes
sociais, votos convertidos e panfletagem), com validação de campos obrigatórios
e de números negativos. Reuniões e panfletagem aceitam foto como evidência de
campo (a imagem é reduzida para 900px antes de ser guardada).

**Gestão dos registros** — busca por qualquer campo, paginação, edição e
exclusão com opção de desfazer.

**Painel** — totais e gráficos filtráveis por período (7, 30, 90 dias ou tudo),
incluindo saldo financeiro acumulado e custo por voto.

**Dados** — exportação e importação de backup em JSON, exportação em CSV (por
tipo ou completo), relatório em PDF, medidor de espaço usado e data da eleição
configurável para o contador regressivo.

## Sobre os dados

Os registros ficam **apenas no navegador do aparelho**. Limpar o cache, trocar
de celular ou reinstalar o navegador apaga tudo. Por isso o app avisa quando o
último backup tem mais de 7 dias — exporte o JSON com regularidade.

O limite prático do `localStorage` é de cerca de 5 MB. A aba **Dados** mostra
quanto já foi usado; as fotos são o que mais ocupa espaço.

---

# Fire Command — Biosite (`firecommand/`)

Página de links (biosite) da Fire Command, pensada para abrir no celular a partir
da placa NFC.

| Botão | Ação |
| --- | --- |
| Salvar contato | Baixa `contato.vcf` — (14) 99861-9590, e-mail, Instagram e logo |
| Pix | Abre painel com a chave (18) 99819-9298 e botão "Copiar chave" |
| Instagram | https://www.instagram.com/firecommand_br/ |
| E-mail | `mailto:firecommandbr@gmail.com` |

Publicação: a pasta é estática (HTML + imagens). Com GitHub Pages ativo, o
endereço fica `https://<usuario>.github.io/<repo>/firecommand/` — grave essa URL
na tag NFC (registro do tipo URL/URI).

---

# Zag Modas — Biosite (`zagmodas/`)

O biosite da Zag Modas mudou para **https://zagmodas.github.io** (repositório
`zagmodas/zagmodas`). A pasta `zagmodas/` daqui só redireciona para lá:

- `index.html` leva quem abrir o endereço antigo (ou a placa NFC antiga) para o novo;
- `sw.js` substitui o service worker antigo nos celulares que instalaram o app:
  apaga o cache, se remove e abre o endereço novo.

---

# Fire Command — Diagnóstico de Risco de Incêndio (`diagnostico/`)

App de campo (PWA offline) para diagnóstico de risco de incêndio em edificações residenciais e comerciais,
com motor de regras normativas editável (Decreto SP 69.118/2024 e ITs do CBPMESP — base inicial **A VALIDAR**),
painel de conformidade colorido, relatório em PDF e envio pelo WhatsApp.

Endereço com GitHub Pages: `https://<usuario>.github.io/<repo>/diagnostico/`. Detalhes em
`diagnostico/README.md` e `diagnostico/docs/ARQUITETURA.md`.

---

# Fire Command Florestal (`florestal/`)

Em planejamento (Fase 0). `florestal/PROMPT-MESTRE.md` traz o prompt para construir a plataforma de diagnóstico e prevenção de
incêndios florestais em imóveis rurais, com fases, metodologia, fontes e pendências de validação.

Documentos da Fase 0 em `florestal/docs/`: `METODOLOGIA.md`, `NORMAS.md`, `FONTES.md`, `ARQUITETURA.md` e `DECISOES.md`.
