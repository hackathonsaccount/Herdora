CREATE TABLE farm_members (
 farm TEXT NOT NULL REFERENCES farms(owner), actor TEXT NOT NULL REFERENCES users(id),
 access TEXT NOT NULL CHECK(access IN ('Owner','Manager','Worker')), status TEXT NOT NULL CHECK(status IN ('Invited','Active','Revoked')),
 PRIMARY KEY(farm,actor)
);
--> statement-breakpoint
CREATE INDEX membership_by_actor ON farm_members(actor,status);
--> statement-breakpoint
CREATE TABLE farm_focus (session TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,farm TEXT NOT NULL REFERENCES farms(owner));
--> statement-breakpoint
CREATE TABLE one_turns (
 id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES farms(owner),actor TEXT NOT NULL REFERENCES users(id),session TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
 animal TEXT, question TEXT NOT NULL,answer TEXT NOT NULL,expires INTEGER NOT NULL,FOREIGN KEY(owner,animal) REFERENCES animals(owner,id)
);
--> statement-breakpoint
CREATE INDEX thread_access ON one_turns(session,owner,actor,expires);
--> statement-breakpoint
CREATE TABLE one_events (
 id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES farms(owner),actor TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,stage TEXT NOT NULL,
 elapsed INTEGER NOT NULL DEFAULT 0,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX event_lookup ON one_events(owner,created);
--> statement-breakpoint
ALTER TABLE action_drafts ADD COLUMN actor TEXT;
--> statement-breakpoint
ALTER TABLE action_drafts ADD COLUMN session TEXT;
--> statement-breakpoint
ALTER TABLE action_drafts ADD COLUMN started INTEGER;
--> statement-breakpoint
CREATE TABLE applied_drafts (id TEXT PRIMARY KEY, actor TEXT NOT NULL REFERENCES users(id), created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
ALTER TABLE cashbook ADD COLUMN animal TEXT REFERENCES animals(id);
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN minimum INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN delivery TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN stock TEXT NOT NULL DEFAULT 'Ask supplier';
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN shipping INTEGER;
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN expires TEXT;
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN eta TEXT;
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN terms TEXT;
--> statement-breakpoint
CREATE TABLE farm_links (
 owner TEXT NOT NULL REFERENCES farms(owner), animal TEXT NOT NULL, enquiry TEXT NOT NULL REFERENCES enquiries(id), created TEXT DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(owner,enquiry),FOREIGN KEY(owner,animal) REFERENCES animals(owner,id)
);
--> statement-breakpoint
CREATE TABLE market_rules (scope TEXT NOT NULL,country TEXT NOT NULL,category TEXT NOT NULL,rate INTEGER NOT NULL CHECK(rate BETWEEN 0 AND 100),PRIMARY KEY(scope,country,category));
--> statement-breakpoint
CREATE TABLE consent_limits (appointment TEXT PRIMARY KEY REFERENCES appointments(id),until_day TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE one_meter (owner TEXT NOT NULL REFERENCES farms(owner), day TEXT NOT NULL, calls INTEGER NOT NULL,PRIMARY KEY(owner,day));
