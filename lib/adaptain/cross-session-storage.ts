/**
 * v905: Cross-Session Memory Storage
 * Persists session summaries to Supabase for learning between sessions
 */

import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || ""
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ""

// Use service role for server-side operations
const supabase = createClient(supabaseUrl, supabaseServiceKey)

export interface SessionSummaryData {
  userId: string
  sessionId: string
  dominantEmotions: string[]
  dominantPatterns: string[]
  insightsCount: number
  revealMomentReached: boolean
  sessionGoal?: string
  averageDepth: number
  turnCount: number
}

/**
 * Save session summary for cross-session learning
 * v921: Updated to accept snapshot and insights directly from route.ts
 */
export async function saveSessionSummary(
  userId: string,
  sessionId: string,
  snapshot: any,
  insights: any[],
  turnCount: number
): Promise<boolean> {
  try {
    // Extract data from snapshot and insights
    const dominantEmotions: string[] = []
    const dominantPatterns: string[] = []
    
    // Extract emotions from insights
    for (const insight of insights || []) {
      if (insight.emotions) {
        dominantEmotions.push(...insight.emotions)
      }
    }
    
    // Extract patterns from snapshot
    if (snapshot?.dominantPatterns) {
      for (const p of snapshot.dominantPatterns) {
        dominantPatterns.push(p.pattern)
      }
    }
    
    // Check for reveal moment
    const revealMomentReached = snapshot?.flowControl?.structureStage === "reveal" ||
      insights.some(i => i.type === "reveal")
    
    // Get session goal
    const sessionGoal = snapshot?.flowControl?.sessionGoal || null
    
    // Calculate average depth
    const depthProgression = snapshot?.flowControl?.depthProgression || []
    const averageDepth = depthProgression.length > 0 
      ? depthProgression.reduce((a: number, b: number) => a + b, 0) / depthProgression.length 
      : 0
    
    const { error } = await supabase.from("user_session_summaries").insert({
      user_id: userId,
      session_id: sessionId,
      dominant_emotions: [...new Set(dominantEmotions)].slice(0, 10),
      dominant_patterns: [...new Set(dominantPatterns)].slice(0, 10),
      insights_count: insights?.length || 0,
      reveal_moment_reached: revealMomentReached,
      session_goal: sessionGoal,
      average_depth: averageDepth,
      turn_count: turnCount,
    })

    if (error) {
      console.error("[v905/v921] Error saving session summary:", error)
      return false
    }

    console.log(`[v905/v921] Session summary saved for user ${userId}`)
    return true
  } catch (err) {
    console.error("[v905/v921] Exception saving session summary:", err)
    return false
  }
}

/**
 * Get previous session summaries for a user (for cross-session learning)
 */
export async function getPreviousSessionSummaries(
  userId: string,
  limit = 5
): Promise<SessionSummaryData[]> {
  try {
    const { data, error } = await supabase
      .from("user_session_summaries")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit)

    if (error) {
      console.error("[v905] Error fetching session summaries:", error)
      return []
    }

    return (data || []).map((row) => ({
      userId: row.user_id,
      sessionId: row.session_id,
      dominantEmotions: row.dominant_emotions || [],
      dominantPatterns: row.dominant_patterns || [],
      insightsCount: row.insights_count || 0,
      revealMomentReached: row.reveal_moment_reached || false,
      sessionGoal: row.session_goal,
      averageDepth: row.average_depth || 0,
      turnCount: row.turn_count || 0,
    }))
  } catch (err) {
    console.error("[v905] Exception fetching session summaries:", err)
    return []
  }
}

/**
 * Build cross-session context for LLM injection
 */
export function buildCrossSessionContext(summaries: SessionSummaryData[]): string | null {
  if (summaries.length === 0) return null

  const lines: string[] = []
  lines.push("=== CROSS-SESSION MEMORY (v905) ===")
  lines.push(`Previous sessions: ${summaries.length}`)

  // Aggregate dominant emotions across sessions
  const allEmotions: Record<string, number> = {}
  const allPatterns: Record<string, number> = {}
  let totalInsights = 0
  let revealCount = 0

  for (const s of summaries) {
    totalInsights += s.insightsCount
    if (s.revealMomentReached) revealCount++
    for (const e of s.dominantEmotions) {
      allEmotions[e] = (allEmotions[e] || 0) + 1
    }
    for (const p of s.dominantPatterns) {
      allPatterns[p] = (allPatterns[p] || 0) + 1
    }
  }

  // Top emotions across sessions
  const topEmotions = Object.entries(allEmotions)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([e]) => e)

  if (topEmotions.length > 0) {
    lines.push(`Recurring emotions: ${topEmotions.join(", ")}`)
  }

  // Top patterns across sessions
  const topPatterns = Object.entries(allPatterns)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([p]) => p)

  if (topPatterns.length > 0) {
    lines.push(`Recurring patterns: ${topPatterns.join(", ")}`)
  }

  lines.push(`Total insights generated: ${totalInsights}`)
  lines.push(`Sessions with reveal moment: ${revealCount}/${summaries.length}`)

  // Last session goal
  if (summaries[0]?.sessionGoal) {
    lines.push(`Last session goal: ${summaries[0].sessionGoal}`)
  }

  return lines.join("\n")
}
