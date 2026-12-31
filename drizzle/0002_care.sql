ALTER TABLE groups_ ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
DROP INDEX reserve;
--> statement-breakpoint
DROP INDEX reserve_animal;
--> statement-breakpoint
CREATE UNIQUE INDEX reserve ON appointments(vet,start) WHERE status NOT IN ('Cancelled','Declined','No-show');
--> statement-breakpoint
CREATE UNIQUE INDEX reserve_animal ON appointments(animal,start) WHERE status NOT IN ('Cancelled','Declined','No-show');
--> statement-breakpoint
CREATE TABLE appointment_practices (
  appointment TEXT PRIMARY KEY REFERENCES appointments(id),
  practice TEXT NOT NULL REFERENCES users(id)
);
--> statement-breakpoint
CREATE INDEX by_practice ON appointment_practices(practice,appointment);
--> statement-breakpoint
CREATE TABLE intake_answers (
  record TEXT NOT NULL REFERENCES records(id),
  position INTEGER NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  PRIMARY KEY(record,position)
);
--> statement-breakpoint
CREATE TABLE attachments (
  id TEXT PRIMARY KEY,
  record TEXT NOT NULL REFERENCES records(id),
  object_key TEXT UNIQUE NOT NULL,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX attachments_record ON attachments(record);
--> statement-breakpoint
CREATE TABLE record_links (
  record TEXT PRIMARY KEY REFERENCES records(id),
  original TEXT NOT NULL REFERENCES records(id),
  relation TEXT NOT NULL CHECK(relation IN ('Follow-up','Correction'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX one_follow_up ON record_links(original) WHERE relation='Follow-up';
--> statement-breakpoint
CREATE INDEX audit_by_target ON audit(target,created);
--> statement-breakpoint
CREATE INDEX staff_by_vet ON staff(vet,practice);
