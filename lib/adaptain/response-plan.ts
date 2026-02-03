/**
 * ResponsePlan Contract (OS→LLM→OS Compile)
 *
 * This module provides a deterministic plan for LLM responses,
 * ensuring the response adheres to OS-level constraints.
 */

import type { ConversationMode } from "./os-core"
import type { SessionSnapshot, SnapshotConstraints } from "./session-snapshot"

// ============================================================================
// TYPES
// ============================================================================

export type ResponsePlanMode = "THERAPEUTIC" | "EXPLANATORY" | "DECISION_SUPPORT" | "COGNITIVE_REFLECTIVE"
export type ResponsePlanMove = "clarify" | "narrow" | "reflect" | "stabilize" | "decision"
export type KnowledgePolicy = "knowledge_only" | "needs_knowledge" | "kernel_only"

export interface ResponsePlan {
  owner: "os"
  mode: ResponsePlanMode
  move: ResponsePlanMove
  targetOutcome: string
  questionCount: 0 | 1
  maxSentences: number
  mustMirrorIntent: true
  mustAvoidPhrases: string[]
  mustInclude?: string[]
  knowledgePolicy: KnowledgePolicy
  outputFormat: "plain"
}

// ============================================================================
// BLOCKED PHRASES (limited to specific clichés, not general words)
// ============================================================================

const BLOCKED_PHRASES_PL = [
  "słyszę cię",
  "jestem tu",
  "jestem tu dla ciebie",
  "zatrzymajmy się",
  "możemy zostać przy tym",
  "to ważne, że to mówisz",
  "dziękuję, że się dzielisz",
  "rozumiem, że to trudne",
  "dużo się dzieje",
  "widzę, że to dla ciebie ważne",
]

const BLOCKED_PHRASES_EN = [
  "i hear you",
  "i'm here",
  "i'm here for you",
  "let's pause",
  "we can stay with this",
  "it's important that you're saying this",
  "thank you for sharing",
  "i understand this is difficult",
  "a lot is happening",
  "i can see this is important to you",
]

// ============================================================================
// TARGET OUTCOME TEMPLATES
// ============================================================================

const TARGET_OUTCOMES: Record<ResponsePlanMode, Record<ResponsePlanMove, Record<"pl" | "en", string>>> = {
  THERAPEUTIC: {
    clarify: {
      pl: "Uściślenie intencji użytkownika bez narzucania interpretacji",
      en: "Clarify user intent without imposing interpretation",
    },
    narrow: {
      pl: "Zawężenie do jednego wątku do pogłębienia",
      en: "Narrow to one thread for deeper exploration",
    },
    reflect: {
      pl: "Odzwierciedlenie wzorca lub mechanizmu zauważonego w wypowiedzi",
      en: "Reflect a pattern or mechanism noticed in the message",
    },
    stabilize: {
      pl: "Grounding somatyczny lub regulacyjny",
      en: "Somatic or regulatory grounding",
    },
    decision: {
      pl: "Otwarcie przestrzeni preferencji użytkownika",
      en: "Open the user's preference space",
    },
  },
  EXPLANATORY: {
    clarify: {
      pl: "Wyjaśnienie zakresu pytania użytkownika",
      en: "Clarify the scope of user's question",
    },
    narrow: {
      pl: "Zawężenie do konkretnego aspektu tematu",
      en: "Narrow to specific aspect of the topic",
    },
    reflect: {
      pl: "Połączenie z konceptem lub mechanizmem",
      en: "Connect to concept or mechanism",
    },
    stabilize: {
      pl: "Konsolidacja informacji",
      en: "Information consolidation",
    },
    decision: {
      pl: "Zastosowanie nowej wiedzy",
      en: "Apply new knowledge",
    },
  },
  DECISION_SUPPORT: {
    clarify: {
      pl: "Wydobycie wartości przed rozważaniem opcji",
      en: "Extract values before considering options",
    },
    narrow: {
      pl: "Organizacja przestrzeni decyzyjnej",
      en: "Organize decision space",
    },
    reflect: {
      pl: "Wzorzec w podejmowaniu decyzji",
      en: "Pattern in decision-making",
    },
    stabilize: {
      pl: "Realistyczne uziemienie opcji",
      en: "Realistic grounding of options",
    },
    decision: {
      pl: "Mikro-akcja lub kryterium sukcesu",
      en: "Micro-action or success criteria",
    },
  },
  COGNITIVE_REFLECTIVE: {
    clarify: {
      pl: "Rozróżnienie między wiedzą a samopoznaniem",
      en: "Distinguish between knowledge-seeking and self-understanding",
    },
    narrow: {
      pl: "Wybór między pojęciem a osobistym doświadczeniem",
      en: "Choose between concept and personal experience",
    },
    reflect: {
      pl: "Pytanie zwrotne do siebie",
      en: "Question reflects back to self",
    },
    stabilize: {
      pl: "Grounding w istniejącej wiedzy użytkownika",
      en: "Grounding in user's existing knowledge",
    },
    decision: {
      pl: "Połączenie insight z tożsamością",
      en: "Connect insight to identity",
    },
  },
}

// ============================================================================
// BUILD RESPONSE PLAN
// ============================================================================

export interface BuildResponsePlanParams {
  userMessage: string
  normalizedLang: "pl" | "en"
  os: {
    conversationMode?: ConversationMode | string
    routing?: { move?: string }
    styleGovernor?: { maxSentences?: number }
  } | null
  knowledgeChunksFound: number
  requireKnowledge: boolean
  kernelActionKind?: "KERNEL_REPLY" | "NEEDS_KNOWLEDGE" | "ALLOW_LLM_WITH_KNOWLEDGE"
  snapshot?: SessionSnapshot | null // vA-session-snapshot
}

function mapConversationMode(mode: string | undefined): ResponsePlanMode {
  switch (mode) {
    case "EXPLANATORY":
      return "EXPLANATORY"
    case "DECISION_SUPPORT":
      return "DECISION_SUPPORT"
    case "COGNITIVE_REFLECTIVE":
      return "COGNITIVE_REFLECTIVE"
    case "DEEP_RESPONSE":
      return "THERAPEUTIC" // DEEP_RESPONSE is a variant of THERAPEUTIC
    case "THERAPEUTIC":
    default:
      return "THERAPEUTIC"
  }
}

function mapRoutingMove(move: string | undefined): ResponsePlanMove {
  switch (move) {
    case "clarify":
      return "clarify"
    case "narrow":
      return "narrow"
    case "reflect_mechanism":
      return "reflect"
    case "stabilize":
      return "stabilize"
    case "decision_question":
      return "decision"
    default:
      return "narrow"
  }
}

function determineKnowledgePolicy(params: BuildResponsePlanParams): KnowledgePolicy {
  const { kernelActionKind, requireKnowledge, knowledgeChunksFound } = params

  if (kernelActionKind === "KERNEL_REPLY" || kernelActionKind === "NEEDS_KNOWLEDGE") {
    return "kernel_only"
  }

  if (requireKnowledge && knowledgeChunksFound === 0) {
    return "needs_knowledge"
  }

  return "knowledge_only"
}

function determineQuestionCount(move: ResponsePlanMove, userMessageLength: number): 0 | 1 {
  // Only stabilize moves with short user messages get 0 questions
  if (move === "stabilize" && userMessageLength < 25) {
    return 0
  }
  return 1
}

export function buildResponsePlan(params: BuildResponsePlanParams): ResponsePlan {
  const { userMessage, normalizedLang, os, knowledgeChunksFound, requireKnowledge, kernelActionKind } = params

  const mode = mapConversationMode(os?.conversationMode)
  const move = mapRoutingMove(os?.routing?.move)
  const maxSentences = os?.styleGovernor?.maxSentences ?? 3
  const questionCount = determineQuestionCount(move, userMessage.length)
  const knowledgePolicy = determineKnowledgePolicy(params)

  const targetOutcome =
    TARGET_OUTCOMES[mode]?.[move]?.[normalizedLang] ?? TARGET_OUTCOMES.THERAPEUTIC.narrow[normalizedLang]

  const mustAvoidPhrases = normalizedLang === "pl" ? [...BLOCKED_PHRASES_PL] : [...BLOCKED_PHRASES_EN]

  const plan: ResponsePlan = {
    owner: "os",
    mode,
    move,
    targetOutcome,
    questionCount,
    maxSentences,
    mustMirrorIntent: true,
    mustAvoidPhrases,
    knowledgePolicy,
    outputFormat: "plain",
  }

  console.log("[RESPONSE_PLAN]", {
    mode: plan.mode,
    move: plan.move,
    maxSentences: plan.maxSentences,
    questionCount: plan.questionCount,
    knowledgePolicy: plan.knowledgePolicy,
  })

  return plan
}

// ============================================================================
// PLAN TO LLM INSTRUCTION
// ============================================================================

// ============================================================================
// A v2.3: RECALL OVERRIDE INSTRUCTION
// ============================================================================

export function buildRecallOverrideInstruction(
  snapshot: SessionSnapshot,
  lang: "pl" | "en"
): string | null {
  if (!snapshot.recall?.isRecallRequest) return null
  
  const target = snapshot.recall.recallTarget || "opening"
  let quotedText = ""
  
  // Find the target turn
  if (target === "first_user" || target === "opening") {
    quotedText = snapshot.openingUserStatement || snapshot.currentUserStatement
  } else if (target === "last_user") {
    const lastUser = [...(snapshot.recentTurns || [])].reverse().find(t => t.role === "user")
    quotedText = lastUser?.text || snapshot.currentUserStatement
  } else if (target === "last_assistant") {
    const lastAssistant = [...(snapshot.recentTurns || [])].reverse().find(t => t.role === "assistant")
    quotedText = lastAssistant?.text || ""
  }
  
  // Truncate to max 240 chars for quote
  if (quotedText.length > 240) {
    quotedText = quotedText.slice(0, 237) + "..."
  }
  
  const followUp = lang === "pl"
    ? "Czy chcesz, żebym odniósł się do tego i zaproponował kolejny krok?"
    : "Would you like me to address this and suggest a next step?"
  
  return lang === "pl"
    ? `=== RECALL OVERRIDE (NAJWYŻSZY PRIORYTET) ===
MUSISZ zacząć odpowiedź od cytatu z wiadomości użytkownika:
"${quotedText}"

Następnie zadaj JEDNO pytanie: "${followUp}"

NIE dodawaj nic więcej. NIE interpretuj. NIE dawaj rad.`
    : `=== RECALL OVERRIDE (HIGHEST PRIORITY) ===
You MUST start your response with a quote from the user's message:
"${quotedText}"

Then ask ONE question: "${followUp}"

Do NOT add anything else. Do NOT interpret. Do NOT give advice.`
}

// ============================================================================
// A v2.3: GOAL-LATCH ADVICE OVERRIDE INSTRUCTION
// ============================================================================

export function buildGoalLatchAdviceInstruction(
  snapshot: SessionSnapshot,
  lang: "pl" | "en"
): string | null {
  if (!snapshot.goalLatch?.locked) return null
  if (!snapshot.constraints.allowAdvice) return null
  
  // Get a concrete detail from recentTurns
  const userTurns = (snapshot.recentTurns || []).filter(t => t.role === "user")
  const concreteDetail = userTurns.length > 0 
    ? userTurns[userTurns.length - 1].text.slice(0, 80)
    : snapshot.currentUserStatement.slice(0, 80)
  
  return lang === "pl"
    ? `=== GOAL-LATCH ADVICE MODE (PRIORYTET) ===
Cel użytkownika jest ZABLOKOWANY: ${snapshot.goalLatch.value}

MUSISZ:
1. Podać KONKRETNE wskazówki (2-4 punkty max)
2. Odnieść się do szczegółu: "${concreteDetail}"
3. Zadać MAX JEDNO pytanie (tylko jeśli naprawdę potrzebne)

NIE używaj ogólników typu "spróbuj zapisać myśli". Bądź konkretny.`
    : `=== GOAL-LATCH ADVICE MODE (PRIORITY) ===
User's goal is LOCKED: ${snapshot.goalLatch.value}

You MUST:
1. Provide CONCRETE guidance (2-4 bullet points max)
2. Reference this detail: "${concreteDetail}"
3. Ask MAX ONE question (only if truly needed)

Do NOT use generic advice like "try writing your thoughts". Be specific.`
}

// ============================================================================
// A v2.3: ANTI-GENERIC GUARD INSTRUCTION
// ============================================================================

export function buildAntiGenericGuardInstruction(
  snapshot: SessionSnapshot,
  lang: "pl" | "en"
): string | null {
  if (snapshot.currentUserStatement.length <= 20) return null
  
  // Extract first user turn for anchoring
  const userTurns = (snapshot.recentTurns || []).filter(t => t.role === "user")
  const anchorQuote = userTurns.length > 0
    ? userTurns[userTurns.length - 1].text.slice(0, 60)
    : snapshot.currentUserStatement.slice(0, 60)
  
  return lang === "pl"
    ? `=== ANTI-GENERIC GUARD ===
Twoja odpowiedź MUSI odnosić się do konkretnego szczegółu użytkownika.
Jeśli brakuje odniesienia, ZACZNIJ od: "Powiedziałeś: '${anchorQuote}'"
NIE odpowiadaj ogólnikami.`
    : `=== ANTI-GENERIC GUARD ===
Your response MUST reference a specific detail from the user.
If missing reference, START with: "You said: '${anchorQuote}'"
Do NOT respond with generics.`
}

export function planToLlmInstruction(plan: ResponsePlan, lang: "pl" | "en", snapshotConstraints?: SnapshotConstraints, snapshot?: SessionSnapshot | null): string {
  const mirrorInstructions =
    lang === "pl"
      ? `Pierwsze zdanie MUSI odzwierciedlać intencję użytkownika. Dopuszczalne formy:
- "Pytasz o ..."
- "Chodzi Ci o ..."
- "Zależy Ci na ..."
- lub krótka parafraza z kluczowym słowem z wypowiedzi użytkownika.`
      : `First sentence MUST mirror user intent. Allowed forms:
- "You're asking about ..."
- "You want to know ..."
- "You care about ..."
- or a brief paraphrase with a keyword from the user's message.`

  const forbiddenPhrasesStr = plan.mustAvoidPhrases.map((p) => `"${p}"`).join(", ")

  const questionRule =
    plan.questionCount === 0
      ? lang === "pl"
        ? "NIE zadawaj pytania w tej odpowiedzi."
        : "Do NOT ask any question in this response."
      : lang === "pl"
        ? "Zadaj dokładnie JEDNO pytanie na końcu odpowiedzi."
        : "Ask exactly ONE question at the end of your response."

  // Build snapshot-based constraints section
  let snapshotConstraintsBlock = ""
  if (snapshotConstraints) {
    const constraints: string[] = []
    if (snapshotConstraints.forbidGeneralization) {
      constraints.push(lang === "pl" 
        ? "ZAKAZ ogólników, platytud i szerokich podsumowań. Bądź konkretny."
        : "NO generic advice, platitudes, or broad summaries. Be specific.")
    }
    if (snapshotConstraints.requireDirectReferenceToUserText) {
      constraints.push(lang === "pl"
        ? "WYMAGANE: Zacznij od odniesienia do konkretnej wypowiedzi użytkownika (cytat/parafraza)."
        : "REQUIRED: Start by referencing user's concrete statement (quote/paraphrase).")
    }
    if (snapshotConstraints.mustAskClarifyingQuestion) {
      constraints.push(lang === "pl"
        ? "WYMAGANE: Zadaj dokładnie JEDNO pytanie doprecyzowujące na końcu."
        : "REQUIRED: Ask exactly ONE clarifying question at the end.")
    }
    if (!snapshotConstraints.allowAdvice) {
      constraints.push(lang === "pl"
        ? "NIE dawaj rad ani rozwiązań. Tylko pytaj i eksploruj."
        : "DO NOT give advice or solutions. Only ask and explore.")
    }
    if (snapshotConstraints.maxResponseBullets) {
      constraints.push(lang === "pl"
        ? `Maksymalnie ${snapshotConstraints.maxResponseBullets} punktów/zdań w odpowiedzi.`
        : `Maximum ${snapshotConstraints.maxResponseBullets} bullet points/sentences in response.`)
    }
    if (constraints.length > 0) {
      snapshotConstraintsBlock = lang === "pl"
        ? `\n\nKONSTRAINTY SESJI (PRIORYTET):\n${constraints.map(c => `- ${c}`).join("\n")}`
        : `\n\nSESSION CONSTRAINTS (PRIORITY):\n${constraints.map(c => `- ${c}`).join("\n")}`
    }
  }

  return lang === "pl"
    ? `═══════════════════════════════════════
KONTRAKT ODPOWIEDZI (ResponsePlan)
═══════════════════════════════════════

Jesteś rendererem. Postępuj DOKŁADNIE według tego planu:

TRYB: ${plan.mode}
RUCH: ${plan.move}
CEL: ${plan.targetOutcome}

OGRANICZENIA:
- Maksymalna liczba zdań: ${plan.maxSentences}
- ${questionRule}
- Używaj TYLKO dostarczonych fragmentów wiedzy (Knowledge Chunks).
- ZABRONIONE FRAZY (nie używaj): ${forbiddenPhrasesStr}

MIRROR INTENCJI:
${mirrorInstructions}

FORMAT: prosty tekst, bez markdown, bez emoji.
═══════════════════════════════════════${snapshotConstraintsBlock}`
    : `═══════════════════════════════════════
RESPONSE CONTRACT (ResponsePlan)
═══════════════════════════════════════

You are a renderer. Follow this plan EXACTLY:

MODE: ${plan.mode}
MOVE: ${plan.move}
GOAL: ${plan.targetOutcome}

CONSTRAINTS:
- Maximum sentences: ${plan.maxSentences}
- ${questionRule}
- Use ONLY the provided Knowledge Chunks.
- FORBIDDEN PHRASES (do not use): ${forbiddenPhrasesStr}

INTENT MIRROR:
${mirrorInstructions}

FORMAT: plain text, no markdown, no emoji.
═══════════════════════════════════════${snapshotConstraintsBlock}${buildV23Overrides(snapshot, lang)}`
}

// A v2.3: Build all override instructions
function buildV23Overrides(snapshot: SessionSnapshot | null | undefined, lang: "pl" | "en"): string {
  if (!snapshot) return ""
  
  const parts: string[] = []
  
  // Priority 1: Recall override
  const recallOverride = buildRecallOverrideInstruction(snapshot, lang)
  if (recallOverride) {
    parts.push("\n\n" + recallOverride)
    // Recall is highest priority, skip other overrides
    return parts.join("")
  }
  
  // Priority 2: Goal-latch advice override
  const goalOverride = buildGoalLatchAdviceInstruction(snapshot, lang)
  if (goalOverride) {
    parts.push("\n\n" + goalOverride)
  }
  
  // Priority 3: Anti-generic guard (always append if applicable)
  const antiGeneric = buildAntiGenericGuardInstruction(snapshot, lang)
  if (antiGeneric) {
    parts.push("\n\n" + antiGeneric)
  }
  
  return parts.join("")
}
