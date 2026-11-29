import { icon } from './icons.mjs';
import { money,integer,today,daysBetween,dayLabel,valuable,goalProjection,cardProjection,clubProjection,categories,calculators } from '../lib/domain.mjs';

export const esc = (value='') => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const navigation = [
  ['Visão geral',[['dashboard','Visão geral','grid'],['carteira','Minha carteira','wallet'],['cartoes','Cartões de crédito','card'],['clubes','Clubes de pontos','layers']]],
  ['Oportunidades',[['radar','Radar de promoções','radar'],['compras','Compras bonificadas','shop'],['passagens','Passagens aéreas','plane']]],
  ['Planejamento',[['metas','Metas de viagem','target'],['calculadoras','Calculadoras','calc'],['auditoria','Auditoria de pontos','audit'],['historico','Histórico de mercado','chart'],['assistente','Assistente inteligente','spark']]]
];
export const pages = Object.fromEntries([...navigation.flatMap(([,items])=>items),['notificacoes','Notificações','bell'],['configuracoes','Configurações','settings'],['admin','Administração','shield'],['inicio','Conheça o MileRadar','radar']].map(row=>[row[0],row.slice(1)]));
export const btn=(label,action,glyph='',style='primary')=>`<button type="button" class="btn ${style}" data-action="${esc(action)}">${glyph?icon(glyph,17):''}${esc(label)}</button>`;
export const link=(label,page,glyph='',style='secondary')=>`<a class="btn ${style}" href="#${page}">${glyph?icon(glyph,17):''}${esc(label)}</a>`;
export const iconBtn=(label,action,glyph,style='')=>`<button type="button" class="icon-btn ${style}" aria-label="${esc(label)}" title="${esc(label)}" data-action="${esc(action)}">${icon(glyph,18)}</button>`;
export const brand=()=>`<span class="brand-mark">${icon('logo',26)}</span><span>Mile<span class="radar-word">Radar</span></span>`;
const panelHead=(title,desc='',extra='')=>`<div class="panel-head"><div><h2>${esc(title)}</h2>${desc?`<p>${esc(desc)}</p>`:''}</div>${extra}</div>`;
export const head=(title,desc,actions='')=>`<header class="page-head"><div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${actions?`<div class="head-actions">${actions}</div>`:''}</header>`;
const pill=(label,tone='neutral')=>`<span class="pill ${tone}">${esc(label)}</span>`;
export const empty=(glyph,title,desc,action='')=>`<div class="empty"><div class="tile mint">${icon(glyph,22)}</div><h3>${esc(title)}</h3><p>${esc(desc)}</p>${action}</div>`;
export const safeHref=value => typeof value==='string' && value.startsWith('https://') ? esc(value) : '#';
const colors=['#b82893','#f39523','#de4162','#3879dc','#c26830','#6f63bc'];
const programMeta = {
  'Livelo':['#ae248a','#f9e6f4','L','Pontos flexíveis'],
  'Smiles':['#e07214','#fff1df','S','Milhas aéreas'],
  'LATAM Pass':['#ba2857','#fbe8ef','LP','Milhas aéreas'],
  'Azul Fidelidade':['#2a64c7','#eaf1ff','A','Milhas aéreas'],
  'Esfera':['#a34323','#fbece7','E','Pontos flexíveis']
};
const getProgramMeta = name => Object.hasOwn(programMeta,name) ? programMeta[name] : null;
const programIcon=(name,index=0)=>{
  const [color,bg,letters]=getProgramMeta(name) || [colors[index%colors.length],'#eaf0fd',name.slice(0,2).toUpperCase()];
  return `<span class="program-mark" style="--program-color:${color};--program-bg:${bg}">${esc(letters)}</span>`;
};
const periodOptions = [3,6,12];
function monthSeries(s,period) {
  const [year,month]=today().split('-').map(Number);
  return Array.from({length:period},(_,index)=>{
    const first=new Date(Date.UTC(year,month-period+index,1));
    const cutoff=new Date(Date.UTC(year,month-period+index+1,0)).toISOString().slice(0,10);
    const label=new Intl.DateTimeFormat('pt-BR',{month:'short',timeZone:'UTC'}).format(first).replace('.','');
    const value=s.transactions.filter(r=>r.date<=cutoff).reduce((sum,r)=>sum+valuable(r.points,s.accounts.find(a=>a.id===r.account_id)?.rate||0),0);
    return {label,value};
  });
}
function chart(s,period,compact) {
  const series=monthSeries(s,period);
  const width=compact?342:630, height=172, start=compact?49:68, end=width-17, bottom=143;
  const plot=end-start;
  const peak=Math.max(0,...series.map(row=>row.value));
  const magnitude=10**Math.floor(Math.log10(Math.max(100,peak/4)));
  const step=[1,1.5,2,2.5,3,4,5,7.5,10].map(n=>n*magnitude).find(n=>n*4>=peak) || magnitude*10;
  const max=step*4;
  const points=series.map((row,index)=>({...row,x:start+index*plot/(series.length-1),y:bottom-row.value/max*121}));
  const path=points.reduce((d,p,i)=>{if(!i)return `M${p.x},${p.y}`;const prev=points[i-1], mid=(p.x+prev.x)/2;return d+` C${mid},${prev.y} ${mid},${p.y} ${p.x},${p.y}`;},'');
  const lines=Array.from({length:5},(_,i)=>{
    const y=bottom-i*30.25;
    const v=max*i/4;
    const label=v>=1000?`R$ ${(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:2})}${compact?'k':' mil'}`:`R$ ${integer(v)}`;
    return `<g><line x1="${start}" y1="${y}" x2="${end}" y2="${y}" class="gridline"/><text x="${start-8}" y="${y+4}" text-anchor="end">${label}</text></g>`;
  }).join('');
  return `<div class="chart-wrap"><svg class="line-chart" viewBox="0 0 ${width} ${height}" aria-label="Gráfico de evolução patrimonial">
    <defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#3f72ea" stop-opacity=".17"/><stop offset="1" stop-color="#3f72ea" stop-opacity=".015"/></linearGradient></defs>
    ${lines}<path d="${path} L${end},${bottom} L${start},${bottom} Z" fill="url(#chart-fill)"/><path d="${path}" class="chart-stroke"/>
    ${points.map((p,i)=>`<g class="chart-point" tabindex="0" role="img" aria-label="${esc(p.label)} ${money(p.value)}">
      <rect x="${p.x-12}" y="17" width="24" height="128" fill="transparent"/><line x1="${p.x}" y1="${p.y}" x2="${p.x}" y2="143" class="point-rule"/>
      <circle cx="${p.x}" cy="${p.y}" r="${i===points.length-1?5:3.5}" class="point-dot"/>${!compact||period<12||i%2===1?`<text x="${p.x}" y="163" text-anchor="middle" class="chart-month">${esc(p.label)}</text>`:''}
      <g class="chart-tooltip" transform="translate(${Math.max(start,Math.min(p.x-52,end-104))},${Math.max(2,p.y-32)})"><rect width="104" height="24" rx="6"/><text x="52" y="16" text-anchor="middle">${money(p.value)}</text></g>
    </g>`).join('')}</svg></div>`;
}
function kpi(label,value,detail,glyph,tone,tag='') {
  return `<article class="panel kpi"><div class="kpi-top"><span class="tile ${tone}">${icon(glyph,19)}</span>${tag}</div><div class="kpi-label">${label}</div><strong>${value}</strong><div class="kpi-detail">${detail}</div></article>`;
}
export function recommendation(s) {
  const expiring=s.accounts.filter(a=>a.expiring>0).sort((a,b)=>b.expiring-a.expiring)[0];
  if(expiring) return { title:`Revise seus pontos ${expiring.program}`, desc:`${integer(expiring.expiring)} pontos vencem nos próximos 30 dias. Compare opções de resgate antes da expiração.`, label:'Ver pontos a vencer', page:'carteira' };
  const goal=s.goals[0];
  if(goal && goalProjection(goal).deficit) return { title:`Priorize a meta para ${goal.destination}`,desc:`Faltam ${integer(goalProjection(goal).deficit)} pontos para a meta informada. Revise o acúmulo mensal e o prazo para planejar os próximos lançamentos.`,label:'Acompanhar minha meta',page:'metas'};
  if(!s.accounts.length) return { title:'Cadastre seu primeiro programa',desc:'Com um saldo e uma referência por milheiro, o MileRadar pode estimar seu patrimônio e acompanhar vencimentos.',label:'Abrir minha carteira',page:'carteira'};
  return {title:'Confira suas referências de valor',desc:'Atualize o valor por milheiro que você usa para comparar resgates com preços em dinheiro.',label:'Revisar referências',page:'carteira'};
}
const goalCard=(goal,illustrated=false,state=null,compact=false)=>{
  const p=goalProjection(goal);
  const matches=record=>goal.program && record.program.toLowerCase()===goal.program.toLowerCase();
  const knownMonthly=state ? state.cards.filter(matches).reduce((sum,c)=>sum+cardProjection(c,0).monthly,0)+state.clubs.filter(matches).reduce((sum,c)=>sum+c.points,0) : 0;
  const strategy=knownMonthly>0
    ? `Cartões e clubes vinculados a ${goal.program} indicam cerca de ${integer(knownMonthly)} pontos/mês. Use essa estimativa para revisar o acúmulo planejado, evitando contar os mesmos pontos duas vezes.`
    : 'Confira se os cartões ou clubes cadastrados acumulam no programa desta meta.';
  return `<article class="panel goal-card ${illustrated?'illustrated':''}"><div class="goal-cover">${illustrated?`<span class="goal-caption">${icon('target',15)} Meta de viagem</span>`:''}
    <h3>${esc(goal.destination)}</h3><p>${icon(illustrated?'pin':'plane',14)} ${illustrated?`${goal.passengers} passageiros · ${esc(goal.cabin)}`:`${esc(goal.origin)} · ${goal.passengers} passageiros · ${esc(goal.cabin)}`}</p></div>
    <div class="goal-body"><div class="split"><span>Progresso da meta</span><strong>${p.progress}%</strong></div><div class="progress" role="progressbar" aria-label="Progresso da meta" aria-valuenow="${p.progress}"><i style="width:${p.progress}%"></i></div>
    <div class="split goal-metrics"><span><b>${integer(goal.balance)}</b> / ${integer(goal.target)} pontos</span><span>${dayLabel(goal.date)}</span></div>
    ${compact?link('Ver planejamento','metas','','flat'):`<div class="stat-grid"><div><small>Déficit</small><b>${integer(p.deficit)}</b></div><div><small>Meta mensal</small><b>${p.required===null?'—':integer(p.required)}</b></div><div><small>Saldo projetado</small><b>${integer(p.forecast)}</b></div><div><small>Prazo restante</small><b>${integer(p.days)} dias</b></div></div><p class="subtle">${esc(goal.program||'Programa a definir')} · flexibilidade de ${goal.flexibility} dias · orçamento de ${money(goal.budget)}. Projeção linear com acúmulo de ${integer(goal.monthly)} pontos/mês.</p><p class="goal-strategy">${icon('spark',17)} ${esc(strategy)}</p><div class="row-actions">${btn('Editar meta','goal:'+goal.id,'edit','secondary')}${iconBtn('Remover meta','remove:goals:'+goal.id,'trash')}</div>`}
    </div></article>`;
};
function txRows(s,limit,editable=false) {
  const rows=[...s.transactions].reverse().slice(0,limit);
  if(!rows.length) return empty('arrows','Nenhuma movimentação','Os lançamentos da carteira aparecerão aqui.');
  return `<div class="activity-list">${rows.map(row=>`<div class="activity-row"><span class="tile ${row.points>0?'mint':'blue'}">${icon(row.points>0?'plus':'arrows',16)}</span><div><b>${esc(row.kind)}</b><small>${esc(s.accounts.find(a=>a.id===row.account_id)?.program)} · ${esc(row.note)}</small></div><span class="activity-end"><b class="${row.points>0?'positive':''}">${row.points>0?'+':'−'}${integer(Math.abs(row.points))} pts</b><small>${dayLabel(row.date)}</small></span>${editable?`<span class="inline-actions">${iconBtn('Editar movimentação','transaction:'+row.id,'edit')}${iconBtn('Remover movimentação','remove:transactions:'+row.id,'trash')}</span>`:''}</div>`).join('')}</div>`;
}
export function dashboard(s,period,compact=false) {
  const balance=s.accounts.reduce((sum,a)=>sum+a.balance,0);
  const total=s.accounts.reduce((sum,a)=>sum+a.value,0);
  const expiring=s.accounts.reduce((sum,a)=>sum+a.expiring,0);
  const month=s.transactions.filter(row=>row.date.startsWith(today().slice(0,7)));
  const acquired=month.filter(row=>row.points>0 && !row.kind.startsWith('Ajuste') && !row.kind.startsWith('Estorno')).reduce((sum,row)=>sum+row.points,0);
  const spent=month.filter(row=>row.kind==='Resgate').reduce((sum,row)=>sum-row.points,0);
  const savings=s.transactions.reduce((sum,row)=>sum+row.savings,0);
  const monthly=monthSeries(s,2);
  const change=monthly[0].value>0 ? (monthly[1].value/monthly[0].value-1)*100 : null;
  const rec=recommendation(s);
  const active=s.promotions.filter(p=>p.status==='active').slice(0,2);
  const distribution=[...s.accounts].sort((a,b)=>b.balance-a.balance);
  return `${head('Visão geral','Acompanhe seus pontos, milhas e o caminho até sua próxima viagem.',`<div class="period-select">${icon('calendar',17)}<select aria-label="Período do gráfico" id="period">${periodOptions.map(p=>`<option value="${p}" ${p===period?'selected':''}>Últimos ${p} meses</option>`).join('')}</select>${icon('down',14)}</div>${btn('Nova movimentação','transaction','plus')}`)}
  <div class="kpi-grid">
    ${kpi('Patrimônio estimado',money(total),'Valor estimado da carteira','chart','mint',change===null?'':pill((change>=0?'+':'')+change.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%',change>=0?'green':'amber'))}
    ${kpi('Saldo total',integer(balance),`Em ${s.accounts.length} ${s.accounts.length===1?'programa':'programas'}`,'wallet','blue')}
    ${kpi('Acumulado no mês','+'+integer(acquired),`${integer(spent)} pontos resgatados neste mês`,'trend','mint')}
    ${kpi('Pontos a vencer',integer(expiring),'Nos próximos 30 dias','clock','amber')}
  </div>
  <div class="dashboard-grid">
    <section class="panel chart-panel">${panelHead('Evolução patrimonial','Saldos mensais avaliados pelas referências atuais','<span class="chart-legend"><i></i> Patrimônio</span>')}${chart(s,period,compact)}</section>
    <section class="panel distribution">${panelHead('Por programa','Distribuição da sua carteira',link('Carteira','carteira','','flat'))}
      ${distribution.length?`<div class="distribution-bar" aria-hidden="true">${distribution.map((a,i)=>`<i style="flex:${a.balance||0};background:${colors[i%colors.length]}"></i>`).join('')}</div><div class="program-list">${distribution.slice(0,4).map((a,i)=>`<div class="program-item">${programIcon(a.program,i)}<div><b>${esc(a.program)}</b><small>${esc(a.group||getProgramMeta(a.program)?.[3]||'Programa de pontos')}</small></div><strong>${integer(a.balance)}</strong></div>`).join('')}</div>`:empty('wallet','Carteira vazia','Adicione os programas que você utiliza.',link('Adicionar programa','carteira'))}
    </section>
    <section class="action-card">
      <div class="radar-art"><i></i><i></i><i></i><i></i><b></b></div>
      <div class="action-content"><span class="action-overline">${icon('spark',16)} Minha próxima melhor ação</span><h2>${esc(rec.title)}</h2><p>${esc(rec.desc)}</p>${link(rec.label,rec.page,'','white')}</div>
    </section>
    ${s.goals.length?goalCard(s.goals[0],!s.user,null,true):`<section class="panel">${empty('target','Qual é sua próxima viagem?','Defina um destino e acompanhe a projeção de acúmulo.',link('Criar uma meta','metas'))}</section>`}
    <section class="panel">${panelHead('Atividade recente','Últimos lançamentos registrados',link('Ver histórico','carteira','','flat'))}${txRows(s,4)}</section>
    <section class="panel">${panelHead('Oportunidades relevantes',s.demo?'Campanhas ilustrativas':'Campanhas com validade confirmada',link('Ver Radar','radar','','flat'))}
      ${active.length?active.map(p=>promotionCard(p,s)).join(''):empty('radar','Nenhuma promoção vigente','As campanhas verificadas aparecem assim que forem aprovadas.')}
      <div class="savings"><span class="tile mint">${icon('dollar',17)}</span><span>Economia informada em resgates <strong>${money(savings)}</strong></span></div>
    </section>
  </div>`;
}
export function wallet(s) {
  return `${head('Minha carteira','Gerencie saldos, referências por milheiro e vencimentos.',btn('Nova movimentação','transaction','arrows','secondary')+btn('Adicionar programa','account','plus'))}
  ${s.accounts.length?`<div class="records">${s.accounts.map((a,i)=>`<article class="panel record"><div class="record-top">${programIcon(a.program,i)}<div><h2>${esc(a.program)}</h2><p>Atualizado em ${dayLabel(a.updated)}</p></div>${iconBtn('Editar programa','account:'+a.id,'edit')}${s.demo?iconBtn('Remover programa','remove:accounts:'+a.id,'trash'):''}</div><strong class="record-value">${integer(a.balance)} <small>pontos</small></strong><div class="stat-grid"><div><small>Patrimônio estimado</small><b>${money(a.value)}</b></div><div><small>Referência por milheiro</small><b>${money(a.rate)}</b></div></div>${a.expiring?pill(integer(a.expiring)+' a vencer em 30 dias','amber'):pill('Sem vencimentos em 30 dias')}</article>`).join('')}</div>`:`<section class="panel">${empty('wallet','Cadastre seu primeiro programa','Informe o saldo inicial e comece a registrar movimentações.',btn('Adicionar programa','account','plus'))}</section>`}
  <section class="panel space-top">${panelHead('Movimentações','Registros manuais. Lance a expiração quando confirmada pelo programa.')}${txRows(s,Infinity,s.demo)}</section>`;
}
export function cards(s) {
  return `${head('Cartões de crédito','Compare o acúmulo e o retorno estimado dos seus cartões.',link('Simular acúmulo','calculadoras/cartao','calc')+btn('Adicionar cartão','card','plus'))}
  ${s.cards.length?`<div class="records">${s.cards.map(c=>{
    const reference=s.accounts.find(a=>a.program.toLowerCase()===c.program.toLowerCase());
    const p=cardProjection(c,reference?.rate||0);
    return `<article class="panel record"><div class="card-cover"><span>${icon('card',24)} ${esc(c.bank)}</span><h2>${esc(c.name)}</h2><small>${esc(c.network)} ${esc(c.tier)}</small></div>
    <div class="stat-grid"><div><small>Pontos por mês</small><b>${integer(p.monthly)}</b></div><div><small>Pontos por ano</small><b>${integer(p.annual)}</b></div><div><small>Anuidade</small><b>${money(c.fee)}</b></div><div><small>Valor anual estimado</small><b>${reference?money(p.value):'—'}</b></div><div><small>Retorno líquido</small><b>${reference && p.roi!==null?p.roi.toFixed(2).replace('.',',')+'%':'—'}</b></div><div><small>Renovação</small><b>${dayLabel(c.renewal)}</b></div></div>
    <p class="subtle">${esc(c.program)} · gasto médio de ${money(c.spend)}${c.benefits?' · '+esc(c.benefits):''}${c.lounges?' · Salas VIP: '+esc(c.lounges):''}</p>
    <div class="row-actions">${btn('Editar cartão','card:'+c.id,'edit','secondary')}${iconBtn('Remover cartão','remove:cards:'+c.id,'trash')}</div></article>`;
  }).join('')}</div>`:`<section class="panel">${empty('card','Cadastre um cartão','Informe sua taxa de acúmulo, gasto mensal e anuidade.',btn('Adicionar cartão','card','plus'))}</section>`}`;
}
export function clubs(s) {
  return `${head('Clubes de pontos','Acompanhe assinaturas e compare o custo de acúmulo.',btn('Adicionar clube','club','plus'))}
  ${s.clubs.length?`<div class="records">${s.clubs.map((c,i)=>{
    const account=s.accounts.find(a=>a.program.toLowerCase()===c.program.toLowerCase());
    const p=clubProjection(c,account?.rate||0);
    return `<article class="panel record"><div class="record-top">${programIcon(c.program,i)}<div><h2>${esc(c.plan)}</h2><p>${esc(c.program)}</p></div></div><div class="stat-grid">
    <div><small>Mensalidade</small><b>${money(c.fee)}</b></div><div><small>Custo anual</small><b>${money(p.cost)}</b></div><div><small>Pontos por mês</small><b>${integer(c.points)}</b></div><div><small>Pontos anuais projetados</small><b>${integer(p.annual)}</b></div><div><small>Custo por milheiro</small><b>${money(p.thousand)}</b></div><div><small>Benefício líquido anual</small><b>${account?money(p.net):'—'}</b></div></div>
    ${account&&p.net<0?pill('Custo acima da referência da carteira','amber'):''}<p class="subtle">Renovação ${dayLabel(c.renewal)}${c.term?' · '+esc(c.term):''}${c.benefits?' · '+esc(c.benefits):''}</p><div class="row-actions">${btn('Editar clube','club:'+c.id,'edit','secondary')}${iconBtn('Remover clube','remove:clubs:'+c.id,'trash')}</div></article>`;
  }).join('')}</div>`:`<section class="panel">${empty('layers','Nenhum clube cadastrado','Informe sua mensalidade e os pontos recebidos para calcular o custo por milheiro.',btn('Adicionar clube','club','plus'))}</section>`}`;
}
export function goals(s) {
  return `${head('Metas de viagem','Planeje seu acúmulo com base no destino, no saldo informado e no prazo.',btn('Nova meta','goal','plus'))}
    <div class="notice">${icon('info',19)} A quantidade de milhas é informada por você. A projeção é estimativa de planejamento.</div>
    ${s.goals.length?`<div class="records">${s.goals.map(goal=>goalCard(goal,false,s)).join('')}</div>`:`<section class="panel">${empty('target','Comece pelo destino','Informe as milhas desejadas, o saldo atual e quanto consegue acumular por mês.',btn('Criar uma meta','goal','plus'))}</section>`}`;
}
function promotionCard(p,s) {
  const matches=s.accounts.some(a=>a.program.toLowerCase()===p.program.toLowerCase());
  return `<article class="promotion-item"><div class="record-top"><span class="tile mint">${icon('tag',19)}</span><div><h3>${esc(p.title)}</h3><p>${esc(p.program)} · ${esc(p.category)}</p></div>${s.demo?pill('Ilustrativa','amber'):''}</div>
    <p><b>${esc(p.benefit)}</b></p><p>${esc(p.conditions)}</p><p class="subtle">${p.status==='active'?'Vigente até':'Encerrada em'} ${dayLabel(p.ends)} · ${s.demo?'Simulada em':'Verificada em'} ${dayLabel(p.updated.slice(0,10))}</p>
    <div class="row-actions">${matches?pill('Programa na sua carteira','green'):''}${s.demo?btn('Regulamento de teste','demo-regulation:'+p.id,'','secondary'):`<a class="btn secondary" href="${safeHref(p.official)}" target="_blank" rel="noopener noreferrer">Regulamento ${icon('external',15)}</a>`}${link('Simular',p.category==='Compras bonificadas'?'calculadoras/compras':p.category==='Transferência bonificada'?'calculadoras/transferencia':'calculadoras','','flat')}</div></article>`;
}
const radarTabs=[['ativas','Vigentes'],['prazo','Encerrando em breve'],['validacao','Em validação'],['para-mim','Para mim'],['historico','Histórico'],['publicacoes','Publicações']];
export function radar(s,tab,category) {
  const rows=s.promotions.filter(p=>(!category||p.category===category) && (tab==='historico'?p.status==='expired':p.status==='active') &&
    (tab!=='prazo'||daysBetween(today(),p.ends)<=3) && (tab!=='para-mim'||s.accounts.some(a=>a.program.toLowerCase()===p.program.toLowerCase())));
  const unpublished=['validacao','publicacoes'].includes(tab);
  return `${head('Radar de promoções',s.demo?'Experimente os filtros com campanhas ilustrativas.':'Explore campanhas com condições, regulamento e validade verificados.')}
  <div class="tabs">${radarTabs.map(([id,label])=>`<a href="#radar/${id}" ${id===tab?'aria-current="page"':''}>${label}</a>`).join('')}</div>
  <section class="panel">${panelHead(radarTabs.find(([id])=>id===tab)?.[1]||'Vigentes','',`<label class="filter-select">${icon('filter',17)}<select id="category-filter" aria-label="Filtrar categoria"><option value="">Todas as categorias</option>${categories.map(value=>`<option ${value===category?'selected':''}>${esc(value)}</option>`).join('')}</select></label>`)}
  ${!unpublished && rows.length?rows.map(p=>promotionCard(p,s)).join(''):empty('radar',unpublished?(tab==='publicacoes'?'Nenhuma publicação coletada':'Nenhuma validação pública'):'Nenhuma campanha neste filtro',unpublished?'A revisão é feita na administração. As fontes externas aguardam autorização.':'As oportunidades aparecem aqui após verificação de condições, evidência e validade.')}</section>`;
}
export function calculatorView(index=0,heading='Calculadoras',s=null) {
  const calc=calculators[index];
  return `${head(heading,heading==='Calculadoras'?'Simule custos, acúmulo e alternativas antes de decidir.':heading==='Compras bonificadas'?'Compare cashback e pontos com os valores de uma oferta que você encontrou.':'Compare uma cotação em dinheiro com uma cotação em milhas.')}
  ${heading==='Passagens aéreas'?'<div class="notice">'+icon('info',19)+' Comparação manual. A disponibilidade e as tarifas devem ser consultadas com a companhia ou programa.</div>':''}
  ${heading==='Compras bonificadas' && s ? `<section class="panel shopping-panel">${panelHead('Campanhas verificadas')}
  ${s.promotions.some(p=>p.status==='active'&&p.category==='Compras bonificadas')?s.promotions.filter(p=>p.status==='active'&&p.category==='Compras bonificadas').map(p=>promotionCard(p,s)).join(''):empty('shop','Nenhuma campanha vigente','Use o simulador com as condições de uma oferta que você encontrou.')}</section>`:''}
  <div class="calculator-layout ${heading==='Calculadoras'?'':'single'}">
    ${heading==='Calculadoras'?`<nav class="panel calc-nav" aria-label="Calculadoras">${calculators.map((entry,i)=>`<a href="#calculadoras/${i}" ${i===index?'aria-current="page"':''}>${icon(entry.icon,18)} <span>${entry.name}</span></a>`).join('')}</nav>`:''}
    <section class="panel calc-panel">${panelHead(calc.name,'Os valores iniciais são exemplos editáveis.')}
    <form id="calc-form" data-index="${index}">${heading==='Passagens aéreas'?'<div class="form-grid"><label>Origem<input name="origin" placeholder="GRU"></label><label>Destino<input name="destination" placeholder="GIG"></label><label>Data<input type="date" name="date"></label><label>Flexibilidade (dias)<input name="flexibility" type="number" min="0" value="0"></label><label>Passageiros<input name="passengers" type="number" min="1" value="1"></label><label>Classe<select name="cabin"><option>Econômica</option><option>Econômica premium</option><option>Executiva</option><option>Primeira classe</option></select></label></div><label>Programa<input name="program" placeholder="Nome do programa"></label>':''}
    <div class="form-grid">${calc.fields.map(([key,label,value])=>`<label>${label}<input name="${key}" required inputmode="decimal" type="number" step="any" min="0" ${['discount','cashback'].includes(key)||index===5&&key==='percent'?'max="100"':''} value="${value}"></label>`).join('')}</div>
    <button class="btn primary" type="submit">${icon('calc',17)} Calcular</button><div id="calc-result" class="calc-result" role="status"></div></form></section>
  </div>`;
}
export function auditStatus(a) {
  if(a.received!==null) return a.received===a.expected?'Conciliado':'Divergente';
  return a.due<today()?'Atrasado':'Aguardando crédito';
}
export function audits(s) {
  return `${head('Auditoria de pontos','Concilie pontos prometidos com o que entrou no programa.',btn('Registrar acompanhamento','audit','plus'))}
  ${s.audits.length?`<div class="records">${s.audits.map(a=>`<article class="panel record"><div class="record-top"><span class="tile blue">${icon('audit',20)}</span><div><h2>${esc(a.merchant)}</h2><p>${esc(a.program)}</p></div>${pill(auditStatus(a),auditStatus(a)==='Conciliado'?'green':'amber')}</div>
    <div class="stat-grid"><div><small>Pontos esperados</small><b>${integer(a.expected)}</b></div><div><small>Pontos recebidos</small><b>${a.received===null?'—':integer(a.received)}</b></div><div><small>Divergência</small><b>${a.received===null?'—':integer(a.received-a.expected)}</b></div><div><small>Prazo</small><b>${dayLabel(a.due)}</b></div></div>
    <div class="row-actions">${btn('Atualizar registro','audit:'+a.id,'edit','secondary')}${a.receipt&&!s.demo?`<a class="btn flat" href="${safeHref(a.receipt)}" target="_blank" rel="noopener noreferrer">Comprovante</a>`:''}${iconBtn('Remover registro','remove:points_audits:'+a.id,'trash')}</div></article>`).join('')}</div>`:`<section class="panel">${empty('audit','Nenhum crédito em acompanhamento','Registre compras ou transferências para acompanhar o prazo de crédito.',btn('Adicionar registro','audit','plus'))}</section>`}`;
}
export function market(s) {
  const observed=s.promotions.filter(p=>p.status==='expired');
  const first=[...observed].sort((a,b)=>a.starts.localeCompare(b.starts))[0];
  return `${head('Histórico de mercado','Consulte campanhas encerradas com regulamento e evidências registrados.')}
  <section class="panel">${panelHead('Campanhas observadas',first?`Período registrado a partir de ${dayLabel(first.starts)}`:'A base histórica cresce à medida que campanhas verificadas encerram.')}
  ${observed.length?observed.map(p=>promotionCard(p,s)).join(''):empty('chart','Histórico insuficiente','Sazonalidade, frequência e Market Score ficam indisponíveis até existir uma base observada.')}</section>`;
}
export function alerts(s) {
  if(!s.preferences.alerts) return [];
  return [
    ...s.accounts.filter(a=>a.expiring).map(a=>({key:'expiry:'+a.id+':'+a.expiring,title:`Vencimento em ${a.program}`,text:`${integer(a.expiring)} pontos a vencer nos próximos 30 dias.`,icon:'clock',page:'carteira'})),
    ...s.audits.filter(a=>(a.received===null && daysBetween(today(),a.due)<=7) || auditStatus(a)==='Divergente').map(a=>({key:'audit:'+a.id+':'+auditStatus(a),title:auditStatus(a)+' · '+a.merchant,text:`Prazo de crédito em ${dayLabel(a.due)}. Revise a conciliação.`,icon:'audit',page:'auditoria'})),
    ...s.clubs.filter(c=>c.renewal&&daysBetween(today(),c.renewal)>=0&&daysBetween(today(),c.renewal)<=30).map(c=>({key:'club:'+c.id+':'+c.renewal,title:'Renovação de '+c.plan,text:`Renovação prevista para ${dayLabel(c.renewal)}.`,icon:'layers',page:'clubes'})),
    ...s.goals.filter(g=>g.balance>=g.target).map(g=>({key:'goal:'+g.id+':'+g.target,title:'Meta atingida · '+g.destination,text:`Você registrou ${integer(g.balance)} pontos para a viagem.`,icon:'target',page:'metas'})),
    ...s.promotions.filter(p=>p.status==='active'&&s.accounts.some(a=>a.program.toLowerCase()===p.program.toLowerCase())).map(p=>({key:'promo:'+p.id,title:p.title,text:`Campanha de ${p.program} válida até ${dayLabel(p.ends)}.`,icon:'radar',page:'radar'}))
  ];
}
export function notifications(s) {
  const rows=alerts(s);
  return `${head('Notificações','Vencimentos, créditos e oportunidades da sua carteira.',link('Preferências','configuracoes','settings'))}
  <section class="panel">${rows.length?rows.map(a=>`<div class="activity-row notification"><span class="tile mint">${icon(a.icon,20)}</span><div><b>${esc(a.title)}</b><small>${esc(a.text)}</small></div>${link('Abrir',a.page,'','flat')}${s.reads.includes(a.key)?pill('Lida','green'):iconBtn('Marcar como lida','read:'+a.key,'check')}</div>`).join(''):empty('bell','Tudo em dia','Seus alertas aparecerão aqui.')}</section>`;
}
export function assistant(s) {
  const rec=recommendation(s);
  return `${head('Assistente inteligente','Recomendações baseadas nos registros da sua conta.')}
  <section class="panel">${panelHead('Minha próxima melhor ação','Análise de vencimentos, carteira e metas.')}${empty('spark',rec.title,rec.desc,link(rec.label,rec.page))}</section>
  <div class="notice space-top">${icon('info',19)} Recomendações por regras nesta versão. O serviço de IA generativa está indisponível.</div>`;
}
export function settings(s,theme) {
  const profile=s.user?`<div class="panel settings-panel space-top">${panelHead('Perfil e privacidade')}
    <div class="setting-row"><div><b>Dados do perfil</b><p>Altere seu nome ou sua senha.</p></div><div class="row-actions">${btn('Editar nome','profile-edit','','secondary')}${btn('Alterar senha','profile-password','','secondary')}</div></div>
    <div class="setting-row"><div><b>Seus dados</b><p>${s.deletionRequested?'Solicitação de exclusão registrada.':'Baixe uma cópia dos seus registros ou solicite a exclusão da conta.'}</p></div><div class="row-actions">${btn('Exportar dados','profile-export','','secondary')}${s.deletionRequested?'':btn('Solicitar exclusão','profile-delete','','secondary')}</div></div>
  </div>`:'';
  return `${head('Configurações',s.demo?'Gerencie a aparência, os alertas e os dados de teste.':'Gerencie a aparência, alertas e sua sessão.')}
  <div class="panel settings-panel">${panelHead('Preferências')}
    <div class="setting-row"><div><b>Aparência</b><p>Escolha o tema do MileRadar.</p></div>${btn(theme==='dark'?'Usar tema claro':'Usar tema escuro','theme',theme==='dark'?'sun':'moon','secondary')}</div>
    <div class="setting-row"><div><b>Alertas no aplicativo</b><p>Vencimentos, metas e campanhas compatíveis.</p></div><button type="button" class="toggle ${s.preferences.alerts?'on':''}" data-action="alerts" role="switch" aria-checked="${!!s.preferences.alerts}" aria-label="Alertas no aplicativo"><i></i></button></div>
    <div class="setting-row"><div><b>Idioma e região</b><p>Português brasileiro · BRL · America/Sao_Paulo</p></div></div>
  </div><div class="panel settings-panel space-top">${panelHead(s.demo?'Dados da demonstração':'Sua conta')}
   <div class="setting-row"><div><b>${esc(s.user?.name||'Modo demonstração')}</b><p>${s.demo?(s.persistent?'Os dados de teste são salvos neste navegador.':'Os dados de teste ficam disponíveis enquanto a página estiver aberta.')+' Login, recuperação de senha e banco de dados dependem da versão com servidor.':esc(s.user?.email||'Crie uma conta para registrar seus próprios dados.')}</p></div>${s.demo?'':s.user?btn('Sair','logout','logout','secondary'):btn('Criar conta','register','plus')}</div></div>${profile}`;
}
export function landing(s,beta=false) {
  return `<div class="landing"><header class="landing-nav"><a href="#inicio" class="brand">${brand()}</a><div>${beta?'':link('Explorar demonstração','dashboard','','flat')}${s.demo?'':s.user?link('Meu painel','dashboard','','primary'):btn('Entrar','login','','secondary')}</div></header>
  <main><section class="landing-hero"><div><span class="action-overline">${icon('radar',17)} Gestão inteligente de milhas</span><h1>Seus pontos. Suas milhas. Sua próxima viagem.</h1><p>Transforme seus gastos do dia a dia em viagens com planejamento, inteligência e oportunidades verificadas.</p>
  <div class="row-actions">${s.demo?link('Abrir demonstração','dashboard','','primary'):`${s.user?link('Meu painel','dashboard','','primary'):btn('Criar minha conta','register','plus')}${beta?'':link('Ver demonstração','dashboard','','secondary')}`}</div></div>
  <div class="landing-visual"><div class="landing-float"><span class="tile mint">${icon('target',24)}</span><div><b>Destino da próxima viagem</b><small>Defina sua meta e planeje o acúmulo</small></div></div></div></section>
  <section class="landing-section"><h2>Da carteira ao embarque</h2><div class="records">
  ${[['wallet','Organize seus pontos','Registre saldos e movimentações, estime o patrimônio e acompanhe vencimentos.'],['calc','Compare antes de decidir','Calcule o custo do milheiro e compare resgates, compras e gasto por cartão.'],['target','Planeje com prazo','Defina o destino, o saldo necessário e quanto acumular a cada mês.']].map(([glyph,title,desc])=>`<article class="panel record"><span class="tile mint">${icon(glyph)}</span><h3>${title}</h3><p>${desc}</p></article>`).join('')}</div></section>
  <section class="landing-section"><h2>Planos em estudo</h2><div class="records">${[['Free','Carteira básica, calculadoras e uma meta.'],['Pro · R$ 24,90 por mês','Radar personalizado, metas, histórico e alertas.'],['Família · R$ 39,90 por mês','Planejamento compartilhado entre membros.']].map(([title,desc])=>`<article class="panel record"><h3>${title}</h3><p>${desc}</p></article>`).join('')}</div><p class="subtle">Preços e limites em avaliação. A cobrança está indisponível.</p></section>
  <section class="landing-section faq"><h2>Perguntas frequentes</h2><details><summary>Como começo?</summary><p>Adicione os programas e informe seus saldos. Você pode cadastrar cartões, clubes e metas quando quiser.</p></details><details><summary>O MileRadar sincroniza com minhas contas de milhas?</summary><p>Os lançamentos são manuais nesta versão.</p></details><details><summary>Como o Radar verifica uma campanha?</summary><p>Uma campanha em vigor exige período de validade, condições, evidências revisadas e regulamento oficial.</p></details></section></main></div>`;
}
export function admin(data,tab) {
  const tabs=[['fontes','Fontes'],['validacao','Validação'],['automacao','Automação'],['monitoramento','Monitoramento'],['usuarios','Usuários'],['auditoria','Auditoria'],['custos','Custos']];
  let content='';
  if(!data) content=empty('shield','Carregando administração','Consultando permissões.');
  else if(tab==='validacao') content=data.rows.length?data.rows.map(p=>`<div class="activity-row notification"><span class="tile blue">${icon('tag',18)}</span><div><b>${esc(p.title)}</b><small>${esc(p.program)} · ${esc(({candidate:'Candidata',active:'Vigente',rejected:'Rejeitada',expired:'Expirada',scheduled:'Agendada'})[p.temporal])}${p.parsed.bonus===null?'':` · Bônus identificado: ${p.parsed.bonusMaximum?'até ':''}${p.parsed.bonus}%`}</small></div>${btn('Revisar','promotion:'+p.id,'edit','secondary')}${data.demo?iconBtn('Remover campanha','remove:promotion:'+p.id,'trash'):''}</div>`).join(''):empty('audit','Nenhuma campanha registrada','Adicione uma campanha com base em um regulamento oficial.',btn('Nova campanha','promotion','plus'));
  else if(tab==='fontes') content=data.sources.map(p=>`<div class="activity-row notification"><span class="tile blue">${icon('radar',18)}</span><div><b>${esc(p.name)}</b><small>${esc(p.permission)}</small></div>${pill('Desativada','amber')}</div>`).join('')+'<div class="notice admin-notice">'+icon('info',19)+' Teste de conexão, coleta e reativação estão indisponíveis até a verificação das permissões.</div>';
  else if(tab==='usuarios') content=data.users.map(row=>`<div class="activity-row notification"><span class="tile blue">${icon('users',18)}</span><div><b>${esc(row.name)}</b><small>${esc(row.email)}</small></div>${row.requested_at?pill('Exclusão solicitada','amber'):pill(row.role==='admin'?'Administrador':'Usuário')}</div>`).join('');
  else if(tab==='auditoria') content=data.versions.length?data.versions.map(v=>{
    const row=JSON.parse(v.snapshot);
    return `<details class="audit-detail"><summary>${esc(row.title)} · ${new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(v.created))}</summary><dl><dt>Benefício</dt><dd>${esc(row.benefit||'—')}</dd><dt>Condições</dt><dd>${esc(row.conditions||'—')}</dd><dt>Evidência</dt><dd>${esc(row.evidence||'—')}</dd><dt>Estado registrado</dt><dd>${esc(({candidate:'Candidata',approved:'Aprovada',rejected:'Rejeitada',removed:'Removida'})[row.status])}</dd></dl></details>`;
  }).join(''):empty('audit','Nenhuma alteração registrada','As versões das campanhas serão registradas aqui.');
  else if(tab==='monitoramento') content=`<div class="stat-grid admin-stats"><div><small>Fontes autorizadas e ativas</small><b>0</b></div><div><small>Campanhas candidatas</small><b>${data.rows.filter(r=>r.status==='candidate').length}</b></div><div><small>Campanhas vigentes</small><b>${data.rows.filter(r=>r.temporal==='active').length}</b></div><div><small>Alterações registradas</small><b>${data.logs.length}</b></div></div>`;
  else content=empty(tab==='custos'?'dollar':'calendar',tab==='custos'?'Nenhum serviço tarifado configurado':'Agendamentos indisponíveis',tab==='custos'?(data.demo?'A demonstração roda no navegador. IA, mensageria e integrações externas estão desativadas.':'A operação local utiliza SQLite. IA, mensageria e integrações externas estão desativadas.'):'A validação manual está disponível. A coleta automatizada depende de fontes autorizadas.');
  return `${head('Administração','Opere a validação de campanhas e consulte os registros da plataforma.',tab==='validacao'?btn('Nova campanha','promotion','plus'):'')}
  <div class="tabs">${tabs.map(([id,label])=>`<a href="#admin/${id}" ${id===tab?'aria-current="page"':''}>${label}</a>`).join('')}</div>
  <section class="panel">${panelHead(tabs.find(([id])=>id===tab)?.[1]||'Fontes')}${content}</section>`;
}
