ALTER TABLE push_subscriptions
  ADD COLUMN IF NOT EXISTS dead_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS push_subscriptions_dead_at_idx
  ON push_subscriptions(dead_at)
  WHERE dead_at IS NOT NULL;
