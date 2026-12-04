import { loadConfig } from './config.mjs';
import { openDatabase } from './db.mjs';
import { grantAdmin, createRecoveryToken, createInvite } from './operations.mjs';
const [operation,email] = process.argv.slice(2);
if (!email || !['admin','recovery','invite'].includes(operation)) {
  console.error('Uso: npm run admin -- email ou npm run recovery -- email ou npm run invite -- email');
  process.exit(1);
}
process.umask(0o077);
const db = openDatabase();
try {
  if (operation === 'admin') {
    grantAdmin(db,email);
    console.log('Permissão administrativa concedida.');
  } else if(operation==='invite') {
    const {appOrigin}=loadConfig();
    if(!appOrigin) throw new Error('Configure APP_ORIGIN antes de emitir convites.');
    const token=createInvite(db,email);
    console.log('Convite individual, válido por sete dias. Envie por um canal privado:\n'+appOrigin+'/#convite/'+token);
  } else {
    if(process.env.MILERADAR_BETA==='1') throw new Error('A beta usa a recuperação via e-mail.');
    const token = createRecoveryToken(db,email);
    console.log('Token de uso único, válido por 30 minutos. Entregue por um canal verificado:\n'+token);
  }
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
} finally { db.close(); }
