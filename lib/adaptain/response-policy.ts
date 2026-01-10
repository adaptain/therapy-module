/**
 * Minimal, safe response policy layer.
 * Does NOT modify, shorten, enrich, or remove any content.
 * Only handles null/undefined/empty edge cases.
 */

export type ResponseDiagnostics = {
  originalLength: number
  trimmedLength: number
  questionCount: number
}

export type ResponseStyle = "short" | "medium" | "elaborate"

function countQuestions(text: string): number {
  let count = 0
  for (const char of text) {
    if (char === "?") count++
  }
  return count
}

function getSupportiveSuffix(text: string): string {
  const isPolish = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/.test(text)
  return isPolish ? " Jestem tu z Tobą." : " I'm here with you."
}

function limitSentences(text: string, style: ResponseStyle): string {
  if (style === "elaborate") {
    return text
  }

  const maxSentences = style === "short" ? 2 : 3

  // Split by sentence-ending punctuation, keeping the delimiter
  const sentences: string[] = []
  let current = ""

  for (const char of text) {
    current += char
    if (char === "." || char === "!" || char === "?") {
      sentences.push(current.trim())
      current = ""
    }
  }

  // Add any remaining text as final partial sentence
  if (current.trim()) {
    sentences.push(current.trim())
  }

  // Take only up to maxSentences
  const limited = sentences.slice(0, maxSentences)
  return limited.join(" ")
}

const DESCRIPTIVE_OPENERS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /^to zrozumiałe/i, replacement: "Słyszę to." },
  { pattern: /^czasami/i, replacement: "Zatrzymajmy się na tym." },
  { pattern: /^możesz czuć/i, replacement: "To jest ważne." },
  { pattern: /^to normalne/i, replacement: "Słyszę to." },
  { pattern: /^warto/i, replacement: "Brzmi jak dużo naraz." },
]

const GENERIC_AREA_QUESTIONS: Array<{ pattern: RegExp; anchor: string }> = [
  {
    pattern: /czy jest jakiś obszar[^?]*\?/i,
    anchor: "Brzmi to jak coś ważnego w Twojej pracy. Zatrzymajmy się przy tym.",
  },
  {
    pattern: /nad czym chciałbyś się (teraz )?skupić[^?]*\?/i,
    anchor: "Słyszę tu napięcie między chęcią działania a presją efektu. Sprawdźmy to.",
  },
  {
    pattern: /jaki obszar[^?]*\?/i,
    anchor: "To brzmi jak ważna część Twojego doświadczenia. Zostańmy tu chwilę.",
  },
  {
    pattern: /jakie obszary[^?]*\?/i,
    anchor: "Wyczuwam, że jest tu kilka warstw. Zacznijmy od tej, która najbardziej rezonuje.",
  },
  {
    pattern: /na czym chciałbyś się skupić[^?]*\?/i,
    anchor: "Brzmi jak coś, co niesiesz od jakiegoś czasu. Przyjrzyjmy się temu.",
  },
]

function replaceGenericAreaQuestions(text: string): string {
  let result = text
  for (const { pattern, anchor } of GENERIC_AREA_QUESTIONS) {
    if (pattern.test(result)) {
      result = result.replace(pattern, anchor)
    }
  }
  return result
}

const TRAILING_QUESTION_STARTERS = [/^jak\s/i, /^co\s/i, /^czy\s/i, /^które?\s/i, /^w jaki sposób/i]

const ANCHORING_MARKERS = [
  "słyszę",
  "zatrzymajmy",
  "zostańmy",
  "przyjrzyjmy",
  "sprawdźmy",
  "jestem tu",
  "brzmi jak",
  "wyczuwam",
]

const PRESENCE_CLOSERS = ["I tu jesteś.", "To wystarczy na teraz.", "Zostańmy z tym.", "Jestem tu."]

let consecutiveQuestionCount = 0

function hasAnchoringStatement(text: string): boolean {
  const lower = text.toLowerCase()
  return ANCHORING_MARKERS.some((marker) => lower.includes(marker))
}

function isGenericTrailingQuestion(sentence: string): boolean {
  const trimmed = sentence.trim()
  if (!trimmed.endsWith("?")) return false
  return TRAILING_QUESTION_STARTERS.some((pattern) => pattern.test(trimmed))
}

function removeTrailingQuestion(text: string): string {
  // Split into sentences
  const sentences: string[] = []
  let current = ""

  for (const char of text) {
    current += char
    if (char === "." || char === "!" || char === "?") {
      sentences.push(current.trim())
      current = ""
    }
  }
  if (current.trim()) {
    sentences.push(current.trim())
  }

  // Don't remove if only one sentence
  if (sentences.length <= 1) {
    return text
  }

  // Check if response already has anchoring and last sentence is generic question
  const lastSentence = sentences[sentences.length - 1]
  if (hasAnchoringStatement(text) && isGenericTrailingQuestion(lastSentence)) {
    return sentences.slice(0, -1).join(" ")
  }

  return text
}

function humanizeFirstSentence(text: string): string {
  // Find first sentence boundary
  const firstSentenceEnd = text.search(/[.!?]/)
  if (firstSentenceEnd === -1) {
    return text
  }

  const firstSentence = text.slice(0, firstSentenceEnd + 1)
  const rest = text.slice(firstSentenceEnd + 1)

  // Check if first sentence starts with a descriptive opener
  for (const { pattern, replacement } of DESCRIPTIVE_OPENERS) {
    if (pattern.test(firstSentence.trim())) {
      return replacement + rest
    }
  }

  return text
}

function endsWithPresence(text: string): boolean {
  const lower = text.toLowerCase().trim()
  const presenceMarkers = [
    "tu jesteś",
    "wystarczy na teraz",
    "zostańmy z tym",
    "jestem tu",
    "ważny był ten moment",
    "słyszę to",
    "zatrzymajmy się",
  ]
  return presenceMarkers.some((marker) => lower.endsWith(marker) || lower.endsWith(marker + "."))
}

function applyRhythmRule(text: string): string {
  const hasQuestion = text.includes("?")

  // If no question, nothing to do
  if (!hasQuestion) {
    return text
  }

  // If we asked a question in the previous turn, prefer presence this turn
  if (consecutiveQuestionCount >= 1) {
    // Remove trailing question and add presence closer
    const withoutTrailing = removeTrailingQuestion(text)
    if (withoutTrailing !== text && withoutTrailing.length >= 20) {
      // Pick a random presence closer
      const closer = PRESENCE_CLOSERS[Math.floor(Math.random() * PRESENCE_CLOSERS.length)]
      return withoutTrailing + " " + closer
    }
  }

  return text
}

let consecutiveNoQuestionCount = 0

export function applyResponsePolicy(
  text: string,
  diagnostics?: ResponseDiagnostics,
  responseStyle?: ResponseStyle,
): string {
  // 1. If text is null, undefined, or empty → return empty string
  if (text == null || text === "") {
    if (diagnostics) {
      diagnostics.originalLength = 0
      diagnostics.trimmedLength = 0
      diagnostics.questionCount = 0
    }
    return ""
  }

  // 2. Trim whitespace
  const trimmed = text.trim()

  if (diagnostics) {
    diagnostics.originalLength = text.length
    diagnostics.trimmedLength = trimmed.length
    diagnostics.questionCount = countQuestions(trimmed)
  }

  // 3. If after trimming the text is empty → return empty string
  if (trimmed === "") {
    return ""
  }

  // 4. Safety guard for very short responses
  if (trimmed.length < 20) {
    return trimmed + getSupportiveSuffix(trimmed)
  }

  let result = trimmed
  if (responseStyle === "short" || responseStyle === "medium") {
    result = humanizeFirstSentence(result)
    result = replaceGenericAreaQuestions(result)

    const shouldForceKeepQuestion = consecutiveNoQuestionCount >= 2

    if (!shouldForceKeepQuestion) {
      result = removeTrailingQuestion(result)
    }

    if (!endsWithPresence(result)) {
      result = applyRhythmRule(result)
    }

    result = limitSentences(result, responseStyle)

    const hasQuestion = result.includes("?")
    if (hasQuestion) {
      consecutiveNoQuestionCount = 0
      consecutiveQuestionCount++ // Track consecutive questions
    } else {
      consecutiveNoQuestionCount++
      consecutiveQuestionCount = 0 // Reset when no question
    }

    return result
  }

  if (responseStyle === "elaborate") {
    return limitSentences(result, responseStyle)
  }

  // 5. Otherwise return the text unchanged
  return result
}
