CREATE TABLE farm_items (
 owner TEXT NOT NULL REFERENCES farms(owner), id TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>0),
 kind TEXT NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL REFERENCES users(id), created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(owner,id,revision)
);
CREATE INDEX by_whole_farm ON farm_items(owner,kind,id,revision);
CREATE TABLE farm_approvals (
 owner TEXT NOT NULL REFERENCES farms(owner), fingerprint TEXT NOT NULL, actor TEXT NOT NULL REFERENCES users(id),
 body TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(owner,fingerprint)
);
CREATE TABLE recovery_tokens (owner TEXT PRIMARY KEY REFERENCES users(id), fingerprint TEXT UNIQUE NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
