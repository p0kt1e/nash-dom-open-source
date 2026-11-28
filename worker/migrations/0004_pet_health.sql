-- Records of most recent preventive veterinary procedures for each cat.
-- Dates are supplied by the family based on veterinary guidance; no implicit recurrence interval.
CREATE TABLE IF NOT EXISTS pet_health (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('vaccination','deworming','parasites')),
  last_done_on TEXT NOT NULL,
  next_due_on TEXT,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(pet_id, kind)
);
CREATE INDEX IF NOT EXISTS idx_pet_health_due ON pet_health(next_due_on);

-- A successful Telegram delivery is recorded once per recipient and reminder window.
CREATE TABLE IF NOT EXISTS pet_health_reminders (
  health_id INTEGER NOT NULL REFERENCES pet_health(id) ON DELETE CASCADE,
  next_due_on TEXT NOT NULL,
  days_before INTEGER NOT NULL,
  recipient_id INTEGER NOT NULL,
  sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (health_id, next_due_on, days_before, recipient_id)
);
