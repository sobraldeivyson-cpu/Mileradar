import { demoState } from '../lib/demo.mjs';
import { calculators, programs, movementTypes, categories, today, money, integer, valuable } from '../lib/domain.mjs';
import { icon } from '../components/icons.mjs';
import * as view from '../components/views.mjs';

const { esc, btn, iconBtn, brand, navigation, pages }=view;
const app=document.querySelector('#app');
const modal=document.querySelector('#modal');
const toast=document.querySelector('#toast');
const standalone=document.querySelector('meta[name="mileradar-edition"]')?.content==='demo';
const betaRequired=!!document.querySelector('meta[name="mileradar-beta"]');
const demo=standalone ? (await import('../lib/demo-storage.mjs')).createDemoStore() : null;
function storedTheme() {
  try { return localStorage.getItem('mileradar-theme')==='dark'?'dark':'light'; }
  catch { return 'light'; }
}
const preferences={theme:storedTheme(),alerts:1};
let s=demoState();
let period=6;
const compactChart=window.matchMedia?.('(max-width:620px)');
let category='';
let adminData=null;
let adminError='';
let offline=false;
let menuOpen=false;
let toastTimer;
let onboardingStep=-1;
let pendingMutation=false;
let access=null;
let authMessage='';
const authPages=['entrar','convite','confirmar','recuperar','confirmacao','nova-senha'];

const route=()=>{
  const [page,sub='']=(location.hash.slice(1)||'dashboard').split('/');
  return [Object.hasOwn(pages,page)||(access&&authPages.includes(page))?page:'dashboard',sub];
};
async function api(path,data) {
  if(demo) {
    if(path==='state') return demo.state();
    if(path==='admin') return demo.admin();
    return demo.mutate(path,data);
  }
  let response;
  try { response=await fetch('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}); }
  catch { throw new Error('Conexão indisponível. Tente novamente.'); }
  const result=await response.json();
  if(!response.ok) throw Object.assign(new Error(result.error||'Não foi possível carregar.'),{code:result.code,status:response.status});
  return result;
}
async function reload() {
  if(demo) { s=demo.state(); return; }
  try {
    const data=await api('state');
    access=data.auth||null;
    s=data.user?data:access?{user:null,preferences:{...preferences}}:{...demoState(data.promotions),preferences:{...preferences},reads:s.user?[]:s.reads};
    offline=false;
  } catch { offline=true; }
}
function notice(message) {
  toast.textContent=message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove('show'),3800);
}
function navLink([id,label,glyph],page) {
  return `<a class="nav-link ${page===id?'active':''}" href="#${id}" ${page===id?'aria-current="page"':''}>${icon(glyph,18)} <span>${label}</span></a>`;
}
function render() {
  const [page,sub]=route();
  const label=pages[page]?.[0]||'Acesso';
  const theme=s.preferences.theme;
  const canAdmin=standalone || s.user?.role==='admin';
  document.documentElement.dataset.theme=theme;
  document.title=label+' · MileRadar';
  app.removeAttribute('aria-busy');
  if(betaRequired&&!access) {
    app.innerHTML=`<main class="main"><section class="panel">${view.empty('info','Conexão indisponível','O MileRadar não conseguiu consultar o serviço de acesso.',view.btn('Tentar novamente','retry-access'))}</section></main>`;
    return;
  }
  if(page==='inicio') { app.innerHTML=view.landing(s,!!access); return; }
  if(access&&(authPages.includes(page)||!s.user)) {
    renderAuth(authPages.includes(page)?page:'entrar',sub);
    return;
  }
  const shortcuts={compras:4,cartao:6,transferencia:1};
  const index=Object.hasOwn(shortcuts,sub)?shortcuts[sub]:(/^\d+$/.test(sub)&&Number(sub)<calculators.length?Number(sub):0);
  const content={
    dashboard:()=>view.dashboard(s,period,compactChart?.matches),carteira:()=>view.wallet(s),cartoes:()=>view.cards(s),clubes:()=>view.clubs(s),
    radar:()=>view.radar(s,['ativas','prazo','validacao','para-mim','historico','publicacoes'].includes(sub)?sub:'ativas',category),
    compras:()=>view.calculatorView(4,'Compras bonificadas',s),passagens:()=>view.calculatorView(7,'Passagens aéreas'),metas:()=>view.goals(s),
    calculadoras:()=>view.calculatorView(index),auditoria:()=>view.audits(s),historico:()=>view.market(s),assistente:()=>view.assistant(s),
    notificacoes:()=>view.notifications(s),configuracoes:()=>view.settings(s,theme),
    admin:()=>canAdmin&&!adminError?view.admin(adminData,['fontes','validacao','automacao','monitoramento','usuarios','auditoria','custos'].includes(sub)?sub:standalone?'validacao':'fontes'):
      `<div class="panel">${view.empty('shield','Área administrativa',adminError||'Esta área exige uma conta administrativa.',view.link('Voltar ao painel','dashboard'))}</div>`
  }[page]();
  const avatar=esc(s.user?.name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'MR');
  const unread=view.alerts(s).some(row=>!s.reads.includes(row.key));
  const demoNotice=standalone&&['dashboard','admin'].includes(page)
    ? `<div class="notice demo-notice">${icon('info',17)} <span>${page==='admin'?'Administração simulada. As decisões afetam apenas esta demonstração.':'Dados ilustrativos para teste. '+(s.persistent?'Suas alterações ficam neste navegador.':'Seu navegador só permite manter as alterações enquanto esta página estiver aberta.')}</span></div>` : '';

  app.innerHTML=`<div class="shell ${menuOpen?'menu-open':''}">
  <button class="sidebar-scrim" type="button" data-action="menu" aria-label="Fechar menu"></button>
  <aside class="sidebar" aria-label="Menu principal">
    <a class="brand" href="#dashboard" aria-label="MileRadar, visão geral">${brand()}</a>
    <nav class="sidebar-nav">${navigation.map(([name,items])=>`<div class="nav-group"><div class="nav-caption">${name}</div>${items.map(item=>navLink(item,page)).join('')}</div>`).join('')}
    <div class="nav-group utility">${navLink(['notificacoes',...pages.notificacoes],page)}${navLink(['configuracoes',...pages.configuracoes],page)}${canAdmin?navLink(['admin',...pages.admin],page):''}</div></nav>
    <a class="sidebar-foot" href="#inicio"><span class="foot-icon">${icon('help',18)}</span><span><b>Sobre o MileRadar</b><small>Conheça a plataforma</small></span>${icon('chevron',15)}</a>
  </aside>
  <div class="workspace"><header class="topbar">
    <div class="breadcrumb"><a class="mobile-brand" href="#dashboard" aria-label="MileRadar">${brand()}</a><span class="breadcrumb-root">MileRadar</span>${icon('chevron',14)}<span class="breadcrumb-page">${label}</span></div>
    <div class="top-actions">${s.user?'':`<span class="demo-pill" title="Dados pessoais ilustrativos"><i></i> Demonstração</span>`}
    ${iconBtn(theme==='dark'?'Usar tema claro':'Usar tema escuro','theme',theme==='dark'?'sun':'moon','theme-button')}
    <a class="icon-btn bell-button ${unread?'unread':''}" href="#notificacoes" aria-label="Notificações">${icon('bell',20)}</a>
    <button class="profile-button" data-action="${s.user||standalone?'profile':'login'}" aria-label="${standalone?'Configurações da demonstração':s.user?'Minha conta':'Entrar ou criar conta'}">${avatar}</button></div>
  </header><main id="main" class="main">${offline?`<div class="notice">${icon('info',19)} Conexão indisponível. Alterações podem falhar até a reconexão.</div>`:''}${demoNotice}${content}</main></div>
  <nav class="bottom-nav" aria-label="Navegação rápida">${['dashboard','carteira','radar','metas'].map((id,i)=>`<a href="#${id}" ${id===page?'aria-current="page"':''}>${icon(pages[id][1],20)}<span>${['Painel','Carteira','Radar','Metas'][i]}</span></a>`).join('')}<button type="button" data-action="menu" aria-expanded="${menuOpen}">${icon('menu',21)}<span>Mais</span></button></nav></div>`;
  if(document.querySelector('#calc-form')) calculate();
}
async function refreshAdmin() {
  if(route()[0]!=='admin'||(!standalone&&s.user?.role!=='admin')) return;
  try { adminData=await api('admin'); adminError=''; }
  catch(error) { adminError=error.message; }
  if(route()[0]==='admin') render();
}
function field(name,label,options={}) {
  const {type='text',value='',required=true,min,max,step,placeholder='',items,datalist}=options;
  const id='field-'+name;
  const common=`id="${id}" name="${name}" ${required?'required':''}`;
  const input = items
    ? `<select ${common}>${items.map(item=>`<option value="${esc(item[0])}" ${item[0]===value?'selected':''}>${esc(item[1])}</option>`).join('')}</select>`
    : type==='textarea'
      ? `<textarea ${common} maxlength="1500" rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
      : `<input ${common} type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${datalist?'list="program-list"':''} ${type==='number'?'step="'+(step||'any')+'" min="'+(min??0)+'"':''} ${max!==undefined?'max="'+max+'"':''} ${type==='password'?'autocomplete="current-password"':''}>`;
  return `<label for="${id}">${label}${input}</label>`;
}
function show(title,desc,content) {
  modal.innerHTML=`<div class="modal-head"><div><h2 id="modal-title">${esc(title)}</h2>${desc?`<p>${esc(desc)}</p>`:''}</div>${iconBtn('Fechar','close','x')}</div>${content}`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
function form(title,desc,path,fields,label='Salvar',id='') {
  show(title,desc,`<form data-path="${path}" data-id="${esc(id)}"><div class="form-grid">${fields.join('')}</div>
  <datalist id="program-list">${[...new Set([...programs,...s.accounts.map(a=>a.program)])].map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>
  <p class="form-error" role="alert"></p><div class="modal-actions">${onboardingStep>=0?btn('Pular etapa','onboard-next','','secondary'):btn('Cancelar','close','','secondary')}<button class="btn primary" type="submit">${label}</button></div></form>`);
}
function renderAuth(page,token) {
  const specs={
    entrar:['Entrar no MileRadar','Acesse sua carteira e continue seu planejamento.','login','Entrar'],
    convite:['Criar conta','Use o convite da beta enviado para o seu e-mail.','register','Criar conta'],
    confirmar:['Confirme seu e-mail','Confirme o endereço para abrir sua conta na beta.','confirm','Confirmar e-mail'],
    recuperar:['Recuperar senha','Informe seu e-mail para receber o link de recuperação.','request-recovery','Solicitar link'],
    confirmacao:['Reenviar confirmação','Informe o e-mail usado para criar sua conta.','request-confirmation','Solicitar confirmação'],
    'nova-senha':['Definir nova senha','Escolha uma nova senha para entrar no MileRadar.','recovery','Salvar nova senha']
  };
  const [title,desc,path,label]=specs[page];
  document.title=title+' · MileRadar';
  const mailNotice=!access.mailReady && ['convite','recuperar','confirmacao'].includes(page)
    ? '<p class="auth-notice">O envio de e-mails ainda está indisponível nesta instalação.</p>' : '';
  const password=(label,mode='current-password')=>`<label class="password-field">${label}<span><input name="password" type="password" autocomplete="${mode}" required maxlength="128" ${mode==='new-password'?'minlength="12"':''}><button type="button" class="btn flat" data-action="toggle-password" aria-pressed="false">Mostrar</button></span></label>`;
  const confirmation=()=>'<label>Confirmar senha<input name="confirmation" type="password" autocomplete="new-password" required minlength="12" maxlength="128"></label>';
  const email='<label>E-mail<input name="email" type="email" autocomplete="email" required maxlength="254"></label>';
  const safeToken=/^[A-Za-z0-9_-]{43}$/.test(token)?token:'';
  const isSignedLink=['confirmar','nova-senha'].includes(page);
  const inputs={
    entrar:email+password('Senha')+'<label class="checkbox-row"><input type="checkbox" name="remember"> Lembrar acesso</label>',
    convite:'<label>Nome completo<input name="name" autocomplete="name" required maxlength="80"></label>'+email
      +(safeToken?`<input type="hidden" name="invite" value="${safeToken}">`:field('invite','Código do convite'))
      +password('Senha','new-password')+'<small id="strength" aria-live="polite">Use pelo menos 12 caracteres.</small>'+confirmation()
      +`<label class="checkbox-row"><input type="checkbox" name="accepted" required><span>Li e aceito os <a href="${view.safeHref(access.legal.terms)}" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e a <a href="${view.safeHref(access.legal.privacy)}" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.</span></label>`,
    confirmar:`<input type="hidden" name="token" value="${safeToken}">`,
    recuperar:email,confirmacao:email,
    'nova-senha':`<input type="hidden" name="token" value="${safeToken}">`+password('Nova senha','new-password')+'<small id="strength" aria-live="polite">Use pelo menos 12 caracteres.</small>'+confirmation()
  }[page];
  const links=page==='entrar'
    ? view.link('Criar conta','convite','','flat')+view.link('Esqueci minha senha','recuperar','','flat')
    : view.link('Voltar ao login','entrar','','flat')+(page==='confirmar'?view.link('Reenviar confirmação','confirmacao','','flat'):'');
  const expired=page==='entrar'&&access.expired?'Sua sessão expirou. Entre novamente.':'';
  app.innerHTML=`<main class="auth-screen"><div class="auth-inner"><a class="brand" href="#inicio">${brand()}</a><section class="panel auth-card">
    <h1>${title}</h1><p>${desc}</p>${mailNotice}${authMessage||expired?`<div class="notice" role="status">${esc(authMessage||expired)}</div>`:''}
    ${isSignedLink&&!safeToken?'<p class="form-error">Link inválido. Solicite um novo e-mail.</p>':`<form data-path="${path}" data-auth-page="true"><div class="form-grid one">${inputs}</div><p class="form-error" role="alert"></p><button type="submit" class="btn primary full">${label}</button></form>`}
    <div class="auth-links">${links}</div></section></div><div class="auth-art"><p>Organize seus pontos.<br>Planeje sua próxima viagem.</p></div></main>`;
}
function auth(action) {
  if(access) {
    location.hash={login:'entrar',register:'convite',recovery:'recuperar'}[action];
    return;
  }
  if(standalone) return show('Conta pessoal indisponível nesta edição','Abra a versão com servidor para criar uma conta e salvar seus dados.',`<div class="modal-actions">${btn('Continuar demonstração','close','','secondary')}</div>`);

  if(action==='login') show('Entrar no MileRadar','Acesse sua carteira e continue seu planejamento.',`<form data-path="login"><div class="form-grid one">${field('email','E-mail',{type:'email'})}${field('password','Senha',{type:'password'})}</div><p class="form-error" role="alert"></p><div class="auth-links">${btn('Recuperar senha','recovery','','flat')}${btn('Criar conta','register','','flat')}</div><button class="btn primary full" type="submit">Entrar</button></form>`);
  if(action==='register') form('Crie sua conta','Comece com uma carteira vazia e adicione seus dados no seu ritmo.','register',[field('name','Nome'),field('email','E-mail',{type:'email'}),field('password','Senha (mínimo de 10 caracteres)',{type:'password'})],'Criar conta');
  if(action==='recovery') form('Recuperar senha','Use o token recebido do operador da sua instalação por um canal verificado.','recovery',[field('token','Token de recuperação'),field('password','Nova senha (mínimo de 10 caracteres)',{type:'password'})],'Redefinir senha');
}
function editor(kind,id='') {
  if(!standalone&&!s.user) return show('Salve na sua própria conta','Você está na demonstração. Entre ou crie uma conta para salvar dados pessoais.',`<div class="modal-actions">${btn('Entrar','login','','secondary')}${btn('Criar conta','register','plus')}</div>`);
  const table={account:'accounts',transaction:'transactions',card:'cards',club:'clubs',goal:'goals',audit:'points_audits',promotion:'promotion'}[kind];
  const record=(kind==='promotion'?adminData?.rows:s[table==='points_audits'?'audits':table])?.find(r=>r.id===id) || {};
  const f=(key,label,opts={})=>field(key,label,{...opts,value:record[key]??opts.value});
  const n=(key,label,value=0,opts={})=>f(key,label,{type:'number',value,...opts});
  const d=(key,label,required=false,value='')=>f(key,label,{type:'date',required,value});
  const p=(required=true)=>f('program','Programa',{datalist:true,required});
  const desc=onboardingStep>=0?'Etapa '+(onboardingStep+1)+' de '+onboarding.length:'';
  if(kind==='account') form(id?'Editar programa':'Adicionar programa',desc||'Use o valor por milheiro que você adota nas suas comparações.','accounts',[p(),n('rate','Valor por milheiro (R$)'),...(id?[]:[n('balance','Saldo inicial',0,{step:1}),d('expiry','Vencimento do saldo inicial')])],'Salvar programa',id);
  if(kind==='transaction') {
    if(!s.accounts.length) return show('Adicione um programa primeiro','A movimentação precisa de um programa na sua carteira.',`<div class="modal-actions">${btn('Adicionar programa','account','plus')}</div>`);
    form(id?'Editar movimentação':'Nova movimentação','Registre um crédito ou débito na sua carteira.','transactions',[
      f('account_id','Programa',{value:s.accounts[0].id,items:s.accounts.map(a=>[a.id,a.program])}),
      f('kind','Tipo de movimentação',{value:'Acúmulo',items:Object.keys(movementTypes).map(key=>[key,key])}),
      field('points','Quantidade de pontos',{type:'number',value:id?Math.abs(record.points):'',min:1,step:1}),d('date','Data da movimentação',true,today()),d('expiry','Vencimento (para créditos)'),
      n('savings','Economia informada (apenas resgate)',0,{required:false}),f('note','Descrição',{required:false,placeholder:'Opcional'})],'Salvar movimentação',id);
  }
  if(kind==='card') form(id?'Editar cartão':'Adicionar cartão',desc||'Informe o gasto médio e a regra de acúmulo do cartão.','cards',[
    f('bank','Banco'),f('name','Nome do cartão'),f('network','Bandeira',{required:false}),f('tier','Categoria',{required:false}),p(),
    n('rate','Pontos por unidade',0),f('currency','Pontuação por',{items:[['USD','Dólar'],['BRL','Real']],value:'USD'}),n('dollar','Câmbio BRL/USD',5.5,{min:0.01}),
    n('spend','Gasto mensal (R$)'),n('fee','Anuidade (R$)'),d('renewal','Renovação'),f('lounges','Salas VIP',{required:false}),f('benefits','Benefícios',{type:'textarea',required:false})],'Salvar cartão',id);
  if(kind==='club') form(id?'Editar clube':'Adicionar clube',desc||'Registre as condições da sua assinatura.','clubs',[
    p(),f('plan','Plano'),n('fee','Mensalidade (R$)'),n('points','Pontos por mês','',{min:1,step:1}),d('joined','Data de adesão'),d('renewal','Renovação'),
    f('term','Fidelidade',{required:false}),f('benefits','Benefícios',{type:'textarea',required:false})],'Salvar clube',id);
  if(kind==='goal') form(id?'Editar meta':'Nova meta de viagem',desc||'Use uma estimativa de milhas para o grupo completo.','goals',[
    f('origin','Origem',{placeholder:'São Paulo'}),f('destination','Destino',{placeholder:'Rio de Janeiro'}),d('date','Data desejada',true),
    n('flexibility','Flexibilidade (dias)',0,{step:1,max:365}),n('passengers','Passageiros',1,{step:1,min:1,max:30}),
    f('cabin','Cabine',{value:'Econômica',items:['Econômica','Econômica premium','Executiva','Primeira classe'].map(v=>[v,v])}),p(false),
    n('budget','Orçamento total (R$)'),n('target','Meta de pontos','',{step:1,min:1}),n('balance','Pontos disponíveis',0,{step:1}),n('monthly','Acúmulo mensal previsto',0,{step:1})],'Salvar meta',id);
  if(kind==='audit') form(id?'Atualizar acompanhamento':'Registrar acompanhamento','','points_audits',[
    f('merchant','Loja ou parceiro'),p(),n('amount','Valor da compra (R$)'),n('multiplier','Multiplicador',1),n('expected','Pontos esperados','',{min:1,step:1}),
    n('received','Pontos recebidos','',{required:false,step:1}),d('due','Prazo de crédito',true),f('receipt','Link HTTPS do comprovante',{type:'url',required:false})],'Salvar acompanhamento',id);
  if(kind==='promotion'&&(standalone||s.user.role==='admin')) form(id?'Revisar campanha':'Nova campanha',standalone?'Use condições e evidências fictícias para testar a validação.':'A aprovação exige confirmação humana das datas, condições e evidências oficiais.','promotion',[
    f('title','Título'),f('category','Categoria',{value:categories[0],items:categories.map(v=>[v,v])}),p(),
    f('benefit','Benefício',{required:false,placeholder:'Ex.: até 80% de bônus'}),n('percent','Percentual informado','',{required:false}),
    f('status','Estado',{value:'candidate',items:[['candidate','Candidata'],['approved','Aprovada'],['rejected','Rejeitada']]}),
    ...(access?[f('audience','Visibilidade',{value:'owner',items:[['owner','Apenas proprietário'],['beta','Beta · autorização comercial registrada na evidência']]})]:[]),
    d('starts','Início'),d('ends','Fim (inclusive)'),f('official',standalone?'Link de teste (HTTPS)':'Regulamento oficial (HTTPS)',{type:'url',required:false}),
    f('conditions','Condições e elegibilidade',{type:'textarea',required:false}),f('evidence','Evidência verificada',{type:'textarea',required:false})],'Salvar decisão',id);
}
const onboarding=['account','card','club','goal'];
function advanceOnboarding() {
  onboardingStep+=1;
  if(onboardingStep>=onboarding.length) {
    onboardingStep=-1;
    modal.close();
    location.hash='dashboard';
    notice('Seu painel está pronto.');
  } else editor(onboarding[onboardingStep]);
}
function calculate() {
  const form=document.querySelector('#calc-form');
  if(!form) return;
  const calc=calculators[Number(form.dataset.index)];
  const values=Object.fromEntries(calc.fields.map(([key])=>[key,form.elements[key].value===''?NaN:Number(form.elements[key].value)]));
  const valid=Object.values(values).every(n=>Number.isFinite(n)&&n>=0&&n<=1e12);
  const result=valid?calc.calculate(values):null;
  const breakdown=Number(form.dataset.index)===7 && valid ? `<div class="stat-grid"><div><small>Custo estimado das milhas</small><b>${money(valuable(values.points,values.rate))}</b></div><div><small>Custo efetivo com taxas</small><b>${money(values.fees+valuable(values.points,values.rate))}</b></div></div>` : '';
  document.querySelector('#calc-result').innerHTML=result===null
    ? '<p>Confira os valores e evite divisores iguais a zero.</p>'
    : typeof result==='object'
      ? `<small>Pontos estimados</small><strong>${integer(result.points)}</strong><div class="stat-grid"><div><small>Valor estimado em pontos</small><b>${money(result.value)}</b></div><div><small>Cashback</small><b>${money(result.cash)}</b></div><div><small>Custo efetivo estimado</small><b>${money(result.effective)}</b></div></div>`
      : `<small>${calc.result}</small><strong>${calc.format==='money'?money(result):integer(result)}</strong>${breakdown}`;
}
async function mutate(path,data) {
  await api(path,data);
  await reload();
  render();
  await refreshAdmin();
}
document.addEventListener('click',async event=>{
  const clicked=event.target.closest('[data-action]');
  if(!clicked) return;
  const [kind,...args]=clicked.dataset.action.split(':');
  if(pendingMutation) return;
  try {
    if(['login','register','recovery'].includes(kind)) auth(kind);
    else if(kind==='close') modal.close();
    else if(kind==='retry-access') { await reload(); render(); }
    else if(kind==='toggle-password') {
      const input=clicked.closest('.password-field').querySelector('input');
      input.type=input.type==='password'?'text':'password';
      clicked.setAttribute('aria-pressed',String(input.type==='text'));
      clicked.textContent=input.type==='text'?'Ocultar':'Mostrar';
    }
    else if(kind==='profile-edit') form('Editar perfil','','profile',[field('name','Nome completo',{value:s.user.name})]);
    else if(kind==='profile-password') form('Alterar senha','Você voltará à tela de login após alterar a senha.','password',[
      field('current','Senha atual',{type:'password'}),field('password','Nova senha (mínimo de 12 caracteres)',{type:'password'}),field('confirmation','Confirmar nova senha',{type:'password'})
    ]);
    else if(kind==='profile-delete') form('Solicitar exclusão','A solicitação será analisada pelo responsável pela beta.','deletion-request',[field('current','Confirme sua senha',{type:'password'})],'Solicitar exclusão');
    else if(kind==='profile-export') {
      const data=await api('export');
      const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=href;
      link.download='meus-dados-mileradar.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(href),1000);
    }
    else if(kind==='menu') { menuOpen=!menuOpen; render(); }
    else if(kind==='demo-regulation'&&standalone) {
      const row=demo.admin().rows.find(entry=>entry.id===args[0]);
      if(row) show('Regulamento de teste','As condições abaixo são ilustrativas.',`<p class="demo-regulation">${esc(row.conditions||'Condições não cadastradas.')}</p><div class="modal-actions">${btn('Fechar','close','','secondary')}</div>`);
    }
    else if(kind==='profile') location.hash='configuracoes';
    else if(kind==='onboard-next') advanceOnboarding();
    else if(kind==='onboard-start') { onboardingStep=-1; advanceOnboarding(); }
    else if(kind==='theme'||kind==='alerts') {
      const next={theme:kind==='theme'?(s.preferences.theme==='dark'?'light':'dark'):s.preferences.theme,alerts:kind==='alerts'?(s.preferences.alerts?0:1):s.preferences.alerts};
      if(s.user||standalone) {
        pendingMutation=true;
        await mutate('preferences',next);
      } else {
        Object.assign(preferences,next);
        s.preferences={...next};
        try { localStorage.setItem('mileradar-theme',next.theme); } catch {}
        render();
      }
    } else if(kind==='read') {
      const key=args.join(':');
      if(s.user||standalone) { pendingMutation=true; await mutate('read',{key}); }
      else { s.reads.push(key); render(); }
    } else if(kind==='logout') {
      pendingMutation=true;
      await mutate('logout',{});
      adminData=null;
      location.hash='dashboard';
      notice('Sessão encerrada.');
    } else if(kind==='remove') {
      if(!s.user&&!standalone) { editor('account'); return; }
      const desc=standalone?(args[0]==='accounts'?'O programa e as movimentações dele serão excluídos da demonstração.':'O registro será excluído dos dados de teste.'):'Esta ação exclui o registro da sua conta.';
      show('Remover registro',desc,`<form data-path="remove" data-id="${esc(args[1])}" data-table="${esc(args[0])}"><p class="form-error" role="alert"></p><div class="modal-actions">${btn('Cancelar','close','','secondary')}<button class="btn danger" type="submit">Remover</button></div></form>`);
    } else editor(kind,args[0]);
  } catch(error) { notice(error.message); }
  finally { pendingMutation=false; }
});
document.addEventListener('change',event=>{
  if(event.target.id==='period') { period=Number(event.target.value); render(); }
  if(event.target.id==='category-filter') { category=event.target.value; render(); }
});
document.addEventListener('input',event=>{
  if(event.target.closest('#calc-form')) calculate();
  const meter=document.querySelector('#strength');
  if(meter&&event.target.name==='password') {
    const password=event.target.value;
    meter.textContent=password.length<12?'Use pelo menos 12 caracteres.':password.length>=18?'Comprimento forte. Use uma senha exclusiva.':'Comprimento mínimo atendido. Uma senha mais longa é melhor.';
  }
});
document.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target;
  if(form.id==='calc-form') { calculate(); return; }
  const path=form.dataset.path;
  if(!path||pendingMutation) return;
  const payload={};
  for(const [key,value] of new FormData(form)) payload[key]=form.elements[key].type==='number'?(value===''?null:Number(value)):form.elements[key].type==='checkbox'?form.elements[key].checked:value;
  if(form.dataset.id) payload.id=form.dataset.id;
  if(form.dataset.table) payload.table=form.dataset.table;
  const submit=form.querySelector('[type="submit"]');
  submit.disabled=true;
  const submitLabel=submit.textContent;
  if(form.dataset.authPage) submit.textContent='Aguarde…';
  pendingMutation=true;
  try {
    await mutate(path,payload);
    if(access&&['register','request-recovery','request-confirmation'].includes(path)) {
      authMessage=path==='register'?'Confirme seu e-mail para entrar. Confira também a pasta de spam.':'Se o endereço estiver habilitado para esta ação, você receberá um e-mail.';
      location.hash='entrar';
      render();
    } else if(path==='confirm' || path==='register') {
      location.hash='dashboard';
      show('Personalize seu painel','Adicione um programa, um cartão, um clube e uma meta. Você pode pular qualquer etapa.',`<div class="modal-actions">${btn('Agora não','close','','secondary')}${btn('Começar','onboard-start','plus')}</div>`);
    } else if(path==='recovery'||path==='password') {
      if(modal.open) modal.close();
      if(access) authMessage='Senha redefinida. Entre com a nova senha.';
      auth('login');
      if(!access) notice('Senha redefinida. Entre com a nova senha.');

    } else if(onboardingStep>=0) advanceOnboarding();
    else {
      modal.close();
      if(path==='login') { authMessage=''; location.hash='dashboard'; }
      notice(path==='login'?'Bem-vindo ao seu painel.':standalone?(s.persistent?'Alteração salva neste navegador.':'Alteração mantida enquanto a página estiver aberta.'):'Registro atualizado.');
    }
  } catch(error) {
    const alert=form.querySelector('.form-error');
    alert.textContent=error.message;
    if(error.code==='email_unconfirmed') alert.insertAdjacentHTML('beforeend',' '+view.link('Reenviar confirmação','confirmacao','','flat'));
    if(error.code==='session_required') {
      await reload();
      if(modal.open) modal.close();
      authMessage='Sua sessão expirou. Entre novamente.';
      auth('login');
      render();
    }
  } finally { pendingMutation=false; submit.disabled=false; submit.textContent=submitLabel; }
});
modal.addEventListener('close',()=>{onboardingStep=-1;});
window.addEventListener('hashchange',()=>{
  menuOpen=false;
  render();
  window.scrollTo(0,0);
  void refreshAdmin();
});
compactChart?.addEventListener('change',()=>{ if(route()[0]==='dashboard') render(); });
await reload();
render();
void refreshAdmin();
