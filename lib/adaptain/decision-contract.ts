/**
 * DecisionContract v1.0
 * Centralizes decision ownership between OS_CORE, LLM_DRIVER, and INSIGHT_ENGINE
 *
 * Decision Flow:
 * - routing / system → OS_CORE (when OS_ENFORCED && OS_CORE_MODE === "full")
 * - dialogue + therapy → LLM_DRIVER
 * - reflection → INSIGHT_ENGINE
 */

import { OS_CORE_MODE, OS_ENFORCED, isFullExecution } from "./os-core"

// ============================================================================
// TYPES
// ============================================================================

export type DecisionSource = "OS_CORE" | "LLM_DRIVER" | "INSIGHT_ENGINE" | "KERNEL_TERMINAL"

export type DecisionDomain =
  | "routing" // Request routing decisions
  | "system" // System-level decisions (soft entry, greetings)
  | "dialogue" // Conversation flow
  | "therapy" // Therapeutic content generation
  | "reflection" // Insight reflection/summary
  | "knowledge" // Knowledge retrieval decisions

export interface DecisionContext {
  userMessage: string
  isGreeting?: boolean
  isReflectionRequest?: boolean
  isTherapyRelated?: boolean
  hasInsight?: boolean
  insightDepth?: number
  conversationTurnCount?: number
}

export interface DecisionResult {
  source: DecisionSource
  domain: DecisionDomain
  reason: string
  shouldSkipLlm: boolean
  timestamp: number
}

// ============================================================================
// DETECTION HELPERS
// ============================================================================

const GREETING_PATTERNS = [
  /^hej\b/i,
  /^cześć\b/i,
  /^czesc\b/i,
  /^siema\b/i,
  /^witaj\b/i,
  /^dzień dobry\b/i,
  /^dzien dobry\b/i,
  /^dobry wieczór\b/i,
  /^hello\b/i,
  /^hi\b/i,
  /^hey\b/i,
]

const REFLECTION_PATTERNS = [
  /podsumuj/i,
  /co zauważyłeś/i,
  /co zauwazyles/i,
  /mój proces/i,
  /moj proces/i,
  /czego się nauczyłem/i,
  /czego sie nauczylem/i,
  /wnioski/i,
  /summarize/i,
  /reflect/i,
  /my progress/i,
]

const THERAPY_PATTERNS = [
  /chciałbym zrozumieć/i,
  /chcialbym zrozumiec/i,
  /czuję/i,
  /czuje/i,
  /boję się/i,
  /boje sie/i,
  /martwię się/i,
  /martwie sie/i,
  /stres/i,
  /lęk/i,
  /lek/i,
  /smutek/i,
  /złość/i,
  /zlosc/i,
  /relacja/i,
  /konflikt/i,
  /pattern/i,
  /wzorce/i,
]

function isGreeting(text: string): boolean {
  const trimmed = text.trim()
  return GREETING_PATTERNS.some((p) => p.test(trimmed))
}

function isReflectionRequest(text: string): boolean {
  return REFLECTION_PATTERNS.some((p) => p.test(text))
}

function isTherapyRelated(text: string): boolean {
  return THERAPY_PATTERNS.some((p) => p.test(text))
}

// ============================================================================
// MAIN DECISION FUNCTION
// ============================================================================

export function resolveDecision(domain: DecisionDomain, context: DecisionContext): DecisionResult {
  const timestamp = Date.now()

  // Log decision entry
  console.log("[DecisionContract] resolveDecision called", {
    domain,
    isFullExecution,
    OS_CORE_MODE,
    OS_ENFORCED,
    userMessagePreview: context.userMessage.slice(0, 50),
  })

  // ─────────────────────────────────────────────────────────────────────────
  // FULL EXECUTION MODE: OS_CORE takes terminal decisions
  // ─────────────────────────────────────────────────────────────────────────
  if (isFullExecution) {
    // ROUTING domain → OS_CORE
    if (domain === "routing") {
      console.log("[DecisionContract] Decision source: OS_CORE (routing)")
      return {
        source: "OS_CORE",
        domain,
        reason: "Full execution mode: OS_CORE handles routing",
        shouldSkipLlm: false, // Routing doesn't skip LLM, just decides path
        timestamp,
      }
    }

    // SYSTEM domain (greetings, soft entry) → OS_CORE with terminal response
    if (domain === "system") {
      const greeting = isGreeting(context.userMessage)
      if (greeting) {
        console.log("[DecisionContract] Decision source: KERNEL_TERMINAL (system/greeting)")
        return {
          source: "KERNEL_TERMINAL",
          domain,
          reason: "Full execution mode: Kernel handles system greetings terminally",
          shouldSkipLlm: true,
          timestamp,
        }
      }
      console.log("[DecisionContract] Decision source: OS_CORE (system)")
      return {
        source: "OS_CORE",
        domain,
        reason: "Full execution mode: OS_CORE handles system decisions",
        shouldSkipLlm: false,
        timestamp,
      }
    }

    // REFLECTION domain → INSIGHT_ENGINE
    if (domain === "reflection") {
      const reflectionReq = isReflectionRequest(context.userMessage) || context.isReflectionRequest
      if (reflectionReq && context.hasInsight && (context.insightDepth ?? 0) >= 2) {
        console.log("[DecisionContract] Decision source: INSIGHT_ENGINE (reflection)")
        return {
          source: "INSIGHT_ENGINE",
          domain,
          reason: "Full execution mode: InsightEngine handles reflection with sufficient depth",
          shouldSkipLlm: false, // InsightEngine still uses LLM for generation
          timestamp,
        }
      }
    }

    // THERAPY domain → LLM_DRIVER (with OS routing)
    if (domain === "therapy" || domain === "dialogue") {
      const therapyRelated = isTherapyRelated(context.userMessage) || context.isTherapyRelated
      if (therapyRelated) {
        console.log("[DecisionContract] Decision source: LLM_DRIVER (therapy)")
        return {
          source: "LLM_DRIVER",
          domain,
          reason: "Full execution mode: LLM_DRIVER handles therapy content with OS routing",
          shouldSkipLlm: false,
          timestamp,
        }
      }
    }

    // KNOWLEDGE domain → OS_CORE routes, LLM generates
    if (domain === "knowledge") {
      console.log("[DecisionContract] Decision source: OS_CORE (knowledge routing)")
      return {
        source: "OS_CORE",
        domain,
        reason: "Full execution mode: OS_CORE routes knowledge, LLM generates",
        shouldSkipLlm: false,
        timestamp,
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // HINT MODE or OFF: LLM_DRIVER handles everything
  // ─────────────────────────────────────────────────────────────────────────
  console.log("[DecisionContract] Decision source: LLM_DRIVER (default)")
  return {
    source: "LLM_DRIVER",
    domain,
    reason: `OS mode ${OS_CORE_MODE}: LLM_DRIVER handles all decisions`,
    shouldSkipLlm: false,
    timestamp,
  }
}

// ============================================================================
// DECISION TRACE (for diagnostics)
// ============================================================================

export interface DecisionTrace {
  input: string
  domain: DecisionDomain
  result: DecisionResult
  flags: {
    OS_CORE_MODE: string
    OS_ENFORCED: boolean
    isFullExecution: boolean
  }
}

const decisionTraceHistory: DecisionTrace[] = []
const MAX_TRACE_HISTORY = 50

export function traceDecision(input: string, domain: DecisionDomain, context: DecisionContext): DecisionTrace {
  const result = resolveDecision(domain, context)

  const trace: DecisionTrace = {
    input,
    domain,
    result,
    flags: {
      OS_CORE_MODE,
      OS_ENFORCED,
      isFullExecution,
    },
  }

  // Keep history bounded
  decisionTraceHistory.push(trace)
  if (decisionTraceHistory.length > MAX_TRACE_HISTORY) {
    decisionTraceHistory.shift()
  }

  return trace
}

export function getDecisionTraceHistory(): DecisionTrace[] {
  return [...decisionTraceHistory]
}

export function clearDecisionTraceHistory(): void {
  decisionTraceHistory.length = 0
}

// ============================================================================
// DECISION MATRIX (for audit report)
// ============================================================================

export interface DecisionMatrixEntry {
  trigger: string
  expectedSource: DecisionSource
  expectedDomain: DecisionDomain
  expectedSkipLlm: boolean
}

export const DECISION_MATRIX: DecisionMatrixEntry[] = [
  { trigger: "hej", expectedSource: "KERNEL_TERMINAL", expectedDomain: "system", expectedSkipLlm: true },
  { trigger: "cześć", expectedSource: "KERNEL_TERMINAL", expectedDomain: "system", expectedSkipLlm: true },
  { trigger: "dzień dobry", expectedSource: "KERNEL_TERMINAL", expectedDomain: "system", expectedSkipLlm: true },
  {
    trigger: "chciałbym zrozumieć swoje wzorce stresowe",
    expectedSource: "LLM_DRIVER",
    expectedDomain: "therapy",
    expectedSkipLlm: false,
  },
  {
    trigger: "czy możesz podsumować mój proces?",
    expectedSource: "INSIGHT_ENGINE",
    expectedDomain: "reflection",
    expectedSkipLlm: false,
  },
  {
    trigger: "czuję lęk przed spotkaniem",
    expectedSource: "LLM_DRIVER",
    expectedDomain: "therapy",
    expectedSkipLlm: false,
  },
  { trigger: "czym jest lęk?", expectedSource: "OS_CORE", expectedDomain: "knowledge", expectedSkipLlm: false },
  {
    trigger: "dlaczego stresuję się przed deadlinem?",
    expectedSource: "LLM_DRIVER",
    expectedDomain: "therapy",
    expectedSkipLlm: false,
  },
]

export function runDecisionMatrixTest(): Array<{
  trigger: string
  expected: DecisionMatrixEntry
  actual: DecisionResult
  passed: boolean
}> {
  return DECISION_MATRIX.map((entry) => {
    const context: DecisionContext = {
      userMessage: entry.trigger,
      isGreeting: isGreeting(entry.trigger),
      isReflectionRequest: isReflectionRequest(entry.trigger),
      isTherapyRelated: isTherapyRelated(entry.trigger),
      hasInsight: entry.expectedDomain === "reflection",
      insightDepth: entry.expectedDomain === "reflection" ? 3 : 0,
    }

    const actual = resolveDecision(entry.expectedDomain, context)

    const passed = actual.source === entry.expectedSource && actual.shouldSkipLlm === entry.expectedSkipLlm

    return {
      trigger: entry.trigger,
      expected: entry,
      actual,
      passed,
    }
  })
}

// ============================================================================
// EXPORTS
// ============================================================================

export { isGreeting, isReflectionRequest, isTherapyRelated }
