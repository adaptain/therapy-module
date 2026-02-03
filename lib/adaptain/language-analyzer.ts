/**
 * LANGUAGE STRUCTURE ANALYSIS MODULE v965
 * → Analizuje strukturę językową wypowiedzi użytkownika.
 * → Działa niezależnie od warstwy GPT emotional label.
 * → Wspiera rozpoznanie poziomu złożoności narracji, powtórzeń, wahań i orientacji czasowej.
 */

export interface LanguageStructureAnalysis {
  sentenceComplexity: "simple" | "compound" | "complex"
  repetitionScore: number        // 0.0–1.0
  hesitationMarkers: number      // liczba "hmm", "nie wiem", "..."
  emotionalIntensity: number     // 0.0–1.0
  selfReferenceRatio: number     // 0.0–1.0 (częstość "ja")
  temporalOrientation: "past" | "present" | "future" | "mixed"
  wordCount: number
  avgSentenceLength: number
}

// Polish complexity indicators
const COMPLEX_INDICATORS_PL = [
  /ponieważ/i, /dlatego/i, /mimo że/i, /chociaż/i, /gdyby/i, 
  /aby/i, /zanim/i, /podczas gdy/i, /o ile/i, /pod warunkiem/i
]

// English complexity indicators
const COMPLEX_INDICATORS_EN = [
  /because/i, /therefore/i, /although/i, /even though/i, /if/i,
  /in order to/i, /before/i, /while/i, /provided that/i, /unless/i
]

// Hesitation markers (PL + EN)
const HESITATION_PATTERNS = [
  /hmm+/i, /yyy+/i, /eee+/i, /umm+/i, /uhh+/i,
  /nie wiem/i, /trudno powiedzieć/i, /właściwie/i, /no/i,
  /i don't know/i, /hard to say/i, /actually/i, /well/i,
  /\.{3,}/, // Ellipses
  /\s-\s/ // Dashes indicating pause
]

// Emotional intensity words (PL)
const EMOTIONAL_WORDS_PL = [
  /nienawidzę/i, /kocham/i, /boję się/i, /czuję/i, /przeraża/i,
  /beznadziejnie/i, /ekscytacja/i, /wściekły/i, /załamany/i,
  /szczęśliwy/i, /przerażony/i, /zdesperowany/i, /zrozpaczony/i,
  /bardzo/i, /strasznie/i, /niesamowicie/i, /ogromnie/i
]

// Emotional intensity words (EN)
const EMOTIONAL_WORDS_EN = [
  /hate/i, /love/i, /afraid/i, /feel/i, /terrifies/i,
  /hopeless/i, /excited/i, /furious/i, /devastated/i,
  /happy/i, /scared/i, /desperate/i, /distraught/i,
  /very/i, /terribly/i, /incredibly/i, /extremely/i
]

// Self-reference patterns (PL)
const SELF_REFERENCE_PL = /\b(ja|mnie|mi|mną|sam[a]?|dla mnie|mój|moja|moje|sobie|siebie)\b/gi

// Self-reference patterns (EN)
const SELF_REFERENCE_EN = /\b(i|me|my|mine|myself)\b/gi

// Temporal orientation patterns
const TIME_PATTERNS = {
  past: {
    pl: [/byłem/i, /byłam/i, /miałem/i, /miałam/i, /kiedyś/i, /wcześniej/i, /dawniej/i, /przed/i],
    en: [/was/i, /were/i, /had/i, /used to/i, /before/i, /earlier/i, /ago/i, /past/i]
  },
  present: {
    pl: [/jestem/i, /dzisiaj/i, /teraz/i, /obecnie/i, /w tej chwili/i],
    en: [/am/i, /is/i, /are/i, /today/i, /now/i, /currently/i, /right now/i]
  },
  future: {
    pl: [/będę/i, /jutro/i, /za rok/i, /później/i, /w przyszłości/i, /kiedyś.*będę/i],
    en: [/will/i, /tomorrow/i, /next/i, /later/i, /in the future/i, /going to/i]
  }
}

/**
 * v965: Analyze language structure of user text
 * Returns complexity, hesitation, emotional intensity, self-reference, and temporal orientation
 */
export function analyzeLanguageStructure(userText: string): LanguageStructureAnalysis {
  const text = userText.toLowerCase()
  const sentences = userText.split(/[.!?]+/).filter(s => s.trim().length > 0)
  const words = userText.split(/\s+/).filter(w => w.length > 0)
  const wordCount = words.length
  const avgSentenceLength = sentences.length > 0 ? wordCount / sentences.length : wordCount

  // Sentence complexity detection
  const compoundRegex = /,|;|:\s/g
  const compoundMatches = (userText.match(compoundRegex) || []).length
  const complexMatchesPL = COMPLEX_INDICATORS_PL.filter(r => r.test(text)).length
  const complexMatchesEN = COMPLEX_INDICATORS_EN.filter(r => r.test(text)).length
  const complexMatches = complexMatchesPL + complexMatchesEN

  // Hesitation markers
  const hesitationCount = HESITATION_PATTERNS.reduce((acc, r) => {
    const matches = text.match(r)
    return acc + (matches ? matches.length : 0)
  }, 0)

  // Emotional intensity
  const emotionalMatchesPL = EMOTIONAL_WORDS_PL.filter(r => r.test(text)).length
  const emotionalMatchesEN = EMOTIONAL_WORDS_EN.filter(r => r.test(text)).length
  const totalEmotionalPatterns = EMOTIONAL_WORDS_PL.length + EMOTIONAL_WORDS_EN.length
  const emotionalScore = Math.min(1, (emotionalMatchesPL + emotionalMatchesEN) / Math.max(totalEmotionalPatterns / 4, 1))

  // Self-reference ratio
  const selfRefMatchesPL = (text.match(SELF_REFERENCE_PL) || []).length
  const selfRefMatchesEN = (text.match(SELF_REFERENCE_EN) || []).length
  const selfRefCount = selfRefMatchesPL + selfRefMatchesEN
  const selfReferenceRatio = wordCount > 0 ? Math.min(1, selfRefCount / wordCount) : 0

  // Temporal orientation
  const timeHits: Record<string, number> = { past: 0, present: 0, future: 0 }
  for (const [period, patterns] of Object.entries(TIME_PATTERNS)) {
    const plMatches = patterns.pl.filter(p => p.test(text)).length
    const enMatches = patterns.en.filter(p => p.test(text)).length
    timeHits[period] = plMatches + enMatches
  }
  
  let temporalOrientation: LanguageStructureAnalysis["temporalOrientation"] = "mixed"
  const maxHits = Math.max(timeHits.past, timeHits.present, timeHits.future)
  if (maxHits >= 2) {
    if (timeHits.past === maxHits) temporalOrientation = "past"
    else if (timeHits.present === maxHits) temporalOrientation = "present"
    else if (timeHits.future === maxHits) temporalOrientation = "future"
  }

  // Repetition detection (simple n-gram analysis)
  const trigrams = new Map<string, number>()
  for (let i = 0; i < words.length - 2; i++) {
    const trigram = `${words[i]} ${words[i+1]} ${words[i+2]}`
    trigrams.set(trigram, (trigrams.get(trigram) || 0) + 1)
  }
  const repeatedTrigrams = Array.from(trigrams.values()).filter(count => count > 1).length
  const repetitionScore = wordCount > 6 ? Math.min(1, repeatedTrigrams / (wordCount / 3)) : 0

  // Determine sentence complexity
  let sentenceComplexity: LanguageStructureAnalysis["sentenceComplexity"] = "simple"
  if (complexMatches > 0 || avgSentenceLength > 15) {
    sentenceComplexity = "complex"
  } else if (compoundMatches > 0 || avgSentenceLength > 8) {
    sentenceComplexity = "compound"
  }

  const result: LanguageStructureAnalysis = {
    sentenceComplexity,
    repetitionScore,
    hesitationMarkers: hesitationCount,
    emotionalIntensity: emotionalScore,
    selfReferenceRatio,
    temporalOrientation,
    wordCount,
    avgSentenceLength
  }

  console.log(`[v965] LanguageStructure:`, {
    complexity: sentenceComplexity,
    hesitation: hesitationCount,
    emotionalIntensity: emotionalScore.toFixed(2),
    selfRef: selfReferenceRatio.toFixed(2),
    temporal: temporalOrientation,
    words: wordCount
  })

  return result
}
