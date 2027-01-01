# Metodologia de risco (proposta para aprovação)

> **Situação:** proposta. Os pesos são opinião técnica inicial, não vêm de norma nem de calibração em campo. Ficam em `data/risco.json`, sem nada fixo em código. Números deste documento conferidos por `ferramentas/calculo-referencia.mjs` (10 testes).

## 1. Ideia central
A fazenda é dividida em **talhões** (áreas homogêneas) e **trechos de divisa**. Cada talhão recebe três notas de 0 a 100, sempre visíveis separadamente:

| Nota | Pergunta |
| --- | --- |
| **I**, ignição | Qual a chance de o fogo começar ou entrar aqui? |
| **P**, propagação | Se começar, com que força se espalha? |
| **C**, consequência | O que se perde? |
| **R**, resposta (à parte) | O que existe hoje funciona? |

Faixas: 0–24 Baixo · 25–49 Moderado · 50–74 Alto · 75–100 Crítico (as mesmas do app estrutural).

## 2. Cálculo

**Ignição** = 100 × [1 − Π(1 − força × controle)] × receptividade.
Fontes se acumulam sem passar de 100, e uma fonte forte não é diluída por fracas. A pressão da divisa entra como mais uma fonte.

**Propagação** = 100 × (0,5 carga + 0,3 altura + 0,2 continuidade vertical) × continuidade horizontal × secura × declive × vento, com teto em 100. Sem combustível, o vento não cria risco.

**Aceiro** = eficácia pela relação entre a **menor** largura e a altura do combustível × limpeza × continuidade. Teto de 80%, porque fagulhas pulam aceiros. A eficácia não substitui a largura exigida em norma, que é verificada à parte.

**Trecho de divisa**, nos dois sentidos: pressão = ignição do lado de origem × propagação × (1 − eficácia do aceiro).

**Consequência** = maior bem (valor × exposição) + 10% da soma dos demais.

**Resposta** = recursos testados (30) + água (25) + pessoas treinadas (25) + tempo (20). Equipamento sem teste aprovado vale zero.

## 3. Combinação por matriz

**Perigo** (linha: ignição; coluna: propagação)

| I \ P | Baixo | Moderado | Alto | Crítico |
| --- | --- | --- | --- | --- |
| **Baixo** | Baixo | Baixo | Moderado | Alto |
| **Moderado** | Baixo | Moderado | Alto | Alto |
| **Alto** | Moderado | Alto | Alto | Crítico |
| **Crítico** | Moderado | Alto | Crítico | Crítico |

**Risco** (linha: perigo; coluna: consequência)

| Perigo \ C | Baixo | Moderado | Alto | Crítico |
| --- | --- | --- | --- | --- |
| **Baixo** | Baixo | Baixo | Moderado | Moderado |
| **Moderado** | Baixo | Moderado | Alto | Alto |
| **Alto** | Moderado | Alto | Alto | Crítico |
| **Crítico** | Moderado | Alto | Crítico | Crítico |

Resposta de 70 ou mais reduz **um** nível, nunca de "Crítico" nem com gatilho ativo.

## 4. Gatilhos (a média não esconde)

| | Situação | Nível mínimo |
| --- | --- | --- |
| G1 | Pessoas sem segunda saída junto a combustível contínuo | Crítico |
| G2 | Combustível, GLP ou defensivo sem faixa limpa | Alto |
| G3 | Combustível alto e contínuo nos dois lados da divisa, sem barreira eficaz | Alto |
| G4 | Vizinho com propagação crítica, mesmo havendo aceiro | Moderado |

O G4 nasceu do exemplo abaixo: sem ele, o plano de ação levava o talhão a "Baixo" em plena seca, com um vizinho crítico do outro lado da cerca.

## 5. Exemplo completo, pior período da seca
Pasto alto, declive de 10 a 20%, exposto ao vento, com galpão de máquinas, cerca e uma APP. Do outro lado da divisa, vegetação mais alta e uma rodovia. Aceiro de 3 m, parcialmente limpo e com falhas. *Situação fictícia.*

**Trecho de divisa (fogo que entra)**
1. Ignição no vizinho: rodovia 0,45 e histórico 0,35 → 1 − (0,55 × 0,65) = **64,3**
2. Propagação no vizinho: (0,5×0,85 + 0,3×0,9 + 0,2×0,5) = 0,795 × 1,15 × 1,2 = 1,097 → teto **100**
3. Aceiro: 3 m ÷ 1,5 m = 2 → 0,35 × 0,5 (limpeza) × 0,6 (falhas) = **10,5% de eficácia**
4. Pressão: 0,643 × 100 × 0,895 = **57,5**. No sentido contrário, o fogo que sai: 30,5

**Talhão**
1. Fonte "divisa": 0,6 × 0,575 = 0,345
2. **I** = 1 − (0,85 rede elétrica × 0,70 máquinas × 0,655 divisa) = **61,0, Alto**
3. **P** = (0,5×0,6 + 0,3×0,7 + 0,2×0,5) = 0,61 × 1,15 × 1,2 = **84,2, Crítico**
4. **C** = APP 60 + 10% × (galpão 45,5 + cerca 30) = **67,6, Alto**
5. **R** = 0 (equipamento não ligou) + 12,5 + 0 + 10 = **22,5**
6. Perigo: Alto × Crítico = Crítico. Risco: Crítico × Alto = **CRÍTICO**, com G3 e G4 ativos

**Três cenários**

| | I | P | C | R | Pressão da divisa | Nível |
| --- | --- | --- | --- | --- | --- | --- |
| Hoje (transição) | 28,4 | 42,1 | 67,6 | 22,5 | 18,9 | **Alto** (G3) |
| Pior da seca | 61,0 | 84,2 | 67,6 | 22,5 | 57,5 | **Crítico** |
| Pior da seca, depois do plano | 22,3 | 43,5 | 44,1 | 90,0 | 12,8 | **Moderado** (G4) |

O plano do exemplo: rebaixar o pasto, alargar o aceiro para 10 m limpos e contínuos, cuidar da rede e das máquinas, limpar ao redor do galpão, testar equipamentos e treinar pessoas. Para sair de "Moderado", é preciso agir **com o vizinho**.

## 6. Dado ausente e confiança
- Falta de qualquer campo do cálculo → **"Não verificado"**, em cinza. Nunca "Baixo".
- "Não existe aceiro" (vistoriado) é diferente de "aceiro não verificado".
- Confiança (0–100%) = completude (60) + idade da visita (20: até 30 dias, cheio; até 90, metade) + evidência (20: registros com GPS ou foto). Abaixo de 70%, ou com área não verificada, fica **preliminar**.

### Como o app aplica (Fase 2)
- O cálculo roda duas vezes, com o que falta no **melhor** e no **pior** caso. Se o nível muda, o talhão sai "Não verificado", com a faixa possível ("entre Moderado e Crítico"). Se não muda, mostra o nível e o que falta. Sem os dados do **próprio talhão**, nunca fecha nível.
- **Ligação no mapa:** trecho de divisa a até 60 m do talhão e bem a até 200 m. Cada talhão usa a própria vegetação do lado de dentro, porque um trecho pode passar por vários.
- **Vizinho sem vegetação** (estrada, rio): a faísca cai direto na borda, reduzida pelo aceiro. Sem essa regra, a rodovia sumiria do cálculo.
- **Pior da seca:** vegetação "muito seca" (mata e várzea, "seca"), com altura e quantidade vistas na visita. Ainda não simula o crescimento da cultura até lá.
- **A própria vegetação** conta como bem que se perde.
- **Resposta sem informação vale zero.**
- Parâmetros em `risco.json › campo`, todos **A VALIDAR**.

### Plano de ação e cenário "depois" (Fase 3)
- Cada ação muda respostas da vistoria numa cópia, e o motor recalcula. A vistoria original não é alterada.
- O efeito do vizinho **não** é somado, porque não depende do cliente. Dado que falta continua faltando depois do plano.
- **Ordem:** prioridade, proteção à vida (segunda saída primeiro), exigência legal e redução do risco. Quando todas as ações com efeito têm preço, ordena pela redução por real.
- **Aceiro de referência:** 6 vezes a altura do combustível, entre 6 e 15 m. Com erosão ou terreno inclinado, indica roçada sem raspar o solo. É recomendação do modelo, **A VALIDAR**, e não exigência legal.
- Medidas, alvos e pacotes de equipamento ficam em `data/plano.json`.

## 7. Nível da fazenda
Mostrar sempre juntos: o pior talhão com pessoas, o pior talhão em geral e a distribuição por área. Nunca só a média.

## 8. Perigo diário
**Mudança em relação ao prompt:** começar pelo **risco de fogo do INPE**, que foi testado, tem célula de ~1 km e previsão. A FMA+ fica para depois, porque o artigo original não abriu e a calibração publicada é do Paraná.

## 9. O que o método não faz
Não prevê hora de chegada nem velocidade do fogo, não substitui avaliação profissional e ainda não foi comparado a incêndios reais. No piloto, comparar com o histórico das fazendas e com a opinião independente de um especialista.

## 10. Propriedades testadas
Melhorar uma medida nunca aumentou o risco em 20 mil combinações aleatórias. Também testados: dado ausente, saída única, equipamento reprovado, cana colhida × madura e limites de porte (3,9 / 4 / 4,1 / 15 / 15,1 módulos).

```bash
node --test florestal/ferramentas/calculo-referencia.test.mjs florestal/ferramentas/cana-cfa16.test.mjs
```
