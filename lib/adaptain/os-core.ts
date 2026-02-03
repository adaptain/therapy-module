/**
 * Adaptain OS Core v0.1
 * Perception → Mechanism → Decision → Reflection
 * Word-as-Process Detection + LatentState + Routing
 */

// ============================================================================
// TYPES (Internal only — no API response changes)
// ============================================================================

export type OsCoreMode = "off" | "hint" | "full"

function parseBoolEnv(value: string | undefined): boolean | null {
  if (!value) return null
  const lower = value.toLowerCase().trim()
  if (["true", "1", "yes"].includes(lower)) return true
  if (["false", "0", "no"].includes(lower)) return false
  return null
}

export const OS_CORE_MODE: OsCoreMode =
  process.env.OS_CORE_MODE === "full"
    ? "full"
    : process.env.NODE_ENV === "production"
      ? "full"
      : (process.env.OS_CORE_MODE as OsCoreMode) || "hint"

const parsedOsEnforced = parseBoolEnv(process.env.OS_ENFORCED)
export const OS_ENFORCED: boolean = parsedOsEnforced !== null ? parsedOsEnforced : OS_CORE_MODE === "full"

export const isFullExecution = OS_CORE_MODE === "full" && OS_ENFORCED === true

// Kernel decision enforcement - returns true when OS should make terminal decisions
export function shouldKernelDecide(): boolean {
  return isFullExecution
}

export const OS_CORE_STATE = {
  mode: OS_CORE_MODE,
  enforced: OS_ENFORCED,
  version: "12.0.0",
  source: process.env.SOURCE_OF_TRUTH || "process.env + OS_CORE_MODE export",
}

console.log("[OS_MODE_PROBE]", {
  OS_CORE_MODE_env: process.env.OS_CORE_MODE ?? "(not set)",
  OS_ENFORCED_env: process.env.OS_ENFORCED ?? "(not set)",
  NEXT_PUBLIC_OS_CORE_MODE: process.env.NEXT_PUBLIC_OS_CORE_MODE ?? "(not set)",
  resolvedMode: OS_CORE_MODE,
  resolvedEnforced: OS_ENFORCED,
  isFullExecution,
  nodeEnv: process.env.NODE_ENV ?? "(not set)",
  parsedOsEnforced,
})

export type ConversationMode =
  | "THERAPEUTIC" // Default empathic exploration
  | "EXPLANATORY" // Psychoeducation mode
  | "SYSTEM_IDENTITY" // Meta-questions about the AI
  | "META_EVALUATION" // Session reflection
  | "DECISION_SUPPORT" // Structured decision-making
  | "DEEP_RESPONSE" // Deep insight processing - longer, more substantive responses
  | "ACTION_PLANNING" // Plans, timebox, scheduling
  | "SYSTEM" // Diagnostic commands
  | "GENERAL" // Facts, information, non-therapeutic

export interface StyleGovernor {
  mode: ConversationMode
  maxSentences: number
  allowMicroStep: boolean
  allowHypothesis: boolean
  toneOverride: "warm" | "neutral" | "grounding" | null
  enforcedOpenerStyle: "quote" | "reflection" | "question" | "none"
  blockedPhrases: string[]
}

// Feature IDs for Word-as-Process detection
export type FeatureId = "F1" | "F2" | "F3_passive" | "F3_active" | "F4" | "F5" | "F6" | "F7" | "F8"

export interface FeatureEvidence {
  featureId: FeatureId
  matchedText: string
  weight: number
  spanStart: number
  spanEnd: number
}

export interface ObservedFeatures {
  counts: Record<FeatureId, number>
  evidence: FeatureEvidence[]
  objectCandidates: string[] // concrete nouns/phrases for decision objects
  totalWeight: number
}

export interface LatentState {
  certainty: number // 0-1
  agency: number // 0-1 (low = passive, high = active)
  control: number // 0-1
  avoidance: number // 0-1
  conflict: number // 0-1 (ambivalence)
  readiness: number // 0-1
  cognitiveLoad: number // 0-1
  socialThreat: number // 0-1
  affectOpenness: number // 0-1
  evidence: FeatureEvidence[]
  confidence: number // 0-1 overall confidence
}

export type RegulatoryFunction =
  | "delay_decision"
  | "tension_damping"
  | "assert_control"
  | "seek_contact"
  | "self_protection"
  | "avoid_commitment"
  | "none"

export type SpineStage = "problem" | "protective" | "costs" | "integration"

export type NextBestMove = "clarify" | "narrow" | "reflect_mechanism" | "decision_question" | "stabilize"

export interface DecisionPoint {
  detected: boolean
  objectCandidates: string[]
  confidence: number
}

export interface RoutingDecision {
  move: NextBestMove
  reason: string
  regulatoryFunction: RegulatoryFunction
  decisionPoint: DecisionPoint
}

export interface OsCoreContext {
  features: ObservedFeatures
  latentState: LatentState
  spineStage: SpineStage
  routing: RoutingDecision
  fallbackUsed: boolean
  conversationMode: ConversationMode
  styleGovernor: StyleGovernor
}

// Extended DialogueMemory fields (internal only)
export interface OsCoreMemoryFields {
  sv?: LatentState | null
  lastRouting?: RoutingDecision | null
  lastSpineStage?: SpineStage | null
  lastDeepFrame?: string | null
}

// --- v631-pre: Extended Context Fields for Mode->Style/Depth/Tone routing ---
export type StylePreset = "directive" | "factual" | "reflective" | "technical"
export type DepthPreset = "structured" | "concise" | "deep" | "diagnostic"
export type TonePreset = "goal_oriented" | "informative" | "empathic" | "neutral"
export type InsightFocus = "emotional_causal" | "behavioral_sequence" | "informational" | "technical" | "balanced"

export interface OsCoreContextExtended extends OsCoreContext {
  style?: StylePreset
  depth?: DepthPreset
  tone?: TonePreset
  insightDepthTarget?: number
  insightFocus?: InsightFocus
}

// ============================================================================
// FEATURE MARKERS (Polish v1)
// ============================================================================

const MARKERS_PL: Record<FeatureId, string[]> = {
  // F1: Hedging / uncertainty markers
  F1: [
    "chyba",
    "raczej",
    "może",
    "jakby",
    "w sumie",
    "trochę",
    "poniekąd",
    "mniej więcej",
    "w zasadzie",
    "pewnie",
    "nie wiem",
    "wydaje mi się",
  ],

  // F2: Rationalization / control language
  F2: [
    "logicznie",
    "racjonalnie",
    "obiektywnie",
    "analizując",
    "teoretycznie",
    "z perspektywy",
    "technicznie",
    "praktycznie",
    "sensownie",
    "rozsądnie",
  ],

  // F3 passive: Agency - passive voice / external locus
  F3_passive: [
    "to się stało",
    "tak wyszło",
    "zrobiło się",
    "musiałem",
    "musiałam",
    "nie dało się",
    "nie mam wpływu",
    "tak jest",
    "nie mogę",
    "nie da się",
    "trzeba było",
    "zostałem",
    "zostałam",
    "przydarzyło",
    "stało się",
  ],

  // F3 active: Agency - active voice / internal locus
  F3_active: [
    "zrobię",
    "zrobiłem",
    "zrobiłam",
    "wybieram",
    "decyduję",
    "postanawiam",
    "kończę",
    "zmieniam",
    "wezmę",
    "podejmę",
    "zdecyduję",
    "zacznę",
    "spróbuję",
  ],

  // F4: Abstract / vague language
  F4: [
    "ogólnie",
    "zawsze",
    "wszystko",
    "w życiu",
    "jakoś",
    "temat",
    "tak po prostu",
    "generalnie",
    "zwykle",
    "normalnie",
    "po prostu",
    "w ogóle",
  ],

  // F5: Ambivalence / decision markers
  F5: [
    "z jednej strony",
    "z drugiej strony",
    "nie wiem czy",
    "ale jednocześnie",
    "chciałbym ale",
    "chciałabym ale",
    "boję się ale",
    "wahać się",
    "niezdecydowany",
    "niezdecydowana",
    "dylemat",
    "rozdarcie",
    "albo albo",
    "lub",
    "czy może",
  ],

  // F6: Fragmentation / arousal proxies (detected via regex)
  F6: [], // Handled separately via regex patterns

  // F7: Social evaluation / shame
  F7: [
    "co pomyślą",
    "ocena",
    "wstyd",
    "głupio",
    "nie chcę zawieść",
    "jak on zareaguje",
    "jak ona zareaguje",
    "co powiedzą",
    "wstydzę się",
    "zawstydzony",
    "zawstydzona",
    "żenujące",
    "krępujące",
    "ośmieszę się",
  ],

  // F8: Persistence / pattern markers
  F8: [
    "znowu",
    "kolejny raz",
    "za każdym razem",
    "od dawna",
    "ostatnio ciągle",
    "zawsze tak",
    "powtarza się",
    "jak zwykle",
    "po raz kolejny",
    "nieustannie",
    "stale",
    "wciąż",
  ],
}

// F6 regex patterns for fragmentation/arousal
const F6_PATTERNS = [
  /!{2,}/g, // Multiple exclamation marks
  /\.{3,}/g, // Ellipsis or more dots
  /\?{2,}/g, // Multiple question marks
  /[A-ZĄĆĘŁŃÓŚŹŻ]{3,}/g, // ALL CAPS sequences (Polish)
  /\b(i\s+){2,}i\b/gi, // Repeated conjunctions "i i i"
  /\b(ale\s+){2,}ale\b/gi, // Repeated "ale ale ale"
]

// ============================================================================
// OS_CORE_MODE FLAG
// ============================================================================

export function getOsCoreMode(): OsCoreMode {
  return OS_CORE_MODE
}

// ============================================================================
// ============================================================================

const SYSTEM_IDENTITY_MARKERS_PL = [
  "kim jesteś",
  "co jesteś",
  "jesteś botem",
  "jesteś ai",
  "jesteś sztuczną",
  "czy jesteś człowiekiem",
  "jak działasz",
  "kto cię stworzył",
  "adaptain",
  "co to jest adaptain",
  "jaki jest twój cel",
  "po co tu jesteś",
]

const SYSTEM_IDENTITY_MARKERS_EN = [
  "who are you",
  "what are you",
  "are you a bot",
  "are you ai",
  "are you artificial",
  "are you human",
  "how do you work",
  "who created you",
  "what is adaptain",
  "what's your purpose",
  "why are you here",
]

const META_EVALUATION_MARKERS_PL = [
  "jak ci idzie",
  "jak oceniasz",
  "co myślisz o naszej rozmowie",
  "czy to działa",
  "podsumuj sesję",
  "co zauważyłeś",
  "co wyniosłeś",
  "jak poszło",
]

const META_EVALUATION_MARKERS_EN = [
  "how are you doing",
  "how do you rate",
  "what do you think about our conversation",
  "is this working",
  "summarize the session",
  "what did you notice",
  "how did it go",
]

const DECISION_SUPPORT_MARKERS_PL = [
  "pomóż mi zdecydować",
  "nie wiem co wybrać",
  "co byś wybrał",
  "jaką decyzję",
  "za i przeciw",
  "plusy i minusy",
  "co jest lepsze",
  "którą opcję",
]

const DECISION_SUPPORT_MARKERS_EN = [
  "help me decide",
  "don't know what to choose",
  "what would you choose",
  "what decision",
  "pros and cons",
  "what's better",
  "which option",
]

const EXPLANATORY_MARKERS_PL = [
  "wyjaśnij mi",
  "co to znaczy",
  "dlaczego tak się dzieje",
  "jak to działa",
  "powiedz więcej o",
  "edukuj mnie",
  "naucz mnie",
  "co to jest",
  // New patterns for definition/explanation detection
  "czym jest",
  "co to",
  "wytłumacz",
  "opisz",
  "co znaczy",
  "definicja",
  "na czym polega",
  "jak działa",
  "skąd się bierze",
  "mechanizm",
]

const EXPLANATORY_MARKERS_EN = [
  "explain to me",
  "what does it mean",
  "why does this happen",
  "how does it work",
  "tell me more about",
  "educate me",
  "teach me",
  "what is",
  // New patterns
  "define",
  "describe",
  "mechanism",
  "how does",
  "where does",
]

export function detectConversationMode(userMessage: string, language: "pl" | "en"): ConversationMode {
  const text = userMessage.toLowerCase()

  const systemMarkers = language === "pl" ? SYSTEM_IDENTITY_MARKERS_PL : SYSTEM_IDENTITY_MARKERS_EN
  const metaMarkers = language === "pl" ? META_EVALUATION_MARKERS_PL : META_EVALUATION_MARKERS_EN
  const decisionMarkers = language === "pl" ? DECISION_SUPPORT_MARKERS_PL : DECISION_SUPPORT_MARKERS_EN
  const explanatoryMarkers = language === "pl" ? EXPLANATORY_MARKERS_PL : EXPLANATORY_MARKERS_EN

  // Priority order: SYSTEM_IDENTITY > META_EVALUATION > DECISION_SUPPORT > EXPLANATORY > THERAPEUTIC
  if (systemMarkers.some((m) => text.includes(m))) {
    return "SYSTEM_IDENTITY"
  }
  if (metaMarkers.some((m) => text.includes(m))) {
    return "META_EVALUATION"
  }
  if (decisionMarkers.some((m) => text.includes(m))) {
    return "DECISION_SUPPORT"
  }
  if (explanatoryMarkers.some((m) => text.includes(m))) {
    return "EXPLANATORY"
  }

  return "THERAPEUTIC"
}

// ============================================================================
// PHASE C: WORD-AS-PROCESS DETECTION (Perception)
// ============================================================================

export function detectWordAsProcess(text: string, language: "pl" | "en"): ObservedFeatures {
  const features: ObservedFeatures = {
    counts: {
      F1: 0,
      F2: 0,
      F3_passive: 0,
      F3_active: 0,
      F4: 0,
      F5: 0,
      F6: 0,
      F7: 0,
      F8: 0,
    },
    evidence: [],
    objectCandidates: [],
    totalWeight: 0,
  }

  if (!text || language !== "pl") {
    // v1: Polish only; return empty features for English
    return features
  }

  const lowerText = text.toLowerCase()

  // Detect F1-F5, F7-F8 markers
  const featureIds: FeatureId[] = ["F1", "F2", "F3_passive", "F3_active", "F4", "F5", "F7", "F8"]

  for (const fid of featureIds) {
    const markers = MARKERS_PL[fid]
    for (const marker of markers) {
      const markerLower = marker.toLowerCase()
      let idx = lowerText.indexOf(markerLower)
      while (idx !== -1) {
        features.counts[fid]++
        features.evidence.push({
          featureId: fid,
          matchedText: marker,
          weight: getFeatureWeight(fid),
          spanStart: idx,
          spanEnd: idx + marker.length,
        })
        idx = lowerText.indexOf(markerLower, idx + 1)
      }
    }
  }

  // Detect F6 via regex patterns
  for (const pattern of F6_PATTERNS) {
    const matches = text.match(pattern)
    if (matches) {
      for (const match of matches) {
        features.counts.F6++
        const idx = text.indexOf(match)
        features.evidence.push({
          featureId: "F6",
          matchedText: match,
          weight: getFeatureWeight("F6"),
          spanStart: idx,
          spanEnd: idx + match.length,
        })
      }
    }
  }

  // Simple object candidate extraction (concrete nouns after decision markers)
  if (features.counts.F5 > 0) {
    const decisionPhrases = ["czy", "albo", "lub", "między"]
    for (const phrase of decisionPhrases) {
      const phraseIdx = lowerText.indexOf(phrase)
      if (phraseIdx !== -1) {
        // Extract next 2-4 words as potential object
        const afterPhrase = text.slice(phraseIdx + phrase.length).trim()
        const words = afterPhrase.split(/\s+/).slice(0, 4).join(" ")
        if (words.length > 2 && !features.objectCandidates.includes(words)) {
          features.objectCandidates.push(words)
        }
      }
    }
  }

  // Calculate total weight
  features.totalWeight = features.evidence.reduce((sum, e) => sum + e.weight, 0)

  return features
}

function getFeatureWeight(fid: FeatureId): number {
  const weights: Record<FeatureId, number> = {
    F1: 0.5, // Hedging - moderate
    F2: 0.7, // Rationalization - higher
    F3_passive: 0.6, // Passive agency
    F3_active: 0.4, // Active agency (positive)
    F4: 0.5, // Abstract
    F5: 1.0, // Ambivalence - high (decision marker)
    F6: 0.8, // Fragmentation - high
    F7: 0.7, // Social threat
    F8: 0.6, // Persistence
  }
  return weights[fid] || 0.5
}

// ============================================================================
// PHASE D: MECHANISM MAPPING (LatentState + Regulatory Function)
// ============================================================================

export function mapToLatentState(features: ObservedFeatures): LatentState {
  const { counts, evidence } = features
  const total = features.totalWeight || 1

  // Heuristic mappings (v1 - deterministic, no ML)
  const certainty = 1 - Math.min(1, counts.F1 * 0.15 + counts.F4 * 0.1)
  const agencyPassive = counts.F3_passive * 0.2
  const agencyActive = counts.F3_active * 0.2
  const agency = Math.max(0, Math.min(1, 0.5 + agencyActive - agencyPassive))
  const control = Math.min(1, counts.F2 * 0.2)
  const avoidance = Math.min(1, counts.F3_passive * 0.15 + counts.F1 * 0.1 + counts.F4 * 0.1)
  const conflict = Math.min(1, counts.F5 * 0.3)
  const readiness = Math.min(1, counts.F3_active * 0.25)
  const cognitiveLoad = Math.min(1, counts.F6 * 0.25 + counts.F4 * 0.1)
  const socialThreat = Math.min(1, counts.F7 * 0.25)
  const affectOpenness = Math.max(0, 1 - avoidance - control * 0.5)

  // Confidence based on evidence density
  const evidenceCount = evidence.length
  const confidence = Math.min(1, evidenceCount * 0.1)

  return {
    certainty,
    agency,
    control,
    avoidance,
    conflict,
    readiness,
    cognitiveLoad,
    socialThreat,
    affectOpenness,
    evidence,
    confidence,
  }
}

export function inferRegulatoryFunction(features: ObservedFeatures, latent: LatentState): RegulatoryFunction {
  const { counts } = features

  // Synergy rules (v1)

  // F2 high + F4 concrete low → assert_control / tension_damping
  if (counts.F2 >= 2 && counts.F4 < 2) {
    return latent.control > 0.5 ? "assert_control" : "tension_damping"
  }

  // F5 high + decision object present → delay_decision
  if (counts.F5 >= 1 && features.objectCandidates.length > 0) {
    return "delay_decision"
  }

  // F1 high + F3 passive high → avoid_commitment
  if (counts.F1 >= 2 && counts.F3_passive >= 1) {
    return "avoid_commitment"
  }

  // F8 high + F4 concrete low → self_protection
  if (counts.F8 >= 2 && counts.F4 < 2) {
    return "self_protection"
  }

  // F7 high → seek_contact
  if (counts.F7 >= 2) {
    return "seek_contact"
  }

  return "none"
}

// ============================================================================
// PHASE E: CONVERSATION SPINE + DECISION POINT
// ============================================================================

export function detectDecisionPoint(features: ObservedFeatures): DecisionPoint {
  const { counts, objectCandidates } = features

  // Decision point detected if F5 present AND (objects OR clear two-option language)
  const hasAmbivalence = counts.F5 >= 1
  const hasObjects = objectCandidates.length > 0

  const detected = hasAmbivalence && hasObjects
  const confidence = detected ? Math.min(1, counts.F5 * 0.3 + objectCandidates.length * 0.2) : 0

  return {
    detected,
    objectCandidates,
    confidence,
  }
}

export function computeConversationSpineStage(
  flowMode: "explore" | "deepen" | "integrate",
  latent: LatentState,
  features: ObservedFeatures,
  prevStage?: SpineStage | null,
): SpineStage {
  const { counts } = features

  // Start from previous stage or default to "problem"
  let stage: SpineStage = prevStage || "problem"

  // Rule: If pattern persists (F8) and avoidance high → move toward "protective"
  if (counts.F8 >= 2 && latent.avoidance > 0.4) {
    if (stage === "problem") stage = "protective"
  }

  // Rule: If decision.point_detected → bias toward "costs" then "integration"
  const decisionPoint = detectDecisionPoint(features)
  if (decisionPoint.detected) {
    if (stage === "problem" || stage === "protective") {
      stage = "costs"
    } else if (stage === "costs" && latent.readiness > 0.5) {
      stage = "integration"
    }
  }

  // Integrate with FlowState.mode
  if (flowMode === "integrate" && stage !== "integration") {
    // If FlowState says integrate, consider moving to integration if readiness allows
    if (latent.readiness > 0.4) {
      stage = "integration"
    }
  }

  return stage
}

// ============================================================================
// PHASE F: ROUTING (next_best_move)
// ============================================================================

import { getContinuityState } from "./session-memory"

export function decideNextBestMove(
  spineStage: SpineStage,
  latent: LatentState,
  features: ObservedFeatures,
  regulatoryFunction: RegulatoryFunction,
  sessionId?: string, // Optional sessionId for continuity check
): RoutingDecision {
  const decisionPoint = detectDecisionPoint(features)
  let move: NextBestMove = "narrow" // default
  let reason = "default_narrow"

  if (sessionId && getContinuityState(sessionId)) {
    console.log("[OS_CORE] Persistent continuity active — preventing early summary")
    // In continuity mode, prefer narrow/clarify over decision_question or reflect_mechanism
    move = "narrow"
    reason = "continuity_mode_active"
    return { move, reason, regulatoryFunction, decisionPoint }
  }

  // Rule 1: Safety red flags → stabilize
  if (latent.cognitiveLoad > 0.7 || features.counts.F6 >= 3) {
    move = "stabilize"
    reason = "high_cognitive_load_or_fragmentation"
    return { move, reason, regulatoryFunction, decisionPoint }
  }

  // Rule 2: Decision point + delay/avoid/damping/control → decision_question
  if (decisionPoint.detected) {
    const delayFunctions: RegulatoryFunction[] = [
      "delay_decision",
      "avoid_commitment",
      "tension_damping",
      "assert_control",
    ]
    if (delayFunctions.includes(regulatoryFunction)) {
      move = "decision_question"
      reason = "decision_point_with_delay_pattern"
      return { move, reason, regulatoryFunction, decisionPoint }
    }
  }

  // Rule 3: High avoidance + pattern stable → reflect_mechanism (or narrow if no object)
  if (latent.avoidance > 0.5 && features.counts.F8 >= 1) {
    if (features.objectCandidates.length > 0) {
      move = "reflect_mechanism"
      reason = "avoidance_with_pattern"
    } else {
      move = "narrow"
      reason = "avoidance_no_object"
    }
    return { move, reason, regulatoryFunction, decisionPoint }
  }

  // Rule 4: Low certainty + abstract high → clarify
  if (latent.certainty < 0.5 && features.counts.F4 >= 2) {
    move = "clarify"
    reason = "low_certainty_high_abstraction"
    return { move, reason, regulatoryFunction, decisionPoint }
  }

  // Default: narrow
  return { move, reason, regulatoryFunction, decisionPoint }
}

// ============================================================================
// ============================================================================

const BLOCKED_PHRASES_PL = [
  "jestem tu, żeby ci towarzyszyć",
  "jestem tutaj dla ciebie",
  "rozumiem, że to trudne",
  "słyszę, że",
  "widzę, że czujesz",
  "to brzmi trudne",
  "dziękuję za podzielenie się",
  "doceniam, że mi zaufałeś",
]

const BLOCKED_PHRASES_EN = [
  "i'm here for you",
  "i understand that's difficult",
  "i hear that",
  "i see that you feel",
  "that sounds hard",
  "thank you for sharing",
  "i appreciate you trusting me",
]

export function detectDeepResponseMode(
  baseMode: ConversationMode,
  insightDepth: number,
  latentState: LatentState,
): ConversationMode {
  // Override to DEEP_RESPONSE if conditions met
  if (insightDepth >= 4 || latentState.conflict > 0.7) {
    return "DEEP_RESPONSE"
  }
  return baseMode
}

export function getAdaptiveMaxSentences(insightDepth: number, baseMax: number): number {
  if (insightDepth >= 4) return 8
  if (insightDepth >= 3) return Math.max(baseMax, 6)
  return baseMax
}

export function buildStyleGovernor(
  mode: ConversationMode,
  latentState: LatentState,
  language: "pl" | "en",
  insightDepth?: number,
  conversationContinue?: boolean,
): StyleGovernor {
  const blockedPhrases = language === "pl" ? BLOCKED_PHRASES_PL : BLOCKED_PHRASES_EN

  if (conversationContinue) {
    return {
      mode: "THERAPEUTIC",
      maxSentences: 3,
      allowMicroStep: true,
      allowHypothesis: false,
      toneOverride: "warm",
      enforcedOpenerStyle: "quote",
      blockedPhrases,
    }
  }

  const effectiveMode = insightDepth !== undefined ? detectDeepResponseMode(mode, insightDepth, latentState) : mode

  switch (effectiveMode) {
    case "DEEP_RESPONSE":
      return {
        mode: effectiveMode,
        maxSentences: 8,
        allowMicroStep: true,
        allowHypothesis: true,
        toneOverride: "warm",
        enforcedOpenerStyle: "reflection",
        blockedPhrases,
      }

    case "SYSTEM_IDENTITY":
      return {
        mode: effectiveMode,
        maxSentences: 3,
        allowMicroStep: false,
        allowHypothesis: false,
        toneOverride: "neutral",
        enforcedOpenerStyle: "none",
        blockedPhrases,
      }

    case "META_EVALUATION":
      return {
        mode: effectiveMode,
        maxSentences: 5,
        allowMicroStep: false,
        allowHypothesis: false,
        toneOverride: "warm",
        enforcedOpenerStyle: "reflection",
        blockedPhrases,
      }

    case "DECISION_SUPPORT":
      return {
        mode: effectiveMode,
        maxSentences: 6,
        allowMicroStep: true,
        allowHypothesis: true,
        toneOverride: "neutral",
        enforcedOpenerStyle: "none",
        blockedPhrases,
      }

    case "EXPLANATORY":
      return {
        mode: effectiveMode,
        maxSentences: 5,
        allowMicroStep: false,
        allowHypothesis: false,
        toneOverride: "neutral",
        enforcedOpenerStyle: "none",
        blockedPhrases,
      }

    case "THERAPEUTIC":
    default:
      // Adaptive based on latent state
      const highLoad = latentState.cognitiveLoad > 0.6
      const highAvoidance = latentState.avoidance > 0.5
      const baseMax = highLoad ? 3 : 5
      const adaptedMax = insightDepth !== undefined ? getAdaptiveMaxSentences(insightDepth, baseMax) : baseMax

      return {
        mode: effectiveMode,
        maxSentences: adaptedMax,
        allowMicroStep: !highLoad || (insightDepth !== undefined && insightDepth >= 3),
        allowHypothesis: !highAvoidance || (insightDepth !== undefined && insightDepth >= 3),
        toneOverride: highLoad ? "grounding" : null,
        enforcedOpenerStyle: "quote",
        blockedPhrases,
      }
  }
}

// ============================================================================
// MAIN ENTRY POINT: runOsCore
// ============================================================================

export function runOsCore(
  userMessage: string,
  language: "pl" | "en",
  flowMode: "explore" | "deepen" | "integrate",
  prevSpineStage?: SpineStage | null,
): OsCoreContextExtended | null {
  const mode = getOsCoreMode()

  if (mode === "off") {
    return null
  }

  try {
    // Phase C: Perception
    const features = detectWordAsProcess(userMessage, language)

    // Phase D: Mechanism
    const latentState = mapToLatentState(features)
    const regulatoryFunction = inferRegulatoryFunction(features, latentState)

    // Phase E: Spine
    const spineStage = computeConversationSpineStage(flowMode, latentState, features, prevSpineStage)

    // Phase F: Routing
    const routing = decideNextBestMove(spineStage, latentState, features, regulatoryFunction)

    const conversationMode = detectConversationMode(userMessage, language)
    const styleGovernor = buildStyleGovernor(conversationMode, latentState, language)

    const context: OsCoreContextExtended = {
      features,
      latentState,
      spineStage,
      routing,
      fallbackUsed: false,
      conversationMode,
      styleGovernor,
    }

    // Apply mode-based defaults
    applyAllModeDefaults(context)

    return context
  } catch (error) {
    // Fallback safety: if anything fails, return null (fallback to pre-OS-core behavior)
    if (process.env.NODE_ENV === "development") {
      console.log("[OS_CORE] Exception, falling back:", (error as Error).message)
    }
    return null
  }
}

// ============================================================================
// HELPERS FOR PROMPT INJECTION
// ============================================================================

export function buildOsCorePromptHint(ctx: OsCoreContextExtended, language: "pl" | "en"): string {
  const { routing, spineStage, latentState, conversationMode, styleGovernor } = ctx
  const move = routing.move
  const regFunc = routing.regulatoryFunction
  const decisionDetected = routing.decisionPoint.detected
  const objects = routing.decisionPoint.objectCandidates.slice(0, 2).join(", ")

  // Build concise hint for HDRL planning prompt
  const lines: string[] = []

  if (language === "pl") {
    lines.push(`[OS Core] Etap rozmowy: ${spineStage}`)
    lines.push(`Sugerowany ruch: ${translateMove(move, "pl")}`)
    lines.push(`Tryb konwersacji: ${translateConversationMode(conversationMode, "pl")}`)
    if (regFunc !== "none") {
      lines.push(`Funkcja regulacyjna: ${translateRegFunc(regFunc, "pl")}`)
    }
    if (decisionDetected) {
      lines.push(`Punkt decyzyjny wykryty: TAK`)
      if (objects) lines.push(`Obiekty decyzji: ${objects}`)
    }
    if (latentState.cognitiveLoad > 0.6) {
      lines.push(`Uwaga: wysokie obciążenie poznawcze — krótka, stabilizująca odpowiedź`)
    }
    lines.push(`Max zdań: ${styleGovernor.maxSentences}`)
    if (styleGovernor.toneOverride) {
      lines.push(`Ton: ${styleGovernor.toneOverride}`)
    }
    if (styleGovernor.enforcedOpenerStyle !== "none") {
      lines.push(`Styl otwarcia: ${styleGovernor.enforcedOpenerStyle}`)
    }
  } else {
    lines.push(`[OS Core] Conversation stage: ${spineStage}`)
    lines.push(`Suggested move: ${move}`)
    lines.push(`Conversation mode: ${conversationMode}`)
    if (regFunc !== "none") {
      lines.push(`Regulatory function: ${regFunc}`)
    }
    if (decisionDetected) {
      lines.push(`Decision point detected: YES`)
      if (objects) lines.push(`Decision objects: ${objects}`)
    }
    if (latentState.cognitiveLoad > 0.6) {
      lines.push(`Note: high cognitive load — keep response short and stabilizing`)
    }
    lines.push(`Max sentences: ${styleGovernor.maxSentences}`)
    if (styleGovernor.toneOverride) {
      lines.push(`Tone: ${styleGovernor.toneOverride}`)
    }
    if (styleGovernor.enforcedOpenerStyle !== "none") {
      lines.push(`Opener style: ${styleGovernor.enforcedOpenerStyle}`)
    }
  }

  return lines.join("\n")
}

function translateMove(move: NextBestMove, lang: "pl" | "en"): string {
  if (lang === "en") return move
  const map: Record<NextBestMove, string> = {
    clarify: "wyjaśnij",
    narrow: "zawęź",
    reflect_mechanism: "odzwierciedl mechanizm",
    decision_question: "pytanie decyzyjne",
    stabilize: "stabilizuj",
  }
  return map[move] || move
}

function translateRegFunc(func: RegulatoryFunction, lang: "pl" | "en"): string {
  if (lang === "en") return func
  const map: Record<RegulatoryFunction, string> = {
    delay_decision: "odraczanie decyzji",
    tension_damping: "tłumienie napięcia",
    assert_control: "przejmowanie kontroli",
    seek_contact: "szukanie kontaktu",
    self_protection: "ochrona siebie",
    avoid_commitment: "unikanie zobowiązania",
    none: "brak",
  }
  return map[func] || func
}

function translateConversationMode(mode: ConversationMode, lang: "pl" | "en"): string {
  if (lang === "en") return mode
  const map: Record<ConversationMode, string> = {
    THERAPEUTIC: "terapeutyczny",
    EXPLANATORY: "wyjaśniający",
    SYSTEM_IDENTITY: "tożsamość systemu",
    META_EVALUATION: "meta-ewaluacja",
    DECISION_SUPPORT: "wsparcie decyzji",
    DEEP_RESPONSE: "głęboka odpowiedź",
    ACTION_PLANNING: "planowanie działań",
    SYSTEM: "systemowe",
    GENERAL: "ogólne",
  }
  return map[mode] ?? mode
}

// ============================================================================
// AUDIT LOG HELPER
// ============================================================================

export function getOsCoreAuditFields(ctx: OsCoreContextExtended | null): Record<string, unknown> {
  if (!ctx) {
    return {
      osCoreMode: getOsCoreMode(),
      osCoreActive: false,
      fallbackUsed: false,
    }
  }

  const topHits: string[] = []
  const counts = ctx.features.counts
  for (const [fid, count] of Object.entries(counts)) {
    if (count > 0) {
      topHits.push(`${fid}:${count}`)
    }
  }

  return {
    osCoreMode: getOsCoreMode(),
    osCoreActive: true,
    next_best_move: ctx.routing.move,
    spine_stage: ctx.spineStage,
    regulatory_function: ctx.routing.regulatoryFunction,
    decision_point_detected: ctx.routing.decisionPoint.detected,
    decision_objects: ctx.routing.decisionPoint.objectCandidates.slice(0, 3),
    top_feature_hits: topHits,
    latent_certainty: ctx.latentState.certainty.toFixed(2),
    latent_avoidance: ctx.latentState.avoidance.toFixed(2),
    latent_conflict: ctx.latentState.conflict.toFixed(2),
    latent_cognitive_load: ctx.latentState.cognitiveLoad.toFixed(2),
    fallbackUsed: ctx.fallbackUsed,
    conversation_mode: ctx.conversationMode,
    style_max_sentences: ctx.styleGovernor.maxSentences,
    style_tone_override: ctx.styleGovernor.toneOverride,
    style_opener_style: ctx.styleGovernor.enforcedOpenerStyle,
    style: ctx.style,
    depth: ctx.depth,
    tone: ctx.tone,
    insightDepthTarget: ctx.insightDepthTarget,
    insightFocus: ctx.insightFocus,
  }
}

// --- v631-pre: Mode -> Style/Depth/Tone Defaults ---
export function applyModeStyleDefaults(context: OsCoreContextExtended): void {
  const mode = context.conversationMode

  if (mode === "ACTION_PLANNING") {
    context.style ??= "directive"
    context.depth ??= "structured"
    context.tone ??= "goal_oriented"
  } else if (mode === "GENERAL") {
    context.style ??= "factual"
    context.depth ??= "concise"
    context.tone ??= "informative"
  } else if (mode === "THERAPEUTIC" || mode === "DEEP_RESPONSE") {
    context.style ??= "reflective"
    context.depth ??= "deep"
    context.tone ??= "empathic"
  } else if (mode === "SYSTEM") {
    context.style ??= "technical"
    context.depth ??= "diagnostic"
    context.tone ??= "neutral"
  } else if (mode === "EXPLANATORY") {
    context.style ??= "factual"
    context.depth ??= "structured"
    context.tone ??= "informative"
  } else {
    // Default fallback
    context.style ??= "reflective"
    context.depth ??= "deep"
    context.tone ??= "empathic"
  }
}

// --- v631-pre: Mode -> Insight Depth/Focus Defaults ---
export function applyModeInsightDefaults(context: OsCoreContextExtended): void {
  const mode = context.conversationMode

  if (mode === "THERAPEUTIC" || mode === "DEEP_RESPONSE") {
    context.insightDepthTarget ??= 5
    context.insightFocus ??= "emotional_causal"
    return
  }
  if (mode === "ACTION_PLANNING") {
    context.insightDepthTarget ??= 3
    context.insightFocus ??= "behavioral_sequence"
    return
  }
  if (mode === "GENERAL" || mode === "EXPLANATORY") {
    context.insightDepthTarget ??= 2
    context.insightFocus ??= "informational"
    return
  }
  if (mode === "SYSTEM") {
    context.insightDepthTarget ??= 1
    context.insightFocus ??= "technical"
    return
  }

  // fallback
  context.insightDepthTarget ??= 3
  context.insightFocus ??= "balanced"
}

// --- v631-pre: Combined mode defaults application ---
export function applyAllModeDefaults(context: OsCoreContextExtended): void {
  applyModeStyleDefaults(context)
  applyModeInsightDefaults(context)

  console.log("[OS_CORE_v631] Mode defaults applied:", {
    mode: context.conversationMode,
    style: context.style,
    depth: context.depth,
    tone: context.tone,
    insightDepthTarget: context.insightDepthTarget,
    insightFocus: context.insightFocus,
  })
}

// ============================================================================
// v963: ATTACHMENT STYLE DETECTION
// ============================================================================

export type AttachmentStyle = "secure" | "anxious" | "avoidant" | "disorganized"

export interface AttachmentStyleResult {
  style: AttachmentStyle | null
  confidence: number
  markers: string[]
}

const ATTACHMENT_STYLE_RULES: Array<{ patterns: RegExp[]; style: AttachmentStyle; weight: number }> = [
  // Anxious attachment (Polish)
  { patterns: [/boję się że mnie zostawi/i, /za bardzo się przywiązuję/i, /potrzebuję ciągłego zapewnienia/i, /czy mnie jeszcze kochasz/i], style: "anxious", weight: 0.85 },
  // Avoidant attachment (Polish)
  { patterns: [/nie potrzebuję nikogo/i, /wolę sam/i, /lepiej być samemu/i, /nie lubię zależeć od innych/i], style: "avoidant", weight: 0.85 },
  // Disorganized attachment (Polish)
  { patterns: [/nie wiem czy można ufać/i, /zawsze mnie zawiedli/i, /chcę bliskości ale się boję/i, /przyciągam i odpycham/i], style: "disorganized", weight: 0.9 },
  // Secure attachment (Polish)
  { patterns: [/mam wsparcie/i, /ufam bliskim/i, /mogę na nich liczyć/i, /czuję się bezpiecznie w relacji/i], style: "secure", weight: 0.8 },
  // Anxious attachment (English)
  { patterns: [/afraid they'll leave/i, /get too attached/i, /need constant reassurance/i, /do you still love me/i], style: "anxious", weight: 0.85 },
  // Avoidant attachment (English)
  { patterns: [/don't need anyone/i, /prefer being alone/i, /better off alone/i, /don't like depending on others/i], style: "avoidant", weight: 0.85 },
  // Disorganized attachment (English)
  { patterns: [/don't know if i can trust/i, /always let me down/i, /want closeness but scared/i, /push and pull/i], style: "disorganized", weight: 0.9 },
  // Secure attachment (English)
  { patterns: [/have support/i, /trust my loved ones/i, /can count on them/i, /feel safe in relationships/i], style: "secure", weight: 0.8 },
]

/**
 * v963: Detect attachment style from user text
 * Returns style type, confidence, and matched markers
 */
export function detectAttachmentStyle(userText: string): AttachmentStyleResult {
  const text = userText.toLowerCase()
  const matchedMarkers: string[] = []
  let bestMatch: { style: AttachmentStyle; weight: number } | null = null
  
  for (const rule of ATTACHMENT_STYLE_RULES) {
    for (const pattern of rule.patterns) {
      const match = text.match(pattern)
      if (match) {
        matchedMarkers.push(match[0])
        if (!bestMatch || rule.weight > bestMatch.weight) {
          bestMatch = { style: rule.style, weight: rule.weight }
        }
      }
    }
  }
  
  if (bestMatch) {
    console.log(`[v963] AttachmentStyle detected: ${bestMatch.style}, confidence: ${bestMatch.weight}, markers: [${matchedMarkers.join(", ")}]`)
  }
  
  return {
    style: bestMatch?.style || null,
    confidence: bestMatch?.weight || 0,
    markers: matchedMarkers
  }
}
