CREATE TABLE clinic_callbacks (
  appointment TEXT NOT NULL REFERENCES appointments(id),
  revision INTEGER NOT NULL CHECK (revision > 0),
  actor TEXT NOT NULL REFERENCES users(id),
  owner TEXT NOT NULL CHECK (owner IN ('Desk','Vet')),
  due TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('Planned','Retry','Reached','Closed')),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (appointment,revision)
);
