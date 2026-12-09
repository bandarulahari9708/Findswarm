-- Tighten data integrity constraints and add security_invoker public user view

ALTER TABLE public.findswarm_items
  DROP CONSTRAINT IF EXISTS chk_findswarm_items_title_nonempty,
  ADD CONSTRAINT chk_findswarm_items_title_nonempty CHECK (char_length(trim(title)) > 0);

ALTER TABLE public.findswarm_users
  DROP CONSTRAINT IF EXISTS chk_findswarm_users_hash_len,
  ADD CONSTRAINT chk_findswarm_users_hash_len CHECK (char_length(password_hash) >= 20),
  DROP CONSTRAINT IF EXISTS chk_findswarm_users_reset_token_fmt,
  ADD CONSTRAINT chk_findswarm_users_reset_token_fmt CHECK (reset_token IS NULL OR reset_token ~ '^\d{6}$');

CREATE OR REPLACE VIEW public.findswarm_users_public
  WITH (security_invoker = true) AS
SELECT id, email, full_name, campus_id, created_at
FROM public.findswarm_users;

GRANT SELECT ON public.findswarm_users_public TO anon, authenticated;
