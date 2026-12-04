import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { setImmediate } from 'node:timers/promises';
import { createApplication } from '../server/application.mjs';
import { openDatabase, tokenHash } from '../server/db.mjs';
import { createInvite, grantAdmin } from '../server/operations.mjs';
import { loadConfig } from '../server/config.mjs';
import { copyDatabase, inspectSnapshot } from '../server/snapshots.mjs';
import { today, dateAfter } from '../lib/domain.mjs';

const origin='https://mileradar.zulko.com.br';
const legal={version:'beta-teste',terms:'https://example.test/termos',privacy:'https://example.test/privacidade'};
const ownerEmail='owner@example.test';

test('Beta exige origem segura e volume com caminho absoluto',()=>{
  const env={
    NODE_ENV:'production',MILERADAR_BETA:'1',COOKIE_SECURE:'1',APP_ORIGIN:origin,DATABASE_PATH:'/var/data/mileradar.sqlite',
    MILERADAR_OWNER_EMAIL:ownerEmail,MILERADAR_TERMS_VERSION:legal.version,MILERADAR_TERMS_URL:legal.terms,MILERADAR_PRIVACY_URL:legal.privacy
  };
  assert.throws(()=>loadConfig({...env,MILERADAR_BETA:'0'}),/exige/);
  assert.throws(()=>loadConfig({...env,APP_ORIGIN:'http://mileradar.zulko.com.br'}),/HTTPS/);
  assert.throws(()=>loadConfig({...env,DATABASE_PATH:'./dados.sqlite'}),/absoluto/);
  assert.equal(loadConfig(env).beta,true);
  const renderEnv={...env,RENDER:'true',RENDER_EXTERNAL_URL:'https://mileradar-teste.onrender.com'};
  assert.equal(loadConfig({...renderEnv,APP_ORIGIN:''}).appOrigin,renderEnv.RENDER_EXTERNAL_URL);
  assert.equal(loadConfig(renderEnv).appOrigin,origin);
  assert.throws(()=>loadConfig({...renderEnv,APP_ORIGIN:'',RENDER_EXTERNAL_URL:'http://mileradar-teste.onrender.com'}),/HTTPS/);
  assert.throws(()=>loadConfig({...env,APP_ORIGIN:''}),/HTTPS/);
});

test('Beta protege convites, confirmação, sessões, recuperação, perfil e conteúdo privado', async t=>{
  const directory=mkdtempSync(join(tmpdir(),'mileradar-beta-'));
  const databasePath=join(directory,'production.sqlite');
  const mails=[];
  const app=createApplication({ databasePath, appOrigin:origin, secure:true, beta:true, legal, ownerEmail, mailer:async mail=>mails.push(mail) });
  const db=openDatabase(databasePath);
  t.after(()=>{app.close();db.close();rmSync(directory,{recursive:true,force:true});});
  function token(mail) { return mail?.link.split('/').at(-1); }
  async function call(path,body,cookie) {
    const request=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
    Object.assign(request,{method:body===undefined?'GET':'POST',url:'/api/'+path,
      headers:{origin,'content-type':'application/json',cookie},socket:{remoteAddress:'127.0.0.1'}});
    const response={statusCode:200,headers:{},setHeader(key,value){this.headers[key]=value;},end(out){this.data=JSON.parse(out);}};
    await app.handle(request,response);
    const session=response.headers['Set-Cookie'];
    return {body:response.data,status:response.statusCode,session,cookie:session?.split(';')[0]};
  }
  const password='frase-exclusiva-252013';
  const registration={name:'Pessoa de teste',email:ownerEmail,password,confirmation:password,accepted:true};
  const userEmail='beta@example.test';
  const ownerInvite=createInvite(db,ownerEmail);
  const betaInvite=createInvite(db,userEmail);
  assert.equal((await call('register',{...registration,invite:ownerInvite,accepted:false})).status,400);
  assert.equal((await call('register',{...registration,invite:betaInvite})).status,403);
  const start=await call('register',{...registration,invite:ownerInvite,role:'admin'});
  assert.equal(start.cookie,undefined);
  assert.equal(start.body.confirmationRequired,true);
  await setImmediate();
  assert.match(mails[0].link,/^https:\/\/mileradar\.zulko\.com\.br\/#confirmar\//);
  assert.equal((await call('login',{email:ownerEmail,password})).body.code,'email_unconfirmed');
  const confirmed=await call('confirm',{token:token(mails[0])});
  assert.match(confirmed.session,/^__Host-mile_session=.*HttpOnly; SameSite=Lax; Secure$/);
  assert.equal((await call('confirm',{token:token(mails[0])})).status,401);
  const owner=confirmed.cookie;
  assert.equal((await call('admin',undefined,owner)).status,403);
  grantAdmin(db,ownerEmail);
  assert.equal((await call('admin',undefined,owner)).status,200);
  await call('register',{...registration,email:userEmail,invite:betaInvite});
  await setImmediate();
  const secondary=(await call('confirm',{token:token(mails[1])})).cookie;
  assert.equal((await call('state',undefined,secondary)).body.accounts.length,0);
  assert.equal((await call('accounts',{program:'Esfera',rate:30,balance:7000},owner)).status,200);
  assert.deepEqual((await call('export',undefined,secondary)).body.accounts,[]);
  const campaign={title:'Teste isolado',category:'Transferência bonificada',program:'Livelo',benefit:'Até 80% de bônus',percent:80,starts:today(),ends:dateAfter(today(),3),official:'https://example.test/regulamento',conditions:'Cadastro obrigatório',evidence:'Evidência isolada de teste',status:'approved',audience:'owner'};
  assert.equal((await call('promotion',campaign,owner)).status,200);
  assert.equal((await call('state',undefined,owner)).body.promotions.length,1);
  assert.deepEqual((await call('state',undefined,secondary)).body.promotions,[]);
  assert.deepEqual((await call('state')).body.promotions,[]);
  assert.equal((await call('promotion',{...campaign,id:(await call('state',undefined,owner)).body.promotions[0].id,audience:'beta'},owner)).status,200);
  assert.equal((await call('state',undefined,secondary)).body.promotions.length,1);
  assert.deepEqual((await call('state')).body.promotions,[]);
  assert.equal((await call('profile',{name:'Novo nome'},secondary)).status,200);
  assert.equal((await call('deletion-request',{current:password},secondary)).status,200);
  assert.equal((await call('export',undefined,secondary)).body.deletionRequested,true);
  assert.equal((await call('export',undefined,secondary)).body.user.name,'Novo nome');
  assert.equal((await call('admin',undefined,owner)).body.users.some(row=>row.requested_at),true);

  assert.deepEqual((await call('request-recovery',{email:'unknown@example.test'})).body,{ok:true});
  assert.deepEqual((await call('request-recovery',{email:userEmail})).body,{ok:true});
  await setImmediate();
  assert.equal(mails.length,3);
  assert.match(mails[2].link,/#nova-senha\//);
  const reset={token:token(mails[2]),password:'senha-nova-exclusiva',confirmation:'senha-nova-exclusiva'};
  assert.equal(db.prepare('SELECT token FROM recovery_tokens').get().token,tokenHash(reset.token));
  assert.equal((await call('recovery',reset)).status,200);
  assert.equal((await call('recovery',reset)).status,401);
  const expired=await call('state',undefined,secondary);
  assert.equal(expired.body.auth.expired,true);
  const login=await call('login',{email:userEmail,password:reset.password,remember:true});
  assert.match(login.session,/Max-Age=604800/);
  assert.equal((await call('logout',{},login.cookie)).status,200);
  assert.equal((await call('state',undefined,login.cookie)).body.user,null);
  assert.equal((await call('export')).status,401);

  const backup=join(directory,'backup.sqlite');
  const restored=join(directory,'restored.sqlite');
  assert.equal(await copyDatabase(databasePath,backup),2);
  assert.equal(await copyDatabase(backup,restored),2);
  assert.equal(inspectSnapshot(restored),2);
  const restoredDb=openDatabase(restored);
  assert.equal(restoredDb.prepare('SELECT count(*) AS n FROM users').get().n,2);
  assert.equal(restoredDb.prepare('SELECT sum(points) AS n FROM transactions').get().n,7000);
  restoredDb.close();
  await assert.rejects(copyDatabase(backup,restored),{code:'EEXIST'});
});
