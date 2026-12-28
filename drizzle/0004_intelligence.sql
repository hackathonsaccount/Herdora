CREATE TABLE review_requests (
 id TEXT PRIMARY KEY, farmer TEXT NOT NULL REFERENCES farms(owner), vet TEXT NOT NULL REFERENCES users(id),
 category TEXT NOT NULL, herd TEXT NOT NULL, message TEXT NOT NULL, fingerprint TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'Sent', response TEXT, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(farmer,vet,fingerprint)
);
--> statement-breakpoint
CREATE INDEX review_vet ON review_requests(vet,state,created);
--> statement-breakpoint
CREATE TABLE review_evidence (
 request TEXT NOT NULL REFERENCES review_requests(id), record TEXT NOT NULL REFERENCES records(id), PRIMARY KEY(request,record)
);
--> statement-breakpoint
CREATE INDEX evidence_by_record ON review_evidence(record);
--> statement-breakpoint
CREATE TABLE field_submissions (
 owner TEXT NOT NULL REFERENCES farms(owner), draft TEXT NOT NULL, record TEXT NOT NULL UNIQUE REFERENCES records(id), PRIMARY KEY(owner,draft)
);
--> statement-breakpoint
CREATE TABLE pilot_interests (
 id TEXT PRIMARY KEY, role TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE UNIQUE, region TEXT NOT NULL,
 challenge TEXT NOT NULL, budget TEXT NOT NULL, contact INTEGER NOT NULL, stage TEXT NOT NULL DEFAULT 'New', created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE call_rooms (
 appointment TEXT PRIMARY KEY REFERENCES appointments(id), room TEXT NOT NULL, offer TEXT NOT NULL, answer TEXT, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE stripe_accounts (
 owner TEXT PRIMARY KEY REFERENCES users(id), customer TEXT NOT NULL UNIQUE, subscription TEXT, plan TEXT,
 state TEXT NOT NULL DEFAULT 'Pending', updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE stripe_events (
 id TEXT PRIMARY KEY, customer TEXT NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL, reference TEXT NOT NULL, amount INTEGER, currency TEXT
);
--> statement-breakpoint
CREATE INDEX stripe_by_customer ON stripe_events(customer,created);
--> statement-breakpoint
CREATE INDEX record_type_day ON records(kind,day,animal);
