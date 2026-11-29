# Metodologia

## Carteira e painel

- Saldo por programa é a soma dos pontos assinados até a data atual. O saldo inicial é um ajuste de crédito.
- Patrimônio é `soma(saldo × valor de referência por milheiro ÷ 1.000)`. A referência é definida pelo usuário. O gráfico reavalia saldos de fechamento ou do mês em curso pelas referências atuais.
- Créditos com vencimento mais próximo são consumidos primeiro no cálculo de vencimentos. O alerta cobre os próximos 30 dias. A expiração confirmada deve ser lançada como débito.
- Acúmulo mensal soma créditos de acúmulo, compras, transferências recebidas e bônus. Considere que transferências entre programas podem aparecer nesse total. Pontos utilizados representam resgates do mês. Economia representa o valor informado pelo usuário em cada resgate.
- A próxima ação prioriza a conta com maior saldo prestes a expirar. Em seguida usa o déficit da meta, o cadastro inicial e a manutenção das referências.

## Cartão, clube e meta

| Métrica | Fórmula |
| --- | --- |
| Pontos mensais no cartão | Gasto mensal em BRL × taxa de acúmulo. Para regra em USD, dividir pelo câmbio BRL/USD informado. |
| Pontos anuais e valor anual | Pontos mensais × 12. Valor anual = pontos anuais × referência ÷ 1.000. |
| Retorno líquido do cartão | 100 × (valor anual − anuidade) ÷ gasto anual. Gasto nulo ou referência ausente deixam o retorno indisponível. |
| Custo anual do clube | Mensalidade × 12. |
| Custo do milheiro do clube | 1.000 × mensalidade ÷ pontos mensais. |
| Benefício anual do clube | 12 × (pontos mensais × referência ÷ 1.000 − mensalidade). |
| Prazo da meta | Dias restantes no fuso de São Paulo, arredondados para cima em meses médios de 365,25 ÷ 12 dias. |
| Déficit e meta mensal | Máximo entre zero e meta menos saldo. Meta mensal = déficit ÷ meses restantes, arredondado para cima. |
| Projeção | Saldo inicial + acúmulo informado × meses restantes. |

O cálculo de meta usa o prazo desejado como limite de planejamento. Para emitir antes da data da viagem, cadastre a data limite de emissão. Probabilidade de conclusão e disponibilidade de voo dependem de dados que a primeira versão ainda não coleta.

## Calculadoras

| Calculadora | Fórmula |
| --- | --- |
| Custo por milheiro | Custo total × 1.000 ÷ pontos |
| Transferência bonificada | Pontos transferidos × (1 + bônus ÷ 100), truncado para pontos inteiros |
| Compra de milhas | Milhas × preço por milheiro ÷ 1.000 |
| Compra de pontos com desconto | Preço original × (1 − desconto ÷ 100) |
| Compras bonificadas | Pontos = valor da compra × multiplicador, truncado. Valor estimado dos pontos = pontos × referência ÷ 1.000. Custo efetivo = compra − cashback − valor estimado dos pontos. |
| Cashback | Valor da compra × percentual ÷ 100 |
| Acúmulo por cartão | Gasto médio × taxa ÷ câmbio. Para acúmulo por real, use câmbio igual a 1. |
| Dinheiro ou milhas | Economia = preço em dinheiro − taxas − custo de aquisição das milhas |
| Valor patrimonial | Pontos × valor do milheiro ÷ 1.000 |
| Custo de clube | Mensalidade × 1.000 ÷ pontos por mês |
| Projeção de acúmulo | Saldo atual + meses × acúmulo mensal |

Valores em pontos são estimativas patrimoniais. Cashback segue as condições da oferta informada. Percentuais de desconto e cashback devem ficar entre 0 e 100. Divisões com denominador zero ficam indisponíveis.

## Radar

O classificador identifica máximos de bônus e desconto, pontos por real, milhas mínimas em expressões “a partir de” e menções relativas de prazo. O retorno usa valores nulos para ausências. A expressão relativa exige verificação manual de data. A aprovação exige documento oficial e evidência registrados pelo operador. O dia final é inclusivo.

Presume-se que campanhas cadastradas manualmente com campos essenciais equivalentes são duplicadas quando compartilham categoria, programa, regulamento ou título, período, condições e benefício normalizados. Condições ou benefícios divergentes preservam registros distintos para revisão. A deduplicação de publicações RSS e a resolução de correspondências aproximadas ainda dependem do coletor.
