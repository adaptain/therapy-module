import type { FlowMode } from "./session-memory"

// ============================================================================
// TYPES
// ============================================================================

export interface AIMemoryEntry {
  turnIndex: number
  text: string
  question: string | null
  emotionalTone: string
  topic: string | null
  timestamp: number
}

export interface UserMemoryEntry {
  turnIndex: number
  text: string
  emotionalLabel: string
  topic: string | null
  isInsight: boolean
  insightDepth: number
  timestamp: number
}

export interface ContextCoherenceResult {
  isCoherent: boolean
  coherenceScore: number // 0-1
  issues: ContextIssue[]
  suggestions: string[]
}

export interface ContextIssue {
  type: "topic_drift" | "emotional_mismatch" | "thread_abandoned" | "question_repetition" | "pace_violation"
  severity: "low" | "medium" | "high"
  description: string
  remediation: string
}

export interface QuestionFitResult {
  fits: boolean
  fitScore: number // 0-1
  reason: string
  alternativeQuestion: string | null
}

export interface ContextBridgeInstruction {
  shouldBridge: boolean
  bridgeType: "continuation" | "acknowledgment" | "emotional_validation" | "topic_link" | "none"
  bridgePhrase: string
  referenceQuote: string | null
}

export interface DeepContextState {
  aiMemory: AIMemoryEntry[]
  userMemory: UserMemoryEntry[]
  lastEmotionalTone: string
  dominantTopic: string | null
  turnCount: number
  lastQuestionAsked: string | null
  unansweredQuestions: string[]
}

// ============================================================================
// CONSTANTS
// ============================================================================

const MAX_AI_MEMORY = 3
const MAX_USER_MEMORY = 5
const COHERENCE_THRESHOLD = 0.6
const FIT_THRESHOLD = 0.5

// Emotional continuity patterns
const EMOTIONAL_ESCALATION_OK: Record<string, string[]> = {
  calm: ["calm", "hopeful", "curious", "neutral"],
  hopeful: ["hopeful", "curious", "calm", "excited"],
  anxious: ["anxious", "calm", "hopeful", "mixed"],
  sad: ["sad", "calm", "hopeful", "mixed"],
  angry: ["angry", "calm", "mixed", "frustrated"],
  mixed: ["mixed", "calm", "hopeful", "curious", "neutral"],
  neutral: ["neutral", "calm", "hopeful", "curious", "mixed"],
  frustrated: ["frustrated", "calm", "mixed", "hopeful"],
  excited: ["excited", "hopeful", "calm", "curious"],
  curious: ["curious", "hopeful", "calm", "neutral"],
}

// Question depth progression
const QUESTION_DEPTH_MAP: Record<string, number> = {
  what: 1, // What happened?
  when: 1, // When did it happen?
  who: 1, // Who was involved?
  how_feel: 2, // How do you feel about it?
  where_body: 2, // Where do you feel it in your body?
  why: 3, // Why do you think that is?
  pattern: 3, // Do you notice a pattern?
  meaning: 4, // What does this mean to you?
  belief: 4, // What belief underlies this?
  change: 5, // What would you like to change?
  action: 5, // What step could you take?
}

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

export const DeepContextMemory = {
  state: {
    aiMemory: [] as AIMemoryEntry[],
    userMemory: [] as UserMemoryEntry[],
    lastEmotionalTone: "neutral",
    dominantTopic: null as string | null,
    turnCount: 0,
    lastQuestionAsked: null as string | null,
    unansweredQuestions: [] as string[],
  } as DeepContextState,

  /**
   * Add AI response to memory
   */
  addAITurn(text: string, question: string | null, emotionalTone: string, topic: string | null) {
    this.state.turnCount++

    const entry: AIMemoryEntry = {
      turnIndex: this.state.turnCount,
      text,
      question,
      emotionalTone,
      topic,
      timestamp: Date.now(),
    }

    this.state.aiMemory.push(entry)
    if (this.state.aiMemory.length > MAX_AI_MEMORY) {
      this.state.aiMemory.shift()
    }

    this.state.lastEmotionalTone = emotionalTone
    if (topic) this.state.dominantTopic = topic
    if (question) {
      this.state.lastQuestionAsked = question
      this.state.unansweredQuestions.push(question)
    }
  },

  /**
   * Add user message to memory
   */
  addUserTurn(text: string, emotionalLabel: string, topic: string | null, isInsight: boolean, insightDepth: number) {
    const entry: UserMemoryEntry = {
      turnIndex: this.state.turnCount,
      text,
      emotionalLabel,
      topic,
      isInsight,
      insightDepth,
      timestamp: Date.now(),
    }

    this.state.userMemory.push(entry)
    if (this.state.userMemory.length > MAX_USER_MEMORY) {
      this.state.userMemory.shift()
    }

    // Mark question as answered if user responded
    if (this.state.unansweredQuestions.length > 0) {
      this.state.unansweredQuestions.shift()
    }
  },

  /**
   * Get state for analysis
   */
  getState(): DeepContextState {
    return { ...this.state }
  },

  /**
   * Reset memory (new session)
   */
  reset() {
    this.state = {
      aiMemory: [],
      userMemory: [],
      lastEmotionalTone: "neutral",
      dominantTopic: null,
      turnCount: 0,
      lastQuestionAsked: null,
      unansweredQuestions: [],
    }
  },
}

// ============================================================================
// COHERENCE CHECK
// ============================================================================

/**
 * Check if AI response maintains coherence with conversation context
 */
export function checkContextCoherence(
  proposedResponse: string,
  proposedQuestion: string | null,
  currentEmotionalTone: string,
  currentTopic: string | null,
): ContextCoherenceResult {
  const state = DeepContextMemory.getState()
  const issues: ContextIssue[] = []
  const suggestions: string[] = []
  let coherenceScore = 1.0

  // ─────────────────────────────────────────────────────────────────────────
  // CHECK 1: Topic drift without acknowledgment
  // ─────────────────────────────────────────────────────────────────────────
  if (state.dominantTopic && currentTopic && state.dominantTopic !== currentTopic) {
    const lastAI = state.aiMemory[state.aiMemory.length - 1]
    if (lastAI && lastAI.topic === state.dominantTopic) {
      // AI is switching topic without user initiating
      const topicInProposed = proposedResponse.toLowerCase().includes(state.dominantTopic.toLowerCase())
      if (!topicInProposed) {
        issues.push({
          type: "topic_drift",
          severity: "medium",
          description: `AI drifting from "${state.dominantTopic}" to "${currentTopic}" without acknowledgment`,
          remediation: `Reference previous topic before transitioning`,
        })
        coherenceScore -= 0.2
        suggestions.push(`Add: "Wracając do tematu ${state.dominantTopic}..." or acknowledge the shift`)
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CHECK 2: Emotional mismatch
  // ─────────────────────────────────────────────────────────────────────────
  const lastUserEmotion = state.userMemory[state.userMemory.length - 1]?.emotionalLabel || "neutral"
  const acceptableEmotions = EMOTIONAL_ESCALATION_OK[lastUserEmotion] || ["neutral", "calm"]

  if (!acceptableEmotions.includes(currentEmotionalTone)) {
    issues.push({
      type: "emotional_mismatch",
      severity: "medium",
      description: `Emotional tone "${currentEmotionalTone}" may not match user's "${lastUserEmotion}"`,
      remediation: `Consider more empathetic tone matching user's emotional state`,
    })
    coherenceScore -= 0.15
    suggestions.push(`Match emotional tone to user's current state: ${lastUserEmotion}`)
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CHECK 3: Thread abandoned (unanswered AI question)
  // ─────────────────────────────────────────────────────────────────────────
  if (state.lastQuestionAsked && state.unansweredQuestions.length > 0) {
    const lastQuestion = state.lastQuestionAsked
    const userAnsweredIt = state.userMemory.some(
      (u) => u.turnIndex > state.aiMemory[state.aiMemory.length - 1]?.turnIndex,
    )

    if (!userAnsweredIt) {
      // User didn't really answer the question
      const proposedContinuesThread = proposedResponse.toLowerCase().includes(lastQuestion.slice(0, 20).toLowerCase())

      if (!proposedContinuesThread) {
        issues.push({
          type: "thread_abandoned",
          severity: "low",
          description: `AI asked "${lastQuestion.slice(0, 50)}..." but proposed response doesn't continue that thread`,
          remediation: `Reference the previous question or acknowledge user's response`,
        })
        coherenceScore -= 0.1
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CHECK 4: Question repetition
  // ─────────────────────────────────────────────────────────────────────────
  if (proposedQuestion) {
    const questionCore = proposedQuestion.replace(/\?$/, "").trim().toLowerCase().slice(0, 30)
    const recentQuestions = state.aiMemory.filter((a) => a.question).map((a) => a.question!.toLowerCase().slice(0, 30))

    if (recentQuestions.some((q) => q.includes(questionCore) || questionCore.includes(q))) {
      issues.push({
        type: "question_repetition",
        severity: "high",
        description: `Question "${proposedQuestion.slice(0, 40)}..." is similar to a recent question`,
        remediation: `Use a different angle or deepening question`,
      })
      coherenceScore -= 0.25
      suggestions.push(`Avoid repeating: "${proposedQuestion.slice(0, 40)}..."`)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CHECK 5: Pace violation (jumping depth too fast)
  // ─────────────────────────────────────────────────────────────────────────
  const lastUserInsightDepth = state.userMemory[state.userMemory.length - 1]?.insightDepth || 1
  if (proposedQuestion) {
    const questionType = inferQuestionType(proposedQuestion)
    const questionDepth = QUESTION_DEPTH_MAP[questionType] || 2

    if (questionDepth > lastUserInsightDepth + 2) {
      issues.push({
        type: "pace_violation",
        severity: "low",
        description: `Question depth ${questionDepth} may be too deep for user at depth ${lastUserInsightDepth}`,
        remediation: `Consider a gentler deepening question`,
      })
      coherenceScore -= 0.1
      suggestions.push(`User is at depth ${lastUserInsightDepth}, use depth ${lastUserInsightDepth + 1} question`)
    }
  }

  return {
    isCoherent: coherenceScore >= COHERENCE_THRESHOLD,
    coherenceScore: Math.max(0, coherenceScore),
    issues,
    suggestions,
  }
}

/**
 * Infer question type from text
 */
function inferQuestionType(question: string): string {
  const lower = question.toLowerCase()

  if (lower.includes("co czujesz") || lower.includes("jak się czujesz") || lower.includes("how do you feel"))
    return "how_feel"
  if (lower.includes("gdzie w ciele") || lower.includes("where in your body")) return "where_body"
  if (lower.includes("dlaczego") || lower.includes("why")) return "why"
  if (lower.includes("wzorzec") || lower.includes("pattern") || lower.includes("powtarza")) return "pattern"
  if (lower.includes("co to dla ciebie znaczy") || lower.includes("what does this mean")) return "meaning"
  if (lower.includes("przekonanie") || lower.includes("belief") || lower.includes("wierzysz")) return "belief"
  if (lower.includes("zmienić") || lower.includes("change") || lower.includes("inaczej")) return "change"
  if (lower.includes("krok") || lower.includes("step") || lower.includes("zrobisz")) return "action"
  if (lower.includes("co się stało") || lower.includes("what happened")) return "what"
  if (lower.includes("kiedy") || lower.includes("when")) return "when"
  if (lower.includes("kto") || lower.includes("who")) return "who"

  return "what" // default
}

// ============================================================================
// QUESTION FIT CHECK
// ============================================================================

/**
 * Check if a question is psychologically appropriate for current context
 */
export function checkQuestionFit(
  question: string,
  flowMode: FlowMode,
  lastUserInsightDepth: number,
  lastEmotionalLabel: string,
  lang: "pl" | "en",
): QuestionFitResult {
  let fitScore = 1.0
  let reason = "Question fits context"
  let alternativeQuestion: string | null = null

  const questionType = inferQuestionType(question)
  const questionDepth = QUESTION_DEPTH_MAP[questionType] || 2

  // ─────────────────────────────────────────────────────────────────────────
  // FIT CHECK 1: Mode alignment
  // ─────────────────────────────────────────────────────────────────────────
  const modeExpectedDepth: Record<FlowMode, number[]> = {
    explore: [1, 2],
    deepen: [2, 3, 4],
    integrate: [4, 5],
  }

  const expectedDepths = modeExpectedDepth[flowMode]
  if (!expectedDepths.includes(questionDepth)) {
    fitScore -= 0.2
    reason = `Question depth ${questionDepth} doesn't match ${flowMode} mode (expected ${expectedDepths.join("-")})`

    // Suggest alternative
    if (flowMode === "explore" && questionDepth > 2) {
      alternativeQuestion = lang === "pl" ? "Co się wtedy działo?" : "What was happening at that time?"
    } else if (flowMode === "deepen" && questionDepth < 2) {
      alternativeQuestion = lang === "pl" ? "Jak się z tym czujesz?" : "How do you feel about that?"
    } else if (flowMode === "integrate" && questionDepth < 4) {
      alternativeQuestion =
        lang === "pl" ? "Co byłoby dla Ciebie wspierające w tej chwili?" : "What would be supportive for you right now?"
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // FIT CHECK 2: Emotional appropriateness
  // ─────────────────────────────────────────────────────────────────────────
  const sensitiveEmotions = ["sad", "anxious", "angry", "overwhelmed", "frustrated"]
  if (sensitiveEmotions.includes(lastEmotionalLabel)) {
    // For sensitive emotions, avoid "why" questions (can feel judgmental)
    if (questionType === "why") {
      fitScore -= 0.15
      reason = `"Why" questions may feel judgmental when user is ${lastEmotionalLabel}`
      alternativeQuestion =
        lang === "pl" ? "Jak to odczuwasz w tej chwili?" : "How are you experiencing this right now?"
    }

    // For overwhelmed users, avoid deep questions
    if (lastEmotionalLabel === "overwhelmed" && questionDepth >= 4) {
      fitScore -= 0.2
      reason = `Deep questions may overwhelm user further`
      alternativeQuestion = lang === "pl" ? "Co teraz najbardziej potrzebujesz?" : "What do you need most right now?"
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // FIT CHECK 3: Pace respect
  // ─────────────────────────────────────────────────────────────────────────
  if (questionDepth > lastUserInsightDepth + 2) {
    fitScore -= 0.2
    reason = `Question jumps too far ahead (user at depth ${lastUserInsightDepth}, question at ${questionDepth})`

    // Suggest intermediate question
    const intermediateDepth = lastUserInsightDepth + 1
    if (intermediateDepth === 2) {
      alternativeQuestion = lang === "pl" ? "Jak to odczuwasz emocjonalnie?" : "How does this feel emotionally?"
    } else if (intermediateDepth === 3) {
      alternativeQuestion =
        lang === "pl"
          ? "Czy zauważasz jakiś wzorzec w tym, co opisujesz?"
          : "Do you notice any pattern in what you're describing?"
    }
  }

  return {
    fits: fitScore >= FIT_THRESHOLD,
    fitScore: Math.max(0, fitScore),
    reason,
    alternativeQuestion,
  }
}

// ============================================================================
// CONTEXT BRIDGE INSTRUCTION
// ============================================================================

/**
 * Generate instruction for bridging context between turns
 */
export function generateContextBridge(currentUserText: string, lang: "pl" | "en"): ContextBridgeInstruction {
  const state = DeepContextMemory.getState()

  // No need for bridge on first turns
  if (state.turnCount < 2) {
    return {
      shouldBridge: false,
      bridgeType: "none",
      bridgePhrase: "",
      referenceQuote: null,
    }
  }

  const lastAI = state.aiMemory[state.aiMemory.length - 1]
  const lastUser = state.userMemory[state.userMemory.length - 1]

  // ─────────────────────────────────────────────────────────────────────────
  // BRIDGE TYPE 1: User continued a thought - acknowledge continuation
  // ─────────────────────────────────────────────────────────────────────────
  if (lastUser && lastUser.isInsight && lastUser.insightDepth >= 2) {
    // User made an insight - acknowledge it
    const quote = extractMeaningfulQuote(currentUserText, lang)
    return {
      shouldBridge: true,
      bridgeType: "acknowledgment",
      bridgePhrase:
        lang === "pl"
          ? `To, co mówisz o ${quote ? `"${quote}"` : "tym"}, brzmi ważne.`
          : `What you're saying about ${quote ? `"${quote}"` : "this"} sounds important.`,
      referenceQuote: quote,
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // BRIDGE TYPE 2: Emotional validation needed
  // ─────────────────────────────────────────────────────────────────────────
  const emotionalUsers = ["sad", "anxious", "angry", "frustrated", "overwhelmed"]
  if (lastUser && emotionalUsers.includes(lastUser.emotionalLabel)) {
    return {
      shouldBridge: true,
      bridgeType: "emotional_validation",
      bridgePhrase: lang === "pl" ? `Słyszę, że to nie jest łatwe.` : `I hear that this isn't easy.`,
      referenceQuote: null,
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // BRIDGE TYPE 3: Continue thread from last AI question
  // ─────────────────────────────────────────────────────────────────────────
  if (lastAI?.question && state.unansweredQuestions.length === 0) {
    // User answered the question - acknowledge and continue
    return {
      shouldBridge: true,
      bridgeType: "continuation",
      bridgePhrase: lang === "pl" ? `Rozumiem.` : `I understand.`,
      referenceQuote: null,
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // BRIDGE TYPE 4: Topic link when topic changed
  // ─────────────────────────────────────────────────────────────────────────
  const currentTopic = lastUser?.topic
  if (currentTopic && state.dominantTopic && currentTopic !== state.dominantTopic) {
    return {
      shouldBridge: true,
      bridgeType: "topic_link",
      bridgePhrase:
        lang === "pl"
          ? `Widzę, że to łączy się z ${state.dominantTopic}.`
          : `I see this connects to ${state.dominantTopic}.`,
      referenceQuote: null,
    }
  }

  return {
    shouldBridge: false,
    bridgeType: "none",
    bridgePhrase: "",
    referenceQuote: null,
  }
}

/**
 * Extract a meaningful quote from user text (2-5 words)
 */
function extractMeaningfulQuote(text: string, lang: "pl" | "en"): string | null {
  if (!text || text.length < 10) return null

  // Find phrases with insight markers
  const markers =
    lang === "pl"
      ? ["widzę że", "czuję że", "rozumiem że", "zauważam że", "dlatego", "to dlatego"]
      : ["i see that", "i feel that", "i understand", "i notice", "that's why", "because"]

  const lowerText = text.toLowerCase()

  for (const marker of markers) {
    const idx = lowerText.indexOf(marker)
    if (idx !== -1) {
      // Extract words after the marker
      const afterMarker = text.slice(idx + marker.length).trim()
      const words = afterMarker.split(/\s+/).slice(0, 5)
      if (words.length >= 2) {
        return words.join(" ").replace(/[.,!?]$/, "")
      }
    }
  }

  // Fallback: extract first meaningful phrase
  const words = text.split(/\s+/).slice(0, 4)
  if (words.length >= 2) {
    return words.join(" ").replace(/[.,!?]$/, "")
  }

  return null
}

// ============================================================================
// MAIN RESOLVER FUNCTION
// ============================================================================

export interface DeepContextResolution {
  coherence: ContextCoherenceResult
  questionFit: QuestionFitResult | null
  bridgeInstruction: ContextBridgeInstruction
  finalInstruction: string
  shouldModifyResponse: boolean
  modificationSuggestion: string | null
}

/**
 * Main resolver function - analyzes context and provides guidance
 */
export function resolveDeepContext(
  proposedResponse: string,
  proposedQuestion: string | null,
  currentUserText: string,
  flowMode: FlowMode,
  emotionalLabel: string,
  insightDepth: number,
  topic: string | null,
  lang: "pl" | "en",
): DeepContextResolution {
  // Add user turn to memory
  DeepContextMemory.addUserTurn(currentUserText, emotionalLabel, topic, insightDepth >= 2, insightDepth)

  // Check coherence
  const coherence = checkContextCoherence(proposedResponse, proposedQuestion, emotionalLabel, topic)

  // Check question fit (if question exists)
  let questionFit: QuestionFitResult | null = null
  if (proposedQuestion) {
    questionFit = checkQuestionFit(proposedQuestion, flowMode, insightDepth, emotionalLabel, lang)
  }

  // Generate bridge instruction
  const bridgeInstruction = generateContextBridge(currentUserText, lang)

  // Compile final instruction for GPT system prompt
  let finalInstruction = ""
  let shouldModifyResponse = false
  let modificationSuggestion: string | null = null

  // Add bridge phrase instruction
  if (bridgeInstruction.shouldBridge) {
    finalInstruction += `[CONTEXT BRIDGE] Start your response with: "${bridgeInstruction.bridgePhrase}"\n`
  }

  // Add coherence fixes
  if (!coherence.isCoherent) {
    shouldModifyResponse = true
    const suggestionText = coherence.suggestions.join("; ")
    modificationSuggestion = `Coherence issues detected: ${coherence.issues.map((i) => i.description).join("; ")}. Suggestions: ${suggestionText}`
    finalInstruction += `[COHERENCE FIX] ${modificationSuggestion}\n`
  }

  // Add question replacement
  if (questionFit && !questionFit.fits && questionFit.alternativeQuestion) {
    shouldModifyResponse = true
    modificationSuggestion =
      (modificationSuggestion || "") +
      ` Question not fitting: ${questionFit.reason}. Use instead: "${questionFit.alternativeQuestion}"`
    finalInstruction += `[QUESTION FIX] Replace question with: "${questionFit.alternativeQuestion}"\n`
  }

  // Add AI turn to memory (after processing)
  DeepContextMemory.addAITurn(proposedResponse, proposedQuestion, emotionalLabel, topic)

  return {
    coherence,
    questionFit,
    bridgeInstruction,
    finalInstruction,
    shouldModifyResponse,
    modificationSuggestion,
  }
}

// ============================================================================
// DEBUG REPORT
// ============================================================================

export function debugDeepContextReport(): string {
  const state = DeepContextMemory.getState()

  let report = "=== DEEP CONTEXT RESOLVER STATE ===\n\n"

  report += `Turn count: ${state.turnCount}\n`
  report += `Dominant topic: ${state.dominantTopic || "none"}\n`
  report += `Last emotional tone: ${state.lastEmotionalTone}\n`
  report += `Last question asked: ${state.lastQuestionAsked?.slice(0, 50) || "none"}...\n`
  report += `Unanswered questions: ${state.unansweredQuestions.length}\n\n`

  report += "--- AI MEMORY (last 3) ---\n"
  for (const entry of state.aiMemory) {
    report += `  [${entry.turnIndex}] "${entry.text.slice(0, 40)}..." | Q: ${entry.question?.slice(0, 30) || "none"}\n`
  }

  report += "\n--- USER MEMORY (last 5) ---\n"
  for (const entry of state.userMemory) {
    report += `  [${entry.turnIndex}] "${entry.text.slice(0, 40)}..." | Emotion: ${entry.emotionalLabel} | Depth: ${entry.insightDepth}\n`
  }

  return report
}
