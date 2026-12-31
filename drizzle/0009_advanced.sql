CREATE TABLE one_preferences(owner TEXT REFERENCES farms(owner),actor TEXT REFERENCES users(id),vet_cap INTEGER,supply_cap INTEGER,watch TEXT,PRIMARY KEY(owner,actor), FOREIGN KEY(owner,watch) REFERENCES animals(owner,id));
--> statement-breakpoint
CREATE TABLE feed_counts(id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES farms(owner),actor TEXT NOT NULL REFERENCES users(id), revision INTEGER NOT NULL, day TEXT NOT NULL, product TEXT NOT NULL,stock INTEGER NOT NULL CHECK(stock>=0),daily INTEGER NOT NULL CHECK(daily>0),lead INTEGER NOT NULL, buffer INTEGER NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),currency TEXT NOT NULL,heads INTEGER NOT NULL CHECK(heads>0),UNIQUE(owner,revision));
--> statement-breakpoint
CREATE TABLE twin_plans(id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES farms(owner),actor TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,body TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX saved_by_actor ON twin_plans(owner,actor);
--> statement-breakpoint
CREATE TABLE one_rounds(id TEXT PRIMARY KEY REFERENCES applied_drafts(id),owner TEXT NOT NULL REFERENCES farms(owner),actor TEXT NOT NULL REFERENCES users(id),day TEXT NOT NULL,summary TEXT NOT NULL,UNIQUE(owner,day,summary));
--> statement-breakpoint
CREATE INDEX observations_by_day ON records(kind,day,animal);
