import { randomToken, tokenHash, atomic } from './db.mjs';

function userByEmail(db,email) {
  const user = db.prepare('SELECT id FROM users WHERE email=?').get(email.toLowerCase());
  if (!user) throw new Error('Conta não encontrada.');
  return user.id;
}
export function grantAdmin(db,email) {
  const id = userByEmail(db,email);
  atomic(db,()=>{
    db.prepare("UPDATE users SET role='admin' WHERE id=?").run(id);
    db.prepare('INSERT INTO audit_logs (actor,action,target,created) VALUES (?,?,?,?)').run(id,'operator:grant-admin',id,new Date().toISOString());
  });
}
export function createRecoveryToken(db,email) {
  const id = userByEmail(db,email);
  const token = randomToken();
  atomic(db, () => {
    db.prepare('DELETE FROM recovery_tokens WHERE user_id=?').run(id);
    db.prepare('INSERT INTO recovery_tokens VALUES(?,?,?)').run(tokenHash(token),id,Date.now()+30*60000);
  });
  return token;
}

export function createInvite(db,email) {
  email=email.trim().toLowerCase();
  if(email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Informe um e-mail válido.');
  const token=randomToken();
  atomic(db,()=>{
    if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email)) throw new Error('Já existe uma conta para este e-mail.');
    db.prepare(`INSERT INTO invites (email,token,expires) VALUES(?,?,?)
      ON CONFLICT(email) DO UPDATE SET token=excluded.token,expires=excluded.expires,used_at=NULL`)
      .run(email,tokenHash(token),Date.now()+7*86400000);
  });
  return token;
}
