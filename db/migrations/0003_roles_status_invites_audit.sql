ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('superadmin', 'admin', 'member'));

ALTER TABLE invites ADD COLUMN IF NOT EXISTS created_by UUID;
ALTER TABLE invites ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;

ALTER TABLE invites DROP CONSTRAINT IF EXISTS invites_role_check;
ALTER TABLE invites
  ADD CONSTRAINT invites_role_check CHECK (role IN ('admin', 'member'));

ALTER TABLE invites DROP CONSTRAINT IF EXISTS invites_used_by_fkey;
ALTER TABLE invites
  ADD CONSTRAINT invites_used_by_fkey
  FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE invites DROP CONSTRAINT IF EXISTS invites_created_by_fkey;
ALTER TABLE invites
  ADD CONSTRAINT invites_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE invites DROP CONSTRAINT IF EXISTS invites_check;
ALTER TABLE invites DROP CONSTRAINT IF EXISTS invites_check1;
ALTER TABLE invites
  ADD CONSTRAINT invites_expiry_check CHECK (expires_at > created_at);
ALTER TABLE invites
  ADD CONSTRAINT invites_usage_consistency_check
  CHECK ((used_by IS NULL OR used_at IS NOT NULL)
     AND (used_at IS NULL OR used_at >= created_at));

ALTER TABLE announcements ALTER COLUMN author_id DROP NOT NULL;
ALTER TABLE announcements DROP CONSTRAINT IF EXISTS announcements_author_id_fkey;
ALTER TABLE announcements
  ADD CONSTRAINT announcements_author_id_fkey
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE program_items ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE program_items DROP CONSTRAINT IF EXISTS program_items_owner_id_fkey;
ALTER TABLE program_items
  ADD CONSTRAINT program_items_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  actor_name TEXT NOT NULL CHECK (char_length(btrim(actor_name)) BETWEEN 1 AND 60),
  action TEXT NOT NULL CHECK (char_length(action) BETWEEN 1 AND 80),
  target_id UUID,
  target_name TEXT CHECK (
    target_name IS NULL OR char_length(btrim(target_name)) BETWEEN 1 AND 200
  ),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(metadata) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS invites_created_by_idx ON invites(created_by);
CREATE INDEX IF NOT EXISTS audit_log_created_at_idx ON audit_log(created_at DESC);
