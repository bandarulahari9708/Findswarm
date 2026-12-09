-- FindSwarm AI — Postgres-backed Auth Users (eliminates built-in SMTP 2/hr rate limit)

CREATE TABLE IF NOT EXISTS public.findswarm_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  campus_id TEXT,
  password_hash TEXT NOT NULL,
  reset_token TEXT,
  reset_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_findswarm_users_email ON public.findswarm_users (email);

ALTER TABLE public.findswarm_users ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.findswarm_users TO anon, authenticated;

CREATE POLICY "findswarm_users_public_select" ON public.findswarm_users
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "findswarm_users_public_insert" ON public.findswarm_users
  FOR INSERT TO anon, authenticated WITH CHECK (email LIKE '%@%.%');
CREATE POLICY "findswarm_users_public_update" ON public.findswarm_users
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (email LIKE '%@%.%');
