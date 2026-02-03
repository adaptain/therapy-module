/**
 * DraftValidator + Deterministic Repair
 *
 * Validates LLM drafts against ResponsePlan contract and performs
 * deterministic repairs when violations are detected.
 * 
 * v936: Added graded validation with severity levels (pass/warn/review/block)
 */

import type { ResponsePlan } from "./response-plan"
import type { SnapshotConstraints, SessionSnapshot } from "./session-snapshot"

// ============================================================================
// TYPES
// ============================================================================

// v936: Graded validation severity
export type ValidationSeverity = "pass" | "warn" | "review" | "block"

export interface ValidationIssue {
  rule: string
  severity: ValidationSeverity
  message: string
}

export interface DraftValidation {
  ok: boolean
  issues: string[]
}

// v936: Extended validation result with severity grading
export interface GradedValidation {
  severity: ValidationSeverity
  issues: ValidationIssue[]
  needsReview: boolean
  canPass: boolean // true if severity != "block"
  originalOk: boolean // backwards compatibility
}

export interface RepairResult {
  text: string
  repaired: boolean
  notes: string[]
}

// ============================================================================
// VALIDATION MARKERS
// ============================================================================
const MIRROR_MARKERS_PL = [
  "pytasz",
  "chodzi ci",
  "zależy ci",
  "zastanawiasz",
  "chcesz zrozumieć",
  "próbujesz zrozumieć",
  "wygląda na to",
  "brzmi jak",
  "chcesz",
  "próbujesz",
]

const MIRROR_MARKERS_EN = [
  "you're asking",
  "you want",
  "you care",
  "you're trying",
  "it sounds like",
  "you want to understand",
  "you're wondering",
  "you mean",
]

// ============================================================================
// ============================================================================
const STOPWORDS_PL = [
  "i",
  "a",
  "ale",
  "że",
  "to",
  "ten",
  "ta",
  "jest",
  "są",
  "być",
  "nie",
  "się",
  "w",
  "we",
  "na",
  "do",
  "za",
  "od",
  "o",
  "u",
  "jak",
  "dlaczego",
  "czemu",
  "czy",
  "kiedy",
  "co",
  "który",
  "która",
  "które",
  "mam",
  "mnie",
  "mi",
  "moja",
  "moje",
  "moim",
  "moją",
  "twoje",
  "twoim",
  "twoja",
  "dzisiaj",
  "teraz",
  "po",
  "przed",
  "bo",
  "więc",
  "tak",
  "gdy",
  "tylko",
  "też",
  "jeszcze",
  "już",
  "sobie",
  "ze",
]

const STOPWORDS_EN = [
  "and",
  "but",
  "that",
  "this",
  "is",
  "are",
  "be",
  "not",
  "in",
  "on",
  "to",
  "of",
  "for",
  "with",
  "why",
  "how",
  "what",
  "when",
  "can",
  "could",
  "i",
  "me",
  "my",
  "mine",
  "you",
  "your",
  "now",
  "today",
  "the",
  "a",
  "an",
  "it",
  "so",
  "just",
  "also",
  "still",
  "about",
  "from",
  "by",
  "at",
  "or",
  "if",
  "as",
  "do",
  "does",
]

// ============================================================================
// UNIVERSAL CLAIM SOFTENERS (soft fail + repair)
// ============================================================================
const UNIVERSAL_CLAIMS_PL: Record<string, string[]> = {
  zawsze: ["często", "zazwyczaj"],
  nigdy: ["rzadko", "czasem nie"],
  "na pewno": ["najprawdopodobniej", "bywa, że"],
  każdy: ["wiele osób", "często ludzie"],
  wszyscy: ["wiele osób", "często ludzie"],
  nikt: ["mało kto", "rzadko kto"],
}

const UNIVERSAL_CLAIMS_EN: Record<string, string[]> = {
  always: ["often", "usually"],
  never: ["rarely", "sometimes not"],
  definitely: ["likely", "probably"],
  everyone: ["many people", "often people"],
  everybody: ["many people", "often people"],
  nobody: ["few people", "rarely someone"],
}

// ============================================================================
// GENERALIZATION MARKERS (vA-session-snapshot)
// ============================================================================
const GENERALIZATION_MARKERS_PL = [
  "warto",
  "pamiętaj",
  "każdy",
  "wszyscy",
  "zawsze warto",
  "ogólnie rzecz biorąc",
  "z reguły",
  "zazwyczaj ludzie",
]

const GENERALIZATION_MARKERS_EN = [
  "it's worth",
  "remember that",
  "everyone",
  "always worth",
  "generally speaking",
  "typically people",
  "as a rule",
]

// ============================================================================
// EMOTIONAL INTENSITY MARKERS
// ============================================================================
const EMOTIONAL_INTENSITY_MARKERS_PL = [
  "nic nie czuję",
  "pustka",
  "nie chcę już",
  "nie mogę tak dalej",
  "boję się",
  "przerażony",
  "panika",
  "załamany",
  "zrozpaczony",
  "nienawidzę",
  "wściekły",
  "nie mam siły",
  "koniec",
  "beznadzieja",
]

const EMOTIONAL_INTENSITY_MARKERS_EN = [
  "feel nothing",
  "empty",
  "don't want to",
  "can't go on",
  "scared",
  "terrified",
  "panic",
  "devastated",
  "desperate",
  "hate",
  "furious",
  "no strength",
  "end",
  "hopeless",
]

function hasEmotionalIntensity(text: string, lang: "pl" | "en"): boolean {
  const markers = lang === "pl" ? EMOTIONAL_INTENSITY_MARKERS_PL : EMOTIONAL_INTENSITY_MARKERS_EN
  const lower = text.toLowerCase()
  return markers.some((marker) => lower.includes(marker))
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================
function countSentences(text: string): number {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
  return sentences.length
}

function countQuestions(text: string): number {
  return (text.match(/\?/g) || []).length
}

function extractKeywordsLite(userMessage: string, lang: "pl" | "en"): string[] {
  const stopwords = lang === "pl" ? STOPWORDS_PL : STOPWORDS_EN

  const words = userMessage
    .toLowerCase()
    .replace(/[^\w\sąćęłńóśźżàâäéèêëïîôùûüç]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopwords.includes(w))

  // Prefer longer tokens (len >= 4)
  const longWords = words.filter((w) => w.length >= 4)
  const candidates = longWords.length > 0 ? longWords : words

  // Return 1-3 unique tokens
  const unique = [...new Set(candidates)].slice(0, 3)

  // Fallback if nothing found
  if (unique.length === 0) {
    return lang === "pl" ? ["tego"] : ["this"]
  }

  return unique
}

function buildIntentMirrorSentence(params: {
  userMessage: string
  lang: "pl" | "en"
  keyword: string
}): string {
  const { userMessage, lang, keyword } = params
  const lowerMsg = userMessage.toLowerCase()

  // Check for emotional intensity - only then use contextual reference
  if (hasEmotionalIntensity(userMessage, lang)) {
    if (lang === "pl") {
      if (lowerMsg.includes("nic nie czuję") || lowerMsg.includes("pustka")) {
        return `Mówisz o pustce. To ważne, że to nazywasz.`
      }
      if (lowerMsg.includes("boję") || lowerMsg.includes("strach")) {
        return `Mówisz o strachu. Spróbujmy zobaczyć, co za tym stoi.`
      }
      return `Widzę, że to intensywne. Zatrzymajmy się przy tym.`
    } else {
      if (lowerMsg.includes("feel nothing") || lowerMsg.includes("empty")) {
        return `You mention emptiness. It's important that you're naming this.`
      }
      if (lowerMsg.includes("scared") || lowerMsg.includes("fear")) {
        return `You mention fear. Let's see what's behind it.`
      }
      return `I can see this is intense. Let's pause here.`
    }
  }

  // Default: empathic direct response without quoting (70-80% of cases)
  if (lang === "pl") {
    if (lowerMsg.includes("dlaczego") || lowerMsg.includes("czemu")) {
      return `Zastanawiasz się nad tym, co za tym stoi.`
    }
    if (lowerMsg.includes("jak")) {
      return `Szukasz sposobu, żeby to zrozumieć.`
    }
    if (lowerMsg.includes("nie mogę") || lowerMsg.includes("nie umiem")) {
      return `Rozumiem, to może być frustrujące.`
    }
    if (lowerMsg.includes("złość") || lowerMsg.includes("wściek") || lowerMsg.includes("kłótni")) {
      return `To naturalna reakcja. Spróbujmy zobaczyć, co się za tym kryje.`
    }
    if (lowerMsg.includes("spięt") || lowerMsg.includes("napięci") || lowerMsg.includes("kontrol")) {
      return `Rozumiem, to może być wyczerpujące.`
    }
    // Generic empathic opener
    return `Rozumiem. Zatrzymajmy się przy tym na chwilę.`
  } else {
    if (lowerMsg.includes("why")) {
      return `You're wondering what's behind this.`
    }
    if (lowerMsg.includes("how")) {
      return `You're looking for a way to understand this.`
    }
    if (lowerMsg.includes("can't") || lowerMsg.includes("cannot") || lowerMsg.includes("unable")) {
      return `I understand, this can be frustrating.`
    }
    if (lowerMsg.includes("anger") || lowerMsg.includes("angry") || lowerMsg.includes("fight")) {
      return `That's a natural reaction. Let's see what's behind it.`
    }
    if (lowerMsg.includes("tense") || lowerMsg.includes("control")) {
      return `I understand, this can be exhausting.`
    }
    // Generic empathic opener
    return `I understand. Let's pause here for a moment.`
  }
}

function hasMirrorIntent(
  text: string,
  lang: "pl" | "en",
  userMessage: string,
): {
  valid: boolean
  hasMarker: boolean
  hasKeyword: boolean
} {
  const markers = lang === "pl" ? MIRROR_MARKERS_PL : MIRROR_MARKERS_EN

  // Get first sentence
  const firstSentence = (text.split(/[.!?]/)[0] || "").toLowerCase()

  // Check for marker
  const hasMarker = markers.some((marker) => firstSentence.includes(marker))

  // Check for keyword from user message
  const keywords = extractKeywordsLite(userMessage, lang)
  const hasKeyword = keywords.some((kw) => firstSentence.includes(kw.toLowerCase()))

  return {
    valid: hasMarker && hasKeyword,
    hasMarker,
    hasKeyword,
  }
}

// Keep legacy extractKeywords for backwards compatibility
function extractKeywords(text: string, lang: "pl" | "en"): string[] {
  return extractKeywordsLite(text, lang)
}

function containsForbiddenPhrase(text: string, phrases: string[]): string | null {
  const lowerText = text.toLowerCase()
  for (const phrase of phrases) {
    if (lowerText.includes(phrase.toLowerCase())) {
      return phrase
    }
  }
  return null
}

function findUniversalClaims(text: string, lang: "pl" | "en"): { claim: string; replacement: string; index: number }[] {
  const claims = lang === "pl" ? UNIVERSAL_CLAIMS_PL : UNIVERSAL_CLAIMS_EN
  const found: { claim: string; replacement: string; index: number }[] = []
  const lowerText = text.toLowerCase()

  for (const [claim, replacements] of Object.entries(claims)) {
    const softeners =
      lang === "pl" ? ["często", "czasem", "zazwyczaj", "bywa"] : ["often", "sometimes", "usually", "typically"]

    let searchStart = 0
    while (true) {
      const idx = lowerText.indexOf(claim, searchStart)
      if (idx === -1) break

      const prefix = lowerText.substring(Math.max(0, idx - 20), idx)
      const hasSoftener = softeners.some((s) => prefix.includes(s))

      if (!hasSoftener) {
        found.push({
          claim,
          replacement: replacements[0],
          index: idx,
        })
      }

      searchStart = idx + claim.length
    }
  }

  return found
}

// ============================================================================
// VALIDATE SNAPSHOT CONSTRAINTS (vA-session-snapshot)
// ============================================================================
function hasGeneralization(text: string, lang: "pl" | "en"): { found: boolean; marker: string | null } {
  const markers = lang === "pl" ? GENERALIZATION_MARKERS_PL : GENERALIZATION_MARKERS_EN
  const lowerText = text.toLowerCase()
  
  for (const marker of markers) {
    if (lowerText.includes(marker.toLowerCase())) {
      return { found: true, marker }
    }
  }
  return { found: false, marker: null }
}

export function validateSnapshotConstraints(params: {
  text: string
  userMessage: string
  lang: "pl" | "en"
  constraints: SnapshotConstraints
}): { ok: boolean; issues: string[] } {
  const { text, userMessage, lang, constraints } = params
  const issues: string[] = []
  
  // Check forbidGeneralization
  if (constraints.forbidGeneralization) {
    const gen = hasGeneralization(text, lang)
    if (gen.found) {
      issues.push(`GENERALIZATION_DETECTED: "${gen.marker}"`)
    }
  }
  
  // Check requireDirectReferenceToUserText
  if (constraints.requireDirectReferenceToUserText) {
    const userKeywords = extractKeywords(userMessage, lang)
    const firstSentence = (text.split(/[.!?]/)[0] || "").toLowerCase()
    const hasReference = userKeywords.some(kw => firstSentence.includes(kw.toLowerCase()))
    if (!hasReference && userKeywords.length > 0) {
      issues.push(`NO_USER_REFERENCE: First sentence does not reference user's text`)
    }
  }
  
  // Check mustAskClarifyingQuestion
  if (constraints.mustAskClarifyingQuestion) {
    const questionCount = (text.match(/\?/g) || []).length
    if (questionCount === 0) {
      issues.push(`MISSING_CLARIFYING_QUESTION: No question found but required`)
    }
  }
  
  return { ok: issues.length === 0, issues }
}

// ============================================================================
// v936: GRADED VALIDATION (warn/review/block)
// ============================================================================

// Rules with their severity levels
const VALIDATION_SEVERITY_MAP: Record<string, ValidationSeverity> = {
  "SENTENCE_COUNT": "warn",           // Too long but not blocking
  "MIRROR_KEYWORD_MISSING": "warn",   // v936: Downgraded from block to warn
  "MIRROR_MARKER_MISSING": "warn",    // v936: Downgraded from block to warn
  "QUESTION_COUNT": "review",         // Flag for review but don't block
  "FORBIDDEN_STARTER": "block",       // Still block forbidden phrases
  "GENERALIZATION_DETECTED": "review", // Review but allow
  "NO_USER_REFERENCE": "warn",        // Warn but allow
  "MISSING_CLARIFYING_QUESTION": "review", // Review but allow
}

export function validateDraftGraded(params: {
  text: string
  plan: ResponsePlan
  userMessage: string
  lang: "pl" | "en"
}): GradedValidation {
  const { text, plan, userMessage, lang } = params
  const issues: ValidationIssue[] = []
  
  // 1) Sentence count
  const sentenceCount = countSentences(text)
  if (sentenceCount > plan.maxSentences + 1) {
    issues.push({
      rule: "SENTENCE_COUNT",
      severity: VALIDATION_SEVERITY_MAP["SENTENCE_COUNT"],
      message: `${sentenceCount} > max ${plan.maxSentences}`
    })
  }

  // 2) Mirror intent check
  if (plan.mustMirrorIntent) {
    const mirrorCheck = hasMirrorIntent(text, lang, userMessage)
    if (!mirrorCheck.hasKeyword) {
      issues.push({
        rule: "MIRROR_KEYWORD_MISSING",
        severity: VALIDATION_SEVERITY_MAP["MIRROR_KEYWORD_MISSING"],
        message: "First sentence missing keyword from user message"
      })
    }
    if (!mirrorCheck.hasMarker) {
      issues.push({
        rule: "MIRROR_MARKER_MISSING",
        severity: VALIDATION_SEVERITY_MAP["MIRROR_MARKER_MISSING"],
        message: "First sentence missing mirror marker phrase"
      })
    }
  }

  // 3) Question count
  const questionCount = countQuestions(text)
  if (plan.questionCount === 0 && questionCount > 0) {
    issues.push({
      rule: "QUESTION_COUNT",
      severity: VALIDATION_SEVERITY_MAP["QUESTION_COUNT"],
      message: `${questionCount} questions found, expected 0`
    })
  } else if (plan.questionCount === 1 && questionCount > 1) {
    issues.push({
      rule: "QUESTION_COUNT",
      severity: VALIDATION_SEVERITY_MAP["QUESTION_COUNT"],
      message: `${questionCount} questions found, expected max 1`
    })
  }

  // Calculate overall severity
  const hasBLock = issues.some(i => i.severity === "block")
  const hasReview = issues.some(i => i.severity === "review")
  const hasWarn = issues.some(i => i.severity === "warn")
  
  let severity: ValidationSeverity = "pass"
  if (hasBLock) severity = "block"
  else if (hasReview) severity = "review"
  else if (hasWarn) severity = "warn"

  return {
    severity,
    issues,
    needsReview: hasReview || hasBLock,
    canPass: !hasBLock, // v936: Only block if there's a "block" severity issue
    originalOk: issues.length === 0 // backwards compatibility
  }
}

// ============================================================================
// VALIDATE DRAFT (original - kept for backwards compatibility)
// ============================================================================
export function validateDraft(params: {
  text: string
  plan: ResponsePlan
  userMessage: string
  lang: "pl" | "en"
}): DraftValidation {
  const { text, plan, userMessage, lang } = params
  const issues: string[] = []

  // 1) Sentence count
  const sentenceCount = countSentences(text)
  if (sentenceCount > plan.maxSentences + 1) {
    issues.push(`SENTENCE_COUNT: ${sentenceCount} > max ${plan.maxSentences}`)
  }

  // v936: Mirror intent check now uses graded validation internally
  if (plan.mustMirrorIntent) {
    const mirrorCheck = hasMirrorIntent(text, lang, userMessage)
    // v936: Only add to issues if it would have been a "block" severity
    // Mirror issues are now "warn" severity, so we don't block
    if (!mirrorCheck.hasKeyword) {
      console.log(`[v936] Mirror keyword missing (WARN, not blocking)`)
    }
    if (!mirrorCheck.hasMarker) {
      console.log(`[v936] Mirror marker missing (WARN, not blocking)`)
    }
  }

  // 3) Question count
  const questionCount = countQuestions(text)
  if (plan.questionCount === 0 && questionCount > 0) {
    // v936: Downgrade to review
    console.log(`[v936] Question count mismatch (REVIEW): ${questionCount} found, expected 0`)
  } else if (plan.questionCount === 1 && questionCount > 1) {
    // v936: Downgrade to review
    console.log(`[v936] Question count mismatch (REVIEW): ${questionCount} found, expected max 1`)
  }

  // 4) Forbidden phrases
  const forbiddenFound = containsForbiddenPhrase(text, plan.mustAvoidPhrases)
  if (forbiddenFound) {
    issues.push(`FORBIDDEN_PHRASE: "${forbiddenFound}"`)
  }

  // 5) Universal claims (soft issue for knowledge_only policy)
  if (plan.knowledgePolicy === "knowledge_only") {
    const claims = findUniversalClaims(text, lang)
    if (claims.length > 0) {
      issues.push(`UNIVERSAL_CLAIMS_SOFT: ${claims.map((c) => c.claim).join(", ")}`)
    }
  }

  const hardIssues = issues.filter((i) => !i.startsWith("UNIVERSAL_CLAIMS_SOFT"))

  return {
    ok: hardIssues.length === 0,
    issues,
  }
}

// ============================================================================
// REPAIR DRAFT (DETERMINISTIC)
// ============================================================================
export function repairDraft(params: {
  text: string
  plan: ResponsePlan
  userMessage: string
  lang: "pl" | "en"
}): RepairResult {
  const { plan, userMessage, lang } = params
  let text = params.text
  const notes: string[] = []
  let repaired = false

  // 1) Remove/replace forbidden phrases
  for (const phrase of plan.mustAvoidPhrases) {
    const lowerText = text.toLowerCase()
    const idx = lowerText.indexOf(phrase.toLowerCase())
    if (idx !== -1) {
      const beforePhrase = text.substring(0, idx)
      const afterPhrase = text.substring(idx + phrase.length)

      const sentenceStart = Math.max(
        beforePhrase.lastIndexOf(".") + 1,
        beforePhrase.lastIndexOf("!") + 1,
        beforePhrase.lastIndexOf("?") + 1,
        0,
      )
      const sentenceEndMatch = afterPhrase.match(/[.!?]/)
      const sentenceEnd = sentenceEndMatch ? idx + phrase.length + sentenceEndMatch.index! + 1 : text.length

      text = text.substring(0, sentenceStart).trim() + " " + text.substring(sentenceEnd).trim()
      text = text.replace(/\s+/g, " ").trim()
      notes.push(`Removed sentence with forbidden phrase: "${phrase}"`)
      repaired = true
    }
  }

  // 2) Soften universal claims
  const claims = findUniversalClaims(text, lang)
  for (const { claim, replacement } of claims.reverse()) {
    const regex = new RegExp(`\\b${claim}\\b`, "gi")
    text = text.replace(regex, replacement)
    notes.push(`Softened universal claim: "${claim}" → "${replacement}"`)
    repaired = true
  }

  // 3) Enforce maxSentences by trimming from end
  const sentences = text.split(/(?<=[.!?])\s+/)
  if (sentences.length > plan.maxSentences) {
    text = sentences.slice(0, plan.maxSentences).join(" ")
    notes.push(`Trimmed from ${sentences.length} to ${plan.maxSentences} sentences`)
    repaired = true
  }

  // 4) Enforce questionCount
  const questions = text.match(/[^.!?]*\?/g) || []
  if (plan.questionCount === 0 && questions.length > 0) {
    text = text.replace(/[^.!?]*\?/g, "").trim()
    text = text.replace(/\s+/g, " ").trim()
    if (!text.endsWith(".") && !text.endsWith("!")) {
      text += "."
    }
    notes.push(`Removed ${questions.length} questions (questionCount=0)`)
    repaired = true
  } else if (plan.questionCount === 1 && questions.length > 1) {
    let questionIndex = 0
    text = text.replace(/([^.!?]*\?)/g, (match) => {
      questionIndex++
      if (questionIndex < questions.length) {
        return ""
      }
      return match
    })
    text = text.replace(/\s+/g, " ").trim()
    notes.push(`Removed ${questions.length - 1} extra questions, kept last one`)
    repaired = true
  }

  if (plan.mustMirrorIntent) {
    const mirrorCheck = hasMirrorIntent(text, lang, userMessage)

    if (!mirrorCheck.valid) {
      const keywords = extractKeywordsLite(userMessage, lang)
      const keyword = keywords[0] || (lang === "pl" ? "tego" : "this")

      const mirrorSentence = buildIntentMirrorSentence({
        userMessage,
        lang,
        keyword,
      })

      // Prepend mirror sentence (does not add questions, ends with period)
      text = mirrorSentence + " " + text
      notes.push(`Prepended intent mirror: "${mirrorSentence}"`)
      repaired = true
    }
  }

  // Final cleanup
  text = text.replace(/\s+/g, " ").trim()

  return {
    text,
    repaired,
    notes,
  }
}

// ============================================================================
// REPAIR SNAPSHOT CONSTRAINTS (DEV-ONLY)
// vA-session-snapshot v2 — HARD ENFORCEMENT with deterministic repairs
// ============================================================================

// A v2: Phase-dependent fallback questions
const PHASE_FALLBACK_QUESTIONS_PL: Record<string, string> = {
  INTAKE: "Jaki jest Twój cel tej rozmowy?",
  CONTEXT_MAPPING: "Co jest dla Ciebie największą stawką w tej sytuacji?",
  INSIGHT_FORMATION: "Co zwykle uruchamia ten wzorzec jako pierwsze?",
  RESOLUTION: "Jakie masz realne ograniczenia wdrożenia tego kroku?",
}

const PHASE_FALLBACK_QUESTIONS_EN: Record<string, string> = {
  INTAKE: "What is your goal for this conversation?",
  CONTEXT_MAPPING: "What's at stake for you in this situation?",
  INSIGHT_FORMATION: "What usually triggers this pattern first?",
  RESOLUTION: "What real constraints do you have for implementing this step?",
}

export function repairSnapshotConstraints(params: {
  text: string
  userMessage: string
  lang: "pl" | "en"
  constraints: SnapshotConstraints
  openQuestions?: string[]
  phase?: string // A v2: Pass phase for phase-dependent question
  snapshot?: SessionSnapshot | null // A v2.3: Full snapshot for recall/cognitive enforcement
}): RepairResult {
  const { userMessage, lang, constraints, openQuestions, phase, snapshot } = params
  let text = params.text
  const notes: string[] = []
  let repaired = false
  
  const isDev = process.env.NODE_ENV === "development" || process.env.DIAGNOSTICS_ON === "true"
  
  // Only run in development or DIAGNOSTICS mode
  if (!isDev) {
    return { text, repaired: false, notes: [] }
  }
  
  // A v2.3 HARD #0: RECALL OVERRIDE - highest priority, replace entire draft
  if (snapshot?.recall?.isRecallRequest) {
    const target = snapshot.recall.recallTarget || "opening"
    let quotedText = ""
    
    if (target === "first_user" || target === "opening") {
      quotedText = snapshot.openingUserStatement || snapshot.currentUserStatement
    } else if (target === "last_user") {
      const lastUser = [...(snapshot.recentTurns || [])].reverse().find(t => t.role === "user")
      quotedText = lastUser?.text || snapshot.currentUserStatement
    } else if (target === "last_assistant") {
      const lastAssistant = [...(snapshot.recentTurns || [])].reverse().find(t => t.role === "assistant")
      quotedText = lastAssistant?.text || ""
    }
    
    // Check if draft already contains the quote
    const hasQuote = text.includes(quotedText.slice(0, 30)) || text.toLowerCase().includes("\"")
    const followUp = lang === "pl"
      ? "Czy chcesz, żebym odniósł się do tego i zaproponował kolejny krok?"
      : "Would you like me to address this and suggest a next step?"
    
    if (!hasQuote) {
      // Replace draft with recall template
      const truncatedQuote = quotedText.length > 240 ? quotedText.slice(0, 237) + "..." : quotedText
      text = lang === "pl"
        ? `Twoja wiadomość brzmiała: "${truncatedQuote}"\n\n${followUp}`
        : `Your message was: "${truncatedQuote}"\n\n${followUp}`
      notes.push(`[RECALL ENFORCEMENT] Replaced draft with recall template`)
      repaired = true
      // Return immediately - recall is highest priority
      return { text, repaired, notes }
    }
  }
  
  // A v2.3 HARD #0.5: COGNITIVE SPLIT ENFORCEMENT
  if (snapshot?.cognitiveState?.attribution?.systemShouldNeutralize) {
    // Check if response contains "Warstwa literalna" and "Warstwa projekcyjna"
    const hasLiteralLayer = text.includes("Warstwa literalna") || text.includes("Literal layer")
    const hasProjectionLayer = text.includes("Warstwa projekcyjna") || text.includes("możliwa interpretacja") || text.includes("Projection layer")
    
    if (!hasLiteralLayer || !hasProjectionLayer) {
      const literalFact = snapshot.cognitiveState.literalFacts?.[0] || userMessage.slice(0, 60)
      const interpretation = snapshot.cognitiveState.impliedInterpretations?.[0] || "możliwa interpretacja: społeczna narracja"
      const goalRef = snapshot.goalLatch?.value 
        ? (lang === "pl" ? `Insight: Różnica między faktem a interpretacją odnosi się do celu: ${snapshot.goalLatch.value}` : `Insight: The difference between fact and interpretation relates to your goal: ${snapshot.goalLatch.value}`)
        : (lang === "pl" ? "Insight: Zauważam różnicę między tym co powiedziałeś a możliwą interpretacją." : "Insight: I notice a difference between what you said and a possible interpretation.")
      
      const cognitivePrepend = lang === "pl"
        ? `Warstwa literalna: ${literalFact}\nWarstwa projekcyjna: ${interpretation}\n${goalRef}\n\n`
        : `Literal layer: ${literalFact}\nProjection layer: ${interpretation}\n${goalRef}\n\n`
      
      text = cognitivePrepend + text
      notes.push(`[COGNITIVE SPLIT ENFORCEMENT] Prepended literal/projection layers`)
      repaired = true
    }
  }
  
  // A v2 HARD #1: forbidGeneralization - detect and replace generalizations in first 1-2 sentences
  if (constraints.forbidGeneralization) {
    const gen = hasGeneralization(text, lang)
    if (gen.found && gen.marker) {
      const userKeywords = extractKeywords(userMessage, lang)
      const keyword = userKeywords[0] || (lang === "pl" ? "tego" : "this")
      
      // Replace generalization with specific reference
      const replacement = lang === "pl" 
        ? `W tym, co mówisz o ${keyword},` 
        : `In what you're saying about ${keyword},`
      
      const sentences = text.split(/(?<=[.!?])\s+/)
      const updatedSentences = sentences.map(sentence => {
        if (sentence.toLowerCase().includes(gen.marker!.toLowerCase())) {
          const cleanedSentence = sentence.replace(new RegExp(gen.marker!, 'gi'), '').trim()
          return replacement + " " + cleanedSentence.charAt(0).toLowerCase() + cleanedSentence.slice(1)
        }
        return sentence
      })
      text = updatedSentences.join(" ").trim()
      notes.push(`[HARD ENFORCEMENT] Replaced generalization "${gen.marker}"`)
      repaired = true
    }
  }
  
  // A v2 HARD #2: requireDirectReferenceToUserText - prepend if first sentence doesn't reference user
  if (constraints.requireDirectReferenceToUserText) {
    const userKeywords = extractKeywords(userMessage, lang)
    const firstSentence = (text.split(/[.!?]/)[0] || "").toLowerCase()
    const hasReference = userKeywords.some(kw => firstSentence.includes(kw.toLowerCase()))
    
    if (!hasReference && userKeywords.length > 0) {
      // Extract first 12-18 words, max 90 chars
      const words = userMessage.trim().replace(/\s+/g, " ").split(/\s+/).slice(0, 15)
      let fragment = words.join(" ")
      if (fragment.length > 90) fragment = fragment.slice(0, 87) + "..."
      
      const prepend = lang === "pl" 
        ? `Na podstawie tego co napisałeś: "${fragment}" — `
        : `Based on what you wrote: "${fragment}" — `
      
      text = prepend + text
      notes.push(`[HARD ENFORCEMENT] Prepended user reference`)
      repaired = true
    }
  }
  
  // A v2 HARD #3: mustAskClarifyingQuestion - enforce EXACTLY ONE question at end
  if (constraints.mustAskClarifyingQuestion) {
    const questions = text.match(/[^.!?]*\?/g) || []
    const questionCount = questions.length
    
    if (questionCount === 0) {
      // Add phase-dependent question
      const fallbacks = lang === "pl" ? PHASE_FALLBACK_QUESTIONS_PL : PHASE_FALLBACK_QUESTIONS_EN
      const targetQuestion = openQuestions?.[0] || fallbacks[phase || "CONTEXT_MAPPING"] || fallbacks.CONTEXT_MAPPING
      
      text = text.trim()
      if (!text.endsWith(".") && !text.endsWith("!") && !text.endsWith("?")) {
        text += "."
      }
      text = text + " " + targetQuestion
      notes.push(`[HARD ENFORCEMENT] Added clarifying question: "${targetQuestion}"`)
      repaired = true
    } else if (questionCount > 1) {
      // Remove all questions except last one, then enforce the deterministic question at end
      const fallbacks = lang === "pl" ? PHASE_FALLBACK_QUESTIONS_PL : PHASE_FALLBACK_QUESTIONS_EN
      const targetQuestion = openQuestions?.[0] || fallbacks[phase || "CONTEXT_MAPPING"] || fallbacks.CONTEXT_MAPPING
      
      // Remove all questions
      text = text.replace(/[^.!?]*\?/g, "").trim()
      text = text.replace(/\s+/g, " ").trim()
      if (!text.endsWith(".") && !text.endsWith("!")) {
        text += "."
      }
      text = text + " " + targetQuestion
      notes.push(`[HARD ENFORCEMENT] Removed ${questionCount} questions, enforced single: "${targetQuestion}"`)
      repaired = true
    }
  }
  
  // A v2 HARD #4: maxResponseBullets - trim bullet lists
  if (constraints.maxResponseBullets) {
    const bulletPatterns = [
      /^[-•*]\s+/gm,  // Markdown bullets
      /^\d+[.)]\s+/gm, // Numbered lists
    ]
    
    const sentences = text.split(/\n+/)
    let bulletCount = 0
    const trimmedSentences: string[] = []
    
    for (const sentence of sentences) {
      const isBullet = bulletPatterns.some(p => p.test(sentence))
      if (isBullet) {
        bulletCount++
        if (bulletCount <= constraints.maxResponseBullets) {
          trimmedSentences.push(sentence)
        }
      } else {
        trimmedSentences.push(sentence)
      }
    }
    
    if (bulletCount > constraints.maxResponseBullets) {
      text = trimmedSentences.join("\n")
      notes.push(`[HARD ENFORCEMENT] Trimmed bullets from ${bulletCount} to ${constraints.maxResponseBullets}`)
      repaired = true
    }
  }
  
  // Final cleanup
  text = text.replace(/\s+/g, " ").trim()
  
  return {
    text,
    repaired,
    notes,
  }
}
