/**
 * RUNTIME TRACE — Per-request layer call tracking
 * ADAPTAIN OS v635
 * 
 * Tracks which layers were called during a chat request.
 * Stores the last trace for DEV panel audit display.
 */

interface ChatTrace {
  called: string[]
  at: string
}

// Current request trace (cleared after finalize)
let currentTrace: string[] = []

// Last finalized trace (persisted for DEV panel)
let lastChatTrace: ChatTrace | null = null

/**
 * Mark a layer as called during current request
 */
export function markLayerCalled(name: string): void {
  if (!currentTrace.includes(name)) {
    currentTrace.push(name)
  }
}

/**
 * Finalize the current trace and store as lastChatTrace
 * Call this at the end of a chat request (after generating response)
 */
export function finalizeChatTrace(): ChatTrace {
  const trace: ChatTrace = {
    called: [...currentTrace],
    at: new Date().toISOString(),
  }
  lastChatTrace = trace
  currentTrace = [] // Reset for next request
  console.log("[RUNTIME_TRACE] Finalized chat trace:", trace.called.length, "layers called")
  return trace
}

/**
 * Get the last finalized chat trace (for DEV panel audit)
 */
export function getLastChatTrace(): ChatTrace | null {
  return lastChatTrace
}

/**
 * Clear the last chat trace (for testing)
 */
export function clearLastChatTrace(): void {
  lastChatTrace = null
  currentTrace = []
}

/**
 * Get current (in-progress) trace for debugging
 */
export function getCurrentTrace(): string[] {
  return [...currentTrace]
}
