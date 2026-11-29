import { randomUUID } from 'node:crypto';
import { atomic, passwordHash, randomToken, tokenHash } from './db.mjs';

const day=86400000;
export const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
export const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const betaAuthRoutes=new Set(['register','confirm','request-confirmation','request-recovery']);

export function createBetaAuth({ db, origin, mailer, termsVersion, error }) {
  function requireMailer() {
    if(!mailer) error('O envio de e-mails ainda está indisponível.',503,'mail_unavailable');
  }
  function deliver(to,type,route,token) {
    // Links ficam fora dos logs HTTP e só são consumidos após uma ação no formulário.
    setImmediate(async()=>{
      try { await mailer({to,type,link:origin+'/#'+route+'/'+token}); }
      catch { console.error('Falha no envio de e-mail transacional do MileRadar.'); }
    });
  }
  function tokenInput(token) {
    if(typeof token!=='string'||!tokenPattern.test(token)) error('Link inválido ou expirado.',401);
    return tokenHash(token);
  }
  function issue(userId,kind) {
    const table=kind==='verify'?'verification_tokens':'recovery_tokens';
    const token=randomToken();
    db.prepare(`DELETE FROM ${table} WHERE user_id=?`).run(userId);
    db.prepare(`INSERT INTO ${table} (token,user_id,expires) VALUES(?,?,?)`).run(tokenHash(token),userId,Date.now()+(kind==='verify'?day:30*60000));
    return token;
  }
  return {
    email(value) {
      if(typeof value!=='string'||value.trim().length>254||!emailPattern.test(value.trim())) error('Informe um e-mail válido.');
      return value.trim().toLowerCase();
    },
    password(value,confirmation) {
      if(typeof value!=='string'||value.length<12||value.length>128||!value.trim()) error('Use de 12 a 128 caracteres na senha.');
      if(value!==confirmation) error('A confirmação precisa ser igual à senha.');
      return value;
    },
    register(input,email,password,name) {
      requireMailer();
      if(input.accepted!==true) error('Aceite os termos e a política de privacidade para continuar.');
      const hash=tokenInput(input.invite);
      const token=atomic(db,()=>{
        const invite=db.prepare('SELECT email FROM invites WHERE token=? AND expires>? AND used_at IS NULL').get(hash,Date.now());
        if(invite?.email!==email) error('O convite não está válido para este e-mail.',403);
        if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) return null;
        const id=randomUUID();
        db.prepare('INSERT INTO users (id,email,name,password,consent_at,consent_version) VALUES(?,?,?,?,?,?)')
          .run(id,email,name,passwordHash(password),Date.now(),termsVersion);
        db.prepare('UPDATE invites SET used_at=? WHERE token=?').run(Date.now(),hash);
        return issue(id,'verify');
      });
      if(token) deliver(email,'verify','confirmar',token);
      return {ok:true,confirmationRequired:true};
    },
    request(email,kind) {
      requireMailer();
      const row=db.prepare('SELECT id,verified_at,consent_at FROM users WHERE email=?').get(email);
      const eligible=row?.consent_at && (kind==='verify'?!row.verified_at:row.verified_at);
      if(eligible) {
        const token=atomic(db,()=>issue(row.id,kind));
        deliver(email,kind,kind==='verify'?'confirmar':'nova-senha',token);
      }
      return {ok:true};
    },
    confirm(token) {
      const hash=tokenInput(token);
      return atomic(db,()=>{
        const row=db.prepare('DELETE FROM verification_tokens WHERE token=? AND expires>? RETURNING user_id').get(hash,Date.now());
        if(!row) error('Link inválido ou expirado. Solicite uma nova confirmação.',401);
        db.prepare('UPDATE users SET verified_at=? WHERE id=?').run(Date.now(),row.user_id);
        return row.user_id;
      });
    }
  };
}
