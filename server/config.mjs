import { isAbsolute } from 'node:path';
import { emailPattern } from './beta-auth.mjs';
import { resendMailer } from './mail.mjs';

export function loadConfig(env=process.env) {
  const beta=env.MILERADAR_BETA==='1';
  const secure=env.COOKIE_SECURE==='1';
  const appOrigin=env.APP_ORIGIN?.trim() || (env.RENDER==='true' ? env.RENDER_EXTERNAL_URL : undefined);
  if(env.NODE_ENV==='production' && !beta) throw new Error('A publicação exige MILERADAR_BETA=1.');
  let legal;
  let ownerEmail;
  if(beta) {
    const origin=URL.parse(appOrigin||'');
    if(!secure || origin?.protocol!=='https:' || origin.origin!==appOrigin) throw new Error('Configure a origem HTTPS exata e cookies seguros.');
    if(!isAbsolute(env.DATABASE_PATH||'')) throw new Error('Informe o caminho absoluto do banco no volume persistente.');
    ownerEmail=env.MILERADAR_OWNER_EMAIL?.trim().toLowerCase();
    if(!emailPattern.test(ownerEmail||'')) throw new Error('Informe o e-mail do proprietário no ambiente.');
    const version=env.MILERADAR_TERMS_VERSION?.trim();
    const urls=[env.MILERADAR_TERMS_URL,env.MILERADAR_PRIVACY_URL];
    if(!version || !urls.every(value=>{try{return new URL(value).protocol==='https:';}catch{return false;}}))
      throw new Error('Configure os endereços HTTPS e a versão dos documentos de privacidade revisados.');
    legal={version,terms:urls[0],privacy:urls[1]};
  }
  return {
    beta,secure,appOrigin,legal,ownerEmail,databasePath:env.DATABASE_PATH,
    mailer:resendMailer({apiKey:env.RESEND_API_KEY,from:env.MILERADAR_FROM_EMAIL})
  };
}
