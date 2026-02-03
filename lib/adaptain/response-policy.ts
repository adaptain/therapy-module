/**
 * Response policy layer v5.3 — empathic direct mode + RESPOND_TO_ALL_INPUTS
 *
 * Changes in v5.3 (v959):
 * - Added ResponseContract with RESPOND_TO_ALL_INPUTS = true
 * - System ALWAYS generates a response, even for depth:1, no insight, no pattern match
 * - Fallback chain: insight → calibration → reentry → universal fallback
 *
 * Changes in v5.2:
 * - 70-80% of responses are direct without quoting user text
 * - Quoting is contextual and rare (only for emotionally intense content)
 * - Maintains empathic tone and insight-based structure
 */

import type { ConversationMode } from "./os-core"

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v959: RESPONSE CONTRACT — UNIVERSAL RESPONSE GUARANTEE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const ResponseContract = {
  /** System ALWAYS responds to every user input */
  RESPOND_TO_ALL_INPUTS: true,
  
  /** Fallback chain priority */
  FALLBACK_CHAIN: ["insight", "calibration", "reentry", "universal"] as const,
  
  /** Never return these values from response generation */
  FORBIDDEN_RETURNS: ["null", "undefined", "", "skip", "noPrompt"] as const,
  
  /** Minimum response guarantee */
  MINIMUM_RESPONSE: {
    pl: "Jestem tu z Tobą. Powiedz mi więcej.",
    en: "I'm here with you. Tell me more."
  }
} as const

export type FallbackChainStep = typeof ResponseContract.FALLBACK_CHAIN[number]

export interface UniversalFallbackResult {
  response: string
  fallbackStep: FallbackChainStep
  reason: string
}

/**
 * v959: Universal fallback generator — ALWAYS returns a valid response
 * Called when all other layers fail or return null/undefined
 */
export function generateUniversalFallback(
  lang: "pl" | "en",
  context?: {
    userText?: string
    depth?: number
    hasInsight?: boolean
    hasPattern?: boolean
  }
): UniversalFallbackResult {
  const { userText = "", depth = 1, hasInsight = false, hasPattern = false } = context || {}
  
  // Determine which fallback step to use
  let fallbackStep: FallbackChainStep = "universal"
  
  if (hasInsight && depth >= 2) {
    fallbackStep = "insight"
  } else if (userText.length > 20) {
    fallbackStep = "calibration"
  } else if (userText.length > 0) {
    fallbackStep = "reentry"
  }
  
  // Generate response based on fallback step
  const responses: Record<FallbackChainStep, Record<"pl" | "en", string[]>> = {
    insight: {
      pl: [
        "To ciekawe, co mówisz. Chcesz rozwinąć tę myśl?",
        "Widzę, że to jest dla Ciebie ważne. Powiedz mi więcej.",
        "Słyszę Cię. Co jeszcze chcesz mi powiedzieć?"
      ],
      en: [
        "That's interesting what you're saying. Would you like to expand on that?",
        "I can see this matters to you. Tell me more.",
        "I hear you. What else would you like to share?"
      ]
    },
    calibration: {
      pl: [
        "Rozumiem. Pomóż mi lepiej zrozumieć — co jest w tym dla Ciebie najważniejsze?",
        "Dziękuję, że się dzielisz. Co teraz czujesz?",
        "To brzmi znacząco. Od czego chciałbyś zacząć?"
      ],
      en: [
        "I understand. Help me understand better — what's most important to you here?",
        "Thank you for sharing. What are you feeling right now?",
        "That sounds significant. Where would you like to start?"
      ]
    },
    reentry: {
      pl: [
        "Jestem tu z Tobą. Co chciałbyś mi dziś powiedzieć?",
        "Słucham. O czym myślisz?",
        "Jestem obecny. Co jest teraz na Twojej głowie?"
      ],
      en: [
        "I'm here with you. What would you like to tell me today?",
        "I'm listening. What's on your mind?",
        "I'm present. What's on your mind right now?"
      ]
    },
    universal: {
      pl: [
        ResponseContract.MINIMUM_RESPONSE.pl,
        "Jestem tu. Możesz powiedzieć cokolwiek.",
        "Słucham Cię uważnie. Co chcesz mi przekazać?"
      ],
      en: [
        ResponseContract.MINIMUM_RESPONSE.en,
        "I'm here. You can say anything.",
        "I'm listening carefully. What would you like to share?"
      ]
    }
  }
  
  const options = responses[fallbackStep][lang]
  const response = options[Math.floor(Math.random() * options.length)]
  
  console.log(`[v959] Universal fallback activated: step=${fallbackStep}, reason=no_valid_response`)
  
  return {
    response,
    fallbackStep,
    reason: `depth=${depth}, hasInsight=${hasInsight}, hasPattern=${hasPattern}, textLength=${userText.length}`
  }
}

export type ResponseDiagnostics = {
  originalLength: number
  trimmedLength: number
  questionCount: number
}

export type ResponseStyle = "short" | "medium" | "elaborate"

export interface ResponseContext {
  mode?: ConversationMode
  hasResolution?: boolean
  insightDepth?: number
  conversationContinue?: boolean
  reasoningBridge?: {
    used: boolean
    quote: string
    domains: string[]
  }
}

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

function limitSentences(text: string, style: ResponseStyle, context?: ResponseContext): string {
  if (style === "elaborate" || context?.mode === "DEEP_RESPONSE" || context?.hasResolution) {
    return text
  }

  let maxSentences = style === "short" ? 2 : 3
  if (context?.insightDepth && context.insightDepth >= 3) {
    maxSentences = Math.max(maxSentences, 5)
  }
  if (context?.insightDepth && context.insightDepth >= 4) {
    maxSentences = Math.max(maxSentences, 7)
  }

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

  if (sentences.length <= 1) {
    return text
  }

  const lastSentence = sentences[sentences.length - 1]
  if (hasAnchoringStatement(text) && isGenericTrailingQuestion(lastSentence)) {
    return sentences.slice(0, -1).join(" ")
  }

  return text
}

function humanizeFirstSentence(text: string): string {
  const firstSentenceEnd = text.search(/[.!?]/)
  if (firstSentenceEnd === -1) {
    return text
  }

  const firstSentence = text.slice(0, firstSentenceEnd + 1)
  const rest = text.slice(firstSentenceEnd + 1)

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

  if (!hasQuestion) {
    return text
  }

  if (consecutiveQuestionCount >= 1) {
    const withoutTrailing = removeTrailingQuestion(text)
    if (withoutTrailing !== text && withoutTrailing.length >= 20) {
      const closer = PRESENCE_CLOSERS[Math.floor(Math.random() * PRESENCE_CLOSERS.length)]
      return withoutTrailing + " " + closer
    }
  }

  return text
}

let consecutiveNoQuestionCount = 0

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

export function hasEmotionalIntensity(text: string): boolean {
  const lower = text.toLowerCase()
  const allMarkers = [...EMOTIONAL_INTENSITY_MARKERS_PL, ...EMOTIONAL_INTENSITY_MARKERS_EN]
  return allMarkers.some((marker) => lower.includes(marker))
}

const EMPATHIC_DIRECT_OPENERS_PL = [
  "Rozumiem, to może być trudne.",
  "To naturalna reakcja w takiej sytuacji.",
  "Spróbujmy zobaczyć, co się za tym kryje.",
  "Zatrzymajmy się na chwilę przy tym, co czujesz.",
]

const EMPATHIC_DIRECT_OPENERS_EN = [
  "I understand, this can be difficult.",
  "That's a natural reaction in this situation.",
  "Let's try to see what's behind this.",
  "Let's pause for a moment with what you're feeling.",
]

export function selectEmpathicDirectOpener(isPolish: boolean): string {
  const openers = isPolish ? EMPATHIC_DIRECT_OPENERS_PL : EMPATHIC_DIRECT_OPENERS_EN
  return openers[Math.floor(Math.random() * openers.length)]
}

export function generateContinuityPrompt(userMessage: string, language: "pl" | "en"): string {
  const isPolish = language === "pl"

  // Check for emotional intensity - only then use contextual quote
  if (hasEmotionalIntensity(userMessage)) {
    // Extract the emotionally intense fragment (first sentence or up to 40 chars)
    const firstSentenceEnd = userMessage.search(/[.!?]/)
    const fragment =
      firstSentenceEnd > 0 && firstSentenceEnd < 50
        ? userMessage.slice(0, firstSentenceEnd)
        : userMessage.slice(0, 40).trim() + (userMessage.length > 40 ? "..." : "")

    if (isPolish) {
      return `Mówisz — „${fragment}". Co jeszcze jest w tym dla Ciebie ważne?`
    } else {
      return `You say — "${fragment}". What else feels important about this?`
    }
  }

  // Default: empathic direct response without quoting (70-80% of cases)
  if (isPolish) {
    const templates = [
      "Rozumiem. Co jeszcze jest w tym dla Ciebie ważne?",
      "To brzmi jak coś ważnego. Chcesz to rozwinąć?",
      "Widzę, że to dla Ciebie istotne. Jak się teraz czujesz?",
    ]
    return templates[Math.floor(Math.random() * templates.length)]
  } else {
    const templates = [
      "I understand. What else feels important about this?",
      "This sounds significant. Want to explore it further?",
      "I can see this matters to you. How are you feeling right now?",
    ]
    return templates[Math.floor(Math.random() * templates.length)]
  }
}

export function applyResponsePolicy(
  text: string,
  diagnostics?: ResponseDiagnostics,
  responseStyle?: ResponseStyle,
  context?: ResponseContext,
): string {
  if (text == null || text === "") {
    if (diagnostics) {
      diagnostics.originalLength = 0
      diagnostics.trimmedLength = 0
      diagnostics.questionCount = 0
    }
    return ""
  }

  const trimmed = text.trim()

  if (diagnostics) {
    diagnostics.originalLength = text.length
    diagnostics.trimmedLength = trimmed.length
    diagnostics.questionCount = countQuestions(trimmed)
  }

  if (trimmed === "") {
    return ""
  }

  if (context?.reasoningBridge?.used) {
    console.log("[RESPONSE_POLICY] Preserving reasoning bridge structure for domains:", context.reasoningBridge.domains)
    // Allow longer responses for bridge outputs (up to 7 sentences)
    const sentences: string[] = []
    let current = ""
    for (const char of trimmed) {
      current += char
      if (char === "." || char === "!" || char === "?") {
        sentences.push(current.trim())
        current = ""
      }
    }
    if (current.trim()) sentences.push(current.trim())
    return sentences.slice(0, 7).join(" ")
  }

  if (context?.mode === "ACTION_PLANNING" || context?.mode === "GENERAL") {
    console.log("[RESPONSE_POLICY] Bypassing empathic filters for mode:", context.mode)
    return trimmed
  }

  if (trimmed.length < 20) {
    return trimmed + getSupportiveSuffix(trimmed)
  }

  if (context?.mode === "DEEP_RESPONSE" || context?.conversationContinue) {
    // Still apply basic limit for continuity mode (max 3 sentences)
    if (context?.conversationContinue) {
      const sentences: string[] = []
      let current = ""
      for (const char of trimmed) {
        current += char
        if (char === "." || char === "!" || char === "?") {
          sentences.push(current.trim())
          current = ""
        }
      }
      if (current.trim()) sentences.push(current.trim())
      return sentences.slice(0, 3).join(" ")
    }
    return trimmed
  }

  let result = trimmed
  if (responseStyle === "short" || responseStyle === "medium") {
    result = humanizeFirstSentence(result)

    if (!context?.hasResolution) {
      result = replaceGenericAreaQuestions(result)
    }

    const shouldForceKeepQuestion = consecutiveNoQuestionCount >= 2

    if (!shouldForceKeepQuestion && !context?.hasResolution) {
      result = removeTrailingQuestion(result)
    }

    if (!endsWithPresence(result)) {
      result = applyRhythmRule(result)
    }

    result = limitSentences(result, responseStyle, context)

    const hasQuestion = result.includes("?")
    if (hasQuestion) {
      consecutiveNoQuestionCount = 0
      consecutiveQuestionCount++
    } else {
      consecutiveNoQuestionCount++
      consecutiveQuestionCount = 0
    }

    return result
  }

  if (responseStyle === "elaborate") {
    return limitSentences(result, responseStyle, context)
  }

  return result
}
