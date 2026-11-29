import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createDemoStore } from '../lib/demo-storage.mjs';
import { today, dateAfter } from '../lib/domain.mjs';
import { buildDemo } from '../scripts/demo.mjs';

function browserStorage() {
  const data=new Map();
  return { getItem:key=>data.get(key)??null, setItem:(key,value)=>data.set(key,value) };
}
test('Carteira de demonstração recalcula o saldo depois de cadastrar, editar e excluir',()=>{
  const storage=browserStorage();
  const demo=createDemoStore(storage);
  assert.equal(demo.state().persistent,true);
  demo.mutate('accounts',{program:'Programa de teste',rate:20,balance:7000,expiry:''});
  const account=demo.state().accounts.find(row=>row.program==='Programa de teste');
  assert.equal(account.balance,7000);
  demo.mutate('accounts',{id:account.id,program:'Programa atualizado',rate:30});
  const debit={account_id:account.id,date:today(),kind:'Resgate',points:3000,note:'Teste',savings:150};
  demo.mutate('transactions',debit);
  let state=demo.state();
  const record=state.transactions.find(row=>row.note==='Teste');
  assert.equal(state.accounts.find(row=>row.id===account.id).value,120);
  demo.mutate('transactions',{...debit,id:record.id,points:2000});
  assert.throws(()=>demo.mutate('transactions',{...debit,points:10000}),/saldo negativo/);
  state=createDemoStore(storage).state();
  assert.equal(state.accounts.find(row=>row.id===account.id).balance,5000);
  const opening=state.transactions.find(row=>row.account_id===account.id&&row.points>0);
  assert.throws(()=>demo.mutate('remove',{table:'transactions',id:opening.id}),/saldo negativo/);
  demo.mutate('remove',{table:'transactions',id:record.id});
  assert.equal(demo.state().accounts.find(row=>row.id===account.id).balance,7000);
  demo.mutate('remove',{table:'accounts',id:account.id});
  assert.equal(demo.state().transactions.some(row=>row.account_id===account.id),false);
});
test('Cartões, clubes, metas e auditoria permitem editar e remover registros locais',()=>{
  const local=browserStorage();
  const demo=createDemoStore(local);
  const fixtures=[
    ['cards','cards',{name:'Cartão de teste',bank:'Banco'}],
    ['clubs','clubs',{plan:'Plano de teste',fee:50}],
    ['goals','goals',{destination:'Destino de teste',target:60000}],
    ['points_audits','audits',{merchant:'Loja de teste',received:null,receipt:''}]
  ];
  for(const [path,table,input] of fixtures) {
    demo.mutate(path,input);
    const [{id}]=demo.state()[table];
    demo.mutate(path,{id,program:'Esfera'});
    assert.equal(createDemoStore(local).state()[table][0].program,'Esfera');
    demo.mutate('remove',{table:path,id});
    assert.ok(!demo.state()[table].some(row=>row.id===id));
  }
});
test('A administração simulada atualiza Radar, versões e histórico',()=>{
  const demo=createDemoStore(browserStorage());
  const row=demo.admin().rows.find(p=>p.id==='p4');
  const approval={...row,status:'approved',starts:today(),ends:dateAfter(today(),1),official:'https://example.invalid',evidence:'Cenário sintético'};
  assert.ok(!demo.state().promotions.some(p=>p.id===row.id));
  assert.throws(()=>demo.mutate('promotion',{...approval,evidence:''}),/Para aprovar/);
  demo.mutate('promotion',approval);
  assert.equal(demo.state().promotions.find(p=>p.id===row.id).status,'active');
  demo.mutate('promotion',{...approval,starts:dateAfter(today(),-4),ends:dateAfter(today(),-1)});
  assert.equal(demo.state().promotions.find(p=>p.id===row.id).status,'expired');
  demo.mutate('remove',{table:'promotion',id:row.id});
  assert.ok(!demo.state().promotions.some(p=>p.id===row.id));
  assert.equal(demo.admin().versions.length,3);
});
test('Preferências e notificações persistem. Armazenamento bloqueado mantém dados em memória',()=>{
  const storage=browserStorage();
  const demo=createDemoStore(storage);
  demo.mutate('preferences',{theme:'dark',alerts:0});
  demo.mutate('read',{key:'expiry:test'});
  assert.deepEqual(createDemoStore(storage).state().preferences,{theme:'dark',alerts:0});
  assert.deepEqual(createDemoStore(storage).state().reads,['expiry:test']);
  const blocked=createDemoStore({getItem(){throw new Error()},setItem(){throw new Error()}});
  blocked.mutate('preferences',{theme:'dark',alerts:1});
  assert.equal(blocked.state().persistent,false);
  assert.equal(blocked.state().preferences.theme,'dark');
});

test('HTML final executa formulários e confirmações sem conexão e restaura o estado',async()=>{
  const html=await buildDemo();
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+stylesheet/);
  assert.match(html,/<style>[\s\S]+data:image\/webp;base64,/);
  const javascript=html.match(/<script id="demo-script">([\s\S]+?)<\/script>/)[1];
  const storage=browserStorage();

  async function load({compact=false,hash=''}={}) {
    const listeners={};
    const root={dataset:{}};
    const app={innerHTML:'',removeAttribute(){}};
    const dialog={innerHTML:'',open:false,showModal(){this.open=true;},close(){this.open=false;},addEventListener(){}};
    const toast={classList:{add(){},remove(){}}};
    const nodes={'#app':app,'#modal':dialog,'#toast':toast,'meta[name="mileradar-edition"]':{content:'demo'}};
    const location={hash};
    await vm.runInNewContext(javascript,{
      Intl,URL,structuredClone,localStorage:storage,location,
      document:{documentElement:root,querySelector:selector=>nodes[selector],addEventListener:(type,fn)=>listeners[type]=fn},
      window:{scrollTo(){},matchMedia:()=>({matches:compact,addEventListener(){}}),addEventListener:(type,fn)=>listeners[type]=fn},
      fetch(){throw new Error('O HTML não deve acessar o servidor.');},
      setTimeout(){},clearTimeout(){},
      FormData:class { constructor(form){return Object.entries(form.values);} }
    });
    return {
      app,dialog,root,
      go(hash){location.hash='#'+hash;listeners.hashchange();},
      click(action){return listeners.click({target:{closest:()=>({dataset:{action}})}});},
      async submit(path,values,dataset={}){
        const submit={};
        const alert={};
        const elements=Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{type:typeof value==='number'?'number':'text'}]));
        await listeners.submit({preventDefault(){},target:{dataset:{path,...dataset},values,elements,querySelector:s=>s==='.form-error'?alert:submit}});
        assert.equal(alert.textContent,undefined);
      }
    };
  }
  const page=await load();
  assert.match(page.app.innerHTML,/viewBox="0 0 630 172"/);
  await page.click('transaction');
  assert.match(page.dialog.innerHTML,/Salvar movimentação/);
  await page.submit('transactions',{account_id:'livelo',date:today(),kind:'Acúmulo',points:2500,note:'Crédito sintético',savings:0});
  assert.match(page.app.innerHTML,/Crédito sintético/);
  page.go('carteira');
  const id=page.app.innerHTML.match(/Crédito sintético[\s\S]*?data-action="transaction:([^"]+)"/)[1];
  await page.click('transaction:'+id);
  assert.match(page.dialog.innerHTML,/Editar movimentação/);
  await page.submit('transactions',{account_id:'livelo',date:today(),kind:'Acúmulo',points:4000,note:'Crédito sintético editado',savings:0},{id});
  await page.click('theme');
  const mobile=await load({compact:true});
  assert.equal(mobile.root.dataset.theme,'dark');
  assert.match(mobile.app.innerHTML,/viewBox="0 0 342 172"/);
  assert.match(mobile.app.innerHTML,/Navegação rápida/);
  assert.match(mobile.app.innerHTML,/Crédito sintético editado/);
  mobile.go('carteira');
  await mobile.click('remove:transactions:'+id);
  assert.match(mobile.dialog.innerHTML,/Remover registro/);
  await mobile.submit('remove',{}, {table:'transactions',id});
  assert.doesNotMatch(mobile.app.innerHTML,/Crédito sintético editado/);
  mobile.go('admin/validacao');
  await Promise.resolve();
  await Promise.resolve();
  assert.match(mobile.app.innerHTML,/Administração simulada/);
  assert.match(mobile.app.innerHTML,/Bônus de adesão em análise/);
});
