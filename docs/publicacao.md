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

## Preparar a conta no Render

1. Crie uma conta em [Render](https://dashboard.render.com/register). Em **Account Settings → Account Security → Git Deployment Credentials**, conecte sua conta GitHub. Quando o GitHub pedir os repositórios, selecione apenas **sobraldeivyson-cpu/Mileradar**.
2. No painel Render, abra **New → Blueprint**, selecione o repositório e a branch **main**. O Render lê o arquivo `render.yaml`. Confira se o resumo mostra um serviço **Starter**, disco persistente de **1 GB** em `/var/data` e caminho do banco `/var/data/mileradar.sqlite`. A base de US$ 7,25/mês foi reconfirmada em 04/12/2026. Só confirme a criação depois de aprovar o custo.
3. Preencha no painel o e-mail proprietário (`MILERADAR_OWNER_EMAIL`), a versão dos termos (`MILERADAR_TERMS_VERSION`) e as URLs HTTPS dos documentos revisados (`MILERADAR_TERMS_URL`, `MILERADAR_PRIVACY_URL`). Configure o remetente verificado (`MILERADAR_FROM_EMAIL`) e a chave do Resend (`RESEND_API_KEY`) em **Environment**. Trate a chave como segredo.
4. A implantação inicial usa o URL HTTPS fornecido pelo Render. O serviço executa os testes, verifica `/healthz` e usa implantações automáticas após as verificações do GitHub. Confira o acesso no URL do Render, a emissão de convites, a entrega de e-mail, login, recuperação, isolamento e persistência após uma nova implantação. Conceda o papel administrativo ao proprietário confirmado.
5. Restrinja a edição manual de campanhas ao proprietário. A visibilidade começa como **Apenas proprietário**. Use **Beta** somente com autorização de distribuição verificada e registrada nas evidências.

[Conectar o GitHub ao Render](https://render.com/docs/git-provider) · [Blueprints Render](https://render.com/docs/blueprints) · [Variáveis do Render](https://render.com/docs/environment-variables)

## Domínio futuro

O endereço planejado é `https://mileradar.zulko.com.br`. Use primeiro o endereço gerado pelo Render. O sistema ZULKO existente em `app.zulko.com.br` tem destino próprio e deve ser preservado.

Quando houver autorização para a etapa de domínio, verifique os registros atuais de **mileradar** e adicione **mileradar.zulko.com.br** em **Render → serviço → Settings → Custom Domains**. Use as instruções e o destino fornecidos naquele momento pelo Render para o nome **mileradar**. Depois que o certificado e o HTTPS desse endereço forem confirmados, defina `APP_ORIGIN=https://mileradar.zulko.com.br` no ambiente do Render e teste novamente o login. Links de convite emitidos antes da troca ainda carregam o endereço anterior.

[Configurar domínios no Render](https://render.com/docs/custom-domains)

## Backup, restauração e privacidade

Faça backups consistentes do SQLite usando `npm run backup` com um destino novo e restrito. O aplicativo também oferece restauração verificável para um arquivo novo com `npm run restore`. A operação recusa sobrescrever um arquivo existente. Mantenha uma cópia cifrada fora do volume de produção, acesso limitado e retenção definida. Teste a recuperação antes de apontar o serviço para uma cópia restaurada. O volume do Render pode causar breve indisponibilidade durante deploy.

Revise com o responsável o controlador e canal de contato, finalidades e bases legais, retenção de registros ativos e backups, hospedagem e transferências internacionais, atendimento a titulares, resposta a incidentes e os termos de uso da beta. O cadastro registra a data e versão do aceite. A exportação inclui registros do titular. A solicitação de exclusão requer senha e fica para tratamento pelo responsável. A implantação e essas rotinas precisam de revisão jurídica e operacional antes de abrir o acesso.

## Agendamento e testes externos pendentes

O cron da fase 3 deve começar em modo manual. O Render Cron usa UTC, e suas tarefas não montam o disco persistente do serviço. Uma opção a avaliar é um único agendamento chamando uma rota autenticada do próprio serviço, com no máximo duas coletas automáticas por dia. As janelas iniciais propostas são 08h00 e 17h00 de São Paulo (11h00 e 20h00 UTC enquanto São Paulo estiver em UTC−03h00). Automatização, segredos, custo e concorrência precisam ser verificados quando houver uma fonte autorizada. Nenhum cron foi contratado ou configurado.

Foram verificados, em HTTPS local com certificado de teste, convite, confirmação por token, cookies, recuperação e login. O login, cadastro por convite e navegação foram exercitados no Chromium em 1440 × 900 e 390 × 844. A entrega de e-mail foi substituída por coletor de teste. Restam entrega de mensagens em caixa real, verificação dos links no host externo, DNS e TLS público, dados após redeploy e restore do volume remoto, teste de isolamento naquele ambiente e a primeira coleta com autorização registrada. Entrada com Google depende da futura integração OAuth e está ausente no formulário atual.

[Render Cron Jobs](https://render.com/docs/cronjobs)
