/**
 * Human Dialogue Reasoning Layer v2.2
 * PLAN → VALIDATION → COMPOSITION architecture
 */

// ============================================
// TYPES
// ============================================

export type ToneLabel = "calm" | "tense" | "angry" | "sad" | "joy" | "neutral"
export type AssistantOpener = "hear" | "sounds" | "other"
export type SessionVector = "relief" | "clarity" | "action" | null
export type StyleGovernor = any // Import StyleGovernor type from os-core

export interface DialoguePlan {
  quote_fragment: string // max 12 words from user
  tone: {
    label: ToneLabel
    intensity: number // 1-10
    evidence: string[]
  }
  topic: string // 1-4 words
  topic_shift: boolean
  bridge_sentence: string // 1 sentence; empty if topic_shift=false
  hypothesis: string // 1 sentence cautious interpretation
  micro_step: string // 1 concrete thing to do today
  question: string // 1 short question
  do_not_do: string[] // 1-3 things to avoid
  deepening_hook?: string // 1 sentence max ~16 words, grounded in draft + quote
}

export interface DialogueMemory {
  lastAssistantQuestion: string | null
  lastUserTone: { label: ToneLabel; intensity: number } | null
  lastTopic: string | null
  openLoop: string | null // 1 sentence: what's unresolved
  lastAssistantOpener: AssistantOpener
  sessionVector: SessionVector
}

export interface DialoguePlanContext {
  memory: DialogueMemory
  userMessage: string
  language: "pl" | "en"
  // HDRL v2.1 REWRITE mode: draft from main engine
  draftAssistantText?: string
  draftNextQuestion?: string
  osCoreContext?: any | null
  knowledgePack?: KnowledgePack | null
  styleGovernor?: StyleGovernor | null
}

export interface ValidationResult {
  ok: boolean
  errors: string[]
  blockedResetPhrase?: boolean
  blockedAutopilotOpener?: boolean
  deepeningHookPresent?: boolean
  deepeningHookMarkersMatched?: string[]
}

// ============================================
// TOKENIZER + SIMILARITY
// ============================================

const POLISH_STOPWORDS = new Set([
  "i",
  "w",
  "na",
  "z",
  "do",
  "nie",
  "to",
  "co",
  "jak",
  "się",
  "że",
  "a",
  "o",
  "czy",
  "ja",
  "ty",
  "on",
  "ona",
  "my",
  "wy",
  "oni",
  "ale",
  "bo",
  "jest",
  "są",
  "był",
  "była",
  "było",
  "będzie",
  "może",
  "tak",
  "ten",
  "ta",
  "te",
  "tego",
  "tej",
  "tym",
  "tych",
  "mnie",
  "mi",
  "cię",
  "ci",
  "go",
  "mu",
  "jej",
  "nas",
  "wam",
  "ich",
  "im",
  "sobie",
  "siebie",
])

const ENGLISH_STOPWORDS = new Set([
  "i",
  "me",
  "my",
  "myself",
  "we",
  "our",
  "ours",
  "ourselves",
  "you",
  "your",
  "yours",
  "yourself",
  "yourselves",
  "he",
  "him",
  "his",
  "himself",
  "she",
  "her",
  "hers",
  "herself",
  "it",
  "its",
  "itself",
  "they",
  "them",
  "their",
  "theirs",
  "themselves",
  "what",
  "which",
  "who",
  "whom",
  "this",
  "that",
  "these",
  "those",
  "am",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "have",
  "has",
  "had",
  "having",
  "do",
  "does",
  "did",
  "doing",
  "a",
  "an",
  "the",
  "and",
  "but",
  "if",
  "or",
  "because",
  "as",
  "until",
  "while",
  "of",
  "at",
  "by",
  "for",
  "with",
  "about",
  "against",
  "between",
  "into",
  "through",
  "during",
  "before",
  "after",
  "above",
  "below",
  "to",
  "from",
  "up",
  "down",
  "in",
  "out",
  "on",
  "off",
  "over",
  "under",
  "again",
  "further",
  "then",
  "once",
  "here",
  "there",
  "when",
  "where",
  "why",
  "how",
  "all",
  "each",
  "few",
  "more",
  "most",
  "other",
  "some",
  "such",
  "no",
  "nor",
  "not",
  "only",
  "own",
  "same",
  "so",
  "than",
  "too",
  "very",
  "s",
  "t",
  "can",
  "will",
  "just",
  "don",
  "should",
  "now",
])

export function tokenize(text: string, language: "pl" | "en" = "pl"): string[] {
  if (!text) return []
  const stopwords = language === "pl" ? POLISH_STOPWORDS : ENGLISH_STOPWORDS
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ") // remove punctuation, keep letters/numbers
    .split(/\s+/)
    .filter((t) => t.length > 1 && !stopwords.has(t))
}

export function computeSimilarity(a: string, b: string, language: "pl" | "en" = "pl"): number {
  if (!a || !b) return 0
  const tokensA = new Set(tokenize(a, language))
  const tokensB = new Set(tokenize(b, language))
  if (tokensA.size === 0 || tokensB.size === 0) return 0
  const intersection = [...tokensA].filter((t) => tokensB.has(t)).length
  const union = new Set([...tokensA, ...tokensB]).size
  return union > 0 ? intersection / union : 0
}

// ============================================
// TONE HEURISTIC (deterministic hint)
// ============================================

const EMOTION_WORDS_PL: Record<ToneLabel, string[]> = {
  angry: [
    "wkurza",
    "wściekły",
    "wściekła",
    "zły",
    "zła",
    "cholera",
    "kurwa",
    "pieprz",
    "nienawidz",
    "irytuje",
    "denerwuje",
  ],
  sad: ["smutny", "smutna", "płacz", "smutek", "boli", "ból", "samotny", "samotna", "beznadziejn", "przygnębion"],
  tense: ["stres", "nerwowy", "nerwowa", "napięcie", "lęk", "boję", "martwi", "niepokój", "panika"],
  joy: ["szczęśliwy", "szczęśliwa", "radość", "cieszę", "super", "wspaniale", "świetnie", "cudownie"],
  calm: ["spokojny", "spokojna", "spokój", "relaks", "dobrze", "ok", "w porządku"],
  neutral: [],
}

const EMOTION_WORDS_EN: Record<ToneLabel, string[]> = {
  angry: ["angry", "furious", "pissed", "mad", "hate", "annoyed", "irritated", "frustrated"],
  sad: ["sad", "crying", "depressed", "lonely", "hopeless", "miserable", "grief", "heartbroken"],
  tense: ["stressed", "anxious", "worried", "nervous", "panic", "scared", "afraid", "tense"],
  joy: ["happy", "joy", "excited", "great", "wonderful", "amazing", "fantastic", "thrilled"],
  calm: ["calm", "peaceful", "relaxed", "fine", "okay", "good", "content"],
  neutral: [],
}

export function inferToneHeuristic(
  text: string,
  language: "pl" | "en" = "pl",
): { label: ToneLabel; intensity: number; evidence: string[] } {
  const lower = text.toLowerCase()
  const emotionWords = language === "pl" ? EMOTION_WORDS_PL : EMOTION_WORDS_EN

  // Count emotion markers
  const matches: Record<ToneLabel, string[]> = {
    angry: [],
    sad: [],
    tense: [],
    joy: [],
    calm: [],
    neutral: [],
  }

  for (const [tone, words] of Object.entries(emotionWords) as [ToneLabel, string[]][]) {
    for (const word of words) {
      if (lower.includes(word)) {
        matches[tone].push(word)
      }
    }
  }

  // Check caps ratio (shouting indicator)
  const capsRatio = (text.match(/[A-ZĄĆĘŁŃÓŚŹŻ]/g)?.length || 0) / Math.max(text.length, 1)
  const exclamationCount = (text.match(/!/g) || []).length

  // Determine dominant tone
  let dominant: ToneLabel = "neutral"
  let maxMatches = 0

  for (const [tone, found] of Object.entries(matches) as [ToneLabel, string[]][]) {
    if (found.length > maxMatches) {
      maxMatches = found.length
      dominant = tone
    }
  }

  // Intensity calculation
  let intensity = Math.min(10, maxMatches * 2 + exclamationCount + (capsRatio > 0.3 ? 3 : 0))
  if (intensity === 0) intensity = 3 // baseline neutral

  // Evidence
  const evidence = [
    ...matches[dominant],
    ...(capsRatio > 0.3 ? ["CAPS"] : []),
    ...(exclamationCount > 2 ? [`${exclamationCount} exclamations`] : []),
  ]

  return { label: dominant, intensity, evidence }
}

// ============================================
// PLAN VALIDATION
// ============================================

const SIMILARITY_THRESHOLD = 0.55
const VALID_TONE_LABELS: ToneLabel[] = ["calm", "tense", "angry", "sad", "joy", "neutral"]

const ENGLISH_STARTERS_FORBIDDEN_IN_PL = [
  /\bUser\s+feels?\b/i,
  /\bUser\s+seeks?\b/i,
  /\bUser\s+wants?\b/i,
  /\bUser\s+needs?\b/i,
  /\bUser\s+is\b/i,
  /\bMaybe\s+worth\b/i,
  /\bIt\s+seems?\s+like\b/i,
  /\bI\s+sense\s+that\b/i,
]

const RESET_DENYLIST_PL = [
  /nie mam dost[eę]pu do/i,
  /nie mam teraz dost[eę]pu/i,
  /nie pami[eę]tam poprzednich/i,
  /nie pami[eę]tam wcze[sś]niejszych/i,
  /nie widz[eę] poprzednich/i,
  /nie widz[eę] wcze[sś]niejszych/i,
  /nie mam wgl[aą]du/i,
  /nie mam podgl[aą]du/i,
]

const RESET_DENYLIST_EN = [/i don'?t have access/i, /i can'?t see previous/i, /i don'?t remember previous/i]

const GROUNDING_MARKERS_PL = [
  "lęk",
  "napięc",
  "złość",
  "smut",
  "wstyd",
  "ulga",
  "spok",
  "wzorzec",
  "unik",
  "chron",
  "presj",
  "kontrol",
  "potrzeb",
  "brakuje",
  "ważne",
]

const GROUNDING_MARKERS_EN = [
  "fear",
  "tension",
  "anger",
  "sad",
  "shame",
  "relief",
  "calm",
  "pattern",
  "avoid",
  "protect",
  "pressure",
  "control",
  "need",
  "missing",
  "important",
]

const EMOTION_MARKERS_FOR_PAUSE = [
  "lęk",
  "spokój",
  "ważne",
  "ulga",
  "napięcie",
  "fear",
  "calm",
  "important",
  "relief",
  "tension",
]

function checkDeepeningHookGrounding(
  hook: string,
  quoteFragment: string,
  draftText: string,
  language: "pl" | "en",
): { grounded: boolean; matchedMarkers: string[] } {
  const markers = language === "pl" ? GROUNDING_MARKERS_PL : GROUNDING_MARKERS_EN
  const hookLower = hook.toLowerCase()
  const matchedMarkers: string[] = []

  // Check for grounding markers
  for (const marker of markers) {
    if (hookLower.includes(marker)) {
      matchedMarkers.push(marker)
    }
  }

  if (matchedMarkers.length > 0) {
    return { grounded: true, matchedMarkers }
  }

  // Fallback: check token overlap with quote or draft
  const hookTokens = tokenize(hook, language)
  const quoteTokens = new Set(tokenize(quoteFragment, language))
  const draftTokens = new Set(tokenize(draftText, language))

  for (const token of hookTokens) {
    if (quoteTokens.has(token) || draftTokens.has(token)) {
      matchedMarkers.push(`token:${token}`)
      return { grounded: true, matchedMarkers }
    }
  }

  return { grounded: false, matchedMarkers: [] }
}

export function validatePlan(plan: DialoguePlan, ctx: DialoguePlanContext): ValidationResult {
  const errors: string[] = []
  let blockedResetPhrase = false
  let blockedAutopilotOpener = false
  let deepeningHookPresent = false
  let deepeningHookMarkersMatched: string[] = []

  // 1. quote_fragment not empty
  if (!plan.quote_fragment || plan.quote_fragment.trim().length === 0) {
    errors.push("quote_fragment is empty")
  }

  // 2. tone.label valid
  if (!plan.tone || !VALID_TONE_LABELS.includes(plan.tone.label)) {
    errors.push(`tone.label invalid: ${plan.tone?.label}`)
  }

  const styleGovernor = ctx.styleGovernor || ctx.osCoreContext?.styleGovernor
  const allowSkipQuestion =
    styleGovernor?.mode === "SYSTEM_IDENTITY" ||
    styleGovernor?.mode === "EXPLANATORY" ||
    styleGovernor?.allowQuestion === false
  if (!allowSkipQuestion && (!plan.question || plan.question.trim().length === 0)) {
    errors.push("question is empty")
  }

  // 4. similarity check against lastAssistantQuestion
  if (plan.question && ctx.memory.lastAssistantQuestion) {
    const similarity = computeSimilarity(plan.question, ctx.memory.lastAssistantQuestion, ctx.language)
    if (similarity >= SIMILARITY_THRESHOLD) {
      errors.push(`question too similar to previous (similarity=${similarity.toFixed(2)} >= ${SIMILARITY_THRESHOLD})`)
    }
  }

  // 5. topic_shift requires bridge_sentence
  if (plan.topic_shift === true) {
    if (!plan.bridge_sentence || plan.bridge_sentence.trim().length === 0) {
      errors.push("topic_shift=true but bridge_sentence is empty")
    }
  }

  // 6. bridge_sentence should be 1 sentence (no newlines)
  if (plan.bridge_sentence && plan.bridge_sentence.trim().length > 0) {
    if (plan.bridge_sentence.includes("\n")) {
      errors.push("bridge_sentence contains newlines (should be 1 sentence)")
    }
  }

  // 7. No "User" word in any text field
  const textFields = [
    plan.quote_fragment,
    plan.bridge_sentence,
    plan.hypothesis,
    plan.micro_step,
    plan.question,
    plan.deepening_hook,
  ]
  for (const field of textFields) {
    if (field && /\bUser\b/i.test(field)) {
      errors.push(`field contains forbidden word "User": "${field.slice(0, 50)}..."`)
    }
  }

  // 8. Polish language check: no English starters when language=pl
  if (ctx.language === "pl") {
    for (const field of textFields) {
      if (!field) continue
      for (const regex of ENGLISH_STARTERS_FORBIDDEN_IN_PL) {
        if (regex.test(field)) {
          errors.push(`field contains English phrase in Polish mode: "${field.slice(0, 50)}..."`)
          break
        }
      }
    }
  }

  // 9. Reset/no-access denylist check
  const denylist = ctx.language === "pl" ? RESET_DENYLIST_PL : RESET_DENYLIST_EN
  for (const field of textFields) {
    if (!field) continue
    for (const regex of denylist) {
      if (regex.test(field)) {
        errors.push(`field contains forbidden reset/no-access phrase: "${field.slice(0, 60)}..."`)
        blockedResetPhrase = true
        break
      }
    }
    if (blockedResetPhrase) break
  }

  // 10. Autopilot opener check
  if (ctx.memory.lastAssistantOpener === "hear") {
    for (const field of textFields) {
      if (field && /^Słysz[eę]/i.test(field.trim())) {
        errors.push(`field starts with "Słyszę" but previous turn also used "hear" opener`)
        blockedAutopilotOpener = true
        break
      }
    }
  }
  if (ctx.memory.lastAssistantOpener === "sounds") {
    for (const field of textFields) {
      if (field && /^To brzmi/i.test(field.trim())) {
        errors.push(`field starts with "To brzmi" but previous turn also used "sounds" opener`)
        blockedAutopilotOpener = true
        break
      }
    }
  }

  // Validate deepening_hook
  if (plan.deepening_hook && plan.deepening_hook.trim().length > 0) {
    deepeningHookPresent = true
    const hook = plan.deepening_hook.trim()

    // Must be single sentence (no newlines)
    if (hook.includes("\n")) {
      errors.push("deepening_hook contains newlines (should be 1 sentence)")
    }

    // Must not start with "Słyszę" or "To brzmi"
    if (/^Słysz[eę]/i.test(hook) || /^To brzmi/i.test(hook)) {
      errors.push(`deepening_hook starts with forbidden opener: "${hook.slice(0, 30)}..."`)
    }

    // Check grounding
    const groundingResult = checkDeepeningHookGrounding(
      hook,
      plan.quote_fragment || "",
      ctx.draftAssistantText || "",
      ctx.language,
    )
    deepeningHookMarkersMatched = groundingResult.matchedMarkers

    if (!groundingResult.grounded) {
      errors.push("deepening_hook is not grounded (no markers or token overlap with quote/draft)")
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    blockedResetPhrase,
    blockedAutopilotOpener,
    deepeningHookPresent,
    deepeningHookMarkersMatched,
  }
}

// ============================================
// COMPOSE ASSISTANT TEXT
// ============================================

const EMPATHIC_DIRECT_OPENERS_PL = [
  "Rozumiem, to może być trudne.",
  "To naturalna reakcja w takiej sytuacji.",
  "Spróbujmy zobaczyć, co się za tym kryje.",
  "Zatrzymajmy się na chwilę przy tym, co czujesz.",
  "Widzę, że to dla Ciebie ważne.",
  "To brzmi jak coś, co niesiesz od jakiegoś czasu.",
]

const EMPATHIC_DIRECT_OPENERS_EN = [
  "I understand, this can be difficult.",
  "That's a natural reaction in this situation.",
  "Let's try to see what's behind this.",
  "Let's pause for a moment with what you're feeling.",
  "I can see this is important to you.",
  "This sounds like something you've been carrying for a while.",
]

// Emotional intensity markers that justify contextual quoting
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

function hasEmotionalIntensity(text: string, language: "pl" | "en"): boolean {
  const markers = language === "pl" ? EMOTIONAL_INTENSITY_MARKERS_PL : EMOTIONAL_INTENSITY_MARKERS_EN
  const lower = text.toLowerCase()
  return markers.some((marker) => lower.includes(marker))
}

function selectEmpatheticOpener(language: "pl" | "en"): string {
  const openers = language === "pl" ? EMPATHIC_DIRECT_OPENERS_PL : EMPATHIC_DIRECT_OPENERS_EN
  return openers[Math.floor(Math.random() * openers.length)]
}

export function composeAssistantText(
  plan: DialoguePlan,
  language: "pl" | "en",
  styleGovernor?: StyleGovernor | null,
): string {
  const parts: string[] = []

  // 1. Reference sentence (empathic opener OR contextual quote for emotional intensity)
  if (plan.bridge_sentence && plan.bridge_sentence.trim()) {
    // Topic shift: use bridge without quote
    parts.push(plan.bridge_sentence.trim())
  } else if (plan.quote_fragment && plan.quote_fragment.trim()) {
    // Check if quote has emotional intensity (justify contextual quoting)
    if (hasEmotionalIntensity(plan.quote_fragment, language)) {
      // Contextual quote for emotionally intense content
      const connector = language === "pl" ? "Mówisz — " : "You say — "
      parts.push(`${connector}„${plan.quote_fragment.trim()}"`)
    } else {
      // Default: empathic direct opener WITHOUT quoting
      parts.push(selectEmpatheticOpener(language))
    }
  }

  // 2. Deepening hook (1 sentence)
  if (plan.deepening_hook && plan.deepening_hook.trim()) {
    parts.push(plan.deepening_hook.trim())
  } else if (plan.hypothesis && plan.hypothesis.trim()) {
    if (styleGovernor?.allowHypothesis !== false) {
      parts.push(plan.hypothesis.trim())
    }
  }

  if (styleGovernor?.allowMicroStep !== false && plan.micro_step && plan.micro_step.trim()) {
    parts.push(plan.micro_step.trim())
  }

  if (styleGovernor?.allowQuestion !== false && plan.question && plan.question.trim()) {
    parts.push(plan.question.trim())
  }

  const rawOutput = parts.join(" ")
  if (styleGovernor?.maxSentences && styleGovernor.maxSentences > 0) {
    const sentences = rawOutput.split(/(?<=[.!?])\s+/)
    if (sentences.length > styleGovernor.maxSentences) {
      return sentences.slice(0, styleGovernor.maxSentences).join(" ")
    }
  }

  return rawOutput
}

export function composeAssistantTextWithDraft(
  plan: DialoguePlan,
  language: "pl" | "en",
  draftAssistantText?: string,
  styleGovernor?: StyleGovernor | null,
): string {
  // If plan fields are mostly empty, use draft
  const hasContent = plan.hypothesis?.trim() || plan.micro_step?.trim() || plan.question?.trim()
  if (!hasContent && draftAssistantText) {
    return draftAssistantText
  }

  return composeAssistantText(plan, language, styleGovernor)
}

// ============================================
// BUILD OPEN LOOP (deterministic)
// ============================================

export function buildOpenLoop(plan: DialoguePlan): string {
  // Combine hypothesis + micro_step into 1 short sentence
  const h = plan.hypothesis?.trim() || ""
  const m = plan.micro_step?.trim() || ""
  if (h && m) {
    return `${h.slice(0, 60)}... → ${m.slice(0, 40)}`
  }
  return h || m || ""
}

// ============================================
// PLANNING PROMPT BUILDER
// ============================================

import { buildOsCorePromptHint } from "./os-core"
import type { KnowledgePack } from "./knowledge-packs"
import { formatKnowledgePackForPrompt } from "./knowledge-packs"

export function buildPlanningPrompt(ctx: DialoguePlanContext): string {
  const {
    memory,
    userMessage,
    language,
    draftAssistantText,
    draftNextQuestion,
    osCoreContext,
    knowledgePack,
    styleGovernor,
  } = ctx
  const toneHint = inferToneHeuristic(userMessage, language)

  const contextBlock = `
CONTEXT (in-memory session state):
- lastAssistantQuestion: ${memory.lastAssistantQuestion ? `"${memory.lastAssistantQuestion}"` : "null"}
- lastTopic: ${memory.lastTopic ? `"${memory.lastTopic}"` : "null"}
- lastUserTone: ${memory.lastUserTone ? `${memory.lastUserTone.label} (intensity ${memory.lastUserTone.intensity})` : "null"}
- openLoop: ${memory.openLoop ? `"${memory.openLoop}"` : "null"}
- lastAssistantOpener: ${memory.lastAssistantOpener || "other"}
- sessionVector: ${memory.sessionVector || "null"}

HEURISTIC TONE HINT (from user message):
- label: ${toneHint.label}
- intensity: ${toneHint.intensity}
- evidence: [${toneHint.evidence.join(", ")}]

USER MESSAGE:
"${userMessage}"
${
  draftAssistantText
    ? `
DRAFT RESPONSE (from main engine — use as base, REWRITE for naturalness):
"${draftAssistantText}"
`
    : ""
}
${
  draftNextQuestion
    ? `
DRAFT QUESTION (from main engine — validate or improve):
"${draftNextQuestion}"
`
    : ""
}
`.trim()

  const openerRule =
    memory.lastAssistantOpener === "hear"
      ? `- ZAKAZ: NIE rozpoczynaj od "Słyszę, że..." (użyto w poprzedniej turze)`
      : memory.lastAssistantOpener === "sounds"
        ? `- ZAKAZ: NIE rozpoczynaj od "To brzmi..." (użyto w poprzedniej turze)`
        : ""

  const vectorGuidance =
    memory.sessionVector === "relief"
      ? `- sessionVector=relief: odpowiedź ma być uspokajająca, regulująca, bez presji
- deepening_hook MUSI łączyć się z ciałem/regulacją (np. oddech, napięcie, ciężar)`
      : memory.sessionVector === "clarity"
        ? `- sessionVector=clarity: odpowiedź ma pomagać zrozumieć wzorce i sens
- deepening_hook MUSI łączyć się ze znaczeniem/wzorcem (np. "to może wskazywać na...", "widzę w tym wzorzec...")`
        : memory.sessionVector === "action"
          ? `- sessionVector=action: odpowiedź ma zawierać konkretny, praktyczny krok
- deepening_hook MUSI łączyć się z barierą/decyzją/realizmem następnego kroku`
          : ""

  const formatInstructions =
    language === "pl"
      ? `
ZADANIE: Wygeneruj plan REWRITE odpowiedzi jako CZYSTY JSON (bez markdown, bez backticks, bez komentarzy).

KRYTYCZNE REGUŁY REWRITE:
- Ten plan służy do PRZEPISANIA draftu engine, nie do wymyślania nowej treści terapeutycznej.
- Wszystkie pola MUSZĄ być po polsku.
- NIGDY nie używaj słowa "User" ani angielskich fraz jak "User feels", "Maybe worth", "It seems".
- NIE dodawaj metakomentarzy o użytkowniku. Pisz bezpośrednio DO użytkownika.
- NIGDY nie pisz fraz typu "nie mam dostępu do", "nie pamiętam poprzednich".
${openerRule}
${vectorGuidance}

STRUKTURA REWRITE (4 segmenty):
1. ZDANIE REFERENCJI: quote_fragment + opcjonalnie bridge_sentence wplecione (nie osobny akapit)
2. deepening_hook: DOKŁADNIE 1 zdanie (max ~16 słów), zakotwiczone w draft + quote_fragment
   - NIE MOŻE zaczynać się od "Słyszę" ani "To brzmi"
   - MUSI zawierać marker emocji/wzorca LUB token z quote_fragment/draft
3. micro_step: DOKŁADNIE 1 konkretna sugestia (max 1 akcja)
4. question: krótkie pytanie, niepowtarzające się

FORMAT JSON (DOKŁADNIE):
{
  "quote_fragment": "krótki cytat z wypowiedzi usera (max 12 słów, po polsku)",
  "tone": { "label": "calm|tense|angry|sad|joy|neutral", "intensity": 1-10, "evidence": ["marker1","marker2"] },
  "topic": "1-4 słowa opisujące temat (po polsku)",
  "topic_shift": true|false,
  "bridge_sentence": "1 zdanie łączące tematy PO POLSKU; puste jeśli topic_shift=false",
  "deepening_hook": "1 zdanie (~16 słów) pogłębiające znaczenie, zakotwiczone w draft + quote",
  "hypothesis": "1 zdanie ostrożnej interpretacji (po polsku, bez 'User')",
  "micro_step": "1 konkretna rzecz do zrobienia dziś (max 1 zdanie, po polsku)",
  "question": "1 krótkie pytanie PO POLSKU; NIE MOŻE być podobne do lastAssistantQuestion",
  "do_not_do": ["lista 1-3 rzeczy których unikać"]
}

REGUŁY:
- question MUSI być inne niż lastAssistantQuestion (unikaj powtórzeń!)
- jeśli topic_shift=true, bridge_sentence MUSI być niepuste (1 zdanie)
- jeśli user jest zirytowany/smutny → odpowiedź krótsza, bez długich wywodów
- odpowiedz WYŁĄCZNIE JSON, nic więcej
`
      : `
TASK: Generate a REWRITE response plan as PURE JSON (no markdown, no backticks, no comments).

CRITICAL REWRITE RULES:
- This plan is to REWRITE the engine draft, not to invent new therapy content.
- All fields MUST be in English.
- NEVER use the word "User" or meta-commentary like "User feels", "User seeks".
- Do NOT add meta-comments about the user. Write directly TO the user.
- NEVER write phrases like "I don't have access", "I can't see previous".
${openerRule ? openerRule.replace("ZAKAZ:", "FORBIDDEN:").replace("użyto w poprzedniej turze", "used in previous turn") : ""}
${vectorGuidance ? vectorGuidance.replace("odpowiedź ma być", "response should be").replace("odpowiedź ma pomagać", "response should help").replace("odpowiedź ma zawierać", "response should contain").replace("deepening_hook MUSI łączyć się z", "deepening_hook MUST connect to") : ""}

REWRITE STRUCTURE (4 segments):
1. REFERENCE SENTENCE: quote_fragment + optionally bridge_sentence woven in (not separate paragraph)
2. deepening_hook: EXACTLY 1 sentence (max ~16 words), grounded in draft + quote_fragment
   - MUST NOT start with "I hear" or "That sounds"
   - MUST contain emotion/pattern marker OR token from quote_fragment/draft
3. micro_step: EXACTLY 1 concrete suggestion (max 1 action)
4. question: short question, non-repetitive

JSON FORMAT (EXACTLY):
{
  "quote_fragment": "short quote from user (max 12 words)",
  "tone": { "label": "calm|tense|angry|sad|joy|neutral", "intensity": 1-10, "evidence": ["marker1","marker2"] },
  "topic": "1-4 words describing the topic",
  "topic_shift": true|false,
  "bridge_sentence": "1 sentence bridging topics; empty if topic_shift=false",
  "deepening_hook": "1 sentence (~16 words) deepening meaning, grounded in draft + quote",
  "hypothesis": "1 sentence cautious interpretation (no 'User' word)",
  "micro_step": "1 concrete thing to do today (max 1 sentence)",
  "question": "1 short question; MUST NOT be similar to lastAssistantQuestion",
  "do_not_do": ["list of 1-3 things to avoid in tone/content"]
}

RULES:
- question MUST differ from lastAssistantQuestion (avoid repetition!)
- if topic_shift=true, bridge_sentence MUST be non-empty (1 sentence)
- if user is irritated/sad → shorter response, no lengthy explanations
- respond with ONLY JSON, nothing else
`

  let osCoreHint = ""
  if (osCoreContext) {
    osCoreHint = `\n\n--- ROUTING GUIDANCE ---\n${buildOsCorePromptHint(osCoreContext, language)}\n`
  }

  let k1Hint = ""
  if (knowledgePack) {
    k1Hint = `\n\n--- K1_KNOWLEDGE_PACK (use as grounding; keep output concise) ---
${formatKnowledgePackForPrompt(knowledgePack)}

BINDING RULES:
- micro_step MUST stay singular (ONE concrete action today, max 1 sentence)
- Use at most ONE playbook step as micro_step
- question MUST align to osCoreContext.next_best_move if available
- Prefer selecting from QUESTION CANDIDATES if it fits next_best_move, otherwise craft a short aligned question
`
  }

  let styleGovernorHint = ""
  if (styleGovernor) {
    styleGovernorHint = `\n\n--- STYLE GOVERNOR ---\n${JSON.stringify(styleGovernor)}\n`
  }

  return `${contextBlock}${osCoreHint}${k1Hint}${styleGovernorHint}\n\n${formatInstructions}`
}

// ============================================
// AUTOPILOT OPENER DETECTION
// ============================================

export function detectAssistantOpener(text: string): AssistantOpener {
  if (!text) return "other"
  const trimmed = text.trim()

  // Polish patterns
  if (/^Słysz[eę],?\s+[żz]e/i.test(trimmed)) return "hear"
  if (/^To brzmi/i.test(trimmed)) return "sounds"

  // English patterns (just in case)
  if (/^I hear that/i.test(trimmed)) return "hear"
  if (/^(That |It )sounds/i.test(trimmed)) return "sounds"

  return "other"
}

// ============================================
// SESSION VECTOR INFERENCE
// ============================================

const RELIEF_KEYWORDS_PL = [
  "ulga",
  "uspokoić",
  "uspokój",
  "napięcie",
  "lęk",
  "zasnąć",
  "sen",
  "stres",
  "relaks",
  "oddech",
]
const CLARITY_KEYWORDS_PL = ["zrozumieć", "dlaczego", "czemu", "sens", "wzorzec", "rozumiem", "wyjaśnij", "skąd"]
const ACTION_KEYWORDS_PL = ["co mam zrobić", "plan", "decyzja", "konkret", "krok", "działanie", "porada", "jak"]

export function inferSessionVector(userMessage: string, currentVector: SessionVector): SessionVector {
  // Only infer if not already set
  if (currentVector !== null) return currentVector

  const lower = userMessage.toLowerCase()

  for (const kw of RELIEF_KEYWORDS_PL) {
    if (lower.includes(kw)) return "relief"
  }
  for (const kw of CLARITY_KEYWORDS_PL) {
    if (lower.includes(kw)) return "clarity"
  }
  for (const kw of ACTION_KEYWORDS_PL) {
    if (lower.includes(kw)) return "action"
  }

  return null
}

// ============================================
// TTS PACING HELPER
// ============================================

export interface PacingContext {
  sessionVector?: SessionVector
  deepeningHook?: string
  bridgeSentence?: string
}

export function paceForTTS(text: string, ctx?: PacingContext): string {
  if (!text) return text

  let paced = text
  const sessionVector = ctx?.sessionVector || null

  // Base pacing based on sessionVector
  if (sessionVector === "relief") {
    // Extra pauses for calming effect
    paced = paced.replace(/\.\s+/g, ".    ") // 4 spaces = longer pause
    paced = paced.replace(/,\s*/g, ",  ") // comma gets short break
  } else if (sessionVector === "action") {
    // Shorter pauses for momentum
    paced = paced.replace(/\.\s+/g, ".  ") // 2 spaces = standard pause
    // Commas untouched
  } else {
    // Neutral/clarity: default pacing
    paced = paced.replace(/\.\s+/g, ".  ")
  }

  // Check for emotion markers in deepening_hook or bridge_sentence
  const emotionText = [ctx?.deepeningHook || "", ctx?.bridgeSentence || ""].join(" ").toLowerCase()
  let hasEmotionMarker = false
  for (const marker of EMOTION_MARKERS_FOR_PAUSE) {
    if (emotionText.includes(marker)) {
      hasEmotionMarker = true
      break
    }
  }

  // Add longer pause before the question if emotion marker found
  if (hasEmotionMarker) {
    // Find the last question mark and add pause before it
    const lastQuestionIndex = paced.lastIndexOf("?")
    if (lastQuestionIndex > 0) {
      // Find the sentence start before the question
      const beforeQuestion = paced.slice(0, lastQuestionIndex)
      const lastPeriodOrComma = Math.max(beforeQuestion.lastIndexOf("."), beforeQuestion.lastIndexOf(","))
      if (lastPeriodOrComma > 0) {
        const prefix = paced.slice(0, lastPeriodOrComma + 1)
        const suffix = paced.slice(lastPeriodOrComma + 1)
        paced = prefix + "    " + suffix.trimStart() // 4 spaces = longer pause before question
      }
    }
  }

  // Split extremely long sentences (>160 chars) at commas minimally
  const sentences = paced.split(/(?<=\.)\s+/)
  const result: string[] = []

  for (const sentence of sentences) {
    if (sentence.length > 160 && sentence.includes(",")) {
      const commaIndex = sentence.indexOf(",", 80)
      if (commaIndex > 0 && commaIndex < sentence.length - 20) {
        const part1 = sentence.slice(0, commaIndex + 1).trim()
        const part2 = sentence.slice(commaIndex + 1).trim()
        result.push(part1 + "  " + part2)
      } else {
        result.push(sentence)
      }
    } else {
      result.push(sentence)
    }
  }

  return result.join("  ")
}

// ============================================
// REPAIR PROMPT BUILDER
// ============================================

export function buildRepairPrompt(originalPlan: string, errors: string[], language: "pl" | "en"): string {
  const errorList = errors.map((e) => `- ${e}`).join("\n")

  return language === "pl"
    ? `
Twoja poprzednia odpowiedź zawierała błędy:
${errorList}

Oryginalny JSON (jeśli był):
${originalPlan}

Popraw JSON zgodnie z regułami:
- quote_fragment niepusty
- tone.label musi być: calm|tense|angry|sad|joy|neutral
- question niepuste i RÓŻNE od poprzedniego pytania
- jeśli topic_shift=true → bridge_sentence niepuste (1 zdanie)

Odpowiedz WYŁĄCZNIE poprawionym JSON, bez markdown, bez backticks.
`
    : `
Your previous response had errors:
${errorList}

Original JSON (if any):
${originalPlan}

Fix the JSON according to rules:
- quote_fragment not empty
- tone.label must be: calm|tense|angry|sad|joy|neutral
- question not empty and DIFFERENT from previous question
- if topic_shift=true → bridge_sentence not empty (1 sentence)

Respond with ONLY the fixed JSON, no markdown, no backticks.
`
}

// ============================================
// PARSE PLAN JSON
// ============================================

export function parsePlanJson(raw: string): { plan: DialoguePlan | null; error: string | null } {
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  const jsonStr = jsonMatch ? jsonMatch[0] : raw

  try {
    const parsed = JSON.parse(jsonStr)

    const plan: DialoguePlan = {
      quote_fragment: String(parsed.quote_fragment || ""),
      tone: {
        label: parsed.tone?.label || "neutral",
        intensity: Number(parsed.tone?.intensity) || 5,
        evidence: Array.isArray(parsed.tone?.evidence) ? parsed.tone.evidence : [],
      },
      topic: String(parsed.topic || ""),
      topic_shift: Boolean(parsed.topic_shift),
      bridge_sentence: String(parsed.bridge_sentence || ""),
      hypothesis: String(parsed.hypothesis || ""),
      micro_step: String(parsed.micro_step || ""),
      question: String(parsed.question || ""),
      do_not_do: Array.isArray(parsed.do_not_do) ? parsed.do_not_do : [],
      deepening_hook: String(parsed.deepening_hook || ""),
    }

    return { plan, error: null }
  } catch (e) {
    return { plan: null, error: `JSON parse error: ${e instanceof Error ? e.message : String(e)}` }
  }
}

// ============================================
// DEFAULT DIALOGUE MEMORY
// ============================================

export function createDefaultDialogueMemory(): DialogueMemory {
  return {
    lastAssistantQuestion: null,
    lastUserTone: null,
    lastTopic: null,
    openLoop: null,
    lastAssistantOpener: "other",
    sessionVector: null,
  }
}

export function selectFinalQuestion(
  planQuestion: string | null,
  draftQuestion: string | null,
  lastQuestion: string | null,
  language: "pl" | "en",
): { question: string | null; source: "plan" | "draft" } {
  if (!planQuestion && !draftQuestion) {
    return { question: null, source: "draft" }
  }

  if (!planQuestion) {
    return { question: draftQuestion, source: "draft" }
  }

  // Check similarity of plan question against last question
  if (lastQuestion) {
    const similarity = computeSimilarity(planQuestion, lastQuestion, language)
    if (similarity >= SIMILARITY_THRESHOLD) {
      // Plan question too similar, use draft if available
      if (draftQuestion) {
        const draftSimilarity = computeSimilarity(draftQuestion, lastQuestion, language)
        if (draftSimilarity < similarity) {
          return { question: draftQuestion, source: "draft" }
        }
      }
    }
  }

  return { question: planQuestion, source: "plan" }
}
