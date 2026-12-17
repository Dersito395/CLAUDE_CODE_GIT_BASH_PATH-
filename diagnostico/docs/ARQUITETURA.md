# Fire Command – Diagnóstico de Risco de Incêndio
## Arquitetura, modelo de dados e base de regras

> Documento técnico da Fase 1 (protótipo navegável, offline, com motor de regras e PDF).
> Base normativa: **Decreto Estadual nº 69.118/2024** e **Instruções Técnicas do CBPMESP** em vigor.
> Todos os valores normativos da base inicial estão marcados **A VALIDAR**.

---

## 1. Visão geral

```
┌──────────────────────── Tablet / celular (PWA, funciona offline) ────────────────────────┐
│                                                                                          │
│  Telas (js/app.js, painel.js, relatorio.js, admin.js)                                    │
│     1 Cliente → 2 Edificação → 3 Estrutura → 4 Cômodos → 5 Equipamentos → 6 Painel → 7 PDF│
│                │                                                                         │
│                ▼                                                                         │
│  Motor de regras (js/motor.js) ◄──── Base de regras (data/regras.json, editável)         │
│     classificar() → ocupação, altura, carga de incêndio, processo (PTS/PT/isento)        │
│     avaliar()     → EXISTENTE × EXIGIDO × RECOMENDADO, cores, nota 0–100, plano de ação  │
│                │                                                                         │
│                ▼                                                                         │
│  IndexedDB (js/db.js): diagnósticos, fotos comprimidas, configurações, base local        │
│  Service worker (sw.js): guarda o app, bibliotecas e a base de regras para uso offline   │
│  PDF no aparelho: jsPDF + AutoTable  •  Planta em PDF: pdf.js (1ª página vira imagem)    │
└──────────────────────────────────────┬───────────────────────────────────────────────────┘
                                       │ sincroniza quando há internet + login (js/sync.js)
                                       ▼
┌──────────────────────────────── Supabase (nuvem) ────────────────────────────────────────┐
│  Auth (login do técnico) • Postgres com RLS • Storage privado "fotos"                    │
│  tabelas: tecnicos, clientes, diagnosticos (jsonb), regras_base, regras_historico        │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

**Decisões principais**

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Tecnologia | HTML + CSS + JavaScript (módulos ES), sem etapa de build | Igual aos outros apps do repositório; publica no GitHub Pages; menos peças para quebrar em campo |
| Offline | Service worker + IndexedDB | O técnico trabalha em locais sem sinal; nada depende de internet para diagnosticar e gerar o PDF |
| Regras | Arquivo JSON separado + tela de administração + tabela `regras_base` na nuvem | Exigência do projeto: nenhuma regra normativa no código; o especialista edita e valida sem programador |
| PDF | jsPDF + AutoTable no aparelho | Funciona offline; texto vetorial (nítido e pesquisável); tabelas com cores de status |
| Planta em PDF | pdf.js incluído no app | Converte a 1ª página em imagem para receber os pinos, também offline |
| Nuvem | Supabase (Auth + Postgres + Storage) | Conta já existente; RLS garante que só técnicos ativos acessem os dados (LGPD) |
| Compartilhar | Menu nativo de compartilhamento (arquivo PDF) → WhatsApp; alternativa: baixa o PDF e abre `wa.me` | Link público exigiria publicar dados pessoais; o PDF vai direto ao cliente |

---

## 2. Estrutura de arquivos

| Arquivo | Papel |
| --- | --- |
| `index.html` | Casca do app |
| `css/app.css` | Visual (marca, cores de status fixas, botões grandes, modo apresentação) |
| `js/app.js` | Estado, rotas, salvamento automático, login/PIN, telas 1–5, início, comparação antes × depois |
| `js/painel.js` | Tela 6 – painel de conformidade e "Por quê?" |
| `js/relatorio.js` | Tela 7 – PDF do relatório, proposta comercial, WhatsApp |
| `js/admin.js` | Administração da base de regras, nuvem e backup |
| `js/motor.js` | Motor de regras (classificação, avaliação, nota, plano de ação, itens sugeridos) |
| `js/catalogo.js` | Catálogo de interface (cômodos, equipamentos, riscos, cores, dados da empresa) – **não normativo** |
| `js/db.js` | IndexedDB, compressão de fotos, leitura de planta em PDF |
| `js/sync.js` | Supabase: login e sincronização |
| `js/mapa.js` | Mapa da planta (pinos, arrastar, imagem para o PDF) |
| `js/icons.js` | Ícones vetoriais de cômodos, riscos, interface e ilustrações dos equipamentos |
| `js/exemplo.js` | Diagnóstico de demonstração (dados fictícios) |
| `data/regras.json` | **Base de regras normativas** (editável) |
| `sql/supabase.sql` | Esquema do banco, RLS e bucket de fotos |
| `sw.js`, `manifest.webmanifest` | PWA / offline |
| `lib/` | pdf.js 3.11, jsPDF 2.5, jsPDF-AutoTable 3.8, supabase-js 2.45 (cópias locais) |

---

## 3. Modelo de dados

### 3.1 Entidades

```
Técnico 1───* Diagnóstico *───1 Cliente
                  │  └── anteriorId → Diagnóstico (reavaliação: antes × depois)
                  ├── 1 Edificação (embutida)
                  │      └── riscos {glp, oleo, …} • planta (fotoId)
                  ├── * Cômodo
                  │      └── * Equipamento (item encontrado)
                  ├── verificações {regraId: sim/não}
                  ├── proposta {ativa, itens}
                  └── resumo {nota, nivel, contagem}   (calculado)
Regra (base de regras) ── usada pelo motor; não é copiada para o diagnóstico
Relatório ── gerado sob demanda (PDF) a partir do Diagnóstico + Regras
```

O diagnóstico é guardado como **um documento** (IndexedDB local e coluna `dados jsonb` na nuvem). Isso torna a sincronização offline simples (um registro por visita) e preserva exatamente o que o técnico viu. Colunas soltas na nuvem (`cliente_id`, `nota`, `nivel`, `ocupacao_id`, `data_visita`) servem para busca e relatórios gerenciais.

### 3.2 Diagnóstico (documento)

```jsonc
{
  "id": "lq3k2…",                 // gerado no aparelho
  "clienteId": "lq3k1…",          // agrupa o histórico do cliente
  "anteriorId": null,             // preenchido na reavaliação
  "criadoEm": "2026-12-17T14:00:00Z", "atualizadoEm": "…", "pendenteSync": true,
  "etapa": 6, "concluido": false,
  "cliente": { "nome": "", "telefone": "", "email": "", "endereco": "", "municipio": "",
               "consentimento": true, "consentimentoEm": "2026-12-17T14:01:00Z" },
  "visita": { "data": "2026-12-17", "tecnico": "Nome do técnico" },
  "edificacao": {
    "categoria": "residencial_uni | residencial_multi | comercial",
    "ocupacaoId": "restaurante",      // → regras.json › ocupacoes
    "area": 180, "pavimentos": 1, "altura": "", "lotacao": 60,
    "riscos": {
      "glp": { "ativo": true, "local": "area_externa", "botijoes": { "P13": 1, "P45": 1 } },
      "oleo": { "ativo": true, "local": "cozinha_industrial" }
    },
    "planta": { "fotoId": "f…", "nomeArquivo": "planta.pdf", "largura": 1800, "altura": 1200 }
  },
  "comodos": [{
    "id": "…", "tipo": "cozinha_industrial", "nome": "Cozinha", "area": 35, "obs": "",
    "fotos": ["f…"],                 // até 3
    "pino": { "x": 78, "y": 22 },    // % da planta
    "equipamentos": [{
      "id": "…", "tipo": "extintor_abc", "quantidade": 1, "capacidade": "4 kg",
      "validade": "2026-11-07", "inmetro": true, "altura": "1.5",
      "desobstruido": true, "sinalizado": false, "estado": "bom | regular | ruim",
      "fotoId": null, "pino": { "x": 78, "y": 30 }
    }]
  }],
  "verificacoes": { "SAI-001": false, "GLP-001": true },
  "proposta": { "ativa": false, "itens": [{ "chave": "…", "descricao": "…", "quantidade": 1, "preco": 150, "incluir": true }] },
  "resumo": { "nota": 63, "nivel": "Alto", "contagem": { "verde": 3, "vermelho": 17, "amarelo": 0, "azul": 2, "cinza": 4 } }
}
```

Fotos ficam em um depósito separado (`fotos` no IndexedDB; bucket privado `fotos` no Supabase) e são referenciadas por `fotoId`. Antes de guardar, são reduzidas para no máximo 1400 px (JPEG 78%).

### 3.3 Tabelas na nuvem (Supabase)

Ver `sql/supabase.sql`. Resumo:

| Tabela | Campos principais |
| --- | --- |
| `tecnicos` | `id` (= usuário do Auth), `nome`, `papel` (`tecnico`/`admin`), `ativo` |
| `clientes` | `id`, `nome`, `telefone`, `email`, `endereco`, `municipio`, `consentimento_lgpd_em` |
| `diagnosticos` | `id`, `cliente_id`, `anterior_id`, `tecnico_id`, `data_visita`, `categoria`, `ocupacao_id`, `nota`, `nivel`, `dados` (jsonb) |
| `regras_base` | `id = 'atual'`, `dados` (jsonb com a base inteira), `atualizado_por`, `atualizado_em` |
| `regras_historico` | cópia de cada versão publicada (auditoria) |

### 3.4 Regra (base de regras)

```jsonc
{
  "id": "EXT-005",
  "equipamento": "extintor",
  "titulo": "Extintor próximo aos botijões / central de GLP",
  "condicao": {
    "categorias": ["residencial_uni", "residencial_multi", "comercial"],
    "ocupacoes": ["restaurante"],        // opcional
    "areaMin": 0, "areaMax": 750,        // opcional (m²)
    "alturaMin": 0, "alturaMax": 12,     // opcional (m)
    "lotacaoMin": 50,                    // opcional
    "riscos": ["glp"],                   // aplica se QUALQUER um estiver presente
    "glpKgMin": 26.01,                   // opcional
    "temComodo": ["cozinha_industrial"], // opcional
    "escopo": "edificacao | comodo | comodo_risco | verificacao",
    "comodos": ["cozinha"]               // para escopo "comodo"
  },
  "exigencia": {
    "aceita": ["extintor_abc", "extintor_co2"],   // equipamentos que atendem
    "quantidadeMinima": 1,
    "minimoPorPavimento": 2, "excecaoAreaPavimentoMenorQue": 50, "quantidadeExcecao": 1,
    "areaPorUnidade": { "baixo": 500, "medio": 250, "alto": 150 },   // ou um número
    "distanciaMaxima": { "baixo": 25, "medio": 20, "alto": 15 },
    "capacidade": "20-B:C",
    "quantidadeIgualAoTotalDe": ["extintor_abc"],  // ex.: 1 placa por extintor
    "texto": "1 extintor classe B:C próximo ao GLP…",
    "sugestao": { "equipamento": "extintor_abc", "descricao": "Extintor ABC 6 kg (20-B:C)" },
    "pergunta": "…"                                // para escopo "verificacao"
  },
  "tipo": "OBRIGATORIA | RECOMENDADA",
  "referencia": "IT 21 e IT 28 – proteção de recipientes de GLP (itens a confirmar)",
  "prioridade": "imediato | curto | melhoria",
  "vidaEmRisco": true,
  "explicacao": "Texto em linguagem simples para o cliente",
  "status": "A VALIDAR | VALIDADA",
  "verificadoEm": null,
  "ativa": true
}
```

**Escopos**

| Escopo | Como o motor conta |
| --- | --- |
| `edificacao` | Soma os equipamentos aceitos de todos os cômodos e compara com o maior valor entre a quantidade mínima, o mínimo por pavimento e `área ÷ areaPorUnidade` (pela classe de risco) |
| `comodo` | Para cada cômodo do tipo listado: no mínimo `quantidadeMinima` ou `área do cômodo ÷ areaPorUnidade` |
| `comodo_risco` | No cômodo onde o risco está (GLP, quadro elétrico, recarga de baterias…) |
| `verificacao` | Pergunta Sim/Não ao técnico (rotas de fuga, GLP ventilado, quadro elétrico, SAVE…) |

Outras seções da base: `ocupacoes` (grupo/divisão e carga de incêndio), `classificacao` (faixas de risco, altura e processo PTS/PT/isento), `pesosNota`, `verificacoesItem` (vencido, sem Inmetro, obstruído, altura etc.) e `fontes`.

---

## 4. Lógica do motor

### 4.1 Cores (fixas no app e no PDF)

| Cor | Significado | Quando |
| --- | --- | --- |
| 🟢 Verde | Conforme | Quantidade atendida e itens sem problema; verificação respondida "Sim" |
| 🔴 Vermelho | Exigência normativa não atendida | Falta quantidade em regra OBRIGATÓRIA; item vencido, sem Inmetro, obstruído ou em estado ruim |
| 🟡 Amarelo | Existe, mas precisa de ajuste | Validade vencendo, manutenção, reposicionamento (altura), sem placa, placa que não brilha |
| 🔵 Azul | Recomendação preventiva | Falta em regra RECOMENDADA (ex.: detector em casa, extintor para lítio) |
| ⚪ Cinza | Não verificado | Pergunta de verificação ainda sem resposta |

**Casa unifamiliar**: toda regra vira RECOMENDADA e nada aparece em vermelho (problemas graves de itens viram amarelo). O app mostra o aviso de que não há licenciamento e nunca usa a palavra "obrigatório".

### 4.2 Nota de risco (0 a 100)

```
total  = Σ peso de cada regra avaliada + Σ peso de cada equipamento
falhas = Σ peso × severidade (das regras com falta / verificação "Não" e dos equipamentos com problema)
razão  = falhas ÷ total
nota   = 70 × razão + pontosDeRisco × (0,4 + 0,6 × razão)
         pontosDeRisco = soma dos riscos presentes (GLP 8, óleo 6, lítio 6, inflamáveis 8…), até 30
```

- Pesos: vida 3, obrigatória 2, recomendada 1, equipamento 1.
- Severidade: vermelho 1; exigência em casa (azul) 0,8; recomendação 0,4; amarelo 0,5.
- Itens conformes aumentam o total e assim **reduzem** a nota; riscos presentes **aumentam**.
- Faixas: 0–24 Baixo • 25–49 Moderado • 50–74 Alto • 75–100 Crítico.
- Todos os pesos ficam em `regras.json › pesosNota` (editáveis na Administração).

### 4.3 Plano de ação

- **Imediato**: regras com `vidaEmRisco` ou `prioridade: imediato` (rota de fuga, detector em quartos, extintor junto ao GLP/cozinha, sinalização de saída) e itens vencidos, sem Inmetro, obstruídos ou em estado ruim.
- **Curto prazo**: demais exigências e ajustes.
- **Melhoria preventiva**: recomendações de menor impacto.
- As ações são deduplicadas: um mesmo extintor vencido que conta em várias regras gera uma única ação.

### 4.4 Sugestão de extintor por classe de fogo

Classes por ambiente = classes do tipo de cômodo + riscos localizados nele (óleo → K, GLP/inflamáveis → B, quadro → C, baterias → lítio). Sugestão: A+B/C → ABC; só A → AP ou ABC; só C → CO₂; K → Classe K; lítio → extintor para lítio. Quantidade e capacidade vêm da regra cadastrada (área por unidade e distância máxima pela classe de risco).

---

## 5. LGPD

- Consentimento obrigatório na etapa 1 (com data e hora registradas).
- Dados ficam no aparelho, protegidos por PIN do técnico (ou login na nuvem).
- Na nuvem: RLS (só técnicos ativos), fotos em bucket **privado**, sem link público.
- Exclusão a pedido do cliente: botão "Excluir" apaga do aparelho e, na próxima sincronização, da nuvem.
- O relatório contém apenas os dados necessários ao diagnóstico.
- Backup gerado pela Administração contém dados pessoais: guardar em local seguro.

---

## 6. Configurar o Supabase

1. No projeto Supabase: **SQL Editor** → colar e rodar `sql/supabase.sql`.
2. **Authentication → Users**: criar o login de cada técnico (e-mail e senha).
3. Rodar, para cada técnico: `insert into public.tecnicos (id, nome, papel) select id, 'Nome', 'tecnico' from auth.users where email = '…';` (use `'admin'` para quem pode publicar a base de regras).
4. No app: **Administração → Nuvem** → informar a URL do projeto e a chave pública (`anon`) → Salvar → Entrar.
5. A sincronização roda ao entrar, ao voltar a internet e pelo botão "Sincronizar".

---

## 7. Como validar a base de regras

1. Administração → filtro **A validar**.
2. Para cada regra: abrir **Editar**, conferir com o texto oficial (item da IT, valores de área, distância, capacidade, altura, quantidade) e corrigir.
3. Tocar em **Validar**: registra a data e remove a marca "A VALIDAR" do painel e do relatório.
4. Conferir também as seções Ocupações, Classificação/processos, Pesos da nota e Verificações de equipamento.
5. **Exportar JSON** para guardar a versão validada e **Publicar** para todos os técnicos (nuvem).

---

## 8. Próximos passos (Fase 2)

- Preencher a base com os textos oficiais das ITs que o especialista vai enviar.
- Teste de campo com a conta Supabase real.
- Painel gerencial (diagnósticos por mês, município, nota média).
- Múltiplas páginas de planta e pinos por pavimento.
- Assinatura digital do técnico no PDF.
