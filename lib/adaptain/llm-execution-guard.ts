/**
 * v940: LLM Execution Guard
 * 
 * Validates LLM response coherence, detects overreach, and provides safe mode.
 * Prevents runaway behavior and ensures system stability.
 */

import type { GptSignals } from "./types"
import type { ConversationIntelligenceLayer } from "./conversation-intelligence-layer"

// ============================================================================
// TYPES
// ============================================================================

export interface SignalRange {
  minIntensity: number
  maxIntensity: number
  allowedEmotions: string[]
  allowedNeeds: string[]
  allowedPatterns: string[]
}

export interface CoherenceResult {
  coherent: boolean
  issues: string[]
  severity: "none" | "minor" | "major" | "critical"
}

export interface OverreachResult {
  detected: boolean
  reason: string | null
  recommendedAction: "proceed" | "warn" | "safe_mode"
}

export interface ExecutionGuardResult {
  canProceed: boolean
  inSafeMode: boolean
  coherence: CoherenceResult
  overreach: OverreachResult
  warnings: string[]
  tokenBudgetStatus: "ok" | "warning" | "exceeded"
}

// ============================================================================
// CONSTANTS
// ============================================================================

const MAX_SYSTEM_PROMPT_TOKENS = 12000 // v940: Token budget limit
const WARNING_TOKEN_THRESHOLD = 10000

// Expected signal ranges based on conversation context
const DEFAULT_SIGNAL_RANGE: SignalRange = {
  minIntensity: 1,
  maxIntensity: 10,
  allowedEmotions: ["calm", "anxious", "sad", "angry", "numb", "overwhelmed", "hopeful", "mixed"],
  allowedNeeds: ["rest", "safety", "clarity", "support", "belonging", "control", "meaning"],
  allowedPatterns: ["rumination", "avoidance", "perfectionism", "self_criticism", "withdrawal", "impulsivity", "unknown"]
}

// Safe mode state
let safeModeActive = false
let safeModeReason: string | null = null
let safeModeTriggeredAt: Date | null = null

// ============================================================================
// COHERENCE VALIDATION
// ============================================================================

export function validateCoherence(
  signals: GptSignals,
  assistantText: string,
  cil: ConversationIntelligenceLayer | undefined
): CoherenceResult {
  const issues: string[] = []
  
  // 1) Check signal-text alignment
  if (signals.emotional_label === "calm" && signals.intensity_1_10 > 7) {
    issues.push("Signal mismatch: 'calm' emotion with high intensity")
  }
  
  if (signals.emotional_label === "overwhelmed" && signals.intensity_1_10 < 4) {
    issues.push("Signal mismatch: 'overwhelmed' emotion with low intensity")
  }
  
  // 2) Check CIL-response alignment
  if (cil) {
    // If CIL says LISTEN but response has multiple questions
    const questionCount = (assistantText.match(/\?/g) || []).length
    if (cil.responsePurpose === "LISTEN" && questionCount > 1) {
      issues.push("CIL-response mismatch: LISTEN purpose but multiple questions asked")
    }
    
    // If CIL says CLOSE but response doesn't have closing markers
    if (cil.responsePurpose === "CLOSE" && assistantText.length > 200) {
      if (!/(dziękuję|do zobaczenia|na dziś|take care|goodbye)/i.test(assistantText)) {
        issues.push("CIL-response mismatch: CLOSE purpose but no closing markers")
      }
    }
  }
  
  // 3) Check for contradictory signals
  if (signals.stability === "stable" && signals.nervous_system === "dysregulated") {
    issues.push("Signal contradiction: stable + dysregulated")
  }
  
  // 4) Check for response completeness
  if (assistantText.length < 20) {
    issues.push("Response too short (< 20 chars)")
  }
  
  // 5) Check for forbidden patterns in response
  const FORBIDDEN_STARTS = ["jako ai", "as an ai", "nie jestem w stanie", "nie mogę pomóc"]
  const lowerText = assistantText.toLowerCase()
  for (const forbidden of FORBIDDEN_STARTS) {
    if (lowerText.startsWith(forbidden)) {
      issues.push(`Forbidden response start: "${forbidden}"`)
    }
  }
  
  // Determine severity
  let severity: CoherenceResult["severity"] = "none"
  if (issues.length === 1) severity = "minor"
  else if (issues.length === 2) severity = "major"
  else if (issues.length >= 3) severity = "critical"
  
  return {
    coherent: issues.length === 0,
    issues,
    severity
  }
}

// ============================================================================
// OVERREACH DETECTION
// ============================================================================

export function detectOverreach(
  signals: GptSignals,
  expectedRange: SignalRange = DEFAULT_SIGNAL_RANGE
): OverreachResult {
  // 1) Check intensity out of expected range
  if (signals.intensity_1_10 < expectedRange.minIntensity || 
      signals.intensity_1_10 > expectedRange.maxIntensity) {
    return {
      detected: true,
      reason: `Intensity ${signals.intensity_1_10} outside expected range [${expectedRange.minIntensity}-${expectedRange.maxIntensity}]`,
      recommendedAction: "warn"
    }
  }
  
  // 2) Check for unexpected emotional label
  if (!expectedRange.allowedEmotions.includes(signals.emotional_label)) {
    return {
      detected: true,
      reason: `Unexpected emotion: ${signals.emotional_label}`,
      recommendedAction: "warn"
    }
  }
  
  // 3) Check for v935 signals that suggest LLM is "making up" therapy
  if (signals.detected_insight_type && signals.depth_recommendation) {
    // If LLM claims high insight but depth is low, something is off
    if (signals.detected_insight_type === "somatic" && signals.depth_recommendation < 3) {
      return {
        detected: true,
        reason: "Somatic insight claimed but low depth recommended - possible hallucination",
        recommendedAction: "warn"
      }
    }
  }
  
  // 4) Check for rapid escalation signal
  if (signals.readiness_for_change === "high" && signals.stability === "unstable") {
    return {
      detected: true,
      reason: "High readiness claimed but user is unstable - risky escalation",
      recommendedAction: "safe_mode"
    }
  }
  
  return {
    detected: false,
    reason: null,
    recommendedAction: "proceed"
  }
}

// ============================================================================
// ORCHESTRATOR COMPLIANCE CHECK
// ============================================================================

export function checkOrchestratorCompliance(
  response: string,
  orchestratorInstruction: string | null
): { compliant: boolean; violations: string[] } {
  if (!orchestratorInstruction) {
    return { compliant: true, violations: [] }
  }
  
  const violations: string[] = []
  const lowerResponse = response.toLowerCase()
  const lowerInstruction = orchestratorInstruction.toLowerCase()
  
  // Check for explicit instruction violations
  if (lowerInstruction.includes("nie zadawaj pytań") || lowerInstruction.includes("no questions")) {
    const questionCount = (response.match(/\?/g) || []).length
    if (questionCount > 0) {
      violations.push(`Orchestrator said no questions, but ${questionCount} found`)
    }
  }
  
  if (lowerInstruction.includes("zamknięcie") || lowerInstruction.includes("closing")) {
    if (!/(dziękuję|do zobaczenia|na dziś|take care|goodbye|na koniec)/i.test(lowerResponse)) {
      violations.push("Orchestrator requested closing but no closing markers found")
    }
  }
  
  if (lowerInstruction.includes("krótko") || lowerInstruction.includes("briefly")) {
    if (response.length > 300) {
      violations.push(`Orchestrator requested brief response but got ${response.length} chars`)
    }
  }
  
  return {
    compliant: violations.length === 0,
    violations
  }
}

// ============================================================================
// TOKEN BUDGET CHECK
// ============================================================================

export function checkTokenBudget(
  systemPromptParts: (string | null | undefined)[]
): { status: "ok" | "warning" | "exceeded"; estimatedTokens: number } {
  // Rough token estimation (1 token ≈ 4 chars for English, 2-3 for Polish)
  const totalChars = systemPromptParts
    .filter(Boolean)
    .reduce((sum, part) => sum + (part?.length || 0), 0)
  
  const estimatedTokens = Math.ceil(totalChars / 3) // Conservative for Polish
  
  let status: "ok" | "warning" | "exceeded" = "ok"
  if (estimatedTokens > MAX_SYSTEM_PROMPT_TOKENS) {
    status = "exceeded"
  } else if (estimatedTokens > WARNING_TOKEN_THRESHOLD) {
    status = "warning"
  }
  
  return { status, estimatedTokens }
}

// ============================================================================
// SAFE MODE
// ============================================================================

export function triggerSafeMode(reason: string): void {
  safeModeActive = true
  safeModeReason = reason
  safeModeTriggeredAt = new Date()
  console.log(`[v940_SAFE_MODE] TRIGGERED: ${reason}`)
}

export function exitSafeMode(): void {
  safeModeActive = false
  safeModeReason = null
  safeModeTriggeredAt = null
  console.log(`[v940_SAFE_MODE] EXITED`)
}

export function isSafeModeActive(): boolean {
  return safeModeActive
}

export function getSafeModeStatus(): { active: boolean; reason: string | null; since: Date | null } {
  return {
    active: safeModeActive,
    reason: safeModeReason,
    since: safeModeTriggeredAt
  }
}

// ============================================================================
// MAIN GUARD FUNCTION
// ============================================================================

export function runExecutionGuard(params: {
  signals: GptSignals
  assistantText: string
  cil: ConversationIntelligenceLayer | undefined
  orchestratorInstruction: string | null
  systemPromptParts: (string | null | undefined)[]
}): ExecutionGuardResult {
  const { signals, assistantText, cil, orchestratorInstruction, systemPromptParts } = params
  const warnings: string[] = []
  
  // 1) Check token budget
  const tokenBudget = checkTokenBudget(systemPromptParts)
  if (tokenBudget.status === "exceeded") {
    warnings.push(`Token budget exceeded: ~${tokenBudget.estimatedTokens} tokens`)
    triggerSafeMode("Token budget exceeded")
  } else if (tokenBudget.status === "warning") {
    warnings.push(`Token budget warning: ~${tokenBudget.estimatedTokens} tokens`)
  }
  
  // 2) Check coherence
  const coherence = validateCoherence(signals, assistantText, cil)
  if (coherence.severity === "critical") {
    warnings.push(...coherence.issues)
    triggerSafeMode(`Critical coherence issues: ${coherence.issues.join(", ")}`)
  } else if (coherence.severity === "major") {
    warnings.push(...coherence.issues)
  }
  
  // 3) Check overreach
  const overreach = detectOverreach(signals)
  if (overreach.detected) {
    warnings.push(overreach.reason || "Overreach detected")
    if (overreach.recommendedAction === "safe_mode") {
      triggerSafeMode(overreach.reason || "Overreach detected")
    }
  }
  
  // 4) Check orchestrator compliance
  const compliance = checkOrchestratorCompliance(assistantText, orchestratorInstruction)
  if (!compliance.compliant) {
    warnings.push(...compliance.violations)
  }
  
  // Determine if we can proceed
  const canProceed = !safeModeActive && coherence.severity !== "critical"
  
  return {
    canProceed,
    inSafeMode: safeModeActive,
    coherence,
    overreach,
    warnings,
    tokenBudgetStatus: tokenBudget.status
  }
}

// ============================================================================
// SAFE MODE RESPONSE GENERATION
// ============================================================================

export function getSafeModeResponse(lang: "pl" | "en"): string {
  if (lang === "pl") {
    return "Jestem tu z Tobą. Czy możesz mi powiedzieć więcej o tym, co teraz czujesz?"
  }
  return "I'm here with you. Can you tell me more about what you're feeling right now?"
}
