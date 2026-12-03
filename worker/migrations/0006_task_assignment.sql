-- Optional task assignee and dates. Existing family tasks remain unassigned.
ALTER TABLE items ADD COLUMN assigned_to INTEGER;
ALTER TABLE items ADD COLUMN due_on TEXT;
ALTER TABLE items ADD COLUMN important INTEGER NOT NULL DEFAULT 0 CHECK(important IN (0,1));
ALTER TABLE items ADD COLUMN snoozed_until TEXT;
CREATE TABLE IF NOT EXISTS family_members (
  telegram_id INTEGER PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS task_reminders (
  task_id INTEGER NOT NULL,
  recipient_id INTEGER NOT NULL,
  sent_on TEXT NOT NULL,
  PRIMARY KEY(task_id,recipient_id,sent_on)
);
CREATE INDEX IF NOT EXISTS idx_items_assigned_due ON items(kind,done,assigned_to,due_on);
