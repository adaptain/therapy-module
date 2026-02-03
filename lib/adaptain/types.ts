// UserState model storing all user state data
export interface BiometricSignals {
  hr: number | null // heart rate
  hrv: number | null // heart rate variability
  breath_rate: number | null
}

export type SessionStage = "regulation" | "recognition" | "mirror" | "integration" | "closure"

export type InterventionCategory = "regulation" | "validation" | "defense-awareness" | "integration" | "micro-action"

export type DominantPattern = "avoidance" | "control" | "collapse" | "engagement"

export type TherapeuticFramework =
  | "cbt" // Cognitive Behavioral Therapy
  | "act" // Acceptance and Commitment Therapy
  | "somatic" // Somatic Experiencing
  | "polyvagal" // Polyvagal-informed regulation
  | "eft" // Emotion-Focused Therapy
  | "attachment" // Attachment Theory
  | "mi" // Motivational Interviewing
  | "parts" // Parts-based approach (IFS-inspired)
  | "mct" // Metacognitive Therapy

export type InterventionType =
  | "reflection"
  | "clarification"
  | "somatic-guidance"
  | "cognitive-reframe"
  | "values-inquiry"
  | "relational-mirroring"
  | "parts-dialogue"
  | "micro-experiment"

export type NervousSystemState = "regulated" | "sympathetic" | "dorsal"

export type CognitivePattern =
  | "catastrophizing"
  | "black-white"
  | "self-criticism"
  | "rumination"
  | "worry-loop"
  | "none"

export type RelationalPattern = "anxious-attachment" | "avoidant-attachment" | "protest" | "withdraw" | "none"

export type ReadinessForChange = "low" | "medium" | "high"

// ============================================================================
// v958: ADAPTIVE THERAPY MODE — Central configuration for conversation fluidity
// ============================================================================
export type AdaptiveTherapyModeType = "exploration" | "deepening" | "integration" | "support" | "celebration"

export type VoiceStyleType = "curious" | "validating" | "affirming" | "reflective"

export interface AdaptiveTherapyMode {
  mode: AdaptiveTherapyModeType
  allowedStyles: VoiceStyleType[]
  depthFlexibility: "strict" | "flexible" | "open"
  fallbackBehavior: "gentle_prompt" | "curious_invite" | "affirm_and_invite"
  bypassConditions: {
    lowDepthInsight: boolean      // Allow response at depth 1
    positiveEmotion: boolean      // Allow exploration of positive states
    noRevealMarkers: boolean      // Allow implicit reveal detection
    neutralInput: boolean         // Allow engagement with neutral statements
  }
}

// v958: Default adaptive mode for fluid conversations
export const DEFAULT_ADAPTIVE_MODE: AdaptiveTherapyMode = {
  mode: "exploration",
  allowedStyles: ["curious", "validating", "affirming", "reflective"],
  depthFlexibility: "flexible",
  fallbackBehavior: "curious_invite",
  bypassConditions: {
    lowDepthInsight: true,
    positiveEmotion: true,
    noRevealMarkers: true,
    neutralInput: true
  }
}

// v958: Create adaptive mode based on context
export function createAdaptiveMode(
  sessionIntent: string | undefined,
  emotionalIntensity: number,
  turnCount: number
): AdaptiveTherapyMode {
  // Deep sessions get stricter mode
  if (sessionIntent === "DEEP_TRANSFORMATION" || sessionIntent === "PROCESS_INSIGHT") {
    return {
      mode: "deepening",
      allowedStyles: ["curious", "reflective", "validating"],
      depthFlexibility: "flexible",
      fallbackBehavior: "gentle_prompt",
      bypassConditions: {
        lowDepthInsight: true,  // v958: Still allow soft responses
        positiveEmotion: true,  // v958: Allow positive exploration
        noRevealMarkers: true,
        neutralInput: true
      }
    }
  }
  
  // High emotional intensity needs support mode
  if (emotionalIntensity > 0.7) {
    return {
      mode: "support",
      allowedStyles: ["validating", "affirming", "curious"],
      depthFlexibility: "flexible",
      fallbackBehavior: "gentle_prompt",
      bypassConditions: {
        lowDepthInsight: true,
        positiveEmotion: true,
        noRevealMarkers: true,
        neutralInput: true
      }
    }
  }
  
  // Early turns get open exploration mode
  if (turnCount <= 3) {
    return {
      mode: "exploration",
      allowedStyles: ["curious", "validating", "affirming"],
      depthFlexibility: "open",
      fallbackBehavior: "curious_invite",
      bypassConditions: {
        lowDepthInsight: true,
        positiveEmotion: true,
        noRevealMarkers: true,
        neutralInput: true
      }
    }
  }
  
  return DEFAULT_ADAPTIVE_MODE
}

export interface ClinicalReasoning {
  dominant_emotional_state: string
  nervous_system_state: NervousSystemState
  cognitive_pattern: CognitivePattern
  relational_pattern: RelationalPattern
  readiness_for_change: ReadinessForChange
}

export interface InterventionRecord {
  framework: TherapeuticFramework
  intervention_type: InterventionType
  inferred_effectiveness: "positive" | "neutral" | "negative"
  timestamp: number
}

export interface UserState {
  language: "pl" | "en"
  emotional_state: "calm" | "anxious" | "shutdown" | "angry" | "focused"
  nervous_system: "regulated" | "dysregulated"
  readiness: number // 0-100
  trust_level: number // 0-1 (changed from 0-100 per spec)
  dominant_pattern: DominantPattern | null
  biometric_signals: BiometricSignals
  session_stage: SessionStage
  allowed_depth: number // 1-5
  // Internal tracking
  message_count: number
  last_message_sentiment: number // -1 to 1
  consecutive_calm_turns: number
  clinical_reasoning: ClinicalReasoning
  intervention_history: InterventionRecord[]
  last_intervention_type: InterventionType | null
  last_framework: TherapeuticFramework | null
  used_techniques_this_session: string[]
  rejected_techniques: string[]
  used_intervention_types_this_session: InterventionType[]
  emotional_momentum?: "down" | "neutral" | "up"
  user_intent_mode?: "stay" | "explore"
}

export interface EngineDecision {
  allowed_depth: number // 1-5
  intervention: InterventionCategory
  session_stage: SessionStage
  system_instruction: string
  response_style: "short" | "medium" | "elaborate"
  techniques: string[]
  warnings: string[]
  forbidden: string[]
  framework: TherapeuticFramework
  intervention_type: InterventionType
  clinical_reasoning: ClinicalReasoning
}

export type AdaptainModule = "therapy" | "relationship" | "sport" | "future-self"

export const DEFAULT_USER_STATE: UserState = {
  language: "pl",
  emotional_state: "calm",
  nervous_system: "regulated",
  readiness: 50,
  trust_level: 0.3, // 0-1 scale per spec
  dominant_pattern: null,
  biometric_signals: {
    hr: null,
    hrv: null,
    breath_rate: null,
  },
  session_stage: "regulation",
  allowed_depth: 1,
  message_count: 0,
  last_message_sentiment: 0,
  consecutive_calm_turns: 0,
  clinical_reasoning: {
    dominant_emotional_state: "neutral",
    nervous_system_state: "regulated",
    cognitive_pattern: "none",
    relational_pattern: "none",
    readiness_for_change: "medium",
  },
  intervention_history: [],
  last_intervention_type: null,
  last_framework: null,
  used_techniques_this_session: [],
  rejected_techniques: [],
  used_intervention_types_this_session: [],
  emotional_momentum: "neutral", // Default emotional momentum
  user_intent_mode: "neutral", // Default user intent mode
}

export interface ExtractedReportData {
  emotionalShiftMoment: string | null
  extractedInsight: string | null
  interventionOutcome: {
    technique: string
    accepted: boolean
  } | null
}

export interface FullReportData {
  summary_3_sentences: string
  start_state: {
    emotion: string
    intensity: number
    nervous_system: string
  }
  end_state: {
    emotion: string
    intensity: number
    nervous_system: string
  }
  top_factors: string[]
  key_insight: string | null
  maintaining_pattern: string | null
  need_or_value: string | null
  what_helped: string[]
  what_worsened: string[]
  next_24h_plan: string[]
  next_step_one: string | null
  risk_flags: string[]
}

export type SessionPhase = "opening" | "exploration" | "closing"

export type InsightLevel = "awareness" | "pattern_recognition" | "emotional_release" | "integration"

export const INSIGHT_LEVEL_META: Record<
  InsightLevel,
  {
    order: number
    label_pl: string
    label_en: string
    tooltip_pl: string
    tooltip_en: string
    card_header_pl: string
    card_header_en: string
    tone: "gentle" | "reflective" | "releasing" | "grounding"
  }
> = {
  awareness: {
    order: 1,
    label_pl: "Uświadomienie",
    label_en: "Awareness",
    tooltip_pl: "Zapisany moment",
    tooltip_en: "Saved moment",
    card_header_pl: "Nowe spojrzenie",
    card_header_en: "New perspective",
    tone: "gentle",
  },
  pattern_recognition: {
    order: 2,
    label_pl: "Rozpoznanie wzorca",
    label_en: "Pattern recognition",
    tooltip_pl: "Zapisany moment",
    tooltip_en: "Saved moment",
    card_header_pl: "Zauważony schemat",
    card_header_en: "Pattern noticed",
    tone: "reflective",
  },
  emotional_release: {
    order: 3,
    label_pl: "Uwolnienie",
    label_en: "Release",
    tooltip_pl: "Zapisany moment",
    tooltip_en: "Saved moment",
    card_header_pl: "Ulga i akceptacja",
    card_header_en: "Relief and acceptance",
    tone: "releasing",
  },
  integration: {
    order: 4,
    label_pl: "Integracja",
    label_en: "Integration",
    tooltip_pl: "Zapisany moment",
    tooltip_en: "Saved moment",
    card_header_pl: "Gotowość do zmiany",
    card_header_en: "Ready for change",
    tone: "grounding",
  },
}

export type SessionGoal =
  | "self_reflection"
  | "resolve_conflict"
  | "emotional_release"
  | "decision_support"
  | "build_awareness"

export type SessionProgressStage = "recognition" | "deepening" | "action" | "integration"

export interface SessionProgressMeta {
  goal: SessionGoal
  stage: SessionProgressStage
}

export interface DialogueMemory {
  lastAssistantQuestion: string | null
  lastUserTone: { label: "calm" | "tense" | "angry" | "sad" | "joy" | "neutral"; intensity: number } | null
  lastTopic: string | null
  openLoop: string | null
  lastAssistantOpener: "hear" | "sounds" | "other"
  sessionVector: "relief" | "clarity" | "action" | null
  osCoreSpineStage?: "problem" | "protective" | "costs" | "integration" | null
  osCoreLastMove?: "clarify" | "narrow" | "reflect_mechanism" | "decision_question" | "stabilize" | null
}

export interface SessionState {
  stage: SessionFlowStage
  progress: number // 0-100
  startedAt: Date
  completedAt: Date | null
  hasReachedIntegration: boolean
  keyInsight: string | null
  startingState: {
    emotional_state: UserState["emotional_state"]
    nervous_system: UserState["nervous_system"]
    readiness: number
  }
  endingState: {
    emotional_state: UserState["emotional_state"]
    nervous_system: UserState["nervous_system"]
    readiness: number
  } | null
  suggestedNextStep: string | null
  transcript: Array<{ role: "user" | "assistant"; content: string }>
  extractedReport: ExtractedReportData | null
  session_phase?: SessionPhase // Add session_phase for conversation phase awareness
  session_meta?: SessionProgressMeta
  dialogueMemory?: DialogueMemory
}

export interface GptDerivedSignals {
  emotional_stability: "stable" | "unstable"
  nervous_system: "regulated" | "dysregulated"
  insight_detected: boolean
  // Clinical reasoning from GPT
  clinical_reasoning?: {
    dominant_emotional_state: string
    nervous_system_state: NervousSystemState
    cognitive_pattern: CognitivePattern
    relational_pattern: RelationalPattern
    readiness_for_change: ReadinessForChange
  }
  // Inferred effectiveness of last intervention
  last_intervention_effective?: "positive" | "neutral" | "negative"
  technique_rejected?: boolean
  rejected_technique_name?: string
}

export type SessionFlowStage = "start" | "regulation" | "recognition" | "integration" | "closure" | "completed"

// Persistent SessionStage with more granular stages
export type PersistentSessionStage =
  | "opening"
  | "mapping"
  | "context"
  | "need"
  | "intervention"
  | "integration"
  | "closure"
  | "completed"

export type TurnRole = "user" | "assistant"

export interface SessionTurn {
  id: string
  role: TurnRole
  text: string
  ts: number
  lang: "pl" | "en"
  source: "text" | "stt"
  meta?: {
    audioSeconds?: number
  }
}

export interface GptSignals {
  emotional_label: "calm" | "anxious" | "sad" | "angry" | "numb" | "overwhelmed" | "hopeful" | "mixed"
  intensity_1_10: number
  stability: "stable" | "unstable"
  nervous_system: "regulated" | "dysregulated"
  primary_need: "rest" | "safety" | "clarity" | "support" | "belonging" | "control" | "meaning"
  dominant_pattern:
    | "rumination"
    | "avoidance"
    | "perfectionism"
    | "self_criticism"
    | "withdrawal"
    | "impulsivity"
    | "unknown"
  readiness_for_change: "low" | "medium" | "high"
  narrative_style?: "analytical" | "emotional" | "chaotic" | "minimal" | "reflective"
  // v935: Extended GptSignals for deeper therapeutic intelligence
  detected_insight_type?: "cognitive" | "emotional" | "somatic" | null
  detected_causal_links?: string[]
  cognitive_stage_suggestion?: "RECOGNIZE" | "DEEPEN" | "REVEAL" | "REFLECT" | "INTEGRATE" | "CLOSE" | null
  recommended_voice_style?: "validating" | "curious" | "reflective" | "confronting" | "reframing" | "affirming" | null
  session_goal_detected?: "venting" | "understanding" | "solving" | "support" | "integration" | null
  depth_recommendation?: number | null
}

export interface PersistentInterventionRecord {
  id: string
  name: string
  category: InterventionCategory
  accepted: "yes" | "no" | "partial"
  ts: number
}

export interface PersistentSessionState {
  sessionId: string
  startedAt: number
  completedAt?: number
  durationSeconds?: number
  stage: PersistentSessionStage
  turns: SessionTurn[]
  startSignals?: GptSignals
  endSignals?: GptSignals
  interventions: PersistentInterventionRecord[]
  keyInsight?: string
  nextStep?: string
  notes?: string
  report?: FullReportData
  reportVersion?: number
  reportGeneratedAt?: number
}

export interface UserProfile {
  userId: string
  preferredLang: "pl" | "en"
  style: "short" | "deep"
  avoidTechniques: string[]
  effectiveInterventions: string[]
  recurringThemes: string[]
  createdAt: number
  updatedAt: number
}

export interface StoredHistory {
  user: UserProfile
  sessions: PersistentSessionState[]
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  userId: "default",
  preferredLang: "pl",
  style: "short",
  avoidTechniques: [],
  effectiveInterventions: [],
  recurringThemes: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
}

export const DEFAULT_GPT_SIGNALS: GptSignals = {
  emotional_label: "calm",
  intensity_1_10: 3,
  stability: "stable",
  nervous_system: "regulated",
  primary_need: "support",
  dominant_pattern: "unknown",
  readiness_for_change: "medium",
  narrative_style: "reflective",
}

// OrchestratorState and related types are defined in orchestrator.ts

// InterventionMemory type for anti-repetition
export interface InterventionMemory {
  lastInterventions: string[] // last 3 intervention IDs
  avoidUntil: Record<string, number> // id -> timestamp when can be used again
}

// New types for immersive session mechanics
export interface AnchorQuestion {
  id: string
  type: "opening" | "mapping" | "closure"
  text_pl: string
  text_en: string
  required: boolean
}

export interface ChoiceFork {
  active: boolean
  options: {
    id: "body" | "concrete"
    text_pl: string
    text_en: string
  }[]
}

export interface ConsentGate {
  pending: boolean
  topic: string | null
  question_pl: string
  question_en: string
}

export interface NarrativeMirror {
  mirror_sentence: string // reflects user's exact words
  underlayer_hypothesis: string // need/value/pattern hypothesis
  user_phrase_quoted: string // the specific phrase we're mirroring
}

export interface OrchestratorOutput {
  nextStage: PersistentSessionStage
  shouldEnd: boolean
  nextAssistantInstruction: string
  selectedQuestion: { id: string; text: string; tags: string[] } | null
  microInstruction: string | null
  selectedIntervention: { id: string; name: string; category: string } | null
  interventionInstruction: string | null
  anchorQuestion: AnchorQuestion | null
  choiceFork: ChoiceFork | null
  consentGate: ConsentGate | null
  narrativeMirror: NarrativeMirror | null
  next_question: string | null // explicit next question to ask
  mirror_used: boolean
  consent_required: boolean
  fork_offered: boolean
}

export interface ExtendedChatApiResponse {
  assistant_text: string
  signals: GptSignals
  next_question: string | null
  mirror_used: boolean
  consent_required: boolean
  fork_offered: boolean
  suggested_intervention: { name: string; category: string } | null
  stop_condition: "continue" | "close" | "escalate"
  stage_suggestion: PersistentSessionStage
  // Legacy fields
  engineState?: UserState
  sessionState?: any
  decision?: any
}

// PredictivePatternsData type for cross-session analysis
export interface TriggerPattern {
  trigger: string
  confidence: number // 0-1
}

export interface PatternEntry {
  pattern: string
  confidence: number // 0-1
}

export interface NextSessionFocus {
  goal: string
  why_now: string
  first_question: string
}

export interface TherapistSummary {
  client_language: "pl" | "en"
  sessions_analyzed: number
  high_level_theme: string
  risk_flags: string[]
}

export interface PredictivePatternsData {
  readiness_trend: "improving" | "stable" | "worsening"
  top_triggers: TriggerPattern[]
  top_patterns: PatternEntry[]
  what_helps: string[]
  what_worsens: string[]
  early_warning_signals: string[]
  next_session_focus: NextSessionFocus
  seven_day_micro_plan: string[]
  therapist_summary: TherapistSummary
}

// SessionSummary, FullSession, and SessionMeta types for /history
export interface SessionMeta {
  title?: string
  folder?: string
  tags: string[]
}

export interface SessionSummary {
  id: string
  startedAt: number
  completedAt?: number
  durationSec?: number
  startSignals?: GptSignals
  endSignals?: GptSignals
  keyInsight?: string
  module: "therapy" | "relationship" | "sport" | "future-self"
  folder?: string
  tags: string[]
}

export interface FullSession extends SessionSummary {
  turns: SessionTurn[]
  report?: FullReportData
  interventions: PersistentInterventionRecord[]
  reportVersion?: number
  reportGeneratedAt?: number
}

// Default folders for organizing sessions
export const DEFAULT_FOLDERS = ["All", "Therapy", "Relacje", "Sen", "Praca"] as const
export type DefaultFolder = (typeof DEFAULT_FOLDERS)[number]

export interface TrajectoryMarker {
  turn: number
  type: "emotional_shift" | "clarity" | "regulation" | "resistance"
  description: string
  direction: "positive" | "negative" | "neutral"
}

export interface SessionTrajectory {
  emotional_shift_events: TrajectoryMarker[]
  clarity_markers: TrajectoryMarker[]
  regulation_markers: TrajectoryMarker[]
  resistance_or_avoidance_markers: TrajectoryMarker[]
}

export type LifeDomain =
  | "work_business"
  | "relationships"
  | "health_body"
  | "mental_balance"
  | "sport_performance"
  | "rest_recovery"
  | "life_direction"
  | null

// JournalEntry type for Dziennik feature
export interface JournalEntry {
  id: string
  userId: string
  createdAt: number
  updatedAt?: number
  title: string
  content: string
  source: "manual" | "voice_command" | "session_report"
  sessionId?: string
  domain?: LifeDomain
  tags?: string[]
}

// UserContinuityProfile interface for contact style preferences
/**
 * UserContinuityProfile - describes HOW a person prefers to be approached in conversation.
 * This is NOT memory of conversations, NOT therapy logic, NOT diagnosis.
 * This profile describes CONTACT STYLE, not content.
 *
 * BEHAVIORAL USE (to be implemented in engine):
 * - If prefers_stay_mode = true → default to presence, fewer questions
 * - If sensitivity_to_pressure = "high" → avoid rapid follow-ups
 * - If recovery_speed = "slow" → avoid optimistic tone jumps
 * - If exploration_style = "analytical" → allow meaning-oriented questions
 * - If exploration_style = "emotional" → prioritize emotional reflection
 */
export interface UserContinuityProfile {
  /** User prefers staying present vs exploring/understanding */
  prefers_stay_mode: boolean
  /** Typical emotional state when starting a conversation */
  typical_entry_state: "overwhelmed" | "neutral" | "curious"
  /** How sensitive user is to pressure and direct questions */
  sensitivity_to_pressure: "low" | "medium" | "high"
  /** How quickly user typically recovers from difficult emotions */
  recovery_speed: "slow" | "normal" | "fast"
  /** Preferred style of exploration: emotional, analytical, or mixed */
  exploration_style: "emotional" | "analytical" | "mixed"
  /** Timestamp when profile was created */
  createdAt: number
  /** Timestamp when profile was last updated */
  updatedAt: number
}

export const DEFAULT_CONTINUITY_PROFILE: UserContinuityProfile = {
  prefers_stay_mode: false,
  typical_entry_state: "neutral",
  sensitivity_to_pressure: "medium",
  recovery_speed: "normal",
  exploration_style: "mixed",
  createdAt: Date.now(),
  updatedAt: Date.now(),
}

// SessionMemorySummary for Session Memory Lite feature
/**
 * SessionMemorySummary - lightweight abstract summary of a therapy session.
 * Used ONLY to influence the START of the NEXT session.
 * NOT chat history, NOT transcripts, NOT memory of words.
 * Max 20 summaries stored.
 */
export interface SessionMemorySummary {
  timestamp: number
  dominant_emotion: "sad" | "calm" | "angry" | "mixed"
  main_theme: "relacje" | "praca" | "sens" | "trauma" | "codzienność"
  depth_reached: 1 | 2 | 3 | 4
  user_state_at_end: "lighter" | "same" | "heavier"
}

// Add BreakthroughEvent to exports at the end of the file
export type { BreakthroughEvent } from "./breakthrough"
