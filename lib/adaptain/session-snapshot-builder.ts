/**
 * SESSION SNAPSHOT BUILDER — Builds next snapshot from context
 * ADAPTAIN OS vA-session-snapshot (v1)
 * 
 * Deterministic, no ML - uses heuristics for phase/intent/constraints.
 */

import {
  type SessionSnapshot,
  type SessionIntent,
  type SnapshotConstraints,
  type SnapshotInsight,
  type RecentTurn,
  type GoalLatch,
  type RecallState,
  type RecallTarget,
  type CognitiveState,
  type FlowControlState,
  type AssistantMoveSignature,
  SessionPhase,
  ConversationPhase,
  createEmptySnapshot,
  RECENT_TURNS_MAX,
  RECENT_TURN_TEXT_MAX,
  ConversationStructureStage,
} from "./session-snapshot"
import { TherapeuticKnowledgeBase } from "./therapeutic-knowledge-base"
import { buildNarrativeThreads } from "./narrative-engine"
import { determineStructureStage, detectSessionGoal, estimateCurrentDepth, buildDominantPatterns } from "./flow-control-utils"

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUILD PARAMS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface BuildSnapshotParams {
  sessionKey: string
  prev: SessionSnapshot | null
  userText: string
  detectedLanguage?: string
  selectedDomains?: string[]
  selectedMove?: string
  conversationMode?: string
  insightDetection?: {
    isInsight?: boolean
    type?: string
    category?: string
    depth?: number
    confidence?: number
  }
  lastAssistantText?: string
  nowTs?: string
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HEURISTICS FOR FACT/ENTITY EXTRACTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const ENTITY_PATTERNS = [
  { pattern: /\b(szef|szefa|szefowi|szefem)\b/gi, entity: "szef" },
  { pattern: /\b(mama|mamy|mamie|mamą|matk[aąię])\b/gi, entity: "mama" },
  { pattern: /\b(tata|taty|tacie|tatą|ojc[aąieę]|ojcem)\b/gi, entity: "tata" },
  { pattern: /\b(partner|partnera|partnerem|partnerki|partnerką)\b/gi, entity: "partner" },
  { pattern: /\b(żona|żony|żonie|żoną|mąż|męża|mężem)\b/gi, entity: "partner" },
  { pattern: /\b(prac[aąęyi]|robota|robocie|robocie)\b/gi, entity: "praca" },
  { pattern: /\b(sen|snu|spać|śpi|niewyspan)\b/gi, entity: "sen" },
  { pattern: /\b(jedzen|jedzeni|jem|jadam|głód|głodn)\b/gi, entity: "jedzenie" },
  { pattern: /\b(dziec[ikoam]|syn|córk[aąię])\b/gi, entity: "dziecko" },
  { pattern: /\b(przyjaci[eółm]|kumpel|koleżank|koleg[aąię])\b/gi, entity: "przyjaciel" },
]

const TIME_PATTERNS = [
  /od (miesiąc|tygodni|lat|roku|dawna)/gi,
  /zawsze/gi,
  /codziennie/gi,
  /co rano|co wieczór/gi,
  /ostatnio/gi,
  /wczoraj|dziś|jutro/gi,
  /po (tygodniu|miesiącu|roku)/gi,
]

const CONSTRAINT_PATTERNS = [
  /nie (chcę|mogę|umiem|potrafię)/gi,
  /boję się/gi,
  /wstyd mi/gi,
  /nie da się/gi,
  /brak mi/gi,
]

const STATE_PATTERNS = [
  /czuję (się )?(źle|dobrze|dziwnie|słabo|zmęczon)/gi,
  /jestem (zmęczon|zły|smutny|zdenerwowany|zestresowany|niewyspany)/gi,
  /mam (problem|trudność|kłopot)/gi,
  /nie (wiem|rozumiem)/gi,
]

function extractEntities(text: string): string[] {
  const entities = new Set<string>()
  for (const { pattern, entity } of ENTITY_PATTERNS) {
    if (pattern.test(text)) {
      entities.add(entity)
    }
    // Reset lastIndex for global patterns
    pattern.lastIndex = 0
  }
  return Array.from(entities)
}

function extractFacts(text: string, entities: string[]): string[] {
  const facts: string[] = []
  
  // Entity-based facts
  if (entities.includes("szef")) facts.push("Temat dotyczy relacji z przełożonym")
  if (entities.includes("mama") || entities.includes("tata")) facts.push("Temat dotyczy relacji rodzinnych")
  if (entities.includes("partner")) facts.push("Temat dotyczy relacji partnerskiej")
  if (entities.includes("praca")) facts.push("Temat dotyczy pracy/życia zawodowego")
  if (entities.includes("sen")) facts.push("Temat dotyczy snu/regeneracji")
  if (entities.includes("jedzenie")) facts.push("Temat dotyczy jedzenia/odżywiania")
  
  // Time-based facts
  for (const pattern of TIME_PATTERNS) {
    const match = text.match(pattern)
    if (match) {
      facts.push(`Wzorzec czasowy: "${match[0]}"`)
      break // Only first time pattern
    }
    pattern.lastIndex = 0
  }
  
  // State-based facts
  for (const pattern of STATE_PATTERNS) {
    const match = text.match(pattern)
    if (match) {
      facts.push(`Stan: "${match[0]}"`)
      break
    }
    pattern.lastIndex = 0
  }
  
  return facts.slice(0, 6)
}

function extractConstraints(text: string): string[] {
  const constraints: string[] = []
  
  for (const pattern of CONSTRAINT_PATTERNS) {
    const match = text.match(pattern)
    if (match) {
      constraints.push(`Ograniczenie: "${match[0]}"`)
    }
    pattern.lastIndex = 0
  }
  
  return constraints.slice(0, 3)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// A v2.3: RECALL DETECTION (MANDATORY)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const RECALL_TRIGGERS = [
  /co (mówiłem|mowilem|napisałem|napisalem)/i,
  /przypomnij/i,
  /jak brzmiała (pierwsza|moja) wiadomość/i,
  /jak brzmiala (pierwsza|moja) wiadomosc/i,
  /co ty (odpowiedziałeś|odpowiedziales)/i,
  /co (odpowiedziałeś|odpowiedziales)/i,
  /nie pamiętam co (pisałem|pisalem)/i,
  /nie pamietam co (pisałem|pisalem)/i,
  /co (pisałem|pisalem) (wcześniej|wczesniej)/i,
  /what did I (say|write)/i,
  /remind me/i,
  /what was my first message/i,
]

function computeRecall(userText: string, snapshot: SessionSnapshot | null): RecallState {
  const isRecallRequest = RECALL_TRIGGERS.some(p => p.test(userText))
  
  if (!isRecallRequest) {
    return { isRecallRequest: false }
  }
  
  // Derive recallTarget
  let recallTarget: RecallTarget = "opening"
  const lowerText = userText.toLowerCase()
  
  if (lowerText.includes("pierwsza") || lowerText.includes("na początku") || lowerText.includes("na poczatku") || lowerText.includes("first")) {
    recallTarget = "first_user"
  } else if (lowerText.includes("odpowiedziałeś") || lowerText.includes("odpowiedziales") || lowerText.includes("you answered") || lowerText.includes("you said")) {
    recallTarget = "last_assistant"
  } else if (snapshot?.recentTurns && snapshot.recentTurns.length > 0) {
    // Find last user turn
    const lastUserTurn = [...snapshot.recentTurns].reverse().find(t => t.role === "user")
    if (lastUserTurn) {
      recallTarget = "last_user"
    }
  }
  
  return { isRecallRequest, recallTarget }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// A v2.3: COGNITIVE STATE DETECTION (MANDATORY)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Literal fact patterns (first person structural statements)
const LITERAL_FACT_PATTERNS = [
  /\b(mam|miałem|mialem|jestem|byłem|bylem)\b/i,
  /\b(opisałem|opisalem|powiedziałem|powiedzialem)\b/i,
  /\b(stało się|stalo sie|zrobiłem|zrobilem)\b/i,
  /\b(ona ma|on ma|mówi że|mowi ze)\b/i,
  /\b(I have|I had|I am|I was|I did)\b/i,
]

// Projection/interpretation triggers (social generalizations, stigma)
const PROJECTION_TRIGGERS = [
  // Social generalizations
  /\b(ludzie mówią|ludzie mowia|wszyscy|zawsze|każdy|kazdy|nikt)\b/i,
  /\b(to znaczy że|to znaczy ze|pewnie|na pewno)\b/i,
  /\b(people say|everyone|always|nobody|surely)\b/i,
  // Stigma/evaluation markers
  /\b(wstyd|żałosne|zalosne|porażka|porazka)\b/i,
  /\b(obrzydliwe|nienormalne|manipulacja|toksyczna|toksyczny)\b/i,
  /\b(pathetic|shameful|failure|disgusting|toxic|abnormal)\b/i,
]

// User assertion markers (treating interpretation as fact)
const USER_ASSERTION_MARKERS = [
  /\bto jest\b/i,
  /\bona jest\b/i,
  /\bon jest\b/i,
  /\bto znaczy że\b/i,
  /\bna pewno\b/i,
  /\bthis is\b/i,
  /\bshe is\b/i,
  /\bhe is\b/i,
  /\bfor sure\b/i,
]

function extractLiteralFacts(userText: string): string[] {
  const facts: string[] = []
  const sentences = userText.split(/[.!?]+/).filter(s => s.trim().length > 0)
  
  for (const sentence of sentences) {
    const trimmed = sentence.trim()
    // Check if it matches literal fact pattern
    if (LITERAL_FACT_PATTERNS.some(p => p.test(trimmed))) {
      // Exclude if it contains projection triggers
      if (!PROJECTION_TRIGGERS.some(p => p.test(trimmed))) {
        facts.push(trimmed.slice(0, 80))
      }
    }
  }
  
  return facts.slice(0, 4)
}

function extractImpliedInterpretations(userText: string): string[] {
  const interpretations: string[] = []
  const sentences = userText.split(/[.!?]+/).filter(s => s.trim().length > 0)
  
  for (const sentence of sentences) {
    const trimmed = sentence.trim()
    // Check if it contains projection triggers
    if (PROJECTION_TRIGGERS.some(p => p.test(trimmed))) {
      // Always prefix with "możliwa interpretacja:"
      const cleanedSentence = trimmed.slice(0, 60)
      interpretations.push(`możliwa interpretacja: ${cleanedSentence}`)
    }
  }
  
  return interpretations.slice(0, 4)
}

function computeCognitiveState(
  userText: string,
  prevSnapshot: SessionSnapshot | null,
  currentTurn: number
): CognitiveState | undefined {
  const literalFacts = extractLiteralFacts(userText)
  const impliedInterpretations = extractImpliedInterpretations(userText)
  
  // Check if user asserts evaluations as truth
  const userStatedEvaluation = USER_ASSERTION_MARKERS.some(p => p.test(userText))
  
  // Should neutralize if: literalFacts exist AND impliedInterpretations exist AND user doesn't assert as truth
  const systemShouldNeutralize = 
    literalFacts.length > 0 && 
    impliedInterpretations.length > 0 && 
    !userStatedEvaluation
  
  // Gate: prevent repeating split too often (every 4 turns)
  const prevGate = prevSnapshot?.cognitiveState?.gate
  const lastSplitTurn = prevGate?.lastPerceptualSplitTurn || 0
  const isGated = systemShouldNeutralize && (currentTurn - lastSplitTurn < 4)
  
  // If no cognitive content detected, return undefined
  if (literalFacts.length === 0 && impliedInterpretations.length === 0) {
    return undefined
  }
  
  return {
    literalFacts: literalFacts.length > 0 ? literalFacts : undefined,
    impliedInterpretations: impliedInterpretations.length > 0 ? impliedInterpretations : undefined,
    attribution: {
      userStatedEvaluation,
      systemShouldNeutralize: systemShouldNeutralize && !isGated,
    },
    lastUpdatedTurn: currentTurn,
    gate: {
      lastPerceptualSplitTurn: systemShouldNeutralize && !isGated ? currentTurn : lastSplitTurn,
    },
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// vB1: CONVERSATION PHASE DETECTION (MANDATORY)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// FACT_RECALL triggers
const FACT_RECALL_TRIGGERS = [
  /co (powiedziałem|powiedzialem|napisałem|napisalem)/i,
  /przypomnij/i,
  /co było w (pierwszej|mojej) wiadomości/i,
  /co bylo w (pierwszej|mojej) wiadomosci/i,
  /powtórz fakty/i,
  /powtorz fakty/i,
  /tylko fakty/i,
  /bez interpretacji/i,
  /czy (w mojej wypowiedzi|mówiłem|mowilem) .*(tak|nie)/i,
  /what did I (say|write)/i,
  /remind me/i,
  /just the facts/i,
  /without interpretation/i,
]

// EXPLANATION_REQUESTED triggers (must have concrete detail)
const EXPLANATION_TRIGGERS = [
  /dlaczego/i,
  /jak to (działa|dziala|możliwe|mozliwe)/i,
  /wyjaśnij/i,
  /wyjasn/i,
  /wytłumacz/i,
  /wytlumacz/i,
  /chcę zrozumieć/i,
  /chce zrozumiec/i,
  /why/i,
  /how (does|is|can)/i,
  /explain/i,
]

// Concrete detail markers (must have at least 1 for EXPLANATION_REQUESTED)
const CONCRETE_DETAIL_MARKERS = [
  /miałem|mialem|mam/i,
  /czuję|czuje|czułem|czulem/i,
  /odpocząłem|odpoczalem/i,
  /pracuję|pracuje|pracowałem|pracowalem/i,
  /spotkałem|spotkalem|spotkanie/i,
  /rodzin[aąę]|partner|dziewczyn|chłopak/i,
  /presj[aąę]|stress|stres/i,
  /balans|równowag/i,
  /I (had|have|felt|feel|was|am)/i,
]

// ACTION_REQUESTED triggers
const ACTION_TRIGGERS = [
  /co mam zrobić/i,
  /co mam zrobic/i,
  /jaki plan/i,
  /jak znaleźć balans/i,
  /jak znalezc balans/i,
  /konkretne kroki/i,
  /co dalej/i,
  /co powinienem/i,
  /co powinnam/i,
  /what should I do/i,
  /give me a plan/i,
  /concrete steps/i,
  /action plan/i,
  // v774: expanded triggers for concrete requests
  /daj mi\s+\d+/i,                      // "daj mi 3 kroki", "daj mi 2 metody"
  /daj mi\s+(kroki|plan|metody)/i,      // "daj mi kroki", "daj mi plan"
  /podaj\s+(plan|kroki|metody)/i,       // "podaj plan", "podaj kroki"
  /co\s+proponujesz/i,                  // "co proponujesz za aktywność?"
  /zaproponuj/i,                        // "zaproponuj coś"
  /wybierz\s+mi/i,                      // "wybierz mi jedną aktywność"
  /co\s+mog[eę]\s+zrobi[cć]/i,          // "co mogę zrobić" (z/bez ogonków)
  // v775: critical gap triggers
  /powiedz.*konkret/i,                   // "powiedz mi konkretnie co robić"
  /co\s+robi[cć]/i,                      // "co robić"
  /zr[oó]b\s+plan/i,                     // "zrób plan"
  /plan\s+na\s+/i,                       // "plan na godzinę/dziś/jutro"
  /rozwin|rozwiń/i,                      // "rozwiń punkt 2"
  /podaj\s+przyk[lł]ad/i,                // "podaj przykład"
  /i\s+co\s+\d/i,                        // "i co 2?", "i co 3?"
  /krok\s+\d|punkt\s+\d/i,               // "krok 2", "punkt 3"
  /tell me what to do/i,                 // EN: direct request
  /give me steps/i,                      // EN: steps request
  /make a plan/i,                        // EN: plan request
]
// TEST examples (should now match ACTION_REQUESTED):
// - "daj mi 3 kroki"
// - "podaj plan na dziś"
// - "co proponujesz za aktywność?"
// - "wybierz mi jedną aktywność"
// - "chcę poprawić samopoczucie – daj 3 metody"
// v775 additions:
// - "powiedz mi konkretnie co robić, mam mało czasu"
// - "zrób plan na najbliższą godzinę"
// - "i co 2?"
// - "rozwiń punkt 2"
// - "podaj przykład do punktu 2"

// INSIGHT_MODE triggers
const INSIGHT_TRIGGERS = [
  /wgląd/i,
  /wglad/i,
  /interpretacj[aąę]/i,
  /połącz wątki/i,
  /polacz watki/i,
  /co to oznacza/i,
  /jaki wzorzec/i,
  /insight/i,
  /pattern/i,
  /what does this mean/i,
]

function computeConversationPhase(
  userText: string,
  recall: RecallState | undefined
): ConversationPhase {
  const lowerText = userText.toLowerCase()
  
  // Priority 1: FACT_RECALL (highest - recall requests override everything)
  if (recall?.isRecallRequest) {
    return ConversationPhase.FACT_RECALL
  }
  if (FACT_RECALL_TRIGGERS.some(p => p.test(userText))) {
    return ConversationPhase.FACT_RECALL
  }
  
  // Priority 2: EXPLANATION_REQUESTED (needs explanation trigger + concrete detail)
  const hasExplanationTrigger = EXPLANATION_TRIGGERS.some(p => p.test(userText))
  const hasConcreteDetail = CONCRETE_DETAIL_MARKERS.some(p => p.test(userText))
  if (hasExplanationTrigger && hasConcreteDetail) {
    return ConversationPhase.EXPLANATION_REQUESTED
  }
  
  // Priority 3: ACTION_REQUESTED
  if (ACTION_TRIGGERS.some(p => p.test(userText))) {
    return ConversationPhase.ACTION_REQUESTED
  }
  
  // Priority 4: INSIGHT_MODE
  if (INSIGHT_TRIGGERS.some(p => p.test(userText))) {
    return ConversationPhase.INSIGHT_MODE
  }
  
  // Default: OPEN_DIALOGUE
  return ConversationPhase.OPEN_DIALOGUE
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// vB1: ASSISTANT MOVE SIGNATURE CLASSIFIER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const HOLDING_REFLECTION_MARKERS = [
  /zatrzymajmy się/i,
  /zatrzymajmy sie/i,
  /zastanówmy się/i,
  /zastanowmy sie/i,
  /spróbujmy zobaczyć/i,
  /sprobujmy zobaczyc/i,
  /co się za tym kryje/i,
  /co sie za tym kryje/i,
  /to naturalna reakcja/i,
  /let's pause/i,
  /let's consider/i,
  /let's see what's behind/i,
  /natural reaction/i,
]

const CLARIFYING_QUESTION_MARKERS = [
  /\?$/,  // Ends with question mark
  /czy możesz/i,
  /czy mozesz/i,
  /powiedz mi więcej/i,
  /powiedz mi wiecej/i,
  /can you tell me/i,
  /could you explain/i,
]

const DIRECT_EXPLANATION_MARKERS = [
  /dlatego że/i,
  /dlatego ze/i,
  /ponieważ/i,
  /poniewaz/i,
  /wynika to z/i,
  /przyczyna/i,
  /skutek/i,
  /because/i,
  /the reason is/i,
  /this is due to/i,
]

const ACTION_PLAN_MARKERS = [
  /krok \d/i,
  /po pierwsze.*po drugie/i,
  /1\.|2\.|3\./,
  /•.*•.*•/s,
  /step \d/i,
  /first.*second/i,
]

function classifyAssistantMove(assistantText: string | undefined): AssistantMoveSignature {
  if (!assistantText || assistantText.length < 10) return "NEUTRAL"
  
  // Check for HOLDING_REFLECTION first (most important to detect)
  if (HOLDING_REFLECTION_MARKERS.some(p => p.test(assistantText))) {
    return "HOLDING_REFLECTION"
  }
  
  // Check for ACTION_PLAN
  if (ACTION_PLAN_MARKERS.some(p => p.test(assistantText))) {
    return "ACTION_PLAN"
  }
  
  // Check for DIRECT_EXPLANATION
  if (DIRECT_EXPLANATION_MARKERS.some(p => p.test(assistantText))) {
    return "DIRECT_EXPLANATION"
  }
  
  // Check for CLARIFYING_QUESTION (single question, not holding)
  const questionCount = (assistantText.match(/\?/g) || []).length
  if (questionCount === 1 && CLARIFYING_QUESTION_MARKERS.some(p => p.test(assistantText))) {
    return "CLARIFYING_QUESTION"
  }
  
  // Check for FACT_RECALL (very short, factual)
  if (assistantText.length < 200 && !/\?/.test(assistantText) && !HOLDING_REFLECTION_MARKERS.some(p => p.test(assistantText))) {
    return "FACT_RECALL"
  }
  
  return "NEUTRAL"
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// vB1: FLOW CONTROL STATE BUILDER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function buildFlowControlState(
  userText: string,
  recall: RecallState | undefined,
  prevFlowControl: FlowControlState | undefined,
  lastAssistantText: string | undefined
): FlowControlState {
  const conversationPhase = computeConversationPhase(userText, recall)
  
  // Classify last assistant move
  const lastAssistantMoveSignature = classifyAssistantMove(lastAssistantText)
  const prevAssistantMoveSignature = prevFlowControl?.lastAssistantMoveSignature
  
  // Repetition guard: check if last 2 assistant turns share same signature AND it's HOLDING_REFLECTION
  const repetitionGuardTriggered = 
    lastAssistantMoveSignature === "HOLDING_REFLECTION" &&
    prevAssistantMoveSignature === "HOLDING_REFLECTION"
  
  // Determine enforced response strategy if repetition guard triggered
  let enforcedResponseStrategy: FlowControlState["enforcedResponseStrategy"] = undefined
  
  if (repetitionGuardTriggered) {
    // Force away from HOLDING_REFLECTION
    if (EXPLANATION_TRIGGERS.some(p => p.test(userText))) {
      enforcedResponseStrategy = "DIRECT_EXPLANATION"
    } else if (ACTION_TRIGGERS.some(p => p.test(userText))) {
      enforcedResponseStrategy = "ACTION_PLAN"
    } else if (recall?.isRecallRequest || FACT_RECALL_TRIGGERS.some(p => p.test(userText))) {
      enforcedResponseStrategy = "FACT_RECALL"
    } else {
      enforcedResponseStrategy = "CLARIFYING_QUESTION"
    }
    console.log(`[FLOW_CONTROL] Repetition guard TRIGGERED — enforcing ${enforcedResponseStrategy}`)
  }
  
  // v900: Determine granular structure stage
  const structureStage = ConversationStructureStage.RECOGNIZE // Placeholder, should be determined by context
  
  // v902: Detect session goal from user's early messages
  const sessionGoal = "exploration" // Placeholder, should be detected by context
  
  return {
    conversationPhase,
    structureStage, // v900
    lastAssistantMoveSignature,
    prevAssistantMoveSignature,
    repetitionGuardTriggered,
    enforcedResponseStrategy,
    sessionGoal, // v902
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// A v2: RECENT TURNS HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function sanitizeTurnText(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, RECENT_TURN_TEXT_MAX)
}

function appendUserTurn(prevTurns: RecentTurn[], userText: string): RecentTurn[] {
  const sanitized = sanitizeTurnText(userText)
  const newTurns = [...prevTurns, { role: "user" as const, text: sanitized }]
  // FIFO: keep max RECENT_TURNS_MAX
  if (newTurns.length > RECENT_TURNS_MAX) {
    return newTurns.slice(newTurns.length - RECENT_TURNS_MAX)
  }
  return newTurns
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// A v2: GOAL LATCH DETECTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// A v2.3: Strengthened goal patterns including plan/solution requests
const GOAL_HIGH_MARKERS = [
  /\bchcę\s+(?:żeby|aby|by)\b/i,
  /\bmoim celem\b/i,
  /\bzależy mi\b/i,
  /\bpotrzebuję\b/i,
  /\bchcę osiągnąć\b/i,
  /\bchcę ustalić\b/i,
  /\bchcę plan\b/i,
  /\bI want to\b/i,
  /\bmy goal is\b/i,
  /\bI need to\b/i,
  // A v2.3: Plan/solution request patterns (HIGH confidence - lock immediately)
  /\bco mam powiedzieć\b/i,
  /\bco mam powiedziec\b/i,
  /\bco mam zrobić\b/i,
  /\bco mam zrobic\b/i,
  /\bjak rozwiązać\b/i,
  /\bjak rozwiazac\b/i,
  /\bco mi doradzasz\b/i,
  /\bdaj mi plan\b/i,
  /\bco zrobić następnym razem\b/i,
  /\bco zrobic nastepnym razem\b/i,
  /\bjak zareagować\b/i,
  /\bjak zareagowac\b/i,
  /\bjak to ogarnąć\b/i,
  /\bjak to ogarnac\b/i,
  /\bjak mam odpowiedzieć\b/i,
  /\bjak mam odpowiedziec\b/i,
  /\bwhat should I say\b/i,
  /\bwhat should I do\b/i,
  /\bgive me a plan\b/i,
  /\bhow to respond\b/i,
]

const GOAL_MEDIUM_MARKERS = [
  /\bjak podejść\b/i,
  /\bjak sobie poradzić\b/i,
  /\bhow to solve\b/i,
  /\bhow to deal\b/i,
]

const TOPIC_SWITCH_MARKERS = [
  /\bzmieniam temat\b/i,
  /\binna sprawa\b/i,
  /\bto nie o to chodzi\b/i,
  /\bzapomnij\b/i,
  /\bwróćmy do\b/i,
  /\blet's change topic\b/i,
  /\bforget about\b/i,
  /\bdifferent matter\b/i,
  /\bthat's not what I meant\b/i,
]

const GOAL_CONFIRMATION_MARKERS = [
  /\btak\b/i,
  /\bdokładnie\b/i,
  /\bwłaśnie\b/i,
  /\bo to chodzi\b/i,
  /\byes\b/i,
  /\bexactly\b/i,
  /\bthat's right\b/i,
]

// A v2.3: Canonical goal values
const CANONICAL_GOALS = {
  SCRIPT: "prepare_next_conversation_script",
  CONFLICT: "resolve_conflict_communication",
}

function detectGoalCandidate(userText: string): { value: string | null; confidence: "low" | "medium" | "high" } {
  const lowerText = userText.toLowerCase()
  
  // Check HIGH confidence markers
  for (const pattern of GOAL_HIGH_MARKERS) {
    if (pattern.test(userText)) {
      // A v2.3: Map to canonical goal if it's a plan/script request
      if (/powiedzieć|powiedzieć|odpowiedzieć|odpowiedzieć|say|respond/i.test(lowerText)) {
        return { value: CANONICAL_GOALS.SCRIPT, confidence: "high" }
      }
      if (/rozwiązać|rozwiązać|zareagować|zareagować|conflict|solve/i.test(lowerText)) {
        return { value: CANONICAL_GOALS.CONFLICT, confidence: "high" }
      }
      // Fallback to extracting first sentence
      const sentences = userText.split(/[.!?]+/).filter(s => s.trim().length > 0)
      const goalSentence = sentences[0]?.trim().slice(0, 120) || userText.slice(0, 120)
      return { value: goalSentence, confidence: "high" }
    }
  }
  
  // Check MEDIUM confidence markers
  for (const pattern of GOAL_MEDIUM_MARKERS) {
    if (pattern.test(userText)) {
      const sentences = userText.split(/[.!?]+/).filter(s => s.trim().length > 0)
      const goalSentence = sentences[0]?.trim().slice(0, 120) || userText.slice(0, 120)
      return { value: goalSentence, confidence: "medium" }
    }
  }
  
  // LOW: general venting without outcome
  return { value: null, confidence: "low" }
}

function detectTopicSwitch(userText: string): boolean {
  for (const pattern of TOPIC_SWITCH_MARKERS) {
    if (pattern.test(userText)) {
      return true
    }
  }
  return false
}

function detectGoalConfirmation(userText: string, prevGoalValue: string | null): boolean {
  if (!prevGoalValue) return false
  
  // Check for confirmation markers
  const hasConfirmation = GOAL_CONFIRMATION_MARKERS.some(p => p.test(userText))
  if (!hasConfirmation) return false
  
  // Check for semantic overlap (simple word overlap)
  const prevWords = prevGoalValue.toLowerCase().split(/\s+/).filter(w => w.length > 3)
  const userWords = userText.toLowerCase().split(/\s+/)
  const overlap = prevWords.filter(pw => userWords.some(uw => uw.includes(pw) || pw.includes(uw)))
  
  return overlap.length >= 1
}

function updateGoalLatch(
  prev: GoalLatch | undefined,
  userText: string,
  turnIndex: number
): GoalLatch {
  const defaultLatch: GoalLatch = {
    value: null,
    confidence: undefined,
    locked: false,
    lastUpdatedTurn: 0,
  }
  
  const prevLatch = prev || defaultLatch
  
  // 1) Topic switch -> RESET
  if (detectTopicSwitch(userText)) {
    return {
      value: null,
      confidence: undefined,
      locked: false,
      lastUpdatedTurn: turnIndex,
    }
  }
  
  // 2) If locked, do NOT change (unless topic switch above)
  if (prevLatch.locked) {
    return prevLatch
  }
  
  // 3) Detect new goal candidate
  const candidate = detectGoalCandidate(userText)
  
  // 4) If prev has no value and candidate confidence >= medium -> set
  if (prevLatch.value === null && candidate.value && candidate.confidence !== "low") {
    return {
      value: candidate.value,
      confidence: candidate.confidence,
      locked: candidate.confidence === "high", // HIGH -> lock immediately
      lastUpdatedTurn: turnIndex,
    }
  }
  
  // 5) If prev has value (MEDIUM, not locked), check for confirmation to lock
  if (prevLatch.value && prevLatch.confidence === "medium" && !prevLatch.locked) {
    if (detectGoalConfirmation(userText, prevLatch.value)) {
      return {
        ...prevLatch,
        locked: true,
        lastUpdatedTurn: turnIndex,
      }
    }
  }
  
  // 6) Otherwise, keep prev (don't overwrite existing goal)
  return prevLatch
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INTENT MAPPING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function mapIntent(conversationMode?: string, selectedMove?: string): SessionIntent {
  if (conversationMode === "THERAPEUTIC") return "transformation"
  if (conversationMode === "ACTION_PLANNING") return "planning"
  if (conversationMode === "GENERAL") return "information"
  if (conversationMode === "SYSTEM") return "system"
  
  // Fallback based on move
  if (selectedMove === "resolve") return "planning"
  if (selectedMove === "direct_answer") return "information"
  
  return "support"
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PHASE DETERMINATION (DETERMINISTIC)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function determinePhase(
  turnIndex: number,
  intent: SessionIntent,
  selectedMove?: string,
  insightDepth?: number,
  hasPatternInsight?: boolean
): SessionPhase {
  // Turn 1 is always INTAKE
  if (turnIndex === 1) return SessionPhase.INTAKE
  
  // Information requests often get direct answer
  if (intent === "information") return SessionPhase.CONTEXT_MAPPING
  
  // Resolve move -> RESOLUTION
  if (selectedMove === "resolve") return SessionPhase.RESOLUTION
  
  // Deep insight (depth >= 3) or pattern detected -> INSIGHT_FORMATION
  if ((insightDepth && insightDepth >= 3) || hasPatternInsight) {
    return SessionPhase.INSIGHT_FORMATION
  }
  
  // Default progression
  if (turnIndex >= 5) return SessionPhase.INSIGHT_FORMATION
  
  return SessionPhase.CONTEXT_MAPPING
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPEN QUESTIONS GENERATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function generateOpenQuestions(
  phase: SessionPhase,
  intent: SessionIntent,
  userText: string,
  existingQuestions: string[]
): string[] {
  // Information requests: no questions needed
  if (intent === "information") return []
  
  const questions: string[] = []
  
  switch (phase) {
    case SessionPhase.INTAKE:
      questions.push("Co konkretnie chciałbyś dziś osiągnąć?")
      questions.push("Jaka jest główna stawka w tej sytuacji?")
      break
      
    case SessionPhase.CONTEXT_MAPPING:
      questions.push("Czego konkretnie się obawiasz w tej sytuacji?")
      questions.push("Co już próbowałeś zrobić?")
      break
      
    case SessionPhase.INSIGHT_FORMATION:
      questions.push("Jaki wzorzec się tutaj powtarza?")
      questions.push("Co uruchamia tę reakcję?")
      break
      
    case SessionPhase.RESOLUTION:
      questions.push("Jakie ograniczenia ma plan?")
      questions.push("Co jest realne do zrobienia w pierwszym kroku?")
      break
      
    default:
      break
  }
  
  // Keep max 3, prefer new ones but keep 1 unresolved if available
  const merged = [...questions.slice(0, 2)]
  if (existingQuestions.length > 0 && merged.length < 3) {
    merged.push(existingQuestions[0])
  }
  
  return merged.slice(0, 3)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONSTRAINT DETERMINATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function determineConstraints(phase: SessionPhase, intent: SessionIntent): SnapshotConstraints {
  const base: SnapshotConstraints = {
    allowAdvice: false,
    allowInterpretation: false,
    allowReflection: true,
    forbidGeneralization: true,
    requireDirectReferenceToUserText: true,
    mustAskClarifyingQuestion: false,
    maxResponseBullets: 2,
  }
  
  // Always forbid generalization for transformation/planning/support
  if (intent === "transformation" || intent === "planning" || intent === "support") {
    base.forbidGeneralization = true
  }
  
  // Allow advice only in RESOLUTION or information/planning
  if (phase === SessionPhase.RESOLUTION || intent === "information" || intent === "planning") {
    base.allowAdvice = true
  }
  
  // Allow interpretation in INSIGHT_FORMATION and RESOLUTION
  if (phase === SessionPhase.INSIGHT_FORMATION || phase === SessionPhase.RESOLUTION) {
    base.allowInterpretation = true
  }
  
  // Must ask clarifying question in INTAKE and CONTEXT_MAPPING (unless goal is set)
  if (phase === SessionPhase.INTAKE || phase === SessionPhase.CONTEXT_MAPPING) {
    base.mustAskClarifyingQuestion = true
  }
  
  // Max bullets based on phase
  switch (phase) {
    case SessionPhase.RESOLUTION:
      base.maxResponseBullets = 4
      break
    case SessionPhase.INSIGHT_FORMATION:
      base.maxResponseBullets = 3
      break
    default:
      base.maxResponseBullets = 2
  }
  
  // Information intent: allow advice, no clarifying question needed
  if (intent === "information") {
    base.allowAdvice = true
    base.mustAskClarifyingQuestion = false
  }
  
  return base
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTINUITY EXTRACTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function extractAssistantCommitments(lastAssistantText?: string): string[] {
  if (!lastAssistantText) return []
  
  const commitments: string[] = []
  
  // Extract questions (ends with ?)
  const questions = lastAssistantText.match(/[^.!?]*\?/g)
  if (questions && questions.length > 0) {
    commitments.push(`Pytanie: "${questions[0].trim().slice(0, 60)}"`)
  }
  
  // Extract declarations with "zrobimy", "możemy", "spróbujmy"
  const declarations = lastAssistantText.match(/\b(zrobimy|możemy|spróbujmy|zastanówmy)[^.!?]*/gi)
  if (declarations && declarations.length > 0) {
    commitments.push(`Plan: "${declarations[0].trim().slice(0, 60)}"`)
  }
  
  return commitments.slice(0, 2)
}

function updateUnresolvedThreads(
  prev: SessionSnapshot | null,
  userText: string
): string[] {
  if (!prev || prev.openQuestions.length === 0) return []
  
  const userLower = userText.toLowerCase()
  
  // Check if user answered any open questions
  return prev.openQuestions.filter(q => {
    const qWords = q.toLowerCase().split(/\s+/).filter(w => w.length > 4)
    // If user text contains words from the question, consider it answered
    const answeredCount = qWords.filter(w => userLower.includes(w)).length
    return answeredCount < 2 // Keep if NOT answered
  }).slice(0, 3)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN BUILDER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function buildNextSnapshot(params: BuildSnapshotParams): SessionSnapshot {
  const {
    sessionKey,
    prev,
    userText,
    selectedDomains,
    selectedMove,
    conversationMode,
    insightDetection,
    lastAssistantText,
    nowTs,
  } = params
  
  // 1) Opening user statement
  const openingUserStatement = prev?.openingUserStatement || userText
  
  // 2) Current user statement
  const currentUserStatement = userText
  
  // 3) Turn index
  const turnIndex = prev ? prev.turnIndex + 1 : 1
  
  // 4) Intent
  const intent = mapIntent(conversationMode, selectedMove)
  
  // 5) Phase
  const hasPatternInsight = insightDetection?.type === "pattern" || insightDetection?.category === "integration"
  const phase = determinePhase(
    turnIndex,
    intent,
    selectedMove,
    insightDetection?.depth,
    hasPatternInsight
  )
  
  // 6) Established context
  const entities = extractEntities(userText)
  const facts = extractFacts(userText, entities)
  const userConstraints = extractConstraints(userText)
  
  // Merge with previous context
  const allEntities = [...new Set([...(prev?.establishedContext.entities || []), ...entities])]
  const allFacts = [...new Set([...(prev?.establishedContext.facts || []), ...facts])].slice(0, 6)
  const allConstraints = [...new Set([...(prev?.establishedContext.constraints || []), ...userConstraints])].slice(0, 4)
  
  // 7) Continuity
  const lastAssistantCommitments = extractAssistantCommitments(lastAssistantText)
  const unresolvedThreads = updateUnresolvedThreads(prev, userText)
  
  // 8) Insights
  const insights: SnapshotInsight[] = prev?.insights || []
  if (insightDetection?.isInsight) {
    // v813: Add emotions and bodyLinks from TherapeuticKnowledgeBase
    const matchResult = TherapeuticKnowledgeBase.matchInsight(userText)
    insights.push({
      id: `ins-${turnIndex}-${Date.now()}`,
      type: insightDetection.type || "unknown",
      category: insightDetection.category,
      depth: insightDetection.depth,
      resolved: false,
      emotions: matchResult.emotions.length > 0 ? [...new Set(matchResult.emotions)].slice(0, 5) : undefined,
      bodyLinks: matchResult.bodyLinks.length > 0 ? [...new Set(matchResult.bodyLinks)].slice(0, 4) : undefined,
    })
  }
  
  // 9) Open questions
  const openQuestions = generateOpenQuestions(phase, intent, userText, unresolvedThreads)
  
  // A v2: 10) Recent turns - append user turn (assistant turn is appended in route.ts after LLM response)
  const recentTurns = appendUserTurn(prev?.recentTurns || [], userText)
  
  // A v2: 11) Goal latch - update with goal detection
  const goalLatch = updateGoalLatch(prev?.goalLatch, userText, turnIndex)
  
  // A v2.3: 12) Recall detection
  const recall = computeRecall(userText, prev)
  
  // A v2.3: 13) Cognitive state (literal vs projection split)
  const cognitiveState = computeCognitiveState(userText, prev, turnIndex)
  
  // vB1: 14) Flow control state (conversation phase + repetition guard)
  const flowControl = buildFlowControlState(userText, recall, prev?.flowControl, lastAssistantText)
  
  // v814: 15) Narrative thread summary - persist narrative context
  let narrativeThreadSummary: SessionSnapshot["narrativeThreadSummary"] = undefined
  if (insights.length >= 1) {
    try {
      const narrativeThreads = buildNarrativeThreads(insights as any[]) // Cast to full Insight type
      if (narrativeThreads.length > 0) {
        const mainThread = narrativeThreads[0]
        narrativeThreadSummary = {
          theme: mainThread.theme,
          themeName: mainThread.themeName,
          arc: mainThread.arc,
          emotionalProgression: mainThread.emotionalProgression?.slice(0, 4) || [],
        }
      }
    } catch {
      // Ignore errors in narrative building
    }
  }
  
  // 16) Constraints
  let constraints = determineConstraints(phase, intent)
  
  // A v2: Suppress clarifying question if goal is set and phase >= INSIGHT_FORMATION
  if (goalLatch.value && (phase === SessionPhase.INSIGHT_FORMATION || phase === SessionPhase.RESOLUTION)) {
    constraints = { ...constraints, mustAskClarifyingQuestion: false }
  }
  
  // A v2.3: Goal-latch advice override - when user asks for plan/solution
  if (goalLatch.locked && (
    goalLatch.value === "prepare_next_conversation_script" || 
    goalLatch.value === "resolve_conflict_communication"
  )) {
    constraints = {
      ...constraints,
      allowAdvice: true,
      mustAskClarifyingQuestion: false,
      forbidGeneralization: true, // Keep this true to prevent generic advice
    }
  }
  
  // v922: Build dominant patterns from recent turns
  const dominantPatterns = buildDominantPatterns(recentTurns, prev?.dominantPatterns)
  
  // Build final snapshot
  const snapshot: SessionSnapshot = {
    sessionId: sessionKey,
    turnIndex,
    phase,
    intent,
    goal: goalLatch.value ?? prev?.goal, // A v2: map goal from goalLatch
    openingUserStatement,
    currentUserStatement,
    establishedContext: {
      facts: allFacts,
      constraints: allConstraints,
      entities: allEntities,
    },
    continuity: {
      lastAssistantCommitments,
      unresolvedThreads,
    },
    insights: insights.slice(-5), // Keep last 5 insights
    openQuestions,
    constraints,
    timestamp: nowTs || new Date().toISOString(),
    // A v2: New fields
    recentTurns,
    goalLatch,
    // A v2.3: New fields
    recall: recall.isRecallRequest ? recall : undefined,
    cognitiveState,
    // vB1: Flow control state
    flowControl,
    // v814: Narrative thread summary
    narrativeThreadSummary,
    // v922: Dominant patterns
    dominantPatterns,
  }
  
  console.log(`[SESSION_SNAPSHOT_BUILDER] Built snapshot: turn=${turnIndex}, phase=${phase}, intent=${intent}, goalLatch.locked=${goalLatch.locked}, recentTurns.length=${recentTurns.length}, recall=${recall.isRecallRequest}, cognitiveNeutralize=${cognitiveState?.attribution?.systemShouldNeutralize ?? false}, convPhase=${flowControl.conversationPhase}, repGuard=${flowControl.repetitionGuardTriggered}`)
  
  return snapshot
}

/**
 * A v2: Append assistant turn to snapshot's recentTurns
 * Call this from route.ts AFTER generating final LLM response
 */
export function appendAssistantTurnToSnapshot(snapshot: SessionSnapshot, assistantText: string): SessionSnapshot {
  const sanitized = sanitizeTurnText(assistantText)
  const newTurns = [...snapshot.recentTurns, { role: "assistant" as const, text: sanitized }]
  
  // FIFO: keep max RECENT_TURNS_MAX
  const trimmedTurns = newTurns.length > RECENT_TURNS_MAX 
    ? newTurns.slice(newTurns.length - RECENT_TURNS_MAX)
    : newTurns
  
  return {
    ...snapshot,
    recentTurns: trimmedTurns,
  }
}
