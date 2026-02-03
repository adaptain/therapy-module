import type {
  StoredHistory,
  UserProfile,
  PersistentSessionState,
  SessionSummary,
  FullSession,
  SessionMeta,
  JournalEntry,
  UserContinuityProfile,
  SessionMemorySummary,
} from "./types"

export function isValidUUID(str: string | null | undefined): boolean {
  if (!str) return false
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(str)
}

let STORAGE_KEY = "adaptain_history"
const JOURNAL_STORAGE_KEY = "adaptain.journal"
const CONTINUITY_PROFILE_KEY = "adaptain_continuity_profile"
const CONTINUITY_SKIPPED_KEY = "adaptain_continuity_skipped"
const SESSION_MEMORY_KEY = "adaptain_session_memory"

let currentNamespace: string | null = null

export function setStorageNamespace(userId: string | null): void {
  if (userId && isValidUUID(userId)) {
    STORAGE_KEY = `adaptain_history_${userId}`
    currentNamespace = userId
  } else {
    STORAGE_KEY = "adaptain_history_anonymous"
    currentNamespace = "anonymous"
  }
  if (process.env.NODE_ENV === "development") {
    console.log("[storage] Namespace set to:", STORAGE_KEY)
  }
}

export function getStorageNamespace(): string {
  return currentNamespace || "unset"
}

export function clearStorageNamespace(): void {
  if (typeof window === "undefined") return
  try {
    // Clear current namespaced key
    localStorage.removeItem(STORAGE_KEY)

    const legacyKeys = [
      "adaptain_history",
      "adaptain.journal",
      "adaptain_continuity_profile",
      "adaptain_continuity_skipped",
      "adaptain_session_memory",
    ]
    legacyKeys.forEach((key) => {
      if (localStorage.getItem(key)) {
        localStorage.removeItem(key)
        if (process.env.NODE_ENV === "development") {
          console.log("[storage] Removed legacy key:", key)
        }
      }
    })

    if (process.env.NODE_ENV === "development") {
      console.log("[storage] Cleared namespace:", STORAGE_KEY)
    }
  } catch (error) {
    console.error("[storage] Failed to clear namespace:", error)
  }
}

export function clearAllUserStorage(): void {
  if (typeof window === "undefined") return
  try {
    // Clear all adaptain-related keys
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && (key.startsWith("adaptain") || key.startsWith("adaptain_"))) {
        keysToRemove.push(key)
      }
    }
    keysToRemove.forEach((key) => {
      localStorage.removeItem(key)
      if (process.env.NODE_ENV === "development") {
        console.log("[storage] Cleared on logout:", key)
      }
    })
  } catch (error) {
    console.error("[storage] Failed to clear all user storage:", error)
  }
}

function getDefaultHistory(): StoredHistory {
  return {
    user: {
      userId: crypto.randomUUID(),
      preferredLang: "pl",
      style: "short",
      avoidTechniques: [],
      effectiveInterventions: [],
      recurringThemes: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    sessions: [],
  }
}

export function loadHistory(): StoredHistory {
  if (typeof window === "undefined") {
    return getDefaultHistory()
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) {
      return getDefaultHistory()
    }

    const parsed = JSON.parse(stored) as StoredHistory

    // Validate structure
    if (!parsed.user || !Array.isArray(parsed.sessions)) {
      console.warn("[v0] Invalid history structure, returning default")
      return getDefaultHistory()
    }

    return parsed
  } catch (error) {
    console.error("[v0] Failed to load history:", error)
    return getDefaultHistory()
  }
}

export function saveHistory(history: StoredHistory): void {
  if (typeof window === "undefined") return

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
  } catch (error) {
    console.error("[v0] Failed to save history:", error)
  }
}

export function appendSession(session: PersistentSessionState): void {
  const history = loadHistory()

  // Check if session already exists (update it)
  const existingIndex = history.sessions.findIndex((s) => s.sessionId === session.sessionId)
  if (existingIndex >= 0) {
    history.sessions[existingIndex] = session
  } else {
    history.sessions.push(session)
  }

  // Keep only last 50 sessions
  if (history.sessions.length > 50) {
    history.sessions = history.sessions.slice(-50)
  }

  saveHistory(history)
}

export function updateUserProfile(patch: Partial<UserProfile>): void {
  const history = loadHistory()
  history.user = {
    ...history.user,
    ...patch,
    updatedAt: Date.now(),
  }
  saveHistory(history)
}

export function getUserProfile(): UserProfile {
  const history = loadHistory()
  return history.user
}

export function listSessions(): SessionSummary[] {
  const history = loadHistory()
  return history.sessions.map((session) => ({
    id: session.sessionId,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSec: session.durationSeconds,
    startSignals: session.startSignals,
    endSignals: session.endSignals,
    keyInsight: session.keyInsight,
    module: "therapy" as const,
    folder: (session as any).folder || undefined,
    tags: (session as any).tags || [],
  }))
}

export function updateSession(sessionId: string, patch: Partial<PersistentSessionState>): void {
  const history = loadHistory()
  const sessionIndex = history.sessions.findIndex((s) => s.sessionId === sessionId)

  if (sessionIndex >= 0) {
    history.sessions[sessionIndex] = {
      ...history.sessions[sessionIndex],
      ...patch,
    }
    saveHistory(history)
  }
}

export function getSession(sessionId: string): FullSession | null {
  const history = loadHistory()
  const session = history.sessions.find((s) => s.sessionId === sessionId)
  if (!session) return null

  return {
    id: session.sessionId,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSec: session.durationSeconds,
    startSignals: session.startSignals,
    endSignals: session.endSignals,
    keyInsight: session.keyInsight,
    module: "therapy" as const,
    folder: (session as any).folder || undefined,
    tags: (session as any).tags || [],
    turns: session.turns,
    report: session.report,
    reportVersion: session.reportVersion,
    reportGeneratedAt: session.reportGeneratedAt,
    interventions: session.interventions || [],
  }
}

export function saveSession(session: FullSession): void {
  const history = loadHistory()

  const persistentSession: PersistentSessionState & { folder?: string; tags?: string[] } = {
    sessionId: session.id,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSeconds: session.durationSec,
    stage: "completed",
    turns: session.turns,
    startSignals: session.startSignals,
    endSignals: session.endSignals,
    interventions: session.interventions,
    keyInsight: session.keyInsight,
    folder: session.folder,
    tags: session.tags,
  }

  const existingIndex = history.sessions.findIndex((s) => s.sessionId === session.id)
  if (existingIndex >= 0) {
    history.sessions[existingIndex] = persistentSession as PersistentSessionState
  } else {
    history.sessions.push(persistentSession as PersistentSessionState)
  }

  saveHistory(history)
}

export function updateSessionMeta(sessionId: string, meta: Partial<SessionMeta>): void {
  const history = loadHistory()
  const sessionIndex = history.sessions.findIndex((s) => s.sessionId === sessionId)

  if (sessionIndex >= 0) {
    const session = history.sessions[sessionIndex] as PersistentSessionState & SessionMeta
    if (meta.title !== undefined) session.title = meta.title
    if (meta.folder !== undefined) session.folder = meta.folder
    if (meta.tags !== undefined) session.tags = meta.tags
    history.sessions[sessionIndex] = session as PersistentSessionState
    saveHistory(history)
  }
}

export function deleteSession(sessionId: string): void {
  const history = loadHistory()
  history.sessions = history.sessions.filter((s) => s.sessionId !== sessionId)
  saveHistory(history)
}

export function getCustomFolders(): string[] {
  const history = loadHistory()
  const folders = new Set<string>()

  for (const session of history.sessions) {
    const folder = (session as any).folder
    if (folder && !["All", "Therapy", "Relacje", "Sen", "Praca"].includes(folder)) {
      folders.add(folder)
    }
  }

  return Array.from(folders)
}

export function exportHistoryJson(includeTranscript = true): string {
  const history = loadHistory()

  if (!includeTranscript) {
    // Remove turn text for privacy
    const sanitized: StoredHistory = {
      ...history,
      sessions: history.sessions.map((session) => ({
        ...session,
        turns: session.turns.map((turn) => ({
          ...turn,
          text: "[redacted]",
        })),
      })),
    }
    return JSON.stringify(sanitized, null, 2)
  }

  return JSON.stringify(history, null, 2)
}

export function downloadHistoryJson(includeTranscript = true): void {
  const json = exportHistoryJson(includeTranscript)
  const blob = new Blob([json], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `adaptain-history-${new Date().toISOString().split("T")[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function getSessionCount(): number {
  const history = loadHistory()
  return history.sessions.length
}

export function getLastSession(): PersistentSessionState | null {
  const history = loadHistory()
  if (history.sessions.length === 0) return null
  return history.sessions[history.sessions.length - 1]
}

export function clearHistory(): void {
  if (typeof window === "undefined") return
  localStorage.removeItem(STORAGE_KEY)
}

export function computeAggregates(sessions: PersistentSessionState[]): {
  emotionFrequency: Record<string, number>
  avgIntensity: number
  patternFrequency: Record<string, number>
  stabilityRatio: { stable: number; unstable: number }
  interventionEffectiveness: Array<{ name: string; accepted: number; rejected: number; partial: number }>
} {
  const emotionFrequency: Record<string, number> = {}
  const patternFrequency: Record<string, number> = {}
  let totalIntensity = 0
  let intensityCount = 0
  let stableCount = 0
  let unstableCount = 0
  const interventionStats: Record<string, { accepted: number; rejected: number; partial: number }> = {}

  for (const session of sessions) {
    // Count emotions
    if (session.startSignals?.emotional_label) {
      emotionFrequency[session.startSignals.emotional_label] =
        (emotionFrequency[session.startSignals.emotional_label] || 0) + 1
    }
    if (session.endSignals?.emotional_label) {
      emotionFrequency[session.endSignals.emotional_label] =
        (emotionFrequency[session.endSignals.emotional_label] || 0) + 1
    }

    // Average intensity
    if (session.startSignals?.intensity_1_10) {
      totalIntensity += session.startSignals.intensity_1_10
      intensityCount++
    }
    if (session.endSignals?.intensity_1_10) {
      totalIntensity += session.endSignals.intensity_1_10
      intensityCount++
    }

    // Count patterns
    if (session.startSignals?.dominant_pattern && session.startSignals.dominant_pattern !== "unknown") {
      patternFrequency[session.startSignals.dominant_pattern] =
        (patternFrequency[session.startSignals.dominant_pattern] || 0) + 1
    }
    if (session.endSignals?.dominant_pattern && session.endSignals.dominant_pattern !== "unknown") {
      patternFrequency[session.endSignals.dominant_pattern] =
        (patternFrequency[session.endSignals.dominant_pattern] || 0) + 1
    }

    // Stability ratio
    if (session.startSignals?.stability === "stable") stableCount++
    else if (session.startSignals?.stability === "unstable") unstableCount++
    if (session.endSignals?.stability === "stable") stableCount++
    else if (session.endSignals?.stability === "unstable") unstableCount++

    // Intervention effectiveness
    for (const intervention of session.interventions || []) {
      if (!interventionStats[intervention.name]) {
        interventionStats[intervention.name] = { accepted: 0, rejected: 0, partial: 0 }
      }
      interventionStats[intervention.name][intervention.accepted]++
    }
  }

  return {
    emotionFrequency,
    avgIntensity: intensityCount > 0 ? totalIntensity / intensityCount : 0,
    patternFrequency,
    stabilityRatio: { stable: stableCount, unstable: unstableCount },
    interventionEffectiveness: Object.entries(interventionStats).map(([name, stats]) => ({
      name,
      ...stats,
    })),
  }
}

export function getRecentSessions(limit = 10): PersistentSessionState[] {
  const history = loadHistory()
  return history.sessions.slice(-limit)
}

// Journal storage helpers
export function loadJournalEntries(userId: string): JournalEntry[] {
  if (typeof window === "undefined") return []

  try {
    const stored = localStorage.getItem(`${JOURNAL_STORAGE_KEY}.${userId}`)
    if (!stored) return []
    return JSON.parse(stored) as JournalEntry[]
  } catch (error) {
    console.error("[v0] Failed to load journal entries:", error)
    return []
  }
}

export function saveJournalEntries(userId: string, entries: JournalEntry[]): void {
  if (typeof window === "undefined") return

  try {
    localStorage.setItem(`${JOURNAL_STORAGE_KEY}.${userId}`, JSON.stringify(entries))
  } catch (error) {
    console.error("[v0] Failed to save journal entries:", error)
  }
}

export function appendJournalEntry(entry: JournalEntry): void {
  const entries = loadJournalEntries(entry.userId)
  entries.push(entry)
  saveJournalEntries(entry.userId, entries)
}

export function updateJournalEntry(userId: string, entryId: string, patch: Partial<JournalEntry>): void {
  const entries = loadJournalEntries(userId)
  const index = entries.findIndex((e) => e.id === entryId)
  if (index >= 0) {
    entries[index] = { ...entries[index], ...patch, updatedAt: Date.now() }
    saveJournalEntries(userId, entries)
  }
}

export function deleteJournalEntry(userId: string, entryId: string): void {
  const entries = loadJournalEntries(userId)
  const filtered = entries.filter((e) => e.id !== entryId)
  saveJournalEntries(userId, filtered)
}

export function getJournalEntriesByUser(userId: string): JournalEntry[] {
  return loadJournalEntries(userId).sort((a, b) => b.createdAt - a.createdAt)
}

export function hasContinuityProfile(): boolean {
  if (typeof window === "undefined") return false

  try {
    const stored = localStorage.getItem(CONTINUITY_PROFILE_KEY)
    if (!stored) return false

    const profile = JSON.parse(stored) as UserContinuityProfile
    // Return true only if at least one meaningful field is set
    return (
      profile.prefers_stay_mode !== undefined ||
      profile.typical_entry_state !== undefined ||
      profile.sensitivity_to_pressure !== undefined ||
      profile.recovery_speed !== undefined ||
      profile.exploration_style !== undefined
    )
  } catch {
    return false
  }
}

export function isContinuityProfileSkipped(): boolean {
  if (typeof window === "undefined") return false
  return localStorage.getItem(CONTINUITY_SKIPPED_KEY) === "true"
}

export function markContinuityProfileSkipped(): void {
  if (typeof window === "undefined") return
  localStorage.setItem(CONTINUITY_SKIPPED_KEY, "true")
}

export function clearContinuityProfileSkipped(): void {
  if (typeof window === "undefined") return
  localStorage.removeItem(CONTINUITY_SKIPPED_KEY)
}

export function saveContinuityProfile(profile: UserContinuityProfile): void {
  if (typeof window === "undefined") return
  localStorage.setItem(CONTINUITY_PROFILE_KEY, JSON.stringify(profile))
  // Clear skipped flag when profile is saved
  clearContinuityProfileSkipped()
}

export function loadContinuityProfile(): UserContinuityProfile | null {
  if (typeof window === "undefined") return null

  try {
    const stored = localStorage.getItem(CONTINUITY_PROFILE_KEY)
    if (!stored) return null
    return JSON.parse(stored) as UserContinuityProfile
  } catch {
    return null
  }
}

// Session Memory Lite storage helpers
export function loadSessionMemory(): SessionMemorySummary[] {
  if (typeof window === "undefined") return []

  try {
    return JSON.parse(localStorage.getItem(SESSION_MEMORY_KEY) || "[]")
  } catch {
    return []
  }
}

export function saveSessionMemorySummary(summary: SessionMemorySummary): void {
  if (typeof window === "undefined") return

  const history = loadSessionMemory()
  const next = [...history, summary].slice(-20) // Keep only last 20
  localStorage.setItem(SESSION_MEMORY_KEY, JSON.stringify(next))
}

export function getLastSessionMemory(): SessionMemorySummary | null {
  const history = loadSessionMemory()
  return history.length > 0 ? history[history.length - 1] : null
}
