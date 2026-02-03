-- =============================================================================
-- Phase E Step 1: Session Tables for Supabase
-- =============================================================================
-- Tables: session_runs, session_messages, session_insights
-- Includes indexes and RLS policies for user_id binding
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Table: session_runs
-- Main session record tied to auth.users
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS session_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  duration_seconds INT,
  stage TEXT DEFAULT 'opening',
  start_signals JSONB,
  end_signals JSONB,
  key_insight TEXT,
  summary TEXT,
  folder TEXT,
  tags TEXT[] DEFAULT '{}',
  report JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Table: session_messages
-- Individual turns in a session
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS session_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES session_runs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  lang TEXT DEFAULT 'pl',
  source TEXT DEFAULT 'text',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Table: session_insights
-- Detected insights during session
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS session_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES session_runs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  insight_type TEXT,
  insight_category TEXT,
  depth INT,
  quote TEXT,
  core_insight TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Indexes for performance
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_session_runs_user_id ON session_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_session_runs_started_at ON session_runs(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_session_messages_session_id ON session_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_session_messages_user_id ON session_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_session_insights_session_id ON session_insights(session_id);
CREATE INDEX IF NOT EXISTS idx_session_insights_user_id ON session_insights(user_id);

-- -----------------------------------------------------------------------------
-- RLS Policies: session_runs
-- -----------------------------------------------------------------------------
ALTER TABLE session_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "session_runs_select_own" ON session_runs;
CREATE POLICY "session_runs_select_own" ON session_runs
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "session_runs_insert_own" ON session_runs;
CREATE POLICY "session_runs_insert_own" ON session_runs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "session_runs_update_own" ON session_runs;
CREATE POLICY "session_runs_update_own" ON session_runs
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "session_runs_delete_own" ON session_runs;
CREATE POLICY "session_runs_delete_own" ON session_runs
  FOR DELETE USING (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- RLS Policies: session_messages
-- -----------------------------------------------------------------------------
ALTER TABLE session_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "session_messages_select_own" ON session_messages;
CREATE POLICY "session_messages_select_own" ON session_messages
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "session_messages_insert_own" ON session_messages;
CREATE POLICY "session_messages_insert_own" ON session_messages
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "session_messages_delete_own" ON session_messages;
CREATE POLICY "session_messages_delete_own" ON session_messages
  FOR DELETE USING (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- RLS Policies: session_insights
-- -----------------------------------------------------------------------------
ALTER TABLE session_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "session_insights_select_own" ON session_insights;
CREATE POLICY "session_insights_select_own" ON session_insights
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "session_insights_insert_own" ON session_insights;
CREATE POLICY "session_insights_insert_own" ON session_insights
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "session_insights_delete_own" ON session_insights;
CREATE POLICY "session_insights_delete_own" ON session_insights
  FOR DELETE USING (auth.uid() = user_id);
