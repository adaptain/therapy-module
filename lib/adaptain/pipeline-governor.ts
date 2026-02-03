/**
 * Pipeline Governor - Central decision maker for assistant text composition
 *
 * This module provides a single point of control for:
 * 1. Deciding which text layers are active (GPT, TopicBridge, AIDriftBridge)
 * 2. Selecting the question source (GPT, guided, elicitation, reinforcer)
 * 3. Humanizing bridge transitions (removing robotic phrasing)
 * 4. Producing a single unified output
 * 5. Controlling insight pipeline (v395+)
 * 6. Managing reflection generation policy (v395+)
 */

import type { FlowState, ReadinessDecision, CausalLink } from "./session-memory"
import type { Insight, AggregatedInsights, ReflectionTelemetry } from "./insight"
import { generateReasoningBridge, formatReasoningBridgePrompt, type ReasoningBridgeContext } from "./reasoning-bridge"

// ============================================================================
// TYPES
// ============================================================================

export type QuestionSource = "gpt" | "guided" | "elicitation" | "reinforcer" | "bridge" | "none"

export interface ReasoningBridgeInfo {
  used: boolean
  domains: string[]
  quote: string
  chunksUsed: number
}

export interface GovernorLayers {
  gptResponse: boolean // Base GPT text used
  topicBridge: boolean // Topic bridge override active
  aiDriftBridge: boolean // AI drift bridge override active
  questionSource: QuestionSource
}

export interface InsightPipelineLayers {
  insightDetection: "active" | "bypassed" | "filtered"
  insightAggregator: "active" | "bypassed" | "skipped"
  insightDepthScorer: "active" | "bypassed"
  causalLinkDetector: "active" | "bypassed"
  narrativeThreadBuilder: "active" | "bypassed"
}

export interface ReflectionPipelineLayers {
  reflectionPolicy: "allowed" | "blocked_cooldown" | "blocked_insufficient" | "blocked_first_insight"
  therapeuticSummary: "generated" | "skipped" | "fallback"
  sessionInsightStatus: "visible" | "hidden"
  cooldownActive: boolean
  cooldownRemainingMs: number
}

export interface AntiDuplicationLayers {
  duplicateInsightFilter: "active" | "bypassed"
  duplicateQuestionFilter: "active" | "bypassed"
  lastInsightId: string | null
  lastQuestionHash: string | null
}

export interface GovernorDecision {
  layers: GovernorLayers
  insightPipeline: InsightPipelineLayers
  reflectionPipeline: ReflectionPipelineLayers
  antiDuplication: AntiDuplicationLayers
  finalText: string
  finalQuestion: string | null
  bridgeApplied: boolean
  debugLog: string[]
  reasoningBridge?: ReasoningBridgeInfo
  reasoningBridgePrompt?: string
}

export interface TopicBridgeInput {
  active: boolean
  text: string
  choiceQuestion: string
}

export interface AIDriftInput {
  isDrifting: boolean
  bridge: string
  fromTopic: string
  toTopic: string
}

export interface GuidedQuestionInput {
  question: string
  type: "open" | "deepening" | "reinforcer"
}

export interface InsightPipelineInput {
  currentInsight: Insight | null
  allSessionInsights: Insight[]
  aggregatedInsights: AggregatedInsights | null
  causalLinks: CausalLink[]
  hasCausalChain: boolean
  hasNarrativeThread: boolean
  readinessDecision: ReadinessDecision | null
  reflectionTelemetry: ReflectionTelemetry | null
  cooldownRemainingMs: number
  isFirstInsight: boolean
}

export interface ReasoningBridgeInput {
  domainsAfterLinker?: string[]
  selectedMove?: string
  userInput?: string
}

// ============================================================================
// HUMANIZATION PATTERNS
// ============================================================================

const ROBOTIC_PATTERNS_PL: Array<{ pattern: RegExp; replacement: string }> = [
  // Bridge patterns
  { pattern: /Zauważam,? że zaczynamy dotykać tematu/gi, replacement: "Słyszę, że pojawia się też wątek" },
  { pattern: /Wolisz kontynuować rozmowę o/gi, replacement: "Chcesz zostać przy" },
  { pattern: /czy przejść do/gi, replacement: "czy poruszyć" },
  // Generic robotic phrases
  { pattern: /Rozumiem,? że to dla Ciebie/gi, replacement: "To brzmi jak" },
  { pattern: /Słyszę,? że mówisz o/gi, replacement: "Mówisz o" },
  { pattern: /Czy możesz powiedzieć więcej o tym,? jak/gi, replacement: "Jak" },
]

const ROBOTIC_PATTERNS_EN: Array<{ pattern: RegExp; replacement: string }> = [
  // Bridge patterns
  { pattern: /I notice we'?re starting to touch on/gi, replacement: "I hear there's also" },
  { pattern: /Would you prefer to continue discussing/gi, replacement: "Would you like to stay with" },
  { pattern: /or move to/gi, replacement: "or explore" },
  // Generic robotic phrases
  { pattern: /I understand that this is/gi, replacement: "This sounds" },
  { pattern: /I hear you saying/gi, replacement: "You're saying" },
  { pattern: /Can you tell me more about how/gi, replacement: "How" },
]

function humanizeBridge(text: string, lang: "pl" | "en"): string {
  const patterns = lang === "pl" ? ROBOTIC_PATTERNS_PL : ROBOTIC_PATTERNS_EN
  let result = text
  for (const { pattern, replacement } of patterns) {
    result = result.replace(pattern, replacement)
  }
  return result
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function countQuestionMarks(text: string): number {
  return (text.match(/\?/g) || []).length
}

function sanitizeToOneQuestion(text: string): string {
  if (!text || typeof text !== "string") return text || ""
  const questionCount = countQuestionMarks(text)
  if (questionCount <= 1) return text

  const firstQuestionIdx = text.indexOf("?")
  if (firstQuestionIdx === -1) return text

  let endIdx = firstQuestionIdx + 1
  while (endIdx < text.length && /[\s"')\]]/.test(text[endIdx])) {
    endIdx++
  }

  return text.slice(0, endIdx).trim()
}

function textEndsWithQuestion(text: string): boolean {
  if (!text) return false
  const trimmed = text.trim()
  return /\?\s*["')\]]?\s*$/.test(trimmed)
}

function hashQuestion(question: string): string {
  if (!question) return ""
  // Simple hash: lowercase, remove punctuation, take first 50 chars
  return question
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .slice(0, 50)
}

// ============================================================================
// INSIGHT PIPELINE GOVERNOR
// ============================================================================

export function governInsightPipeline(
  input: InsightPipelineInput,
  debugLog: string[],
): {
  insightPipeline: InsightPipelineLayers
  reflectionPipeline: ReflectionPipelineLayers
  antiDuplication: AntiDuplicationLayers
} {
  const insightPipeline: InsightPipelineLayers = {
    insightDetection: "active",
    insightAggregator: "active",
    insightDepthScorer: "active",
    causalLinkDetector: "active",
    narrativeThreadBuilder: "active",
  }

  const reflectionPipeline: ReflectionPipelineLayers = {
    reflectionPolicy: "allowed",
    therapeuticSummary: "skipped",
    sessionInsightStatus: "hidden",
    cooldownActive: input.cooldownRemainingMs > 0,
    cooldownRemainingMs: input.cooldownRemainingMs,
  }

  const antiDuplication: AntiDuplicationLayers = {
    duplicateInsightFilter: "active",
    duplicateQuestionFilter: "active",
    lastInsightId: input.currentInsight?.id || null,
    lastQuestionHash: null,
  }

  // ─────────────────────────────────────────────────────────────────────────
  // INSIGHT DETECTION
  // ─────────────────────────────────────────────────────────────────────────
  if (!input.currentInsight) {
    insightPipeline.insightDetection = "bypassed"
    debugLog.push(`[InsightPipeline] Detection: bypassed (no current insight)`)
  } else if (input.currentInsight.confidence < 0.25) {
    insightPipeline.insightDetection = "filtered"
    debugLog.push(
      `[InsightPipeline] Detection: filtered (confidence ${input.currentInsight.confidence.toFixed(2)} < 0.25)`,
    )
  } else {
    debugLog.push(`[InsightPipeline] Detection: active (confidence ${input.currentInsight.confidence.toFixed(2)})`)
  }

  // ─────────────────────────────────────────────────────────────────────────
  // INSIGHT AGGREGATOR
  // ─────────────────────────────────────────────────────────────────────────
  if (input.allSessionInsights.length < 2) {
    insightPipeline.insightAggregator = "skipped"
    debugLog.push(`[InsightPipeline] Aggregator: skipped (only ${input.allSessionInsights.length} insights)`)
  } else if (!input.aggregatedInsights) {
    insightPipeline.insightAggregator = "bypassed"
    debugLog.push(`[InsightPipeline] Aggregator: bypassed (no aggregated result)`)
  } else {
    debugLog.push(`[InsightPipeline] Aggregator: active (${input.aggregatedInsights.totalInsights} insights)`)
  }

  // ─────────────────────────────────────────────────────────────────────────
  // INSIGHT DEPTH SCORER
  // ─────────────────────────────────────────────────────────────────────────
  if (!input.currentInsight) {
    insightPipeline.insightDepthScorer = "bypassed"
  } else {
    debugLog.push(`[InsightPipeline] DepthScorer: active (depth=${input.currentInsight.depth})`)
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CAUSAL LINK DETECTOR
  // ─────────────────────────────────────────────────────────────────────────
  if (input.allSessionInsights.length < 2) {
    insightPipeline.causalLinkDetector = "bypassed"
    debugLog.push(`[InsightPipeline] CausalDetector: bypassed (not enough insights)`)
  } else {
    debugLog.push(
      `[InsightPipeline] CausalDetector: active (${input.causalLinks.length} links, chain=${input.hasCausalChain})`,
    )
  }

  // ─────────────────────────────────────────────────────────────────────────
  // NARRATIVE THREAD BUILDER
  // ─────────────────────────────────────────────────────────────────────────
  if (input.allSessionInsights.length < 3) {
    insightPipeline.narrativeThreadBuilder = "bypassed"
    debugLog.push(`[InsightPipeline] NarrativeBuilder: bypassed (not enough insights)`)
  } else {
    debugLog.push(`[InsightPipeline] NarrativeBuilder: active (hasThread=${input.hasNarrativeThread})`)
  }

  // ─────────────────────────────────────────────────────────────────────────
  // REFLECTION POLICY
  // ─────────────────────────────────────────────────────────────────────────
  if (input.cooldownRemainingMs > 0) {
    reflectionPipeline.reflectionPolicy = "blocked_cooldown"
    reflectionPipeline.therapeuticSummary = "skipped"
    debugLog.push(
      `[ReflectionPipeline] Policy: blocked_cooldown (${Math.round(input.cooldownRemainingMs / 1000)}s remaining)`,
    )
  } else if (input.isFirstInsight) {
    reflectionPipeline.reflectionPolicy = "blocked_first_insight"
    reflectionPipeline.therapeuticSummary = "skipped"
    debugLog.push(`[ReflectionPipeline] Policy: blocked_first_insight`)
  } else if (input.readinessDecision && !input.readinessDecision.allowed) {
    reflectionPipeline.reflectionPolicy = "blocked_insufficient"
    reflectionPipeline.therapeuticSummary = "skipped"
    debugLog.push(`[ReflectionPipeline] Policy: blocked_insufficient (${input.readinessDecision.reason})`)
  } else {
    reflectionPipeline.reflectionPolicy = "allowed"
    debugLog.push(`[ReflectionPipeline] Policy: allowed`)
  }

  // ─────────────────────────────────────────────────────────────────────────
  // THERAPEUTIC SUMMARY
  // ─────────────────────────────────────────────────────────────────────────
  if (reflectionPipeline.reflectionPolicy === "allowed") {
    if (input.reflectionTelemetry) {
      reflectionPipeline.therapeuticSummary =
        input.reflectionTelemetry.source === "knowledge" ? "generated" : "fallback"
      debugLog.push(
        `[ReflectionPipeline] Summary: ${reflectionPipeline.therapeuticSummary} (source=${input.reflectionTelemetry.source})`,
      )
    } else {
      reflectionPipeline.therapeuticSummary = "skipped"
      debugLog.push(`[ReflectionPipeline] Summary: skipped (no telemetry)`)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SESSION INSIGHT STATUS UI
  // ─────────────────────────────────────────────────────────────────────────
  if (input.aggregatedInsights && input.aggregatedInsights.totalInsights >= 1) {
    reflectionPipeline.sessionInsightStatus = "visible"
    debugLog.push(`[ReflectionPipeline] SessionInsightStatus: visible`)
  } else {
    reflectionPipeline.sessionInsightStatus = "hidden"
    debugLog.push(`[ReflectionPipeline] SessionInsightStatus: hidden`)
  }

  return { insightPipeline, reflectionPipeline, antiDuplication }
}

// ============================================================================
// MAIN GOVERNOR FUNCTION
// ============================================================================

export async function governPipelineAsync(
  gptText: string,
  gptQuestion: string | null,
  flowState: FlowState,
  topicBridge: TopicBridgeInput | null,
  aiDrift: AIDriftInput | null,
  guidedQuestion: GuidedQuestionInput | null,
  lang: "pl" | "en",
  insightInput?: InsightPipelineInput,
  reasoningBridgeInput?: ReasoningBridgeInput,
): Promise<GovernorDecision> {
  // Get base decision from sync function
  const baseDecision = governPipeline(
    gptText,
    gptQuestion,
    flowState,
    topicBridge,
    aiDrift,
    guidedQuestion,
    lang,
    insightInput,
  )

  if (reasoningBridgeInput?.domainsAfterLinker && reasoningBridgeInput.domainsAfterLinker.length >= 2) {
    const bridgeContext: ReasoningBridgeContext = {
      domainsAfterLinker: reasoningBridgeInput.domainsAfterLinker,
      selectedMove: reasoningBridgeInput.selectedMove,
    }

    const bridge = await generateReasoningBridge(bridgeContext, reasoningBridgeInput.userInput || "")

    if (bridge) {
      baseDecision.reasoningBridge = {
        used: true,
        domains: [bridge.domainsPrimary, bridge.domainsSecondary],
        quote: bridge.quote,
        chunksUsed: bridge.chunksUsed,
      }
      baseDecision.reasoningBridgePrompt = formatReasoningBridgePrompt(bridge, reasoningBridgeInput.domainsAfterLinker)
      baseDecision.debugLog.push(
        `[ReasoningBridge] Generated for domains: ${reasoningBridgeInput.domainsAfterLinker.join(", ")}`,
      )
    } else {
      baseDecision.reasoningBridge = {
        used: false,
        domains: [],
        quote: "",
        chunksUsed: 0,
      }
      baseDecision.debugLog.push(`[ReasoningBridge] Skipped (conditions not met)`)
    }
  }

  return baseDecision
}

export function governPipeline(
  gptText: string,
  gptQuestion: string | null,
  flowState: FlowState,
  topicBridge: TopicBridgeInput | null,
  aiDrift: AIDriftInput | null,
  guidedQuestion: GuidedQuestionInput | null,
  lang: "pl" | "en",
  insightInput?: InsightPipelineInput,
): GovernorDecision {
  const debugLog: string[] = []

  // STEP 0: Govern insight pipeline (if input provided)
  let insightPipeline: InsightPipelineLayers = {
    insightDetection: "bypassed",
    insightAggregator: "bypassed",
    insightDepthScorer: "bypassed",
    causalLinkDetector: "bypassed",
    narrativeThreadBuilder: "bypassed",
  }

  let reflectionPipeline: ReflectionPipelineLayers = {
    reflectionPolicy: "blocked_insufficient",
    therapeuticSummary: "skipped",
    sessionInsightStatus: "hidden",
    cooldownActive: false,
    cooldownRemainingMs: 0,
  }

  let antiDuplication: AntiDuplicationLayers = {
    duplicateInsightFilter: "bypassed",
    duplicateQuestionFilter: "bypassed",
    lastInsightId: null,
    lastQuestionHash: null,
  }

  if (insightInput) {
    const pipelineResult = governInsightPipeline(insightInput, debugLog)
    insightPipeline = pipelineResult.insightPipeline
    reflectionPipeline = pipelineResult.reflectionPipeline
    antiDuplication = pipelineResult.antiDuplication
  }

  // STEP 1: Determine base text (priority: AIDrift > TopicBridge > GPT)
  let baseText = gptText
  let bridgeApplied = false
  let questionSource: QuestionSource = "none"
  let finalQuestion: string | null = null

  const layers: GovernorLayers = {
    gptResponse: true,
    topicBridge: false,
    aiDriftBridge: false,
    questionSource: "none",
  }

  // Check for AI drift bridge (highest priority)
  if (aiDrift?.isDrifting && !flowState.pendingTopicSuggestion) {
    baseText = aiDrift.bridge
    bridgeApplied = true
    layers.gptResponse = false
    layers.aiDriftBridge = true
    questionSource = "bridge"
    debugLog.push(`[Governor] AI drift detected: ${aiDrift.fromTopic} → ${aiDrift.toTopic}`)
  }
  // Check for topic bridge (second priority)
  else if (topicBridge?.active && flowState.pendingTopicSuggestion) {
    baseText = topicBridge.text
    finalQuestion = topicBridge.choiceQuestion
    bridgeApplied = true
    layers.gptResponse = false
    layers.topicBridge = true
    questionSource = "bridge"
    debugLog.push(`[Governor] Topic bridge active for pending topic: ${flowState.pendingTopicSuggestion}`)
  }

  // STEP 2: Context Bridge Humanization
  if (bridgeApplied) {
    const originalText = baseText
    baseText = humanizeBridge(baseText, lang)
    if (originalText !== baseText) {
      debugLog.push(`[Governor] Bridge humanized`)
    }
  }

  // STEP 3: Determine question source (explicit priority order)
  if (bridgeApplied) {
    // Bridge text already contains choice question - no additional question needed
    // finalQuestion was already set for topicBridge, or null for aiDrift (which has inline question)
    questionSource = "bridge"
    debugLog.push(`[Governor] Question source: bridge (inline)`)
  } else {
    // Normal flow - determine question source
    const mode = flowState.mode

    if (mode === "integrate" && guidedQuestion?.type === "reinforcer") {
      questionSource = "reinforcer"
      finalQuestion = guidedQuestion.question
      debugLog.push(`[Governor] Question source: reinforcer (integrate mode)`)
    } else if (mode === "deepen" && guidedQuestion?.type === "deepening") {
      questionSource = "guided"
      finalQuestion = guidedQuestion.question
      debugLog.push(`[Governor] Question source: guided deepening (deepen mode)`)
    } else if (gptQuestion && gptQuestion.trim()) {
      questionSource = "gpt"
      finalQuestion = gptQuestion
      debugLog.push(`[Governor] Question source: GPT`)
    } else if (guidedQuestion?.question) {
      questionSource = "elicitation"
      finalQuestion = guidedQuestion.question
      debugLog.push(`[Governor] Question source: elicitation fallback`)
    } else {
      questionSource = "none"
      debugLog.push(`[Governor] Question source: none (no question available)`)
    }
  }

  layers.questionSource = questionSource

  if (finalQuestion) {
    antiDuplication.lastQuestionHash = hashQuestion(finalQuestion)
    antiDuplication.duplicateQuestionFilter = "active"
  }

  // STEP 4: Sanitize to ONE question
  baseText = sanitizeToOneQuestion(baseText)

  const questionCountBefore = countQuestionMarks(baseText)
  if (questionCountBefore > 1) {
    debugLog.push(`[Governor] Sanitized from ${questionCountBefore} questions to 1`)
  }

  // STEP 5: Compose final text
  let finalText = baseText

  // Only append question if text doesn't already end with one
  const alreadyEndsWithQuestion = textEndsWithQuestion(finalText)

  if (!alreadyEndsWithQuestion && finalQuestion && !bridgeApplied) {
    // Check if question is already in text (avoid duplicates)
    const questionCore = finalQuestion.replace(/\?$/, "").trim()
    if (!finalText.includes(questionCore)) {
      finalText = finalText.trim() + " " + finalQuestion.trim()
      debugLog.push(`[Governor] Appended question to text`)
    } else {
      debugLog.push(`[Governor] Skipped duplicate question`)
    }
  } else if (alreadyEndsWithQuestion) {
    debugLog.push(`[Governor] Text already ends with question, not appending`)
  }

  // Final question count check
  const finalQuestionCount = countQuestionMarks(finalText)
  if (finalQuestionCount > 1) {
    finalText = sanitizeToOneQuestion(finalText)
    debugLog.push(`[Governor] Final sanitization applied`)
  }

  return {
    layers,
    insightPipeline,
    reflectionPipeline,
    antiDuplication,
    finalText,
    finalQuestion,
    bridgeApplied,
    debugLog,
  }
}

// ============================================================================
// GOVERNOR LAYER SUMMARY (for debug reports)
// ============================================================================

export interface GovernorLayerSummary {
  // Text composition
  textLayers: {
    gptResponse: "ACTIVE" | "BYPASSED"
    topicBridge: "ACTIVE" | "BYPASSED" | "PENDING"
    aiDriftBridge: "ACTIVE" | "BYPASSED" | "COMPETING"
    contextBridgeHumanization: "APPLIED" | "NOT_NEEDED"
  }
  // Question pipeline
  questionPipeline: {
    source: QuestionSource
    sanitizationApplied: boolean
    duplicateFiltered: boolean
  }
  // Insight pipeline
  insightPipeline: InsightPipelineLayers
  // Reflection pipeline
  reflectionPipeline: ReflectionPipelineLayers
  // Anti-duplication
  antiDuplication: AntiDuplicationLayers
}

export function buildGovernorLayerSummary(decision: GovernorDecision): GovernorLayerSummary {
  return {
    textLayers: {
      gptResponse: decision.layers.gptResponse ? "ACTIVE" : "BYPASSED",
      topicBridge: decision.layers.topicBridge ? "ACTIVE" : "BYPASSED",
      aiDriftBridge: decision.layers.aiDriftBridge ? "ACTIVE" : "BYPASSED",
      contextBridgeHumanization: decision.bridgeApplied ? "APPLIED" : "NOT_NEEDED",
    },
    questionPipeline: {
      source: decision.layers.questionSource,
      sanitizationApplied: decision.debugLog.some((log) => log.includes("Sanitized")),
      duplicateFiltered: decision.debugLog.some((log) => log.includes("duplicate")),
    },
    insightPipeline: decision.insightPipeline,
    reflectionPipeline: decision.reflectionPipeline,
    antiDuplication: decision.antiDuplication,
  }
}
