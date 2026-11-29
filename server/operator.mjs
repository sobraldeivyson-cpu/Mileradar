import { openDatabase } from './db.mjs';
import { grantAdmin, createRecoveryToken } from './operations.mjs';
const [operation,email] = process.argv.slice(2);
if (!email || !['admin','recovery'].includes(operation)) {
  console.error('Uso: npm run admin -- email ou npm run recovery -- email');
  process.exit(1);
}
const db = openDatabase();
try {
  if (operation === 'admin') {
    grantAdmin(db,email);
    console.log('Permissão administrativa concedida.');
  } else {
    const token = createRecoveryToken(db,email);
    console.log('Token de uso único, válido por 30 minutos. Entregue por um canal verificado:\n'+token);
  }
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
} finally { db.close(); }
