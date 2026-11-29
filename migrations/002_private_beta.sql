ALTER TABLE users ADD COLUMN verified_at INTEGER;
ALTER TABLE users ADD COLUMN consent_at INTEGER;
ALTER TABLE users ADD COLUMN consent_version TEXT;

CREATE TABLE invites (
  email TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  expires INTEGER NOT NULL,
  used_at INTEGER
);
CREATE TABLE verification_tokens (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE TABLE deletion_requests (
  user_id TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  requested_at INTEGER NOT NULL
);

ALTER TABLE promotions ADD COLUMN audience TEXT NOT NULL DEFAULT 'owner'
  CHECK (audience IN ('owner','beta'));
INSERT INTO promotion_sources (id,name,url,permission)
  VALUES ('md','Melhores Destinos','https://www.melhoresdestinos.com.br/feed','Acesso automatizado restrito segundo verificação anterior. Fonte desativada.');
CREATE INDEX sessions_by_user ON sessions(user_id,expires);
CREATE INDEX recovery_by_user ON recovery_tokens(user_id,expires);
CREATE INDEX promotions_visibility ON promotions(audience,status,ends);
CREATE INDEX cards_by_user ON cards(user_id);
CREATE INDEX clubs_by_user ON clubs(user_id);
CREATE INDEX goals_by_user ON goals(user_id);
CREATE INDEX points_audits_by_user ON points_audits(user_id);
