# Publicação privada do MileRadar

A beta usa o código Node.js existente, uma única instância e o SQLite em volume persistente. Os cadastros exigem um convite individual e confirmação do e-mail. A autenticação continua no servidor MileRadar e o Resend entrega as mensagens. Este documento descreve a configuração pendente. Nenhum recurso externo foi provisionado.

## Hospedagem e custos verificados em 29/11/2026

| Opção | Avaliação |
| --- | --- |
| Render Starter | Recomendação. US$ 7/mês pelo serviço e US$ 0,25/mês por 1 GB de disco. Base de US$ 7,25/mês, antes de câmbio, impostos e excedentes. Domínio e TLS integrados dentro da franquia do workspace. Volumes restringem o serviço a uma instância. |
| Railway | Hobby de US$ 5/mês com crédito de uso e excedentes medidos. O plano gratuito lista volume de até 0,5 GB e tem franquia de consumo limitada. Exige medir consumo para prever custo mensal do serviço. |
| Vercel | Hobby gratuito e Pro a partir de US$ 20/mês. O armazenamento da função é efêmero. O backend exigiria armazenamento externo e adaptação de execução para preservar o banco. |
| Cloudflare Workers com D1 | Há camada gratuita com limites diários de leitura e escrita. Exigiria adaptar acesso a dados para D1 e execução do backend. |
| Supabase | PostgreSQL gerenciado, Auth e RLS. O plano gratuito tem limites e o Pro parte de US$ 25/mês. A entrega de e-mail padrão de Auth é limitada, e a beta com destinatários externos exige configurar o provedor apropriado. O Node atual ainda precisaria de hospedagem. |

[Render e preços](https://render.com/pricing) · [Discos Render](https://render.com/docs/disks) · [Railway](https://docs.railway.com/pricing/plans) · [Vercel](https://vercel.com/pricing) · [SQLite no Vercel](https://vercel.com/kb/guide/is-sqlite-supported-in-vercel) · [Cloudflare D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Supabase](https://supabase.com/pricing) · [SMTP do Supabase](https://supabase.com/docs/guides/auth/auth-smtp)

O Resend publica uma franquia grátis de 100 e-mails diários e 3.000 mensais. Antes de abrir convites, verifique o domínio remetente, as cotas do workspace, a entrega em caixas reais e o comportamento quando a cota termina. Use a chave no painel **Environment** da hospedagem. Mantenha os registros atuais de e-mail e configure somente os registros de um remetente dedicado, após verificar os valores exibidos pelo provedor. [Preços do Resend](https://resend.com/pricing)

Retenha SQLite enquanto a beta usa uma instância. O aplicativo aplica isolamento por identificador do usuário, consultas parametrizadas e papéis no servidor. SQLite não oferece RLS. Uma futura migração, quando carga ou alta disponibilidade justificarem, deve validar contagens e relacionamentos em ambiente paralelo, estabelecer RLS por tabela, reconciliar hashes e contas com o provedor de identidade e testar exportação e restauração antes do corte. Preserve o arquivo SQLite original até o aceite.

## Ordem de implementação no ambiente externo

1. Vincular um repositório GitHub vazio e privado. A branch `main` tem o histórico da versão aprovada e as mudanças da beta. O workflow executa os testes. Arquivos de dados, chaves e credenciais ficam fora do Git.
2. Depois de aprovar o custo, conectar só esse repositório ao Render e criar o Blueprint do `render.yaml`. Ele solicita um serviço Starter, disco de 1 GB e verifica `/healthz`. Os deploys automáticos rodam após as verificações do GitHub. O ambiente inicial usa o hostname real gerado pelo Render, em HTTPS, como `APP_ORIGIN`.
3. Revisar documentos legais e versões. Configurar seus dois endereços HTTPS, um e-mail proprietário, um remetente verificado e a chave de envio. Nenhuma chave ou senha deve ser enviada pelo chat. `MILERADAR_OWNER_EMAIL` restringe o papel administrativo efetivo na beta. Conceda o papel no terminal da hospedagem após confirmar a conta.
4. Criar convites individuais e confirmar entrega, login, recuperação, isolamento, persistência após redeploy e autorização. Restringir a edição manual de campanhas ao proprietário. A visibilidade começa como **Apenas proprietário**. Usar **Beta** somente com autorização de distribuição verificada e registrada nas evidências.
5. Confirmar a decisão sobre a instalação ZULKO que usa o subdomínio. Só então planejar o DNS, testar o certificado público e atualizar `APP_ORIGIN`. Convites e links de e-mail recém-criados usarão o novo endereço. Os links anteriores carregam o endereço anterior, então faça o corte em uma janela combinada.

[Blueprints Render](https://render.com/docs/blueprint-spec)

## DNS observado e mudança futura

Em 29/11/2026, os nameservers públicos de `zulko.com.br` eram `ns59.domaincontrol.com` e `ns60.domaincontrol.com`, compatíveis com DNS GoDaddy. `app.zulko.com.br` tem registro A público e responde por HTTPS com o título **ZULKO — Módulo Comercial para locação e venda de equipamentos**. Um nome aleatório na mesma zona retornou NXDOMAIN. Preserve o registro existente. Não use o IP observado como destino do MileRadar.

Se a mudança de destino for posteriormente autorizada, abra **GoDaddy → Meus produtos → zulko.com.br → DNS**. Registre primeiro o tipo, nome, valor e TTL atuais do registro **app**, para permitir reversão. Adicione apenas **app.zulko.com.br** em **Render → serviço → Settings → Custom Domains** e copie a instrução fornecida para esse serviço. Para um subdomínio, o Render normalmente solicita **CNAME**, nome **app**, apontando para o hostname exato que o painel exibir. Um CNAME exige retirar o A ou AAAA conflitante para esse mesmo nome. Proponha TTL de **600 segundos** se aceito pelo provedor e confirme o valor antes de gravar. Destino e alteração permanecem pendentes até haver um serviço provisionado e autorização para substituir o registro.

Depois da alteração autorizada, compare o CNAME em resolvedores públicos independentes e use **Verify** no Render. O Render emite e gerencia o certificado TLS. Confirme abertura de `https://app.zulko.com.br`, certificado para o hostname, redirecionamento HTTP e login com a origem final. Se a decisão for manter o produto atual onde está, mantenha seu DNS e combine outro subdomínio com o proprietário.

[Configurar domínios no Render](https://render.com/docs/custom-domains)

## Backup, restauração e privacidade

Faça backups consistentes do SQLite usando `npm run backup` com um destino novo e restrito. O aplicativo também oferece restauração verificável para um arquivo novo com `npm run restore`. A operação recusa sobrescrever um arquivo existente. Mantenha uma cópia cifrada fora do volume de produção, acesso limitado e retenção definida. Teste a recuperação antes de apontar o serviço para uma cópia restaurada. O volume do Render pode causar breve indisponibilidade durante deploy.

Revise com o responsável o controlador e canal de contato, finalidades e bases legais, retenção de registros ativos e backups, hospedagem e transferências internacionais, atendimento a titulares, resposta a incidentes e os termos de uso da beta. O cadastro registra a data e versão do aceite. A exportação inclui registros do titular. A solicitação de exclusão requer senha e fica para tratamento pelo responsável. A implantação e essas rotinas precisam de revisão jurídica e operacional antes de abrir o acesso.

## Agendamento e testes externos pendentes

O cron da fase 3 deve começar em modo manual. O Render Cron usa UTC, e suas tarefas não montam o disco persistente do serviço. Uma opção a avaliar é um único cron chamando uma rota autenticada do próprio serviço, às 11:00 e 20:00 UTC enquanto São Paulo estiver em UTC−03:00. Automatização, segredos, custo e concorrência precisam ser verificados quando houver uma fonte autorizada. Nenhum cron foi contratado ou configurado.

Foram verificados, em HTTPS local com certificado de teste, convite, confirmação por token, cookies, recuperação e login. O login, cadastro por convite e navegação foram exercitados no Chromium em 1440 × 900 e 390 × 844. A entrega de e-mail foi substituída por coletor de teste. Restam entrega de mensagens em caixa real, verificação dos links no host externo, DNS e TLS público, dados após redeploy e restore do volume remoto, teste de isolamento naquele ambiente e a primeira coleta com autorização registrada. Entrada com Google depende da futura integração OAuth e está ausente no formulário atual.

[Render Cron Jobs](https://render.com/docs/cronjobs)
