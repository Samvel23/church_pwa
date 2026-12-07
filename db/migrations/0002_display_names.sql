ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT;

UPDATE users
SET display_name = CASE
  WHEN char_length(left(NULLIF(split_part(email, '@', 1), ''), 60)) < 2
    THEN left(COALESCE(NULLIF(split_part(email, '@', 1), ''), 'u'), 1)
      || left(COALESCE(NULLIF(split_part(email, '@', 1), ''), 'u'), 1)
  ELSE left(split_part(email, '@', 1), 60)
END
WHERE display_name IS NULL;

ALTER TABLE users ALTER COLUMN display_name SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'users'::regclass
      AND conname = 'users_display_name_length_check'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_display_name_length_check
      CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 60);
  END IF;
END
$$;
