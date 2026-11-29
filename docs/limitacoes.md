# Limitações e evolução

| Área | Disponível | Pendente |
| --- | --- | --- |
| Gestão pessoal | Carteira com histórico, cartões, clubes, metas e auditoria persistentes | Transferência de origem e destino em uma única transação, importação e sincronização autorizada |
| Planejamento | Projeção linear, custo por cartão e clube, comparação manual de cotações | Integração de passagens, busca de assentos, sazonalidade e planejamento familiar |
| Radar | Revisão manual, evidência textual, regulamento, deduplicação exata, versionamento e validade calculada no servidor | RSS, normalização de publicações, evidências por campo, associação reversível de múltiplas fontes e deduplicação aproximada |
| Inteligência | Recomendação determinística com critérios visíveis, compatibilidade por programa e alertas internos | Market Score, Personal Score quantitativo, Confidence Score, agente com API opcional e orçamentos de uso |
| Operação | Conta e sessão, controle de papel, recuperação assistida, painel administrativo | Verificação de e-mail, recuperação por entrega automática, consentimento familiar, cobrança e governança de dados |
| Automação | Migração e operação manual | Ingestão agendada, ETag, Last-Modified, backoff, logs de coleta e controles de custo |
| Interface | Componentes responsivos, navegação, tema claro e escuro, página comercial e demonstração | Verificação visual em navegador desktop e móvel neste ambiente |

O radar começa vazio. As fontes originais não foram acessadas nesta entrega, as condições anteriores foram registradas como referências para revisão e nenhuma coleta foi ativada. A versão não faz requisições de saída a URLs registradas. A política de SSRF deve ser implementada e testada antes de ligar qualquer coletor.

## Custos potenciais

- **Execução local.** Sem dependências tarifadas de software, banco ou APIs. O custo é o da máquina e do armazenamento disponíveis.
- **Instalação online.** Uma instância Node, armazenamento persistente, backups e domínio são os itens principais. Como faixa de planejamento, reserve R$ 30 a R$ 100 por mês para hospedagem inicial, mais domínio e backups conforme o fornecedor. Estimativa ilustrativa, sem cotação.
- **Integrações.** IA, e-mail transacional, monitoramento, consultas a passagens ou APIs oficiais podem cobrar por chamada, volume ou plano. Defina limites e valide termos e custos antes de ativar.
- **Monetização futura.** Free, Pro a R$ 24,90 e Família a R$ 39,90 são hipóteses de produto. Cobrança, pagamentos e limites de plano continuam pendentes.

## Próximas etapas

1. Validar a aplicação com HTTP e HTTPS, percorrer cadastro e lançamentos em desktop e celular e testar backups e recuperação.
2. Obter autorização documentada para cada fonte, detalhando metadados, finalidade comercial, retenção e uso com IA. Implementar coleta com lista de destinos aprovados, revalidação de redirects e restrições de rede.
3. Adicionar evidências por campo, deduplicação de publicações e filas de associação revisáveis. Automatizar uma janela diária somente depois de medir custo, segurança e qualidade da coleta.
4. Medir cobertura e qualidade do histórico antes de calibrar scores. Evoluir para integrações oficiais, consentimento familiar e planos em fases posteriores.
