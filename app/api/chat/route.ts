import { NextResponse } from "next/server"
import { AdaptainEngine } from "@/lib/adaptain/engine"
import type { GptBreakthroughAnalysis } from "@/lib/adaptain/breakthrough"
import {
  DEFAULT_USER_STATE,
  DEFAULT_GPT_SIGNALS,
  type UserState,
  type GptSignals,
  type PersistentSessionStage,
  type SessionTrajectory,
} from "@/lib/adaptain/types"
import {
  AdaptiveFlowState,
  SessionContextMemory,
  generateDebugSessionReport,
  TopicLock,
  inferTopicFromText,
  type InsightCategory,
  QuestionHistoryTracker,
  updateContinuityState,
  getContinuityState,
  clearContinuityState,
  detectCausalLinks,
  type CausalLink,
} from "@/lib/adaptain/session-memory"
import { buildGrammarInstruction } from "@/lib/grammar-context"

import {
  type DialoguePlan,
  type DialoguePlanContext as DialoguePlanPlanContext,
  buildPlanningPrompt,
  parsePlanJson,
  validatePlan,
  buildOpenLoop,
  createDefaultDialogueMemory,
  detectAssistantOpener,
  composeAssistantTextWithDraft,
  selectFinalQuestion,
} from "@/lib/adaptain/dialogue-plan"

import {
  runOsCore,
  getOsCoreMode,
  type OsCoreContext,
  detectDeepResponseMode,
  type ConversationMode,
  OS_CORE_MODE,
  type OS_CORE_STATE,
} from "@/lib/adaptain/os-core"
import { selectKnowledgePack, buildExpandedTherapeuticContext } from "@/lib/adaptain/knowledge-packs"
import type { KnowledgePack } from "@/lib/adaptain/knowledge-packs"
import {
  TherapeuticKnowledgeBase,
  THERAPEUTIC_PATTERNS,
  REFLECTION_TEMPLATES,
  THERAPIST_VOICE_STYLES,
  DEEPENING_QUESTIONS,
  selectVoiceStyle,
} from "@/lib/adaptain/therapeutic-knowledge-base"
import { buildNarrativeThreads } from "@/lib/adaptain/narrative-engine"
import { getPreviousSessionSummaries, buildCrossSessionContext, saveSessionSummary } from "@/lib/adaptain/cross-session-storage"
import { buildUserProfile, buildUserProfileContext } from "@/lib/adaptain/user-profile"
import { buildConversationIntelligenceLayer, buildCILPromptInjection, cilToVoiceStyle, type ConversationIntelligenceLayer } from "@/lib/adaptain/conversation-intelligence-layer"
import { runExecutionGuard, isSafeModeActive, getSafeModeResponse, exitSafeMode } from "@/lib/adaptain/llm-execution-guard"
import { activateSignals, enhanceCILWithSignals, logSignalTelemetry } from "@/lib/adaptain/signal-activator"
import { buildTransformationContext, getTransformationPromptLayers, type TransformationContext } from "@/lib/adaptain/transformation-patches-v942-v954"

import {
  detectInsight,
  createInsight,
  generateResolution,
  scoreInsightDepth,
  classifyInsightCategory,
  type ResolutionPlan,
  type InsightDepth,
  type Insight,
} from "@/lib/adaptain/insight"

import { applyResponsePolicy, type ResponseContext, generateContinuityPrompt, ResponseContract, generateUniversalFallback } from "@/lib/adaptain/response-policy"
import { decideNextMove, applyKernelConstraints, type KernelContext } from "@/lib/adaptain/conversation-kernel"

import {
  runKnowledgeGate,
  logKnowledgeGateTelemetry,
  generateSoftEntryResponse,
  type KnowledgeGateInput,
} from "@/lib/knowledge/knowledge-gate"

import { logObserverContext } from "@/lib/internal/observer-context"

import { runOsKernel, type OsKernelParams } from "@/lib/os/os-kernel"
import { shouldRequireKnowledge } from "@/lib/knowledge/knowledge-gate-policy"
import { buildResponsePlan, planToLlmInstruction } from "@/lib/adaptain/response-plan"
import { validateDraft, repairDraft, validateSnapshotConstraints, repairSnapshotConstraints } from "@/lib/adaptain/draft-validator"
import { traceDecision, type DecisionDomain, type DecisionContext } from "@/lib/adaptain/decision-contract"
import { runDevCommand, formatDevCommandResponse } from "@/lib/adaptain/dev-command-kernel"
import { matchDevCommand, isDevAllowed, createMinimalRuntimeSnapshot } from "@/lib/adaptain/dev-command-kernel"
import { markLayerCalled, finalizeChatTrace } from "@/lib/adaptain/runtime-trace"
import { type SessionSnapshot, compressSnapshotForLLM, getCognitiveContract, shouldActivateCognitiveContract, buildModeContract, ConversationPhase } from "@/lib/adaptain/session-snapshot"
import { getSessionKey, loadSnapshot, saveSnapshot } from "@/lib/adaptain/session-snapshot-store"
import { buildNextSnapshot, appendAssistantTurnToSnapshot } from "@/lib/adaptain/session-snapshot-builder"

const HDRL_MODE: "rewrite" | "plan_only" | "off" =
  (process.env.HDRL_MODE as "rewrite" | "plan_only" | "off") || "rewrite"

// In-memory session store (in production, use Redis or database)
const sessionEngines = new Map<string, AdaptainEngine>()
const sessionTrajectories = new Map<string, SessionTrajectory>()
const sessionTurnCounts = new Map<string, number>()

function safeToLower(text: string | undefined | null): string {
  if (!text || typeof text !== "string") return ""
  return text.toLowerCase()
}

function detectAIDrift(
  assistantText: string,
  sessionTheme: string | null,
  language: "pl" | "en",
): { isDrifting: boolean; newTopic: string | null } {
  if (!sessionTheme || !assistantText) {
    return { isDrifting: false, newTopic: null }
  }

  const aiTopic = inferTopicFromText(assistantText, language)

  if (!aiTopic || aiTopic === "unknown" || aiTopic === sessionTheme) {
    return { isDrifting: false, newTopic: null }
  }

  return { isDrifting: true, newTopic: aiTopic }
}

function buildAIDriftBridge(currentTheme: string, newTheme: string, language: "pl" | "en"): string {
  const themeNames: Record<string, Record<"pl" | "en", string>> = {
    praca: { pl: "pracy", en: "work" },
    biznes: { pl: "biznesu", en: "business" },
    relacje: { pl: "relacji", en: "relationships" },
    rodzina: { pl: "rodziny", en: "family" },
    ciało: { pl: "ciała", en: "body" },
    zdrowie: { pl: "zdrowia", en: "health" },
    sport: { pl: "sportu", en: "sport" },
    odżywianie: { pl: "odżywiania", en: "nutrition" },
    sen: { pl: "snu", en: "sleep" },
    emocje: { pl: "emocji", en: "emotions" },
    samopoczucie: { pl: "samopoczucia", en: "wellbeing" },
    tożsamość: { pl: "tożsamości", en: "identity" },
    duchowość: { pl: "duchowości", en: "spirituality" },
    przyszłość: { pl: "przyszłości", en: "future" },
    przeszłość: { pl: "przeszłości", en: "past" },
    przeprowadzka: { pl: "przeprowadzki", en: "moving" },
    pieniądze: { pl: "pieniędzy", en: "money" },
    technologia: { pl: "technologii", en: "technology" },
    misja: { pl: "misji życiowej", en: "life mission" },
  }

  const currentName = themeNames[currentTheme]?.[language] || currentTheme
  const newName = themeNames[newTheme]?.[language] || newTheme

  if (language === "pl") {
    return `Zauważam, że zaczynamy dotykać tematu ${newName}. Wolisz kontynuować rozmowę o ${currentName} czy przejść do ${newName}?`
  }
  return `I notice we're starting to touch on ${newName}. Would you prefer to continue discussing ${currentName} or move to ${newName}?`
}

const TOPIC_SWITCH_MARKERS_PL = [
  "a tak w ogóle",
  "przy okazji",
  "inny temat",
  "zmieniając temat",
  "a propos",
  "swoją drogą",
  "jeszcze jedno",
  "co do",
  "wracając do",
]

const TOPIC_SWITCH_MARKERS_EN = [
  "by the way",
  "speaking of",
  "on another note",
  "changing the subject",
  "while we're at it",
  "actually",
  "one more thing",
]

const EXPLICIT_END_COMMANDS_PL = ["zakończ sesję", "koniec sesji", "to wszystko", "/end", "/reset"]

const EXPLICIT_END_COMMANDS_EN = ["end session", "end the session", "that's all", "/end", "/reset"]

const SOFT_WORDS_NOT_ENDING_PL = ["dziękuję", "dzięki", "ok", "okej", "rozumiem", "dobrze", "super", "fajnie"]

const SOFT_WORDS_NOT_ENDING_EN = ["thank you", "thanks", "ok", "okay", "i understand", "got it", "great", "nice"]

function getOrCreateEngine(sessionId: string, userState?: Partial<UserState>): AdaptainEngine {
  if (!sessionEngines.has(sessionId)) {
    const initialState = { ...DEFAULT_USER_STATE, ...userState }
    sessionEngines.set(sessionId, new AdaptainEngine(initialState))
    sessionEngines.get(sessionId)!.updateFromGptSignals({ ...DEFAULT_GPT_SIGNALS })
    sessionEngines.get(sessionId)!.updateDialogueMemory(createDefaultDialogueMemory())
    sessionTrajectories.set(sessionId, {
      emotional_shift_events: [],
      clarity_markers: [],
      regulation_markers: [],
      resistance_or_avoidance_markers: [],
    })
    sessionTurnCounts.set(sessionId, 0)
  }
  return sessionEngines.get(sessionId)!
}

function getTurnCount(sessionId: string): number {
  return sessionTurnCounts.get(sessionId) || 0
}

function incrementTurnCount(sessionId: string): number {
  const current = getTurnCount(sessionId)
  sessionTurnCounts.set(sessionId, current + 1)
  return current + 1
}

function updateTrajectory(sessionId: string, turnNumber: number, signals: GptSignals, prevSignals?: GptSignals): void {
  const trajectory = sessionTrajectories.get(sessionId)
  if (!trajectory) return

  if (prevSignals && signals.emotional_label !== prevSignals.emotional_label) {
    const direction =
      signals.intensity_1_10 < prevSignals.intensity_1_10
        ? "positive"
        : signals.intensity_1_10 > prevSignals.intensity_1_10
          ? "negative"
          : "neutral"
    trajectory.emotional_shift_events.push({
      turn: turnNumber,
      type: "emotional_shift",
      description: `${prevSignals.emotional_label} → ${signals.emotional_label}`,
      direction,
    })
  }

  if (prevSignals && signals.nervous_system !== prevSignals.nervous_system) {
    trajectory.regulation_markers.push({
      turn: turnNumber,
      type: "regulation",
      description: `${prevSignals.nervous_system} → ${signals.nervous_system}`,
      direction: signals.nervous_system === "regulated" ? "positive" : "negative",
    })
  }

  if (signals.dominant_pattern === "avoidance" || signals.dominant_pattern === "withdrawal") {
    trajectory.resistance_or_avoidance_markers.push({
      turn: turnNumber,
      type: "resistance",
      description: signals.dominant_pattern,
      direction: "neutral",
    })
  }

  if (prevSignals && signals.readiness_for_change === "high" && prevSignals.readiness_for_change !== "high") {
    trajectory.clarity_markers.push({
      turn: turnNumber,
      type: "clarity",
      description: "Increased readiness for change",
      direction: "positive",
    })
  }
}

function getTrajectory(sessionId: string): SessionTrajectory | undefined {
  return sessionTrajectories.get(sessionId)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v938: BUILD THERAPY TRAJECTORY CONTEXT FOR PROMPT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function buildTherapyTrajectoryContext(
  trajectory: SessionTrajectory | undefined,
  turnCount: number,
  insights: any[],
  lang: "pl" | "en"
): string | null {
  if (!trajectory && turnCount < 3) return null

  const lines: string[] = []
  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push(lang === "pl" ? "TRAJEKTORIA SESJI (v938)" : "SESSION TRAJECTORY (v938)")
  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push("")
  
  // Turn count and progress
  lines.push(lang === "pl" ? `◆ POSTĘP: Tura ${turnCount}` : `◆ PROGRESS: Turn ${turnCount}`)
  
  // Emotional arc
  if (trajectory?.emotional_shift_events && trajectory.emotional_shift_events.length > 0) {
    const emotions = trajectory.emotional_shift_events.map(e => e.description).slice(-3)
    lines.push(lang === "pl" ? `◆ ŁUK EMOCJONALNY: ${emotions.join(" → ")}` : `◆ EMOTIONAL ARC: ${emotions.join(" → ")}`)
  }
  
  // Regulation markers
  if (trajectory?.regulation_markers && trajectory.regulation_markers.length > 0) {
    const lastRegulation = trajectory.regulation_markers[trajectory.regulation_markers.length - 1]
    lines.push(lang === "pl" 
      ? `◆ REGULACJA: ${lastRegulation.description} (tura ${lastRegulation.turn})`
      : `◆ REGULATION: ${lastRegulation.description} (turn ${lastRegulation.turn})`)
  }
  
  // Insight progression
  if (insights && insights.length > 0) {
    const insightTypes = insights.map(i => i.type || i.category).filter(Boolean)
    const uniqueTypes = [...new Set(insightTypes)]
    lines.push(lang === "pl"
      ? `◆ WGLĄDY: ${insights.length} wykrytych (typy: ${uniqueTypes.join(", ")})`
      : `◆ INSIGHTS: ${insights.length} detected (types: ${uniqueTypes.join(", ")})`)
  }
  
  // Resistance markers
  if (trajectory?.resistance_or_avoidance_markers && trajectory.resistance_or_avoidance_markers.length > 0) {
    lines.push(lang === "pl"
      ? `◆ UWAGA: Wykryto ${trajectory.resistance_or_avoidance_markers.length} marker(y) unikania/oporu`
      : `◆ NOTE: Detected ${trajectory.resistance_or_avoidance_markers.length} avoidance/resistance marker(s)`)
  }
  
  // Clarity markers (positive shifts)
  if (trajectory?.clarity_markers && trajectory.clarity_markers.length > 0) {
    lines.push(lang === "pl"
      ? `◆ POZYTYWNE: ${trajectory.clarity_markers.length} moment(ów) jasności/gotowości`
      : `◆ POSITIVE: ${trajectory.clarity_markers.length} clarity/readiness moment(s)`)
  }
  
  lines.push("")
  lines.push("═══════════════════════════════════════════════════════════════")
  
  return lines.join("\n")
}

export interface ChatApiResponse {
  assistant_text: string
  signals: GptSignals
  stage_suggestion: PersistentSessionStage
  intervention_suggestion: { name: string; category: string } | null
  stop_condition: "continue" | "close" | "escalate"
  next_question: string | null
  mirror_used: boolean
  consent_required: boolean
  fork_offered: boolean
  engineState: UserState
  sessionState: ReturnType<AdaptainEngine["getSessionState"]>
  decision: {
    allowed_depth: number
    intervention: string
    session_stage: string
    response_style: string
    techniques: string[]
    warnings: string[]
    framework: string
    intervention_type: string
    clinical_reasoning: string
  }
  trajectory?: SessionTrajectory
  reply?: string
  debugReport?: any
  intent?: string
  flowState?: ReturnType<typeof AdaptiveFlowState.getState>
  breakthroughAnalysis?: GptBreakthroughAnalysis | null
  topicLockState?: ReturnType<typeof TopicLock.getState>
  dominantTheme?: string
  blockedByKnowledgeGate?: boolean
  softEntryUsed?: boolean
  continuityActive?: boolean
  osKernelMeta?: OS_CORE_STATE // Add this field
  kernelTerminal?: boolean // Add this field
  llmCalled?: boolean // Add this field
}

function parseAdaptainJson(fullResponse: string): {
  assistant_text: string
  signals: GptSignals
  next_question: string | null
  mirror_used: boolean
  consent_required: boolean
  fork_offered: boolean
  suggested_intervention: { name: string; category: string } | null
  stop_condition: "continue" | "close" | "escalate"
  stage_suggestion: PersistentSessionStage
} {
  const defaults = {
    assistant_text: "",
    signals: { ...DEFAULT_GPT_SIGNALS },
    next_question: null,
    mirror_used: false,
    consent_required: false,
    fork_offered: false,
    suggested_intervention: null,
    stop_condition: "continue" as const,
    stage_suggestion: "mapping" as PersistentSessionStage,
  }

  const jsonBlockMatch = fullResponse.match(/<ADAPTAIN_JSON>([\s\S]*?)<\/ADAPTAIN_JSON>/i)

  if (!jsonBlockMatch) {
    console.warn("[v0] No <ADAPTAIN_JSON> block found in GPT response")
    const cleanedText = fullResponse
      .replace(/<[^>]*>/g, "")
      .replace(/\{[\s\S]*?"assistant_text"[\s\S]*?\}/g, "")
      .trim()
    return { ...defaults, assistant_text: cleanedText || defaults.assistant_text }
  }

  try {
    const jsonStr = jsonBlockMatch[1].trim()
    const parsed = JSON.parse(jsonStr)

    let assistant_text = parsed.assistant_text || ""
    if (!assistant_text) {
      assistant_text = fullResponse.split(/<ADAPTAIN_JSON>/i)[0].trim()
    }
    assistant_text = assistant_text
      .replace(/<ADAPTAIN_JSON>[\s\S]*?<\/ADAPTAIN_JSON>/gi, "")
      .replace(/<\/?ADAPTAIN_JSON>/gi, "")
      .trim()

    const signals: GptSignals = {
      emotional_label: ["calm", "anxious", "sad", "angry", "numb", "overwhelmed", "hopeful", "mixed"].includes(
        parsed.signals?.emotional_label,
      )
        ? parsed.signals.emotional_label
        : "calm",
      intensity_1_10:
        typeof parsed.signals?.intensity_1_10 === "number"
          ? Math.min(10, Math.max(1, parsed.signals.intensity_1_10))
          : 3,
      stability: parsed.signals?.stability === "unstable" ? "unstable" : "stable",
      nervous_system: parsed.signals?.nervous_system === "dysregulated" ? "dysregulated" : "regulated",
      primary_need: ["rest", "safety", "clarity", "support", "belonging", "control", "meaning"].includes(
        parsed.signals?.primary_need,
      )
        ? parsed.signals.primary_need
        : "support",
      dominant_pattern: [
        "rumination",
        "avoidance",
        "perfectionism",
        "self_criticism",
        "withdrawal",
        "impulsivity",
        "unknown",
      ].includes(parsed.signals?.dominant_pattern)
        ? parsed.signals.dominant_pattern
        : "unknown",
      readiness_for_change: ["low", "medium", "high"].includes(parsed.signals?.readiness_for_change)
        ? parsed.signals.readiness_for_change
        : "medium",
      narrative_style: ["analytical", "emotional", "chaotic", "minimal", "reflective"].includes(
        parsed.signals?.narrative_style,
      )
        ? parsed.signals.narrative_style
        : "reflective",
      // v935: Extended GptSignals
      detected_insight_type: ["cognitive", "emotional", "somatic", null].includes(parsed.signals?.detected_insight_type)
        ? parsed.signals.detected_insight_type
        : null,
      detected_causal_links: Array.isArray(parsed.signals?.detected_causal_links) 
        ? parsed.signals.detected_causal_links.slice(0, 5) 
        : [],
      cognitive_stage_suggestion: parsed.signals?.cognitive_stage_suggestion || null,
      recommended_voice_style: parsed.signals?.recommended_voice_style || null,
      session_goal_detected: parsed.signals?.session_goal_detected || null,
      depth_recommendation: typeof parsed.signals?.depth_recommendation === "number" 
        ? Math.min(10, Math.max(1, parsed.signals.depth_recommendation)) 
        : null,
    }

    const validStages: PersistentSessionStage[] = [
      "opening",
      "mapping",
      "context",
      "need",
      "intervention",
      "integration",
      "closure",
      "completed",
    ]
    const stage_suggestion = validStages.includes(parsed.stage_suggestion) ? parsed.stage_suggestion : "mapping"

    const suggested_intervention =
      parsed.suggested_intervention?.name && parsed.suggested_intervention?.category
        ? {
            name: String(parsed.suggested_intervention.name),
            category: String(parsed.suggested_intervention.category),
          }
        : null

    const stop_condition = ["continue", "close", "escalate"].includes(parsed.stop_condition)
      ? parsed.stop_condition
      : "continue"

    const next_question = typeof parsed.next_question === "string" ? parsed.next_question : null
    const mirror_used = parsed.mirror_used === true
    const consent_required = parsed.consent_required === true
    const fork_offered = parsed.fork_offered === true

    return {
      assistant_text,
      signals,
      next_question,
      mirror_used,
      consent_required,
      fork_offered,
      suggested_intervention,
      stop_condition,
      stage_suggestion,
    }
  } catch (e) {
    console.warn("[v0] Failed to parse ADAPTAIN_JSON block:", e)
    const cleanedText = fullResponse.replace(/<ADAPTAIN_JSON>[\s\S]*?<\/ADAPTAIN_JSON>/gi, "").trim()
    return { ...defaults, assistant_text: cleanedText || "" }
  }
}

function buildDomainGuidance(domain: string | null, lang: "pl" | "en"): string {
  const domainPriorityRules =
    lang === "pl"
      ? `═══════════════════════════════════════
PRIORYTET DOMENY ŻYCIOWEJ (OBOWIĄZKOWE)
═══════════════════════════════════════

Gdy aktywna jest domena życiowa, MUSI ona mieć priorytet nad ogólnymi zasadami rozmowy.

OBOWIĄZKOWE ZASADY:
1. Każda odpowiedź asystenta MUSI wyraźnie odzwierciedlać aktywną domenę poprzez:
   - sposób sformułowania pytania, LUB
   - użytą perspektywę, LUB
   - typ szczegółów, o które pytasz.

2. Kontekst domeny NIE jest opcjonalnym stylem.
   To wymagany obiektyw.

KONTRAST STRUKTURALNY:
- Ta SAMA wypowiedź użytkownika musi prowadzić do RÓŻNYCH struktur pytań w zależności od domeny.
- Unikaj neutralnych sformułowań, które pasowałyby do wszystkich domen.

WAŻNE:
- NIE używaj słowa "domena" wobec użytkownika.
- NIE zmieniaj logiki sesji ani scoringu.`
      : `═══════════════════════════════════════
LIFE DOMAIN PRIORITY (MANDATORY)
═══════════════════════════════════════

When a life domain context is active, it MUST take priority over general conversation rules.

MANDATORY RULES:
1. Every assistant response MUST clearly reflect the active domain through:
   - the framing of the question, OR
   - the perspective used, OR
   - the type of detail requested.

2. Domain context is NOT optional styling.
   It is a required lens.

STRUCTURAL CONTRAST:
- The SAME user message must lead to DIFFERENT question structures depending on domain.
- Avoid neutral phrasing that could fit all domains.

IMPORTANT:
- DO NOT mention the word "domain" to the user.
- DO NOT change session logic or scoring.`

  if (!domain) {
    return lang === "pl"
      ? `${domainPriorityRules}

═══════════════════════════════════════
KONTEKST DOMENY ŻYCIOWEJ
═══════════════════════════════════════
Brak wybranej domeny. Jeśli użytkownik w pierwszej wypowiedzi zasugeruje obszar życia,
subtelnie dostosuj swój język i pytania do tego obszaru.
NIGDY nie pytaj wprost o domenę ani nie używaj słowa "domena".`
      : `${domainPriorityRules}

═══════════════════════════════════════
LIFE DOMAIN CONTEXT
═══════════════════════════════════════
No domain selected. If the user's first response hints at a life area,
subtly adapt your language and questions to that area.
NEVER ask explicitly about the domain or use the word "domain".`
  }

  return domainPriorityRules
}

function buildDomainEntryGuidance(domain: string | null, lang: "pl" | "en"): string {
  if (!domain) {
    return lang === "pl"
      ? `Brak kontekstu domeny. Użyj neutralnego pytania otwierającego.`
      : `No domain context. Use a neutral entry question.`
  }
  return lang === "pl" ? "Użyj neutralnego pytania." : "Use a neutral question."
}

const FALLBACK_QUESTIONS: Record<InsightCategory, Record<"pl" | "en", string[]>> = {
  emotional: {
    pl: [
      "Co zwykle wywołuje tę emocję?",
      "Jak reagujesz, gdy to uczucie się pojawia?",
      "Czy pamiętasz, kiedy ostatnio tak się czułeś/aś?",
    ],
    en: [
      "What usually triggers this emotion?",
      "How do you typically react when this feeling arises?",
      "Can you remember when you last felt this way?",
    ],
  },
  cognitive: {
    pl: [
      "Skąd pochodzi to przekonanie?",
      "Co mogłoby zmienić ten sposób myślenia?",
      "Jakie dowody wspierają lub podważają tę myśl?",
    ],
    en: [
      "Where does this belief come from?",
      "What might change this way of thinking?",
      "What evidence supports or challenges this thought?",
    ],
  },
  somatic: {
    pl: [
      "Gdzie dokładnie to czujesz w ciele?",
      "Jak zmienia się to odczucie, gdy skupiasz na nim uwagę?",
      "Co by pomogło Twojemu ciału się teraz odprężyć?",
    ],
    en: [
      "Where exactly do you feel this in your body?",
      "How does this sensation change when you focus on it?",
      "What would help your body relax right now?",
    ],
  },
}

function getQuestionWithTrackerValidation(
  proposedQuestion: string | null,
  category: InsightCategory,
  language: "pl" | "en",
): { question: string; usedFallback: boolean } {
  if (!proposedQuestion) {
    const fallbacks = FALLBACK_QUESTIONS[category][language]
    return { question: fallbacks[0], usedFallback: true }
  }

  if (QuestionHistoryTracker.wasAlreadyAsked(proposedQuestion)) {
    const fallbacks = FALLBACK_QUESTIONS[category][language]
    for (const fallback of fallbacks) {
      if (!QuestionHistoryTracker.wasAlreadyAsked(fallback)) {
        return { question: fallback, usedFallback: true }
      }
    }
    return { question: fallbacks[0], usedFallback: true }
  }

  return { question: proposedQuestion, usedFallback: false }
}

interface HdrlAuditLog {
  requestId: string
  userId: string | null
  openaiCallsCount: number
  calls: Array<{
    index: number
    purpose: "plan" | "plan_retry" | "main_fallback" | "main_engine" | "plan_rewrite" | "plan_retry"
    model: string
    durationMs: number
    promptChars: number
    success: boolean
  }>
  usedRetry: boolean
  usedFallback: boolean
  similarity: number | null
  topic: string | null
  lastTopic: string | null
  topicShift: boolean | null
  finalPath: "plan_success" | "plan_retry_success" | "fallback" | "plan_rewrite_success"
  blockedResetPhrase: boolean
  blockedAutopilotOpener: boolean
  sessionVector: string | null
  lastAssistantOpener: string | null
  deepeningHookPresent?: boolean
  deepeningHookMarkersMatched?: string[]
  osCoreSpineStage?: string
  osCoreLastMove?: string
  osCoreRoutingPhase?: string
  osCoreStep?: string
  osCoreIntent?: string
  k1PackId?: string | null
  k1Domain?: string | null
}

const DEV_FORCE_PARSE_FAIL = false

export async function POST(request: Request) {
  // Declare all request body variables at function scope first
  let userMessage: string
  let language: string
  let sessionId: string
  let userState: Partial<UserState> | undefined
  let isFirstTurn: boolean
  let previousSignals: GptSignals | undefined
  let domain: string | null
  let analyzeBreakthrough: boolean
  let displayName: string | null
  let grammaticalGender: string | null
  let userId: string | null
  let orchestratorInstruction: string | null
  let orchestratorState: any
  
  try {
    const body = await request.json();
    // Assign destructured values
    ;({
      message: userMessage,
      language = "pl",
      sessionId = "default",
      userState,
      isFirstTurn = false,
      previousSignals,
      domain = null,
      analyzeBreakthrough = false,
      displayName = null,
      grammaticalGender = null,
      userId = null, // Declare userUid variable
      orchestratorInstruction = null, // v792: Orchestrator instruction from client
      orchestratorState = null, // v817: Full orchestrator state from client
    } = body)

    const devCmd = matchDevCommand(userMessage)
    if (devCmd) {
      if (isDevAllowed()) {
        console.log("[DEV_CMD_KERNEL] Dev command detected and allowed:", devCmd.cmd)
        const snapshot = createMinimalRuntimeSnapshot()
        const result = await runDevCommand(devCmd, snapshot)

        // Return as chat response with JSON in assistant_text
        return NextResponse.json({
          assistant_text: formatDevCommandResponse(result),
          signals: {
            emotional_label: "calm",
            intensity_1_10: 1,
            stability: "stable",
            nervous_system: "regulated",
            primary_need: "clarity",
            dominant_pattern: "unknown",
            readiness_for_change: "medium",
            narrative_style: "analytical",
          },
          stage_suggestion: "mapping",
          intervention_suggestion: null,
          stop_condition: "continue",
          next_question: null,
          mirror_used: false,
          consent_required: false,
          fork_offered: false,
          blockedByKnowledgeGate: false,
          softEntryUsed: false,
          continuityActive: false,
          engineState: null,
          sessionState: null,
          decision: null,
          flowState: null,
          kernelTerminal: true,
          llmCalled: false,
        } as ChatApiResponse)
      } else {
        console.log("[DEV_CMD_KERNEL] Dev command detected but NOT allowed")
        return NextResponse.json({
          assistant_text: "DEV_COMMANDS_DISABLED",
          signals: {
            emotional_label: "calm",
            intensity_1_10: 1,
            stability: "stable",
            nervous_system: "regulated",
            primary_need: "clarity",
            dominant_pattern: "unknown",
            readiness_for_change: "medium",
            narrative_style: "analytical",
          },
          stage_suggestion: "mapping",
          intervention_suggestion: null,
          stop_condition: "continue",
          next_question: null,
          mirror_used: false,
          consent_required: false,
          fork_offered: false,
          blockedByKnowledgeGate: false,
          softEntryUsed: false,
          continuityActive: false,
          engineState: null,
          sessionState: null,
          decision: null,
          flowState: null,
          kernelTerminal: true,
          llmCalled: false,
        } as ChatApiResponse)
      }
    }

    logObserverContext({
      stage: "request_start",
      insight: null,
      response: {
        text: "",
        questionSource: undefined,
        hasResolution: false,
      },
      flags: {
        isInsight: false,
        knowledgeUsed: false,
        resolutionGenerated: false,
        osCoreMode: OS_CORE_MODE,
        hdrlMode: HDRL_MODE,
        conversationMode: "THERAPEUTIC",
      },
    })

    const safeMessage = safeToLower(userMessage)
    const apiKey = process.env.OPENAI_API_KEY
    const engine = getOrCreateEngine(sessionId, userState)
    const turnNumber = incrementTurnCount(sessionId)
    const decision = engine.prepareDecision(language === "en" ? "pl" : "pl")
    const normalizedLang: "pl" | "en" = language === "en" ? "en" : "pl"

    if (safeMessage.includes("/reset")) {
      SessionContextMemory.reset()
      AdaptiveFlowState.reset()
      TopicLock.reset()
      sessionEngines.delete(sessionId)
      sessionTrajectories.delete(sessionId)
      sessionTurnCounts.delete(sessionId)
      clearContinuityState(sessionId)
      return NextResponse.json({
        assistant_text:
          normalizedLang === "pl"
            ? "Sesja została zresetowana. Możemy zacząć od nowa."
            : "Session has been reset. We can start fresh.",
        signals: DEFAULT_GPT_SIGNALS,
        stage_suggestion: "opening" as PersistentSessionStage,
        intervention_suggestion: null,
        stop_condition: "continue",
        next_question: null,
        mirror_used: false,
        consent_required: false,
        fork_offfered: false,
        engineState: engine.getState(),
        sessionState: engine.getSessionState(),
        decision,
        flowState: AdaptiveFlowState.getState(),
      } as ChatApiResponse)
    }

    if (safeMessage.includes("/debugsessionreport")) {
      const report = generateDebugSessionReport()
      return NextResponse.json({
        assistant_text: "Debug session report generated",
        debugReport: report,
        stop_condition: "continue",
      } as ChatApiResponse)
    }

    if (!apiKey) {
      console.warn("OPENAI_API_KEY not configured - returning placeholder response")
      return NextResponse.json({
        assistant_text:
          normalizedLang === "pl"
            ? "Słyszę cię i doceniam, że się ze mną dzielisz. Weź głęboki oddech - jestem tutaj z tobą."
            : "I hear you, and I appreciate you sharing that with me. Take a deep breath - I'm here with you.",
        signals: DEFAULT_GPT_SIGNALS,
        stage_suggestion: "mapping",
        intervention_suggestion: null,
        stop_condition: "continue",
        next_question: null,
        mirror_used: false,
        consent_required: false,
        fork_offered: false,
        engineState: engine.getState(),
        sessionState: engine.getSessionState(),
        decision: {
          allowed_depth: decision.allowed_depth,
          intervention: decision.intervention,
          session_stage: decision.session_stage,
          response_style: decision.response_style,
          techniques: decision.techniques,
          warnings: decision.warnings || [],
          framework: decision.framework,
          intervention_type: decision.intervention_type,
          clinical_reasoning: decision.clinical_reasoning,
        },
      } as ChatApiResponse)
    }

    const domainGuidance = buildDomainGuidance(domain, normalizedLang)
    const domainEntryGuidance = buildDomainEntryGuidance(domain, normalizedLang)
    const grammarInstruction = buildGrammarInstruction(displayName, grammaticalGender, normalizedLang)
    const dialogueMemory = engine.getDialogueMemory()

    // ========================================================================
    // STEP 0.5: Load Session Snapshot (vA-session-snapshot)
    // ========================================================================
    const sessionKey = getSessionKey({ sessionId, userId })
    const prevSnapshot = loadSnapshot(sessionKey)
    let currentSnapshot: SessionSnapshot | null = null

    // ========================================================================
    // STEP 1: Run OS Core to get conversation mode and routing
    // ========================================================================
    let osCoreContext: OsCoreContext | null = null
    const osCoreMode = getOsCoreMode()

    if (osCoreMode !== "off") {
      try {
        const flowState = AdaptiveFlowState.getState()
        osCoreContext = runOsCore(userMessage, normalizedLang, flowState.mode, dialogueMemory.osCoreSpineStage)

        if (osCoreContext) {
          engine.updateDialogueMemory({
            osCoreSpineStage: osCoreContext.spineStage,
            osCoreLastMove: osCoreContext.routing.move,
          })
        }
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.log("[OS_CORE] Pre-engine exception, continuing without:", (err as Error).message)
        }
        osCoreContext = null
      }
    }

    // ========================================================================
    // STEP 2: Run Knowledge Gate
    // ========================================================================
    let knowledgePack: KnowledgePack | null = null
    let knowledgeGateResult: ReturnType<typeof runKnowledgeGate> & { shouldRespondAsKnowledgeOnly?: boolean } = {
      gateStatus: "BLOCKED_NO_CHUNKS",
      fallbackResponse: null,
      systemPromptAddition: null,
      chunks: [],
      shouldProceed: false,
    }

    try {
      const flowState = AdaptiveFlowState.getState()
      knowledgePack = selectKnowledgePack({
        language: normalizedLang,
        flowTopic: (flowState as any)?.topic ?? null,
        dominantTheme: (flowState as any)?.dominantTheme ?? null,
        osCoreContext,
        gptSignals: null,
        userText: userMessage,
      })

      const knowledgeGateInput: KnowledgeGateInput = {
        userMessage,
        insightCategory: undefined,
        insightType: undefined,
        causalChain: undefined,
        domains: undefined,
        packDomain: knowledgePack?.domain ?? undefined,
      }

      knowledgeGateResult = runKnowledgeGate(knowledgeGateInput)

      if (knowledgeGateResult.bridgeInfo) {
        console.log(
          `[KNOWLEDGE_BRIDGE] packMatchDomain=${knowledgeGateResult.bridgeInfo.packMatchDomain ?? "null"} bridgedDomains=[${knowledgeGateResult.bridgeInfo.bridgedDomains.join(", ")}] reason=${knowledgeGateResult.bridgeInfo.bridgeReason}`,
        )
      }

      // SOFT_ENTRY terminal return
      if (knowledgeGateResult.gateStatus === "SOFT_ENTRY") {
        console.log("[KNOWLEDGE_GATE] SOFT_ENTRY path - generating relational response without knowledge chunks")
        logKnowledgeGateTelemetry(knowledgeGateInput, knowledgeGateResult)

        updateContinuityState(sessionId, true)
        console.log(`[CONTINUITY] session=${sessionId} active=${getContinuityState(sessionId)}`)

        const softResponse = generateSoftEntryResponse(userMessage, normalizedLang)

        return NextResponse.json({
          assistant_text: softResponse,
          signals: { ...DEFAULT_GPT_SIGNALS, emotional_label: "calm", intensity_1_10: 2 },
          stage_suggestion: "opening" as PersistentSessionStage,
          intervention_suggestion: null,
          stop_condition: "continue",
          next_question: null,
          mirror_used: false,
          consent_required: false,
          fork_offered: false,
          blockedByKnowledgeGate: false,
          softEntryUsed: true,
          continuityActive: true,
          engineState: engine.getState(),
          sessionState: engine.getSessionState(),
          decision,
          flowState: AdaptiveFlowState.getState(),
        } as ChatApiResponse)
      }
    } catch (err) {
      console.warn("[KNOWLEDGE_GATE] Error:", (err as Error).message)
    }

    // ========================================================================
    // ========================================================================
    const chunksFound = knowledgeGateResult.chunks?.length ?? 0

    // Check if knowledge is required for this conversation mode
    const requireKnowledge = shouldRequireKnowledge({
      conversationMode: osCoreContext?.conversationMode ?? "THERAPEUTIC",
      routingMove: osCoreContext?.routing?.move ?? "narrow",
      requestedMode: "chat",
      userMessage,
    })

    // Run OS Kernel with canonical signature
    const osKernelParams: OsKernelParams = {
      ctx: osCoreContext,
      userMessage,
      language: normalizedLang,
      knowledgeChunksFound: chunksFound,
      requestedMode: "chat",
    }

    const osKernelAction = runOsKernel(osKernelParams)

// RUNTIME TRACE MARKERS (v635)
    markLayerCalled("os-core")
    markLayerCalled("os-kernel")
    markLayerCalled("knowledge-gate")
    if (chunksFound > 0) markLayerCalled("knowledge-retriever")
    
    console.log(
          `[OS_KERNEL] move=${osCoreContext?.routing?.move ?? "narrow"} mode=${osCoreContext?.conversationMode ?? "THERAPEUTIC"} requireKnowledge=${requireKnowledge} chunksFound=${chunksFound} actionKind=${osKernelAction.kind}`,
        )

    const decisionContext: DecisionContext = {
      userMessage,
      isGreeting: osKernelAction.kind === "SOFT_ENTRY",
      isReflectionRequest: false,
      isTherapyRelated: osCoreContext?.conversationMode === "THERAPEUTIC",
      hasInsight: false, // This will be updated later
      insightDepth: 0, // This will be updated later
      conversationTurnCount: turnNumber,
    }

    // Determine domain based on kernel action
    let decisionDomain: DecisionDomain = "dialogue"
    if (osKernelAction.kind === "SOFT_ENTRY") {
      decisionDomain = "system"
    } else if (osKernelAction.kind === "NEEDS_KNOWLEDGE") {
      decisionDomain = "knowledge"
    } else if (requireKnowledge && chunksFound > 0) {
      decisionDomain = "therapy"
    }

    const decisionTrace = traceDecision(userMessage, decisionDomain, decisionContext)
    console.log(
      `[DecisionContract] Decision source: ${decisionTrace.result.source} domain: ${decisionTrace.domain} shouldSkipLlm: ${decisionTrace.result.shouldSkipLlm}`,
    )

    // ========================================================================
    // STEP 3.5: Build Session Snapshot (vA-session-snapshot)
    // ========================================================================
    currentSnapshot = buildNextSnapshot({
      sessionKey,
      prev: prevSnapshot,
      userText: userMessage,
      detectedLanguage: normalizedLang,
      selectedDomains: knowledgeGateResult.chunks?.map(c => c.domain) || [],
      selectedMove: osCoreContext?.routing?.move,
      conversationMode: osCoreContext?.conversationMode,
      insightDetection: undefined, // Will be updated after insight detection
      lastAssistantText: undefined, // Not available from request - continuity extracted from prev snapshot
    })
    saveSnapshot(sessionKey, currentSnapshot)
    markLayerCalled("session-snapshot")
    console.log(`[SESSION_SNAPSHOT] Built snapshot: turn=${currentSnapshot.turnIndex}, phase=${currentSnapshot.phase}, intent=${currentSnapshot.intent}`)

    if (osKernelAction.kind === "SOFT_ENTRY") {
      console.log(`[OS_KERNEL_TERMINAL] SOFT_ENTRY triggered — kernel terminal decision, no LLM call`)
      console.log(`[OS_KERNEL_TERMINAL] meta:`, osKernelAction.meta)

      logObserverContext({
        stage: "response_final",
        insight: null,
        response: {
          text: osKernelAction.text,
          questionSource: "kernel",
          hasResolution: false,
        },
        flags: {
          isInsight: false,
          knowledgeUsed: false,
          resolutionGenerated: false,
          osCoreMode: OS_CORE_MODE,
          hdrlMode: HDRL_MODE,
          conversationMode: "THERAPEUTIC",
        },
      })

      return NextResponse.json({
        assistant_text: osKernelAction.text,
        signals: DEFAULT_GPT_SIGNALS,
        stage_suggestion: "mapping" as PersistentSessionStage,
        intervention_suggestion: null,
        stop_condition: "continue",
        next_question: null,
        mirror_used: false,
        consent_required: false,
        fork_offered: false,
        blockedByKnowledgeGate: false,
        softEntryUsed: true,
        continuityActive: false,
        engineState: engine.getState(),
        sessionState: engine.getSessionState(),
        decision,
        flowState: AdaptiveFlowState.getState(),
        osKernelMeta: osKernelAction.meta,
        kernelTerminal: true,
        llmCalled: false,
      } as ChatApiResponse)
    }

    if (osKernelAction.kind === "KERNEL_REPLY" || osKernelAction.kind === "NEEDS_KNOWLEDGE") {
      console.log(`[OS_KERNEL_TERMINAL] kind=${osKernelAction.kind} reason="${osKernelAction.reason}"`)

      // Update continuity state for therapeutic continuation
      if (osKernelAction.kind === "KERNEL_REPLY") {
        updateContinuityState(sessionId, true)
      }

      logObserverContext({
        stage: "response_final",
        insight: null,
        response: {
          text: osKernelAction.text,
          questionSource: "kernel",
          hasResolution: false,
        },
        flags: {
          isInsight: false,
          knowledgeUsed: false,
          resolutionGenerated: false,
          osCoreMode: OS_CORE_MODE,
          hdrlMode: HDRL_MODE,
          conversationMode: osCoreContext?.conversationMode ?? "THERAPEUTIC",
        },
      })

      return NextResponse.json({
        assistant_text: osKernelAction.text,
        signals: DEFAULT_GPT_SIGNALS,
        stage_suggestion: "mapping" as PersistentSessionStage,
        intervention_suggestion: null,
        stop_condition: "continue",
        next_question: null,
        mirror_used: false,
        consent_required: false,
        fork_offered: false,
        blockedByKnowledgeGate: osKernelAction.kind === "NEEDS_KNOWLEDGE",
        softEntryUsed: false,
        continuityActive: getContinuityState(sessionId),
        engineState: engine.getState(),
        sessionState: engine.getSessionState(),
        decision,
        flowState: AdaptiveFlowState.getState(),
        kernelTerminal: true,
        llmCalled: false,
      } as ChatApiResponse)
    }

    // ========================================================================
    // STEP 4: Proceed to LLM ONLY if ALLOW_LLM_WITH_KNOWLEDGE and chunks > 0
    // ========================================================================
    console.log(`[OS_KERNEL] Proceeding to LLM — ${osKernelAction.reason}`)

    const adaptiveSystemPrompt =
      normalizedLang === "pl"
        ? `Jesteś Adaptainem – przewodnikiem terapeutycznym w strukturze sesji głosowej.
NIE jesteś ogólnym chatbotem.

${grammarInstruction}

${domainGuidance}

${
  isFirstTurn || turnNumber === 1
    ? `To jest PIERWSZA tura sesji. MUSISZ zadać JEDNO pytanie wejściowe wysokiej rozdzielczości.
${domainEntryGuidance}`
    : ""
}

Wiadomość od użytkownika: "${userMessage}"`
        : `You are Adaptain – a therapeutic guide within a voice session structure.
You are NOT a general chatbot.

${grammarInstruction}

${domainGuidance}

${
  isFirstTurn || turnNumber === 1
    ? `This is the FIRST turn of the session. You MUST ask ONE high-resolution entry question.
${domainEntryGuidance}`
    : ""
}

User message: "${userMessage}"`

    // Initialize variables
    let draftAssistantText = ""
    let draftNextQuestion: string | null = null
    let draftSignals: GptSignals = DEFAULT_GPT_SIGNALS
    let draftStopCondition: "continue" | "close" | "escalate" = "continue"
    let draftStageSuggestion: PersistentSessionStage = "mapping"
    
    // Declare matchResult at function scope for use across multiple sections
    const recentText = [
      ...(currentSnapshot?.recentTurns?.slice(-3).map((t) => t.userMessage) || []),
      userMessage,
    ].join(" ")
    const matchResult = TherapeuticKnowledgeBase.matchInsight(recentText)

    const hdrlRequestId = `hdrl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    let hdrlOpenaiCallsCount = 0
    const hdrlCalls: HdrlAuditLog["calls"] = []

    let knowledgePromptAddition = ""
    if (knowledgeGateResult.gateStatus === "PASS" && knowledgeGateResult.systemPromptAddition) {
      knowledgePromptAddition = knowledgeGateResult.systemPromptAddition
      console.log(`[KNOWLEDGE_GATE] Adding ${knowledgeGateResult.chunks.length} knowledge chunks to prompt`)
    }

    // Declare variables at function scope for use in runExecutionGuard
    let cil: ConversationIntelligenceLayer | undefined
    let orchestratorInstructionText: string | null = null
    let cilPromptText: string | null = null
    let therapeuticKnowledgeContext: string | null = null
    let cognitiveContractText: string | null = null
    let modeContractText: string | null = null
    let userProfileContextText: string | null = null
    let crossSessionContextText: string | null = null
    let trajectoryContext: string | null = null
    let knowledgePackText: string | null = null
    let finalSystemPrompt: string = ""

    // ========================================================================
    // STEP 4.5: Compress Session Snapshot for LLM (vA-session-snapshot)
    // ========================================================================
    let sessionStateText = ""
    if (currentSnapshot) {
      sessionStateText = compressSnapshotForLLM(currentSnapshot)
      console.log(`[SESSION_SNAPSHOT] Injecting session state (${sessionStateText.length} chars) into prompt`)
    }

    const responsePlan = buildResponsePlan({
      userMessage,
      normalizedLang,
      os: osCoreContext,
      knowledgeChunksFound: chunksFound,
      requireKnowledge,
      kernelActionKind: osKernelAction.kind,
    })

    const planInstruction = planToLlmInstruction(responsePlan, normalizedLang, currentSnapshot?.constraints, currentSnapshot)

    // v777: PRE-LLM Insight Detection — detect insight BEFORE main LLM call
    const preInsightResult = detectInsight(userMessage, "", null, normalizedLang)
    const preInsightDepth = scoreInsightDepth(userMessage)
    const preInsightCategory = classifyInsightCategory(userMessage, normalizedLang)

    let insightContextText = ""
    if (preInsightResult.isInsight && preInsightResult.confidence > 0.3) {
      console.log(`[PRE_INSIGHT] Detected BEFORE LLM: depth=${preInsightDepth}, category=${preInsightCategory}, confidence=${preInsightResult.confidence}`)
      insightContextText =
        normalizedLang === "pl"
          ? `=== WYKRYTY WGLĄD UŻYTKOWNIKA (depth=${preInsightDepth}, ${preInsightCategory}) ===
Użytkownik wykazuje moment wglądu. Uznaj to w odpowiedzi. Nie dodawaj refleksyjnych pytań — potwierdź i zaoferuj mały krok.`
          : `=== USER INSIGHT DETECTED (depth=${preInsightDepth}, ${preInsightCategory}) ===
User is showing an insight moment. Acknowledge this in your response. Do not add reflective questions — confirm and offer a small step.`
    }

    // Main engine call
    if (HDRL_MODE !== "off") {
      const callStart = Date.now()
      hdrlOpenaiCallsCount++

      try {
        // COGNITIVE CONTRACT INJECTION — HIGHEST PRIORITY
        // Activates when user asks for recall/clarification
        const cognitiveContractActive = shouldActivateCognitiveContract(userMessage, currentSnapshot?.recall)
        cognitiveContractText = cognitiveContractActive ? getCognitiveContract(normalizedLang) : null

        if (cognitiveContractActive) {
          console.log("[COGNITIVE_CONTRACT] ACTIVATED — recall/clarification detected, literal-only response required")
        }

        // vB1: MODE CONTRACT INJECTION — Based on conversationPhase + repetition guard
        modeContractText = buildModeContract(currentSnapshot?.flowControl, normalizedLang)

        if (currentSnapshot?.flowControl) {
          console.log(
            `[FLOW_CONTROL] conversationPhase=${currentSnapshot.flowControl.conversationPhase}, repGuard=${currentSnapshot.flowControl.repetitionGuardTriggered}, enforced=${currentSnapshot.flowControl.enforcedResponseStrategy || "none"}`
          )
        }

        // v781: Knowledge Pack Playbook Injection
        knowledgePackText = null
        if (knowledgePack) {
          knowledgePackText = `=== KNOWLEDGE PLAYBOOK: ${knowledgePack.title_pl} ===

DOMAIN: ${knowledgePack.domain}

SUGGESTED STEPS:
${knowledgePack.playbook_steps_pl.slice(0, 4).map((s, i) => `${i + 1}. ${s}`).join("\n")}

QUICK ACTION (do now):
- ${knowledgePack.do_now_micro_step_pl}

GOOD QUESTIONS TO ASK:
${knowledgePack.suggested_questions_pl.slice(0, 3).map((q) => `- ${q}`).join("\n")}

AVOID:
${knowledgePack.guardrails_pl.slice(0, 3).map((g) => `- ${g}`).join("\n")}`

          console.log(`[KNOWLEDGE_PACK] Injected playbook: ${knowledgePack.id} (domain: ${knowledgePack.domain})`)
        }

        // v782: Causal Chain Injection — expose insight relationships to LLM
        let causalChainText: string | null = null
        const causalLinks = SessionContextMemory.getCausalChains()
        if (causalLinks.length >= 2) {
          causalChainText = `=== CAUSAL UNDERSTANDING ===

DETECTED PATTERNS:
${causalLinks
  .slice(0, 5)
  .map(
    (link) =>
      `- [${link.linkType}] "${link.from.coreInsight || link.from.userText?.slice(0, 50) || "?"}" → "${link.to.coreInsight || link.to.userText?.slice(0, 50) || "?"}" (confidence: ${link.confidence.toFixed(1)})`
  )
  .join("\n")}

CHAIN SUMMARY:
Użytkownik pokazuje łańcuch przyczynowy: wzorce powtarzające się między wcześniejszymi i późniejszymi stanami.

THERAPEUTIC IMPLICATION:
Rozpoznanie tego ciągu może pomóc poprowadzić użytkownika przez efekt domina jego decyzji.`

          console.log(`[CAUSAL_CHAIN] Injected ${causalLinks.length} links`)
        }

        // v783: Emotion & Body Markers Injection (relaxed: aggregate from recent turns)
        let emotionMarkersText: string | null = null
        if (matchResult.emotions.length > 0 || matchResult.bodyLinks.length > 0) {
          const emotionsList = [...new Set(matchResult.emotions)].slice(0, 5)
          const bodyList = [...new Set(matchResult.bodyLinks)].slice(0, 4)
          emotionMarkersText = `=== EMOTION & BODY MARKERS ===

${emotionsList.length > 0 ? `DETECTED EMOTIONS: ${emotionsList.join(", ")}` : ""}
${bodyList.length > 0 ? `BODY AREAS: ${bodyList.join(", ")}` : ""}

IMPLICATION: Dostosuj ton odpowiedzi do wykrytych emocji. Jeśli wykryto obszary ciała, możesz nawiązać do somatyki.`.trim()

          console.log(`[EMOTION_MARKERS] Injected: emotions=${emotionsList.length}, body=${bodyList.length}`)
        }

        // v784: Narrative Context Injection (relaxed: threshold >= 1)
        let narrativeContextText: string | null = null
        const allInsights = SessionContextMemory.getAllInsights()
        if (allInsights.length >= 1) {
          const narrativeThreads = buildNarrativeThreads(allInsights)
          if (narrativeThreads.length > 0) {
            const mainThread = narrativeThreads[0]
            narrativeContextText = `=== NARRATIVE CONTEXT ===

THEME: ${mainThread.themeName}
ARC: ${mainThread.arc}
EMOTIONAL PROGRESSION: ${mainThread.emotionalProgression?.slice(0, 4).join(" → ") || "brak"}

SUMMARY: ${mainThread.summary}`

            console.log(`[NARRATIVE] Injected thread: ${mainThread.theme} (arc: ${mainThread.arc})`)
          }
        }

        // v785: Therapeutic Pattern Context Injection (relaxed: removed insight gate)
        let therapeuticPatternText: string | null = null
        if (matchResult.themes.length > 0) {
          const patternId = matchResult.themes[0]
          const pattern = THERAPEUTIC_PATTERNS.find((p) => p.id === patternId)
          if (pattern) {
            therapeuticPatternText = `=== THERAPEUTIC PATTERN CONTEXT ===

PATTERN: ${pattern.name}
DESCRIPTION: ${normalizedLang === "pl" ? pattern.description_pl : pattern.description_en}
TYPICAL EMOTIONS: ${pattern.emotions.slice(0, 4).join(", ")}
CORE BELIEFS: ${pattern.beliefs.slice(0, 2).join("; ")}
${pattern.bodyAreas ? `BODY AREAS: ${pattern.bodyAreas.slice(0, 3).join(", ")}` : ""}`

            console.log(`[THERAPEUTIC_PATTERN] Injected: ${pattern.id}`)
          }
        }

        // v934: Build Expanded Therapeutic Context
        therapeuticKnowledgeContext = buildExpandedTherapeuticContext(normalizedLang as "pl" | "en")
        console.log(`[v934] Therapeutic knowledge context built`)

        // v938: Build Therapy Trajectory Context
        const sessionTrajectoryLocal = getTrajectory(sessionId)
        trajectoryContext = buildTherapyTrajectoryContext(
          sessionTrajectoryLocal,
          turnNumber,
          allInsights,
          normalizedLang as "pl" | "en"
        )
        if (trajectoryContext) {
          console.log(`[v938] Trajectory context built (turn ${turnNumber})`)
        }

        // v920: Build Conversation Intelligence Layer (CIL)
        cilPromptText = null
        cil = undefined
        try {
          cil = buildConversationIntelligenceLayer(
            currentSnapshot,
            userMessage,
            preInsightResult.confidence,
            matchResult.emotions.length,
            undefined // prevCIL - could be stored for continuity
          )
          cilPromptText = buildCILPromptInjection(cil, normalizedLang as "pl" | "en")
          console.log(`[v920_CIL] Built: intent=${cil.intent}, stage=${cil.userCognitiveStage}, need=${cil.sessionNeed}, purpose=${cil.responsePurpose}`)
        } catch (err) {
          console.error("[v920_CIL] Error building CIL:", err)
        }

        // v905: Load cross-session context for returning users
        crossSessionContextText = null
        if (userId) {
          try {
            const previousSessions = await getPreviousSessionSummaries(userId, 5)
            crossSessionContextText = buildCrossSessionContext(previousSessions)
            if (crossSessionContextText) {
              console.log(`[v905] Cross-session context loaded (${previousSessions.length} sessions)`)
            }
          } catch (err) {
            console.error("[v905] Error loading cross-session context:", err)
          }
        }

        // v906: Load user therapeutic profile
        userProfileContextText = null
        if (userId) {
          try {
            const userProfile = await buildUserProfile(userId)
            if (userProfile) {
              userProfileContextText = buildUserProfileContext(userProfile)
              console.log(`[v906] User profile loaded (${userProfile.sessionCount} sessions, ${userProfile.integrationLevel} integration)`)
            }
          } catch (err) {
            console.error("[v906] Error loading user profile:", err)
          }
        }

        // v792 + v908: Orchestrator instruction injection (HIGHEST PRIORITY - MANDATORY)
        orchestratorInstructionText = null
        if (orchestratorInstruction && typeof orchestratorInstruction === "string" && orchestratorInstruction.length > 10) {
          orchestratorInstructionText = `╔══════════════════════════════════════════════════════════════╗
║  MANDATORY INSTRUCTION — EXECUTE EXACTLY (v908)              ║
╠══════════════════════════════════════════════════════════════╣
║  You MUST follow this instruction EXACTLY.                   ║
║  This overrides your default response patterns.              ║
║  Do NOT use generic phrases like "Rozumiem" or "To trudne".  ║
╚══════════════════════════════════════════════════════════════╝

${orchestratorInstruction}

╔══════════════════════════════════════════════════════════════╗
║  END MANDATORY INSTRUCTION — FOLLOW ABOVE EXACTLY            ║
╚══════════════════════════════════════════════════════════════╝`
          console.log(`[ORCHESTRATOR] Injected MANDATORY instruction (${orchestratorInstruction.length} chars)`)
        }

        // v800: Reflection Template Injection
        let reflectionTemplateText: string | null = null
        const insightCategories = new Set(allInsights.map((i) => i.category).filter(Boolean))
        for (const template of REFLECTION_TEMPLATES) {
          if (template.requiredCategories.every((cat) => insightCategories.has(cat))) {
            const templates = normalizedLang === "pl" ? template.templates_pl : template.templates_en
            reflectionTemplateText = `=== REFLECTION TEMPLATE ===

USE THIS STYLE OF REFLECTION:
"${templates[0]}"

This template matches the user's insight categories: ${template.requiredCategories.join(", ")}`
            console.log(`[REFLECTION_TEMPLATE] Injected: ${template.id}`)
            break
          }
        }

        // v801: Voice Style Injection
        let voiceStyleText: string | null = null
        const categoryDistribution: Record<string, number> = { cognitive: 0, emotional: 0, somatic: 0 }
        for (const i of allInsights) {
          if (i.category && categoryDistribution[i.category] !== undefined) {
            categoryDistribution[i.category]++
          }
        }
        const flowMode = allInsights.length >= 3 ? "integrate" : allInsights.length >= 1 ? "deepen" : "explore"
        const voiceStyle = selectVoiceStyle(
          categoryDistribution as Record<"cognitive" | "emotional" | "somatic", number>,
          flowMode
        )
        const voicePhrases = THERAPIST_VOICE_STYLES[voiceStyle]?.[normalizedLang as "pl" | "en"] || []
        if (voicePhrases.length > 0) {
          voiceStyleText = `=== VOICE STYLE: ${voiceStyle.toUpperCase()} ===

TONE: Use a ${voiceStyle} tone in your response.
EXAMPLE PHRASES: ${voicePhrases.slice(0, 2).join("; ")}`
          console.log(`[VOICE_STYLE] Injected: ${voiceStyle} (flow: ${flowMode})`)
        }

        // v802: Deepening Question Injection
        let deepeningQuestionText: string | null = null
        if (preInsightResult.isInsight && preInsightCategory) {
          const questions = DEEPENING_QUESTIONS[preInsightCategory as keyof typeof DEEPENING_QUESTIONS]?.[normalizedLang as "pl" | "en"]
          if (questions?.length > 0) {
            const randomQuestion = questions[Math.floor(Math.random() * questions.length)]
            deepeningQuestionText = `=== SUGGESTED DEEPENING QUESTION ===

CATEGORY: ${preInsightCategory}
CONSIDER ASKING: "${randomQuestion}"`
            console.log(`[DEEPENING_QUESTION] Suggested for ${preInsightCategory}`)
          }
        }

        // v805: Add pattern categories to therapeuticPatternText (enhancement)
        if (therapeuticPatternText && matchResult.themes.length > 0) {
          const patternId = matchResult.themes[0]
          const pattern = THERAPEUTIC_PATTERNS.find((p) => p.id === patternId)
          if (pattern?.categories) {
            therapeuticPatternText += `\nCATEGORIES: ${pattern.categories.join(", ")}`
          }
        }

        // v803: Add causal links to narrative context (enhancement)
        if (narrativeContextText && allInsights.length >= 1) {
          const narrativeThreads = buildNarrativeThreads(allInsights)
          if (narrativeThreads.length > 0 && narrativeThreads[0].causalLinks?.length > 0) {
            const mainThread = narrativeThreads[0]
            narrativeContextText += `

CAUSAL LINKS IN THREAD:
${mainThread.causalLinks
  .slice(0, 3)
  .map(
    (link) =>
      `- [${link.linkType}] "${link.from.coreInsight || "?"}" → "${link.to.coreInsight || "?"}"`
  )
  .join("\n")}`
            console.log(`[NARRATIVE_CAUSAL] Added ${mainThread.causalLinks.length} links`)
          }
        }

        // v818: Diagnostic logging for all layers (updated with v940-v941)
        console.log(`[v818_DIAGNOSTICS] Layer status:`, {
          orchestratorInstruction: !!orchestratorInstructionText,
          orchestratorState: orchestratorState ? `stage=${orchestratorState.currentStage}, q=${orchestratorState.questionsAsked}` : "null",
          cil: cil ? `${cil.intent}/${cil.responsePurpose}/${cil.sessionNeed}` : "null", // v920
          therapeuticKnowledge: !!therapeuticKnowledgeContext, // v934
          trajectoryContext: !!trajectoryContext, // v938
          cognitiveContract: !!cognitiveContractText,
          modeContract: !!modeContractText,
          userProfile: !!userProfileContextText, // v906
          crossSession: !!crossSessionContextText, // v905
          insightContext: !!insightContextText,
          knowledgePack: !!knowledgePackText,
          causalChain: !!causalChainText,
          emotionMarkers: !!emotionMarkersText,
          narrativeContext: !!narrativeContextText,
          therapeuticPattern: !!therapeuticPatternText,
          reflectionTemplate: !!reflectionTemplateText,
          deepeningQuestion: !!deepeningQuestionText,
          preInsight: `conf=${preInsightResult.confidence.toFixed(2)}, is=${preInsightResult.isInsight}`,
          matchResult: `themes=${matchResult.themes.length}, emotions=${matchResult.emotions.length}, body=${matchResult.bodyLinks.length}`,
          // v940-v941 additions:
          executionGuard: "pending", // Will be logged after response
          signalActivation: "pending", // Will be logged after response
          // v942-v954 additions:
          transformationLayers: transformationPromptLayers?.length || 0,
        })

        finalSystemPrompt = [
          orchestratorInstructionText, // v792: Orchestrator instruction (HIGHEST PRIORITY)
          cilPromptText, // v920: Conversation Intelligence Layer (2nd HIGHEST PRIORITY)
          therapeuticKnowledgeContext, // v934: Expanded therapeutic knowledge framework
          cognitiveContractText, // HIGHEST PRIORITY — executes BEFORE all other layers
          modeContractText, // vB1: Mode contract based on conversationPhase
          userProfileContextText, // v906: User therapeutic profile (high priority for personalization)
          crossSessionContextText, // v905: Cross-session memory
          trajectoryContext, // v938: Session trajectory context
          ...transformationPromptLayers, // v942-v954: Transformation patches
          insightContextText, // v777: PRE-LLM insight context
          adaptiveSystemPrompt,
          sessionStateText, // Session Snapshot (vA-session-snapshot)
          // v924: voiceStyleText removed — CIL handles voice style to avoid redundancy
          knowledgePackText, // v781: Knowledge Pack Playbook
          causalChainText, // v782: Causal Chain Injection
          emotionMarkersText, // v783: Emotion & Body Markers
          narrativeContextText, // v784: Narrative Context (+ v803 causal links)
          therapeuticPatternText, // v785: Therapeutic Pattern Context (+ v805 categories)
          reflectionTemplateText, // v800: Reflection Template
          deepeningQuestionText, // v802: Deepening Question
          knowledgePromptAddition,
          planInstruction, // ResponsePlan contract added
        ]
          .filter(Boolean)
          .join("\n\n")

        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: finalSystemPrompt },
              { role: "user", content: userMessage },
            ],
            temperature: 0.7,
            top_p: 1,
            frequency_penalty: 0,
            presence_penalty: 0,
          }),
        })

        const mainCallDuration = Date.now() - callStart
        if (response.ok) {
          const mainEngineResponse = await response.json()
          const fullResponse = mainEngineResponse.choices?.[0]?.message?.content || ""

          hdrlCalls.push({
            index: hdrlOpenaiCallsCount,
            purpose: "main_engine",
            model: "gpt-4o-mini",
            durationMs: mainCallDuration,
            promptChars: finalSystemPrompt.length + userMessage.length,
            success: true,
          })

          const parsed = parseAdaptainJson(fullResponse)
          draftAssistantText = parsed.assistant_text || fullResponse
          draftNextQuestion = parsed.next_question || null
          draftSignals = parsed.signals || DEFAULT_GPT_SIGNALS
          draftStopCondition = parsed.stop_condition || "continue"
          draftStageSuggestion = parsed.stage_suggestion || "mapping"

          let validationResult = validateDraft({
            text: draftAssistantText,
            plan: responsePlan,
            userMessage,
            lang: normalizedLang,
          })

          console.log("[DRAFT_VALIDATION]", {
            ok: validationResult.ok,
            issues: validationResult.issues,
            repaired: false,
            usedRegeneration: false,
          })

          if (!validationResult.ok) {
            const repairResult = repairDraft({
              text: draftAssistantText,
              plan: responsePlan,
              userMessage,
              lang: normalizedLang,
            })

            if (repairResult.repaired) {
              draftAssistantText = repairResult.text
              console.log("[DRAFT_REPAIR]", { notes: repairResult.notes })

              // Re-validate after repair
              validationResult = validateDraft({
                text: draftAssistantText,
                plan: responsePlan,
                userMessage,
                lang: normalizedLang,
              })

              console.log("[DRAFT_VALIDATION_POST_REPAIR]", {
                ok: validationResult.ok,
                issues: validationResult.issues,
              })
            }
          }
          
          // vA-session-snapshot: Validate and repair against snapshot constraints (DEV-only)
          if (currentSnapshot?.constraints && process.env.NODE_ENV === "development") {
            const snapshotValidation = validateSnapshotConstraints({
              text: draftAssistantText,
              userMessage,
              lang: normalizedLang,
              constraints: currentSnapshot.constraints,
            })
            
            if (!snapshotValidation.ok) {
              console.log("[SNAPSHOT_CONSTRAINT_VALIDATION]", {
                ok: false,
                issues: snapshotValidation.issues,
              })
              
const snapshotRepair = repairSnapshotConstraints({
  text: draftAssistantText,
  userMessage,
  lang: normalizedLang,
  constraints: currentSnapshot.constraints,
  openQuestions: currentSnapshot.openQuestions,
  phase: currentSnapshot.phase,
  snapshot: currentSnapshot, // A v2.3: Pass full snapshot for recall/cognitive enforcement
  })
              
              if (snapshotRepair.repaired) {
                draftAssistantText = snapshotRepair.text
                console.log("[SNAPSHOT_CONSTRAINT_REPAIR]", { notes: snapshotRepair.notes })
              }
            } else {
              console.log("[SNAPSHOT_CONSTRAINT_VALIDATION] ok=true")
            }
          }
        } else {
          hdrlCalls.push({
            index: hdrlOpenaiCallsCount,
            purpose: "main_engine",
            model: "gpt-4o-mini",
            durationMs: mainCallDuration,
            promptChars: finalSystemPrompt.length + userMessage.length,
            success: false,
          })
          draftAssistantText = `[API Error: ${response.status}] ${response.statusText}`
        }
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.log("[HDRL_V2_1] Main engine call failed:", (err as Error).message)
        }
        hdrlCalls.push({
          index: hdrlOpenaiCallsCount,
          purpose: "main_engine",
          model: "gpt-4o-mini",
          durationMs: Date.now() - callStart,
          promptChars: (adaptiveSystemPrompt?.length || 0) + (userMessage?.length || 0),
          success: false,
        })
        draftAssistantText = "An error occurred while processing your request."
      }
    }

    // ========================================================================
    // v925: POST-GENERATION ORCHESTRATOR COMPLIANCE VALIDATION
    // ========================================================================
    if (orchestratorInstruction && draftAssistantText) {
      const lowerDraft = draftAssistantText.toLowerCase()
      const lowerInstruction = orchestratorInstruction.toLowerCase()
      
      // Check if response violates orchestrator instruction
      let complianceViolation = false
      let violationReason = ""
      
      // Check for closing instruction compliance
      if (lowerInstruction.includes("zamknięcie") || lowerInstruction.includes("closing")) {
        if (!lowerDraft.includes("dziękuję") && !lowerDraft.includes("na dziś") && 
            !lowerDraft.includes("do zobaczenia") && !lowerDraft.includes("na koniec")) {
          complianceViolation = true
          violationReason = "Missing closing elements"
        }
      }
      
      // Check for forbidden generic phrases when orchestrator says to avoid them
      if (lowerInstruction.includes("unikaj schematycznych") || lowerInstruction.includes("nie używaj")) {
        const FORBIDDEN_STARTERS = ["rozumiem,", "to trudne", "to naturalne", "słyszę, że"]
        for (const starter of FORBIDDEN_STARTERS) {
          if (lowerDraft.startsWith(starter)) {
            complianceViolation = true
            violationReason = `Started with forbidden phrase: ${starter}`
            break
          }
        }
      }
      
      // Check for integration/summary instruction compliance
      if (lowerInstruction.includes("podsumuj") || lowerInstruction.includes("integruj")) {
        if (draftAssistantText.length < 100) {
          complianceViolation = true
          violationReason = "Response too short for summary/integration instruction"
        }
      }
      
      if (complianceViolation) {
        console.log(`[v925_COMPLIANCE] VIOLATION detected: ${violationReason}`)
        // Prepend a nudge to the response
        const complianceNudge = normalizedLang === "pl" 
          ? "[Zauważam, że podążam za Twoim rytmem] "
          : "[I notice I'm following your rhythm] "
        draftAssistantText = complianceNudge + draftAssistantText
      } else {
        console.log(`[v925_COMPLIANCE] Passed validation`)
      }
    }

    // ========================================================================
    // v791 + v809: Elastic anti-schematic phrase filter (post-draft, pre-validation)
    // ========================================================================
    const SCHEMATIC_PHRASES = [
      "Rozumiem, to może być trudne",
      "Rozumiem, to jest trudne",
      "To normalne, że",
      "To naturalne, że",
      "Ciekawe, co czujesz",
      "Zastanów się, co",
      "Spróbuj zobaczyć",
      "Pozwól sobie na",
      "Widzę, że to",
      "Słyszę, że",
      "Rozumiem, że to",
      "Twoje odczucia mogą być",
      "Twoje doświadczenie",
      "Spróbuj dziś zapisać",
      "Spróbuj zapisać",
      // v809: Extended anti-generic patterns
      "To brzmi jak coś ważnego",
      "Zatrzymajmy się przy tym",
      "To ciekawe",
      "Widzę, że poruszasz",
      "Dziękuję, że się dzielisz",
      "To ważne, że o tym mówisz",
    ]

    // v809: Regex-based generic pattern detection
    const GENERIC_PATTERNS = [
      /brzmi.*jak.*coś.*ważnego/i,
      /zatrzymajmy się.*przy tym/i,
      /to.*może być.*trudne/i,
      /zastanówmy się.*nad/i,
      /ciekawe.*co.*za tym/i,
      /dziękuję.*że.*dzielisz/i,
    ]

    if (draftAssistantText) {
      const normalizedDraft = draftAssistantText.trim().toLowerCase()
      
      // v809: Check regex patterns first
      for (const pattern of GENERIC_PATTERNS) {
        if (pattern.test(draftAssistantText)) {
          const firstSentenceEnd = draftAssistantText.indexOf(".")
          if (firstSentenceEnd > 0 && firstSentenceEnd < 120) {
            const rest = draftAssistantText.slice(firstSentenceEnd + 1).trim()
            if (rest.length > 20) {
              draftAssistantText = rest.charAt(0).toUpperCase() + rest.slice(1)
              console.log(`[ANTI_SCHEMATIC_REGEX] Removed first sentence matching pattern`)
              break
            }
          }
        }
      }

      // Original phrase-based check
      for (const phrase of SCHEMATIC_PHRASES) {
        const normalizedPhrase = phrase.toLowerCase()
        // Check if phrase appears at start OR anywhere in first sentence
        if (
          normalizedDraft.startsWith(normalizedPhrase) ||
          normalizedDraft.includes(normalizedPhrase + ".") ||
          normalizedDraft.includes(normalizedPhrase + ",")
        ) {
          // Try to remove first sentence if it contains schematic phrase
          const firstSentenceEnd = draftAssistantText.indexOf(".")
          if (firstSentenceEnd > 0 && firstSentenceEnd < 120) {
            const firstSentence = draftAssistantText.slice(0, firstSentenceEnd + 1).toLowerCase()
            if (firstSentence.includes(normalizedPhrase)) {
              const rest = draftAssistantText.slice(firstSentenceEnd + 1).trim()
              if (rest.length > 20) {
                draftAssistantText = rest.charAt(0).toUpperCase() + rest.slice(1)
                console.log(`[ANTI_SCHEMATIC] Removed first sentence containing: "${phrase}"`)
                break
              }
            }
          }
          // Fallback: just remove the phrase from start
          if (draftAssistantText.toLowerCase().startsWith(normalizedPhrase)) {
            const afterPhrase = draftAssistantText.slice(phrase.length).trim()
            if (afterPhrase.length > 10) {
              draftAssistantText = afterPhrase.charAt(0).toUpperCase() + afterPhrase.slice(1)
              console.log(`[ANTI_SCHEMATIC] Removed opening: "${phrase}"`)
            }
          }
          break
        }
      }
    }

    // ========================================================================
    // v3: ACTION_REQUESTED output validation (post-draft, pre-planning)
    // ========================================================================
    if (currentSnapshot?.flowControl?.conversationPhase === ConversationPhase.ACTION_REQUESTED && draftAssistantText) {
      const hasStepStructure = /(^|\n)\s*\d+\.\s+/m.test(draftAssistantText) || /(^|\n)\s*[-•]\s+/m.test(draftAssistantText)
      const hasReflectivePhrases = /zatrzymajmy|co czujesz|zastanówmy|spróbujmy zobaczyć co się za tym kryje|opowiedz|jak się dziś czujesz|co najbardziej/i.test(draftAssistantText)
      const isValidActionOutput = hasStepStructure && !hasReflectivePhrases

      // v3.1: Detect continuation/expansion requests (skip fallback for these)
      const isContinuationRequest =
        /\b(krok|punkt)\s*\d+\b/i.test(userMessage) ||
        (/\b(rozwiń|rozwin|doprecyzuj|podaj)\b/i.test(userMessage) && /\b(krok|punkt)\b/i.test(userMessage)) ||
        /\bi\s+co\s+\d+\b/i.test(userMessage)

      if (!isValidActionOutput && !isContinuationRequest) {
        console.log("[ACTION_ENFORCE] fallback_applied", { hasStepStructure, hasReflectivePhrases })
        draftAssistantText = "Oto konkretne kroki:\n1. Wybierz jedną rzecz, którą możesz zrobić dziś w 15 minut (najmniejszy realny krok).\n2. Zrób ją od razu, bez dalszej analizy i bez zmiany planu w trakcie.\n3. Po wykonaniu zdecyduj o kolejnym kroku na jutro (jedno zdanie)."
        draftNextQuestion = null
      } else if (!isValidActionOutput && isContinuationRequest) {
        console.log("[ACTION_ENFORCE] continuation_detected_skip_fallback", { userMessage })
      }
    }

    // Planning and resolution
    let planningLayerUsed = false
    let planningRetried = false
    let planningFallback = false
    let validatedPlan: DialoguePlan | null = null
    let finalQuestionSource: "plan" | "draft" | "kernel" = "draft"

    let hasResolution = false
    let resolutionPlan: ResolutionPlan | null = null
    let detectedInsightDepth: InsightDepth = 1
    let detectedInsightCategory: InsightCategory = "cognitive"
    let detectedInsightType: InsightCategory = "cognitive"
    let finalMode: ConversationMode = osCoreContext?.styleGovernor?.mode || "THERAPEUTIC"
    let usedQuestionFallback = false
    let insightResult = { isInsight: false, confidence: 0, type: "cognitive" as InsightCategory } // Initialize type
    let allInsights: Insight[] = [] // Declare at function scope for cross-session summary

    // v2: Structural bypass — skip insight/resolution/planning for ACTION_REQUESTED
    const skipPlanningForActionPhase =
      currentSnapshot?.flowControl?.conversationPhase === ConversationPhase.ACTION_REQUESTED

    if (skipPlanningForActionPhase) {
      console.log("[ACTION_BYPASS] conversationPhase=ACTION_REQUESTED — skipping insight/resolution/planning layers")
    }

    // Detect insight (SKIP for ACTION_REQUESTED)
    if (!skipPlanningForActionPhase && (draftAssistantText || userMessage)) {
      insightResult = detectInsight(userMessage, draftAssistantText || "", draftSignals, normalizedLang)

      // Update decision context with insight information
      decisionContext.hasInsight = insightResult.isInsight
      decisionContext.insightDepth = scoreInsightDepth(userMessage)
      decisionContext.insightType = insightResult.type // Assuming insightResult has a 'type' field

      if (insightResult.isInsight && insightResult.confidence > 0.3) {
        detectedInsightDepth = scoreInsightDepth(userMessage)
        detectedInsightCategory = classifyInsightCategory(userMessage, normalizedLang)

        const flowState = AdaptiveFlowState.getState()
        const detectedInsightType = insightResult.type || "cognitive"
        const insight = createInsight(
          userMessage,
          insightResult.confidence,
          detectedInsightType,
          detectedInsightCategory,
          normalizedLang,
        )

        const continuityActive = getContinuityState(sessionId)
        // v776: Removed continuityActive gate — allow resolution for depth >= 2 regardless of continuity
        if (detectedInsightDepth >= 2) {
          const latentState = osCoreContext?.latentState || { conflict: 0.3 }
          resolutionPlan = generateResolution(insight, {
            flowMode: flowState.mode,
            conflict: latentState.conflict,
          })
          hasResolution = !!resolutionPlan

          if (detectedInsightDepth >= 4 || hasResolution) {
            updateContinuityState(sessionId, false)
            console.log(
              `[CONTINUITY] session=${sessionId} disabled — deep insight detected (depth=${detectedInsightDepth})`,
            )
          }
        }

        const baseMode = osCoreContext?.styleGovernor?.mode || "THERAPEUTIC"
        const latentStateForMode = osCoreContext?.latentState || {
          conflict: 0.3,
          certainty: 0.5,
          agency: 0.5,
          avoidance: 0.3,
          cognitiveLoad: 0.4,
        }
        finalMode = detectDeepResponseMode(baseMode, detectedInsightDepth, latentStateForMode)
      }
    }

    // HDRL planning layer (SKIP for ACTION_REQUESTED)
    if (!skipPlanningForActionPhase && HDRL_MODE === "rewrite" && draftAssistantText) {
      const planContext: DialoguePlanPlanContext = {
        memory: dialogueMemory,
        userMessage,
        language: normalizedLang,
        draftAssistantText: draftAssistantText || undefined,
        draftNextQuestion: draftNextQuestion || undefined,
        osCoreContext: osCoreMode === "hint" || osCoreMode === "full" ? osCoreContext : null,
        knowledgePack,
        styleGovernor: osCoreContext?.styleGovernor || null,
      }

      const planningPrompt = buildPlanningPrompt(planContext)

      try {
        const callStart = Date.now()
        hdrlOpenaiCallsCount++

        const planResponse = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: "You are a dialogue planning assistant. Output ONLY valid JSON." },
              { role: "user", content: planningPrompt },
            ],
            temperature: 0.4,
            max_tokens: 800, // v937: increased from 500 for richer context
          }),
        })

        const callDuration = Date.now() - callStart
        const planData = await planResponse.json()
        let rawPlan = planData.choices?.[0]?.message?.content || ""

        if (process.env.NODE_ENV === "development" && DEV_FORCE_PARSE_FAIL) {
          rawPlan = "INVALID_JSON_FOR_TESTING"
        }

        const { plan, error: parseError } = parsePlanJson(rawPlan)

        if (plan && !parseError) {
          const validation = validatePlan(plan, planContext)

          if (validation.ok) {
            validatedPlan = plan
            planningLayerUsed = true

            hdrlCalls.push({
              index: hdrlOpenaiCallsCount,
              purpose: "plan_rewrite",
              model: "gpt-4o-mini",
              durationMs: callDuration,
              promptChars: planningPrompt.length,
              success: true,
            })
          } else {
            planningRetried = true
            planningFallback = true
            hdrlCalls.push({
              index: hdrlOpenaiCallsCount,
              purpose: "plan_rewrite",
              model: "gpt-4o-mini",
              durationMs: callDuration,
              promptChars: planningPrompt.length,
              success: false,
            })
          }
        } else {
          planningFallback = true
          hdrlCalls.push({
            index: hdrlOpenaiCallsCount,
            purpose: "plan_rewrite",
            model: "gpt-4o-mini",
            durationMs: callDuration,
            promptChars: planningPrompt.length,
            success: false,
          })
        }
      } catch (planError: any) {
        planningFallback = true
        if (process.env.NODE_ENV === "development") {
          console.log("[HDRL_V2_1] Planning exception:", planError.message)
        }
      }
    }

    // Final response assembly
    let finalAssistantText: string
    let next_question: string | null = null
    const signals: GptSignals = draftSignals
    const mirror_used = false
    const consent_required = false
    const fork_offered = false

    // ========================================================================
    // v941: SIGNAL ACTIVATION — Utilize v935 Extended GptSignals
    // ========================================================================
    const signalActivation = activateSignals(signals, cil)
    console.log(`[v941] Signal activation: confidence=${signalActivation.signalConfidence.toFixed(2)}, override=${signalActivation.shouldOverrideCIL}, insight=${signalActivation.detectedInsightType}`)
    
    // Enhance CIL with LLM signals if confidence is high
    let enhancedCil = cil
    if (cil && signalActivation.shouldOverrideCIL) {
      enhancedCil = enhanceCILWithSignals(cil, signalActivation)
      console.log(`[v941] CIL enhanced with LLM signals`)
    }
    
    // Log telemetry for signal tracking
    if (signalActivation.shouldLogTelemetry) {
      logSignalTelemetry(sessionId, turnNumber, signals, cil, enhancedCil, signalActivation)
    }

    // ========================================================================
    // v942-v954: TRANSFORMATION PATCHES — Full context enrichment
    // ========================================================================
    const transformationCtx = buildTransformationContext({
      cil: enhancedCil,
      signals,
      userText: userMessage,
      recentTurns: currentSnapshot?.recentTurns || [],
      unresolvedThreads: currentSnapshot?.continuity?.unresolvedThreads,
      expressedEmotions: matchResult?.emotions || [],
      bodyLinks: matchResult?.bodyLinks || [],
      sessionGoal: currentSnapshot?.flowControl?.sessionGoal,
      currentTurn: turnNumber,
      insights: allInsights || [],
      sessionSummaries: undefined, // Would need to fetch from cross-session storage
      structureStage: currentSnapshot?.flowControl?.structureStage,
      lang: normalizedLang as "pl" | "en"
    })
    
  // v958: NULL SAFETY GUARD — Prevent crashes from undefined transformationCtx properties
  if (transformationCtx) {
    console.log(`[v942-v958] Transformation context built:`, {
      cilReasoning: !!transformationCtx.cilReasoning,
      resistance: transformationCtx.resistance?.hasResistance ? `${transformationCtx.resistance.intensity}` : "none",
      readiness: transformationCtx.readinessAdaptation?.readinessLevel ?? "unknown",
      unresolvedThreads: transformationCtx.unresolvedThreads?.activeCount ?? 0,
      emotionSanity: transformationCtx.emotionSanityFilter?.isPositiveEmotion ? "POSITIVE_EXPLORATION" : "normal", // v958: renamed
      narrativeRole: transformationCtx.narrativeAnalysis?.narrativeRole ?? "unknown",
      adaptiveIQ: transformationCtx.adaptiveIQ?.communicationLevel ?? "unknown",
      explorativeOpener: transformationCtx.explorativeOpener?.isExplorativeOpener ? "DETECTED" : "none",
      lowDepthFallback: transformationCtx.lowDepthFallback?.shouldSkipResolutionPlan ? `ACTIVE:${transformationCtx.lowDepthFallback.fallbackType}` : "none"
    })
    
    // ========================================================================
    // v955: EXPLORATIVE OPENER HANDLING — Override CIL for topic exploration
    // ========================================================================
    if (transformationCtx.explorativeOpener?.isExplorativeOpener) {
      console.log(`[v955] Explorative opener detected — setting INVITE_RESPONSE mode, bypassing emotion sanity`)
      if (enhancedCil) {
        enhancedCil = {
          ...enhancedCil,
          sessionNeed: transformationCtx.explorativeOpener.suggestedSessionNeed || enhancedCil.sessionNeed,
          responsePurpose: "CLARIFY" as any,
          voiceStyle: "curious" as any
        }
      }
      console.log(`[v955] Topic suggestions: ${transformationCtx.explorativeOpener.topicSuggestions?.join(", ") || "none"}`)
    }
    // v958: P0 FIX — Apply emotion sanity filter with CURIOUS exploration instead of blocking
    else if (transformationCtx.emotionSanityFilter?.isPositiveEmotion) {
      // v958: No longer blocks REVEAL — uses curious exploration
      const style = transformationCtx.emotionSanityFilter.enforcedVoiceStyle
      console.log(`[v958] Positive emotion detected — using ${style} style (exploration enabled)`)
      if (enhancedCil && style) {
        enhancedCil = {
          ...enhancedCil,
          voiceStyle: style as any,
          // v958: Allow CLARIFY for positive emotions to explore what's behind them
          responsePurpose: style === "curious" ? "CLARIFY" as any : "LISTEN" as any
        }
      }
    }
    
    // ========================================================================
    // v956-v958: LOW DEPTH INSIGHT FALLBACK — Prevent conversation blocks
    // ========================================================================
    if (transformationCtx.lowDepthFallback?.shouldSkipResolutionPlan) {
      const fallbackType = transformationCtx.lowDepthFallback.fallbackType
      console.log(`[v958] Low depth fallback ACTIVE — type: ${fallbackType}`)
      console.log(`[v958] Suggested response: "${transformationCtx.lowDepthFallback.fallbackResponse || "none"}"`)
      
      // v958: Map fallback type to appropriate voice style and purpose
      let voiceStyle: string = "curious"
      let responsePurpose: string = "SOFT_INVITE"
      
      if (fallbackType === "positive_exploration") {
        voiceStyle = "curious"
        responsePurpose = "CLARIFY"
      } else if (fallbackType === "neutral_engagement") {
        voiceStyle = "validating"
        responsePurpose = "LISTEN"
      } else if (fallbackType === "confusion_support") {
        voiceStyle = "validating"
        responsePurpose = "SOFT_INVITE"
      } else if (fallbackType === "greeting_welcome") {
        voiceStyle = "curious"
        responsePurpose = "CLARIFY"
      }
      
      if (enhancedCil) {
        enhancedCil = {
          ...enhancedCil,
          responsePurpose: responsePurpose as any,
          voiceStyle: voiceStyle as any
        }
      }
    }
    
    // ========================================================================
    // v961-v964: BEHAVIORAL LAYERS DETECTION LOG
    // ========================================================================
    if (transformationCtx.behavioralLayers) {
      const bl = transformationCtx.behavioralLayers
      console.log(`[v961-v964] Behavioral layers detected:`, {
        emotionalPattern: bl.emotionalPattern.pattern || "none",
        emotionalPatternConfidence: bl.emotionalPattern.confidence,
        changeIntent: bl.changeIntent.intent || "none",
        changeIntentConfidence: bl.changeIntent.confidence,
        attachmentStyle: bl.attachmentStyle.style || "none",
        attachmentStyleConfidence: bl.attachmentStyle.confidence,
        dissociationLevel: bl.dissociationLevel.level,
        dissociationRecommendation: bl.dissociationLevel.recommendation,
        // v965: Language structure analysis
        languageComplexity: bl.languageStructure?.sentenceComplexity || "unknown",
        hesitationMarkers: bl.languageStructure?.hesitationMarkers || 0,
        emotionalIntensity: bl.languageStructure?.emotionalIntensity?.toFixed(2) || "0.00",
        temporalOrientation: bl.languageStructure?.temporalOrientation || "mixed"
      })
      
      // v964: Handle high dissociation with safety intervention
      if (bl.dissociationLevel.level >= 3) {
        console.log(`[v964] HIGH DISSOCIATION DETECTED — activating grounding protocol`)
        if (enhancedCil) {
          enhancedCil = {
            ...enhancedCil,
            responsePurpose: "STABILIZE" as any,
            voiceStyle: "validating" as any
          }
        }
      }
      
      // v962: Adjust response based on change intent
      if (bl.changeIntent.intent === "explicit_change" || bl.changeIntent.intent === "action_oriented") {
        console.log(`[v962] Change intent detected — supporting momentum`)
        if (enhancedCil) {
          enhancedCil = {
            ...enhancedCil,
            responsePurpose: enhancedCil.responsePurpose || "DEEPEN" as any
          }
        }
      } else if (bl.changeIntent.intent === "resistant") {
        console.log(`[v962] Resistance to change detected — validating first`)
        if (enhancedCil) {
          enhancedCil = {
            ...enhancedCil,
            voiceStyle: "validating" as any
          }
        }
      }
    }
  } else {
    console.log(`[v965] WARNING: transformationCtx is null — skipping v954-v965 overrides`)
  }
    
    // Get additional prompt layers from transformation context
    const transformationPromptLayers = getTransformationPromptLayers(transformationCtx)
    console.log(`[v942-v965] Generated ${transformationPromptLayers.length} additional prompt layers`)

    // ========================================================================
    // v940: LLM EXECUTION GUARD — Validate response coherence
    // ========================================================================
    const guardResult = runExecutionGuard({
      signals,
      assistantText: draftAssistantText,
      cil: enhancedCil,
      orchestratorInstruction: orchestratorInstruction,
      systemPromptParts: [
        orchestratorInstructionText,
        cilPromptText,
        therapeuticKnowledgeContext,
        cognitiveContractText,
        modeContractText,
        userProfileContextText,
        crossSessionContextText,
        trajectoryContext,
        insightContextText,
        adaptiveSystemPrompt,
        sessionStateText,
        knowledgePackText,
      ]
    })
    
    console.log(`[v940] Guard result: canProceed=${guardResult.canProceed}, safeMode=${guardResult.inSafeMode}, tokens=${guardResult.tokenBudgetStatus}`)
    
    if (guardResult.warnings.length > 0) {
      console.log(`[v940] Warnings:`, guardResult.warnings)
    }
    
    // If in safe mode, use safe response
    if (guardResult.inSafeMode) {
      console.log(`[v940] SAFE MODE ACTIVE — using safe response`)
      draftAssistantText = getSafeModeResponse(normalizedLang as "pl" | "en")
      // Exit safe mode after one safe response
      exitSafeMode()
    }
    const suggested_intervention: { name: string; category: string } | null = null
    const stop_condition: "continue" | "close" | "escalate" = draftStopCondition
    const stage_suggestion: PersistentSessionStage = draftStageSuggestion

    if (planningLayerUsed && validatedPlan) {
      finalAssistantText = composeAssistantTextWithDraft(
        validatedPlan,
        normalizedLang,
        draftAssistantText || undefined,
        osCoreContext?.styleGovernor || null,
      )

      const questionResult = selectFinalQuestion(
        validatedPlan.question,
        draftNextQuestion,
        dialogueMemory.lastAssistantQuestion,
        normalizedLang,
      )
      next_question = questionResult.question
      finalQuestionSource = questionResult.source

      if (hasResolution && resolutionPlan) {
        const resolutionResponse = [resolutionPlan.supportingStatement, resolutionPlan.suggestedAction]
          .filter(Boolean)
          .join(" ")

        const validatedQuestion = getQuestionWithTrackerValidation(
          resolutionPlan.followUpQuestion,
          detectedInsightCategory,
          normalizedLang,
        )
        next_question = validatedQuestion.question
        usedQuestionFallback = validatedQuestion.usedFallback

        finalAssistantText =
          resolutionResponse +
          (finalAssistantText ? " " + finalAssistantText.split(".").slice(0, 1).join(".") + "." : "")
      }

      const detectedOpener = detectAssistantOpener(finalAssistantText)

      engine.updateDialogueMemory({
        lastAssistantQuestion: next_question || validatedPlan.question,
        lastUserTone: validatedPlan.tone
          ? { label: validatedPlan.tone.label, intensity: validatedPlan.tone.intensity }
          : null,
        lastTopic: validatedPlan.topic || null,
        openLoop: buildOpenLoop(validatedPlan),
        lastAssistantOpener: detectedOpener,
      })

      if (next_question) {
        QuestionHistoryTracker.addQuestion(next_question)
      }
    } else if (draftAssistantText) {
      if (hasResolution && resolutionPlan) {
        const resolutionResponse = [resolutionPlan.supportingStatement, resolutionPlan.suggestedAction]
          .filter(Boolean)
          .join(" ")

        const validatedQuestion = getQuestionWithTrackerValidation(
          resolutionPlan.followUpQuestion,
          detectedInsightCategory,
          normalizedLang,
        )
        next_question = validatedQuestion.question
        usedQuestionFallback = validatedQuestion.usedFallback

        finalAssistantText = resolutionResponse + " " + draftAssistantText.split(".").slice(0, 1).join(".") + "."
      } else {
        // v780: Unconditional insight context injection — closes GAP 2 from step 4 audit
        // v957: Updated to show soft guidance note instead of blocking message
        if (insightResult.isInsight && detectedInsightDepth >= 1) {
          const depthNote = detectedInsightDepth < 2 
            ? `- Note: Low depth detected — using soft guidance plan (v957)`
            : ""
          const contextBlock = [
            ``,
            `---`,
            `Insight detected:`,
            `- Type: ${detectedInsightType || "unknown"}`,
            `- Category: ${detectedInsightCategory || "unknown"}`,
            `- Depth: ${detectedInsightDepth}`,
            depthNote,
          ]
            .filter(Boolean)
            .join("\n")

          console.log(`[v957] INSIGHT_CONTEXT_INJECT: depth=${detectedInsightDepth}, type=${detectedInsightType}, category=${detectedInsightCategory}, usingSoftGuidance=${detectedInsightDepth < 2}`)
          finalAssistantText = draftAssistantText + contextBlock
        } else {
          finalAssistantText = draftAssistantText
        }
        next_question = draftNextQuestion

        if (next_question) {
          const validatedQuestion = getQuestionWithTrackerValidation(
            next_question,
            detectedInsightCategory,
            normalizedLang,
          )
          next_question = validatedQuestion.question
          usedQuestionFallback = validatedQuestion.usedFallback
        }
      }
      finalQuestionSource = "draft"

      const detectedOpener = detectAssistantOpener(finalAssistantText)

      engine.updateDialogueMemory({
        lastAssistantQuestion: next_question || null,
        lastAssistantOpener: detectedOpener,
      })

      if (next_question) {
        QuestionHistoryTracker.addQuestion(next_question)
      }
    } else {
      finalAssistantText =
        normalizedLang === "pl"
          ? "Przepraszam, wystąpił problem. Czy możesz powtórzyć?"
          : "Sorry, there was an issue. Could you repeat?"
      next_question = null
    }

    const kernelContext: KernelContext = {
      lastAssistantHadQuestion: !!(
        dialogueMemory.lastAssistantQuestion && dialogueMemory.lastAssistantQuestion.length > 0
      ),
      turnNumber: turnNumber,
      currentMode: finalMode,
      isFirstTurn: turnNumber <= 1,
      gateStatus: knowledgeGateResult.gateStatus,
      insightDetected: insightResult.isInsight,
      sessionStage: draftStageSuggestion,
      persistentContinuity: getContinuityState(sessionId),
    }

    const kernelDecision = decideNextMove(kernelContext)

    console.log(
      `[FLOW_MONITOR] conversationContinue=${kernelDecision.conversationContinue}, OS mode: ${finalMode}, gateStatus: ${knowledgeGateResult.gateStatus}`,
    )
    console.log(`[CONTINUITY] session=${sessionId} active=${getContinuityState(sessionId)}`)

    if (kernelDecision.conversationContinue && (!finalAssistantText || finalAssistantText.length < 20)) {
      finalAssistantText = generateContinuityPrompt(userMessage, normalizedLang)
    }

    finalAssistantText = applyKernelConstraints(finalAssistantText, kernelDecision)

    if (!kernelDecision.allowQuestion && !kernelDecision.conversationContinue) {
      next_question = null
    }

    const responsePolicyContext: ResponseContext = {
      mode: finalMode,
      hasResolution,
      insightDepth: detectedInsightDepth,
      conversationContinue: kernelDecision.conversationContinue,
    }
finalAssistantText = applyResponsePolicy(finalAssistantText, undefined, undefined, responsePolicyContext)
  
  // ========================================================================
  // v959: RESPONSE CONTRACT ENFORCEMENT — ALWAYS RESPOND
  // Guarantees system never returns empty/null/undefined response
  // ========================================================================
  if (ResponseContract.RESPOND_TO_ALL_INPUTS) {
    if (!finalAssistantText || finalAssistantText.trim() === "" || finalAssistantText === "null" || finalAssistantText === "undefined") {
      console.log(`[v959] ResponseContract ACTIVATED — empty response detected, generating universal fallback`)
      const fallbackResult = generateUniversalFallback(normalizedLang, {
        userText: userMessage,
        depth: detectedInsightDepth,
        hasInsight: insightResult.isInsight,
        hasPattern: !!resolutionPlan
      })
      finalAssistantText = fallbackResult.response
      console.log(`[v959] Universal fallback used: step=${fallbackResult.fallbackStep}, reason=${fallbackResult.reason}`)
    }
  }
  
  // AI drift detection
    const driftDetection = detectAIDrift(finalAssistantText, domain, normalizedLang)
    if (driftDetection.isDrifting && driftDetection.newTopic) {
      finalAssistantText = buildAIDriftBridge(domain || "unknown", driftDetection.newTopic, normalizedLang)
    }

    const currentTurnCount = getTurnCount(sessionId)
    const currentSignals: GptSignals = {
      ...signals,
      user_state: engine.getState().user_state,
      session_stage: engine.getState().session_stage,
      dominant_theme: domain,
      // Update decision context with actual insight values if available
      ...(insightResult.isInsight && {
        insight_detected: true,
        insight_depth: detectedInsightDepth,
        insight_category: detectedInsightCategory,
        insight_type: insightResult.type,
      }),
    }

    updateTrajectory(sessionId, currentTurnCount, currentSignals, previousSignals)

    const sessionTrajectory = getTrajectory(sessionId)

    logObserverContext({
      stage: "response_final",
      insight: insightResult.isInsight
        ? {
            detected: true,
            depth: detectedInsightDepth,
            category: detectedInsightCategory,
            id: undefined,
            type: insightResult.type, // Assuming insightResult has a 'type' field
          }
        : null,
      response: {
        text: finalAssistantText,
        questionSource: finalQuestionSource,
        hasResolution: hasResolution,
      },
      flags: {
        isInsight: insightResult.isInsight,
        knowledgeUsed: knowledgeGateResult.chunks.length > 0,
        resolutionGenerated: hasResolution,
        osCoreMode: OS_CORE_MODE,
        hdrlMode: HDRL_MODE,
        conversationMode: finalMode,
      },
    })

    const finalResponse: ChatApiResponse = {
      assistant_text: finalAssistantText,
      signals: currentSignals,
      stage_suggestion: stage_suggestion,
      intervention_suggestion: suggested_intervention,
      stop_condition: stop_condition,
      next_question: next_question,
      mirror_used: mirror_used,
      consent_required: consent_required,
      fork_offered: fork_offered,
      engineState: engine.getState(),
      sessionState: engine.getSessionState(),
      decision: {
        allowed_depth: decision.allowed_depth,
        intervention: decision.intervention,
        session_stage: decision.session_stage,
        response_style: decision.response_style,
        techniques: decision.techniques,
        warnings: decision.warnings || [],
        framework: decision.framework,
        intervention_type: decision.intervention_type,
        clinical_reasoning: decision.clinical_reasoning,
      },
      trajectory: sessionTrajectory,
      flowState: AdaptiveFlowState.getState(),
      topicLockState: TopicLock.getState(),
      dominantTheme: domain,
      continuityActive: getContinuityState(sessionId),
      llmCalled: true, // Always true if we reach this point after dev cmd check
    }

    engine.updateFromGptSignals(currentSignals)
    
    // Mark additional layers as called based on what was used
    markLayerCalled("pipeline-governor")
    markLayerCalled("response-policy")
    if (insightResult.isInsight) markLayerCalled("insight-engine")
    if (hasResolution) markLayerCalled("resolution-engine")
    markLayerCalled("llm-driver")
    
    // A v2: Append assistant turn to snapshot's recentTurns and save
    if (currentSnapshot && finalAssistantText) {
      const updatedSnapshot = appendAssistantTurnToSnapshot(currentSnapshot, finalAssistantText)
      saveSnapshot(sessionKey, updatedSnapshot)
      console.log(`[SESSION_SNAPSHOT] Appended assistant turn: recentTurns.length=${updatedSnapshot.recentTurns.length}`)
    }
    
    // Finalize the chat trace for DEV panel audit (v635)
    finalizeChatTrace()

    if (stop_condition === "close") {
      // v921: Save session summary to Supabase for cross-session memory
      if (userId && currentSnapshot) {
        try {
          await saveSessionSummary(userId, sessionId, currentSnapshot, allInsights, turnNumber)
          console.log(`[v921] Session summary saved for user ${userId}, session ${sessionId}`)
        } catch (err) {
          console.error(`[v921] Failed to save session summary:`, err)
        }
      }
      
      sessionEngines.delete(sessionId)
      sessionTrajectories.delete(sessionId)
      sessionTurnCounts.delete(sessionId)
      clearContinuityState(sessionId)
      AdaptiveFlowState.reset()
      TopicLock.reset()
    }

    return NextResponse.json(finalResponse)
  } catch (error) {
    console.error("Error processing chat request:", error)
    return NextResponse.json(
      {
        error: "Failed to process your request.",
        message: (error as Error).message,
        assistant_text: "Wystąpił błąd. Spróbuj ponownie.",
      },
      { status: 500 },
    )
  }
}
