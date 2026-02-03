/**
 * TRANSFORMATION PATCHES v942-v954
 * 
 * Comprehensive patch module implementing all patches from STRATEGIC_AUDIT_v941.md
 * plus v954: EmotionContextSanityFilter
 * 
 * CHANGELOG:
 * - v942: CIL.reasoning injection to finalPrompt
 * - v943: resistance_markers activation in trajectory context
 * - v944: readiness_for_change style adaptation
 * - v945: unresolvedThreads[] activation in continuity prompt
 * - v946: latentEmotionMap addition to snapshot
 * - v947: Dynamic v934 framework based on sessionGoal
 * - v948: Cross-session pattern aggregation and trend analysis
 * - v949: Extended PATTERN_KEYWORDS to 25 patterns
 * - v950: Joint Session Logic for couples/family therapy
 * - v951: Voice Analysis Integration (placeholder)
 * - v952: Deep Narrative Reasoning
 * - v953: Adaptive IQ Mode
 * - v954: EmotionContextSanityFilter - prevents REVEAL/REFLECT on positive emotions
 * - v955: Explorative Opener Correction - detects exploration invites, bypasses sanity filter, proposes topics
 * - v956: Low Depth Insight Fallback - prevents conversation blocks on depth:1 insights, provides gentle prompts
 */

import type { GptSignals } from "./types"
import type { ConversationIntelligenceLayer, SessionNeed, ResponsePurpose, UserCognitiveStage } from "./conversation-intelligence-layer"
import type { VoiceStyleType } from "./therapeutic-knowledge-base"
import type { SessionSnapshot, FlowControlState } from "./session-snapshot"
import { ConversationStructureStage } from "./session-snapshot" // v954-HOTFIX: Import enum as value, not type
import type { SessionGoal } from "./flow-control-utils"
import type { SignalActivationResult } from "./signal-activator"
// v961-v965: Behavioral layer imports
import { detectEmotionalPattern, type EmotionalPatternResult } from "./narrative-engine"
import { detectAttachmentStyle, type AttachmentStyleResult } from "./os-core"
import { estimateDissociationLevel, type DissociationAssessment } from "./flow-control-utils"
import { analyzeLanguageStructure, type LanguageStructureAnalysis } from "./language-analyzer"

// ============================================================================
// v942: CIL REASONING INJECTION
// ============================================================================

export interface CILReasoningContext {
  intent: string
  cognitiveStage: string
  sessionNeed: string
  responsePurpose: string
  depthInfo: {
    current: number
    allowed: number
    escalationRate: string
  }
  reasoning: string // Human-readable explanation
}

export function buildCILReasoningContext(
  cil: ConversationIntelligenceLayer | undefined,
  lang: "pl" | "en"
): CILReasoningContext | null {
  if (!cil) return null

  const reasoning = lang === "pl" 
    ? buildPolishReasoning(cil)
    : buildEnglishReasoning(cil)

  return {
    intent: cil.intent,
    cognitiveStage: cil.userCognitiveStage,
    sessionNeed: cil.sessionNeed,
    responsePurpose: cil.responsePurpose,
    depthInfo: {
      current: cil.depth.currentDepth,
      allowed: cil.depth.allowedDepth,
      escalationRate: cil.depth.escalationRate
    },
    reasoning
  }
}

function buildPolishReasoning(cil: ConversationIntelligenceLayer): string {
  const parts: string[] = []
  
  // Intent explanation
  switch (cil.intent) {
    case "SHARE_EMOTION":
      parts.push("Użytkownik dzieli się emocjami — priorytet to walidacja i słuchanie")
      break
    case "SEEK_UNDERSTANDING":
      parts.push("Użytkownik szuka zrozumienia — pomagaj odkrywać wzorce")
      break
    case "EXPLORE_PATTERNS":
      parts.push("Użytkownik eksploruje wzorce — prowadź głębiej, ale delikatnie")
      break
    case "REQUEST_GUIDANCE":
      parts.push("Użytkownik prosi o kierunek — oferuj perspektywy, nie rozwiązania")
      break
    case "PROCESS_INSIGHT":
      parts.push("Użytkownik przetwarza wgląd — daj przestrzeń na integrację")
      break
    case "SEEK_CLOSURE":
      parts.push("Użytkownik zmierza do zamknięcia — podsumuj i potwierdź postęp")
      break
  }
  
  // Stage explanation
  switch (cil.userCognitiveStage) {
    case "SURFACE":
      parts.push("Etap powierzchowny — zbieraj informacje, nie pogłębiaj zbyt szybko")
      break
    case "EXPLORING":
      parts.push("Etap eksploracji — użytkownik jest otwarty na głębsze pytania")
      break
    case "CORE_PROBLEM":
      parts.push("SEDNO PROBLEMU wykryte — to kluczowy moment, działaj ostrożnie")
      break
    case "INTEGRATING":
      parts.push("Etap integracji — pomagaj łączyć wglądy w całość")
      break
    case "READY_FOR_ACTION":
      parts.push("Gotowość do działania — wspieraj konkretne kroki")
      break
  }
  
  // Depth warning
  if (cil.depth.currentDepth > cil.depth.allowedDepth) {
    parts.push(`⚠️ UWAGA: Głębokość ${cil.depth.currentDepth} przekracza dozwoloną ${cil.depth.allowedDepth} — zwolnij`)
  }
  
  return parts.join(". ")
}

function buildEnglishReasoning(cil: ConversationIntelligenceLayer): string {
  const parts: string[] = []
  
  switch (cil.intent) {
    case "SHARE_EMOTION":
      parts.push("User is sharing emotions — prioritize validation and listening")
      break
    case "SEEK_UNDERSTANDING":
      parts.push("User seeks understanding — help discover patterns")
      break
    case "EXPLORE_PATTERNS":
      parts.push("User explores patterns — guide deeper but gently")
      break
    case "REQUEST_GUIDANCE":
      parts.push("User requests guidance — offer perspectives, not solutions")
      break
    case "PROCESS_INSIGHT":
      parts.push("User processes insight — allow space for integration")
      break
    case "SEEK_CLOSURE":
      parts.push("User moves toward closure — summarize and affirm progress")
      break
  }
  
  switch (cil.userCognitiveStage) {
    case "SURFACE":
      parts.push("Surface stage — gather information, don't go deep too fast")
      break
    case "EXPLORING":
      parts.push("Exploring stage — user is open to deeper questions")
      break
    case "CORE_PROBLEM":
      parts.push("CORE PROBLEM detected — this is a key moment, proceed carefully")
      break
    case "INTEGRATING":
      parts.push("Integrating stage — help connect insights into a whole")
      break
    case "READY_FOR_ACTION":
      parts.push("Ready for action — support concrete steps")
      break
  }
  
  if (cil.depth.currentDepth > cil.depth.allowedDepth) {
    parts.push(`⚠️ WARNING: Depth ${cil.depth.currentDepth} exceeds allowed ${cil.depth.allowedDepth} — slow down`)
  }
  
  return parts.join(". ")
}

export function formatCILReasoningForPrompt(
  reasoning: CILReasoningContext | null,
  lang: "pl" | "en"
): string {
  if (!reasoning) return ""
  
  const header = lang === "pl" ? "ROZUMOWANIE CIL (v942)" : "CIL REASONING (v942)"
  
  return `
═══════════════════════════════════════════════════════════════
${header}
═══════════════════════════════════════════════════════════════
${reasoning.reasoning}

[DEPTH: ${reasoning.depthInfo.current}/${reasoning.depthInfo.allowed}, RATE: ${reasoning.depthInfo.escalationRate}]
═══════════════════════════════════════════════════════════════
`
}

// ============================================================================
// v943: RESISTANCE MARKERS ACTIVATION
// ============================================================================

export interface ResistanceContext {
  hasResistance: boolean
  markers: Array<{
    type: "avoidance" | "deflection" | "intellectualization" | "denial" | "minimization"
    turn: number
    description: string
  }>
  intensity: "low" | "medium" | "high"
  recommendation: string
}

const RESISTANCE_PATTERNS = {
  avoidance: [
    /nie chcę o tym mówić/i,
    /zmieńmy temat/i,
    /to nieważne/i,
    /nie wiem/i,
    /let's change the subject/i,
    /i don't want to talk about/i
  ],
  deflection: [
    /ale to nie o mnie/i,
    /inni mają gorzej/i,
    /a co z tobą/i,
    /but what about/i,
    /others have it worse/i
  ],
  intellectualization: [
    /teoretycznie/i,
    /z psychologicznego punktu widzenia/i,
    /racjonalnie rzecz biorąc/i,
    /from a psychological perspective/i,
    /rationally speaking/i
  ],
  denial: [
    /to mnie nie dotyczy/i,
    /nie mam z tym problemu/i,
    /wszystko jest ok/i,
    /this doesn't affect me/i,
    /i don't have a problem/i
  ],
  minimization: [
    /to nic takiego/i,
    /przesadzam/i,
    /nie jest tak źle/i,
    /it's not a big deal/i,
    /i'm overreacting/i
  ]
}

export function detectResistanceMarkers(
  userText: string,
  recentTurns: Array<{ role: string; text: string }>,
  lang: "pl" | "en"
): ResistanceContext {
  const markers: ResistanceContext["markers"] = []
  
  // Check current turn
  for (const [type, patterns] of Object.entries(RESISTANCE_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(userText)) {
        markers.push({
          type: type as ResistanceContext["markers"][0]["type"],
          turn: recentTurns.length,
          description: lang === "pl" 
            ? `Wykryto ${type} w aktualnej turze`
            : `Detected ${type} in current turn`
        })
        break
      }
    }
  }
  
  // Check recent turns for patterns
  recentTurns.forEach((turn, index) => {
    if (turn.role !== "user") return
    
    for (const [type, patterns] of Object.entries(RESISTANCE_PATTERNS)) {
      for (const pattern of patterns) {
        if (pattern.test(turn.text)) {
          // Avoid duplicates
          if (!markers.some(m => m.turn === index && m.type === type as any)) {
            markers.push({
              type: type as ResistanceContext["markers"][0]["type"],
              turn: index,
              description: lang === "pl"
                ? `Wykryto ${type} w turze ${index}`
                : `Detected ${type} in turn ${index}`
            })
          }
          break
        }
      }
    }
  })
  
  const hasResistance = markers.length > 0
  const intensity: ResistanceContext["intensity"] = 
    markers.length >= 3 ? "high" : markers.length >= 1 ? "medium" : "low"
  
  let recommendation = ""
  if (hasResistance) {
    if (intensity === "high") {
      recommendation = lang === "pl"
        ? "Wysoki opór — zwolnij tempo, waliduj, nie pogłębiaj"
        : "High resistance — slow down, validate, don't go deeper"
    } else if (intensity === "medium") {
      recommendation = lang === "pl"
        ? "Średni opór — delikatnie nazwij, daj przestrzeń"
        : "Medium resistance — gently name it, give space"
    } else {
      recommendation = lang === "pl"
        ? "Niski opór — kontynuuj z uważnością"
        : "Low resistance — continue with awareness"
    }
  }
  
  return { hasResistance, markers, intensity, recommendation }
}

export function formatResistanceContextForPrompt(
  resistance: ResistanceContext,
  lang: "pl" | "en"
): string | null {
  if (!resistance.hasResistance) return null
  
  const header = lang === "pl" ? "KONTEKST OPORU (v943)" : "RESISTANCE CONTEXT (v943)"
  const types = [...new Set(resistance.markers.map(m => m.type))].join(", ")
  
  return `
⚠️ ${header}
Wykryto: ${types}
Intensywność: ${resistance.intensity.toUpperCase()}
Zalecenie: ${resistance.recommendation}
`
}

// ============================================================================
// v944: READINESS FOR CHANGE ADAPTATION
// ============================================================================

export interface ReadinessAdaptation {
  readinessLevel: "low" | "medium" | "high"
  styleRecommendation: VoiceStyleType
  depthLimit: number
  questionIntensity: "soft" | "moderate" | "direct"
  actionSuggestions: boolean
}

export function adaptStyleToReadiness(
  readiness: "low" | "medium" | "high",
  currentVoiceStyle: VoiceStyleType | undefined
): ReadinessAdaptation {
  switch (readiness) {
    case "low":
      return {
        readinessLevel: "low",
        styleRecommendation: "validating",
        depthLimit: 4,
        questionIntensity: "soft",
        actionSuggestions: false
      }
    case "medium":
      return {
        readinessLevel: "medium",
        styleRecommendation: currentVoiceStyle || "curious",
        depthLimit: 7,
        questionIntensity: "moderate",
        actionSuggestions: false
      }
    case "high":
      return {
        readinessLevel: "high",
        styleRecommendation: "reflective",
        depthLimit: 10,
        questionIntensity: "direct",
        actionSuggestions: true
      }
  }
}

// ============================================================================
// v945: UNRESOLVED THREADS ACTIVATION
// ============================================================================

export interface UnresolvedThreadsContext {
  threads: Array<{
    topic: string
    turnMentioned: number
    resolved: boolean
    importance: "low" | "medium" | "high"
  }>
  activeCount: number
  shouldReference: boolean
  referencePrompt: string | null
}

export function buildUnresolvedThreadsContext(
  unresolvedThreads: string[] | undefined,
  currentTurn: number,
  lang: "pl" | "en"
): UnresolvedThreadsContext {
  if (!unresolvedThreads || unresolvedThreads.length === 0) {
    return {
      threads: [],
      activeCount: 0,
      shouldReference: false,
      referencePrompt: null
    }
  }
  
  const threads = unresolvedThreads.map((thread, i) => ({
    topic: thread,
    turnMentioned: Math.max(0, currentTurn - unresolvedThreads.length + i),
    resolved: false,
    importance: "medium" as const
  }))
  
  const activeCount = threads.filter(t => !t.resolved).length
  const shouldReference = activeCount > 0 && currentTurn >= 3
  
  let referencePrompt: string | null = null
  if (shouldReference && threads.length > 0) {
    const topThread = threads[0].topic
    referencePrompt = lang === "pl"
      ? `Wcześniej wspomniałeś/aś o: "${topThread}". Możemy do tego wrócić, jeśli chcesz.`
      : `Earlier you mentioned: "${topThread}". We can return to this if you'd like.`
  }
  
  return { threads, activeCount, shouldReference, referencePrompt }
}

export function formatUnresolvedThreadsForPrompt(
  ctx: UnresolvedThreadsContext,
  lang: "pl" | "en"
): string | null {
  if (!ctx.shouldReference || ctx.activeCount === 0) return null
  
  const header = lang === "pl" ? "OTWARTE WĄTKI (v945)" : "OPEN THREADS (v945)"
  const threadList = ctx.threads
    .filter(t => !t.resolved)
    .map(t => `- ${t.topic}`)
    .join("\n")
  
  return `
${header}:
${threadList}
${ctx.referencePrompt ? `\nSugestia: ${ctx.referencePrompt}` : ""}
`
}

// ============================================================================
// v946: LATENT EMOTION MAP
// ============================================================================

export interface LatentEmotionMap {
  expressed: string[] // Explicitly mentioned emotions
  inferred: string[]  // Emotions inferred from context
  somatic: string[]   // Body-linked emotions
  contradictions: Array<{
    expressed: string
    inferred: string
    description: string
  }>
}

export function buildLatentEmotionMap(
  expressedEmotions: string[],
  userText: string,
  bodyLinks: string[],
  lang: "pl" | "en"
): LatentEmotionMap {
  const inferred: string[] = []
  const somatic: string[] = []
  const contradictions: LatentEmotionMap["contradictions"] = []
  
  // Infer emotions from text patterns
  const inferencePatterns: Record<string, RegExp[]> = {
    "anxiety": [/martwię|niepokój|stres|napięcie|anxious|worried|stressed/i],
    "anger": [/wkurzam|złoszczę|irytuje|frustruje|angry|frustrated|annoyed/i],
    "sadness": [/smutno|przygnębiony|żal|płaczę|sad|depressed|crying/i],
    "shame": [/wstyd|jestem zły|jestem gorszy|nie zasługuję/i],
    "fear": [/boję|strach|lęk|panika|afraid|scared|terrified/i],
    "guilt": [/winny|wyrzuty|powinienem|guilty|should have/i],
    "loneliness": [/samotny|opuszczony|nikt mnie|lonely|abandoned|nobody/i],
    "hopelessness": [/beznadziejn|bez sensu|po co|hopeless|pointless|what's the point/i]
  }
  
  for (const [emotion, patterns] of Object.entries(inferencePatterns)) {
    if (patterns.some(p => p.test(userText)) && !expressedEmotions.includes(emotion)) {
      inferred.push(emotion)
    }
  }
  
  // Map body sensations to emotions
  const somaticMapping: Record<string, string[]> = {
    "anxiety": ["napięcie w klatce", "chest tightness", "szybkie bicie serca", "racing heart"],
    "sadness": ["ciężar", "heaviness", "ścisk w gardle", "lump in throat"],
    "anger": ["gorąco", "heat", "napięcie w szczęce", "jaw tension"],
    "fear": ["zimno", "cold", "drżenie", "trembling", "mdłości", "nausea"]
  }
  
  for (const [emotion, somaticMarkers] of Object.entries(somaticMapping)) {
    const hasMarker = somaticMarkers.some(marker => 
      bodyLinks.some(link => link.toLowerCase().includes(marker.toLowerCase())) ||
      userText.toLowerCase().includes(marker.toLowerCase())
    )
    if (hasMarker && !somatic.includes(emotion)) {
      somatic.push(emotion)
    }
  }
  
  // Detect contradictions
  const positiveEmotions = ["joy", "happiness", "excitement", "calm", "relief", "radość", "szczęście", "spokój"]
  const negativeEmotions = ["sadness", "anger", "fear", "anxiety", "smutek", "złość", "strach", "lęk"]
  
  for (const expressed of expressedEmotions) {
    for (const inferredEmotion of inferred) {
      const expressedIsPositive = positiveEmotions.some(p => expressed.toLowerCase().includes(p))
      const inferredIsNegative = negativeEmotions.some(n => inferredEmotion.toLowerCase().includes(n))
      
      if (expressedIsPositive && inferredIsNegative) {
        contradictions.push({
          expressed,
          inferred: inferredEmotion,
          description: lang === "pl"
            ? `Wyrażono ${expressed}, ale wykryto ukryte ${inferredEmotion}`
            : `Expressed ${expressed}, but detected hidden ${inferredEmotion}`
        })
      }
    }
  }
  
  return { expressed: expressedEmotions, inferred, somatic, contradictions }
}

// ============================================================================
// v947: DYNAMIC THERAPEUTIC FRAMEWORK
// ============================================================================

export function selectDynamicFramework(
  sessionGoal: SessionGoal | undefined,
  cognitiveStage: UserCognitiveStage | undefined,
  lang: "pl" | "en"
): string {
  const frameworks: Record<string, Record<string, string>> = {
    pl: {
      venting: "TRYB SŁUCHANIA: Waliduj, odzwierciedlaj, minimalizuj pytania. Cel: być przy użytkowniku.",
      problem_solving: "TRYB ROZWIĄZYWANIA: Klaryfikuj problem, eksploruj opcje, wspieraj decyzje. Cel: jasność.",
      exploration: "TRYB EKSPLORACJI: Pytaj o wzorce, połączenia, znaczenia. Cel: głębsze zrozumienie.",
      support: "TRYB WSPARCIA: Normalizuj, afirmuj siły, dawaj nadzieję. Cel: poczucie bezpieczeństwa.",
      insight_seeking: "TRYB WGLĄDU: Delikatnie prowadź do odkryć, odzwierciedlaj wzorce. Cel: samozrozumienie."
    },
    en: {
      venting: "LISTENING MODE: Validate, mirror, minimize questions. Goal: be with the user.",
      problem_solving: "SOLVING MODE: Clarify problem, explore options, support decisions. Goal: clarity.",
      exploration: "EXPLORATION MODE: Ask about patterns, connections, meanings. Goal: deeper understanding.",
      support: "SUPPORT MODE: Normalize, affirm strengths, give hope. Goal: sense of safety.",
      insight_seeking: "INSIGHT MODE: Gently guide to discoveries, mirror patterns. Goal: self-understanding."
    }
  }
  
  const goal = sessionGoal || "exploration"
  return frameworks[lang][goal] || frameworks[lang].exploration
}

// ============================================================================
// v948: CROSS-SESSION TREND ANALYSIS
// ============================================================================

export interface SessionTrend {
  emotionalTrend: "improving" | "stable" | "declining" | "unknown"
  insightTrend: "growing" | "stable" | "stagnant" | "unknown"
  engagementTrend: "increasing" | "stable" | "decreasing" | "unknown"
  recurringThemes: string[]
  breakthroughSessions: number[]
  riskIndicators: string[]
}

export function analyzeSessionTrends(
  sessionSummaries: Array<{
    session_id: string
    dominant_emotions: string[]
    dominant_patterns: string[]
    insights_count: number
    reveal_moment_reached: boolean
    average_depth: number
    turn_count: number
    created_at: string
  }>
): SessionTrend {
  if (sessionSummaries.length < 2) {
    return {
      emotionalTrend: "unknown",
      insightTrend: "unknown",
      engagementTrend: "unknown",
      recurringThemes: [],
      breakthroughSessions: [],
      riskIndicators: []
    }
  }
  
  // Sort by date
  const sorted = [...sessionSummaries].sort((a, b) => 
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  )
  
  // Analyze insight trend
  const recentInsights = sorted.slice(-3).map(s => s.insights_count)
  const earlierInsights = sorted.slice(0, 3).map(s => s.insights_count)
  const avgRecentInsights = recentInsights.reduce((a, b) => a + b, 0) / recentInsights.length
  const avgEarlierInsights = earlierInsights.reduce((a, b) => a + b, 0) / earlierInsights.length
  
  let insightTrend: SessionTrend["insightTrend"] = "stable"
  if (avgRecentInsights > avgEarlierInsights * 1.3) insightTrend = "growing"
  else if (avgRecentInsights < avgEarlierInsights * 0.7) insightTrend = "stagnant"
  
  // Analyze engagement trend (based on turn count and depth)
  const recentEngagement = sorted.slice(-3).map(s => s.turn_count * s.average_depth)
  const earlierEngagement = sorted.slice(0, 3).map(s => s.turn_count * s.average_depth)
  const avgRecentEngagement = recentEngagement.reduce((a, b) => a + b, 0) / recentEngagement.length
  const avgEarlierEngagement = earlierEngagement.reduce((a, b) => a + b, 0) / earlierEngagement.length
  
  let engagementTrend: SessionTrend["engagementTrend"] = "stable"
  if (avgRecentEngagement > avgEarlierEngagement * 1.2) engagementTrend = "increasing"
  else if (avgRecentEngagement < avgEarlierEngagement * 0.8) engagementTrend = "decreasing"
  
  // Find recurring themes
  const allPatterns = sorted.flatMap(s => s.dominant_patterns || [])
  const patternCounts = allPatterns.reduce((acc, p) => {
    acc[p] = (acc[p] || 0) + 1
    return acc
  }, {} as Record<string, number>)
  const recurringThemes = Object.entries(patternCounts)
    .filter(([_, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([theme]) => theme)
  
  // Find breakthrough sessions
  const breakthroughSessions = sorted
    .map((s, i) => s.reveal_moment_reached ? i : -1)
    .filter(i => i >= 0)
  
  // Risk indicators
  const riskIndicators: string[] = []
  if (engagementTrend === "decreasing") {
    riskIndicators.push("Spadające zaangażowanie — rozważ zmianę podejścia")
  }
  if (insightTrend === "stagnant") {
    riskIndicators.push("Stagnacja wglądów — może potrzebna nowa perspektywa")
  }
  
  // Emotional trend (simplified)
  const negativeEmotions = ["anxiety", "sadness", "anger", "fear", "lęk", "smutek", "złość", "strach"]
  const recentNegative = sorted.slice(-2).flatMap(s => s.dominant_emotions || [])
    .filter(e => negativeEmotions.some(n => e.toLowerCase().includes(n))).length
  const earlierNegative = sorted.slice(0, 2).flatMap(s => s.dominant_emotions || [])
    .filter(e => negativeEmotions.some(n => e.toLowerCase().includes(n))).length
  
  let emotionalTrend: SessionTrend["emotionalTrend"] = "stable"
  if (recentNegative < earlierNegative) emotionalTrend = "improving"
  else if (recentNegative > earlierNegative) emotionalTrend = "declining"
  
  return {
    emotionalTrend,
    insightTrend,
    engagementTrend,
    recurringThemes,
    breakthroughSessions,
    riskIndicators
  }
}

// ============================================================================
// v949: EXTENDED PATTERN KEYWORDS (25 patterns)
// ============================================================================

export const EXTENDED_PATTERN_KEYWORDS: Record<string, RegExp[]> = {
  // Original 10 patterns
  "self_criticism": [/jestem głupi|jestem beznadziejny|nie potrafię|zawsze wszystko psuje|nic mi nie wychodzi/i],
  "perfectionism": [/muszę być idealny|wszystko musi być perfekcyjne|nie mogę popełnić błędu|muszę kontrolować/i],
  "people_pleasing": [/nie umiem odmówić|zawsze się zgadzam|boję się zawieść|muszę być miły/i],
  "avoidance": [/unikam|nie chcę myśleć|odkładam|wolę nie wiedzieć|zamiatam pod dywan/i],
  "catastrophizing": [/wszystko się zawali|to będzie katastrofa|najgorsze co może być|koniec świata/i],
  "black_white_thinking": [/albo albo|zawsze|nigdy|wszystko|nic|kompletnie/i],
  "emotional_suppression": [/nie pokazuję emocji|ukrywam uczucia|nie wolno mi płakać|muszę być silny/i],
  "relationship_anxiety": [/boję się odrzucenia|co jeśli mnie zostawi|nie jestem wystarczający/i],
  "control_issues": [/muszę kontrolować|nie mogę odpuścić|wszystko musi być po mojemu/i],
  "shame_core": [/wstyd|jestem zły|jestem gorszy|nie zasługuję/i],
  
  // v949: 15 new patterns
  "abandonment_fear": [/zostanę sam|nikt mnie nie chce|boję się samotności|będę opuszczony/i],
  "imposter_syndrome": [/oszust|nie zasługuję na sukces|zaraz się wydaje|to przypadek/i],
  "learned_helplessness": [/i tak się nie uda|nie mam na to wpływu|to bez sensu|nic nie mogę zrobić/i],
  "codependency": [/żyję dla innych|nie wiem kim jestem bez|potrzebuję go\/jej|uzależniam się od/i],
  "parentification": [/musiałem dorosnąć|opiekowałem się rodzicami|byłem odpowiedzialny za rodzinę/i],
  "emotional_neglect": [/nikt nie pytał jak się czuję|moje uczucia nie były ważne|musiałem radzić sobie sam/i],
  "hypervigilance": [/ciągle czuwam|nie mogę się zrelaksować|spodziewam się najgorszego|muszę być gotowy/i],
  "rumination": [/ciągle o tym myślę|nie mogę przestać|wraca do mnie|kręcę się w kółko/i],
  "dissociation": [/jakbym nie był sobą|obserwuję siebie z boku|odcinam się|nie czuję ciała/i],
  "attachment_anxiety": [/czy mnie kocha|boję się bliskości|nie ufam|muszę sprawdzać/i],
  "emotional_flashback": [/nagle wraca|czuję się jak wtedy|to mnie cofa|jakby to było wczoraj/i],
  "freeze_response": [/zamrażam się|nie mogę się ruszyć|staję się niewidzialny|chowam się/i],
  "fawn_response": [/robię wszystko żeby był spokój|dopasowuję się|nie mam zdania|zgadzam się na wszystko/i],
  "toxic_positivity": [/muszę być pozytywny|nie wolno narzekać|zawsze mogło być gorzej|nie mam prawa się skarżyć/i],
  "inner_critic": [/głos w głowie|mówię sobie że|krytykuję się|atakuję siebie/i]
}

// ============================================================================
// v950: JOINT SESSION LOGIC
// ============================================================================

export interface JointSessionState {
  isJointSession: boolean
  participants: Array<{
    id: string
    name: string
    role: "primary" | "partner" | "family_member"
  }>
  currentSpeaker: string | null
  relationshipDynamic: "collaborative" | "conflictual" | "imbalanced" | "neutral"
  sharedThemes: string[]
  conflictPoints: string[]
}

export function detectJointSessionMarkers(userText: string): boolean {
  const jointMarkers = [
    /my partner|mój partner|moja partnerka/i,
    /we both|oboje|razem/i,
    /our relationship|nasza relacja|nasz związek/i,
    /together we|wspólnie/i,
    /as a couple|jako para/i
  ]
  return jointMarkers.some(m => m.test(userText))
}

export function buildJointSessionPrompt(
  state: JointSessionState,
  lang: "pl" | "en"
): string {
  if (!state.isJointSession) return ""
  
  const header = lang === "pl" ? "SESJA WSPÓLNA (v950)" : "JOINT SESSION (v950)"
  const dynamicLabel = {
    pl: {
      collaborative: "Dynamika: współpracująca",
      conflictual: "Dynamika: konfliktowa — mediuj ostrożnie",
      imbalanced: "Dynamika: niezrównoważona — daj głos słabszej stronie",
      neutral: "Dynamika: neutralna"
    },
    en: {
      collaborative: "Dynamic: collaborative",
      conflictual: "Dynamic: conflictual — mediate carefully",
      imbalanced: "Dynamic: imbalanced — give voice to weaker party",
      neutral: "Dynamic: neutral"
    }
  }
  
  return `
${header}
${dynamicLabel[lang][state.relationshipDynamic]}
${state.sharedThemes.length > 0 ? `Wspólne tematy: ${state.sharedThemes.join(", ")}` : ""}
${state.conflictPoints.length > 0 ? `Punkty konfliktu: ${state.conflictPoints.join(", ")}` : ""}
`
}

// ============================================================================
// v951: VOICE ANALYSIS (Placeholder)
// ============================================================================

export interface VoiceAnalysisResult {
  available: boolean
  tone: "calm" | "agitated" | "flat" | "emotional" | "unknown"
  pace: "slow" | "normal" | "fast" | "unknown"
  emotionalIntensity: number // 0-10
}

export function analyzeVoice(_audioData: unknown): VoiceAnalysisResult {
  // Placeholder — actual implementation would use audio analysis
  return {
    available: false,
    tone: "unknown",
    pace: "unknown",
    emotionalIntensity: 0
  }
}

// ============================================================================
// v952: DEEP NARRATIVE REASONING
// ============================================================================

export interface NarrativeAnalysis {
  dominantNarrative: string | null
  narrativeRole: "victim" | "hero" | "helper" | "observer" | "none"
  storyArc: "beginning" | "middle" | "climax" | "resolution" | "unclear"
  keyMetaphors: string[]
  hiddenPlot: string | null
}

export function analyzeDeepNarrative(
  recentTurns: Array<{ role: string; text: string }>,
  insights: Array<{ type: string; content?: string }>,
  lang: "pl" | "en"
): NarrativeAnalysis {
  const userTexts = recentTurns.filter(t => t.role === "user").map(t => t.text).join(" ")
  
  // Detect narrative role
  let narrativeRole: NarrativeAnalysis["narrativeRole"] = "none"
  if (/zawsze mi się przydarza|jestem ofiarą|to moja wina/i.test(userTexts)) {
    narrativeRole = "victim"
  } else if (/udało mi się|pokonałem|jestem silny/i.test(userTexts)) {
    narrativeRole = "hero"
  } else if (/pomagam innym|opiekuję się|jestem dla nich/i.test(userTexts)) {
    narrativeRole = "helper"
  } else if (/widzę jak|obserwuję|patrzę na to z boku/i.test(userTexts)) {
    narrativeRole = "observer"
  }
  
  // Detect story arc based on conversation progress
  const insightCount = insights.length
  let storyArc: NarrativeAnalysis["storyArc"] = "unclear"
  if (insightCount === 0) storyArc = "beginning"
  else if (insightCount <= 2) storyArc = "middle"
  else if (insights.some(i => i.type === "reveal")) storyArc = "climax"
  else if (insightCount >= 3) storyArc = "resolution"
  
  // Detect metaphors
  const metaphorPatterns = [
    /jak\s+\w+/gi,  // "jak coś"
    /jakby\s+\w+/gi, // "jakby coś"
    /to jest jak/gi,
    /czuję się jak/gi,
    /it's like/gi,
    /feels like/gi
  ]
  const keyMetaphors: string[] = []
  for (const pattern of metaphorPatterns) {
    const matches = userTexts.match(pattern)
    if (matches) {
      keyMetaphors.push(...matches.slice(0, 3))
    }
  }
  
  // Hidden plot detection
  let hiddenPlot: string | null = null
  if (narrativeRole === "victim" && storyArc === "middle") {
    hiddenPlot = lang === "pl"
      ? "Potencjalny ukryty wzorzec: Użytkownik może nie dostrzegać własnej sprawczości"
      : "Potential hidden pattern: User may not see their own agency"
  } else if (narrativeRole === "helper" && insights.some(i => i.type === "emotional")) {
    hiddenPlot = lang === "pl"
      ? "Potencjalny ukryty wzorzec: Zaniedbywanie własnych potrzeb przy pomaganiu innym"
      : "Potential hidden pattern: Neglecting own needs while helping others"
  }
  
  return {
    dominantNarrative: null, // Would need more sophisticated analysis
    narrativeRole,
    storyArc,
    keyMetaphors: [...new Set(keyMetaphors)].slice(0, 5),
    hiddenPlot
  }
}

// ============================================================================
// v953: ADAPTIVE IQ MODE
// ============================================================================

export interface AdaptiveIQProfile {
  communicationLevel: "simple" | "moderate" | "complex"
  abstractionTolerance: "low" | "medium" | "high"
  metaphorUse: boolean
  technicalTerms: boolean
  responseLength: "short" | "medium" | "long"
}

export function detectUserCommunicationStyle(
  recentTurns: Array<{ role: string; text: string }>
): AdaptiveIQProfile {
  const userTexts = recentTurns.filter(t => t.role === "user").map(t => t.text)
  if (userTexts.length === 0) {
    return {
      communicationLevel: "moderate",
      abstractionTolerance: "medium",
      metaphorUse: true,
      technicalTerms: false,
      responseLength: "medium"
    }
  }
  
  const avgLength = userTexts.reduce((a, t) => a + t.length, 0) / userTexts.length
  const combinedText = userTexts.join(" ")
  
  // Detect complexity
  const complexPatterns = [
    /z perspektywy|w kontekście|analizując|rozważając/i,
    /from the perspective|in the context|analyzing|considering/i
  ]
  const hasComplexLanguage = complexPatterns.some(p => p.test(combinedText))
  
  // Detect abstraction
  const abstractPatterns = [
    /ogólnie|w zasadzie|teoretycznie|konceptualnie/i,
    /generally|in principle|theoretically|conceptually/i
  ]
  const hasAbstraction = abstractPatterns.some(p => p.test(combinedText))
  
  // Detect metaphor use
  const metaphorPatterns = [/jak\s|jakby\s|it's like|feels like/i]
  const usesMetaphors = metaphorPatterns.some(p => p.test(combinedText))
  
  let communicationLevel: AdaptiveIQProfile["communicationLevel"] = "moderate"
  if (avgLength < 50 && !hasComplexLanguage) communicationLevel = "simple"
  else if (avgLength > 150 && hasComplexLanguage) communicationLevel = "complex"
  
  let abstractionTolerance: AdaptiveIQProfile["abstractionTolerance"] = "medium"
  if (hasAbstraction && hasComplexLanguage) abstractionTolerance = "high"
  else if (!hasAbstraction && communicationLevel === "simple") abstractionTolerance = "low"
  
  return {
    communicationLevel,
    abstractionTolerance,
    metaphorUse: usesMetaphors,
    technicalTerms: hasComplexLanguage,
    responseLength: communicationLevel === "simple" ? "short" : communicationLevel === "complex" ? "long" : "medium"
  }
}

export function formatAdaptiveIQForPrompt(
  profile: AdaptiveIQProfile,
  lang: "pl" | "en"
): string {
  const header = lang === "pl" ? "ADAPTACJA KOMUNIKACJI (v953)" : "COMMUNICATION ADAPTATION (v953)"
  
  const levelDesc = {
    pl: {
      simple: "Prosty język, krótkie zdania, konkretne przykłady",
      moderate: "Zrównoważony język, umiarkowana złożoność",
      complex: "Można używać abstrakcji, metafor, dłuższych wywodów"
    },
    en: {
      simple: "Simple language, short sentences, concrete examples",
      moderate: "Balanced language, moderate complexity",
      complex: "Can use abstractions, metaphors, longer explanations"
    }
  }
  
  return `
${header}: ${levelDesc[lang][profile.communicationLevel]}
${profile.metaphorUse ? (lang === "pl" ? "Użytkownik używa metafor — odpowiadaj podobnie" : "User uses metaphors — respond similarly") : ""}
`
}

// ============================================================================
// v954: EMOTION CONTEXT SANITY FILTER
// ============================================================================

export interface EmotionSanityFilter {
  isPositiveEmotion: boolean
  allowReveal: boolean
  enforcedVoiceStyle: VoiceStyleType | null
  phaseOverride: "VALIDATION" | null
  reason: string | null
}

const POSITIVE_EMOTION_LABELS = [
  "joy", "happiness", "excitement", "calm", "relief", "hope", "gratitude", "love",
  "radość", "szczęście", "podekscytowanie", "spokój", "ulga", "nadzieja", "wdzięczność", "miłość",
  "hopeful", "calm", "excited"
]

// ============================================================================
// v955: EXPLORATIVE OPENER CORRECTION
// ============================================================================

const EXPLORATIVE_OPENER_PATTERNS = [
  // Polish patterns
  /jaki temat.*poru/i,
  /o czym.*porozmawiamy/i,
  /o czym.*pogadamy/i,
  /czy.*możemy.*wrócić/i,
  /chciał(a)?bym.*porozmawiać/i,
  /może.*dzisiaj/i,
  /od czego.*zacząć/i,
  /co.*dziś/i,
  /nad czym.*popracujemy/i,
  /masz.*pomysł.*temat/i,
  /zaproponuj.*temat/i,
  /nie wiem.*zacząć/i,
  /co.*omówić/i,
  /jakiś.*temat/i,
  // English patterns
  /what.*topic.*today/i,
  /what.*talk.*about/i,
  /can we.*return.*to/i,
  /i.*want.*discuss/i,
  /where.*start/i,
  /any.*suggestions/i,
  /what.*should.*work.*on/i,
  /propose.*topic/i,
]

export interface ExplorativeOpenerResult {
  isExplorativeOpener: boolean
  detectedPattern: string | null
  bypassEmotionSanityFilter: boolean
  suggestedSessionNeed: "UNDERSTAND" | "VENT" | null
  suggestedResponsePurpose: "INVITE_RESPONSE" | null
  topicSuggestions: string[]
}

export function detectExplorativeOpener(
  userText: string,
  sessionHistory: { role: string; text: string }[],
  userProfile?: { dominantThemes?: string[]; recurringTopics?: string[] } | null,
  lang: "pl" | "en" = "pl"
): ExplorativeOpenerResult {
  const lowerText = userText.toLowerCase()
  
  // Check for explorative opener patterns
  let detectedPattern: string | null = null
  for (const pattern of EXPLORATIVE_OPENER_PATTERNS) {
    if (pattern.test(lowerText)) {
      detectedPattern = pattern.source
      break
    }
  }
  
  if (!detectedPattern) {
    return {
      isExplorativeOpener: false,
      detectedPattern: null,
      bypassEmotionSanityFilter: false,
      suggestedSessionNeed: null,
      suggestedResponsePurpose: null,
      topicSuggestions: []
    }
  }
  
  // Build topic suggestions based on session history and user profile
  const topicSuggestions = buildTopicSuggestions(sessionHistory, userProfile, lang)
  
  return {
    isExplorativeOpener: true,
    detectedPattern,
    bypassEmotionSanityFilter: true, // v955: Don't apply emotion sanity filter
    suggestedSessionNeed: "UNDERSTAND",
    suggestedResponsePurpose: "INVITE_RESPONSE",
    topicSuggestions
  }
}

function buildTopicSuggestions(
  sessionHistory: { role: string; text: string }[],
  userProfile?: { dominantThemes?: string[]; recurringTopics?: string[] } | null,
  lang: "pl" | "en" = "pl"
): string[] {
  const suggestions: string[] = []
  
  // Extract themes from recent session history
  const recentUserMessages = sessionHistory
    .filter(t => t.role === "user")
    .slice(-10)
    .map(t => t.text.toLowerCase())
  
  // Theme detection from history
  const themeKeywords: Record<string, string[]> = {
    "relationships": ["relacja", "partner", "związek", "rodzina", "przyjaciel", "relationship", "partner", "family"],
    "work": ["praca", "szef", "kariera", "zespół", "work", "boss", "career", "job"],
    "emotions": ["czuję", "emocje", "uczucia", "smutek", "złość", "feel", "emotion", "sad", "angry"],
    "self_esteem": ["pewność siebie", "wartość", "jestem", "self-worth", "confidence", "myself"],
    "anxiety": ["lęk", "strach", "niepokój", "martwię", "anxiety", "fear", "worry"],
    "boundaries": ["granice", "odmówić", "powiedzieć nie", "boundaries", "say no"],
    "past": ["przeszłość", "dzieciństwo", "wspomnienia", "past", "childhood", "memories"],
  }
  
  const detectedThemes: string[] = []
  for (const [theme, keywords] of Object.entries(themeKeywords)) {
    if (recentUserMessages.some(msg => keywords.some(kw => msg.includes(kw)))) {
      detectedThemes.push(theme)
    }
  }
  
  // Add themes from user profile
  if (userProfile?.dominantThemes) {
    for (const theme of userProfile.dominantThemes.slice(0, 2)) {
      if (!detectedThemes.includes(theme)) {
        detectedThemes.push(theme)
      }
    }
  }
  
  // Convert to suggestions
  const themeSuggestions: Record<string, { pl: string; en: string }> = {
    "relationships": { pl: "Twoje relacje i jak się w nich czujesz", en: "Your relationships and how you feel in them" },
    "work": { pl: "Sytuacja w pracy i jej wpływ na Ciebie", en: "Your work situation and its impact on you" },
    "emotions": { pl: "Emocje, które ostatnio przeżywasz", en: "Emotions you've been experiencing lately" },
    "self_esteem": { pl: "Jak postrzegasz siebie i swoją wartość", en: "How you perceive yourself and your worth" },
    "anxiety": { pl: "Obawy i lęki, z którymi się mierzysz", en: "Fears and anxieties you're facing" },
    "boundaries": { pl: "Twoje granice i trudności z ich stawianiem", en: "Your boundaries and difficulties setting them" },
    "past": { pl: "Tematy z przeszłości, które wciąż rezonują", en: "Past topics that still resonate" },
  }
  
  for (const theme of detectedThemes.slice(0, 3)) {
    const suggestion = themeSuggestions[theme]
    if (suggestion) {
      suggestions.push(lang === "pl" ? suggestion.pl : suggestion.en)
    }
  }
  
  // If no themes detected, provide generic suggestions
  if (suggestions.length === 0) {
    if (lang === "pl") {
      suggestions.push(
        "Co ostatnio zajmuje Twoje myśli",
        "Jak się czujesz w tym momencie życia",
        "Czy jest coś, co chciałbyś lepiej zrozumieć"
      )
    } else {
      suggestions.push(
        "What's been on your mind lately",
        "How you're feeling at this point in life",
        "Is there something you'd like to understand better"
      )
    }
  }
  
  return suggestions.slice(0, 3)
}

export function formatExplorativeOpenerForPrompt(
  result: ExplorativeOpenerResult,
  lang: "pl" | "en"
): string | null {
  if (!result.isExplorativeOpener) return null
  
  const lines: string[] = []
  
  if (lang === "pl") {
    lines.push("◆ WYKRYTO ZAPROSZENIE DO EKSPLORACJI (v955)")
    lines.push("Użytkownik prosi o propozycję tematu rozmowy.")
    lines.push("")
    lines.push("INSTRUKCJA:")
    lines.push("- Odpowiedz aktywnie i z pomysłem, NIE defensywnie")
    lines.push("- Zaproponuj 2-3 możliwe kierunki rozmowy")
    lines.push("- Bądź ciekawy i otwarty, nie walidujący")
    lines.push("- NIE stosuj stylu 'affirming' — użyj 'curious' lub 'inviting'")
    lines.push("")
    lines.push("SUGEROWANE TEMATY DO ZAPROPONOWANIA:")
    for (const topic of result.topicSuggestions) {
      lines.push(`  • ${topic}`)
    }
    lines.push("")
    lines.push("PRZYKŁAD ODPOWIEDZI:")
    lines.push("'Mam kilka pomysłów, nad czym moglibyśmy popracować. Możemy porozmawiać o [temat 1], albo jeśli wolisz — o [temat 2]. Co Ci bardziej rezonuje?'")
  } else {
    lines.push("◆ EXPLORATIVE OPENER DETECTED (v955)")
    lines.push("User is inviting exploration and topic suggestions.")
    lines.push("")
    lines.push("INSTRUCTION:")
    lines.push("- Respond actively and with ideas, NOT defensively")
    lines.push("- Propose 2-3 possible conversation directions")
    lines.push("- Be curious and open, not just validating")
    lines.push("- DON'T use 'affirming' style — use 'curious' or 'inviting'")
    lines.push("")
    lines.push("SUGGESTED TOPICS TO PROPOSE:")
    for (const topic of result.topicSuggestions) {
      lines.push(`  • ${topic}`)
    }
    lines.push("")
    lines.push("EXAMPLE RESPONSE:")
    lines.push("'I have a few ideas for what we could work on. We could talk about [topic 1], or if you prefer — about [topic 2]. What resonates more with you?'")
  }
  
  return lines.join("\n")
}

// v958: Enhanced EmotionSanityFilter with AdaptiveTherapyMode support
// P0 FIX: No longer blocks REVEAL/REFLECT — allows "curious" exploration of positive states
export function applyEmotionSanityFilter(
  emotionalLabel: string | undefined,
  userText: string,
  currentStructureStage: ConversationStructureStage | undefined,
  lang: "pl" | "en",
  adaptiveMode?: { bypassConditions?: { positiveEmotion?: boolean } }
): EmotionSanityFilter {
  // Check if emotional label indicates positive emotion
  const isPositiveByLabel = emotionalLabel 
    ? POSITIVE_EMOTION_LABELS.some(p => emotionalLabel.toLowerCase().includes(p.toLowerCase()))
    : false
  
  // Also check text for positive indicators
  const positiveTextPatterns = [
    /jestem szczęśliw|jestem zadowolon|cieszę się|jest mi dobrze/i,
    /i'm happy|i feel good|i'm excited|things are going well/i,
    /super|świetnie|fantastycznie|cudownie|great|wonderful|amazing/i
  ]
  const isPositiveByText = positiveTextPatterns.some(p => p.test(userText))
  
  const isPositiveEmotion = isPositiveByLabel || isPositiveByText
  
  // v958: Check if adaptive mode allows positive emotion exploration
  const allowPositiveExploration = adaptiveMode?.bypassConditions?.positiveEmotion ?? true
  
  if (isPositiveEmotion) {
    const isInRevealOrReflect = 
      currentStructureStage === ConversationStructureStage.REVEAL ||
      currentStructureStage === ConversationStructureStage.REFLECT
    
    // v958: Instead of blocking, switch to curious exploration mode
    if (allowPositiveExploration) {
      console.log(`[v958] Positive emotion detected — using curious exploration instead of blocking`)
      return {
        isPositiveEmotion: true,
        allowReveal: true,  // v958: No longer blocks REVEAL
        enforcedVoiceStyle: isInRevealOrReflect ? "curious" : "affirming", // v958: curious for deep stages
        phaseOverride: null, // v958: No phase override — let conversation flow naturally
        reason: lang === "pl"
          ? "Pozytywne emocje — eksploruj z ciekawością co za nimi stoi"
          : "Positive emotions — explore with curiosity what's behind them"
      }
    }
    
    // Legacy behavior (only if explicitly disabled)
    if (isInRevealOrReflect) {
      console.log(`[v954] Positive emotion detected in REVEAL/REFLECT stage — legacy blocking mode`)
    }
    
    return {
      isPositiveEmotion: true,
      allowReveal: false,
      enforcedVoiceStyle: "affirming",
      phaseOverride: "VALIDATION",
      reason: lang === "pl"
        ? "Wykryto pozytywne emocje — waliduj i celebruj zamiast pogłębiać"
        : "Positive emotions detected — validate and celebrate instead of deepening"
    }
  }
  
  return {
    isPositiveEmotion: false,
    allowReveal: true,
    enforcedVoiceStyle: null,
    phaseOverride: null,
    reason: null
  }
}

export function formatEmotionSanityForPrompt(
  filter: EmotionSanityFilter,
  lang: "pl" | "en"
): string | null {
  if (!filter.isPositiveEmotion) return null
  
  const header = lang === "pl" ? "FILTR EMOCJI (v954)" : "EMOTION FILTER (v954)"
  
  return `
⚡ ${header}
${filter.reason}
Styl: ${filter.enforcedVoiceStyle?.toUpperCase()}
NIE używaj: "to może być trudne", "rozumiem że to skomplikowane", "jakie to wywołuje uczucia"
UŻYWAJ: afirmacji, celebracji, wzmacniania pozytywnych doświadczeń
`
}

// ============================================================================
// v956: LOW DEPTH INSIGHT FALLBACK
// ============================================================================

// ============================================================================
// v962: CHANGE INTENT DETECTION
// ============================================================================

export type ChangeIntent = 
  | "explicit_change"     // "chcę to zmienić", "mam dość"
  | "ambivalent_change"   // "zastanawiam się czy można inaczej"
  | "resolved_change"     // "już się nie złoszczę", "przestałem reagować"
  | "contemplating"       // Rozważanie zmiany
  | "resistant"           // Opór przed zmianą
  | "action_oriented"     // Gotowy do działania

export interface ChangeIntentResult {
  intent: ChangeIntent | null
  confidence: number
  markers: string[]
}

const CHANGE_INTENT_RULES: Array<{ patterns: RegExp[]; intent: ChangeIntent; weight: number }> = [
  // Polish patterns
  { patterns: [/chcę to zmienić/i, /mam dość/i, /muszę coś z tym zrobić/i, /tak dalej nie może być/i], intent: "explicit_change", weight: 0.9 },
  { patterns: [/zastanawiam się czy można inaczej/i, /może powinienem/i, /a gdybym/i, /nie wiem czy/i], intent: "ambivalent_change", weight: 0.7 },
  { patterns: [/już się nie złoszczę/i, /przestałem reagować/i, /nauczyłem się/i, /udało mi się/i], intent: "resolved_change", weight: 0.85 },
  { patterns: [/myślę o tym żeby/i, /rozważam/i, /planuję/i], intent: "contemplating", weight: 0.75 },
  { patterns: [/nie chcę zmieniać/i, /po co/i, /nie ma sensu próbować/i, /i tak się nie uda/i], intent: "resistant", weight: 0.8 },
  { patterns: [/zaczynam od jutra/i, /już podjąłem decyzję/i, /działam/i, /robię pierwszy krok/i], intent: "action_oriented", weight: 0.9 },
  // English patterns
  { patterns: [/i want to change/i, /i've had enough/i, /need to do something/i, /can't go on like this/i], intent: "explicit_change", weight: 0.9 },
  { patterns: [/wondering if/i, /maybe i should/i, /what if i/i], intent: "ambivalent_change", weight: 0.7 },
  { patterns: [/i don't get angry anymore/i, /i stopped reacting/i, /i learned to/i, /i managed to/i], intent: "resolved_change", weight: 0.85 },
  { patterns: [/i'm thinking about/i, /considering/i, /planning to/i], intent: "contemplating", weight: 0.75 },
  { patterns: [/don't want to change/i, /what's the point/i, /no point trying/i, /won't work anyway/i], intent: "resistant", weight: 0.8 },
  { patterns: [/starting tomorrow/i, /i've decided/i, /taking action/i, /first step/i], intent: "action_oriented", weight: 0.9 },
]

/**
 * v962: Detect change intent in user text
 * Returns intent type, confidence, and matched markers
 */
export function detectChangeIntent(userText: string): ChangeIntentResult {
  const text = userText.toLowerCase()
  const matchedMarkers: string[] = []
  let bestMatch: { intent: ChangeIntent; weight: number } | null = null
  
  for (const rule of CHANGE_INTENT_RULES) {
    for (const pattern of rule.patterns) {
      const match = text.match(pattern)
      if (match) {
        matchedMarkers.push(match[0])
        if (!bestMatch || rule.weight > bestMatch.weight) {
          bestMatch = { intent: rule.intent, weight: rule.weight }
        }
      }
    }
  }
  
  if (bestMatch) {
    console.log(`[v962] ChangeIntent detected: ${bestMatch.intent}, confidence: ${bestMatch.weight}, markers: [${matchedMarkers.join(", ")}]`)
  }
  
  return {
    intent: bestMatch?.intent || null,
    confidence: bestMatch?.weight || 0,
    markers: matchedMarkers
  }
}

// v958: Extended fallback types with neutral_engagement and positive_exploration
export interface LowDepthFallbackResult {
  isLowDepth: boolean
  insightDepth: number
  shouldSkipResolutionPlan: boolean
  fallbackResponse: string | null
  fallbackType: 
    | "gentle_prompt" 
    | "clarifying_question" 
    | "depth_invitation" 
    | "confusion_support" 
    | "greeting_welcome" 
    | "neutral_engagement"      // v958: P1 — for neutral inputs like "hmm", "nie wiem"
    | "positive_exploration"    // v958: P0 — for exploring positive states
    | null
  reason: string | null
}

const LOW_DEPTH_FALLBACK_RESPONSES = {
  pl: {
    gentle_prompt: [
      "Dzięki za to. Czy chcesz powiedzieć coś więcej?",
      "Rozumiem. Czy jest coś, co chciałbyś rozwinąć?",
      "Słyszę Cię. Co jeszcze przychodzi Ci do głowy?"
    ],
    clarifying_question: [
      "Zatrzymajmy się na chwilę przy tym. Co dokładnie czujesz?",
      "To ciekawe. Możesz powiedzieć więcej o tym, co masz na myśli?",
      "Chciałbym lepiej zrozumieć. Co za tym stoi?"
    ],
    depth_invitation: [
      "Czy chcesz wejść w to głębiej?",
      "Możemy to bardziej poeksplorować, jeśli chcesz.",
      "Wydaje się, że jest tu coś więcej. Chcesz o tym porozmawiać?"
    ],
    // v957: Special responses for confusion/uncertainty patterns
    confusion_support: [
      "To naturalne, że trudno to uchwycić. Możemy zacząć od tego, co najpierw przychodzi Ci do głowy.",
      "Nie musisz wiedzieć od czego zacząć. Powiedz to, co teraz jest najbliżej.",
      "To normalne, że niektóre rzeczy trudno opisać. Zaczynamy od tego, co jest.",
      "Możemy iść powoli. Co pierwszy przychodzi Ci na myśł, gdy myślisz o tym problemie?"
    ],
    // v957: Welcome responses for greetings
    greeting_welcome: [
      "Cześć! Miło Cię widzieć. O czym chciałbyś dziś porozmawiać?",
      "Hej! Dobrze, że jesteś. Co Cię tu dziś sprowadza?",
      "Witaj! Jak mogę Ci dziś pomóc?",
      "Cześć! Jestem tu dla Ciebie. Co jest dziś na Twojej głowie?"
    ],
    // v958: P1 — Neutral engagement for minimal inputs like "hmm", "nie wiem", "trudno powiedzieć"
    neutral_engagement: [
      "Rozumiem. Zostańmy przy tym — co się teraz dzieje?",
      "Okej. Nie ma pośpiechu. Co przychodzi Ci do głowy?",
      "To w porządku. Możemy po prostu być tu razem. Co czujesz?",
      "Hmm, tak. A gdybyś miał powiedzieć jedną rzecz o tym, co to by było?"
    ],
    // v958: P0 — Curious exploration of positive states
    positive_exploration: [
      "To świetnie! Co Twoim zdaniem do tego doprowadziło?",
      "Cieszę się. Co było w tym dla Ciebie najważniejsze?",
      "Super! Chcesz mi powiedzieć więcej o tym, co za tym stoi?",
      "To brzmi dobrze. Co sprawiło, że tak się czujesz?"
    ]
  },
  en: {
    gentle_prompt: [
      "Thanks for that. Would you like to say more?",
      "I hear you. Is there anything you'd like to expand on?",
      "I understand. What else comes to mind?"
    ],
    clarifying_question: [
      "Let's pause on that for a moment. What exactly are you feeling?",
      "That's interesting. Can you tell me more about what you mean?",
      "I'd like to understand better. What's behind that?"
    ],
    depth_invitation: [
      "Would you like to go deeper into that?",
      "We can explore this more if you'd like.",
      "It seems like there's more here. Would you like to talk about it?"
    ],
    // v957: Special responses for confusion/uncertainty patterns
    confusion_support: [
      "It's natural that it's hard to capture. We can start with whatever comes to mind first.",
      "You don't need to know where to start. Just say what feels closest right now.",
      "It's normal that some things are hard to describe. We start from where you are.",
      "We can go slowly. What's the first thing that comes to mind when you think about this?"
    ],
    // v957: Welcome responses for greetings
    greeting_welcome: [
      "Hi! Good to see you. What would you like to talk about today?",
      "Hey! Glad you're here. What brings you here today?",
      "Welcome! How can I help you today?",
      "Hi! I'm here for you. What's on your mind today?"
    ],
    // v958: P1 — Neutral engagement for minimal inputs like "hmm", "I don't know"
    neutral_engagement: [
      "I understand. Let's stay with this — what's happening right now?",
      "Okay. No rush. What comes to mind?",
      "That's okay. We can just be here together. What are you feeling?",
      "Hmm, yes. If you had to say one thing about this, what would it be?"
    ],
    // v958: P0 — Curious exploration of positive states
    positive_exploration: [
      "That's great! What do you think led to this?",
      "I'm glad. What was most important for you in this?",
      "Wonderful! Would you like to tell me more about what's behind it?",
      "That sounds good. What made you feel this way?"
    ]
  }
}

// Patterns for "meta" or "shallow" utterances that should get fallback treatment
// v957: Extended with confusion/uncertainty patterns for better coverage
const SHALLOW_UTTERANCE_PATTERNS = [
  // Questions directed at AI
  /a ty jak się czujesz/i,
  /jak się masz/i,
  /co u ciebie/i,
  /and you.*how.*feel/i,
  /how are you/i,
  
  // Requests for suggestions without depth
  /co polecasz/i,
  /co sugerujesz/i,
  /what do you suggest/i,
  /what do you recommend/i,
  
  // Simple/shallow requests
  /porozmawiajmy o czymś prostym/i,
  /let's talk about something simple/i,
  /nic specjalnego/i,
  /nothing special/i,
  
  // Deflection to AI
  /a co ty na to/i,
  /what do you think/i,
  /jak myślisz/i,
  
  // Very short acknowledgments
  /^ok$/i,
  /^dobrze$/i,
  /^rozumiem$/i,
  /^mhm$/i,
  /^tak$/i,
  /^no$/i,
  
  // v957: Confusion/uncertainty patterns — user doesn't know where to start
  /nie wiem.*od czego zacząć/i,
  /nie wiem.*jak.*opisać/i,
  /nie wiem.*jak.*powiedzieć/i,
  /trudno mi.*opisać/i,
  /trudno.*uchwycić/i,
  /ciężko mi.*zacząć/i,
  /don't know where to start/i,
  /don't know how to describe/i,
  /hard to put.*words/i,
  /difficult to explain/i,
  /i don't know.*how to say/i,
  
  // v957: Meta-statements about the problem itself
  /mam.*problem.*ale/i,
  /jest.*coś.*ale/i,
  /chciał(a|e)?bym.*porozmawiać.*ale/i,
  /i have.*problem.*but/i,
  /there's.*something.*but/i,
  /i want to talk.*but/i
]

export function detectLowDepthInsight(
  userText: string,
  insightDepth: number | undefined,
  sessionIntent: string | undefined,
  currentTurn: number,
  lang: "pl" | "en"
): LowDepthFallbackResult {
  // Default depth to 1 if not provided
  const depth = insightDepth ?? 1
  
  // Check if this is a shallow utterance pattern
  const isShallowUtterance = SHALLOW_UTTERANCE_PATTERNS.some(p => p.test(userText.trim()))
  
  // Check if depth is 1 and it's NOT a deep transformation session
  const isLowDepth = depth <= 1 || isShallowUtterance
  const isDeepSession = sessionIntent === "DEEP_TRANSFORMATION" || sessionIntent === "PROCESS_INSIGHT"
  
  // If low depth but in deep session, don't apply fallback
  if (isLowDepth && isDeepSession) {
    return {
      isLowDepth: true,
      insightDepth: depth,
      shouldSkipResolutionPlan: false,
      fallbackResponse: null,
      fallbackType: null,
      reason: lang === "pl" 
        ? "Niska głębokość, ale sesja głęboka — kontynuuj normalnie"
        : "Low depth but deep session — continue normally"
    }
  }
  
  // If not low depth, don't apply fallback
  if (!isLowDepth) {
    return {
      isLowDepth: false,
      insightDepth: depth,
      shouldSkipResolutionPlan: false,
      fallbackResponse: null,
      fallbackType: null,
      reason: null
    }
  }
  
  // v957: Detect confusion/uncertainty patterns specifically
  const CONFUSION_PATTERNS = [
    /nie wiem.*od czego zacząć/i,
    /nie wiem.*jak.*opisać/i,
    /nie wiem.*jak.*powiedzieć/i,
    /trudno mi.*opisać/i,
    /trudno.*uchwycić/i,
    /ciężko mi.*zacząć/i,
    /don't know where to start/i,
    /don't know how to describe/i,
    /hard to put.*words/i,
    /difficult to explain/i,
    /i don't know.*how to say/i,
    // v957: Simple emotional statements that need gentle engagement
    /^jestem smutny$/i,
    /^jestem smutna$/i,
    /^jest mi smutno$/i,
    /^jest mi źle$/i,
    /^źle się czuję$/i,
    /^i'm sad$/i,
    /^i feel sad$/i,
    /^i feel bad$/i
  ]
  const isConfusionPattern = CONFUSION_PATTERNS.some(p => p.test(userText.trim()))
  
  // v958: P1 — Detect neutral/minimal inputs that need gentle engagement
  const NEUTRAL_INPUT_PATTERNS = [
    /^hmm+$/i,
    /^mhm+$/i,
    /^no$/i,                      // Polish "well..."
    /^no\.{0,3}$/i,
    /^nie wiem$/i,
    /^trudno powiedzieć$/i,
    /^ciężko powiedzieć$/i,
    /^może$/i,
    /^chyba$/i,
    /^i don't know$/i,
    /^hard to say$/i,
    /^maybe$/i,
    /^perhaps$/i,
    /^I guess$/i,
    /^not sure$/i,
    /^nie jestem pewien$/i,
    /^nie jestem pewna$/i
  ]
  const isNeutralInput = NEUTRAL_INPUT_PATTERNS.some(p => p.test(userText.trim()))
  
  // v958: P0 — Detect positive emotion patterns for curious exploration
  const POSITIVE_EMOTION_PATTERNS = [
    /dobrze się czuję/i,
    /czuję się dobrze/i,
    /jest mi dobrze/i,
    /jestem szczęśliw/i,
    /jestem zadowolon/i,
    /cieszę się/i,
    /świetnie/i,
    /super/i,
    /fantastycznie/i,
    /i feel good/i,
    /i'm happy/i,
    /i'm doing well/i,
    /i'm great/i,
    /things are good/i,
    /feeling good/i
  ]
  const isPositiveEmotion = POSITIVE_EMOTION_PATTERNS.some(p => p.test(userText.trim()))
  
  // v957: Detect very short greetings/inputs that need gentle engagement
  const isVeryShortInput = userText.trim().length < 15
  const SHORT_GREETING_PATTERNS = [
    /^hej$/i,
    /^cześć$/i,
    /^siema$/i,
    /^hi$/i,
    /^hey$/i,
    /^hello$/i,
    /^witaj$/i,
    /^dzień dobry$/i
  ]
  const isShortGreeting = SHORT_GREETING_PATTERNS.some(p => p.test(userText.trim()))
  
  // Select fallback type based on context (v958: expanded with new types)
  let fallbackType: LowDepthFallbackResult["fallbackType"]
  
  if (isPositiveEmotion) {
    // v958: P0 — For positive emotions, use curious exploration
    fallbackType = "positive_exploration"
    console.log(`[v958] detectLowDepthInsight: Positive emotion detected — using positive_exploration`)
  } else if (isNeutralInput) {
    // v958: P1 — For neutral/minimal inputs, use gentle engagement
    fallbackType = "neutral_engagement"
    console.log(`[v958] detectLowDepthInsight: Neutral input detected — using neutral_engagement`)
  } else if (isConfusionPattern) {
    // v957: For "don't know where to start" or simple emotional statements, use supportive response
    fallbackType = "confusion_support"
    console.log(`[v957] detectLowDepthInsight: Confusion/emotion pattern detected — using confusion_support`)
  } else if (isShortGreeting) {
    // v957: For greetings, use welcome response to open conversation
    fallbackType = "greeting_welcome"
    console.log(`[v957] detectLowDepthInsight: Short greeting detected — using greeting_welcome`)
  } else if (isShallowUtterance) {
    // For meta-questions or deflections, use gentle prompt
    fallbackType = "gentle_prompt"
  } else if (currentTurn <= 2) {
    // Early in conversation, use depth invitation
    fallbackType = "depth_invitation"
  } else if (isVeryShortInput) {
    // v957: Very short inputs need gentle continuation
    fallbackType = "gentle_prompt"
    console.log(`[v957] detectLowDepthInsight: Very short input (${userText.trim().length} chars) — using gentle_prompt`)
  } else {
    // Otherwise, use clarifying question
    fallbackType = "clarifying_question"
  }
  
  // Select random response from the appropriate category
  const responses = LOW_DEPTH_FALLBACK_RESPONSES[lang][fallbackType]
  const fallbackResponse = responses[Math.floor(Math.random() * responses.length)]
  
  return {
    isLowDepth: true,
    insightDepth: depth,
    shouldSkipResolutionPlan: true,
    fallbackResponse,
    fallbackType,
    reason: lang === "pl"
      ? `Głębokość ${depth} — użyj łagodnej odpowiedzi zamiast ResolutionPlan`
      : `Depth ${depth} — use gentle response instead of ResolutionPlan`
  }
}

export function formatLowDepthFallbackForPrompt(
  result: LowDepthFallbackResult,
  lang: "pl" | "en"
): string | null {
  if (!result.isLowDepth || !result.shouldSkipResolutionPlan) return null
  
  const header = lang === "pl" ? "FALLBACK NISKIEJ GŁĘBOKOŚCI (v956)" : "LOW DEPTH FALLBACK (v956)"
  
  const instructions = lang === "pl" ? `
◆ ${header}
Wykryto powierzchowną wypowiedź (głębokość: ${result.insightDepth}).

INSTRUKCJA:
- NIE generuj refleksji ani głębokich pytań
- NIE uruchamiaj ResolutionPlan
- Odpowiedz łagodnie i kontekstowo
- Zostaw przestrzeń na pogłębienie przez użytkownika

SUGEROWANA ODPOWIEDŹ (dostosuj do kontekstu):
"${result.fallbackResponse}"

DOPUSZCZALNE ALTERNATYWY:
- Krótkie potwierdzenie + otwarte zaproszenie
- Delikatne pytanie o więcej kontekstu
- Walidacja + cisza (bez pytań)
` : `
◆ ${header}
Shallow utterance detected (depth: ${result.insightDepth}).

INSTRUCTION:
- DON'T generate reflections or deep questions
- DON'T trigger ResolutionPlan
- Respond gently and contextually
- Leave space for user to deepen if they want

SUGGESTED RESPONSE (adapt to context):
"${result.fallbackResponse}"

ACCEPTABLE ALTERNATIVES:
- Brief acknowledgment + open invitation
- Gentle question for more context
- Validation + silence (no questions)
`
  
  return instructions
}

// ============================================================================
// MASTER EXPORT: Combine all patches into single integration function
// ============================================================================

export interface TransformationContext {
  // v942
  cilReasoning: CILReasoningContext | null
  cilReasoningPrompt: string
  
  // v943
  resistance: ResistanceContext
  resistancePrompt: string | null
  
  // v944
  readinessAdaptation: ReadinessAdaptation
  
  // v945
  unresolvedThreads: UnresolvedThreadsContext
  unresolvedThreadsPrompt: string | null
  
  // v946
  latentEmotionMap: LatentEmotionMap
  
  // v947
  dynamicFramework: string
  
  // v948
  sessionTrends: SessionTrend | null
  
  // v950
  jointSession: JointSessionState
  jointSessionPrompt: string
  
  // v952
  narrativeAnalysis: NarrativeAnalysis
  
  // v953
  adaptiveIQ: AdaptiveIQProfile
  adaptiveIQPrompt: string
  
  // v954
  emotionSanityFilter: EmotionSanityFilter
  emotionSanityPrompt: string | null
  
  // v955
  explorativeOpener: ExplorativeOpenerResult
  explorativeOpenerPrompt: string | null
  
  // v956
  lowDepthFallback: LowDepthFallbackResult
  lowDepthFallbackPrompt: string | null
  
  // v961-v965: Behavioral layers
  behavioralLayers: {
    emotionalPattern: import("./narrative-engine").EmotionalPatternResult
    changeIntent: ChangeIntentResult
    attachmentStyle: import("./os-core").AttachmentStyleResult
    dissociationLevel: import("./flow-control-utils").DissociationAssessment
    languageStructure: LanguageStructureAnalysis // v965
  }
}

export function buildTransformationContext(params: {
  cil: ConversationIntelligenceLayer | undefined
  signals: GptSignals
  userText: string
  recentTurns: Array<{ role: string; text: string }>
  unresolvedThreads: string[] | undefined
  expressedEmotions: string[]
  bodyLinks: string[]
  sessionGoal: SessionGoal | undefined
  currentTurn: number
  insights: Array<{ type: string; content?: string }>
  sessionSummaries?: Array<any>
  structureStage: ConversationStructureStage | undefined
  lang: "pl" | "en"
}): TransformationContext {
  const {
    cil, signals, userText, recentTurns, unresolvedThreads,
    expressedEmotions, bodyLinks, sessionGoal, currentTurn,
    insights, sessionSummaries, structureStage, lang
  } = params
  
  // v942
  const cilReasoning = buildCILReasoningContext(cil, lang)
  const cilReasoningPrompt = formatCILReasoningForPrompt(cilReasoning, lang)
  
  // v943
  const resistance = detectResistanceMarkers(userText, recentTurns, lang)
  const resistancePrompt = formatResistanceContextForPrompt(resistance, lang)
  
  // v944
  const readinessAdaptation = adaptStyleToReadiness(
    signals.readiness_for_change || "medium",
    cil?.voiceStyle
  )
  
  // v945
  const unresolvedThreadsCtx = buildUnresolvedThreadsContext(unresolvedThreads, currentTurn, lang)
  const unresolvedThreadsPrompt = formatUnresolvedThreadsForPrompt(unresolvedThreadsCtx, lang)
  
  // v946
  const latentEmotionMap = buildLatentEmotionMap(expressedEmotions, userText, bodyLinks, lang)
  
  // v947
  const dynamicFramework = selectDynamicFramework(sessionGoal, cil?.userCognitiveStage, lang)
  
  // v948
  const sessionTrends = sessionSummaries && sessionSummaries.length >= 2
    ? analyzeSessionTrends(sessionSummaries)
    : null
  
  // v950
  const isJoint = detectJointSessionMarkers(userText)
  const jointSession: JointSessionState = {
    isJointSession: isJoint,
    participants: [],
    currentSpeaker: null,
    relationshipDynamic: "neutral",
    sharedThemes: [],
    conflictPoints: []
  }
  const jointSessionPrompt = buildJointSessionPrompt(jointSession, lang)
  
  // v952
  const narrativeAnalysis = analyzeDeepNarrative(recentTurns, insights, lang)
  
  // v953
  const adaptiveIQ = detectUserCommunicationStyle(recentTurns)
  const adaptiveIQPrompt = formatAdaptiveIQForPrompt(adaptiveIQ, lang)
  
  // v955: Check for explorative opener BEFORE emotion sanity filter
  const explorativeOpener = detectExplorativeOpener(userText, recentTurns, null, lang)
  const explorativeOpenerPrompt = formatExplorativeOpenerForPrompt(explorativeOpener, lang)
  
  // v954: Apply emotion sanity filter ONLY if not explorative opener
  let emotionSanityFilter: EmotionSanityFilter
  let emotionSanityPrompt: string | null
  
  if (explorativeOpener.bypassEmotionSanityFilter) {
    // v955: Bypass emotion sanity filter for explorative openers
    emotionSanityFilter = {
      isPositiveEmotion: false,
      allowReveal: true,
      enforcedVoiceStyle: null,
      phaseOverride: null,
      reason: "v955: Explorative opener detected — emotion sanity filter bypassed"
    }
    emotionSanityPrompt = null
    console.log(`[v955] Explorative opener detected — bypassing emotion sanity filter`)
  } else {
    emotionSanityFilter = applyEmotionSanityFilter(
      signals.emotional_label,
      userText,
      structureStage,
      lang
    )
    emotionSanityPrompt = formatEmotionSanityForPrompt(emotionSanityFilter, lang)
  }
  
  // v956: Low depth insight fallback — prevent conversation blocks
  const insightDepth = insights.length > 0 ? (insights[0] as any).depth : 1
  const lowDepthFallback = detectLowDepthInsight(
    userText,
    insightDepth,
    cil?.intent,
    currentTurn,
    lang
  )
  const lowDepthFallbackPrompt = formatLowDepthFallbackForPrompt(lowDepthFallback, lang)
  
  if (lowDepthFallback.shouldSkipResolutionPlan) {
    console.log(`[v956] Low depth fallback active: depth=${lowDepthFallback.insightDepth}, type=${lowDepthFallback.fallbackType}`)
  }
  
  return {
    cilReasoning,
    cilReasoningPrompt,
    resistance,
    resistancePrompt,
    readinessAdaptation,
    unresolvedThreads: unresolvedThreadsCtx,
    unresolvedThreadsPrompt,
    latentEmotionMap,
    dynamicFramework,
    sessionTrends,
    jointSession,
    jointSessionPrompt,
    narrativeAnalysis,
    adaptiveIQ,
    adaptiveIQPrompt,
    emotionSanityFilter,
    emotionSanityPrompt,
    explorativeOpener,
    explorativeOpenerPrompt,
    lowDepthFallback,
    lowDepthFallbackPrompt,
    
    // v961-v965: Behavioral layers detection
    behavioralLayers: {
      emotionalPattern: detectEmotionalPattern(userText),
      changeIntent: detectChangeIntent(userText),
      attachmentStyle: detectAttachmentStyle(userText),
      dissociationLevel: estimateDissociationLevel(userText),
      languageStructure: analyzeLanguageStructure(userText) // v965
    }
  }
}

// Get combined prompt text for all v942-v957 layers
// v957: Added null safety for ctx parameter
export function getTransformationPromptLayers(ctx: TransformationContext | null | undefined): string[] {
  // v957: Return empty array if ctx is null/undefined — prevents crash
  if (!ctx) {
    console.log(`[v957] getTransformationPromptLayers: ctx is null/undefined — returning empty layers`)
    return []
  }
  
  const layers: string[] = []
  
  if (ctx.cilReasoningPrompt) layers.push(ctx.cilReasoningPrompt)
  if (ctx.resistancePrompt) layers.push(ctx.resistancePrompt)
  if (ctx.unresolvedThreadsPrompt) layers.push(ctx.unresolvedThreadsPrompt)
  if (ctx.dynamicFramework) layers.push(ctx.dynamicFramework)
  if (ctx.jointSessionPrompt) layers.push(ctx.jointSessionPrompt)
  if (ctx.adaptiveIQPrompt) layers.push(ctx.adaptiveIQPrompt)
  if (ctx.emotionSanityPrompt) layers.push(ctx.emotionSanityPrompt)
  if (ctx.explorativeOpenerPrompt) layers.push(ctx.explorativeOpenerPrompt) // v955
  if (ctx.lowDepthFallbackPrompt) layers.push(ctx.lowDepthFallbackPrompt) // v956
  
  return layers
}
