import { createClient } from "@/lib/supabase/client"
import type { GptSignals, FullReportData } from "./types"

// =============================================================================
// Types for Supabase session storage
// =============================================================================

export interface SessionRunRow {
  id: string
  user_id: string
  started_at: string
  ended_at: string | null
  duration_seconds: number | null
  stage: string
  start_signals: GptSignals | null
  end_signals: GptSignals | null
  key_insight: string | null
  summary: string | null
  folder: string | null
  tags: string[]
  report: FullReportData | null
  created_at: string
}

export interface SessionMessageRow {
  id: string
  session_id: string
  user_id: string
  role: "user" | "assistant" | "system"
  content: string
  lang: string
  source: string
  created_at: string
}

export interface SessionInsightRow {
  id: string
  session_id: string
  user_id: string
  insight_type: string | null
  insight_category: string | null
  depth: number | null
  quote: string | null
  core_insight: string | null
  created_at: string
}

// =============================================================================
// =============================================================================
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isValidUUID(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value)
}

const isDev = typeof process !== "undefined" && process.env.NODE_ENV === "development"

// =============================================================================
// Supabase Session CRUD Functions
// =============================================================================

let messageCounter = 0

/**
 * Create a new session run in Supabase
 * Returns the session ID or null if failed
 */
export async function createSessionRun(
  userId: string,
  startPayload?: {
    startSignals?: GptSignals
    stage?: string
  },
): Promise<string | null> {
  if (!isValidUUID(userId)) {
    if (isDev) {
      console.warn("[supabase-storage] createSessionRun SKIPPED: invalid userId", { userId, type: typeof userId })
    }
    return null
  }

  try {
    const supabase = createClient()
    if (!supabase) {
      console.error("[supabase-storage] createSessionRun: Supabase client not available")
      return null
    }

    const { data, error } = await supabase
      .from("session_runs")
      .insert({
        user_id: userId,
        started_at: new Date().toISOString(),
        stage: startPayload?.stage || "opening",
        start_signals: startPayload?.startSignals || null,
        tags: [],
      })
      .select("id")
      .single()

    if (error) {
      console.error("[supabase-storage] createSessionRun error:", error)
      return null
    }

    messageCounter = 0
    if (isDev) {
      console.log("[supabase-storage] createSessionRun OK", { sessionId: data?.id, userId })
    }

    return data?.id || null
  } catch (err) {
    console.error("[supabase-storage] createSessionRun exception:", err)
    return null
  }
}

/**
 * Append a message to a session
 */
export async function appendSessionMessage(
  sessionId: string,
  userId: string,
  role: "user" | "assistant" | "system",
  content: string,
  meta?: { lang?: string; source?: string },
): Promise<boolean> {
  if (!isValidUUID(sessionId)) {
    if (isDev) {
      console.warn("[supabase-storage] appendSessionMessage SKIPPED: invalid sessionId", { sessionId })
    }
    return false
  }
  if (!isValidUUID(userId)) {
    if (isDev) {
      console.warn("[supabase-storage] appendSessionMessage SKIPPED: invalid userId", { userId })
    }
    return false
  }

  try {
    const supabase = createClient()
    if (!supabase) {
      console.error("[supabase-storage] appendSessionMessage: Supabase client not available")
      return false
    }

    const { error } = await supabase.from("session_messages").insert({
      session_id: sessionId,
      user_id: userId,
      role,
      content,
      lang: meta?.lang || "pl",
      source: meta?.source || "text",
    })

    if (error) {
      console.error("[supabase-storage] appendSessionMessage error:", error)
      return false
    }

    messageCounter++
    if (isDev) {
      console.log("[supabase-storage] appendSessionMessage OK", {
        sessionId: sessionId.slice(0, 8),
        userId: userId.slice(0, 8),
        role,
        source: meta?.source,
        total: messageCounter,
      })
    }

    return true
  } catch (err) {
    console.error("[supabase-storage] appendSessionMessage exception:", err)
    return false
  }
}

/**
 * Append an insight to a session
 */
export async function appendSessionInsight(
  sessionId: string,
  userId: string,
  insightPayload: {
    insightType?: string
    insightCategory?: string
    depth?: number
    quote?: string
    coreInsight?: string
  },
): Promise<boolean> {
  if (!isValidUUID(sessionId)) {
    if (isDev) {
      console.warn("[supabase-storage] appendSessionInsight SKIPPED: invalid sessionId", { sessionId })
    }
    return false
  }
  if (!isValidUUID(userId)) {
    if (isDev) {
      console.warn("[supabase-storage] appendSessionInsight SKIPPED: invalid userId", { userId })
    }
    return false
  }

  try {
    const supabase = createClient()
    if (!supabase) {
      console.error("[supabase-storage] appendSessionInsight: Supabase client not available")
      return false
    }

    const { error } = await supabase.from("session_insights").insert({
      session_id: sessionId,
      user_id: userId,
      insight_type: insightPayload.insightType || null,
      insight_category: insightPayload.insightCategory || null,
      depth: insightPayload.depth || null,
      quote: insightPayload.quote || null,
      core_insight: insightPayload.coreInsight || null,
    })

    if (error) {
      console.error("[supabase-storage] appendSessionInsight error:", error)
      return false
    }

    if (isDev) {
      console.log("[supabase-storage] appendSessionInsight OK", {
        sessionId: sessionId.slice(0, 8),
        userId: userId.slice(0, 8),
        type: insightPayload.insightType,
      })
    }

    return true
  } catch (err) {
    console.error("[supabase-storage] appendSessionInsight exception:", err)
    return false
  }
}

/**
 * Finalize a session run (update ended_at, summary, key_insight, etc.)
 */
export async function finalizeSessionRun(
  sessionId: string,
  userId: string,
  endPayload: {
    endSignals?: GptSignals
    keyInsight?: string
    summary?: string
    durationSeconds?: number
    stage?: string
    report?: FullReportData
  },
): Promise<boolean> {
  try {
    const supabase = createClient()

    const { error } = await supabase
      .from("session_runs")
      .update({
        ended_at: new Date().toISOString(),
        duration_seconds: endPayload.durationSeconds || null,
        stage: endPayload.stage || "completed",
        end_signals: endPayload.endSignals || null,
        key_insight: endPayload.keyInsight || null,
        summary: endPayload.summary || null,
        report: endPayload.report || null,
      })
      .eq("id", sessionId)
      .eq("user_id", userId) // RLS double-check

    if (error) {
      console.error("[supabase-storage] finalizeSessionRun error:", error)
      return false
    }

    if (isDev) {
      console.log("[supabase-storage] finalizeSessionRun OK", {
        sessionId: sessionId.slice(0, 8),
        messagesSaved: messageCounter,
      })
    }

    return true
  } catch (err) {
    console.error("[supabase-storage] finalizeSessionRun exception:", err)
    return false
  }
}

/**
 * List session runs for a user (newest first)
 */
export async function listSessionRunsForUser(userId: string, limit = 50): Promise<SessionRunRow[]> {
  if (!isValidUUID(userId)) {
    if (isDev) {
      console.warn("[supabase-storage] listSessionRunsForUser SKIPPED: invalid userId", { userId })
    }
    return []
  }

  try {
    const supabase = createClient()

    const { data, error } = await supabase
      .from("session_runs")
      .select("*")
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(limit)

    if (error) {
      console.error("[supabase-storage] listSessionRunsForUser error:", error)
      return []
    }

    if (isDev) {
      console.log("[supabase-storage] listSessionRunsForUser OK", {
        userId: userId.slice(0, 8),
        count: data?.length || 0,
      })
    }

    return (data as SessionRunRow[]) || []
  } catch (err) {
    console.error("[supabase-storage] listSessionRunsForUser exception:", err)
    return []
  }
}

/**
 * Get a single session run with messages and insights
 */
export async function getSessionRunFull(
  sessionId: string,
  userId: string,
): Promise<{
  session: SessionRunRow | null
  messages: SessionMessageRow[]
  insights: SessionInsightRow[]
}> {
  if (!isValidUUID(sessionId) || !isValidUUID(userId)) {
    if (isDev) {
      console.warn("[supabase-storage] getSessionRunFull SKIPPED: invalid IDs", { sessionId, userId })
    }
    return { session: null, messages: [], insights: [] }
  }

  try {
    const supabase = createClient()

    // Fetch session
    const { data: sessionData, error: sessionError } = await supabase
      .from("session_runs")
      .select("*")
      .eq("id", sessionId)
      .eq("user_id", userId)
      .single()

    if (sessionError || !sessionData) {
      if (isDev) {
        console.warn("[supabase-storage] getSessionRunFull: session not found or access denied", {
          sessionId: sessionId.slice(0, 8),
          userId: userId.slice(0, 8),
          error: sessionError?.message,
        })
      }
      return { session: null, messages: [], insights: [] }
    }

    // Fetch messages
    const { data: messagesData, error: messagesError } = await supabase
      .from("session_messages")
      .select("*")
      .eq("session_id", sessionId)
      .eq("user_id", userId)
      .neq("source", "system_error")
      .order("created_at", { ascending: true })

    if (messagesError) {
      console.error("[supabase-storage] getSessionRunFull messages error:", messagesError)
    }

    // Fetch insights
    const { data: insightsData, error: insightsError } = await supabase
      .from("session_insights")
      .select("*")
      .eq("session_id", sessionId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true })

    if (insightsError) {
      console.error("[supabase-storage] getSessionRunFull insights error:", insightsError)
    }

    return {
      session: sessionData as SessionRunRow,
      messages: (messagesData as SessionMessageRow[]) || [],
      insights: (insightsData as SessionInsightRow[]) || [],
    }
  } catch (err) {
    console.error("[supabase-storage] getSessionRunFull exception:", err)
    return { session: null, messages: [], insights: [] }
  }
}

/**
 * Delete a session run (cascades to messages and insights)
 */
export async function deleteSessionRun(sessionId: string, userId: string): Promise<boolean> {
  try {
    const supabase = createClient()

    const { error } = await supabase.from("session_runs").delete().eq("id", sessionId).eq("user_id", userId)

    if (error) {
      console.error("[supabase-storage] deleteSessionRun error:", error)
      return false
    }

    if (isDev) {
      console.log("[supabase-storage] deleteSessionRun OK", { sessionId: sessionId.slice(0, 8), userId })
    }

    return true
  } catch (err) {
    console.error("[supabase-storage] deleteSessionRun exception:", err)
    return false
  }
}

/**
 * Update session metadata (folder, tags)
 */
export async function updateSessionRunMeta(
  sessionId: string,
  userId: string,
  meta: { folder?: string; tags?: string[] },
): Promise<boolean> {
  try {
    const supabase = createClient()

    const updatePayload: Record<string, unknown> = {}
    if (meta.folder !== undefined) updatePayload.folder = meta.folder
    if (meta.tags !== undefined) updatePayload.tags = meta.tags

    const { error } = await supabase
      .from("session_runs")
      .update(updatePayload)
      .eq("id", sessionId)
      .eq("user_id", userId)

    if (error) {
      console.error("[supabase-storage] updateSessionRunMeta error:", error)
      return false
    }

    if (isDev) {
      console.log("[supabase-storage] updateSessionRunMeta OK", { sessionId: sessionId.slice(0, 8), userId })
    }

    return true
  } catch (err) {
    console.error("[supabase-storage] updateSessionRunMeta exception:", err)
    return false
  }
}
