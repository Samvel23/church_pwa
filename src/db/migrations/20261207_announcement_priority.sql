ALTER TABLE announcements
  DROP CONSTRAINT IF EXISTS announcements_priority_check;

UPDATE announcements
SET priority = CASE WHEN priority = 'high' THEN 'urgent' ELSE 'normal' END
WHERE priority NOT IN ('normal', 'urgent');

ALTER TABLE announcements
  ADD CONSTRAINT announcements_priority_check
  CHECK (priority IN ('normal', 'urgent'));
