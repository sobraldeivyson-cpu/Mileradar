CREATE TABLE users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin'))
);
CREATE TABLE sessions (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE TABLE recovery_tokens (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE TABLE accounts (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
  program TEXT NOT NULL, rate REAL NOT NULL CHECK(rate >= 0), updated TEXT NOT NULL,
  UNIQUE(id,user_id), UNIQUE(user_id,program COLLATE NOCASE)
);
CREATE TABLE transactions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, account_id TEXT NOT NULL,
  kind TEXT NOT NULL, points INTEGER NOT NULL CHECK(points <> 0), date TEXT NOT NULL,
  expiry TEXT, note TEXT NOT NULL, savings REAL NOT NULL DEFAULT 0 CHECK(savings >= 0),
  FOREIGN KEY(account_id,user_id) REFERENCES accounts(id,user_id) ON DELETE CASCADE
);
CREATE INDEX transactions_account ON transactions(user_id,account_id,date);
CREATE TABLE cards (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
  bank TEXT NOT NULL, name TEXT NOT NULL, network TEXT NOT NULL, tier TEXT NOT NULL,
  program TEXT NOT NULL, rate REAL NOT NULL, currency TEXT NOT NULL, spend REAL NOT NULL,
  fee REAL NOT NULL, dollar REAL NOT NULL, renewal TEXT, benefits TEXT NOT NULL, lounges TEXT NOT NULL
);
CREATE TABLE clubs (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
  program TEXT NOT NULL, plan TEXT NOT NULL, fee REAL NOT NULL, points INTEGER NOT NULL,
  joined TEXT, renewal TEXT, term TEXT NOT NULL, benefits TEXT NOT NULL
);
CREATE TABLE goals (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
  origin TEXT NOT NULL, destination TEXT NOT NULL, date TEXT NOT NULL, flexibility INTEGER NOT NULL,
  passengers INTEGER NOT NULL, cabin TEXT NOT NULL, budget REAL NOT NULL, target INTEGER NOT NULL,
  balance INTEGER NOT NULL, monthly INTEGER NOT NULL, program TEXT NOT NULL
);
CREATE TABLE points_audits (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
  merchant TEXT NOT NULL, program TEXT NOT NULL, amount REAL NOT NULL, multiplier REAL NOT NULL,
  expected INTEGER NOT NULL, received INTEGER, due TEXT NOT NULL, receipt TEXT
);
CREATE TABLE preferences (
  user_id TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'light', alerts INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE notification_reads (
  user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE, key TEXT NOT NULL,
  PRIMARY KEY(user_id,key)
);
CREATE TABLE promotion_sources (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL UNIQUE, permission TEXT NOT NULL
);
INSERT INTO promotion_sources VALUES
  ('ppv','Pontos pra Voar','https://pontospravoar.com/feed/','Referências limitadas. Autorização comercial pendente.'),
  ('pdp','Passageiro de Primeira','https://passageirodeprimeira.com/feed/','Indexação limitada. Restrições de IA pendentes de revisão.'),
  ('mc','Melhores Cartões','https://www.melhorescartoes.com.br/feed/','Permissão pendente de esclarecimento.'),
  ('fdm','Farejador de Milhas','https://farejadordemilhas.com.br/rss.xml','Coleta automatizada bloqueada segundo verificação anterior.');
CREATE TABLE promotions (
  id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, category TEXT NOT NULL,
  program TEXT NOT NULL, benefit TEXT NOT NULL, percent REAL, starts TEXT, ends TEXT,
  official TEXT, conditions TEXT, evidence TEXT, status TEXT NOT NULL CHECK(status IN ('candidate','approved','rejected')),
  updated TEXT NOT NULL
);
CREATE TABLE promotion_versions (
  id INTEGER PRIMARY KEY, promotion_id TEXT NOT NULL REFERENCES promotions,
  actor TEXT NOT NULL REFERENCES users, snapshot TEXT NOT NULL, created TEXT NOT NULL
);
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY, actor TEXT NOT NULL REFERENCES users, action TEXT NOT NULL,
  target TEXT NOT NULL, created TEXT NOT NULL
);
