import { betaAuthRoutes, createBetaAuth } from './beta-auth.mjs';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { openDatabase, atomic, randomToken, tokenHash, passwordHash, validPassword } from './db.mjs';
import { categories, movementTypes, temporalStatus, today, classifyBenefit, walletSummary } from '../lib/domain.mjs';

const fail = (message,status=400,code) => { throw Object.assign(new Error(message),{status,code}); };
const str = (value,max=100,required=true) => {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) fail('Preencha os campos obrigatórios e respeite os limites.');
  return value.trim();
};
const num = (value,min=0,max=1e9,isInteger=false) => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (isInteger && !Number.isInteger(value))) fail('Verifique os valores numéricos.');
  return value;
};
const count = (value,min=0) => num(value,min,1e9,true);
const choice = (value,options) => options.includes(value) ? value : fail('Seleção inválida.');
const date = (value,required=true) => {
  if (!required && !value) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) fail('Informe uma data válida.');
  return value;
};
const url = (value) => {
  if (!value) return null;
  try {
    const parsed = new URL(str(value,1000));
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) fail('Use um endereço HTTPS público.');
    return parsed.href;
  } catch { fail('Use um endereço HTTPS válido.'); }
};
const validatedPassword = value => {
  if(typeof value!=='string'||value.length===0||value.length>128) fail('Informe uma senha válida.');
  return value;
};
const validateEmail = value => {
  const email = str(value,254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Informe um e-mail válido.');
  return email;
};

const assets = {
  '/': ['../app/index.html','text/html; charset=utf-8'],
  '/app/app.mjs': ['../app/app.mjs','text/javascript; charset=utf-8'],
  '/components/views.mjs': ['../components/views.mjs','text/javascript; charset=utf-8'],
  '/components/icons.mjs': ['../components/icons.mjs','text/javascript; charset=utf-8'],
  '/lib/demo.mjs': ['../lib/demo.mjs','text/javascript; charset=utf-8'],
  '/lib/domain.mjs': ['../lib/domain.mjs','text/javascript; charset=utf-8'],
  '/styles.css': ['../app/styles.css','text/css; charset=utf-8'],
  '/rio.webp': ['../public/rio.webp','image/webp']
};
export function createApplication({ databasePath, appOrigin, secure = false, beta = false, ownerEmail, legal, mailer } = {}) {
  const db = openDatabase(databasePath);
  const dummy = passwordHash(randomToken());
  const auth = createBetaAuth({db,origin:appOrigin,mailer,termsVersion:legal?.version,error:fail});
  const isAdmin = user => user?.role==='admin' && (!beta || user.email===ownerEmail);
  const cookieName = secure ? '__Host-mile_session' : 'mile_session';
  const cookie = (value,maxAge) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax${maxAge===null?'':'; Max-Age='+maxAge}${secure ? '; Secure' : ''}`;
  const getToken = request => request.headers.cookie?.match(new RegExp('(?:^|; )'+cookieName+'=([A-Za-z0-9_-]{43})(?:;|$)'))?.[1];
  function session(request) {
    const token = getToken(request);
    const account=token ? db.prepare('SELECT u.id,u.email,u.name,u.role,u.verified_at,u.consent_at FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token=? AND s.expires>?').get(tokenHash(token),Date.now()) : undefined;
    if(!account || (beta&&(!account.verified_at||!account.consent_at))) return undefined;
    return {id:account.id,email:account.email,name:account.name,role:isAdmin(account)?'admin':'user'};

  }
  function signIn(response,id,remember) {
    const token = randomToken();
    const ttl = remember ? 604800 : 43200;
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(tokenHash(token),id,Date.now()+ttl*1000);
    response.setHeader('Set-Cookie',cookie(token,remember?ttl:null));
  }
  const limits = new Map();
  function rateLimit(key,maximum) {
    const now = Date.now();
    if (limits.size > 2000) for (const [id,entry] of limits) if (entry.expiry < now) limits.delete(id);
    if (limits.size > 5000 && !limits.has(key)) fail('Tente novamente em alguns minutos.',429);
    let entry = limits.get(key);
    if (!entry || entry.expiry < now) { entry = { count:0, expiry:now+10*60000 }; limits.set(key,entry); }
    if (++entry.count > maximum) fail('Muitas tentativas. Aguarde alguns minutos.',429);
  }
  async function body(request) {
    if (request.headers['content-type']?.split(';')[0] !== 'application/json') fail('Formato de dados inválido.',415);
    let size = 0;
    const chunks = [];
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 24000) fail('Solicitação muito grande.',413);
      chunks.push(chunk);
    }
    try {
      const value = JSON.parse(Buffer.concat(chunks));
      if (!value || Array.isArray(value) || typeof value !== 'object') fail('Dados inválidos.');
      return value;
    } catch { fail('Dados inválidos.'); }
  }
  const owned = (table,user,sort='rowid DESC') => db.prepare(`SELECT * FROM ${table} WHERE user_id=? ORDER BY ${sort}`).all(user).map(({user_id,...row})=>row);
  function insert(table,columns,values) {
    db.prepare(`INSERT INTO ${table} (${columns.join(',')}) VALUES (${values.map(()=>'?').join(',')})`).run(...values);
  }
  function saveOwned(table, user, id, fields) {
    const entries = Object.entries(fields);
    if (!id) {
      insert(table,['id','user_id',...entries.map(([key])=>key)],[randomUUID(),user,...entries.map(([,value])=>value)]);
      return;
    }
    const result=db.prepare(`UPDATE ${table} SET ${entries.map(([key])=>key+'=?').join(',')} WHERE user_id=? AND id=?`).run(...entries.map(([,value])=>value),user,id);
    if (!result.changes) fail('Registro não encontrado.',404);
  }
  function publicPromotions(user) {
    if(beta&&!user) return [];
    return db.prepare("SELECT id,title,category,program,benefit,percent,starts,ends,official,conditions,updated,status FROM promotions WHERE status='approved' AND (?=1 OR audience='beta') ORDER BY ends DESC").all(!beta||isAdmin(user)?1:0)
      .map(row=>({...row,status:temporalStatus(row)})).filter(row=>row.status!=='scheduled');
  }
  function state(user) {
    const promotions = publicPromotions(user);
    if (!user) return { user:null,promotions };
    const accounts = owned('accounts',user.id,'rowid ASC');
    const transactions = owned('transactions',user.id,'date ASC,rowid ASC');
    return {
      user, accounts:walletSummary(accounts,transactions),transactions, cards:owned('cards',user.id), clubs:owned('clubs',user.id), goals:owned('goals',user.id),
      audits:owned('points_audits',user.id), preferences:db.prepare('SELECT theme,alerts FROM preferences WHERE user_id=?').get(user.id) || {theme:'light',alerts:1},
      reads:owned('notification_reads',user.id).map(row=>row.key), promotions,
      deletionRequested:!!db.prepare('SELECT 1 FROM deletion_requests WHERE user_id=?').get(user.id)
    };
  }
  const editable = {
    cards: b => ({ bank:str(b.bank),name:str(b.name),network:str(b.network,40,false),tier:str(b.tier,40,false),
      program:str(b.program),rate:num(b.rate,0,1000),currency:choice(b.currency,['USD','BRL']),spend:num(b.spend),fee:num(b.fee),
      dollar:b.currency==='USD'?num(b.dollar,0.01,1000):1,renewal:date(b.renewal,false),benefits:str(b.benefits,1000,false),lounges:str(b.lounges,300,false) }),
    clubs: b => ({ program:str(b.program),plan:str(b.plan),fee:num(b.fee),points:count(b.points,1),joined:date(b.joined,false),renewal:date(b.renewal,false),term:str(b.term,200,false),benefits:str(b.benefits,1000,false) }),
    goals: b => ({ origin:str(b.origin),destination:str(b.destination),date:date(b.date),flexibility:num(b.flexibility,0,365,true),passengers:num(b.passengers,1,30,true),
      cabin:choice(b.cabin,['Econômica','Econômica premium','Executiva','Primeira classe']),budget:num(b.budget),target:count(b.target,1),balance:count(b.balance),monthly:count(b.monthly),program:str(b.program,100,false) }),
    points_audits: b => ({ merchant:str(b.merchant),program:str(b.program),amount:num(b.amount),multiplier:num(b.multiplier,0,1000),expected:count(b.expected,1),received:b.received===null?null:count(b.received),due:date(b.due),receipt:url(b.receipt) })
  };
  function ledgerAdd(user,b) {
    const accountId = str(b.account_id,60);
    const kind = choice(b.kind,Object.keys(movementTypes));
    const amount = count(b.points,1)*movementTypes[kind];
    const when = date(b.date);
    const expiry = amount>0 ? date(b.expiry,false) : null;
    if (when > today() || (expiry && expiry < when)) fail('Confira a data do lançamento e do vencimento.');
    return atomic(db,()=>{
      if (!db.prepare('SELECT id FROM accounts WHERE id=? AND user_id=?').get(accountId,user)) fail('Programa não encontrado.',404);
      const entries = db.prepare('SELECT points,date FROM transactions WHERE account_id=? AND user_id=? ORDER BY date,rowid').all(accountId,user);
      entries.push({points:amount,date:when});
      entries.sort((a,b)=>a.date.localeCompare(b.date));
      let balance=0;
      for (const row of entries) {
        balance += row.points;
        if (balance<0) fail('O lançamento deixaria o saldo negativo na data informada.',409);
      }
      insert('transactions',['id','user_id','account_id','kind','points','date','expiry','note','savings'],[randomUUID(),user,accountId,kind,amount,when,expiry,str(b.note,240,false),kind==='Resgate'?num(b.savings || 0):0]);
      db.prepare('UPDATE accounts SET updated=? WHERE id=? AND user_id=?').run(today(),accountId,user);
    });
  }
  function savePromotion(user,b) {
    const id = b.id ? str(b.id,60) : randomUUID();
    const title = str(b.title,200);
    const category = choice(b.category,categories);
    const program = str(b.program);
    const status = choice(b.status,['candidate','approved','rejected']);
    const starts = date(b.starts,false);
    const ends = date(b.ends,false);
    const official = url(b.official);
    const evidence = str(b.evidence,1500,false) || null;
    const conditions = str(b.conditions,1500,false) || null;
    const benefit = str(b.benefit,240,false);
    const percent = b.percent === null ? null : num(b.percent,0,1000);
    if (starts && ends && starts>ends) fail('O prazo final deve ser posterior ao início.');
    if (status==='approved' && (!starts || !ends || !official || !evidence || !conditions || !benefit)) fail('Para aprovar, informe benefício, datas, regulamento, condições e evidências verificadas.');
    const normalize = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const slug = tokenHash([category,program,official||title,starts,ends,conditions,benefit,percent===null?'':String(percent)].map(value=>normalize(value||'')).join('|'));
    const fields={slug,title,category,program,benefit,percent,starts,ends,official,conditions,evidence,status,audience:beta?choice(b.audience,['owner','beta']):'owner',updated:new Date().toISOString()};
    atomic(db,()=>{
      if (b.id) {
        const result = db.prepare(`UPDATE promotions SET ${Object.keys(fields).map(key=>key+'=?').join(',')} WHERE id=?`).run(...Object.values(fields),id);
        if (!result.changes) fail('Campanha não encontrada.',404);
      } else insert('promotions',['id',...Object.keys(fields)],[id,...Object.values(fields)]);
      insert('promotion_versions',['promotion_id','actor','snapshot','created'],[id,user,JSON.stringify(fields),fields.updated]);
      insert('audit_logs',['actor','action','target','created'],[user,'promotion:'+status,id,fields.updated]);
    });
  }
  async function api(request,response,path) {
    const method=request.method;
    const user=session(request);
    if(method==='GET' && path==='/api/state') {
      const result=state(user);
      if(beta) result.auth={mode:'beta',mailReady:!!mailer,legal,expired:!!getToken(request)&&!user};
      return result;
    }
    if(method==='GET' && path==='/api/export') {
      if(!user) fail('Entre para exportar seus dados.',401);
      const {promotions,...personal}=state(user);
      return {...personal,exportedAt:new Date().toISOString()};
    }
    if (path==='/api/admin' && method==='GET') {
      if (!isAdmin(user)) fail('Acesso administrativo necessário.',403);
      return {
        sources:db.prepare('SELECT * FROM promotion_sources').all(),
        rows:db.prepare('SELECT * FROM promotions ORDER BY updated DESC').all().map(row=>({...row,temporal:temporalStatus(row),parsed:classifyBenefit(row.title+' '+row.benefit)})),
        logs:db.prepare('SELECT action,target,created FROM audit_logs ORDER BY id DESC LIMIT 50').all(),
        versions:db.prepare('SELECT promotion_id,snapshot,created FROM promotion_versions ORDER BY id DESC LIMIT 100').all(),
        users:db.prepare('SELECT u.name,u.email,u.role,d.requested_at FROM users u LEFT JOIN deletion_requests d ON d.user_id=u.id ORDER BY u.name').all()
      };
    }
    if (method!=='POST') fail('Rota não encontrada.',404);
    const expected = appOrigin || `${secure?'https':'http'}://${request.headers.host}`;
    if (request.headers.origin!==expected || request.headers['sec-fetch-site']==='cross-site') fail('Origem inválida.',403);
    rateLimit('write:'+request.socket.remoteAddress,240);
    const b=await body(request);
    const action=path.slice('/api/'.length);
    if(beta&&betaAuthRoutes.has(action)) {
      rateLimit('auth:'+request.socket.remoteAddress,35);
      if(action==='confirm') {
        signIn(response,auth.confirm(b.token),false);
        return {ok:true};
      }
      const email=auth.email(b.email);
      rateLimit(action+':'+tokenHash(email),3);
      if(action==='register') return auth.register(b,email,auth.password(b.password,b.confirmation),str(b.name,80));
      return auth.request(email,action==='request-recovery'?'recover':'verify');
    }
    if (['/api/login','/api/register','/api/recovery'].includes(path)) {
      rateLimit('auth:'+request.socket.remoteAddress,35);
      const password = validatedPassword(b.password);
      if (path==='/api/recovery') {
        if(beta) auth.password(password,b.confirmation);
        else if (password.length<10) fail('Use pelo menos 10 caracteres na senha.');
        const token=tokenHash(str(b.token,100));
        atomic(db,()=>{
          const record=db.prepare('SELECT user_id FROM recovery_tokens WHERE token=? AND expires>?').get(token,Date.now());
          if (!record) fail('Token inválido ou expirado.',401);
          db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(password),record.user_id);
          db.prepare('DELETE FROM recovery_tokens WHERE token=?').run(token);
          db.prepare('DELETE FROM sessions WHERE user_id=?').run(record.user_id);
        });
        response.setHeader('Set-Cookie',cookie('',0));
        return { ok:true };
      }
      const email=validateEmail(b.email);
      if (path==='/api/login') {
        if(beta) rateLimit('login:'+tokenHash(email),8);
        const account=db.prepare('SELECT id,password,verified_at,consent_at FROM users WHERE email=?').get(email);
        if (!validPassword(password,account?.password||dummy) || !account) fail('E-mail ou senha inválidos.',401);
        if(beta&&(!account.verified_at||!account.consent_at)) fail('Confirme seu e-mail para entrar.',403,'email_unconfirmed');
        signIn(response,account.id,b.remember===true);
      } else {
        if (password.length<10) fail('Use pelo menos 10 caracteres na senha.');
        const id=randomUUID();
        insert('users',['id','email','name','password'],[id,email,str(b.name,80),passwordHash(password)]);
        signIn(response,id,true);
      }
      return { ok:true };
    }
    if (path==='/api/logout') {
      const token=getToken(request);
      if (token) db.prepare('DELETE FROM sessions WHERE token=?').run(tokenHash(token));
      response.setHeader('Set-Cookie',cookie('',0));
      return {ok:true};
    }
    if (!user) fail('Entre na sua conta para salvar.',401,'session_required');
    if(path==='/api/profile') {
      db.prepare('UPDATE users SET name=? WHERE id=?').run(str(b.name,80),user.id);
    } else if(path==='/api/password' || path==='/api/deletion-request') {
      rateLimit('account:'+user.id,8);
      const current=db.prepare('SELECT password FROM users WHERE id=?').get(user.id).password;
      if(!validPassword(validatedPassword(b.current),current)) fail('Senha atual inválida.',403);
      if(path==='/api/password') {
        const password=auth.password(b.password,b.confirmation);
        atomic(db,()=>{
          db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(password),user.id);
          db.prepare('DELETE FROM recovery_tokens WHERE user_id=?').run(user.id);
          db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
        });
        response.setHeader('Set-Cookie',cookie('',0));
      } else {
        db.prepare('INSERT OR IGNORE INTO deletion_requests(user_id,requested_at) VALUES(?,?)').run(user.id,Date.now());
      }
    } else if (path==='/api/accounts') {
      const id=b.id?str(b.id,60):randomUUID();
      atomic(db,()=>{
        if (b.id) saveOwned('accounts',user.id,id,{program:str(b.program),rate:num(b.rate,0,100000),updated:today()});
        else {
          insert('accounts',['id','user_id','program','rate','updated'],[id,user.id,str(b.program),num(b.rate,0,100000),today()]);
          const opening=count(b.balance);
          const expiry=date(b.expiry,false);
          if (opening) insert('transactions',['id','user_id','account_id','kind','points','date','expiry','note'],[randomUUID(),user.id,id,'Ajuste positivo',opening,today(),expiry,'Saldo inicial informado']);
        }
      });
    } else if (path==='/api/transactions') ledgerAdd(user.id,b);
    else if (path==='/api/promotion') {
      if (!isAdmin(user)) fail('Acesso administrativo necessário.',403);
      savePromotion(user.id,b);
    } else if (path==='/api/preferences') {
      db.prepare('INSERT INTO preferences VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET theme=excluded.theme,alerts=excluded.alerts').run(user.id,choice(b.theme,['light','dark']),choice(b.alerts,[0,1]));
    } else if (path==='/api/read') {
      db.prepare('INSERT OR IGNORE INTO notification_reads VALUES(?,?)').run(user.id,str(b.key,200));
    } else if (path==='/api/remove') {
      const table=choice(b.table,Object.keys(editable));
      if (!db.prepare(`DELETE FROM ${table} WHERE user_id=? AND id=?`).run(user.id,str(b.id,60)).changes) fail('Registro não encontrado.',404);
    } else {
      const key=path.split('/')[2];
      if (path!=='/api/'+key || !Object.hasOwn(editable,key)) fail('Rota não encontrada.',404);
      saveOwned(key,user.id,b.id?str(b.id,60):null,editable[key](b));
    }
    return {ok:true};
  }
  const handle=async(request,response)=>{
    if(secure) response.setHeader('Strict-Transport-Security','max-age=31536000');
    response.setHeader('X-Content-Type-Options','nosniff');
    response.setHeader('Referrer-Policy','no-referrer');
    response.setHeader('X-Frame-Options','DENY');
    response.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
    try {
      const path=new URL(request.url,'http://localhost').pathname;
      if(path==='/healthz' && request.method==='GET') {
        db.prepare('SELECT 1').get();
        response.setHeader('Cache-Control','no-store');
        response.end('ok');
        return;
      }
      if (path.startsWith('/api/')) {
        response.setHeader('Content-Type','application/json; charset=utf-8');
        response.setHeader('Cache-Control','no-store');
        response.end(JSON.stringify(await api(request,response,path)));
        return;
      }
      const file=Object.hasOwn(assets,path) && assets[path];
      if (!file || !['GET','HEAD'].includes(request.method)) fail('Página não encontrada.',404);
      const bytes=await readFile(new URL(file[0],import.meta.url));
      response.setHeader('Content-Type',file[1]);
      if(path==='/') response.setHeader('Cache-Control','no-store');
      const content=beta&&path==='/'?bytes.toString().replace('</head>','<meta name="mileradar-beta" content="true"></head>'):bytes;
      response.end(request.method==='HEAD'?undefined:content);
    } catch(error) {
      const isDuplicate=error.errcode===2067 || error.errcode===1555;
      response.statusCode=error.status || (isDuplicate?409:500);
      if (response.statusCode===500) console.error(error);
      response.setHeader('Content-Type','application/json; charset=utf-8');
      response.end(JSON.stringify({error:error.status?error.message:isDuplicate?'Já existe um registro equivalente.':'Não foi possível concluir. Tente novamente.',code:error.status?error.code:undefined}));
    }
  };
  return { handle, close:()=>db.close() };
}
