-- Store SHA-256 hashed reset tokens instead of plaintext 6-digit codes

ALTER TABLE public.findswarm_users
  DROP CONSTRAINT IF EXISTS chk_findswarm_users_reset_token_fmt,
  ADD CONSTRAINT chk_findswarm_users_reset_token_fmt
  CHECK (reset_token IS NULL OR reset_token ~ '^[a-f0-9]{64}$');
