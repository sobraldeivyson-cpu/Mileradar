import { DatabaseSync, backup } from 'node:sqlite';
import { closeSync, openSync, rmSync } from 'node:fs';

export function inspectSnapshot(path) {
  const db=new DatabaseSync(path,{readOnly:true});
  try {
    db.exec('PRAGMA query_only=ON;');
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok' || db.prepare('PRAGMA foreign_key_check').get())
      throw new Error('A verificação do SQLite encontrou inconsistências.');
    const version=db.prepare('PRAGMA user_version').get().user_version;
    if(version<1 || !db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get())
      throw new Error('O arquivo não contém um banco do MileRadar.');
    return version;
  } finally { db.close(); }
}

export async function copyDatabase(source,destination) {
  const sourceDb=new DatabaseSync(source,{readOnly:true});
  let created=false;
  try {
    closeSync(openSync(destination,'wx',0o600));
    created=true;
    await backup(sourceDb,destination);
    return inspectSnapshot(destination);
  } catch(error) {
    if(created) rmSync(destination,{force:true});
    throw error;
  } finally { sourceDb.close(); }
}
