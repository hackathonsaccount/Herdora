CREATE TABLE users (
 id TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('farmer','vet','practice','admin')), email TEXT UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
 hash TEXT, scope TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'Active', profile TEXT NOT NULL DEFAULT '{}',created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX by_scope ON users(scope,role);
--> statement-breakpoint
CREATE TABLE sessions (id TEXT PRIMARY KEY, principal TEXT NOT NULL REFERENCES users(id), current_user_id TEXT NOT NULL REFERENCES users(id), visitor TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE attempts (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE farms (owner TEXT PRIMARY KEY REFERENCES users(id), name TEXT NOT NULL, location TEXT NOT NULL, country TEXT NOT NULL, species TEXT NOT NULL, size INTEGER);
--> statement-breakpoint
CREATE TABLE groups_ (owner TEXT NOT NULL REFERENCES farms(owner),name TEXT NOT NULL COLLATE NOCASE,PRIMARY KEY(owner,name));
--> statement-breakpoint
CREATE TABLE staff (practice TEXT NOT NULL REFERENCES users(id),vet TEXT NOT NULL REFERENCES users(id),permission TEXT NOT NULL,PRIMARY KEY(practice,vet));
--> statement-breakpoint
CREATE TABLE animals (
 id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES farms(owner),name TEXT NOT NULL,tag TEXT NOT NULL COLLATE NOCASE, species TEXT NOT NULL, breed TEXT NOT NULL,
 herd TEXT NOT NULL, status TEXT NOT NULL, details TEXT NOT NULL, photo TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(owner,tag), UNIQUE(owner,id), FOREIGN KEY(owner,herd) REFERENCES groups_(owner,name)
);
--> statement-breakpoint
CREATE TABLE appointments (
 id TEXT PRIMARY KEY, farmer TEXT NOT NULL,vet TEXT NOT NULL REFERENCES users(id),animal TEXT NOT NULL, start TEXT NOT NULL,service TEXT NOT NULL,concern TEXT NOT NULL,status TEXT NOT NULL,
 price INTEGER NOT NULL, commission REAL NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP,updated TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(farmer,animal) REFERENCES animals(owner,id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX reserve ON appointments(vet,start) WHERE status NOT IN ('Cancelled','No-show');
--> statement-breakpoint
CREATE UNIQUE INDEX reserve_animal ON appointments(animal,start) WHERE status NOT IN ('Cancelled','No-show');
--> statement-breakpoint
CREATE INDEX by_farmer ON appointments(farmer,animal);
--> statement-breakpoint
CREATE TABLE records (
 id TEXT PRIMARY KEY,animal TEXT NOT NULL REFERENCES animals(id),author TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,day TEXT NOT NULL,description TEXT NOT NULL,
 due TEXT,notes TEXT NOT NULL,appointment TEXT UNIQUE REFERENCES appointments(id),created TEXT DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX by_animal ON records(animal,day);
--> statement-breakpoint
CREATE TABLE messages (id TEXT PRIMARY KEY,appointment TEXT NOT NULL REFERENCES appointments(id),author TEXT NOT NULL REFERENCES users(id),body TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE notices (id TEXT PRIMARY KEY, recipient TEXT NOT NULL REFERENCES users(id),body TEXT NOT NULL,link TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE INDEX by_recipient ON notices(recipient,created);
--> statement-breakpoint
CREATE TABLE receipts (recipient TEXT NOT NULL REFERENCES users(id),notice TEXT NOT NULL,PRIMARY KEY(recipient,notice));
--> statement-breakpoint
CREATE TABLE plans (scope TEXT NOT NULL,name TEXT NOT NULL,price INTEGER NOT NULL,PRIMARY KEY(scope,name));
--> statement-breakpoint
CREATE TABLE subscriptions (subscriber TEXT PRIMARY KEY REFERENCES users(id),plan TEXT NOT NULL,status TEXT NOT NULL,updated TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE transactions_ (id TEXT PRIMARY KEY, subscriber TEXT NOT NULL REFERENCES users(id),label TEXT NOT NULL,price INTEGER NOT NULL,appointment TEXT UNIQUE REFERENCES appointments(id),status TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE audit (id TEXT PRIMARY KEY,author TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,target TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE inbox (id TEXT PRIMARY KEY, email TEXT NOT NULL, body TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
