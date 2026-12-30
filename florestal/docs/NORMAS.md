# Normas lidas na íntegra (30/12/2026)

Leitura feita nos PDFs enviados. "Lida" não significa "validada": a interpretação segue **A VALIDAR** pelo especialista. Os PDFs não ficam no repositório, que é público (uma das páginas do Diário Oficial traz CPF de terceiros).

## Resolução COMIF nº 3/2025: o que o imóvel precisa ter

| Inciso (art. 2º) | Medida | Pequena: até 4 MF | Média: 4 a 15 | Grande: mais de 15 |
| --- | --- | --- | --- | --- |
| I | Fogo só com autorização | Obrigatória | Obrigatória | Obrigatória |
| II | Comunicação e alerta | Obrigatória | Obrigatória | Obrigatória |
| III | Treinamento e responsável definido | Obrigatória | Obrigatória | Obrigatória |
| IV | Aceiros e fragmentação do combustível | Só em área de risco | Obrigatória | Obrigatória |
| V | Quantidade mínima de equipamentos | Só em área de risco | Obrigatória | Obrigatória |
| VI | Adesão a monitoramento e alerta | Só em área de risco | Obrigatória | Obrigatória |
| VII | Veículo com água | – | – | Obrigatória |
| VIII | PMIF ou PPCIF | ver abaixo | ver abaixo | Desejada, ver abaixo |
| IX | Vigilância das áreas críticas | – | – | Obrigatória |
| X | Cumprir recomendações dos processos | – | – | Obrigatória |
| XI | Educação e sensibilização | – | – | Obrigatória |
| XII | Apoio quando solicitado | – | – | Obrigatória |
| XIII | Manutenção de máquinas | – | – | Obrigatória |
| XIV | **Medidas conforme mapa de risco** | – | – | Obrigatória |
| XV | Aeronave | – | – | Desejada |
| XVI | Reservatório e bomba | – | – | Desejada |

"Área de risco" é a definida pelo órgão ambiental. Para todos os portes: avisar vizinhos (art. 8º), equipe própria ou acordo (art. 10) e EPI completo (art. 11).

- **Prazo:** 2 anos da publicação, ou seja, **01/09/2027** (art. 3º).
- **Descumprimento:** notificação prévia e 30 dias para corrigir (art. 3º, § 1º).
- **Atenuante:** cumprir as medidas atenua penalidades, **desde que comprovadas e previstas em PMIF ou PPCIF aprovado** (art. 3º, § 2º). Laudo sozinho não basta.
- **Quando o plano é necessário** (dúvida resolvida): para grandes, o inciso VIII é "desejado"; mas o art. 6º exige plano, em **qualquer porte**, se o imóvel foi afetado por incêndio, está em área prioritária ou usa fogo na prevenção.
- **A norma não fixa** largura de aceiro nem quantidade de equipamentos: remete aos planos e às peculiaridades locais (art. 13). O app nunca dirá "a COMIF exige X metros".

## Resolução COMIF nº 2/2025: planos e deveres do proprietário
- **PMIF** (art. 3º): área georreferenciada, diagnóstico e áreas de maior risco, responsabilidades, educação, preparação, monitoramento e comunicação, manejo do combustível. Revisão a cada 4 anos. Plano privado vai ao órgão ambiental para aprovação.
- **PPCIF** (art. 5º): operativo e anual, com recursos, cronograma, áreas de intervenção, estratégias e registro de ocorrências.
- Prevenção que não usa fogo pode começar antes da aprovação do PMIF (art. 4º).
- O proprietário deve **comprovar que comunicou imediatamente** o incêndio (art. 32, VI). Provas de prevenção contam na análise de omissão (art. 32, § 1º). Apoio permanente a brigadas pode excluir responsabilidade administrativa (§ 3º).

## Portaria CFA nº 16/2017: cana, incêndio de autoria desconhecida
Quatorze critérios com pontos. **Soma abaixo de 16 estabelece nexo causal por omissão** (art. 4º).

| Aceiro de cana | Largura → pontos (bem mantido) | Mal mantido |
| --- | --- | --- |
| Área protegida (I) | < 6 m: 1 · 6 a < 10 m: 3 · ≥ 10 m: 5 | −2; 0 se ≥ 10 m |
| Estrada e rodovia (II) | < 3 m: 1 · 3 a 7 m: 3 · ≥ 7 m: 5 | −2; 0 se ≥ 7 m |
| Área residencial ou industrial (XI) | < 15 m: 0 · > 15 m: 3 | −2 |
| Divisa (XII) | até 3 m: 1 · > 15 m: 4 | 0 |
| Carreador (XIII) | ≥ 3 m: 3 | 0 |

Demais: combate (−1 a 5), obstáculos (−2 a 2), recorrência (−2 a 0), umidade (0 ou 1), plano de prevenção (0 a 2), apoio mútuo (0 a 3), origem (−1 a 3), altura da cana (0 ou 3), Protocolo Etanol Mais Verde (0 ou 1).

**Conclusões práticas**
- Máximo garantido **antes** do fogo: 28 pontos. Se o canavial não encosta em área protegida, estrada ou bairro, o máximo cai para **15, abaixo do mínimo**. Portanto, **provar o combate** (fotos, rastreamento, testemunhas) é decisivo. O app terá um registro rápido de ocorrência.
- Área protegida atingida é autuada se o aceiro tiver menos de 6 m ou estiver mal mantido, **mesmo com soma suficiente**.
- Plano, mapa de pontos críticos e PAM precisam ser entregues ao policiamento ambiental **antes** da Operação Corta-Fogo.
- Lacunas do texto (divisa entre 3 e 15 m, por exemplo) estão em `data/cana-cfa16.json`; o app usa o valor mais conservador e avisa.

## Resolução SEMIL nº 21/2024
Autuação por uso de fogo em área agropastoril exige demonstrar **dolo ou culpa e nexo causal**. A culpa por omissão se demonstra pela falta ou insuficiência de: aceiros, monitoramento, controle da umidade do ar, plano de auxílio mútuo e combate com brigadistas treinados. Prevê nova portaria com os parâmetros. **A confirmar:** se ela saiu ou se a CFA 16/2017 continua em uso.

## Módulos fiscais
645 municípios de SP em `data/modulos-fiscais.json`.

| Município | Módulo (ha) | Pequena até | Grande acima de |
| --- | --- | --- | --- |
| Bauru | 12 | 48 ha | 180 ha |
| Marília, Garça | 14 | 56 ha | 210 ha |
| Assis, Tupã, Ourinhos | 20 | 80 ha | 300 ha |
| Lins | 22 | 88 ha | 330 ha |

A tabela tem fonte de 2001: conferir com o INCRA.

## IT 21/2025: extintores
Vale para edificações, não para vegetação. **Não é a IT 17**, que ainda falta. O app estrutural já usa a edição 2026 da IT 21.
