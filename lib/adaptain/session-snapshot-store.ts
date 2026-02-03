/**
 * SESSION SNAPSHOT STORE — In-memory session storage
 * ADAPTAIN OS vA-session-snapshot (v1)
 * 
 * Best-effort session persistence without database.
 * Works within single runtime instance.
 */

import type { SessionSnapshot } from "./session-snapshot"

// In-memory store (per runtime instance)
const snapshotStore = new Map<string, SessionSnapshot>()

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SESSION KEY EXTRACTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

interface SessionContext {
  sessionId?: string
  userId?: string
  clientKey?: string
}

/**
 * Extract session key from request context
 * Priority: sessionId > userId > clientKey > fallback
 */
export function getSessionKey(context?: SessionContext): string {
  if (context?.sessionId) {
    return `session:${context.sessionId}`
  }
  if (context?.userId) {
    return `user:${context.userId}`
  }
  if (context?.clientKey) {
    return `client:${context.clientKey}`
  }
  return "dev-session"
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STORE OPERATIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Load snapshot for session
 */
export function loadSnapshot(sessionKey: string): SessionSnapshot | null {
  const snapshot = snapshotStore.get(sessionKey)
  if (snapshot) {
    console.log(`[SESSION_SNAPSHOT] Loaded snapshot for ${sessionKey}, turn=${snapshot.turnIndex}, phase=${snapshot.phase}`)
  } else {
    console.log(`[SESSION_SNAPSHOT] No existing snapshot for ${sessionKey}`)
  }
  return snapshot || null
}

/**
 * Save snapshot for session
 */
export function saveSnapshot(sessionKey: string, snapshot: SessionSnapshot): void {
  snapshotStore.set(sessionKey, snapshot)
  console.log(`[SESSION_SNAPSHOT] Saved snapshot for ${sessionKey}, turn=${snapshot.turnIndex}, phase=${snapshot.phase}`)
}

/**
 * Reset snapshot for session (dev-only)
 */
export function resetSnapshot(sessionKey: string): void {
  snapshotStore.delete(sessionKey)
  console.log(`[SESSION_SNAPSHOT] Reset snapshot for ${sessionKey}`)
}

/**
 * Get all active sessions (dev-only diagnostics)
 */
export function getAllSessions(): { key: string; turnIndex: number; phase: string }[] {
  const sessions: { key: string; turnIndex: number; phase: string }[] = []
  for (const [key, snapshot] of snapshotStore.entries()) {
    sessions.push({
      key,
      turnIndex: snapshot.turnIndex,
      phase: snapshot.phase,
    })
  }
  return sessions
}

/**
 * Get store size (dev-only)
 */
export function getStoreSize(): number {
  return snapshotStore.size
}
