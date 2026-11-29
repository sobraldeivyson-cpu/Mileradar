import test from 'node:test';
import assert from 'node:assert/strict';
import { createApplication } from '../server/application.mjs';

test('Rotas de navegação, calculadora e diálogo da demonstração',async t=>{
  const listeners={};
  const elements={
    '#app':{innerHTML:'',removeAttribute(){}},
    '#modal':{innerHTML:'',open:false,showModal(){this.open=true},addEventListener(){},close(){this.open=false}},
    '#toast':{},
    'meta[name="mileradar-edition"]':{content:'demo'}
  };
  let calcForm;
  const result={};
  const original=Object.fromEntries(['document','window','location','localStorage'].map(key=>[key,globalThis[key]]));
  t.after(()=>Object.assign(globalThis,original));
  Object.assign(globalThis,{
    document:{documentElement:{dataset:{}},querySelector:key=>key==='#calc-form'?calcForm:key==='#calc-result'?result:elements[key],addEventListener:(name,fn)=>listeners[name]=fn},
    window:{scrollTo(){},addEventListener:(name,fn)=>listeners[name]=fn},
    location:{hash:''},
    localStorage:{getItem:()=>null,setItem(){}}
  });
  await import('../app/app.mjs');
  assert.match(elements['#app'].innerHTML,/Demonstração/);
  const headings=[
    ['carteira','Minha carteira'],['cartoes','Cartões de crédito'],['clubes','Clubes de pontos'],
    ['radar/historico','Radar de promoções'],['compras','Compras bonificadas'],['passagens','Passagens aéreas'],
    ['metas','Metas de viagem'],['calculadoras','Calculadoras'],['auditoria','Auditoria de pontos'],
    ['historico','Histórico de mercado'],['assistente','Assistente inteligente'],['notificacoes','Notificações'],
    ['configuracoes','Configurações'],['inicio','Seus pontos. Suas milhas. Sua próxima viagem.']
  ];
  for(const [hash,heading] of headings) {
    location.hash='#'+hash;
    listeners.hashchange();
    assert.ok(elements['#app'].innerHTML.includes('<h1>'+heading+'</h1>'),heading);
  }
  location.hash='#calculadoras/0';
  calcForm={dataset:{index:'0'},elements:{cost:{value:'350'},points:{value:'20000'}}};
  listeners.hashchange();
  assert.match(result.innerHTML,/17,50/);
  calcForm.elements.points.value='0';
  listeners.input({target:{closest:()=>true}});
  assert.match(result.innerHTML,/divisores iguais a zero/);
  await listeners.click({target:{closest:()=>({dataset:{action:'theme'}})}});
  assert.equal(document.documentElement.dataset.theme,'dark');
  await listeners.click({target:{closest:()=>({dataset:{action:'login'}})}});
  assert.equal(elements['#modal'].open,true);
  assert.match(elements['#modal'].innerHTML,/Conta pessoal indisponível/);
});
test('O servidor entrega o HTML e seus módulos por lista explícita',async t=>{
  const app=createApplication({databasePath:':memory:'});
  t.after(()=>app.close());
  async function get(url) {
    const headers={};
    let body;
    const response={statusCode:200,setHeader:(key,value)=>{headers[key]=value;},end:data=>{body=data;}};
    await app.handle({method:'GET',url,headers:{}},response);
    return {headers,body,status:response.statusCode};
  }
  const shell=await get('/');
  assert.match(shell.body.toString(),/src="\/app\/app\.mjs"/);
  assert.match(shell.headers['Content-Security-Policy'],/script-src 'self'/);
  for(const url of ['/app/app.mjs','/components/views.mjs','/components/icons.mjs','/lib/domain.mjs','/lib/demo.mjs','/styles.css','/rio.webp']) {
    assert.equal((await get(url)).status,200,url);
  }
  assert.equal((await get('/server/db.mjs')).status,404);
});
