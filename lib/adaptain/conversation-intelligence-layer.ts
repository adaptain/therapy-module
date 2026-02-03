/**
 * CONVERSATION INTELLIGENCE LAYER (CIL) - v920
 * 
 * Higher-level abstraction for conversation management that provides:
 * - Intent awareness: what the AI is doing and why
 * - User cognitive stage tracking: where the user is in their process
 * - Session need detection: what the user actually needs
 * - Depth control: how deep to go and how fast
 * - Response purpose: what each response should accomplish
 * 
 * This layer sits above the existing components and orchestrates them
 * to create truly intelligent, adaptive conversation flow.
 */

import { ConversationStructureStage, ConversationPhase, type FlowControlState, type SessionSnapshot } from "./session-snapshot"
import { type SessionGoal, detectSessionGoal, estimateCurrentDepth, determineStructureStage, getPostRevealQuestion } from "./flow-control-utils"
import { type VoiceStyleType } from "./therapeutic-knowledge-base"

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CIL TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * What the AI is currently doing in the conversation
 */
export type ConversationIntent =
  | "RECEIVE_INPUT"      // Initial reception of user message
  | "VALIDATE_EXPERIENCE" // Acknowledging user's feelings/experience
  | "EXPLORE_PATTERNS"    // Looking for patterns and connections
  | "REVEAL_CORE"         // Helping user see core issue
  | "INTEGRATE"           // Connecting insights together
  | "RESOLVE"             // Moving toward resolution/action
  | "CLOSE_SESSION"       // Ending the conversation naturally

/**
 * Where the user is in their cognitive/emotional process
 */
export type UserCognitiveStage =
  | "SURFACE"           // Surface level, initial sharing
  | "EXPLORING"         // Beginning to explore deeper
  | "CORE_PROBLEM"      // At or near the core issue
  | "INTEGRATING"       // Making connections
  | "READY_FOR_ACTION"  // Ready to move forward

/**
 * What the user fundamentally needs from this session
 */
export type SessionNeed =
  | "VENT"       // Need to express and be heard
  | "UNDERSTAND" // Need to understand what's happening
  | "SOLVE"      // Need practical solutions
  | "REGULATE"   // Need emotional regulation support
  | "DECIDE"     // Need help making a decision

/**
 * Controls how fast and deep the conversation goes
 */
export interface DepthController {
  currentDepth: number          // 1-10 scale
  allowedDepth: number          // Maximum depth to reach
  escalationRate: "slow" | "normal" | "aggressive"
  lastDepthChange: number       // Turn when depth last changed
}

/**
 * What this specific response should accomplish
 */
export type ResponsePurpose =
  | "LISTEN"     // Pure listening, minimal response
  | "CLARIFY"    // Asking for clarification
  | "REFLECT"    // Reflecting back what was heard
  | "REFRAME"    // Offering a new perspective
  | "CONFRONT"   // Gently challenging inconsistency
  | "SYNTHESIZE" // Bringing threads together
  | "SUMMARIZE"  // Summarizing progress
  | "CLOSE"      // Closing the conversation

/**
 * The complete Conversation Intelligence Layer state
 */
export interface ConversationIntelligenceLayer {
  intent: ConversationIntent
  userCognitiveStage: UserCognitiveStage
  sessionNeed: SessionNeed
  depth: DepthController
  responsePurpose: ResponsePurpose
  // Metadata
  confidence: number            // 0-1, how confident we are in this assessment
  reasoning: string             // Brief explanation of why we chose this state
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CIL BUILDER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Build CIL from snapshot and current context
 */
export function buildConversationIntelligenceLayer(
  snapshot: SessionSnapshot,
  userText: string,
  insightConfidence: number,
  emotionCount: number,
  prevCIL?: ConversationIntelligenceLayer
): ConversationIntelligenceLayer {
  const flowControl = snapshot.flowControl
  const turnIndex = snapshot.turnIndex
  
  // 1. Determine user cognitive stage
  const userCognitiveStage = determineUserCognitiveStage(
    flowControl?.structureStage,
    insightConfidence,
    turnIndex,
    prevCIL?.userCognitiveStage
  )
  
  // 2. Determine session need (map from existing sessionGoal or detect)
  const sessionNeed = determineSessionNeed(
    flowControl?.sessionGoal,
    userText,
    prevCIL?.sessionNeed
  )
  
  // 3. Build depth controller
  const depth = buildDepthController(
    flowControl?.depthProgression || [],
    userCognitiveStage,
    sessionNeed,
    turnIndex,
    prevCIL?.depth
  )
  
  // 4. Determine conversation intent
  const intent = determineConversationIntent(
    userCognitiveStage,
    flowControl?.conversationPhase,
    insightConfidence,
    turnIndex
  )
  
  // 5. Determine response purpose
  const responsePurpose = determineResponsePurpose(
    intent,
    userCognitiveStage,
    sessionNeed,
    emotionCount,
    prevCIL?.responsePurpose
  )
  
  // 6. Calculate confidence
  const confidence = calculateCILConfidence(
    insightConfidence,
    turnIndex,
    sessionNeed,
    prevCIL?.confidence
  )
  
  // 7. Generate reasoning
  const reasoning = generateCILReasoning(
    intent,
    userCognitiveStage,
    sessionNeed,
    responsePurpose
  )
  
  console.log(`[CIL] Built: intent=${intent}, stage=${userCognitiveStage}, need=${sessionNeed}, purpose=${responsePurpose}`)
  
  return {
    intent,
    userCognitiveStage,
    sessionNeed,
    depth,
    responsePurpose,
    confidence,
    reasoning,
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CIL COMPONENT BUILDERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function determineUserCognitiveStage(
  structureStage: ConversationStructureStage | undefined,
  insightConfidence: number,
  turnIndex: number,
  prevStage?: UserCognitiveStage
): UserCognitiveStage {
  // Map from structure stage
  if (structureStage === ConversationStructureStage.REVEAL) {
    return "CORE_PROBLEM"
  }
  if (structureStage === ConversationStructureStage.INTEGRATE) {
    return "INTEGRATING"
  }
  if (structureStage === ConversationStructureStage.CLOSE) {
    return prevStage === "INTEGRATING" ? "READY_FOR_ACTION" : "INTEGRATING"
  }
  
  // Use insight confidence as indicator
  if (insightConfidence >= 0.6) {
    return "CORE_PROBLEM"
  }
  if (insightConfidence >= 0.3) {
    return "EXPLORING"
  }
  
  // Progressive based on turn count
  if (turnIndex >= 6 && prevStage === "EXPLORING") {
    return "CORE_PROBLEM"
  }
  if (turnIndex >= 3) {
    return "EXPLORING"
  }
  
  return "SURFACE"
}

function determineSessionNeed(
  sessionGoal: SessionGoal | undefined,
  userText: string,
  prevNeed?: SessionNeed
): SessionNeed {
  // Map from existing session goal
  if (sessionGoal === "venting") return "VENT"
  if (sessionGoal === "problem_solving") return "SOLVE"
  if (sessionGoal === "insight_seeking") return "UNDERSTAND"
  if (sessionGoal === "support") return "REGULATE"
  if (sessionGoal === "exploration") return "UNDERSTAND"
  
  // Detect from text if no goal set
  const lowerText = userText.toLowerCase()
  
  if (/muszę się wygadać|chcę wyrzucić|potrzebuję przestrzeni/i.test(lowerText)) {
    return "VENT"
  }
  if (/co mam zrobić|jak rozwiązać|potrzebuję planu/i.test(lowerText)) {
    return "SOLVE"
  }
  if (/nie wiem czy|nie mogę się zdecydować|wahanie|wybrać/i.test(lowerText)) {
    return "DECIDE"
  }
  if (/czuję się źle|potrzebuję się uspokoić|nie daję rady/i.test(lowerText)) {
    return "REGULATE"
  }
  
  return prevNeed || "UNDERSTAND"
}

function buildDepthController(
  depthProgression: number[],
  userCognitiveStage: UserCognitiveStage,
  sessionNeed: SessionNeed,
  turnIndex: number,
  prevDepth?: DepthController
): DepthController {
  const currentDepth = depthProgression.length > 0 
    ? depthProgression[depthProgression.length - 1]
    : 1
  
  // Determine allowed depth based on user stage and need
  let allowedDepth = 5 // default
  if (userCognitiveStage === "CORE_PROBLEM") allowedDepth = 8
  if (userCognitiveStage === "INTEGRATING") allowedDepth = 10
  if (sessionNeed === "VENT") allowedDepth = Math.max(allowedDepth, 7) // Allow deep venting
  if (sessionNeed === "REGULATE") allowedDepth = Math.min(allowedDepth, 5) // Keep regulated
  
  // Determine escalation rate
  let escalationRate: "slow" | "normal" | "aggressive" = "normal"
  if (sessionNeed === "VENT") escalationRate = "slow" // Let them vent, don't push
  if (sessionNeed === "SOLVE" && turnIndex > 5) escalationRate = "aggressive" // Push toward solution
  if (userCognitiveStage === "SURFACE" && turnIndex < 3) escalationRate = "slow"
  
  return {
    currentDepth,
    allowedDepth,
    escalationRate,
    lastDepthChange: prevDepth?.lastDepthChange || turnIndex,
  }
}

function determineConversationIntent(
  userCognitiveStage: UserCognitiveStage,
  conversationPhase: ConversationPhase | undefined,
  insightConfidence: number,
  turnIndex: number
): ConversationIntent {
  // Phase-based override
  if (conversationPhase === ConversationPhase.CLOSING) {
    return "CLOSE_SESSION"
  }
  if (conversationPhase === ConversationPhase.INTEGRATION) {
    return "INTEGRATE"
  }
  
  // Stage-based intent
  switch (userCognitiveStage) {
    case "SURFACE":
      return turnIndex <= 1 ? "RECEIVE_INPUT" : "VALIDATE_EXPERIENCE"
    case "EXPLORING":
      return "EXPLORE_PATTERNS"
    case "CORE_PROBLEM":
      return insightConfidence >= 0.5 ? "REVEAL_CORE" : "EXPLORE_PATTERNS"
    case "INTEGRATING":
      return "INTEGRATE"
    case "READY_FOR_ACTION":
      return "RESOLVE"
    default:
      return "RECEIVE_INPUT"
  }
}

function determineResponsePurpose(
  intent: ConversationIntent,
  userCognitiveStage: UserCognitiveStage,
  sessionNeed: SessionNeed,
  emotionCount: number,
  prevPurpose?: ResponsePurpose
): ResponsePurpose {
  // Avoid repeating same purpose
  const avoidRepeat = (purpose: ResponsePurpose) => 
    prevPurpose === purpose && purpose !== "LISTEN" && purpose !== "REFLECT"
  
  // Intent-based default
  switch (intent) {
    case "RECEIVE_INPUT":
      return "LISTEN"
    case "VALIDATE_EXPERIENCE":
      return emotionCount > 0 ? "REFLECT" : "CLARIFY"
    case "EXPLORE_PATTERNS":
      return avoidRepeat("CLARIFY") ? "REFLECT" : "CLARIFY"
    case "REVEAL_CORE":
      return sessionNeed === "VENT" ? "REFLECT" : "REFRAME"
    case "INTEGRATE":
      return "SYNTHESIZE"
    case "RESOLVE":
      return avoidRepeat("SUMMARIZE") ? "SYNTHESIZE" : "SUMMARIZE"
    case "CLOSE_SESSION":
      return "CLOSE"
    default:
      return "REFLECT"
  }
}

function calculateCILConfidence(
  insightConfidence: number,
  turnIndex: number,
  sessionNeed: SessionNeed,
  prevConfidence?: number
): number {
  let confidence = 0.5 // baseline
  
  // More turns = more confidence in assessment
  if (turnIndex >= 3) confidence += 0.1
  if (turnIndex >= 5) confidence += 0.1
  
  // Clear session need = higher confidence
  if (sessionNeed !== "UNDERSTAND") confidence += 0.1
  
  // High insight confidence boosts CIL confidence
  confidence += insightConfidence * 0.2
  
  // Smooth with previous
  if (prevConfidence) {
    confidence = confidence * 0.7 + prevConfidence * 0.3
  }
  
  return Math.min(Math.max(confidence, 0.3), 0.95)
}

function generateCILReasoning(
  intent: ConversationIntent,
  userCognitiveStage: UserCognitiveStage,
  sessionNeed: SessionNeed,
  responsePurpose: ResponsePurpose
): string {
  const needLabel: Record<SessionNeed, string> = {
    VENT: "potrzebuje się wygadać",
    UNDERSTAND: "szuka zrozumienia",
    SOLVE: "szuka rozwiązania",
    REGULATE: "potrzebuje regulacji emocji",
    DECIDE: "potrzebuje pomocy w decyzji",
  }
  
  const stageLabel: Record<UserCognitiveStage, string> = {
    SURFACE: "na poziomie powierzchownym",
    EXPLORING: "eksploruje temat",
    CORE_PROBLEM: "przy sednie problemu",
    INTEGRATING: "integruje wnioski",
    READY_FOR_ACTION: "gotowy do działania",
  }
  
  return `Użytkownik ${needLabel[sessionNeed]}, jest ${stageLabel[userCognitiveStage]}. Odpowiedź ma na celu: ${responsePurpose.toLowerCase()}.`
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CIL PROMPT INJECTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Generate prompt injection text from CIL state
 */
export function buildCILPromptInjection(cil: ConversationIntelligenceLayer, lang: "pl" | "en" = "pl"): string {
  const purposeInstructions: Record<ResponsePurpose, { pl: string; en: string }> = {
    LISTEN: {
      pl: "Słuchaj uważnie. Minimalna odpowiedź. Nie dawaj rad.",
      en: "Listen carefully. Minimal response. Don't give advice.",
    },
    CLARIFY: {
      pl: "Zadaj JEDNO precyzyjne pytanie wyjaśniające. Nie interpretuj.",
      en: "Ask ONE precise clarifying question. Don't interpret.",
    },
    REFLECT: {
      pl: "Odzwierciedl to, co usłyszałeś. Użyj słów użytkownika. Pokaż, że rozumiesz.",
      en: "Reflect what you heard. Use user's words. Show understanding.",
    },
    REFRAME: {
      pl: "Zaproponuj nową perspektywę. Delikatnie. Nie narzucaj.",
      en: "Offer a new perspective. Gently. Don't impose.",
    },
    CONFRONT: {
      pl: "Delikatnie wskaż sprzeczność lub wzorzec. Z szacunkiem.",
      en: "Gently point out contradiction or pattern. With respect.",
    },
    SYNTHESIZE: {
      pl: "Połącz wątki. Pokaż powiązania między tym, co zostało powiedziane.",
      en: "Connect threads. Show connections between what was said.",
    },
    SUMMARIZE: {
      pl: "Podsumuj kluczowe punkty sesji. Co zostało odkryte.",
      en: "Summarize key session points. What was discovered.",
    },
    CLOSE: {
      pl: "Zamknij sesję naturalnie. Doceń pracę użytkownika.",
      en: "Close session naturally. Appreciate user's work.",
    },
  }
  
  const needInstructions: Record<SessionNeed, { pl: string; en: string }> = {
    VENT: {
      pl: "Użytkownik potrzebuje przestrzeni do wyrażenia emocji. NIE dawaj rad. NIE rozwiązuj. Słuchaj.",
      en: "User needs space to express emotions. DON'T give advice. DON'T solve. Listen.",
    },
    UNDERSTAND: {
      pl: "Użytkownik szuka zrozumienia. Pomagaj odkrywać, nie dawaj gotowych odpowiedzi.",
      en: "User seeks understanding. Help discover, don't give ready answers.",
    },
    SOLVE: {
      pl: "Użytkownik szuka rozwiązania. Możesz zaproponować konkretne kroki, ALE najpierw upewnij się, że rozumiesz problem.",
      en: "User seeks solution. You can suggest concrete steps, BUT first ensure you understand the problem.",
    },
    REGULATE: {
      pl: "Użytkownik potrzebuje regulacji emocji. Stabilizuj. Waliduj. Uziemiaj. Nie pogłębiaj zbyt szybko.",
      en: "User needs emotional regulation. Stabilize. Validate. Ground. Don't deepen too fast.",
    },
    DECIDE: {
      pl: "Użytkownik potrzebuje pomocy w decyzji. Pomagaj rozważyć opcje, NIE decyduj za niego.",
      en: "User needs help deciding. Help weigh options, DON'T decide for them.",
    },
  }
  
  const depthInstruction = cil.depth.escalationRate === "slow"
    ? (lang === "pl" ? "Tempo: WOLNE. Nie przyspieszaj. Nie pogłębiaj zbyt szybko." : "Pace: SLOW. Don't rush. Don't deepen too fast.")
    : cil.depth.escalationRate === "aggressive"
    ? (lang === "pl" ? "Tempo: Możesz delikatnie przyspieszać w kierunku sedna/rozwiązania." : "Pace: You can gently accelerate toward core/solution.")
    : (lang === "pl" ? "Tempo: NORMALNE. Podążaj za użytkownikiem." : "Pace: NORMAL. Follow the user.")
  
  return `╔══════════════════════════════════════════════════════════════╗
║  CONVERSATION INTELLIGENCE LAYER (CIL v920)                  ║
╠══════════════════════════════════════════════════════════════╣
║  INTENT: ${cil.intent.padEnd(20)}                            ║
║  USER STAGE: ${cil.userCognitiveStage.padEnd(17)}                         ║
║  SESSION NEED: ${cil.sessionNeed.padEnd(15)}                           ║
║  RESPONSE PURPOSE: ${cil.responsePurpose.padEnd(11)}                      ║
║  DEPTH: ${cil.depth.currentDepth}/${cil.depth.allowedDepth} (${cil.depth.escalationRate})${" ".repeat(30)}║
║  CONFIDENCE: ${(cil.confidence * 100).toFixed(0)}%${" ".repeat(38)}║
╚══════════════════════════════════════════════════════════════╝

${lang === "pl" ? "TWOJA ŚWIADOMOŚĆ:" : "YOUR AWARENESS:"}
${cil.reasoning}

${lang === "pl" ? "INSTRUKCJA ODPOWIEDZI:" : "RESPONSE INSTRUCTION:"}
${purposeInstructions[cil.responsePurpose][lang]}

${lang === "pl" ? "KONTEKST POTRZEBY:" : "NEED CONTEXT:"}
${needInstructions[cil.sessionNeed][lang]}

${depthInstruction}

${cil.userCognitiveStage === "CORE_PROBLEM" ? `
${lang === "pl" ? "PYTANIE INTEGRUJĄCE PO ODKRYCIU (v923):" : "POST-REVEAL INTEGRATION QUESTION (v923):"}
${getPostRevealQuestion(lang)}
` : ""}
${lang === "pl" ? "ZAKAZY:" : "PROHIBITIONS:"}
- ${lang === "pl" ? "NIE używaj schematycznych fraz ('Rozumiem', 'To trudne', 'Dziękuję za podzielenie się')" : "DON'T use schematic phrases ('I understand', 'That's hard', 'Thank you for sharing')"}
- ${lang === "pl" ? "NIE powtarzaj poprzednich ruchów" : "DON'T repeat previous moves"}
- ${lang === "pl" ? "NIE ignoruj instrukcji orchestratora jeśli jest" : "DON'T ignore orchestrator instruction if present"}`
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CIL VOICE STYLE MAPPING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Map CIL state to recommended voice style
 */
export function cilToVoiceStyle(cil: ConversationIntelligenceLayer): VoiceStyleType {
  switch (cil.responsePurpose) {
    case "LISTEN":
    case "REFLECT":
      return "validating"
    case "CLARIFY":
      return "curious"
    case "REFRAME":
      return "reframing"
    case "CONFRONT":
      return "confronting"
    case "SYNTHESIZE":
    case "SUMMARIZE":
      return "reflective"
    case "CLOSE":
      return "affirming"
    default:
      return "validating"
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
