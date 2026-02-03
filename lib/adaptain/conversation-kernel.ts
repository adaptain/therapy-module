/**
 * Conversation Kernel v2
 * Hard control layer for AI response constraints.
 * Decides the next move based on context and enforces response rules.
 */

import type { ConversationMode, StyleGovernor } from "./os-core"
import type { DialogueMemory } from "./dialogue-plan"
import type { InsightCategory, InsightDepth } from "./insight"

export type ConversationMove = "ASK" | "STATE" | "GUIDE" | "CRISIS" | "CONTINUE"

export interface DecisionResult {
  mode: ConversationMove
  allowQuestion: boolean
  blockParaphrase: boolean
  maxSentences: number
  conversationContinue: boolean
  nextAction: "continue" | "summarize" | "close"
}

export interface KernelContext {
  userMessage?: string
  lastAssistantMessage?: string
  lastAssistantHadQuestion?: boolean
  silenceMs?: number
  detectedCrisis?: boolean
  repeatedQuestionScore?: number
  currentConversationMode?: ConversationMode
  currentMode?: ConversationMode
  currentAssistantResponse?: string
  currentNextQuestion?: string | null
  userTone?: { label: string; intensity: number } | null
  planTone?: { label: string; intensity: number } | null
  suggestedStage?: string
  insightCategory?: InsightCategory
  insightDepth?: InsightDepth
  dialogueMemory?: DialogueMemory
  language?: "pl" | "en"
  styleGovernor?: StyleGovernor | null
  gateStatus?: string
  insightDetected?: boolean
  sessionStage?: string
  turnNumber?: number
  isFirstTurn?: boolean
  persistentContinuity?: boolean
}

/**
 * Core decision function for conversation flow control.
 * Returns constraints that MUST be enforced on the AI response.
 */
export function decideNextMove(context: KernelContext): DecisionResult {
  const {
    lastAssistantMessage,
    lastAssistantHadQuestion = false,
    silenceMs = 0,
    detectedCrisis = false,
    repeatedQuestionScore = 0,
    gateStatus,
    insightDetected = false,
    sessionStage,
    persistentContinuity = false,
  } = context

  // Crisis mode: supportive statements only, no questions
  if (detectedCrisis) {
    return {
      mode: "CRISIS",
      allowQuestion: false,
      blockParaphrase: true,
      maxSentences: 6,
      conversationContinue: false,
      nextAction: "continue",
    }
  }

  if (persistentContinuity) {
    console.log(
      `[OS_CORE] Persistent continuity active — preventing early summary, gateStatus=${gateStatus}, insightDetected=${insightDetected}`,
    )
    return {
      mode: "CONTINUE",
      allowQuestion: true,
      blockParaphrase: false,
      maxSentences: 3,
      conversationContinue: true,
      nextAction: "continue",
    }
  }

  // If SOFT_ENTRY or no insight detected, and not in closing stage → continue conversation
  const isSoftEntry = gateStatus === "SOFT_ENTRY"
  const isClosing = sessionStage === "closing" || sessionStage === "end"

  if ((isSoftEntry || !insightDetected) && !isClosing) {
    console.log(
      `[OS_CORE] Forcing conversational continuation — SOFT_ENTRY active, gateStatus=${gateStatus}, insightDetected=${insightDetected}`,
    )
    return {
      mode: "CONTINUE",
      allowQuestion: true, // Allow follow-up question for engagement
      blockParaphrase: false,
      maxSentences: 3,
      conversationContinue: true,
      nextAction: "continue",
    }
  }

  // Long silence: user needs space, make a statement
  if (silenceMs > 3000) {
    return {
      mode: "STATE",
      allowQuestion: false,
      blockParaphrase: true,
      maxSentences: 3,
      conversationContinue: false,
      nextAction: "continue",
    }
  }

  // High repetition detected: stop asking, make statement
  if (repeatedQuestionScore > 0.75) {
    return {
      mode: "STATE",
      allowQuestion: false,
      blockParaphrase: true,
      maxSentences: 4,
      conversationContinue: false,
      nextAction: "continue",
    }
  }

  // If last message had a question, don't ask another one
  const lastHadQuestion = lastAssistantHadQuestion || (lastAssistantMessage?.includes("?") ?? false)

  if (lastHadQuestion) {
    return {
      mode: "STATE",
      allowQuestion: false,
      blockParaphrase: true,
      maxSentences: 4,
      conversationContinue: false,
      nextAction: "continue",
    }
  }

  // Default: statement mode, allow paraphrase
  return {
    mode: "STATE",
    allowQuestion: false,
    blockParaphrase: false,
    maxSentences: 4,
    conversationContinue: false,
    nextAction: "continue",
  }
}

/**
 * Applies kernel constraints to the final response text.
 * This is the enforcement layer that ensures kernel decisions are respected.
 */
export function applyKernelConstraints(text: string, decision: DecisionResult): string {
  let result = text

  if (!decision.allowQuestion && decision.mode !== "CONTINUE") {
    // Split into sentences and filter out questions
    const sentences = result.split(/(?<=[.!?])\s+/)
    const filtered = sentences.filter((s) => !s.trim().endsWith("?"))
    result = filtered.join(" ").trim()
  }

  // Limit sentences
  const sentenceMatches = result.match(/[^.!?]+[.!?]+/g) || []
  if (sentenceMatches.length > decision.maxSentences) {
    result = sentenceMatches.slice(0, decision.maxSentences).join(" ").trim()
  }

  return result
}
