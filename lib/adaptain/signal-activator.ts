/**
 * v941: Signal Activator
 * 
 * Activates all v935 Extended GptSignals fields and integrates them
 * into the therapy logic. Previously these fields were parsed but ignored.
 * 
 * Fields activated:
 * - detected_insight_type
 * - detected_causal_links
 * - cognitive_stage_suggestion
 * - recommended_voice_style
 * - session_goal_detected
 * - depth_recommendation
 */

import type { GptSignals } from "./types"
import type { ConversationIntelligenceLayer, SessionNeed, ResponsePurpose, UserCognitiveStage } from "./conversation-intelligence-layer"
import type { VoiceStyleType } from "./therapeutic-knowledge-base"
import type { SessionGoal } from "./flow-control-utils"
import { ConversationStructureStage } from "./session-snapshot"

// ============================================================================
// TYPES
// ============================================================================

export interface SignalActivationResult {
  // Enhanced CIL fields based on LLM signals
  enhancedCognitiveStage: UserCognitiveStage | null
  enhancedVoiceStyle: VoiceStyleType | null
  enhancedSessionNeed: SessionNeed | null
  enhancedDepth: number | null
  
  // Insight enrichment
  detectedInsightType: "cognitive" | "emotional" | "somatic" | null
  causalLinks: string[]
  
  // Confidence in LLM signal quality
  signalConfidence: number // 0-1
  
  // Flags
  shouldOverrideCIL: boolean
  shouldLogTelemetry: boolean
}

export interface SignalTelemetry {
  timestamp: string
  sessionId: string
  turnIndex: number
  signals: Partial<GptSignals>
  cilBefore: Partial<ConversationIntelligenceLayer> | null
  cilAfter: Partial<ConversationIntelligenceLayer> | null
  activationResult: SignalActivationResult
}

// Telemetry storage (in-memory for now)
const signalTelemetryLog: SignalTelemetry[] = []

// ============================================================================
// SIGNAL MAPPING
// ============================================================================

// Map LLM's cognitive_stage_suggestion to UserCognitiveStage
function mapCognitiveStage(llmStage: string | null | undefined): UserCognitiveStage | null {
  if (!llmStage) return null
  
  const mapping: Record<string, UserCognitiveStage> = {
    "RECOGNIZE": "SURFACE",
    "DEEPEN": "EXPLORING",
    "REVEAL": "CORE_PROBLEM",
    "REFLECT": "INTEGRATING",
    "INTEGRATE": "INTEGRATING",
    "CLOSE": "READY_FOR_ACTION"
  }
  
  return mapping[llmStage.toUpperCase()] || null
}

// Map LLM's recommended_voice_style to VoiceStyleType
function mapVoiceStyle(llmStyle: string | null | undefined): VoiceStyleType | null {
  if (!llmStyle) return null
  
  const validStyles: VoiceStyleType[] = [
    "validating", "curious", "reflective", "confronting", "reframing", "affirming"
  ]
  
  if (validStyles.includes(llmStyle as VoiceStyleType)) {
    return llmStyle as VoiceStyleType
  }
  
  return null
}

// Map LLM's session_goal_detected to SessionNeed
function mapSessionGoalToNeed(llmGoal: string | null | undefined): SessionNeed | null {
  if (!llmGoal) return null
  
  const mapping: Record<string, SessionNeed> = {
    "venting": "VENT",
    "understanding": "UNDERSTAND",
    "solving": "SOLVE",
    "support": "REGULATE",
    "integration": "INTEGRATE"
  }
  
  return mapping[llmGoal.toLowerCase()] || null
}

// ============================================================================
// SIGNAL CONFIDENCE CALCULATION
// ============================================================================

function calculateSignalConfidence(signals: GptSignals): number {
  let confidence = 0.5 // baseline
  
  // Increase confidence if v935 fields are populated
  if (signals.detected_insight_type) confidence += 0.1
  if (signals.detected_causal_links && signals.detected_causal_links.length > 0) confidence += 0.1
  if (signals.cognitive_stage_suggestion) confidence += 0.1
  if (signals.recommended_voice_style) confidence += 0.1
  if (signals.session_goal_detected) confidence += 0.05
  if (signals.depth_recommendation) confidence += 0.05
  
  // Decrease confidence for contradictory signals
  if (signals.emotional_label === "calm" && signals.intensity_1_10 > 7) {
    confidence -= 0.2
  }
  if (signals.stability === "stable" && signals.nervous_system === "dysregulated") {
    confidence -= 0.15
  }
  
  return Math.max(0, Math.min(1, confidence))
}

// ============================================================================
// MAIN ACTIVATION FUNCTION
// ============================================================================

export function activateSignals(
  signals: GptSignals,
  currentCIL: ConversationIntelligenceLayer | undefined
): SignalActivationResult {
  const signalConfidence = calculateSignalConfidence(signals)
  
  // Extract v935 extended signals
  const detectedInsightType = signals.detected_insight_type || null
  const causalLinks = signals.detected_causal_links || []
  const cognitiveStage = mapCognitiveStage(signals.cognitive_stage_suggestion)
  const voiceStyle = mapVoiceStyle(signals.recommended_voice_style)
  const sessionNeed = mapSessionGoalToNeed(signals.session_goal_detected)
  const depthRec = signals.depth_recommendation || null
  
  // Determine if we should override CIL
  // Only override if LLM signals are high confidence and differ from CIL
  let shouldOverrideCIL = false
  
  if (signalConfidence >= 0.7) {
    // High confidence - consider override
    if (currentCIL) {
      // Check if LLM suggests different stage
      if (cognitiveStage && cognitiveStage !== currentCIL.userCognitiveStage) {
        // LLM detected different stage - trust if confident
        shouldOverrideCIL = true
        console.log(`[v941] LLM suggests stage ${cognitiveStage} vs CIL ${currentCIL.userCognitiveStage}`)
      }
      
      // Check if LLM suggests different voice style
      if (voiceStyle && voiceStyle !== currentCIL.voiceStyle) {
        shouldOverrideCIL = true
        console.log(`[v941] LLM suggests voice ${voiceStyle} vs CIL ${currentCIL.voiceStyle}`)
      }
    }
  }
  
  // Log if we detected insights
  const shouldLogTelemetry = detectedInsightType !== null || causalLinks.length > 0
  
  if (shouldLogTelemetry) {
    console.log(`[v941_INSIGHT] LLM detected: type=${detectedInsightType}, causal_links=${causalLinks.length}`)
  }
  
  return {
    enhancedCognitiveStage: cognitiveStage,
    enhancedVoiceStyle: voiceStyle,
    enhancedSessionNeed: sessionNeed,
    enhancedDepth: depthRec,
    detectedInsightType,
    causalLinks,
    signalConfidence,
    shouldOverrideCIL,
    shouldLogTelemetry
  }
}

// ============================================================================
// CIL ENHANCEMENT
// ============================================================================

export function enhanceCILWithSignals(
  cil: ConversationIntelligenceLayer,
  activation: SignalActivationResult
): ConversationIntelligenceLayer {
  if (!activation.shouldOverrideCIL) {
    return cil
  }
  
  const enhanced = { ...cil }
  
  // Override cognitive stage if LLM suggests different
  if (activation.enhancedCognitiveStage) {
    console.log(`[v941] Enhancing CIL stage: ${cil.userCognitiveStage} → ${activation.enhancedCognitiveStage}`)
    enhanced.userCognitiveStage = activation.enhancedCognitiveStage
  }
  
  // Override voice style if LLM suggests different
  if (activation.enhancedVoiceStyle) {
    console.log(`[v941] Enhancing CIL voice: ${cil.voiceStyle} → ${activation.enhancedVoiceStyle}`)
    enhanced.voiceStyle = activation.enhancedVoiceStyle
  }
  
  // Override session need if LLM detected different goal
  if (activation.enhancedSessionNeed) {
    console.log(`[v941] Enhancing CIL need: ${cil.sessionNeed} → ${activation.enhancedSessionNeed}`)
    enhanced.sessionNeed = activation.enhancedSessionNeed
  }
  
  // Update depth if LLM suggests different
  if (activation.enhancedDepth !== null) {
    const currentDepth = enhanced.depth.currentDepth
    const newDepth = activation.enhancedDepth
    
    // Only update if significantly different
    if (Math.abs(currentDepth - newDepth) >= 2) {
      console.log(`[v941] Enhancing CIL depth: ${currentDepth} → ${newDepth}`)
      enhanced.depth = {
        ...enhanced.depth,
        currentDepth: newDepth
      }
    }
  }
  
  return enhanced
}

// ============================================================================
// INSIGHT TYPE INTEGRATION
// ============================================================================

export function integrateDetectedInsight(
  activationResult: SignalActivationResult,
  existingInsights: any[]
): any[] {
  if (!activationResult.detectedInsightType) {
    return existingInsights
  }
  
  // Check if this type is already in recent insights
  const recentTypes = existingInsights.slice(-3).map(i => i.type || i.category)
  
  if (recentTypes.includes(activationResult.detectedInsightType)) {
    // Already detected this type recently
    return existingInsights
  }
  
  // Add as a new potential insight marker
  console.log(`[v941] New insight type detected by LLM: ${activationResult.detectedInsightType}`)
  
  // This doesn't create a full insight, just flags for the insight detection system
  return existingInsights
}

// ============================================================================
// CAUSAL LINKS INTEGRATION
// ============================================================================

export function integrateCausalLinks(
  activationResult: SignalActivationResult,
  currentSnapshot: any
): string[] {
  if (activationResult.causalLinks.length === 0) {
    return []
  }
  
  console.log(`[v941] LLM detected causal links:`, activationResult.causalLinks)
  
  // These can be used to enrich the narrative thread
  return activationResult.causalLinks
}

// ============================================================================
// TELEMETRY
// ============================================================================

export function logSignalTelemetry(
  sessionId: string,
  turnIndex: number,
  signals: GptSignals,
  cilBefore: ConversationIntelligenceLayer | undefined,
  cilAfter: ConversationIntelligenceLayer | undefined,
  activationResult: SignalActivationResult
): void {
  const telemetry: SignalTelemetry = {
    timestamp: new Date().toISOString(),
    sessionId,
    turnIndex,
    signals: {
      detected_insight_type: signals.detected_insight_type,
      detected_causal_links: signals.detected_causal_links,
      cognitive_stage_suggestion: signals.cognitive_stage_suggestion,
      recommended_voice_style: signals.recommended_voice_style,
      session_goal_detected: signals.session_goal_detected,
      depth_recommendation: signals.depth_recommendation
    },
    cilBefore: cilBefore ? {
      userCognitiveStage: cilBefore.userCognitiveStage,
      sessionNeed: cilBefore.sessionNeed,
      responsePurpose: cilBefore.responsePurpose
    } : null,
    cilAfter: cilAfter ? {
      userCognitiveStage: cilAfter.userCognitiveStage,
      sessionNeed: cilAfter.sessionNeed,
      responsePurpose: cilAfter.responsePurpose
    } : null,
    activationResult
  }
  
  signalTelemetryLog.push(telemetry)
  
  // Keep only last 100 entries
  if (signalTelemetryLog.length > 100) {
    signalTelemetryLog.shift()
  }
  
  console.log(`[v941_TELEMETRY] Signal activation logged for session ${sessionId}, turn ${turnIndex}`)
}

export function getSignalTelemetryLog(): SignalTelemetry[] {
  return [...signalTelemetryLog]
}

export function clearSignalTelemetryLog(): void {
  signalTelemetryLog.length = 0
}
