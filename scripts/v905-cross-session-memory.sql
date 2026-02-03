-- v905: Cross-session memory table for learning between sessions
-- This allows the system to remember patterns, emotions, and insights across sessions

-- Create user_session_summaries table for cross-session learning
CREATE TABLE IF NOT EXISTS public.user_session_summaries (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  session_id uuid NOT NULL,
  
  -- Session metadata
  session_date timestamp with time zone DEFAULT now(),
  duration_seconds integer,
  message_count integer,
  
  -- Aggregated emotional data
  dominant_emotions text[] DEFAULT '{}',
  emotion_intensity_avg numeric(3,2),
  
  -- Pattern data
  dominant_patterns text[] DEFAULT '{}',
  therapeutic_themes text[] DEFAULT '{}',
  
  -- Insight data
  insights_count integer DEFAULT 0,
  insight_categories text[] DEFAULT '{}',
  key_insight text,
  
  -- Session goal and outcome
  session_goal text,
  structure_stage_reached text,
  depth_avg numeric(3,1),
  
  -- Timestamps
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- RLS policies
ALTER TABLE public.user_session_summaries ENABLE ROW LEVEL SECURITY;

-- Users can only see their own session summaries
CREATE POLICY user_session_summaries_select_own ON public.user_session_summaries
  FOR SELECT USING (auth.uid() = user_id);

-- Users can only insert their own session summaries
CREATE POLICY user_session_summaries_insert_own ON public.user_session_summaries
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can only update their own session summaries
CREATE POLICY user_session_summaries_update_own ON public.user_session_summaries
  FOR UPDATE USING (auth.uid() = user_id);

-- Users can only delete their own session summaries
CREATE POLICY user_session_summaries_delete_own ON public.user_session_summaries
  FOR DELETE USING (auth.uid() = user_id);

-- Index for quick user lookups
CREATE INDEX IF NOT EXISTS idx_user_session_summaries_user_id 
  ON public.user_session_summaries(user_id);

-- Index for recent sessions
CREATE INDEX IF NOT EXISTS idx_user_session_summaries_date 
  ON public.user_session_summaries(user_id, session_date DESC);

COMMIT;
