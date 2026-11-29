import { today, dateAfter, walletSummary } from './domain.mjs';

export function demoState(promotions = []) {
  const now=today();
  const priorMonths = offset => {
    const [year,month]=now.split('-').map(Number);
    return new Date(Date.UTC(year,month-1-offset,5)).toISOString().slice(0,10);
  };
  const accounts = [
    {id:'livelo',program:'Livelo',rate:28,updated:now,group:'Pontos flexíveis'},
    {id:'smiles',program:'Smiles',rate:22,updated:now,group:'Milhas aéreas'},
    {id:'latam',program:'LATAM Pass',rate:25,updated:now,group:'Milhas aéreas'},
    {id:'azul',program:'Azul Fidelidade',rate:20,updated:now,group:'Milhas aéreas'}
  ];
  const row=(account_id,kind,points,date,note,expiry=null,savings=0)=>({account_id,kind,points,date,note,expiry,savings});
  const transactions = [
    row('livelo','Ajuste positivo',38000,priorMonths(5),'Saldo inicial'),
    row('smiles','Ajuste positivo',19000,priorMonths(5),'Saldo inicial'),
    row('latam','Ajuste positivo',13000,priorMonths(5),'Saldo inicial'),
    row('azul','Ajuste positivo',6500,priorMonths(5),'Saldo inicial'),
    row('smiles','Bonificação',17000,priorMonths(4),'Transferência anterior'),
    row('livelo','Acúmulo',14000,priorMonths(4),'Cartão de crédito'),
    row('latam','Acúmulo',11500,priorMonths(3),'Pontos do mês'),
    row('livelo','Acúmulo',15900,priorMonths(2),'Pontos de cartão'),
    row('azul','Bonificação',14600,priorMonths(2),'Acúmulo de viagem'),
    row('smiles','Resgate',-9900,priorMonths(1),'Resgate de passagem',null,840),
    row('livelo','Bonificação',14900,priorMonths(1),'Pontos do mês'),
    row('smiles','Acúmulo',8400,priorMonths(1),'Lote com vencimento',dateAfter(now,18)),
    row('smiles','Bonificação',15500,priorMonths(1),'Transferência anterior'),
    row('latam','Acúmulo',6500,now.slice(0,7)+'-01','Acúmulo LATAM Pass'),
    row('livelo','Acúmulo',5980,now.slice(0,7)+'-01','Pontos do cartão')
  ];
  return {
    user:null, preferences:{theme:'light',alerts:1}, reads:[], promotions,
    accounts:walletSummary(accounts,transactions), transactions,
    cards:[{id:'c1',bank:'Banco de exemplo',name:'Visa Infinite',network:'Visa',tier:'Infinite',program:'Livelo',rate:2.2,currency:'USD',spend:6000,fee:480,dollar:5.5,renewal:dateAfter(now,74),benefits:'Seguro de viagem',lounges:'2 visitas anuais'}],
    clubs:[{id:'cl1',program:'Smiles',plan:'Clube 1.000',fee:42,points:1000,joined:priorMonths(3),renewal:dateAfter(now,38),term:'12 meses',benefits:''}],
    goals:[{id:'g1',origin:'São Paulo',destination:'Rio de Janeiro',date:dateAfter(now,185),flexibility:7,passengers:2,cabin:'Econômica',budget:1600,target:96000,balance:64000,monthly:4500,program:'Smiles'}],
    audits:[{id:'a1',merchant:'Loja de exemplo',program:'Livelo',amount:450,multiplier:5,expected:2250,received:null,due:dateAfter(now,7),receipt:null}]
  };
}
