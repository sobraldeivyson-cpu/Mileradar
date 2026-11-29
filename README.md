# MileRadar

MileRadar organiza pontos e milhas, estima o valor da carteira e ajuda a planejar viagens. A primeira versão opera em português brasileiro, em BRL e no fuso `America/Sao_Paulo`.

## Executar localmente

Requer Node.js 24 ou superior com `node:sqlite`. A versão foi desenvolvida com Node.js 24.22.3. A aplicação usa módulos JavaScript, HTML e CSS, sem dependências npm.

```bash
cp .env.example .env
npm test
npm start
```

Abra `http://127.0.0.1:3000`. O endereço inicial mostra o painel de demonstração. A página comercial está em `/#inicio`. No avatar, escolha **Criar conta** para iniciar com uma carteira vazia. Use `npm run dev` para reiniciar o servidor quando módulos forem alterados.

O banco SQLite é criado no primeiro início pela migration em `migrations/`. O arquivo padrão fica em `data/mileradar.sqlite`. O teste de integração cria outro banco temporário. A demonstração gera registros ilustrativos em memória e nunca os insere no banco.

## Demonstração sem servidor

```bash
npm run demo
```

Abra `dist/mileradar-demo.html` em um navegador atual. O HTML já inclui os estilos, o JavaScript e a imagem. Você pode navegar, calcular e criar, editar ou remover registros de teste, inclusive consultar a Administração e simular a validação de campanhas. A demonstração grava as mudanças no armazenamento deste navegador quando disponível, ou mantém os dados somente até fechar ou recarregar a página. Criação de contas reais, sessão, recuperação de senha e dados em SQLite requerem a versão com servidor.

## Usar a aplicação

- **Carteira** permite registrar programas conhecidos ou personalizados, saldo inicial, referência por milheiro e movimentos de crédito e débito. O valor patrimonial e os vencimentos são recalculados a partir do histórico.
- **Cartões e clubes** persistem dados informados e estimam acúmulo, custo e retorno. O simulador de cartão aceita cenários diferentes de gasto e câmbio.
- **Metas** registram origem, destino, passageiros, prazo, cabine, orçamento e pontos estimados. A projeção mostra déficit, meta mensal e acúmulo projetado. O plano usa valores informados e exibe uma estimativa complementar de cartões e clubes vinculados.
- **Calculadoras, compras e passagens** operam com valores editáveis. Na comparação de passagens, informe cotações próprias, incluindo o preço, as taxas e a quantidade de milhas.
- **Auditoria e alertas** acompanham pontos esperados, crédito parcial, atraso, vencimentos, renovação de clubes e metas atingidas. As leituras e preferências de contas são persistidas.
- **Radar** oferece filtros, compatibilidade com programas da carteira e histórico das campanhas aprovadas. As campanhas candidatas e suas evidências ficam na área administrativa.
- **Assistente** aplica regras explícitas para orientar a próxima ação. As recomendações usam vencimentos registrados, saldo e déficit das metas.

## Administração e recuperação

Primeiro crie a conta pela interface. No servidor, um operador com acesso ao banco pode conceder o papel administrativo a uma conta específica.

```bash
npm run admin -- operador@exemplo.com
```

A administração aparece no menu após recarregar o painel. Use **Validação** para criar uma candidata. A promoção só pode ser aprovada com benefício, datas, condições, regulamento HTTPS e evidência conferida pelo operador. O servidor calcula a validade em São Paulo. Alterações são versionadas. Os quatro feeds candidatos estão desativados.

Para recuperar o acesso, o operador verifica a identidade do solicitante e emite um token.

```bash
npm run recovery -- conta@exemplo.com
```

Entregue o token por um canal verificado. O usuário pode inseri-lo em **Entrar → Recuperar senha**. O token expira em 30 minutos, é consumido uma vez e invalida as sessões anteriores. Esta versão usa entrega assistida, sem e-mail automático.

## Estrutura

| Pasta | Responsabilidade |
| --- | --- |
| `app/` | HTML inicial, navegação, formulários, tema e integração com API |
| `components/` | Componentes de interface, páginas e ícones |
| `lib/` | Fórmulas, tendências, interpretação de benefícios e demonstração |
| `server/` | HTTP, autenticação, autorização, validação, persistência e operações |
| `migrations/` | Banco relacional e configurações iniciais |
| `scripts/` | Empacotamento da demonstração portável |
| `tests/` | Regras de domínio e fluxo de API com banco temporário |

## Publicação

Esta entrega é local. Para uma instalação autorizada, use uma única instância Node.js com volume persistente. Configure `DATABASE_PATH` no volume, `APP_ORIGIN` com o endereço HTTPS exato e `COOKIE_SECURE=1`. Rode `npm start` atrás de um proxy HTTPS e mantenha a porta do Node restrita ao proxy. A API e o frontend devem usar a mesma origem. O build estático é destinado à demonstração.

Proteja o arquivo SQLite com permissões de serviço e faça backups consistentes, usando a API de backup do SQLite ou uma janela com a aplicação encerrada. Teste restauração e migração antes de trocar o volume. Valide as sessões com cookies seguros pelo proxy e configure rate limiting na borda para que os limites por IP do processo não sejam compartilhados por todos os usuários atrás do proxy.

Para múltiplas instâncias, planeje migrar para PostgreSQL, manter políticas de isolamento e usar limites distribuídos. A migração da aplicação para Supabase ainda não está implementada.

## Verificação

`npm test` cobre as 11 fórmulas, cálculos da carteira, projeções, classificação, validade, autenticação, autorização, isolamento, persistência, recuperação e revisão administrativa. O teste de API executa o mesmo handler do servidor com requisições em memória e banco em disco reaberto. O ambiente bloqueou a abertura da porta da prévia e o navegador gerenciado recusou arquivos locais. Verificação visual e fluxo HTTP por socket devem ser executados no ambiente de destino.

[Metodologias](docs/metodologia.md) · [Limitações, custos e evolução](docs/limitacoes.md)

## Beta privada e publicação

A execução local padrão continua adequada à demonstração e aos testes. Em produção, `MILERADAR_BETA=1` é obrigatório. O usuário só entra após convite e confirmação do endereço. O administrador é concedido pelo operador e restrito ao e-mail proprietário configurado. A beta tem recuperação por link, mudança de senha, exportação e solicitação de exclusão. Para coletar promoções reais, é necessário completar a autorização e integração previstas para a fase 3.

Veja o [roteiro de publicação](docs/publicacao.md) e a [revisão preliminar das fontes](docs/fontes.md).
