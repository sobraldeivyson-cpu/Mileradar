import test from 'node:test';
import assert from 'node:assert/strict';
import { calculators, walletSummary, goalProjection, cardProjection, clubProjection, classifyBenefit, temporalStatus, today } from '../lib/domain.mjs';
import { demoState } from '../lib/demo.mjs';
import { dashboard, radar, navigation, recommendation } from '../components/views.mjs';

const expected = [
  [{cost:350,points:20000},17.5],
  [{points:20000,percent:80},36000],
  [{points:25000,rate:18},450],
  [{price:800,discount:50},400],
  [{amount:500,multiplier:8,rate:25,cashback:5},{points:4000,value:100,cash:25,effective:375}],
  [{amount:500,percent:5},25],
  [{spend:5500,rate:2.2,dollar:5.5},2200],
  [{price:1800,points:38000,fees:150,rate:25},700],
  [{points:80000,rate:26},2080],
  [{fee:60,points:2000},30],
  [{balance:20000,monthly:3500,months:12},62000]
];
for (const [index,calc] of calculators.entries()) {
  test('Calculadora: '+calc.name,()=>assert.deepEqual(calc.calculate(expected[index][0]),expected[index][1]));
}
test('Divisores nulos e descontos acima de 100 são recusados',()=>{
  assert.equal(calculators[0].calculate({cost:20,points:0}),null);
  assert.equal(calculators[3].calculate({price:20,discount:110}),null);
  assert.equal(calculators[6].calculate({spend:20,rate:2,dollar:0}),null);
});
test('Carteira consome lotes com data de vencimento mais próxima',()=>{
  const [a]=walletSummary([{id:'1',rate:25}],[
    {account_id:'1',date:'2026-01-01',points:3000,expiry:'2026-04-01'},
    {account_id:'1',date:'2026-01-02',points:1200,expiry:'2026-02-02'},
    {account_id:'1',date:'2026-01-04',points:-700},
    {account_id:'2',date:'2026-01-02',points:2000},
    {account_id:'1',date:'2026-02-02',points:5000}
  ],'2026-01-30');
  assert.equal(a.balance,3500);
  assert.equal(a.value,87.5);
  assert.equal(a.expiring,500);
});
test('Meta calcula projeção, déficit e prazo sem prometer disponibilidade',()=>{
  assert.deepEqual(goalProjection({date:'2026-04-10',target:50000,balance:20000,monthly:5000},'2026-01-10'),
    {days:90,months:3,deficit:30000,required:10000,forecast:35000,progress:40});
  assert.equal(goalProjection({date:'2026-03-01',target:50000,balance:40000,monthly:3000},'2026-03-02').required,null);
});
test('Cartão e clube usam referência informada pelo usuário',()=>{
  assert.deepEqual(cardProjection({spend:5000,dollar:5,currency:'USD',rate:2,fee:300},25),
    {monthly:2000,annual:24000,value:600,net:300,roi:.5});
  assert.deepEqual(clubProjection({fee:30,points:1000},25),{cost:360,annual:12000,thousand:30,net:-60});
});
test('Interpretação preserva máximo, limites e datas relativas',()=>{
  assert.deepEqual(classifyBenefit('Até 100% de bônus, 55% de desconto, 12 pontos por real, a partir de 30.000 milhas, somente hoje'),{
    bonus:100,bonusMaximum:true,discount:55,discountMaximum:false,pointsPerReal:12,fromMiles:30000,relativeDeadline:'somente hoje'
  });
  assert.deepEqual(Object.values(classifyBenefit('oferta especial')),Array(7).fill(null));
});
test('São Paulo e validade local incluem a data de encerramento',()=>{
  assert.equal(today(new Date('2026-11-29T01:00:00Z')),'2026-11-28');
  const p={status:'approved',starts:'2026-11-20',ends:'2026-11-28'};
  assert.equal(temporalStatus(p,'2026-11-19'),'scheduled');
  assert.equal(temporalStatus(p,'2026-11-28'),'active');
  assert.equal(temporalStatus(p,'2026-11-29'),'expired');
  assert.equal(temporalStatus({...p,status:'candidate'},'2026-11-28'),'candidate');
});
test('Painel e Radar renderizam estados vazios e dados ilustrativos sem campanhas fictícias',()=>{
  const state=demoState();
  assert.equal(state.promotions.length,0);
  assert.equal(navigation.flatMap(([,items])=>items).length,12);
  assert.match(dashboard(state,6),/Minha próxima melhor ação/);
  assert.equal((dashboard(state,6).match(/class="chart-point"/g)||[]).length,6);
  assert.match(recommendation(state).title,/Smiles/);
  assert.match(radar(state,'historico',''),/Nenhuma campanha/);
});
