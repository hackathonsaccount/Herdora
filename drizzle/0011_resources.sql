CREATE TABLE resource_plans (
 owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL,
 body TEXT NOT NULL,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(owner, revision)
);
--> statement-breakpoint
CREATE TABLE resource_devices (
 owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 resource TEXT NOT NULL,
 id TEXT NOT NULL UNIQUE,
 fingerprint TEXT NOT NULL UNIQUE,
 issued INTEGER NOT NULL,
 PRIMARY KEY(owner,resource)
);
--> statement-breakpoint
CREATE TABLE resource_readings (
 device TEXT NOT NULL REFERENCES resource_devices(id) ON DELETE CASCADE,
 measured INTEGER NOT NULL,
 received INTEGER NOT NULL,
 amount REAL NOT NULL CHECK(amount>=0 AND amount<=100000000),
 PRIMARY KEY(device,measured)
);
--> statement-breakpoint
CREATE INDEX readings_by_time ON resource_readings(received);

