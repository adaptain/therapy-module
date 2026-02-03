/**
 * OS Kernel v3 — Deterministic Templates for OS-driven conversation moves
 * No LLM required for basic therapeutic moves (clarify/narrow/stabilize/reflect)
 * PATCH: Added definition detection + improved templates + SOFT_ENTRY for full mode
 */

import type { NextBestMove, ConversationMode, OsKernelParams } from "@/lib/adaptain/os-core"
import { shouldKernelDecide, OS_CORE_STATE } from "@/lib/adaptain/os-core"

// ============================================================================
// TYPES
// ============================================================================

export type OsKernelAction =
  | { kind: "KERNEL_REPLY"; text: string; reason: string; meta?: typeof OS_CORE_STATE }
  | { kind: "NEEDS_KNOWLEDGE"; text: string; reason: string; meta?: typeof OS_CORE_STATE }
  | { kind: "ALLOW_LLM_WITH_KNOWLEDGE"; reason: string; meta?: typeof OS_CORE_STATE }
  | { kind: "SOFT_ENTRY"; text: string; reason: string; meta?: typeof OS_CORE_STATE }

// ============================================================================
// DEFINITION DETECTION (for NEEDS_KNOWLEDGE routing)
// ============================================================================

const DEFINITION_PATTERNS_PL = [
  "czym jest",
  "co to jest",
  "co to",
  "wytłumacz",
  "wytlumacz",
  "wyjaśnij",
  "wyjasni",
  "opisz",
  "definicja",
  "na czym polega",
  "jak działa",
  "skąd się bierze",
  "mechanizm",
]

const DEFINITION_PATTERNS_EN = ["what is", "explain", "describe", "definition", "how does", "why does", "mechanism"]

function isDefinitionQuestion(text: string, lang: "pl" | "en"): boolean {
  const lower = text.toLowerCase()
  const patterns = lang === "pl" ? DEFINITION_PATTERNS_PL : DEFINITION_PATTERNS_EN
  return patterns.some((p) => lower.includes(p))
}

// ============================================================================
// DETERMINISTIC TEMPLATES (Polish-first) — CLICHÉ REMOVED
// ============================================================================

const CLARIFY_TEMPLATES_PL = [
  "Co dokładnie się wtedy wydarzyło?",
  "Kto konkretnie był w to zaangażowany?",
  "Kiedy dokładnie to nastąpiło?",
  "Co miałeś/aś na myśli?",
]

const CLARIFY_TEMPLATES_EN = [
  "What exactly happened then?",
  "Who specifically was involved?",
  "When exactly did this happen?",
  "What did you mean by that?",
]

const NARROW_TEMPLATES_PL = [
  "Który moment był dla Ciebie najsilniejszy?",
  "Co z tego chcesz najpierw zbadać?",
  "Gdzie to czujesz — w ciele, myślach, czy emocjach?",
  "Który aspekt jest teraz najważniejszy?",
]

const NARROW_TEMPLATES_EN = [
  "Which moment was strongest for you?",
  "What from this would you like to explore first?",
  "Where do you feel this — body, thoughts, or emotions?",
  "Which aspect is most important now?",
]

const STABILIZE_TEMPLATES_PL = [
  "Jak teraz oddychasz?",
  "Co widzisz wokół siebie w tej chwili?",
  "Co możesz zrobić, żeby poczuć się trochę stabilniej?",
  "Jak reaguje Twoje ciało, gdy o tym mówisz?",
]

const STABILIZE_TEMPLATES_EN = [
  "How are you breathing now?",
  "What do you see around you right now?",
  "What can you do to feel a bit more stable?",
  "How is your body responding as you talk about this?",
]

const REFLECT_MECHANISM_TEMPLATES_PL = [
  "Czy to zdarza się Ci często w podobnych sytuacjach?",
  "Skąd to się bierze, jak myślisz?",
  "Rozpoznajesz to uczucie z innych momentów?",
  "Przed czym to mogłoby Cię chronić?",
]

const REFLECT_MECHANISM_TEMPLATES_EN = [
  "Does this happen often in similar situations?",
  "Where do you think this comes from?",
  "Do you recognize this feeling from other moments?",
  "What could this be protecting you from?",
]

const DECISION_QUESTION_TEMPLATES_PL = [
  "Jakie widzisz opcje?",
  "Jaki byłby najmniejszy możliwy krok?",
  "Co by się stało, gdybyś wybrał/a jedną z opcji?",
  "Co musiałoby się zmienić, żebyś wiedział/a, którą drogę wybrać?",
]

const DECISION_QUESTION_TEMPLATES_EN = [
  "What options do you see?",
  "What would be the smallest possible step?",
  "What would happen if you chose one option?",
  "What would need to change for you to know which path to take?",
]

const NEEDS_KNOWLEDGE_TEMPLATES_PL = [
  "Żeby odpowiedzieć precyzyjnie, potrzebuję więcej kontekstu. Czego dokładnie dotyczy Twoje pytanie?",
  "To wymaga konkretnej wiedzy. Powiedz mi więcej — co chcesz zrozumieć?",
]

const NEEDS_KNOWLEDGE_TEMPLATES_EN = [
  "To answer precisely, I need more context. What exactly is your question about?",
  "This requires specific knowledge. Tell me more — what do you want to understand?",
]

// ============================================================================
// SOFT ENTRY DETECTION (for casual greetings in full mode)
// ============================================================================

const SOFT_ENTRY_PATTERNS_PL = [
  "spokojny dzień",
  "spokojny dziś",
  "dobry dzień",
  "dzień dobry",
  "hej",
  "cześć",
  "siema",
  "witaj",
  "elo",
]

const SOFT_ENTRY_PATTERNS_EN = ["good day", "hello", "hi there", "hey", "peaceful day", "calm day"]

function isSoftEntry(text: string, lang: "pl" | "en"): boolean {
  const lower = text.toLowerCase().trim()
  const patterns = lang === "pl" ? SOFT_ENTRY_PATTERNS_PL : SOFT_ENTRY_PATTERNS_EN

  // Check if message is short and matches soft entry pattern
  if (lower.length > 50) return false // Too long for soft entry

  return patterns.some((p) => lower.includes(p))
}

const SOFT_ENTRY_RESPONSES_PL = [
  "Rozumiem. Spokojny dzień — cieszę się, że jesteś.",
  "Tak, spokojnie. Co chcesz dziś poruszyć?",
  "Dzień dobry. O czym chcesz porozmawiać?",
]

const SOFT_ENTRY_RESPONSES_EN = [
  "I understand. A peaceful day — glad you're here.",
  "Yes, calmly. What would you like to talk about today?",
  "Good day. What's on your mind?",
]

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function pickTemplate(templates: string[]): string {
  return templates[Math.floor(Math.random() * templates.length)]
}

function getTemplatesForMove(move: NextBestMove, lang: "pl" | "en"): string[] {
  const templates: Record<NextBestMove, { pl: string[]; en: string[] }> = {
    clarify: { pl: CLARIFY_TEMPLATES_PL, en: CLARIFY_TEMPLATES_EN },
    narrow: { pl: NARROW_TEMPLATES_PL, en: NARROW_TEMPLATES_EN },
    stabilize: { pl: STABILIZE_TEMPLATES_PL, en: STABILIZE_TEMPLATES_EN },
    reflect_mechanism: { pl: REFLECT_MECHANISM_TEMPLATES_PL, en: REFLECT_MECHANISM_TEMPLATES_EN },
    decision_question: { pl: DECISION_QUESTION_TEMPLATES_PL, en: DECISION_QUESTION_TEMPLATES_EN },
  }
  return templates[move][lang]
}

function getNeedsKnowledgeTemplate(lang: "pl" | "en"): string {
  return lang === "pl" ? pickTemplate(NEEDS_KNOWLEDGE_TEMPLATES_PL) : pickTemplate(NEEDS_KNOWLEDGE_TEMPLATES_EN)
}

// ============================================================================
// MAIN KERNEL FUNCTION
// ============================================================================

export function runOsKernel(params: OsKernelParams): OsKernelAction {
  const { ctx, userMessage, language, knowledgeChunksFound, requestedMode } = params

  const conversationMode: ConversationMode = ctx?.conversationMode ?? "THERAPEUTIC"
  const routingMove: NextBestMove = ctx?.routing?.move ?? "narrow"

  console.log(
    `[OS_KERNEL] { move: "${routingMove}", conversationMode: "${conversationMode}", chunksFound: ${knowledgeChunksFound}, requestedMode: "${requestedMode || "chat"}", fullMode: ${shouldKernelDecide()} }`,
  )

  if (shouldKernelDecide() && isSoftEntry(userMessage, language)) {
    const responses = language === "pl" ? SOFT_ENTRY_RESPONSES_PL : SOFT_ENTRY_RESPONSES_EN
    const text = responses[Math.floor(Math.random() * responses.length)]

    console.log(`[OS_KERNEL_TERMINAL] SOFT_ENTRY triggered for: "${userMessage.slice(0, 40)}..."`)

    return {
      kind: "SOFT_ENTRY",
      text,
      reason: "Kernel terminal decision: casual greeting in full execution mode",
      meta: OS_CORE_STATE,
    }
  }

  // CASE 0: No knowledge chunks available
  if (knowledgeChunksFound === 0) {
    if (isDefinitionQuestion(userMessage, language)) {
      const text = getNeedsKnowledgeTemplate(language)
      console.log(`[OS_KERNEL] Definition question detected: "${userMessage.slice(0, 40)}..."`)
      return {
        kind: "NEEDS_KNOWLEDGE",
        text,
        reason: `Definition/explanation question detected, no knowledge chunks available`,
        meta: OS_CORE_STATE,
      }
    }

    // A.1: THERAPEUTIC or DEEP_RESPONSE mode — use kernel templates (NO LLM)
    if (conversationMode === "THERAPEUTIC" || conversationMode === "DEEP_RESPONSE") {
      const templates = getTemplatesForMove(routingMove, language)
      const text = pickTemplate(templates)

      return {
        kind: "KERNEL_REPLY",
        text,
        reason: `No knowledge chunks, using deterministic ${routingMove} template for ${conversationMode} mode`,
        meta: OS_CORE_STATE,
      }
    }

    // A.2: EXPLANATORY or DECISION_SUPPORT — needs knowledge, soft-block
    if (conversationMode === "EXPLANATORY" || conversationMode === "DECISION_SUPPORT") {
      const text = getNeedsKnowledgeTemplate(language)

      return {
        kind: "NEEDS_KNOWLEDGE",
        text,
        reason: `${conversationMode} mode requires knowledge chunks, none found`,
        meta: OS_CORE_STATE,
      }
    }

    // A.3: Other modes (SYSTEM_IDENTITY, META_EVALUATION) — use clarify template
    const templates = getTemplatesForMove("clarify", language)
    const text = pickTemplate(templates)

    return {
      kind: "KERNEL_REPLY",
      text,
      reason: `No knowledge chunks, using clarify fallback for ${conversationMode} mode`,
      meta: OS_CORE_STATE,
    }
  }

  // CASE B: Knowledge chunks available — allow LLM with strict instruction
  return {
    kind: "ALLOW_LLM_WITH_KNOWLEDGE",
    reason: `${knowledgeChunksFound} knowledge chunks available, LLM may synthesize`,
    meta: OS_CORE_STATE,
  }
}
