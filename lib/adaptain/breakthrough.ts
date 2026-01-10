/**
 * Breakthrough Detection and Note Generation
 * Detects moments of insight, emotional release, or pattern recognition during therapy sessions.
 * Generates voice notes to mark these moments.
 */

import type { GptSignals, SessionProgressStage, InsightLevel } from "./types"

export type BreakthroughType = "emotional" | "cognitive"

// Breakthrough indicators - keywords and patterns that suggest an insight moment
const BREAKTHROUGH_INDICATORS_PL = [
  // Realization markers
  "zdaję sobie sprawę",
  "teraz rozumiem",
  "właśnie zrozumiałem",
  "to ma sens",
  "nigdy wcześniej nie widziałem",
  "dopiero teraz widzę",
  "o kurczę",
  "wow",
  "to dlatego",
  "więc to o to chodzi",
  "teraz widzę, że",
  "teraz widzę że",
  "zaczynam rozumieć, że",
  "zaczynam rozumieć że",
  "uświadomiłem sobie, że",
  "uświadomiłem sobie że",
  "uświadadam sobie, że",
  "uświadadam sobie że",
  "dociera do mnie, że",
  "dociera do mnie że",
  "widzę, że nie wszystko",
  "widzę że nie wszystko",
  "widzę, że reaguję",
  "widzę że reaguję",
  "teraz rozumiem, skąd",
  "teraz rozumiem skąd",
  "zauważam, że zawsze",
  "zauważam że zawsze",
  "uświadomiłem sobie",
  "uświadadam sobie",
  // Emotional release markers
  "czuję ulgę",
  "jest mi lżej",
  "odetchnąłem",
  "jakby kamień spadł",
  "poczułem się wolny",
  // Pattern recognition
  "zawsze tak robię",
  "to się powtarza",
  "widzę wzorzec",
  "to schemat",
  "robię to od lat",
  // Connection to past
  "to z dzieciństwa",
  "to przez rodziców",
  "przypomniałem sobie",
  "to wtedy się zaczęło",
]

const BREAKTHROUGH_INDICATORS_EN = [
  // Realization markers
  "i realize",
  "now i understand",
  "i just understood",
  "it makes sense",
  "i never saw it before",
  "i see it now",
  "oh wow",
  "that's why",
  "so that's what it's about",
  // Emotional release markers
  "i feel relief",
  "i feel lighter",
  "weight off my shoulders",
  "i feel free",
  // Pattern recognition
  "i always do this",
  "it keeps happening",
  "i see the pattern",
  "it's a pattern",
  "i've been doing this for years",
  // Connection to past
  "it's from childhood",
  "it's because of my parents",
  "i remember now",
  "that's when it started",
]

const SOFT_BREAKTHROUGH_MARKERS_PL = [
  // Gratitude
  "jestem wdzięczny",
  "doceniam",
  "dziękuję sobie",
  "wdzięczność",
  "doceniam siebie",
  // Acceptance
  "akceptuję",
  "przyjmuję",
  "zgadzam się z",
  "pozwalam sobie",
  "jest jak jest",
  "nie muszę walczyć",
  // Peace / calm
  "czuję spokój",
  "jest mi dobrze",
  "jest mi lżej",
  "odpuściłem",
  "nie muszę tego naprawiać",
  "mogę po prostu być",
  // Self-compassion
  "wybaczam sobie",
  "nie muszę być idealny",
  "to w porządku",
  "dam radę",
  "jestem wystarczający",
]

const SOFT_BREAKTHROUGH_MARKERS_EN = [
  // Gratitude
  "i'm grateful",
  "i appreciate",
  "thank myself",
  "gratitude",
  "appreciate myself",
  // Acceptance
  "i accept",
  "i embrace",
  "i agree with",
  "i allow myself",
  "it is what it is",
  "i don't need to fight",
  // Peace / calm
  "i feel at peace",
  "i feel good",
  "i feel lighter",
  "i let go",
  "i don't need to fix",
  "i can just be",
  // Self-compassion
  "i forgive myself",
  "i don't need to be perfect",
  "it's okay",
  "i can do this",
  "i am enough",
]

const AWARENESS_MARKERS_PL = [
  "zaczynam widzieć",
  "chyba rozumiem",
  "może to",
  "zastanawiam się",
  "nigdy tak o tym nie myślałem",
  "ciekawe",
  "to ciekawe",
  "hm",
  "o",
  "aa",
  "teraz widzę",
  "zaczynam rozumieć",
  "uświadomiłem",
  "uświadadam",
  "dociera do mnie",
  "zauważam że",
  "zauważam, że",
  "widzę że",
  "widzę, że",
  "rozumiem skąd",
  "rozumiem, skąd",
]

const AWARENESS_MARKERS_EN = [
  "i'm starting to see",
  "i think i understand",
  "maybe it's",
  "i wonder",
  "i never thought of it that way",
  "interesting",
  "that's interesting",
  "hmm",
  "oh",
  "ah",
]

const PATTERN_RECOGNITION_MARKERS_PL = [
  "zawsze tak robię",
  "to się powtarza",
  "widzę wzorzec",
  "to schemat",
  "robię to od lat",
  "za każdym razem",
  "to mój wzorzec",
  "ciągle tak reaguję",
  "widzę to teraz",
]

const PATTERN_RECOGNITION_MARKERS_EN = [
  "i always do this",
  "it keeps happening",
  "i see the pattern",
  "it's a pattern",
  "i've been doing this for years",
  "every time",
  "this is my pattern",
  "i keep reacting this way",
  "i see it now",
]

const EMOTIONAL_RELEASE_MARKERS_PL = [
  "czuję ulgę",
  "puściło",
  "łzy",
  "płaczę",
  "jest mi lżej",
  "kamień spadł",
  "oddycham",
  "odpuściłem",
  "przebaczyłem",
  "uwolniło",
  "rozluźniło",
]

const EMOTIONAL_RELEASE_MARKERS_EN = [
  "feel relief",
  "let go",
  "tears",
  "crying",
  "feel lighter",
  "weight off",
  "breathing",
  "forgave",
  "released",
  "relaxed",
]

const INTEGRATION_MARKERS_PL = [
  "wiem co zrobię",
  "chcę spróbować",
  "postanowiłem",
  "zdecydowałem",
  "od teraz",
  "to zmienia",
  "rozumiem i",
  "akceptuję to",
  "przyjmuję",
  "jestem gotowy",
  "jestem gotowa",
]

const INTEGRATION_MARKERS_EN = [
  "i know what i'll do",
  "i want to try",
  "i've decided",
  "i decided",
  "from now on",
  "this changes",
  "i understand and",
  "i accept this",
  "i embrace",
  "i'm ready",
]

const EMOTIONAL_MARKERS_PL = [
  "czuję ulgę",
  "puściło",
  "płacz",
  "wzruszyło",
  "oddycham",
  "przebaczyłem",
  "jest mi lżej",
  "kamień spadł",
  "poczułem się wolny",
  "odetchnąłem",
  "łzy",
  "uwolniło",
  "rozluźniło",
  "jestem wdzięczny",
  "doceniam",
  "akceptuję",
  "przyjmuję",
  "czuję spokój",
  "wybaczam sobie",
]

const EMOTIONAL_MARKERS_EN = [
  "feel relief",
  "let go",
  "crying",
  "moved me",
  "breathing",
  "forgave",
  "feel lighter",
  "weight off",
  "feel free",
  "tears",
  "released",
  "relaxed",
  "grateful",
  "appreciate",
  "accept",
  "embrace",
  "feel at peace",
  "forgive myself",
]

const SOMATIC_MARKERS_PL = [
  "ciało",
  "oddech",
  "napięcie",
  "rozluźnienie",
  "serce",
  "żołądek",
  "gardło",
  "klatka",
  "ramiona",
  "plecy",
  "ścisk",
  "ciepło",
  "zimno",
  "drżenie",
  "mrowienie",
  "ciężar",
  "lekkość",
  "ból fizyczny",
]

const SOMATIC_MARKERS_EN = [
  "body",
  "breath",
  "tension",
  "relaxation",
  "heart",
  "stomach",
  "throat",
  "chest",
  "shoulders",
  "back",
  "tightness",
  "warmth",
  "cold",
  "trembling",
  "tingling",
  "heaviness",
  "lightness",
  "physical pain",
]

export type InsightCategory = "cognitive" | "emotional" | "somatic"

export interface BreakthroughEvent {
  id: string
  timestamp: number
  type: "insight" | "emotional_release" | "pattern_recognition" | "connection_to_past"
  breakthroughType: BreakthroughType
  insightLevel: InsightLevel
  insightCategory: InsightCategory
  userText: string
  aiResponse: string
  coreInsight: string
  audioNote?: string
  turnNumber: number
  matchedKeywords?: string[]
  confidence?: number // Added for clarity in BreakthroughEvent
  keywords?: string[] // Added for clarity in BreakthroughEvent
}

export interface BreakthroughDetectionResult {
  isBreakthrough: boolean
  type: BreakthroughEvent["type"] | null
  breakthroughType: BreakthroughType
  insightLevel: InsightLevel
  insightCategory: InsightCategory
  confidence: number // 0-1
  triggerPhrase: string | null
  matchedKeywords?: string[]
}

export function classifyBreakthrough(text: string, language: "pl" | "en" = "pl"): BreakthroughType {
  const emotionalMarkers = language === "pl" ? EMOTIONAL_MARKERS_PL : EMOTIONAL_MARKERS_EN
  const cognitiveMarkers = language === "pl" ? COGNITIVE_MARKERS_PL : COGNITIVE_MARKERS_EN

  const lowered = text.toLowerCase()
  const emotionalHit = emotionalMarkers.some((m) => lowered.includes(m.toLowerCase()))
  const cognitiveHit = cognitiveMarkers.some((m) => lowered.includes(m.toLowerCase()))

  if (emotionalHit && !cognitiveHit) return "emotional"
  if (cognitiveHit) return "cognitive"
  return "cognitive" // fallback
}

/**
 * Detect if a user message + AI response combination indicates a breakthrough moment
 * Now evaluates ONLY user message - AI response is ignored for breakthrough detection
 */
export function detectBreakthrough_v0(
  userInput: string,
  aiResponse: string, // kept for API compatibility, but NOT used for detection
  signals: GptSignals | null,
  language: "pl" | "en" = "pl",
): BreakthroughDetectionResult {
  const indicators = language === "pl" ? BREAKTHROUGH_INDICATORS_PL : BREAKTHROUGH_INDICATORS_EN
  const softIndicators = language === "pl" ? SOFT_BREAKTHROUGH_MARKERS_PL : SOFT_BREAKTHROUGH_MARKERS_EN
  const lowerUserInput = userInput.toLowerCase()

  let maxConfidence = 0
  let detectedType: BreakthroughEvent["type"] | null = null
  let triggerPhrase: string | null = null

  // Check user input for breakthrough indicators
  for (const indicator of indicators) {
    if (lowerUserInput.includes(indicator.toLowerCase())) {
      const confidence = 0.7 + Math.random() * 0.2 // 0.7-0.9 confidence for direct matches
      if (confidence > maxConfidence) {
        maxConfidence = confidence
        triggerPhrase = indicator
        detectedType = categorizeBreakthroughType(indicator, language)
      }
    }
  }

  for (const softIndicator of softIndicators) {
    if (lowerUserInput.includes(softIndicator.toLowerCase())) {
      const confidence = 0.55 + Math.random() * 0.15
      if (confidence > maxConfidence || maxConfidence < 0.65) {
        maxConfidence = Math.max(maxConfidence, confidence)
        if (!triggerPhrase) {
          triggerPhrase = softIndicator
          detectedType = "insight" // Soft breakthroughs are typically gentle insights
        }
      }
    }
  }

  // Boost confidence if signals indicate positive shift
  if (signals) {
    if (
      signals.stability === "stable" &&
      signals.intensity_1_10 < 5 &&
      ["hopeful", "calm"].includes(signals.emotional_label)
    ) {
      maxConfidence = Math.min(1, maxConfidence + 0.1)
    }
    if (signals.readiness_for_change === "high") {
      maxConfidence = Math.min(1, maxConfidence + 0.1)
    }
    if (["grateful", "peaceful", "accepting", "content"].includes(signals.emotional_label?.toLowerCase() || "")) {
      maxConfidence = Math.min(1, maxConfidence + 0.15)
    }
  }

  const breakthroughType = classifyBreakthrough(userInput, language)
  const insightLevel = classifyInsightLevel(userInput, language, maxConfidence)
  const insightCategory = classifyInsightCategory(userInput, language)
  const matchedKeywords = extractMatchedKeywords(userInput, language)

  return {
    isBreakthrough: maxConfidence >= 0.45,
    type: detectedType,
    breakthroughType,
    insightLevel,
    insightCategory,
    confidence: maxConfidence,
    triggerPhrase,
    matchedKeywords,
  }
}

/**
 * Categorize the type of breakthrough based on trigger phrase
 */
function categorizeBreakthroughType(triggerPhrase: string, language: "pl" | "en"): BreakthroughEvent["type"] {
  const lower = triggerPhrase.toLowerCase()

  if (language === "pl") {
    if (lower.includes("ulg") || lower.includes("lżej") || lower.includes("woln")) {
      return "emotional_release"
    }
    if (lower.includes("wzorz") || lower.includes("schemat") || lower.includes("powtarz")) {
      return "pattern_recognition"
    }
    if (lower.includes("dziecińst") || lower.includes("rodz") || lower.includes("wtedy")) {
      return "connection_to_past"
    }
  } else {
    if (lower.includes("relief") || lower.includes("lighter") || lower.includes("free")) {
      return "emotional_release"
    }
    if (lower.includes("pattern") || lower.includes("always") || lower.includes("keeps")) {
      return "pattern_recognition"
    }
    if (lower.includes("childhood") || lower.includes("parent") || lower.includes("started")) {
      return "connection_to_past"
    }
  }

  return "insight"
}

/**
 * Extract the core insight from the AI response for the breakthrough note
 */
export function extractCoreInsight(aiResponse: string, language: "pl" | "en" = "pl"): string {
  // Try to extract key sentence from AI response
  const sentences = aiResponse.split(/[.!?]+/).filter((s) => s.trim().length > 10)

  // Look for sentences that contain insight markers
  const insightMarkers =
    language === "pl"
      ? ["zauważ", "widzę", "to", "twoj", "może", "warto", "ważne"]
      : ["notice", "see", "this", "your", "might", "important", "recognize"]

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase()
    for (const marker of insightMarkers) {
      if (lower.includes(marker)) {
        return sentence.trim()
      }
    }
  }

  // Fallback to first meaningful sentence
  return sentences[0]?.trim() || aiResponse.substring(0, 150)
}

/**
 * Generate a breakthrough note for voice playback
 * Uses canonical insight copy templates - calm, reflective, no advice
 */
export function generateBreakthroughNote(
  insightLevel: InsightLevel,
  coreInsight: string,
  language: "pl" | "en" = "pl",
): string {
  // Get canonical template for the insight level
  const canonicalCopy = getCanonicalInsightCopy(insightLevel, language)

  // Return just the canonical copy - no additional framing
  // The canonical copy is complete on its own
  return canonicalCopy
}

/**
 * Generate breakthrough note using old event type (for backward compatibility)
 */
export function generateBreakthroughNoteFromEventType(
  eventType: BreakthroughEvent["type"],
  coreInsight: string,
  language: "pl" | "en" = "pl",
): string {
  const templates =
    language === "pl"
      ? {
          insight: `Wygląda na to, że właśnie dotarłeś do ważnego zrozumienia. ${coreInsight}. Możemy zostać z tym przez chwilę, albo iść dalej — jak czujesz?`,
          emotional_release: `Czuję, że coś się w tobie uwolniło. ${coreInsight}. To ważny moment. Daj sobie przestrzeń, żeby to poczuć.`,
          pattern_recognition: `Właśnie rozpoznałeś wzorzec, który się powtarza. ${coreInsight}. To pierwszy krok do zmiany.`,
          connection_to_past: `Widzę, że połączyłeś to z przeszłością. ${coreInsight}. Zrozumienie skąd coś pochodzi, daje nam moc, by to zmienić.`,
        }
      : {
          insight: `It seems you've just reached an important understanding. ${coreInsight}. We can stay with this for a moment, or move forward — how do you feel?`,
          emotional_release: `I sense something has released in you. ${coreInsight}. This is an important moment. Give yourself space to feel it.`,
          pattern_recognition: `You just recognized a pattern that keeps repeating. ${coreInsight}. This is the first step toward change.`,
          connection_to_past: `I see you've connected this to your past. ${coreInsight}. Understanding where something comes from gives us power to change it.`,
        }

  return templates[eventType]
}

/**
 * Create a breakthrough event record
 */
export function createBreakthroughEvent(
  userText: string,
  aiResponse: string,
  type: BreakthroughEvent["type"],
  turnNumber: number,
  language: "pl" | "en" = "pl",
  breakthroughType?: BreakthroughType,
  insightLevel?: InsightLevel,
  confidence?: number,
): BreakthroughEvent {
  const coreInsight = extractCoreInsight(aiResponse, language)
  const finalBreakthroughType = breakthroughType || classifyBreakthrough(userText + " " + aiResponse, language)

  const estimatedConfidence =
    confidence ??
    (type === "insight" ? 0.55 : type === "emotional_release" ? 0.7 : type === "pattern_recognition" ? 0.6 : 0.5)

  const finalInsightLevel =
    insightLevel || classifyInsightLevel(userText + " " + aiResponse, language, estimatedConfidence)
  const insightCategory = classifyInsightCategory(userText + " " + aiResponse, language)
  const audioNote = generateBreakthroughNote(finalInsightLevel, coreInsight, language)
  const matchedKeywords = extractMatchedKeywords(userText, language)

  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    type,
    breakthroughType: finalBreakthroughType,
    insightLevel: finalInsightLevel,
    insightCategory,
    userText,
    aiResponse,
    coreInsight,
    audioNote,
    turnNumber,
    matchedKeywords,
    confidence: estimatedConfidence, // Store confidence in the event
    keywords: matchedKeywords, // Store keywords in the event
  }
}

/**
 * Determine suggested session phase based on breakthrough
 */
export function suggestPhaseAfterBreakthrough(
  currentStage: SessionProgressStage,
  breakthroughType: BreakthroughEvent["type"],
): SessionProgressStage {
  // After a breakthrough, suggest moving to integration or action
  if (breakthroughType === "insight" || breakthroughType === "pattern_recognition") {
    return currentStage === "recognition" ? "deepening" : "action"
  }

  if (breakthroughType === "emotional_release") {
    return "integration"
  }

  if (breakthroughType === "connection_to_past") {
    return currentStage === "deepening" ? "action" : "deepening"
  }

  return currentStage
}

export type BreakthroughNextStep = "stay" | "continue" | "end"

export const BREAKTHROUGH_NEXT_STEPS: Record<"pl" | "en", { id: BreakthroughNextStep; label: string }[]> = {
  pl: [
    { id: "stay", label: "Chcę zostać z tym przez chwilę" },
    { id: "continue", label: "Chcę iść dalej" },
    { id: "end", label: "Zakończmy sesję na tym" },
  ],
  en: [
    { id: "stay", label: "I want to stay with this for a moment" },
    { id: "continue", label: "I want to move forward" },
    { id: "end", label: "Let's end the session here" },
  ],
}

// =============================================================================
// =============================================================================

export interface GptBreakthroughAnalysis {
  isBreakthrough: boolean
  type: BreakthroughType
  confidence: number
  reason: string
  coreInsight: string | null
}

/**
 * Analyze user input and AI response for breakthrough using GPT
 * This is called from the API route to leverage server-side GPT
 */
export function buildBreakthroughAnalysisPrompt(userInput: string, aiResponse: string, language: "pl" | "en"): string {
  if (language === "pl") {
    return `Przeanalizuj poniższą wymianę terapeutyczną pod kątem przełomu (breakthrough).

WYPOWIEDŹ UŻYTKOWNIKA:
"${userInput}"

ODPOWIEDŹ AI:
"${aiResponse}"

Czy ta wymiana zawiera oznaki przełomu terapeutycznego? Mogą to być nawet ŁAGODNE przełomy.

Przełom EMOCJONALNY to: ulga, odpuszczenie, łzy, poczucie lekkości, uwolnienie napięcia, WDZIĘCZNOŚĆ, AKCEPTACJA, SPOKÓJ, WYBACZENIE SOBIE.
Przełom POZNAWCZY (cognitive) to: nowe zrozumienie, wgląd, połączenie faktów, rozpoznanie wzorca, UZNANIE WŁASNEJ WARTOŚCI, zmiana perspektywy.

UWAGA: Łagodne przełomy (wdzięczność, akceptacja, spokój, "jestem wystarczający") są równie ważne jak dramatyczne momenty ulgi czy płaczu.

Odpowiedz TYLKO w formacie JSON:
{
  "isBreakthrough": true/false,
  "type": "emotional" lub "cognitive",
  "confidence": 0.0-1.0,
  "reason": "krótkie uzasadnienie po polsku",
  "coreInsight": "kluczowe zdanie wglądu lub null"
}`
  }

  return `Analyze the following therapeutic exchange for breakthrough.

USER INPUT:
"${userInput}"

AI RESPONSE:
"${aiResponse}"

Does this exchange contain signs of a therapeutic breakthrough? This includes GENTLE breakthroughs.

EMOTIONAL breakthrough: relief, letting go, tears, feeling lighter, tension release, GRATITUDE, ACCEPTANCE, PEACE, SELF-FORGIVENESS.
COGNITIVE breakthrough: new understanding, insight, connecting facts, pattern recognition, RECOGNIZING SELF-WORTH, perspective shift.

NOTE: Gentle breakthroughs (gratitude, acceptance, peace, "I am enough") are just as important as dramatic moments of relief or tears.

Respond ONLY in JSON format:
{
  "isBreakthrough": true/false,
  "type": "emotional" or "cognitive",
  "confidence": 0.0-1.0,
  "reason": "brief explanation",
  "coreInsight": "key insight sentence or null"
}`
}

/**
 * Parse GPT breakthrough analysis response
 */
export function parseBreakthroughAnalysis(gptResponse: string): GptBreakthroughAnalysis | null {
  try {
    // Try to extract JSON from response
    const jsonMatch = gptResponse.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return null

    const parsed = JSON.parse(jsonMatch[0])
    return {
      isBreakthrough: Boolean(parsed.isBreakthrough),
      type: parsed.type === "emotional" ? "emotional" : "cognitive",
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.5,
      reason: parsed.reason || "",
      coreInsight: parsed.coreInsight || null,
    }
  } catch (e) {
    console.error("[breakthrough] Failed to parse GPT analysis:", e)
    return null
  }
}

/**
 * Combine keyword-based and GPT-based detection for best results
 *
 * Persistence Rule: Any InsightLevel >= 1 (Awareness) creates a persisted event.
 * InsightLevel determines visual prominence, not existence.
 */
export function combineBreakthroughDetection(
  keywordResult: BreakthroughDetectionResult,
  gptResult: GptBreakthroughAnalysis | null,
): BreakthroughDetectionResult {
  // If GPT confirms breakthrough (lowered from 0.7 to 0.6)
  if (gptResult?.isBreakthrough && gptResult.confidence >= 0.6) {
    const combinedConfidence = Math.max(keywordResult.confidence, gptResult.confidence)
    return {
      isBreakthrough: true,
      type: keywordResult.type || (gptResult.type === "emotional" ? "emotional_release" : "insight"),
      breakthroughType: gptResult.type,
      insightLevel: classifyInsightLevel(gptResult.coreInsight || "", "pl", combinedConfidence),
      insightCategory: classifyInsightCategory(gptResult.coreInsight || "", "pl"),
      confidence: combinedConfidence,
      triggerPhrase: gptResult.coreInsight || keywordResult.triggerPhrase,
    }
  }

  if (keywordResult.isBreakthrough && gptResult?.confidence && gptResult.confidence >= 0.2) {
    const combinedConfidence = (keywordResult.confidence + gptResult.confidence) / 2
    return {
      ...keywordResult,
      isBreakthrough: combinedConfidence >= 0.45,
      confidence: combinedConfidence,
      breakthroughType: gptResult.type || keywordResult.breakthroughType,
      insightLevel: classifyInsightLevel(keywordResult.triggerPhrase || "", "pl", combinedConfidence),
      insightCategory: classifyInsightCategory(keywordResult.triggerPhrase || "", "pl"),
    }
  }

  if (gptResult?.isBreakthrough && gptResult.confidence >= 0.45) {
    return {
      isBreakthrough: true,
      type: gptResult.type === "emotional" ? "emotional_release" : "insight",
      breakthroughType: gptResult.type,
      insightLevel: classifyInsightLevel(gptResult.coreInsight || "", "pl", gptResult.confidence),
      insightCategory: classifyInsightCategory(gptResult.coreInsight || "", "pl"),
      confidence: gptResult.confidence,
      triggerPhrase: gptResult.coreInsight,
    }
  }

  if (keywordResult.confidence >= 0.45) {
    return {
      ...keywordResult,
      isBreakthrough: true,
    }
  }

  // Default to keyword result (may be isBreakthrough: false)
  return keywordResult
}

/**
 * Classify insight level based on text AND confidence thresholds
 *
 * Thresholds:
 * - Integration (Level 4): confidence >= 0.75, decision language
 * - Emotional Release (Level 3): confidence >= 0.65, relief/acceptance markers
 * - Pattern Recognition (Level 2): confidence >= 0.55, repetition markers
 * - Awareness (Level 1): confidence >= 0.45, cognitive realization
 *
 * Rules:
 * - Choose highest matching level
 * - Only one level per breakthrough
 */
export function classifyInsightLevel(text: string, language: "pl" | "en" = "pl", confidence = 0.5): InsightLevel {
  const lowerText = text.toLowerCase()

  const integrationMarkers = language === "pl" ? INTEGRATION_MARKERS_PL : INTEGRATION_MARKERS_EN
  const emotionalMarkers = language === "pl" ? EMOTIONAL_RELEASE_MARKERS_PL : EMOTIONAL_RELEASE_MARKERS_EN
  const patternMarkers = language === "pl" ? PATTERN_RECOGNITION_MARKERS_PL : PATTERN_RECOGNITION_MARKERS_EN
  const awarenessMarkers = language === "pl" ? AWARENESS_MARKERS_PL : AWARENESS_MARKERS_EN

  // Check for decision-oriented language (Integration markers)
  const hasDecisionLanguage = integrationMarkers.some((m) => lowerText.includes(m.toLowerCase()))

  // Check for emotional release markers
  const hasEmotionalRelease = emotionalMarkers.some((m) => lowerText.includes(m.toLowerCase()))

  // Check for pattern recognition markers
  const hasPatternRecognition = patternMarkers.some((m) => lowerText.includes(m.toLowerCase()))

  // Check for awareness markers (cognitive realization)
  const hasAwareness = awarenessMarkers.some((m) => lowerText.includes(m.toLowerCase()))

  // Check in order of depth (deepest first) with confidence thresholds
  // Level 4 - Integration: confidence >= 0.75 + decision language
  if (confidence >= 0.75 && hasDecisionLanguage) {
    return "integration"
  }

  // Level 3 - Emotional Release: confidence >= 0.65 + emotional markers
  if (confidence >= 0.65 && hasEmotionalRelease) {
    return "emotional_release"
  }

  // Level 2 - Pattern Recognition: confidence >= 0.55 + pattern markers
  if (confidence >= 0.55 && hasPatternRecognition) {
    return "pattern_recognition"
  }

  // Level 1 - Awareness: confidence >= 0.45 + cognitive realization (or any markers)
  if (confidence >= 0.45 && (hasAwareness || hasPatternRecognition || hasEmotionalRelease || hasDecisionLanguage)) {
    return "awareness"
  }

  // Fallback: if confidence is high enough but no specific markers, check by marker presence only
  // Choose highest matching level based on markers alone
  if (hasDecisionLanguage && confidence >= 0.6) return "integration"
  if (hasEmotionalRelease && confidence >= 0.5) return "emotional_release"
  if (hasPatternRecognition && confidence >= 0.45) return "pattern_recognition"

  // Default to awareness (gentlest level)
  return "awareness"
}

/**
 * Classify insight into category based on text content
 */
export function classifyInsightCategory(text: string, language: "pl" | "en"): InsightCategory {
  const lowerText = text.toLowerCase()

  const cognitiveMarkers = language === "pl" ? COGNITIVE_MARKERS_PL : COGNITIVE_MARKERS_EN
  const emotionalMarkers = language === "pl" ? EMOTIONAL_MARKERS_PL : EMOTIONAL_MARKERS_EN
  const somaticMarkers = language === "pl" ? SOMATIC_MARKERS_PL : SOMATIC_MARKERS_EN

  let cognitiveScore = 0
  let emotionalScore = 0
  let somaticScore = 0

  cognitiveMarkers.forEach((m) => {
    if (lowerText.includes(m)) cognitiveScore++
  })
  emotionalMarkers.forEach((m) => {
    if (lowerText.includes(m)) emotionalScore++
  })
  somaticMarkers.forEach((m) => {
    if (lowerText.includes(m)) somaticScore++
  })

  if (somaticScore >= emotionalScore && somaticScore >= cognitiveScore && somaticScore > 0) {
    return "somatic"
  }
  if (emotionalScore >= cognitiveScore && emotionalScore > 0) {
    return "emotional"
  }
  return "cognitive"
}

// Canonical Insight Copy Templates
// Rules: 1 short sentence, reflective, human, calm, no advice, no "you realized", no clinical language

const CANONICAL_INSIGHT_TEMPLATES_PL: Record<InsightLevel, string[]> = {
  awareness: [
    "W tym momencie pojawiło się nowe spojrzenie na to, co się wydarzyło.",
    "Coś zaczęło się układać w bardziej spokojną całość.",
    "Pojawiła się chwila zrozumienia, bez potrzeby dalszych wniosków.",
  ],
  pattern_recognition: [
    "Został zauważony powtarzający się schemat, który wcześniej działał w tle.",
    "Ten moment odsłonił sposób, w jaki pewne reakcje się powtarzały.",
    "Pojawiło się rozpoznanie mechanizmu, który miał wpływ na wcześniejsze decyzje.",
  ],
  emotional_release: [
    "W tym momencie coś puściło, przynosząc więcej spokoju.",
    "Pojawiła się ulga i zgoda na to, co było trudne.",
    "Ten moment przyniósł odczucie większej lekkości i akceptacji.",
  ],
  integration: [
    "Ten moment zaznaczył gotowość do reagowania w nowy sposób.",
    "Pojawił się jasny kierunek dalszego podejścia do siebie.",
    "Ten moment połączył zrozumienie z decyzją, bez pośpiechu.",
  ],
}

const CANONICAL_INSIGHT_TEMPLATES_EN: Record<InsightLevel, string[]> = {
  awareness: [
    "In this moment, a new perspective on what happened appeared.",
    "Something began to settle into a calmer whole.",
    "A moment of understanding emerged, without the need for further conclusions.",
  ],
  pattern_recognition: [
    "A recurring pattern was noticed, one that had been operating in the background.",
    "This moment revealed the way certain reactions kept repeating.",
    "A recognition emerged of a mechanism that had influenced earlier decisions.",
  ],
  emotional_release: [
    "In this moment, something let go, bringing more peace.",
    "Relief appeared, along with acceptance of what had been difficult.",
    "This moment brought a feeling of greater lightness and acceptance.",
  ],
  integration: [
    "This moment marked a readiness to respond in a new way.",
    "A clear direction emerged for how to approach oneself going forward.",
    "This moment connected understanding with decision, without rush.",
  ],
}

/**
 * Get a canonical insight template for the given level
 * Returns a random template from the canonical set
 */
export function getCanonicalInsightCopy(insightLevel: InsightLevel, language: "pl" | "en" = "pl"): string {
  const templates = language === "pl" ? CANONICAL_INSIGHT_TEMPLATES_PL : CANONICAL_INSIGHT_TEMPLATES_EN
  const levelTemplates = templates[insightLevel]
  const randomIndex = Math.floor(Math.random() * levelTemplates.length)
  return levelTemplates[randomIndex]
}

/**
 * Extract matched keywords from user input
 */
function extractMatchedKeywords(userInput: string, language: "pl" | "en"): string[] {
  const markers =
    language === "pl"
      ? [...BREAKTHROUGH_INDICATORS_PL, ...SOFT_BREAKTHROUGH_MARKERS_PL]
      : [...BREAKTHROUGH_INDICATORS_EN, ...SOFT_BREAKTHROUGH_MARKERS_EN]
  const lowerUserInput = userInput.toLowerCase()
  return markers.filter((marker) => lowerUserInput.includes(marker.toLowerCase()))
}

// AggregatedInsight interface and aggregation logic
// InsightLevel priority map for comparison
const INSIGHT_LEVEL_PRIORITY: Record<InsightLevel, number> = {
  awareness: 1,
  pattern_recognition: 2,
  emotional_release: 3,
  integration: 4,
}

/**
 * AggregatedInsight - represents a single evolving insight per session
 * Multiple breakthroughs are aggregated into layers with one currentSummary
 */
export interface AggregatedInsight {
  /** The first detected breakthrough (root) */
  rootInsight: BreakthroughEvent
  /** Subsequent breakthroughs attached as layers */
  layers: BreakthroughEvent[]
  /** The most mature insight summary (highest level or latest) */
  currentSummary: string
  /** The most mature audio note */
  currentAudioNote: string | undefined
  /** The highest achieved insight level */
  maturityLevel: InsightLevel
  /** Total number of insights (root + layers) */
  totalInsights: number
  /** Timestamp of the most recent layer */
  lastUpdated: number
  /** Combined summary of all breakthroughs - 1 sentence for AI voice */
  combinedSummary: string
  /** Category distribution across all insights */
  categoryDistribution: {
    cognitive: number
    emotional: number
    somatic: number
  }
  /** Dominant category */
  dominantCategory: InsightCategory
  /** Therapeutic synthesized summary for display */
  therapeuticSummary: string
}

/**
 * Generate a combined summary of all breakthroughs for voice synthesis
 * Creates 1 contextual, emotionally-aware sentence
 */
function generateCombinedSummary(
  breakthroughs: BreakthroughEvent[],
  maturityLevel: InsightLevel,
  language: "pl" | "en",
): string {
  if (breakthroughs.length === 0) return ""

  // Extract key themes from all breakthroughs
  const allKeywords = breakthroughs.flatMap((b) => b.keywords || [])
  const uniqueKeywords = [...new Set(allKeywords)].slice(0, 3)

  // Get the core insights
  const coreInsights = breakthroughs.map((b) => b.coreInsight || b.userText).filter(Boolean)

  // Single breakthrough - use its summary directly
  if (breakthroughs.length === 1) {
    const insight = coreInsights[0] || ""
    return insight.length > 100 ? insight.slice(0, 97) + "..." : insight
  }

  // Multiple breakthroughs - combine contextually
  const templates = {
    pl: {
      awareness: `W tej sesji pojawiło się ${breakthroughs.length} momentów uświadomienia${uniqueKeywords.length > 0 ? `, dotyczących ${uniqueKeywords.join(", ")}` : ""}.`,
      pattern_recognition: `Rozpoznano ${breakthroughs.length} ważne wzorce${uniqueKeywords.length > 0 ? ` związane z ${uniqueKeywords.join(", ")}` : ""}.`,
      emotional_release: `Nastąpiło ${breakthroughs.length} momentów uwolnienia emocjonalnego${uniqueKeywords.length > 0 ? `, wokół tematów: ${uniqueKeywords.join(", ")}` : ""}.`,
      integration: `Zintegrowałeś ${breakthroughs.length} ważnych wglądów${uniqueKeywords.length > 0 ? ` dotyczących ${uniqueKeywords.join(", ")}` : ""}.`,
    },
    en: {
      awareness: `This session brought ${breakthroughs.length} moments of awareness${uniqueKeywords.length > 0 ? `, touching on ${uniqueKeywords.join(", ")}` : ""}.`,
      pattern_recognition: `You recognized ${breakthroughs.length} important patterns${uniqueKeywords.length > 0 ? ` related to ${uniqueKeywords.join(", ")}` : ""}.`,
      emotional_release: `There were ${breakthroughs.length} moments of emotional release${uniqueKeywords.length > 0 ? `, around ${uniqueKeywords.join(", ")}` : ""}.`,
      integration: `You integrated ${breakthroughs.length} meaningful insights${uniqueKeywords.length > 0 ? ` about ${uniqueKeywords.join(", ")}` : ""}.`,
    },
  }

  return templates[language][maturityLevel] || templates[language].awareness
}

/**
 * Aggregate multiple breakthroughs into a single evolving insight
 * This is a VIEW layer - does NOT mutate or delete original events
 *
 * Rules:
 * - First breakthrough = rootInsight
 * - Subsequent breakthroughs = layers
 * - currentSummary = summary from the most mature insight
 * - Maturity: integration > emotional_release > pattern_recognition > awareness
 * - If same level: prefer later timestamp
 */
export function aggregateBreakthroughs(breakthroughs: BreakthroughEvent[]): AggregatedInsight | null {
  if (breakthroughs.length === 0) return null

  // Sort by timestamp (oldest first)
  const sorted = [...breakthroughs].sort((a, b) => a.timestamp - b.timestamp)

  const rootInsight = sorted[0]
  const layers = sorted.slice(1)

  // Find the most mature insight
  let mostMature = rootInsight
  for (const event of layers) {
    const currentPriority = INSIGHT_LEVEL_PRIORITY[mostMature.insightLevel] || 0
    const eventPriority = INSIGHT_LEVEL_PRIORITY[event.insightLevel] || 0

    // Higher level wins, or later timestamp if same level
    if (eventPriority > currentPriority) {
      mostMature = event
    } else if (eventPriority === currentPriority && event.timestamp > mostMature.timestamp) {
      mostMature = event
    }
  }

  const language = rootInsight.userText?.match(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/) ? "pl" : "en"

  const combinedSummary = generateCombinedSummary(sorted, mostMature.insightLevel, language)

  const categoryDistribution = { cognitive: 0, emotional: 0, somatic: 0 }
  sorted.forEach((b) => {
    const text = b.coreInsight || b.userText || ""
    const category = classifyInsightCategory(text, language)
    categoryDistribution[category]++
  })

  // Determine dominant category
  let dominantCategory: InsightCategory = "cognitive"
  if (
    categoryDistribution.emotional >= categoryDistribution.cognitive &&
    categoryDistribution.emotional >= categoryDistribution.somatic
  ) {
    dominantCategory = "emotional"
  } else if (categoryDistribution.somatic >= categoryDistribution.cognitive) {
    dominantCategory = "somatic"
  }

  // Generate therapeutic summary
  const therapeuticSummary = generateTherapeuticSummary(sorted, language)

  return {
    rootInsight,
    layers,
    currentSummary: mostMature.coreInsight || mostMature.userText,
    currentAudioNote: mostMature.audioNote,
    maturityLevel: mostMature.insightLevel,
    totalInsights: breakthroughs.length,
    lastUpdated: sorted[sorted.length - 1].timestamp,
    combinedSummary,
    categoryDistribution,
    dominantCategory,
    therapeuticSummary,
  }
}

/**
 * Therapeutic synthesis templates for combining insights
 */
const THERAPEUTIC_TEMPLATES = {
  pl: {
    singleCognitive: (insight: string) => `Zauważam, że dochodzisz do ważnego wniosku: ${insight.toLowerCase()}.`,
    singleEmotional: (insight: string) =>
      `Wygląda na to, że dotykasz czegoś ważnego emocjonalnie: ${insight.toLowerCase()}.`,
    singleSomatic: (insight: string) => `Twoje ciało wydaje się komunikować coś istotnego: ${insight.toLowerCase()}.`,

    multiMixed: (cognitive: string[], emotional: string[], somatic: string[]) => {
      const parts: string[] = []
      if (cognitive.length > 0) parts.push(`dostrzegasz wzorce myślenia`)
      if (emotional.length > 0) parts.push(`dotykasz głębszych emocji`)
      if (somatic.length > 0) parts.push(`słuchasz sygnałów ciała`)
      return `Wygląda na to, że ${parts.join(", a jednocześnie ")}. To pokazuje, że stajesz się bardziej świadomy tego, co się w Tobie dzieje.`
    },

    multiCognitive: (count: number, themes: string[]) =>
      `Rozpoznajesz ${count} ważne wzorce myślenia${themes.length > 0 ? ` dotyczące ${themes.slice(0, 2).join(" i ")}` : ""}. Twoja świadomość pogłębia się.`,

    multiEmotional: (count: number, themes: string[]) =>
      `W tej sesji pojawiło się ${count} momentów kontaktu z emocjami${themes.length > 0 ? `, szczególnie wokół ${themes.slice(0, 2).join(" i ")}` : ""}. To ważna praca.`,

    multiSomatic: (count: number, themes: string[]) =>
      `Twoje ciało komunikuje ${count} ważne sygnały${themes.length > 0 ? ` związane z ${themes.slice(0, 2).join(" i ")}` : ""}. Uważne słuchanie ciała wspiera integrację.`,

    integration: (cognitive: number, emotional: number, somatic: number) =>
      `Widzę, że łączysz myśli${cognitive > 0 ? ` (${cognitive})` : ""}, emocje${emotional > 0 ? ` (${emotional})` : ""} i ciało${somatic > 0 ? ` (${somatic})` : ""}. Ta integracja to znak głębokiej pracy wewnętrznej.`,
  },
  en: {
    singleCognitive: (insight: string) =>
      `I notice you're reaching an important realization: ${insight.toLowerCase()}.`,
    singleEmotional: (insight: string) =>
      `It seems you're touching something emotionally significant: ${insight.toLowerCase()}.`,
    singleSomatic: (insight: string) =>
      `Your body seems to be communicating something important: ${insight.toLowerCase()}.`,

    multiMixed: (cognitive: string[], emotional: string[], somatic: string[]) => {
      const parts: string[] = []
      if (cognitive.length > 0) parts.push(`noticing thought patterns`)
      if (emotional.length > 0) parts.push(`touching deeper emotions`)
      if (somatic.length > 0) parts.push(`listening to body signals`)
      return `It seems you're ${parts.join(", while also ")}. This shows you're becoming more aware of what's happening within you.`
    },

    multiCognitive: (count: number, themes: string[]) =>
      `You're recognizing ${count} important thought patterns${themes.length > 0 ? ` about ${themes.slice(0, 2).join(" and ")}` : ""}. Your awareness is deepening.`,

    multiEmotional: (count: number, themes: string[]) =>
      `This session brought ${count} moments of emotional contact${themes.length > 0 ? `, especially around ${themes.slice(0, 2).join(" and ")}` : ""}. This is important work.`,

    multiSomatic: (count: number, themes: string[]) =>
      `Your body is communicating ${count} important signals${themes.length > 0 ? ` related to ${themes.slice(0, 2).join(" and ")}` : ""}. Attentive body listening supports integration.`,

    integration: (cognitive: number, emotional: number, somatic: number) =>
      `I see you're connecting thoughts${cognitive > 0 ? ` (${cognitive})` : ""}, emotions${emotional > 0 ? ` (${emotional})` : ""}, and body${somatic > 0 ? ` (${somatic})` : ""}. This integration is a sign of deep inner work.`,
  },
}

/**
 * Generate a therapeutic summary that synthesizes multiple insights
 * Groups by category and creates a coherent therapist-like reflection
 */
export function generateTherapeuticSummary(breakthroughs: BreakthroughEvent[], language: "pl" | "en"): string {
  if (breakthroughs.length === 0) {
    return language === "pl" ? "Brak wglądów do refleksji." : "No insights to reflect on."
  }

  // Filter by confidence (>0.6 threshold for inclusion)
  const filtered = breakthroughs.filter((b) => (b.confidence || 0.7) > 0.6)
  if (filtered.length === 0) {
    return language === "pl" ? "Brak wystarczających wglądów." : "Not enough insights."
  }

  // Categorize insights
  const categorized: Record<InsightCategory, BreakthroughEvent[]> = {
    cognitive: [],
    emotional: [],
    somatic: [],
  }

  filtered.forEach((b) => {
    const text = b.coreInsight || b.userText || ""
    const category = classifyInsightCategory(text, language)
    categorized[category].push(b)
  })

  const templates = THERAPEUTIC_TEMPLATES[language]
  const cognitiveTexts = categorized.cognitive.map((b) => b.coreInsight || b.userText || "")
  const emotionalTexts = categorized.emotional.map((b) => b.coreInsight || b.userText || "")
  const somaticTexts = categorized.somatic.map((b) => b.coreInsight || b.userText || "")

  // Extract themes (keywords) from each category
  const extractThemes = (events: BreakthroughEvent[]) =>
    [...new Set(events.flatMap((b) => b.keywords || []))].slice(0, 3)

  // Single insight case
  if (filtered.length === 1) {
    const insight = filtered[0]
    const text = insight.coreInsight || insight.userText || ""
    const category = classifyInsightCategory(text, language)

    switch (category) {
      case "cognitive":
        return templates.singleCognitive(text)
      case "emotional":
        return templates.singleEmotional(text)
      case "somatic":
        return templates.singleSomatic(text)
    }
  }

  // Multiple insights - check if mixed or single category
  const categoryCount = [
    categorized.cognitive.length > 0 ? 1 : 0,
    categorized.emotional.length > 0 ? 1 : 0,
    categorized.somatic.length > 0 ? 1 : 0,
  ].reduce((a, b) => a + b, 0)

  // All three categories present - full integration
  if (categoryCount === 3) {
    return templates.integration(categorized.cognitive.length, categorized.emotional.length, categorized.somatic.length)
  }

  // Two or more categories - mixed synthesis
  if (categoryCount >= 2) {
    return templates.multiMixed(cognitiveTexts, emotionalTexts, somaticTexts)
  }

  // Single dominant category
  if (categorized.cognitive.length > 0) {
    return templates.multiCognitive(categorized.cognitive.length, extractThemes(categorized.cognitive))
  }
  if (categorized.emotional.length > 0) {
    return templates.multiEmotional(categorized.emotional.length, extractThemes(categorized.emotional))
  }
  if (categorized.somatic.length > 0) {
    return templates.multiSomatic(categorized.somatic.length, extractThemes(categorized.somatic))
  }

  // Fallback
  return language === "pl" ? "Twoja świadomość się pogłębia." : "Your awareness is deepening."
}

/**
 * Main breakthrough detection function
 * Analyzes user input for insight moments, emotional release, or pattern recognition.
 * Now evaluates ONLY user message - AI response is ignored.
 */
export function detectBreakthrough(
  userInput: string,
  aiResponse: string, // Kept for API compatibility but ignored
  gptSignals?: GptSignals | null,
  language: "pl" | "en" = "pl",
): BreakthroughDetectionResult {
  const indicators = language === "pl" ? BREAKTHROUGH_INDICATORS_PL : BREAKTHROUGH_INDICATORS_EN
  const softIndicators = language === "pl" ? SOFT_BREAKTHROUGH_MARKERS_PL : SOFT_BREAKTHROUGH_MARKERS_EN
  const lowerUserInput = userInput.toLowerCase()

  const metaPatterns = language === "pl" ? META_QUESTION_PATTERNS_PL : META_QUESTION_PATTERNS_EN
  const isMetaQuestion = userInput.includes("?") && metaPatterns.some((p) => lowerUserInput.includes(p))

  if (isMetaQuestion) {
    console.log(
      "[v0] breakthrough check:",
      userInput.substring(0, 50),
      "confidence: 0",
      "isBreakthrough: false (META-QUESTION)",
    )
    return {
      isBreakthrough: false,
      confidence: 0,
      type: null,
      triggerPhrase: null,
      breakthroughType: "cognitive",
      insightLevel: "awareness",
      insightCategory: classifyInsightCategory(userInput, language),
      matchedKeywords: [],
    }
  }

  let maxConfidence = 0
  let detectedType: BreakthroughEvent["type"] | null = null
  let triggerPhrase: string | null = null

  // Check user input for breakthrough indicators
  for (const indicator of indicators) {
    if (lowerUserInput.includes(indicator.toLowerCase())) {
      const confidence = 0.7 + Math.random() * 0.2 // 0.7-0.9 confidence for direct matches
      if (confidence > maxConfidence) {
        maxConfidence = confidence
        triggerPhrase = indicator
        detectedType = categorizeBreakthroughType(indicator, language)
      }
    }
  }

  // Check soft indicators
  for (const softIndicator of softIndicators) {
    if (lowerUserInput.includes(softIndicator.toLowerCase())) {
      const confidence = 0.55 + Math.random() * 0.15
      if (confidence > maxConfidence || maxConfidence < 0.65) {
        maxConfidence = Math.max(maxConfidence, confidence)
        if (!triggerPhrase) {
          triggerPhrase = softIndicator
          detectedType = "insight" // Soft breakthroughs are typically gentle insights
        }
      }
    }
  }

  const awarenessMarkers = language === "pl" ? AWARENESS_MARKERS_PL : AWARENESS_MARKERS_EN
  for (const marker of awarenessMarkers) {
    if (lowerUserInput.includes(marker.toLowerCase())) {
      const confidence = 0.5 + Math.random() * 0.2 // 0.5-0.7 confidence for awareness
      if (confidence > maxConfidence) {
        maxConfidence = confidence
        triggerPhrase = marker
        detectedType = "insight"
      }
    }
  }

  // Boost confidence if signals indicate positive shift
  if (gptSignals) {
    if (
      gptSignals.stability === "stable" &&
      gptSignals.intensity_1_10 < 5 &&
      ["hopeful", "calm"].includes(gptSignals.emotional_label)
    ) {
      maxConfidence = Math.min(1, maxConfidence + 0.1)
    }
    if (gptSignals.readiness_for_change === "high") {
      maxConfidence = Math.min(1, maxConfidence + 0.1)
    }
  }

  const isBreakthrough = maxConfidence >= 0.45
  const breakthroughType = classifyBreakthrough(userInput, language)
  const insightLevel = classifyInsightLevel(userInput, language, maxConfidence)
  const insightCategory = classifyInsightCategory(userInput, language)
  const matchedKeywords = extractMatchedKeywords(userInput, language)

  console.log(
    "[v0] breakthrough check:",
    userInput.substring(0, 60),
    "confidence:",
    maxConfidence.toFixed(2),
    "isBreakthrough:",
    isBreakthrough,
  )

  return {
    isBreakthrough,
    type: detectedType,
    breakthroughType,
    insightLevel,
    insightCategory,
    confidence: maxConfidence,
    triggerPhrase,
    matchedKeywords,
  }
}

const META_QUESTION_PATTERNS_PL = [
  "czy to jest przełom",
  "czy to przełom",
  "czy to, co uświadomiłem",
  "czy to co uświadomiłem",
  "czy to się liczy",
  "czy to ważne",
  "czy to jest ważne",
  "czy to insight",
  "czy to jest insight",
]

const META_QUESTION_PATTERNS_EN = [
  "is this a breakthrough",
  "is that a breakthrough",
  "does this count as",
  "is this important",
  "is this an insight",
]

/**
 * Get display label for maturity level
 */
export function getMaturityLabel(level: InsightLevel, language: "pl" | "en"): string {
  const labels: Record<InsightLevel, { pl: string; en: string }> = {
    awareness: { pl: "Uświadomienie", en: "Awareness" },
    pattern_recognition: { pl: "Rozpoznanie wzorca", en: "Pattern Recognition" },
    emotional_release: { pl: "Uwolnienie", en: "Release" },
    integration: { pl: "Integracja", en: "Integration" },
  }
  return labels[level]?.[language] || labels.awareness[language]
}

// Define cognitive markers
const COGNITIVE_MARKERS_PL = [
  "rozumiem",
  "myślę",
  "wiem",
  "uświadadam",
  "zauważam",
  "dostrzegam",
  "wniosek",
  "logiczne",
  "analizuję",
  "przemyślałem",
  "doszedłem do",
  "zrozumiałem",
  "pojąłem",
  "widzę że",
  "zdaję sobie sprawę",
]
const COGNITIVE_MARKERS_EN = [
  "understand",
  "think",
  "know",
  "realize",
  "notice",
  "see that",
  "conclude",
  "logical",
  "analyze",
  "figured out",
  "came to",
  "comprehend",
  "grasp",
  "aware that",
]
