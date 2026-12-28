CREATE TABLE listings (
 id TEXT PRIMARY KEY,supplier TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,category TEXT NOT NULL,unit TEXT NOT NULL,
 price INTEGER NOT NULL CHECK(price>0),currency TEXT NOT NULL,details TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'Listed',created TEXT DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX by_supplier ON listings(supplier,state);
--> statement-breakpoint
CREATE TABLE enquiries (
 id TEXT PRIMARY KEY,listing TEXT NOT NULL REFERENCES listings(id),farmer TEXT NOT NULL REFERENCES farms(owner),
 qty INTEGER NOT NULL CHECK(qty>0),message TEXT NOT NULL,reply TEXT,amount INTEGER,rate INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'Requested',
 created TEXT DEFAULT CURRENT_TIMESTAMP,updated TEXT DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX requests_by_farm ON enquiries(farmer,updated);
--> statement-breakpoint
CREATE INDEX requests_by_product ON enquiries(listing,state);
--> statement-breakpoint
CREATE TABLE listing_reports (
 id TEXT PRIMARY KEY,listing TEXT NOT NULL REFERENCES listings(id),author TEXT NOT NULL REFERENCES users(id),reason TEXT NOT NULL,decision TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE request_events (
 id TEXT PRIMARY KEY,request TEXT NOT NULL REFERENCES enquiries(id),actor TEXT NOT NULL REFERENCES users(id),state TEXT NOT NULL,
 created TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE (request,state)
);
