import { copyDatabase, inspectSnapshot } from '../server/snapshots.mjs';
const [operation,first,second]=process.argv.slice(2);
process.umask(0o077);
try {
  if(operation==='backup'&&first&&!second) {
    const version=await copyDatabase(process.env.DATABASE_PATH||'./data/mileradar.sqlite',first);
    console.log('Backup íntegro. Versão do banco:',version);
  } else if(operation==='restore'&&first&&second) {
    inspectSnapshot(first);
    const version=await copyDatabase(first,second);
    console.log('Restauração em um novo arquivo verificada. Versão do banco:',version);
  } else throw new Error('Uso: npm run backup -- arquivo-novo.sqlite ou npm run restore -- backup.sqlite arquivo-novo.sqlite');
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
}
