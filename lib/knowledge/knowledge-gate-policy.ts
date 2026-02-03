/**
 * Knowledge Gate Policy v3
 * Determines when knowledge chunks are required vs when OS kernel templates can be used
 * PATCH: Added direct definition pattern detection
 */

import type { ConversationMode, NextBestMove } from "@/lib/adaptain/os-core"

export interface KnowledgePolicyParams {
  conversationMode: ConversationMode
  routingMove: NextBestMove
  requestedMode?: "chat" | "resolution"
  userMessage?: string
}

// Patterns that indicate user explicitly asking for strategy/advice
const DECISION_STRATEGY_PATTERNS = [
  "co mam zrobić",
  "co mam zrobic",
  "co powinienem",
  "co powinnam",
  "co wybrać",
  "co wybrac",
  "najlepsze rozwiązanie",
  "najlepsze rozwiazanie",
  "jak powinienem",
  "jak powinnam",
  "doradź mi",
  "doradz mi",
  "what should i do",
  "what's the best",
  "best solution",
  "advise me",
]

const DEFINITION_EXPLANATION_PATTERNS = [
  // Polish
  "czym jest",
  "co to jest",
  "co to",
  "wytłumacz",
  "wytlumacz",
  "wyjaśnij",
  "wyjasni",
  "opisz mi",
  "opisz",
  "definicja",
  "na czym polega",
  "jak działa",
  "jak dziala",
  "skąd się bierze",
  "skad sie bierze",
  "mechanizm",
  "dlaczego tak się dzieje",
  // English
  "what is",
  "explain",
  "describe",
  "definition of",
  "how does",
  "why does",
  "mechanism",
  "tell me about",
]

/**
 * Detects if userMessage contains definition/explanation request
 * These ALWAYS require knowledge regardless of detected conversation mode
 */
function isDefinitionRequest(userMessage: string): boolean {
  const lower = userMessage.toLowerCase()
  for (const pattern of DEFINITION_EXPLANATION_PATTERNS) {
    if (lower.includes(pattern)) {
      return true
    }
  }
  return false
}

/**
 * Determines if knowledge chunks are required for this interaction
 * Returns true if knowledge is needed, false if OS kernel templates can handle it
 */
export function shouldRequireKnowledge(
  params: KnowledgePolicyParams | { gateStatus: string; chunks?: any[] },
): boolean {
  // Handle simple gateStatus check
  if ("gateStatus" in params && !("conversationMode" in params)) {
    return params.gateStatus !== "PASS"
  }

  const fullParams = params as KnowledgePolicyParams
  const { conversationMode, routingMove, requestedMode, userMessage } = fullParams

  // Always require knowledge for resolution mode
  if (requestedMode === "resolution") {
    return true
  }

  if (userMessage && isDefinitionRequest(userMessage)) {
    console.log(`[KNOWLEDGE_POLICY] Definition request detected in: "${userMessage.slice(0, 50)}..."`)
    return true
  }

  // Always require knowledge for EXPLANATORY mode (psychoeducation)
  if (conversationMode === "EXPLANATORY") {
    return true
  }

  // For DECISION_SUPPORT: require knowledge only if user explicitly asks for strategy
  if (conversationMode === "DECISION_SUPPORT") {
    if (userMessage) {
      const lower = userMessage.toLowerCase()
      for (const pattern of DECISION_STRATEGY_PATTERNS) {
        if (lower.includes(pattern)) {
          return true
        }
      }
    }
    return false
  }

  // THERAPEUTIC moves do NOT require knowledge — kernel templates are sufficient
  if (conversationMode === "THERAPEUTIC" || conversationMode === "DEEP_RESPONSE") {
    const therapeuticMoves: NextBestMove[] = ["clarify", "narrow", "stabilize", "reflect_mechanism"]
    if (therapeuticMoves.includes(routingMove)) {
      return false
    }
    if (routingMove === "decision_question" && userMessage) {
      const lower = userMessage.toLowerCase()
      for (const pattern of DECISION_STRATEGY_PATTERNS) {
        if (lower.includes(pattern)) {
          return true
        }
      }
    }
    return false
  }

  // SYSTEM_IDENTITY and META_EVALUATION: allow kernel fallback
  if (conversationMode === "SYSTEM_IDENTITY" || conversationMode === "META_EVALUATION") {
    return false
  }

  return true
}

/**
 * Returns a human-readable explanation of why knowledge is/isn't required
 */
export function explainKnowledgePolicy(params: KnowledgePolicyParams): string {
  const { conversationMode, routingMove, requestedMode, userMessage } = params
  const required = shouldRequireKnowledge(params)

  if (requestedMode === "resolution") {
    return "Knowledge required: resolution mode always needs grounding"
  }

  if (userMessage && isDefinitionRequest(userMessage)) {
    return "Knowledge required: definition/explanation request detected"
  }

  if (conversationMode === "EXPLANATORY") {
    return "Knowledge required: psychoeducation needs factual grounding"
  }

  if (conversationMode === "DECISION_SUPPORT") {
    return required
      ? "Knowledge required: explicit strategy/advice request detected"
      : "Knowledge not required: general decision exploration, kernel can handle"
  }

  if (conversationMode === "THERAPEUTIC" || conversationMode === "DEEP_RESPONSE") {
    return `Knowledge not required: ${routingMove} is a therapeutic move, kernel templates available`
  }

  return required
    ? "Knowledge required: default policy for this mode"
    : "Knowledge not required: kernel fallback available"
}
