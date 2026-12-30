# Arquitetura, dados e telas (proposta)

## 1. O que se aproveita de `diagnostico/`

| Peça | Decisão |
| --- | --- |
| `ui.js` (modais, seletores, medidor, avisos) | **Copiar** quase igual |
| `db.js` (IndexedDB, compressão de fotos) | **Adaptar**: gravar fotos como Blob, não texto base64 (cerca de 1/3 menor), e guardar geometrias |
| `relatorio.js` (`pdfUtil`, capa, tabelas, WhatsApp) | **Adaptar**: aproveitar o utilitário, escrever seções novas |
| `admin.js` (editor de regras) | **Adaptar** ao novo formato |
| `sync.js` | **Reescrever o núcleo** (ver abaixo) |
| `motor.js`, `licenciamento.js`, `calccarga.js` | **Não usar**: lógica de edificações |
| `mapa.js` | **Não usar**: pinos em % sobre planta, sem coordenadas |
| Marca, cores de status, estrutura JSON de regras, bibliotecas de PDF e Supabase | **Manter** |

### Problemas encontrados no código atual
Não alterei nada; os dois primeiros afetam o app em uso e merecem correção à parte.

1. **`sw.js` da raiz apaga o cache dos outros apps.** Ao ativar, remove todo cache diferente do seu (`caches.keys()` vale para o site inteiro). Se alguém abrir o Painel de Campo no mesmo aparelho, o `diagnostico/` pode perder o modo offline até abrir de novo com internet. O florestal guardará mapas no IndexedDB, não no cache.
2. **`sync.js` pode perder exclusões.** Se a exclusão na nuvem falhar, o erro é ignorado e a fila é limpa: o diagnóstico excluído pode voltar.
3. **`sync.js` não detecta conflito.** O aparelho com alteração pendente sobrescreve a nuvem sem avisar. Numa fazenda com dois técnicos, isso perderia trabalho.
4. **Permissões:** todo técnico ativo vê todos os clientes, e não há perfil de proprietário. Precisa mudar antes de dar acesso ao cliente.

## 2. Modelo de dados

```
Organização ─* Usuário (admin | técnico | proprietário)
     └─* Imóvel (perímetro, município, área, módulo fiscal, CAR)
           ├─* Pessoa / treinamento      ├─* Ocorrência
           └─* Diagnóstico (data, técnico, anteriorId, confiança)
                 ├─* Talhão (polígono, vegetação por cenário, fontes)
                 ├─* Trecho de divisa (linha, dentro, vizinho, aceiro)
                 ├─* Ponto (GPS + precisão, foto, azimute, nota)
                 ├─* Bem exposto   ├─* Recurso (testado?)   ├─* Água   ├─* Rota
                 ├─* Achado ─* Ação (prazo, custo, responsável, antes/depois)
                 └─* Consulta externa (fonte, data, valor bruto)
```

- Cada item tem `id` gerado no aparelho, `versao`, `atualizadoEm`, `autor` e `origem` (campo, drone, satélite, relato). A sincronização é **por item**: técnicos diferentes não se sobrescrevem, e conflito no mesmo item é mostrado.
- Geometrias em GeoJSON (WGS 84); comprimento e área geodésicos.
- "Não verificado" = `null`; "verificado, não existe" = valor explícito.
- Nuvem: tabelas novas com prefixo `fl_`, `org_id` e RLS por organização e imóvel. PostGIS só se surgir consulta espacial no servidor.

## 3. Mapa offline

- **Leaflet**: 148 KB (42 KB compactado), contra cerca de 1,5 MB do MapLibre (arquivo principal + worker, sem compactar). Para polígonos, linhas e imagens, basta. Falta medir em um Android real na Fase 1.
- **Fundo:** Sentinel-2 recortado por fazenda, com licença que permite guardar. Uma área de 10 × 10 km tem 1 milhão de pixels, leve para o celular. Limite: 10 m não mostra porteira nem aceiro estreito.
- **Detalhe:** ortofoto do drone. 100 ha a 5 cm são 400 milhões de pixels; a 20 cm, 25 milhões. Reduzir e dividir em blocos fora do app.
- **GPS do celular** erra alguns metros: largura de aceiro é medida com trena ou no drone, nunca pela diferença entre dois pontos.
- **Limite do PWA:** a trilha GPS tende a parar com a tela bloqueada. O app manterá a tela acesa e avisará quando houver falha. Se atrapalhar no piloto, avaliar aplicativo nativo.

## 4. Telas

```
INÍCIO              MAPA DA FAZENDA            NOVO TRECHO (1 pergunta por vez)
┌───────────────┐   ┌────────────────────┐    ┌────────────────────────┐
│ Faz. Exemplo  │   │ ⚪offline  GPS ±4 m│    │ Do lado do VIZINHO:    │
│ 62% vistoriada│   │   ▒▒ talhão 3      │    │ [Pasto][Cana][Mata]    │
│ [Continuar]   │ → │ ━━ trecho verificado│ → │ [Abandonado][Outro]    │
│ + Nova fazenda│   │ ┅┅ falta verificar │    │ [Não deu para ver]     │
│ 3 p/ enviar   │   │ [Ponto][Trecho][📷]│    │        Voltar  Próxima │
└───────────────┘   └────────────────────┘    └────────────────────────┘

RESULTADO                               PLANO
┌──────────────────────────────┐       ┌──────────────────────────────┐
│ Hoje ALTO  Seca CRÍTICO      │       │ 1 IMEDIATO  Limpar tanque    │
│ Depois do plano MODERADO     │       │ 2 ATÉ MAIO  Aceiro, 840 m    │
│ I ▮▮▮  P ▮▮▮▮  C ▮▮▮  R ▮    │       │   Crítico → Alto · R$ faixa  │
│ [Por quê?]  Confiança 82%    │       │ [Feito + foto] [Responsável] │
└──────────────────────────────┘       └──────────────────────────────┘
```

Fluxo: Imóvel → Mapa e talhões → Volta no perímetro → Bens, recursos, água e rotas → Pendências → Resultado → Plano → PDF.
