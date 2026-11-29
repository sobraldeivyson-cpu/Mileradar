import { demoState } from './demo.mjs';
import { categories, classifyBenefit, dateAfter, movementTypes, temporalStatus, today, walletSummary } from './domain.mjs';

const key = 'mileradar-demonstracao-v2';
const collections = { accounts:'accounts', transactions:'transactions', cards:'cards', clubs:'clubs', goals:'goals', points_audits:'audits', promotion:'campaigns' };
const sources = [
  { name:'Pontos pra Voar', permission:'Aguardando autorização comercial.' },
  { name:'Passageiro de Primeira', permission:'Aguardando revisão de escopo de uso.' },
  { name:'Melhores Cartões', permission:'Permissão pendente de esclarecimento.' },
  { name:'Farejador de Milhas', permission:'Coleta desativada pelas condições registradas.' }
];

function seed() {
  const now = today();
  const updated = new Date().toISOString();
  const example = {
    program:'Livelo', status:'approved', starts:dateAfter(now,-3), ends:dateAfter(now,8), updated,
    official:'https://example.invalid/regulamento',
    conditions:'Exercício de interface com condições fictícias.',
    evidence:'Evidência fictícia para testar a validação.'
  };
  const campaigns = [
    { ...example, id:'p1', title:'Transferência bonificada de exemplo', category:'Transferência bonificada', benefit:'Até 80% de bônus', percent:80 },
    { ...example, id:'p2', title:'Compra bonificada de exemplo', category:'Compras bonificadas', benefit:'8 pontos por real', percent:null, ends:dateAfter(now,2) },
    { ...example, id:'p3', title:'Compra de milhas de exemplo', category:'Compra de milhas', program:'Smiles', benefit:'Até 50% de desconto', percent:50, starts:dateAfter(now,-35), ends:dateAfter(now,-15) },
    { ...example, id:'p4', title:'Bônus de adesão em análise', category:'Bônus de adesão', benefit:'Até 10.000 pontos', percent:null, status:'candidate', starts:null, ends:null, official:null, evidence:null }
  ];
  const { accounts,transactions,cards,clubs,goals,audits,preferences,reads } = demoState();
  return {
    version:2, accounts, transactions:transactions.map((row,index)=>({...row,id:'tx-'+index})),
    cards,clubs,goals,audits,preferences,reads,campaigns,versions:[]
  };
}

function getStore() {
  try { return globalThis.localStorage; }
  catch { return null; }
}
function readInitial(storage) {
  try {
    const parsed=JSON.parse(storage?.getItem(key) || 'null');
    if(parsed?.version===2 && [...Object.values(collections),'versions','reads'].every(name=>Array.isArray(parsed[name])) && ['light','dark'].includes(parsed.preferences?.theme)) return parsed;
  } catch {}
  return seed();
}
function check(condition,message) {
  if(!condition) throw new Error(message);
}
function upsert(rows,input,append=false) {
  const index=input.id ? rows.findIndex(row=>row.id===input.id) : -1;
  if(input.id) check(index>=0,'Este registro já foi removido.');
  const id=input.id || (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  const row={...rows[index],...input,id};
  if(index>=0) rows[index]=row;
  else if(append) rows.push(row);
  else rows.unshift(row);
  return row;
}
function chronological(rows) {
  return [...rows].sort((a,b)=>a.date.localeCompare(b.date));
}
function checkBalances(rows) {
  const balances=new Map();
  for(const row of chronological(rows)) {
    const balance=(balances.get(row.account_id)||0)+row.points;
    check(balance>=0,'O lançamento deixaria o saldo negativo na data informada.');
    balances.set(row.account_id,balance);
  }
}
function dateOrNull(value) {
  return value || null;
}
function isHttps(value) {
  try { return new URL(value).protocol==='https:'; }
  catch { return false; }
}

export function createDemoStore(storage=getStore()) {
  let data=readInitial(storage);
  let persistent=false;

  function save(next) {
    data=next;
    persistent=false;
    try {
      if(storage) { storage.setItem(key,JSON.stringify(data)); persistent=true; }
    } catch {}
  }
  save(data);
  function state() {
    const { accounts,transactions,cards,clubs,goals,audits,preferences,reads,campaigns }=data;
    const sorted=chronological(transactions);
    const promotions=campaigns.filter(row=>row.status==='approved')
      .map(row=>({...row,status:temporalStatus(row)})).filter(row=>row.status!=='scheduled')
      .sort((a,b)=>b.ends.localeCompare(a.ends));
    return {
      user:null,demo:true,persistent,preferences,reads,cards,clubs,goals,audits,promotions,
      accounts:walletSummary(accounts,sorted), transactions:sorted
    };
  }
  function admin() {
    const { campaigns,versions } = data;
    return {
      demo:true,sources,versions,logs:versions,
      users:[{name:'Perfil de demonstração',email:'Conta ilustrativa',role:'admin'}],
      rows:campaigns.map(row=>({...row,temporal:temporalStatus(row),parsed:classifyBenefit(row.title+' '+row.benefit)}))
    };
  }
  function mutate(path,payload) {
    const next=structuredClone(data);
    const input=Object.fromEntries(Object.entries(payload).map(([name,value])=>[name,typeof value==='string'?value.trim():value]));
    if(path==='preferences') next.preferences=input;
    else if(path==='read') next.reads=[...new Set([...next.reads,input.key])];
    else if(path==='remove') {
      check(Object.hasOwn(collections,input.table),'Tipo de registro indisponível na demonstração.');
      const name=collections[input.table];
      const index=next[name].findIndex(row=>row.id===input.id);
      check(index>=0,'Este registro já foi removido.');
      const [removed]=next[name].splice(index,1);
      if(name==='accounts') next.transactions=next.transactions.filter(row=>row.account_id!==input.id);
      if(name==='transactions') checkBalances(next.transactions);
      if(name==='campaigns') next.versions.unshift({snapshot:JSON.stringify({...removed,status:'removed'}),created:new Date().toISOString()});
    } else if(path==='accounts') {
      check(input.program,'Informe o nome do programa.');
      check(!next.accounts.some(row=>row.id!==input.id && row.program.toLocaleLowerCase('pt-BR')===input.program.toLocaleLowerCase('pt-BR')),'Já existe um programa com esse nome.');
      const {id,program,rate,balance,expiry}=input;
      const row=upsert(next.accounts,{id,program,rate,updated:today()});
      if(!id && balance>0) upsert(next.transactions,{account_id:row.id,kind:'Ajuste positivo',points:balance,date:today(),expiry:dateOrNull(expiry),note:'Saldo inicial informado',savings:0},true);
    } else if(path==='transactions') {
      check(next.accounts.some(row=>row.id===input.account_id),'Selecione um programa da carteira.');
      check(Object.hasOwn(movementTypes,input.kind) && Number.isSafeInteger(input.points) && input.points>0,'Informe uma quantidade válida de pontos.');
      const points=input.points*movementTypes[input.kind];
      const expiry=points>0 ? dateOrNull(input.expiry) : null;
      check(input.date && input.date<=today() && (!expiry || expiry>=input.date),'Confira a data do lançamento e do vencimento.');
      upsert(next.transactions,{...input,points,expiry,savings:input.kind==='Resgate'?input.savings||0:0},true);
      checkBalances(next.transactions);
      next.accounts.find(row=>row.id===input.account_id).updated=today();
    } else if(path==='promotion') {
      check(categories.includes(input.category) && input.title && input.program,'Confira o título, o programa e a categoria.');
      check(!input.starts || !input.ends || input.starts<=input.ends,'A data de início deve ser anterior ou igual à de encerramento.');
      check(!input.official || isHttps(input.official),'Use um link HTTPS para o regulamento.');
      if(input.status==='approved') {
        check(input.benefit && input.starts && input.ends && input.official && input.conditions && input.evidence,
          'Para aprovar, informe benefício, datas, link, condições e evidência de teste.');
      }
      const row=upsert(next.campaigns,{...input,starts:dateOrNull(input.starts),ends:dateOrNull(input.ends),updated:new Date().toISOString()});
      next.versions.unshift({snapshot:JSON.stringify(row),created:row.updated});
    } else if(['cards','clubs','goals','points_audits'].includes(path)) {
      if(path==='points_audits') check(!input.receipt || isHttps(input.receipt),'Use um link HTTPS para o comprovante.');
      upsert(next[collections[path]],input);
    } else throw new Error('Este recurso está disponível na versão com servidor.');
    save(next);
    return {ok:true};
  }
  return { state,admin,mutate };
}
