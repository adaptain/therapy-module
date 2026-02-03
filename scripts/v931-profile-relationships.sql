-- v931: Profile Relationships Schema
-- Enables linking user profiles for couples/family therapy

-- Table for profile relationships (couples, family members, etc.)
CREATE TABLE IF NOT EXISTS profile_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- The two users in the relationship
  user_id_1 UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_id_2 UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Relationship metadata
  relationship_type TEXT NOT NULL CHECK (relationship_type IN ('couple', 'family', 'friends', 'other')),
  relationship_label TEXT, -- e.g., "partner", "spouse", "sibling", "parent-child"
  
  -- Consent tracking (both users must consent)
  user_1_consent BOOLEAN DEFAULT FALSE,
  user_2_consent BOOLEAN DEFAULT FALSE,
  consent_date TIMESTAMPTZ,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'paused', 'terminated')),
  
  -- Therapeutic context
  shared_goals TEXT[],
  therapist_notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Ensure unique pairs (regardless of order)
  CONSTRAINT unique_relationship UNIQUE (user_id_1, user_id_2),
  CONSTRAINT different_users CHECK (user_id_1 <> user_id_2)
);

-- Table for relationship patterns (cross-user pattern analysis)
CREATE TABLE IF NOT EXISTS relationship_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  relationship_id UUID NOT NULL REFERENCES profile_relationships(id) ON DELETE CASCADE,
  
  -- Pattern data
  pattern_type TEXT NOT NULL, -- e.g., "communication", "conflict", "attachment", "dynamics"
  pattern_name TEXT NOT NULL,
  pattern_description TEXT,
  
  -- Which user(s) exhibit this pattern
  user_ids UUID[] NOT NULL,
  
  -- Occurrence tracking
  first_detected_at TIMESTAMPTZ DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ DEFAULT NOW(),
  occurrence_count INTEGER DEFAULT 1,
  
  -- Analysis
  severity TEXT CHECK (severity IN ('low', 'medium', 'high')),
  is_complementary BOOLEAN DEFAULT FALSE, -- true if patterns complement each other
  therapeutic_notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table for relationship sessions (joint sessions)
CREATE TABLE IF NOT EXISTS relationship_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  relationship_id UUID NOT NULL REFERENCES profile_relationships(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  
  -- Which users participated
  participating_users UUID[] NOT NULL,
  
  -- Session analysis
  communication_quality_score NUMERIC(3,2), -- 0.00 to 1.00
  conflict_level NUMERIC(3,2),
  collaboration_level NUMERIC(3,2),
  
  -- Key moments
  breakthrough_moments JSONB,
  tension_points JSONB,
  
  -- Summary
  session_summary TEXT,
  therapeutic_recommendations TEXT[],
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policies

-- Users can only see relationships they are part of
ALTER TABLE profile_relationships ENABLE ROW LEVEL SECURITY;

CREATE POLICY profile_relationships_select_own ON profile_relationships
  FOR SELECT USING (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

CREATE POLICY profile_relationships_insert_own ON profile_relationships
  FOR INSERT WITH CHECK (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

CREATE POLICY profile_relationships_update_own ON profile_relationships
  FOR UPDATE USING (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

-- Patterns visible to both users in relationship
ALTER TABLE relationship_patterns ENABLE ROW LEVEL SECURITY;

CREATE POLICY relationship_patterns_select ON relationship_patterns
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profile_relationships pr 
      WHERE pr.id = relationship_patterns.relationship_id 
      AND (pr.user_id_1 = auth.uid() OR pr.user_id_2 = auth.uid())
    )
  );

-- Relationship sessions visible to participants
ALTER TABLE relationship_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY relationship_sessions_select ON relationship_sessions
  FOR SELECT USING (auth.uid() = ANY(participating_users));

CREATE POLICY relationship_sessions_insert ON relationship_sessions
  FOR INSERT WITH CHECK (auth.uid() = ANY(participating_users));

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_profile_relationships_user1 ON profile_relationships(user_id_1);
CREATE INDEX IF NOT EXISTS idx_profile_relationships_user2 ON profile_relationships(user_id_2);
CREATE INDEX IF NOT EXISTS idx_profile_relationships_status ON profile_relationships(status);
CREATE INDEX IF NOT EXISTS idx_relationship_patterns_relationship ON relationship_patterns(relationship_id);
CREATE INDEX IF NOT EXISTS idx_relationship_sessions_relationship ON relationship_sessions(relationship_id);

-- Function to get all relationships for a user
CREATE OR REPLACE FUNCTION get_user_relationships(p_user_id UUID)
RETURNS TABLE (
  relationship_id UUID,
  partner_id UUID,
  relationship_type TEXT,
  relationship_label TEXT,
  status TEXT,
  shared_goals TEXT[],
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    pr.id as relationship_id,
    CASE WHEN pr.user_id_1 = p_user_id THEN pr.user_id_2 ELSE pr.user_id_1 END as partner_id,
    pr.relationship_type,
    pr.relationship_label,
    pr.status,
    pr.shared_goals,
    pr.created_at
  FROM profile_relationships pr
  WHERE pr.user_id_1 = p_user_id OR pr.user_id_2 = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
