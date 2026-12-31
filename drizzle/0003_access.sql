CREATE TABLE access_withdrawals (
  appointment TEXT PRIMARY KEY REFERENCES appointments(id),
  farmer TEXT NOT NULL REFERENCES users(id),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX by_vet_animal ON appointments(vet,animal,status);
