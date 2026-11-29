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
