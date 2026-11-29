import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function openDatabase(path = process.env.DATABASE_PATH || './data/mileradar.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive:true, mode:0o700 });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  atomic(db, () => {
    if (!db.prepare('PRAGMA user_version').get().user_version) {
      db.exec(readFileSync(new URL('../migrations/001_initial.sql',import.meta.url),'utf8'));
      db.exec('PRAGMA user_version=1');
    }
  });
  return db;
}
export function atomic(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
export const tokenHash = token => createHash('sha256').update(token).digest('hex');
export const randomToken = () => randomBytes(32).toString('base64url');
export const passwordHash = (password, salt = randomBytes(16).toString('hex')) => salt + ':' + scryptSync(password,salt,64).toString('hex');
export function validPassword(password, hash) {
  return timingSafeEqual(Buffer.from(passwordHash(password,hash.split(':')[0])),Buffer.from(hash));
}
