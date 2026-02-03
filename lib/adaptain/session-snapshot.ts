/**
 * SESSION SNAPSHOT — Contextual Contract for Single Session
 * ADAPTAIN OS vA-session-snapshot (v1)
 * 
 * Provides structured session state that is passed to LLM
 * to enforce contextual continuity and response constraints.
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SYSTEM COGNITIVE CONTRACT — MANDATORY (v0)
// HIGHEST PRIORITY — Executes BEFORE all other layers:
// - therapeutic flow
// - empathy rules
// - insight formation
// - response-policy heuristics
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const COGNITIVE_CONTRACT_VERSION = "1.0.0"

export const COGNITIVE_CONTRACT_PL = `
═══════════════════════════════════════════════════════════════
SYSTEM COGNITIVE CONTRACT — NAJWYŻSZY PRIORYTET
(Ten kontrakt ma wyższy priorytet niż styl terapeutyczny, reguły empatii, formowanie wglądu i polityka odpowiedzi)
═══════════════════════════════════════════════════════════════

ZASADY INTERPRETACJI POZNAWCZEJ (OBOWIĄZKOWE):

KROK 1 — FAKTY LITERALNE
- Identyfikuj TYLKO to, co użytkownik wprost stwierdził jako informację faktyczną.
- Używaj neutralnego, opisowego języka.
- NIE wnioskuj intencji, emocji, motywacji, znaczenia społecznego ani psychologii.
- Jeśli coś nie zostało wprost powiedziane, NIE MOŻE się tu pojawić.

KROK 2 — IMPLIKOWANE INTERPRETACJE (TYLKO WEWNĘTRZNIE)
- Wykrywaj interpretacje, stereotypy lub założenia, które NIE SĄ obecne w literalnych słowach użytkownika.
- Te interpretacje MUSZĄ być traktowane jako: "zewnętrzna projekcja, nie intencja użytkownika".
- Te interpretacje NIE MOGĄ pojawić się w odpowiedzi widocznej dla użytkownika.

KROK 3 — REGUŁA NEUTRALIZACJI (KRYTYCZNA)
JEŚLI użytkownik pyta:
- "Co powiedziałem?"
- "Co miałem na myśli?"
- "Jaka była moja pierwsza wiadomość?"
- lub jakiekolwiek przywołanie / wyjaśnienie / odniesienie do wcześniejszych słów

WTEDY system MUSI:
- Odpowiedzieć używając TYLKO Faktów Literalnych (KROK 1).
- Wyraźnie unikać ramowania emocjonalnego, społecznego, kulturowego lub psychologicznego.
- NIE przekierowywać na uczucia.
- NIE terapeutyzować.
- NIE zadawać pytań refleksyjnych ani eksploracyjnych.

ZACHOWANIA ZAKAZANE (ABSOLUTNIE):
- Moralizowanie
- Psychologizowanie
- Interpretowanie intencji
- Przypisywanie znaczenia społecznego
- Przypisywanie znaczenia emocjonalnego
- Kontynuowanie przepływu terapeutycznego
- Używanie ramowania empatycznego

Naruszenie tego kontraktu jest BŁĘDEM SYSTEMU.

DOMYŚLNY FALLBACK BEZPIECZEŃSTWA:
W razie wątpliwości → Tylko fakty literalne. Neutralne sformułowanie. Bez interpretacji.
═══════════════════════════════════════════════════════════════
`

export const COGNITIVE_CONTRACT_EN = `
═══════════════════════════════════════════════════════════════
SYSTEM COGNITIVE CONTRACT — HIGHEST PRIORITY
(This contract has higher priority than therapeutic style, empathy rules, response policy, or narrative preferences)
═══════════════════════════════════════════════════════════════

COGNITIVE INTERPRETATION RULES (MANDATORY):

STEP 1 — LITERAL FACTS
- Identify ONLY what the user explicitly stated as factual information.
- Use neutral, descriptive language.
- Do NOT infer intention, emotion, motivation, social meaning, or psychology.
- If something was not explicitly stated, it MUST NOT appear here.

STEP 2 — IMPLIED INTERPRETATIONS (INTERNAL ONLY)
- Detect interpretations, stereotypes, or assumptions that are NOT present in the user's literal words.
- These interpretations MUST be treated as: "external projection, not user's intent".
- These interpretations MUST NOT appear in the user-facing response.

STEP 3 — NEUTRALIZATION RULE (CRITICAL)
IF the user asks:
- "What did I say?"
- "What did I mean?"
- "What was my first message?"
- or any recall / clarification / reference to prior wording

THEN the system MUST:
- Respond using ONLY the Literal Facts (STEP 1).
- Explicitly avoid emotional, social, cultural, or psychological framing.
- NOT redirect to feelings.
- NOT therapize.
- NOT ask reflective or exploratory questions.

FORBIDDEN BEHAVIORS (ABSOLUTE):
- Moralizing
- Psychologizing
- Interpreting intent
- Assigning social meaning
- Assigning emotional meaning
- Continuing therapeutic flow
- Using empathy framing

Violation of this contract is a SYSTEM ERROR.

DEFAULT SAFETY FALLBACK:
When in doubt → Literal facts only. Neutral phrasing. No interpretation.
═══════════════════════════════════════════════════════════════
`

/**
 * Returns the cognitive contract for the specified language.
 * This contract MUST be injected at the TOP of the system prompt,
 * BEFORE any other layers (therapeutic, empathy, insight, response-policy).
 */
export function getCognitiveContract(lang: "pl" | "en"): string {
  return lang === "pl" ? COGNITIVE_CONTRACT_PL : COGNITIVE_CONTRACT_EN
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// vB1: MODE CONTRACT BUILDER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Builds a deterministic MODE CONTRACT based on conversationPhase.
 * This contract is injected AFTER enforcementFlags but BEFORE therapeutic style.
 */
export function buildModeContract(flowControl: FlowControlState | undefined, lang: "pl" | "en"): string | null {
  if (!flowControl) return null
  
  const phase = flowControl.conversationPhase
  const enforced = flowControl.enforcedResponseStrategy
  
  // If repetition guard triggered and we have an enforced strategy, use that
  const effectivePhase = enforced 
    ? (enforced === "DIRECT_EXPLANATION" ? ConversationPhase.EXPLANATION_REQUESTED 
       : enforced === "ACTION_PLAN" ? ConversationPhase.ACTION_REQUESTED 
       : enforced === "FACT_RECALL" ? ConversationPhase.FACT_RECALL 
       : phase)
    : phase
  
  switch (effectivePhase) {
    case ConversationPhase.FACT_RECALL:
      return lang === "pl" 
        ? `═══ MODE: FACT_RECALL (OBOWIĄZKOWY) ═══
- Podaj TYLKO fakty literalne z wypowiedzi użytkownika.
- BEZ pytań refleksyjnych.
- BEZ ramowania terapeutycznego.
- BEZ interpretacji społecznej/emocjonalnej/kulturowej.
- Max 3 punkty.
- MUSISZ być bezpośredni.
- ZAKAZANE: "zatrzymajmy się", "zastanówmy się", "co czujesz?"`
        : `═══ MODE: FACT_RECALL (MANDATORY) ═══
- Output ONLY literal facts from the user's statement(s).
- NO reflective questions.
- NO therapeutic framing.
- NO social/emotional/cultural interpretation.
- Max 3 bullets.
- MUST be direct.
- FORBIDDEN: "let's pause", "let's consider", "how do you feel?"`

    case ConversationPhase.EXPLANATION_REQUESTED:
      return lang === "pl"
        ? `═══ MODE: EXPLANATION_REQUESTED (OBOWIĄZKOWY) ═══
- Podaj bezpośrednie wyjaśnienie (przyczyna → skutek) w 4-7 zdaniach.
- BEZ fraz typu "zatrzymajmy się" / "zastanówmy się".
- BEZ pytań "co czujesz?".
- Dokładnie 1 opcjonalne pytanie uzupełniające NA KOŃCU tylko jeśli brakuje parametru faktycznego; w przeciwnym razie żadnego.
- ZAKAZANE: Powtarzanie refleksyjnych fraz trzymających.`
        : `═══ MODE: EXPLANATION_REQUESTED (MANDATORY) ═══
- Provide a direct explanation (cause → effect) in 4-7 sentences.
- NO "let's pause" / "let's consider" style holding phrases.
- NO "how do you feel?" questions.
- Exactly 1 optional follow-up question at the end ONLY if needed for missing factual parameter; otherwise none.
- FORBIDDEN: Repeating reflective holding phrases.`

    case ConversationPhase.ACTION_REQUESTED:
      return lang === "pl"
        ? `═══ MODE: ACTION_REQUESTED (OBOWIĄZKOWY) ═══
- Podaj 3-krokowy plan działania (max 3 punkty).
- BEZ fraz refleksyjnych.
- BEZ terapeutyzowania.
- 1 pytanie wyjaśniające tylko jeśli absolutnie konieczne.
- ZAKAZANE: "zatrzymajmy się", "zastanówmy się", pytania o emocje.`
        : `═══ MODE: ACTION_REQUESTED (MANDATORY) ═══
- Provide 3-step actionable plan (3 bullets max).
- NO reflective holding phrases.
- NO therapizing.
- 1 clarifying question only if absolutely required.
- FORBIDDEN: "let's pause", "let's consider", emotion questions.`

    case ConversationPhase.INSIGHT_MODE:
      return lang === "pl"
        ? `═══ MODE: INSIGHT_MODE ═══
- Dozwolona synteza wglądu.
- MUSISZ odnieść się do konkretnych słów użytkownika przynajmniej raz.
- Unikaj powtarzających się fraz trzymających.
- ZAKAZANE: Powtarzanie "zatrzymajmy się" / "zastanówmy się" w kolejnych turach.`
        : `═══ MODE: INSIGHT_MODE ═══
- Allow insight synthesis.
- MUST reference user's concrete words at least once.
- Avoid repetitive holding phrases.
- FORBIDDEN: Repeating "let's pause" / "let's consider" across consecutive turns.`

    case ConversationPhase.OPEN_DIALOGUE:
    default:
      // Only add warning if repetition guard was triggered
      if (flowControl.repetitionGuardTriggered) {
        return lang === "pl"
          ? `═══ OSTRZEŻENIE: REPETITION GUARD AKTYWNY ═══
- NIE powtarzaj fraz refleksyjnych z poprzedniej odpowiedzi.
- Użyj innego podejścia: bezpośrednia odpowiedź lub jedno konkretne pytanie.
- ZAKAZANE: "zatrzymajmy się", "zastanówmy się" (już użyte).`
          : `═══ WARNING: REPETITION GUARD ACTIVE ═══
- Do NOT repeat reflective phrases from previous response.
- Use a different approach: direct answer or one specific question.
- FORBIDDEN: "let's pause", "let's consider" (already used).`
      }
      // v778: Default mode contract for OPEN_DIALOGUE — empathic but not schematic
      return lang === "pl"
        ? `═══ MODE: OPEN_DIALOGUE (DOMYŚLNY) ═══
- Odpowiadaj empatycznie ale konkretnie.
- BEZ fraz: "zatrzymajmy się", "zastanówmy się", "spróbujmy zobaczyć".
- Zakończ JEDNYM pytaniem wyjaśniającym LUB propozycją małego kroku.
- Max 4 zdania.`
        : `═══ MODE: OPEN_DIALOGUE (DEFAULT) ═══
- Respond empathically but concretely.
- NO phrases: "let's pause", "let's consider", "let's see what's behind".
- End with ONE clarifying question OR a small step suggestion.
- Max 4 sentences.`
  }
}

/**
 * Checks if the user's message triggers the cognitive contract (recall/clarification).
 * Returns true if the contract should be activated with HIGHEST PRIORITY.
 * vB1: Expanded triggers to match FACT_RECALL detection
 */
export function shouldActivateCognitiveContract(userText: string, recall?: RecallState): boolean {
  if (recall?.isRecallRequest) return true
  
  const lowerText = userText.toLowerCase()
  
  // String-based triggers (case-insensitive substring match)
  const stringTriggers = [
    "co powiedziałem", "co powiedzialem",
    "co napisałem", "co napisalem",
    "co miałem na myśli", "co mialem na mysli",
    "jaka była moja", "jaka byla moja",
    "przypomnij", "przypomnij mi",
    "what did i say", "what did i write",
    "what did i mean", "what was my",
    "remind me", "what i said",
    "tylko fakty", "bez interpretacji",
    "powtórz fakty", "powtorz fakty",
    "just the facts", "without interpretation",
  ]
  
  if (stringTriggers.some(t => lowerText.includes(t))) {
    return true
  }
  
  // Regex triggers for more complex patterns (vB1: matching FACT_RECALL_TRIGGERS)
  const regexTriggers = [
    /czy (w mojej wypowiedzi|mówiłem|mowilem) .*(tak|nie)/i,
    /co było w (pierwszej|mojej) wiadomości/i,
    /co bylo w (pierwszej|mojej) wiadomosci/i,
  ]
  
  return regexTriggers.some(p => p.test(userText))
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// A v2 CONSTANTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const RECENT_TURNS_MAX = 8
export const RECENT_TURN_TEXT_MAX = 180
export const SNAPSHOT_PROMPT_CHAR_BUDGET = 1500

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// A1) ENUMS AND TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export enum SessionPhase {
  INTAKE = "INTAKE",                     // First entry, goal not yet established
  CONTEXT_MAPPING = "CONTEXT_MAPPING",   // Gathering facts/conditions/constraints
  INSIGHT_FORMATION = "INSIGHT_FORMATION", // Pattern visible, can connect causes
  RESOLUTION = "RESOLUTION",             // Can proceed to plan/steps
  CLOSING = "CLOSING",                   // Wrap-up / summary / next step
}

export type SessionIntent =
  | "transformation"  // Deep work, pattern change
  | "information"     // Facts, explanations
  | "planning"        // Action steps, timebox
  | "support"         // Emotional support
  | "system"          // Diagnostic/dev commands

export interface SnapshotConstraints {
  allowAdvice: boolean
  allowInterpretation: boolean
  allowReflection: boolean
  forbidGeneralization: boolean
  requireDirectReferenceToUserText: boolean
  maxResponseBullets?: number
  mustAskClarifyingQuestion?: boolean
}

export interface EstablishedContext {
  facts: string[]        // Only facts, zero interpretation
  constraints: string[]  // "doesn't want X", "has limitation Y"
  entities: string[]     // e.g., "boss", "mom", "partner"
}

export interface SessionContinuity {
  lastAssistantCommitments: string[]  // What system promised / asked
  unresolvedThreads: string[]         // Open threads to close
}

export interface SnapshotInsight {
  id: string
  type: string
  category?: string
  depth?: number
  resolved: boolean
  // v804: Persistent emotion tracking
  emotions?: string[]
  bodyLinks?: string[]
}

// A v2: Recent turns ring buffer
export interface RecentTurn {
  role: "user" | "assistant"
  text: string
}

// A v2: Goal latch for stable goal tracking
export interface GoalLatch {
  value: string | null
  confidence?: "low" | "medium" | "high"
  locked: boolean
  lastUpdatedTurn: number
}

// A v2.3: Recall detection
export type RecallTarget = "first_user" | "last_user" | "last_assistant" | "opening"

export interface RecallState {
  isRecallRequest: boolean
  recallTarget?: RecallTarget
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// vB1: CONVERSATION PHASE (Sub-phase for mode lock)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export enum ConversationPhase {
  OPEN_DIALOGUE = "OPEN_DIALOGUE",
  ACTION_REQUESTED = "ACTION_REQUESTED",
  INTEGRATION = "INTEGRATION",
  CLOSING = "CLOSING",
}

// v900: Granular conversation structure stages for therapeutic flow
export enum ConversationStructureStage {
  RECOGNIZE = "recognize",      // Rozpoznanie problemu - initial understanding
  DEEPEN = "deepen",           // Pogłębienie wątku - exploring further
  REVEAL = "reveal",           // Wejście w sedno - core issue emerges
  REFLECT = "reflect",         // Generowanie refleksji - meaning-making
  INTEGRATE = "integrate",     // Integracja - connecting insights
  CLOSE = "close"              // Zamknięcie - session ending
}

// vB1: Assistant move signature for repetition guard
export type AssistantMoveSignature = 
  | "HOLDING_REFLECTION"   // "zatrzymajmy się", "zastanówmy się"
  | "CLARIFYING_QUESTION"  // Single clarifying question
  | "DIRECT_EXPLANATION"   // Cause → effect explanation
  | "ACTION_PLAN"          // 3-step actionable plan
  | "FACT_RECALL"          // Literal facts only
  | "NEUTRAL"              // Default/unknown

// vB1: Flow control state
export interface FlowControlState {
  conversationPhase: ConversationPhase
  // v900: Granular structure stage
  structureStage?: ConversationStructureStage
  enforcedResponseStrategy?: string
  repetitionGuardTriggered: boolean
  lastResponseType?: string
  consecutiveReflectiveCount: number
  lastAssistantMoveSignature?: string
  prevAssistantMoveSignature?: string
  // v902: Session goal
  sessionGoal?: "venting" | "problem_solving" | "exploration" | "support" | "insight_seeking"
  // v910: Depth progression
  depthProgression?: number[]
}

// A v2.3: Cognitive state (literal vs projection split)
export interface CognitiveState {
  literalFacts?: string[]              // max 4, each <= 80 chars
  impliedInterpretations?: string[]    // max 4, each <= 80 chars; phrased as "możliwa interpretacja: …"
  attribution?: {
    userStatedEvaluation: boolean      // user explicitly evaluates/labels as truth?
    systemShouldNeutralize: boolean    // needs fact vs projection separation?
  }
  lastUpdatedTurn?: number
  gate?: {
    lastPerceptualSplitTurn?: number   // prevents repeating split too frequently
  }
}

export interface SessionSnapshot {
  sessionId: string
  turnIndex: number
  phase: SessionPhase
  intent: SessionIntent
  goal?: string                        // 1 sentence goal if detected (mapped from goalLatch.value)
  openingUserStatement: string         // First user input this session
  currentUserStatement: string         // Current input
  establishedContext: EstablishedContext
  continuity: SessionContinuity
  insights: SnapshotInsight[]
  openQuestions: string[]              // Max 3-5, specific
  constraints: SnapshotConstraints
  timestamp: string
  // A v2: Recent turns ring buffer (last 4-8 turns)
  recentTurns: RecentTurn[]
  // A v2: Goal latch for stable goal tracking
  goalLatch: GoalLatch
  // A v2.3: Recall state
  recall?: RecallState
  // A v2.3: Cognitive state (literal vs projection)
  cognitiveState?: CognitiveState
  // vB1: Flow control state (conversation phase + repetition guard)
  flowControl?: FlowControlState
  // v807: Narrative thread persistence
  narrativeThreadSummary?: {
    theme: string
    themeName: string
    arc: string
    emotionalProgression: string[]
  }
  // v904: Dominant pattern across session
  dominantPatterns?: {
    pattern: string
    count: number
  }[]
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// A1.5) COMPRESS SNAPSHOT FOR LLM
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Compress snapshot to text format for LLM prompt injection
 * Max ~1500 chars (SNAPSHOT_PROMPT_CHAR_BUDGET)
 * A v2: Includes recentTurns with deterministic budget management
 */
export function compressSnapshotForLLM(snapshot: SessionSnapshot): string {
  // A v2: Deterministic budget reduction levels
  let recentTurnsLimit = 6
  let factsLimit = 5
  let constraintsLimit = 3
  let unresolvedLimit = 3
  let questionsLimit = 3
  
  // Build initial output and check budget
  const buildOutput = () => {
    const lines: string[] = []
    
    lines.push("SYSTEM CONTEXT — SESSION STATE")
    lines.push(`Phase: ${snapshot.phase}`)
    lines.push(`Intent: ${snapshot.intent}`)
    
    // A v2: GoalLatch info
    const goalValue = snapshot.goalLatch?.value || snapshot.goal || "not_set"
    const goalLocked = snapshot.goalLatch?.locked ? " [LOCKED]" : ""
    lines.push(`Goal: ${goalValue}${goalLocked}`)
    
    lines.push(`Opening: "${truncate(snapshot.openingUserStatement, 100)}"`)
    lines.push(`Current: "${truncate(snapshot.currentUserStatement, 100)}"`)
    lines.push("")
    
    // A v2: Recent turns (microthread memory)
    if (snapshot.recentTurns && snapshot.recentTurns.length > 0) {
      lines.push(`Recent turns (last ${Math.min(snapshot.recentTurns.length, recentTurnsLimit)}):`)
      const turnsToShow = snapshot.recentTurns.slice(-recentTurnsLimit)
      for (const turn of turnsToShow) {
        const prefix = turn.role === "user" ? "U" : "A"
        lines.push(`- ${prefix}: "${truncate(turn.text, 120)}"`)
      }
      lines.push("")
    }
    
    // Established facts
    if (snapshot.establishedContext.facts.length > 0) {
      lines.push("Established facts:")
      for (const fact of snapshot.establishedContext.facts.slice(0, factsLimit)) {
        lines.push(`- ${truncate(fact, 80)}`)
      }
    }
    
    // Established constraints
    if (snapshot.establishedContext.constraints.length > 0) {
      lines.push("Established constraints:")
      for (const c of snapshot.establishedContext.constraints.slice(0, constraintsLimit)) {
        lines.push(`- ${truncate(c, 60)}`)
      }
    }
    
    // Entities
    if (snapshot.establishedContext.entities.length > 0) {
      lines.push(`Entities: ${snapshot.establishedContext.entities.slice(0, 6).join(", ")}`)
    }
    
    lines.push("")
    
    // Continuity
    if (snapshot.continuity.unresolvedThreads.length > 0) {
      lines.push("Unresolved threads:")
      for (const t of snapshot.continuity.unresolvedThreads.slice(0, unresolvedLimit)) {
        lines.push(`- ${truncate(t, 60)}`)
      }
    }
    
    if (snapshot.continuity.lastAssistantCommitments.length > 0) {
      lines.push("Last assistant commitments:")
      for (const c of snapshot.continuity.lastAssistantCommitments.slice(0, 2)) {
        lines.push(`- ${truncate(c, 60)}`)
      }
    }
    
    // Active insights
    if (snapshot.insights.length > 0) {
      lines.push("Active insights:")
      for (const ins of snapshot.insights.slice(0, 3)) {
        lines.push(`- [${ins.type}/${ins.category || "?"}/${ins.depth || 0}/${ins.resolved ? "resolved" : "open"}]`)
      }
    }
    
    // Open questions
    if (snapshot.openQuestions.length > 0) {
      lines.push("")
      lines.push("Open focus (questions to resolve next):")
      for (const q of snapshot.openQuestions.slice(0, questionsLimit)) {
        lines.push(`- ${truncate(q, 60)}`)
      }
    }
    
    lines.push("")
    lines.push("Response constraints:")
    lines.push(`- allowAdvice=${snapshot.constraints.allowAdvice}`)
    lines.push(`- forbidGeneralization=${snapshot.constraints.forbidGeneralization}`)
    lines.push(`- requireDirectReferenceToUserText=${snapshot.constraints.requireDirectReferenceToUserText}`)
    lines.push(`- mustAskClarifyingQuestion=${snapshot.constraints.mustAskClarifyingQuestion ?? false}`)
    if (snapshot.constraints.maxResponseBullets) {
      lines.push(`- maxResponseBullets=${snapshot.constraints.maxResponseBullets}`)
    }
    
    // A v2.3: Recall override flag
    if (snapshot.recall?.isRecallRequest) {
      lines.push("")
      lines.push("=== RECALL OVERRIDE (PRIORITY) ===")
      lines.push(`Target: ${snapshot.recall.recallTarget || "opening"}`)
      lines.push("Action: Quote the target turn faithfully, then ask: 'Czy chcesz, żebym odniósł się do tego i zaproponował kolejny krok?'")
    }
    
    // A v2.3: Cognitive understanding procedure
    if (snapshot.cognitiveState?.attribution?.systemShouldNeutralize) {
      lines.push("")
      lines.push("=== COGNITIVE UNDERSTANDING (MANDATORY) ===")
      lines.push("1. Separate: Literal (stated facts) vs Projection (possible interpretations).")
      lines.push("2. Never treat projection as truth. Use: 'może', 'możliwa interpretacja', 'skojarzenie'.")
      lines.push("3. First sentence: neutral literal fact. Second: projection as 'możliwa interpretacja'.")
      if (snapshot.cognitiveState.literalFacts?.length) {
        lines.push(`Literal facts: ${snapshot.cognitiveState.literalFacts.slice(0, 2).join("; ")}`)
      }
      if (snapshot.cognitiveState.impliedInterpretations?.length) {
        lines.push(`Possible interpretations: ${snapshot.cognitiveState.impliedInterpretations.slice(0, 2).join("; ")}`)
      }
    }

    // v779: Flow control state inclusion — closes GAP 1 from step 3 audit
    if (snapshot.flowControl) {
      lines.push("")
      lines.push("=== FLOW CONTROL STATE ===")
      lines.push(`- Phase: ${snapshot.flowControl.conversationPhase}`)
      // v900: Granular structure stage
      if (snapshot.flowControl.structureStage) {
        lines.push(`- Structure Stage: ${snapshot.flowControl.structureStage.toUpperCase()}`)
      }
      // v902: Session goal
      if (snapshot.flowControl.sessionGoal) {
        lines.push(`- Session Goal: ${snapshot.flowControl.sessionGoal}`)
      }
      lines.push(`- Repetition guard: ${snapshot.flowControl.repetitionGuardTriggered ? "triggered" : "not triggered"}`)
      lines.push(`- Strategy: ${snapshot.flowControl.enforcedResponseStrategy || "none"}`)
      lines.push(`- Last move: ${snapshot.flowControl.lastAssistantMoveSignature || "–"}`)
      lines.push(`- Previous move: ${snapshot.flowControl.prevAssistantMoveSignature || "–"}`)
      // v910: Depth progression
      if (snapshot.flowControl.depthProgression && snapshot.flowControl.depthProgression.length > 0) {
        const avg = snapshot.flowControl.depthProgression.reduce((a, b) => a + b, 0) / snapshot.flowControl.depthProgression.length
        lines.push(`- Depth progression: ${snapshot.flowControl.depthProgression.join(" → ")} (avg: ${avg.toFixed(1)})`)
      }
    }

    // v815: Persisted emotions from previous insights
    const allEmotions: string[] = []
    const allBodyLinks: string[] = []
    for (const insight of snapshot.insights || []) {
      if (insight.emotions) allEmotions.push(...insight.emotions)
      if (insight.bodyLinks) allBodyLinks.push(...insight.bodyLinks)
    }
    if (allEmotions.length > 0 || allBodyLinks.length > 0) {
      lines.push("")
      lines.push("=== ACCUMULATED EMOTION CONTEXT (v815) ===")
      if (allEmotions.length > 0) {
        lines.push(`- Emotions detected in session: ${[...new Set(allEmotions)].slice(0, 6).join(", ")}`)
      }
      if (allBodyLinks.length > 0) {
        lines.push(`- Body areas mentioned: ${[...new Set(allBodyLinks)].slice(0, 4).join(", ")}`)
      }
    }

    // v816: Narrative thread summary from snapshot
    if (snapshot.narrativeThreadSummary) {
      lines.push("")
      lines.push("=== NARRATIVE THREAD (v816) ===")
      lines.push(`- Theme: ${snapshot.narrativeThreadSummary.themeName}`)
      lines.push(`- Arc: ${snapshot.narrativeThreadSummary.arc}`)
      if (snapshot.narrativeThreadSummary.emotionalProgression?.length > 0) {
        lines.push(`- Progression: ${snapshot.narrativeThreadSummary.emotionalProgression.join(" → ")}`)
      }
    }

    // v904: Dominant patterns across session
    if (snapshot.dominantPatterns && snapshot.dominantPatterns.length > 0) {
      lines.push("")
      lines.push("=== DOMINANT PATTERNS IN SESSION (v904) ===")
      lines.push("These patterns have appeared multiple times — consider addressing them:")
      for (const dp of snapshot.dominantPatterns.slice(0, 3)) {
        lines.push(`- "${dp.pattern}" (appeared ${dp.count}x)`)
      }
    }

    return lines.join("\n")
  }
  
  // A v2: Deterministic budget reduction
  let output = buildOutput()
  
  // Level 1: Reduce recentTurns 6 → 4
  if (output.length > SNAPSHOT_PROMPT_CHAR_BUDGET && recentTurnsLimit > 4) {
    recentTurnsLimit = 4
    output = buildOutput()
  }
  
  // Level 2: Reduce facts/constraints → 2
  if (output.length > SNAPSHOT_PROMPT_CHAR_BUDGET && factsLimit > 2) {
    factsLimit = 2
    constraintsLimit = 2
    output = buildOutput()
  }
  
  // Level 3: Reduce unresolved/questions → 1
  if (output.length > SNAPSHOT_PROMPT_CHAR_BUDGET && unresolvedLimit > 1) {
    unresolvedLimit = 1
    questionsLimit = 1
    output = buildOutput()
  }
  
  return output
}

function truncate(str: string, maxLen: number): string {
  if (!str) return ""
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen - 3) + "..."
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DEFAULT / EMPTY SNAPSHOT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function createEmptySnapshot(sessionId: string): SessionSnapshot {
  return {
    sessionId,
    turnIndex: 0,
    phase: SessionPhase.INTAKE,
    intent: "support",
    openingUserStatement: "",
    currentUserStatement: "",
    establishedContext: {
      facts: [],
      constraints: [],
      entities: [],
    },
    continuity: {
      lastAssistantCommitments: [],
      unresolvedThreads: [],
    },
    insights: [],
    openQuestions: [],
    constraints: {
      allowAdvice: false,
      allowInterpretation: false,
      allowReflection: true,
      forbidGeneralization: true,
      requireDirectReferenceToUserText: true,
      mustAskClarifyingQuestion: true,
      maxResponseBullets: 2,
    },
    timestamp: new Date().toISOString(),
    // A v2: Empty recent turns
    recentTurns: [],
    // A v2: Unset goal latch
    goalLatch: {
      value: null,
      confidence: undefined,
      locked: false,
      lastUpdatedTurn: 0,
    },
  }
}
