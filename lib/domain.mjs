export const programs = ['Livelo', 'Smiles', 'LATAM Pass', 'Azul Fidelidade', 'Esfera', 'ALL Accor', 'TAP Miles&Go', 'Iberia Plus', 'British Airways Club', 'Flying Blue', 'AAdvantage'];
export const movementTypes = {
  'Acúmulo': 1, 'Transferência recebida': 1, 'Transferência enviada': -1, 'Compra': 1,
  'Bonificação': 1, 'Resgate': -1, 'Expiração': -1, 'Ajuste positivo': 1, 'Ajuste negativo': -1,
  'Estorno de débito': 1, 'Estorno de crédito': -1
};
export const categories = ['Transferência bonificada','Compra de pontos','Compra de milhas','Compras bonificadas','Cashback','Clubes','Cartões de crédito','Bônus de adesão','Passagens com milhas','Passagens em dinheiro','Hotéis','Benefícios bancários','Salas VIP','Aluguel de veículos'];
export const integer = n => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(n);
export const money = n => new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' }).format(n);
export const today = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { year:'numeric', month:'2-digit', day:'2-digit', timeZone:'America/Sao_Paulo' }).format(date);
export const dayLabel = value => value ? value.split('-').reverse().join('/') : '—';
export const dateAfter = (date, days) => {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};
export const daysBetween = (start, end) => (Date.parse(end) - Date.parse(start)) / 86400000;
export const valuable = (points, rate) => points * rate / 1000;
const quotient = (x,y) => y > 0 ? x/y : null;
export function walletSummary(accounts, transactions, now = today()) {
  return accounts.map(account => {
    const records = transactions.filter(row => row.account_id === account.id && row.date <= now).sort((a,b) => a.date.localeCompare(b.date));
    const lots = [];
    for (const row of records) {
      if (row.points > 0) {
        lots.push({ remaining: row.points, expiry: row.expiry });
        lots.sort((a,b) => (a.expiry || '9999').localeCompare(b.expiry || '9999'));
      } else {
        let debit = -row.points;
        for (const lot of lots) {
          const used = Math.min(debit, lot.remaining);
          lot.remaining -= used;
          debit -= used;
          if (!debit) break;
        }
      }
    }
    const balance = records.reduce((sum,row) => sum + row.points, 0);
    const expiring = lots.filter(lot => lot.expiry && lot.expiry >= now && lot.expiry <= dateAfter(now,30)).reduce((sum,lot) => sum + lot.remaining,0);
    return { ...account, balance, expiring, value: valuable(balance,account.rate) };
  });
}
export function goalProjection(goal, now = today()) {
  const days = Math.max(0, daysBetween(now,goal.date));
  const months = Math.ceil(days / (365.25 / 12));
  const deficit = Math.max(0, goal.target - goal.balance);
  return { days, months, deficit, required: months ? Math.ceil(deficit/months) : null, forecast: goal.balance + months*goal.monthly, progress: Math.min(100, Math.floor(100 * goal.balance/goal.target)) };
}
export function cardProjection(card, rate) {
  const monthly = card.rate * card.spend / (card.currency === 'USD' ? card.dollar : 1);
  const annual = monthly * 12;
  const value = valuable(annual,rate);
  return { monthly, annual, value, net: value - card.fee, roi: quotient((value - card.fee)*100, card.spend*12) };
}
export function clubProjection(club, rate) {
  return { cost: club.fee*12, annual: club.points*12, thousand: quotient(club.fee*1000,club.points), net: (valuable(club.points,rate)-club.fee)*12 };
}
export const calculators = [
  { name:'Custo por milheiro', icon:'coins', fields:[['cost','Custo total (R$)',350],['points','Quantidade de pontos',20000]], result:'Custo por milheiro', format:'money', calculate:({cost,points})=>quotient(cost*1000,points) },
  { name:'Transferência bonificada', icon:'arrows', fields:[['points','Pontos transferidos',20000],['percent','Bônus (%)',80]], result:'Total após o bônus', calculate:({points,percent})=>Math.floor(points*(1+percent/100)) },
  { name:'Compra de milhas', icon:'wallet', fields:[['points','Quantidade de milhas',25000],['rate','Preço por milheiro (R$)',18]], result:'Custo total',format:'money', calculate:({points,rate})=>valuable(points,rate) },
  { name:'Compra de pontos com desconto', icon:'tag', fields:[['price','Preço original (R$)',800],['discount','Desconto (%)',50]], result:'Preço com desconto', format:'money', calculate:({price,discount})=>discount<=100?price*(1-discount/100):null },
  { name:'Compras bonificadas', icon:'shop', fields:[['amount','Valor da compra (R$)',500],['multiplier','Pontos por real',8],['rate','Referência por milheiro (R$)',25],['cashback','Cashback (%)',5]], result:'Pontos e custo efetivo', calculate:({amount,multiplier,rate,cashback})=>cashback<=100?{ points:Math.floor(amount*multiplier), value:valuable(Math.floor(amount*multiplier),rate), cash:amount*cashback/100, effective:amount-amount*cashback/100-valuable(Math.floor(amount*multiplier),rate)}:null },
  { name:'Cashback', icon:'tag', fields:[['amount','Valor da compra (R$)',500],['percent','Cashback (%)',5]], result:'Cashback estimado', format:'money', calculate:({amount,percent})=>percent<=100?amount*percent/100:null },
  { name:'Acúmulo por cartão', icon:'card', fields:[['spend','Gasto mensal (R$)',6000],['rate','Pontos por unidade',2.2],['dollar','Câmbio BRL/USD (use 1 para R$)',5.5]], result:'Pontos por mês', calculate:({spend,rate,dollar})=>{const value=quotient(spend*rate,dollar);return value===null?null:Math.floor(value)} },
  { name:'Dinheiro ou milhas', icon:'plane', fields:[['price','Preço em dinheiro (R$)',1800],['points','Milhas necessárias',38000],['fees','Taxas (R$)',150],['rate','Custo por milheiro (R$)',24]], result:'Economia estimada com milhas', format:'money', calculate:({price,points,fees,rate})=>price-fees-valuable(points,rate) },
  { name:'Valor patrimonial', icon:'chart', fields:[['points','Saldo',80000],['rate','Valor do milheiro (R$)',26]], result:'Patrimônio estimado', format:'money', calculate:({points,rate})=>valuable(points,rate) },
  { name:'Custo de clube', icon:'layers', fields:[['fee','Mensalidade (R$)',60],['points','Pontos por mês',2000]], result:'Custo por milheiro', format:'money', calculate:({fee,points})=>quotient(fee*1000,points) },
  { name:'Projeção de acúmulo', icon:'trend', fields:[['balance','Saldo atual',20000],['monthly','Pontos por mês',3500],['months','Meses',12]], result:'Saldo projetado', calculate:({balance,monthly,months})=>balance+monthly*months }
];
export function temporalStatus(row, now = today()) {
  if (row.status !== 'approved') return row.status;
  if (now < row.starts) return 'scheduled';
  if (now > row.ends) return 'expired';
  return 'active';
}
export function classifyBenefit(text) {
  const bonus = text.match(/(até\s+)?(\d{1,3}(?:[,.]\d+)?)\s*%\s*(?:de\s+)?b[oô]nus/i);
  const discount = text.match(/(até\s+)?(\d{1,3}(?:[,.]\d+)?)\s*%\s*(?:de\s+)?desconto/i);
  const perReal = text.match(/(\d+(?:[,.]\d+)?)\s*pontos?\s+por\s+real/i);
  const fromMiles = text.match(/a partir de\s+(\d[\d.]*)\s+milhas/i);
  const percent = match => match ? Number(match[2].replace(',','.')) : null;
  return {
    bonus:percent(bonus), bonusMaximum:bonus ? Boolean(bonus[1]) : null,
    discount:percent(discount), discountMaximum:discount ? Boolean(discount[1]) : null,
    pointsPerReal:perReal ? Number(perReal[1].replace(',','.')) : null,
    fromMiles:fromMiles ? Number(fromMiles[1].replaceAll('.','')) : null,
    relativeDeadline:/somente hoje|último dia/i.test(text) ? text.match(/somente hoje|último dia/i)[0] : null
  };
}
