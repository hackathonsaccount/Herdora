ALTER TABLE one_turns ADD COLUMN topic TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE one_turns ADD COLUMN focus TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
CREATE INDEX turns_expiration ON one_turns(expires);
--> statement-breakpoint
CREATE INDEX care_by_subject ON records(animal,kind,day);
--> statement-breakpoint
CREATE INDEX linked_ledger ON cashbook(owner,animal,day);
--> statement-breakpoint
CREATE INDEX visit_by_subject ON appointments(farmer,animal,start);
--> statement-breakpoint
CREATE INDEX review_tasks ON farm_tasks(owner,animal,due,title);
--> statement-breakpoint
CREATE TABLE one_batches (
 id TEXT PRIMARY KEY REFERENCES applied_drafts(id),
 owner TEXT NOT NULL REFERENCES farms(owner),
 actor TEXT NOT NULL REFERENCES users(id),
 size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 12),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE batch_tasks (
 batch TEXT NOT NULL REFERENCES one_batches(id),
 task TEXT NOT NULL UNIQUE REFERENCES farm_tasks(id),
 PRIMARY KEY(batch,task)
);
