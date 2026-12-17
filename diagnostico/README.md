# Fire Command – Diagnóstico de Risco de Incêndio

App de campo (PWA, funciona offline) para o técnico da Fire Command fazer o diagnóstico de risco de incêndio
de edificações residenciais e comerciais junto ao cliente, comparar **existente × exigido pela norma × recomendado**
e gerar o relatório em PDF.

Base normativa: Decreto Estadual nº 69.118/2024 e Instruções Técnicas do CBPMESP.
**A base de regras inicial está marcada "A VALIDAR"**: confira cada regra em *Administração* antes de usar com clientes.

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
