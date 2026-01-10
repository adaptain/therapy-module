// ─────────────────────────────────────────────
// DEV UNDO SNAPSHOT SYSTEM
// Stores file snapshots before/after changes for rollback
// ─────────────────────────────────────────────

export interface UndoEntry {
  id: string
  timestamp: string
  file: string
  description?: string
  before: string
  after: string
}

export interface UndoLog {
  entries: UndoEntry[]
  maxEntries: number
}

const STORAGE_KEY = "adaptain_undo_log"
const MAX_ENTRIES = 5

// ─────────────────────────────────────────────
// Generate unique ID
// ─────────────────────────────────────────────
function generateId(): string {
  return `undo_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
}

// ─────────────────────────────────────────────
// Load undo log from localStorage
// ─────────────────────────────────────────────
export function loadUndoLog(): UndoLog {
  if (typeof window === "undefined") {
    return { entries: [], maxEntries: MAX_ENTRIES }
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored) as UndoLog
      return {
        entries: parsed.entries || [],
        maxEntries: parsed.maxEntries || MAX_ENTRIES,
      }
    }
  } catch (e) {
    console.warn("[UndoLog] Failed to load:", e)
  }

  return { entries: [], maxEntries: MAX_ENTRIES }
}

// ─────────────────────────────────────────────
// Save undo log to localStorage
// ─────────────────────────────────────────────
function saveUndoLog(log: UndoLog): void {
  if (typeof window === "undefined") return

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(log))
  } catch (e) {
    console.warn("[UndoLog] Failed to save:", e)
  }
}

// ─────────────────────────────────────────────
// Save a snapshot before/after a change
// ─────────────────────────────────────────────
export function saveUndoSnapshot(filePath: string, before: string, after: string, description?: string): UndoEntry {
  const log = loadUndoLog()

  const entry: UndoEntry = {
    id: generateId(),
    timestamp: new Date().toISOString(),
    file: filePath,
    description,
    before,
    after,
  }

  // Add new entry at the beginning
  log.entries.unshift(entry)

  // Keep only the last N entries
  if (log.entries.length > log.maxEntries) {
    log.entries = log.entries.slice(0, log.maxEntries)
  }

  saveUndoLog(log)

  return entry
}

// ─────────────────────────────────────────────
// Get the most recent undo entry
// ─────────────────────────────────────────────
export function getLastUndoEntry(): UndoEntry | null {
  const log = loadUndoLog()
  return log.entries[0] || null
}

// ─────────────────────────────────────────────
// Get all undo entries
// ─────────────────────────────────────────────
export function getAllUndoEntries(): UndoEntry[] {
  const log = loadUndoLog()
  return log.entries
}

// ─────────────────────────────────────────────
// Remove a specific undo entry by ID
// ─────────────────────────────────────────────
export function removeUndoEntry(id: string): boolean {
  const log = loadUndoLog()
  const initialLength = log.entries.length
  log.entries = log.entries.filter((e) => e.id !== id)

  if (log.entries.length < initialLength) {
    saveUndoLog(log)
    return true
  }
  return false
}

// ─────────────────────────────────────────────
// Clear all undo entries
// ─────────────────────────────────────────────
export function clearUndoLog(): void {
  saveUndoLog({ entries: [], maxEntries: MAX_ENTRIES })
}

// ─────────────────────────────────────────────
// Format entry for display
// ─────────────────────────────────────────────
export function formatUndoEntry(entry: UndoEntry): string {
  const date = new Date(entry.timestamp)
  const timeStr = date.toLocaleTimeString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
  })
  const desc = entry.description ? ` - ${entry.description}` : ""
  return `[${timeStr}] ${entry.file}${desc}`
}

// ─────────────────────────────────────────────
// Compute diff summary (simple line count change)
// ─────────────────────────────────────────────
export function getDiffSummary(entry: UndoEntry): {
  linesBefore: number
  linesAfter: number
  changeType: "added" | "removed" | "modified"
} {
  const linesBefore = entry.before.split("\n").length
  const linesAfter = entry.after.split("\n").length

  let changeType: "added" | "removed" | "modified" = "modified"
  if (linesBefore === 0 || entry.before.trim() === "") {
    changeType = "added"
  } else if (linesAfter === 0 || entry.after.trim() === "") {
    changeType = "removed"
  }

  return { linesBefore, linesAfter, changeType }
}

// ─────────────────────────────────────────────
// Undo the last change (returns info message, copies before-state to clipboard)
// Note: In browser context, we cannot write files directly - we return the content
// ─────────────────────────────────────────────
export function undoLastChange(): { success: boolean; message: string; content?: string } {
  const log = loadUndoLog()
  const last = log.entries[0]

  if (!last) {
    return {
      success: false,
      message: "Brak zmian do cofnięcia.",
    }
  }

  const timestamp = new Date(last.timestamp).toLocaleString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  })

  // Remove the entry from the log after "undoing"
  log.entries.shift()
  saveUndoLog(log)

  return {
    success: true,
    message: `Cofnięto zmianę z ${timestamp} w pliku ${last.file}. Poprzednia wersja skopiowana do schowka.`,
    content: last.before,
  }
}
