-- Shopping V2: preserve existing items; unknown dates remain empty on legacy rows.
-- Run once against D1 before deploying the updated Worker.
ALTER TABLE items ADD COLUMN quantity TEXT NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
ALTER TABLE items ADD COLUMN completed_at TEXT;

CREATE TABLE IF NOT EXISTS shopping_history (
  id INTEGER PRIMARY KEY,
  item_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  quantity TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL CHECK(action IN ('purchased', 'restored')),
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_shopping_history_date ON shopping_history(id DESC);
