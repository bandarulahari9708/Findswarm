-- FindSwarm AI — Campus Lost & Found Schema (Supabase Postgres)
-- Applied to project: esjsinbbcdjdqwuubbjy (FindSwarm, ap-south-1)

CREATE TABLE IF NOT EXISTS public.findswarm_items (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('LOST', 'FOUND')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  contact_email TEXT NOT NULL,
  image_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'MATCH_FOUND', 'VERIFIED', 'RECOVERED')),
  handover_status TEXT,
  handover_pin TEXT,
  pickup_point TEXT,
  hidden_verification_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  hidden_clues_count INTEGER NOT NULL DEFAULT 0,
  extracted_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.findswarm_matches (
  match_id TEXT PRIMARY KEY,
  lost_item_id TEXT NOT NULL REFERENCES public.findswarm_items(id) ON DELETE CASCADE,
  found_item_id TEXT NOT NULL REFERENCES public.findswarm_items(id) ON DELETE CASCADE,
  lost_title TEXT NOT NULL,
  found_title TEXT NOT NULL,
  lost_image_url TEXT NOT NULL,
  found_image_url TEXT NOT NULL,
  lost_location TEXT NOT NULL,
  found_location TEXT NOT NULL,
  confidence_score INTEGER NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 100),
  matching_attributes JSONB NOT NULL DEFAULT '[]'::jsonb,
  location_proximity TEXT NOT NULL,
  time_alignment TEXT NOT NULL,
  reasoning TEXT NOT NULL,
  ai_mode TEXT NOT NULL DEFAULT 'hybrid-fallback',
  status TEXT NOT NULL DEFAULT 'CANDIDATE' CHECK (status IN ('CANDIDATE', 'VERIFICATION_REQUIRED', 'VERIFIED', 'RECOVERED')),
  handover_pin TEXT,
  pickup_point TEXT,
  notifications JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (lost_item_id, found_item_id)
);

CREATE TABLE IF NOT EXISTS public.findswarm_challenges (
  match_id TEXT PRIMARY KEY REFERENCES public.findswarm_matches(match_id) ON DELETE CASCADE,
  lost_item_id TEXT NOT NULL REFERENCES public.findswarm_items(id) ON DELETE CASCADE,
  found_item_id TEXT NOT NULL REFERENCES public.findswarm_items(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'FAILED')),
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  expected_clues JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_mode TEXT NOT NULL DEFAULT 'hybrid-fallback',
  score INTEGER,
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.findswarm_agent_logs (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  agent TEXT NOT NULL,
  stage TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('info', 'success', 'warning', 'error')),
  message TEXT NOT NULL,
  item_id TEXT,
  match_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_findswarm_items_type_status ON public.findswarm_items (type, status);
CREATE INDEX IF NOT EXISTS idx_findswarm_items_reported_at ON public.findswarm_items (reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_findswarm_matches_confidence ON public.findswarm_matches (confidence_score DESC);
CREATE INDEX IF NOT EXISTS idx_findswarm_matches_lost_id ON public.findswarm_matches (lost_item_id);
CREATE INDEX IF NOT EXISTS idx_findswarm_matches_found_id ON public.findswarm_matches (found_item_id);
CREATE INDEX IF NOT EXISTS idx_findswarm_challenges_lost_id ON public.findswarm_challenges (lost_item_id);
CREATE INDEX IF NOT EXISTS idx_findswarm_challenges_found_id ON public.findswarm_challenges (found_item_id);
CREATE INDEX IF NOT EXISTS idx_findswarm_logs_created_at ON public.findswarm_agent_logs (created_at DESC);

ALTER TABLE public.findswarm_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.findswarm_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.findswarm_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.findswarm_agent_logs ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.findswarm_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.findswarm_matches TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.findswarm_challenges TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.findswarm_agent_logs TO anon, authenticated;

CREATE POLICY "findswarm_items_public_select" ON public.findswarm_items
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "findswarm_items_public_insert" ON public.findswarm_items
  FOR INSERT TO anon, authenticated WITH CHECK (type IN ('LOST', 'FOUND'));
CREATE POLICY "findswarm_items_public_update" ON public.findswarm_items
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (status IN ('OPEN', 'MATCH_FOUND', 'VERIFIED', 'RECOVERED'));
CREATE POLICY "findswarm_items_public_delete" ON public.findswarm_items
  FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "findswarm_matches_public_select" ON public.findswarm_matches
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "findswarm_matches_public_insert" ON public.findswarm_matches
  FOR INSERT TO anon, authenticated WITH CHECK (confidence_score BETWEEN 0 AND 100);
CREATE POLICY "findswarm_matches_public_update" ON public.findswarm_matches
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (confidence_score BETWEEN 0 AND 100);
CREATE POLICY "findswarm_matches_public_delete" ON public.findswarm_matches
  FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "findswarm_challenges_public_select" ON public.findswarm_challenges
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "findswarm_challenges_public_insert" ON public.findswarm_challenges
  FOR INSERT TO anon, authenticated WITH CHECK (status IN ('PENDING', 'VERIFIED', 'FAILED'));
CREATE POLICY "findswarm_challenges_public_update" ON public.findswarm_challenges
  FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (status IN ('PENDING', 'VERIFIED', 'FAILED'));
CREATE POLICY "findswarm_challenges_public_delete" ON public.findswarm_challenges
  FOR DELETE TO anon, authenticated USING (true);

CREATE POLICY "findswarm_logs_public_select" ON public.findswarm_agent_logs
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "findswarm_logs_public_insert" ON public.findswarm_agent_logs
  FOR INSERT TO anon, authenticated WITH CHECK (level IN ('info', 'success', 'warning', 'error'));
CREATE POLICY "findswarm_logs_public_delete" ON public.findswarm_agent_logs
  FOR DELETE TO anon, authenticated USING (true);
