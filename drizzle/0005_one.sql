CREATE TABLE farm_tasks (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES farms(owner),animal TEXT,
 title TEXT NOT NULL,due TEXT NOT NULL,done TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(owner,animal) REFERENCES animals(owner,id)
);
--> statement-breakpoint
CREATE INDEX tasks_by_farm ON farm_tasks(owner,done,due);
--> statement-breakpoint
CREATE TABLE cashbook (
 id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES farms(owner),direction TEXT NOT NULL CHECK(direction IN ('Income','Expense')),
 category TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>0),currency TEXT NOT NULL,day TEXT NOT NULL,memo TEXT NOT NULL,
 created TEXT DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX cashbook_by_farm ON cashbook(owner,day);
--> statement-breakpoint
CREATE TABLE action_drafts (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES farms(owner), intent TEXT NOT NULL,payload TEXT NOT NULL,expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX draft_expiry ON action_drafts(expires);
--> statement-breakpoint
CREATE TABLE data_requests (
 id TEXT PRIMARY KEY,owner TEXT NOT NULL UNIQUE REFERENCES users(id),state TEXT NOT NULL DEFAULT 'Requested', created TEXT DEFAULT CURRENT_TIMESTAMP
);
