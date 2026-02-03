/**
 * Insight Detection and Categorization
 * Detects moments of insight, emotional release, or pattern recognition during therapy sessions.
 * Generates therapeutic summaries and voice notes to mark these moments.
 */

import type { GptSignals, InsightLevel } from "./types"
import { analyzeAndGenerateReflection } from "./therapeutic-knowledge-base"
import { SessionContextMemory, ReflectionTimingPolicy, detectCausalLinks, type CausalLink } from "./session-memory"
import { buildNarrativeThreads, type NarrativeThread } from "./narrative-engine"
import type { ConversationMode, InsightFocus } from "./os-core"

export type InsightType = "emotional" | "cognitive"

export type InsightCategory = "cognitive" | "emotional" | "somatic"

export type InsightDepth = 1 | 2 | 3 | 4 | 5

export interface Insight {
  id: string
  timestamp: number
  userText: string
  coreInsight: string
  summary: string
  audioNote?: string
  confidence: number
  insightType: InsightType
  insightLevel: InsightLevel
  category: InsightCategory
  depth: InsightDepth
  hasResolution?: boolean
  quote?: string
}

export interface AggregatedInsights {
  rootInsight: Insight
  allInsights: Insight[]
  totalInsights: number
  maturityLevel: InsightLevel
  combinedSummary: string
  therapeuticSummary: string
  dominantCategory: InsightCategory
  categoryDistribution: Record<InsightCategory, number>
  reflectionType: "encouragement" | "hint" | "reflection" | "integration"
  averageDepth: number
  causalLinks?: CausalLink[]
  hasCausalChain?: boolean
  narrativeThreads?: NarrativeThread[]
  hasNarrativeThread?: boolean
  reflectionTelemetry?: ReflectionTelemetry
}

export interface ReflectionTelemetry {
  source: "knowledge" | "fallback"
  quoteUsed: boolean
  textPreview: string
  timestamp: number
}

// Insight indicators - keywords and patterns that suggest an insight moment
const INSIGHT_INDICATORS_PL = [
  // Realization markers
  "zdaję sobie sprawę",
  "teraz rozumiem",
  "właśnie zrozumiałem",
  "właśnie zrozumiałam",
  "zrozumiałam że",
  "zrozumiałam, że",
  "zrozumiałem że",
  "zrozumiałem, że",
  "poczułam że",
  "poczułam, że",
  "poczułem że",
  "poczułem, że",
  "zauważyłam że",
  "zauważyłam, że",
  "zauważyłem że",
  "zauważyłem, że",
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
  "uświadamiłam sobie, że",
  "uświadamiłam sobie że",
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
  "wniosek że",
  "wniosek, że",
  "doszedłem do wniosku",
  "doszłam do wniosku",
  "wynika z tego",
  "wynika z tego że",
  "wynika z tego, że",
  "przez to że",
  "przez to, że",
  "dlatego że",
  "dlatego, że",
  "dlatego chcę",
  "dlatego muszę",
  "dlatego postanowiłem",
  "dlatego postanowiłam",
  "stąd mój",
  "stąd moja",
  "prowadzi do",
  "doprowadziło do",
  "doprowadziła do",
  "w rezultacie",
  "w efekcie",
  "skutkiem jest",
  "nie powinienem",
  "nie powinnam",
  "muszę przestać",
  "muszę zacząć",
  "chcę zmienić",
  "postanawiam",
  "to się łączy",
  "łączy się z",
  "to się wiąże",
  "wiąże się z",
  "to wynika z",
  "wynika z tego, że",
  "to jest powiązane",
  "powiązane z",
  "ma związek z",
  "to ze sobą łączy",
  "wszystko się łączy",
  // v786: Behavioral change signals
  "próbowałem",
  "próbuję",
  "spróbowałem",
  "spróbowałam",
  "zacząłem",
  "zaczęłam",
  "zaczynam",
  "chcę zacząć",
  "postanowiłem",
  "postanowiłam",
  "zdecydowałem",
  "zdecydowałam",
  "pierwszy raz",
  "po raz pierwszy",
  "udało mi się",
  "nie udało mi się",
  "zmieniłem",
  "zmieniłam",
  "zmieniam",
  // v786: Intent/block signals
  "nie wiem jak",
  "nie potrafię",
  "boję się",
  "obawiam się",
  "chciałbym",
  "chciałabym",
  "muszę się nauczyć",
  "nie umiem",
  "trudno mi",
  "ciężko mi",
  // v786: Assertiveness signals
  "mówić głośniej",
  "powiedzieć nie",
  "wyrazić zdanie",
  "odmówić",
  "postawić granicę",
  "bronić się",
  "stanąć w obronie",
]

const INSIGHT_INDICATORS_EN = [
  "i realize",
  "now i understand",
  "i just understood",
  "i just understood",
  "i understood",
  "i understood",
  "i felt",
  "i felt",
  "i noticed",
  "i noticed",
  "it makes sense",
  "i never saw it before",
  "i see it now",
  "oh wow",
  "that's why",
  "so that's what it's about",
  "i feel relief",
  "i feel lighter",
  "weight off my shoulders",
  "i feel free",
  "i always do this",
  "it keeps happening",
  "i see the pattern",
  "it's a pattern",
  "i've been doing this for years",
  "it's from childhood",
  "it's because of my parents",
  "i remember now",
  "that's when it started",
]

const SOFT_INSIGHT_MARKERS_PL = [
  "jestem wdzięczny",
  "doceniam",
  "dziękuję sobie",
  "wdzięczność",
  "doceniam siebie",
  "akceptuję",
  "akceptuję siebie",
  "pozwalam sobie",
  "wybaczam",
  "wybaczam sobie",
  "rozumiem, dlaczego",
  "rozumiem dlaczego",
  "widzę, skąd",
  "widzę skąd",
  "to wyjaśnia",
  "doprowadziło mnie",
  "doprowadziła mnie",
  "to przez",
  "z powodu",
  "skutkiem tego",
  "nie mogę",
  "muszę przestać",
  "spinają mnie",
  "spinają moje",
  "wszystko się łączy",
  "wszystko spinają",
  "zbyt wiele",
  "zbyt dużo",
  "za dużo",
  "za wiele",
  "na siebie",
  "odpowiedzialności",
  "przytłoczony",
  "przytłoczona",
  "wyrzuty sumienia",
  "wyrzuty",
  "sumienie",
  "przytłoczenie",
  "frustracja",
  "sfrustrowany",
  "sfrustrowana",
  "zdenerwowany",
  "zdenerwowana",
  "zły",
  "zła",
  "smutny",
  "smutna",
  "przygnębiony",
  "przygnębiona",
  "zestresowany",
  "zestresowana",
  "niepokój",
  "niespokojny",
  "niespokojna",
  "bezradny",
  "bezradna",
  "bezsilny",
  "bezsilna",
  "rozczarowany",
  "rozczarowana",
  "rozgoryczony",
  "rozgoryczenie",
  "łączy się",
  "wiąże się",
  "jest związane",
  "powiązane",
  "boję się odrzucenia",
  "boję się że",
  "lęk przed",
]

const SOFT_INSIGHT_MARKERS_EN = [
  "i am grateful",
  "i appreciate",
  "i thank myself",
  "gratitude",
  "i appreciate myself",
  "i accept",
  "i accept myself",
  "i allow myself",
  "i forgive",
  "i forgive myself",
  "i understand why",
  "i see where",
  "that explains",
  "led to me",
  "led to me",
  "it's because",
  "due to",
  "resulting from",
  "i can't",
  "i must stop",
]

const EMOTIONAL_MARKERS_PL = [
  "czuję",
  "emocje",
  "smutek",
  "złość",
  "radość",
  "strach",
  "lęk",
  "wstyd",
  "wina",
  "ulga",
  "spokój",
  "miłość",
  "szczęście",
  "rozpacz",
  "płakać",
  "płaczę",
  "wyrzuty sumienia",
  "wyrzuty",
  "sumienie",
  "przytłoczony",
  "przytłoczona",
  "przytłoczenie",
  "frustracja",
  "sfrustrowany",
  "sfrustrowana",
  "zdenerwowany",
  "zdenerwowana",
  "zły",
  "zła",
  "smutny",
  "smutna",
  "przygnębiony",
  "przygnębiona",
  "zestresowany",
  "zestresowana",
  "niepokój",
  "niespokojny",
  "niespokojna",
  "bezradny",
  "bezradna",
  "bezsilny",
  "bezsilna",
  "rozczarowany",
  "rozczarowana",
  "rozgoryczony",
  "rozgoryczenie",
]

const EMOTIONAL_MARKERS_EN = [
  "feel",
  "emotion",
  "sad",
  "angry",
  "joy",
  "fear",
  "anxiety",
  "shame",
  "guilt",
  "relief",
  "peace",
  "love",
  "happy",
  "despair",
  "cry",
  "crying",
]

const SOMATIC_MARKERS_PL = [
  "ciało",
  "w ciele",
  "oddech",
  "oddycham",
  "napięcie",
  "napięty",
  "rozluźnienie",
  "ból",
  "boli",
  "klatka piersiowa",
  "brzuch",
  "gardło",
  "głowa",
  "plecy",
  "ramiona",
  "ścisk",
  "ciepło",
  "zimno",
  "drżenie",
  "drganie",
  "rozdygotana",
  "rozdygotany",
  "drżę",
  "trzęsę się",
  "trzęsienie",
  "kołatanie serca",
  "kołacze",
  "pocę się",
  "pot",
  "mdłości",
  "zawroty głowy",
  "spinają",
  "spięty",
  "spięta",
  "spięcie",
  "ściska",
  "ściska mnie",
  "ściśnięty",
  "ściśnięta",
  "zaciskam",
  "zaciśnięty",
  "zaciśnięta",
  "szczęka",
  "pięści",
  "dłonie",
  "ręce",
  "nogi",
  "stopy",
  "kark",
  "szyja",
  "żołądek",
  "serce",
  "bije",
  "bije szybko",
  "przyspieszone",
  "zmęczony",
  "zmęczona",
  "wyczerpany",
  "wyczerpana",
  "osłabiony",
  "osłabiona",
  "ciężki",
  "ciężka",
  "ciężko",
  "lekki",
  "lekka",
  "lekko",
  "rozluźniony",
  "rozluźniona",
  "odprężony",
  "odprężona",
]

const SOMATIC_MARKERS_EN = [
  "body",
  "in my body",
  "breath",
  "breathing",
  "tension",
  "tense",
  "relaxation",
  "pain",
  "hurts",
  "chest",
  "stomach",
  "throat",
  "head",
  "back",
  "shoulders",
  "tightness",
  "warmth",
  "cold",
  "shaking",
  "trembling",
]

// v790: Pattern-based insight detection with regex rules
const INSIGHT_PATTERN_RULES = [
  // Causal patterns (A → B relationships)
  { regex: /od tamtej pory|od tego czasu|przez to|dlatego|w związku z tym|skutkiem tego/i, boost: 0.4, type: "causal" as const },
  { regex: /zawsze gdy|kiedy.*to|jeśli.*to|za każdym razem gdy/i, boost: 0.35, type: "behavioral" as const },
  
  // Relational patterns (family, relationships)
  { regex: /mój ojciec|moja matka|moi rodzice|mój partner|moja żona|mój mąż|moja mama|mój tata/i, boost: 0.3, type: "relational" as const },
  { regex: /jako dziecko|w dzieciństwie|gdy byłem mały|gdy byłam mała|kiedy byłem dzieckiem/i, boost: 0.35, type: "developmental" as const },
  
  // Identity patterns
  { regex: /nie wiem kim jestem|kim naprawdę jestem|odklejony od siebie|nie czuję się sobą|odcięty od siebie/i, boost: 0.4, type: "identity" as const },
  { regex: /nie jestem sobą|straciłem siebie|straciłam siebie|nie poznaję siebie/i, boost: 0.35, type: "identity" as const },
  
  // Behavioral change/avoidance patterns
  { regex: /raczej milczę|unikam|wycofuję się|boję się mówić|nie mówię|nie potrafię powiedzieć/i, boost: 0.35, type: "avoidance" as const },
  { regex: /krzyczał|krzyczała|krzyki|karał|karała|bił|biła|uderzał/i, boost: 0.4, type: "trauma" as const },
  
  // Connection patterns
  { regex: /wydaje.*odklejone|odklejony|odcięty|odłączony|disconnected/i, boost: 0.35, type: "dissociation" as const },
  { regex: /wszystko.*robię.*wydaje się|nic nie ma sensu|bez sensu/i, boost: 0.3, type: "meaning" as const },
]

// Meta-question filter - ignore questions about insights
const META_QUESTION_PATTERNS = [
  /czy.*to.*jest.*przełom/i,
  /czy.*to.*przełom/i,
  /to.*jest.*przełom\?/i,
  /is.*this.*a.*breakthrough/i,
  /is.*this.*breakthrough/i,
  /czy.*to.*wgląd/i,
  /is.*this.*an.*insight/i,
]

const NEGATION_MARKERS_PL = [
  "dziękuję",
  "dzięki",
  "super",
  "świetnie",
  "fajnie",
  "ok",
  "okej",
  "spoko",
  "rozumiem",
  "jasne",
  "to mi pomogło",
  "dużo mi to daje",
  "pomaga mi to",
  "cieszę się",
  "miło mi",
  "doceniam to",
  "wiele mi to daje",
  "dobrze",
  "w porządku",
  "no tak",
  "aha",
  "mhm",
  "uhm",
]

const NEGATION_MARKERS_EN = [
  "thank you",
  "thanks",
  "great",
  "wonderful",
  "nice",
  "ok",
  "okay",
  "got it",
  "i understand",
  "sure",
  "that helps",
  "this helps me",
  "i appreciate",
  "good",
  "alright",
  "right",
  "uh huh",
  "mhm",
]

// Strong insight markers that override negation (if present, it's still an insight)
const STRONG_INSIGHT_OVERRIDE_PL = [
  "zrozumiałem",
  "zrozumiałam",
  "uświadomiłem",
  "uświadomiłam",
  "widzę że",
  "widzę, że",
  "to się łączy",
  "łączy się z",
  "dlatego chcę",
  "postanawiam",
  "zauważam że",
  "zauważam, że",
  "doszedłem do wniosku",
  "doszłam do wniosku",
  "teraz widzę",
  "teraz rozumiem",
]

const STRONG_INSIGHT_OVERRIDE_EN = [
  "i realized",
  "i understood",
  "i see that",
  "this connects",
  "that's why i want",
  "i decide",
  "i notice that",
  "i've concluded",
  "now i see",
  "now i understand",
]

/**
 * Check if text is primarily a gratitude/politeness phrase (not an insight)
 */
function isGratitudePhrase(text: string, language: "pl" | "en"): boolean {
  if (!text || typeof text !== "string") return false

  const trimmed = text.trim()
  const lowerText = trimmed.toLowerCase()

  // If text is too long, it's probably not just gratitude
  if (trimmed.length > 80) return false

  const negationMarkers = language === "pl" ? NEGATION_MARKERS_PL : NEGATION_MARKERS_EN
  const strongOverride = language === "pl" ? STRONG_INSIGHT_OVERRIDE_PL : STRONG_INSIGHT_OVERRIDE_EN

  // Check if any strong insight markers are present - if so, not just gratitude
  if (strongOverride.some((m) => lowerText.includes(m))) {
    return false
  }

  // Check if text is primarily gratitude
  const hasNegation = negationMarkers.some((m) => lowerText.includes(m))
  if (!hasNegation) return false

  // Count words that are NOT part of negation markers
  const words = lowerText.split(/\s+/)
  const nonGratitudeWords = words.filter((word) => {
    return !negationMarkers.some((m) => m.includes(word) || word.includes(m))
  })

  // If most words are gratitude-related, it's a gratitude phrase
  return nonGratitudeWords.length <= 2
}

const MATURITY_SCORING_WORDS = [
  "zawsze",
  "nigdy",
  "od lat",
  "muszę",
  "nie mogę",
  "uświadomiłem",
  "zrozumiałem",
  "odkryłem",
  "widzę że",
  "doszedłem do wniosku",
  "zdałem sobie sprawę",
]

const DEFAULT_REFLECTIONS_PL = [
  "To może być pierwszy krok do głębszego zrozumienia.",
  "Twoje myśli łączą się w coś większego – warto to pogłębić.",
  "Wydaje się, że coś ważnego zaczyna się w Tobie klarować.",
  "Być może dotykasz czegoś istotnego, co wymaga Twojej uwagi.",
  "To spostrzeżenie może otworzyć nową perspektywę.",
]

const DEFAULT_REFLECTIONS_EN = [
  "This might be the first step toward deeper understanding.",
  "Your thoughts are connecting into something bigger – worth exploring.",
  "It seems something important is starting to clarify within you.",
  "Perhaps you're touching something significant that needs your attention.",
  "This observation may open a new perspective.",
]

// Priority order for insight levels (for determining maturity)
export const INSIGHT_LEVEL_PRIORITY: Record<InsightLevel, number> = {
  awareness: 1,
  pattern_recognition: 2,
  emotional_release: 3,
  integration: 4,
}

export function isValidInsight(confidence: number, insightType: InsightType | null): boolean {
  return confidence >= 0.5 && insightType !== null
}

const INTEGRATION_MARKERS = [
  "akceptuję",
  "wybaczam",
  "pozwalam sobie",
  "jestem gotowy",
  "jestem gotowa",
  "mogę żyć z",
  "integruję",
  "przyjmuję",
  "godzę się",
  "jestem w pokoju z",
  "i accept",
  "i forgive",
  "i allow myself",
  "i'm ready",
  "i can live with",
  "chcę spróbować inaczej",
  "postanawiam zmienić",
  "od teraz będę",
  "zaczynam robić inaczej",
]

const BELIEF_REVEAL_MARKERS = [
  "odkryłem że",
  "zdałem sobie sprawę że",
  "uświadomiłem sobie",
  "zrozumiałem że zawsze",
  "widzę że to przekonanie",
  "to dlatego że",
  "głęboko wierzę",
  "w głębi duszy",
  "moje przekonanie",
  "i realized",
  "i discovered",
  "deep down i believe",
  "teraz widzę, że",
  "teraz widzę że",
  "doszedłem do wniosku",
  "doszłam do wniosku",
  "uświadamiłam sobie",
]

const PATTERN_MARKERS = [
  "zawsze tak robię",
  "od lat",
  "to się powtarza",
  "widzę wzorzec",
  "za każdym razem",
  "ciągle to samo",
  "schemat",
  "powtarzający się",
  "i always",
  "for years",
  "keeps happening",
  "i see the pattern",
  "stary wzorzec",
  "to wzorzec",
  "mój wzorzec",
  "ten wzorzec",
  "to stary wzorzec",
  "biorę na siebie",
  "za dużo odpowiedzialności",
  "za dużo na siebie",
  "uciekam od",
  "unikam",
  "powtarzam",
  "robię to samo",
  "to się łączy",
  "łączy się z",
]

const EMOTION_NAMING_MARKERS = [
  "czuję",
  "odczuwam",
  "przeżywam",
  "emocje",
  "uczucie",
  "i feel",
  "i'm feeling",
  "emotion",
  "feeling",
  "zestresowany",
  "zestresowana",
  "przytłoczony",
  "przytłoczona",
  "napięcie",
  "niepokój",
  "lęk",
  "strach",
]

const CHANGE_INTENT_MARKERS = [
  // Polish - intent to change
  "dlatego chcę",
  "dlatego chce",
  "przez to",
  "wynika z tego",
  "wniosek że",
  "wniosek ze",
  "wniosek, że",
  "doszedłem do wniosku",
  "doszłam do wniosku",
  "chcę ograniczyć",
  "chce ograniczyc",
  "chcę spróbować",
  "chce sprobowac",
  "postanawiam",
  "zamierzam",
  "muszę zmienić",
  "muszę zmienic",
  "powinienem",
  "powinnam",
  "chcę zmienić",
  "chce zmienic",
  // English equivalents
  "that's why i want",
  "because of this",
  "i conclude that",
  "i've concluded",
  "i want to limit",
  "i want to try",
  "i decide",
  "i intend",
  "i need to change",
  "i should",
]

/**
 * Score insight depth (1-5 scale)
 * 1 = Surface (reports event/fact)
 * 2 = Emotional/Intent (names feeling or expresses change intent)
 * 3 = Reflective (connects to pattern)
 * 4 = Insight (reveals underlying belief)
 * 5 = Integration (shows new behavior/acceptance)
 */
export function scoreInsightDepth(text: string): InsightDepth {
  if (!text || typeof text !== "string") {
    return 1
  }
  const lowerText = text.toLowerCase()

  // Check from highest to lowest
  if (INTEGRATION_MARKERS.some((m) => lowerText.includes(m))) return 5
  if (BELIEF_REVEAL_MARKERS.some((m) => lowerText.includes(m))) return 4
  if (PATTERN_MARKERS.some((m) => lowerText.includes(m))) return 3
  if (CHANGE_INTENT_MARKERS.some((m) => lowerText.includes(m))) return 2
  if (EMOTION_NAMING_MARKERS.some((m) => lowerText.includes(m))) return 2
  return 1
}

/**
 * Check if insight is deep enough for therapeutic summary
 */
export function isDeepInsight(insight: Insight): boolean {
  return insight.depth >= 3
}

export function scoreInsightMaturity(insightText: string): number {
  return scoreInsightDepth(insightText)
}

export function isReadyForTherapeuticSummary(insights: AggregatedInsights | null): boolean {
  if (!insights || insights.allInsights.length < 2) return false

  const deepInsights = insights.allInsights.filter((i) => isDeepInsight(i))
  return deepInsights.length >= 2
}

/**
 * Classify the category of an insight (cognitive/emotional/somatic)
 * Improved sensitivity - now checks for partial matches and weighs markers
 */
export function classifyInsightCategory(text: string, language: "pl" | "en"): InsightCategory {
  if (!text || typeof text !== "string") {
    return "cognitive"
  }
  const lowerText = text.toLowerCase()

  const patternCognitiveMarkers =
    language === "pl"
      ? [
          "wzorzec",
          "widzę wzorzec",
          "stary wzorzec",
          "to wzorzec",
          "mój wzorzec",
          "ten wzorzec",
          "to stary wzorzec",
          "zawsze tak",
          "za każdym razem",
          "ciągle tak",
          "od lat",
          "schemat",
          "powtarza się",
          "to się powtarza",
          "uciekam od",
          "unikam",
          "biorę na siebie",
          "za dużo odpowiedzialności",
          "za dużo na siebie",
          "to się łączy",
          "łączy się z",
          "zauważam, że",
          "zauważam że",
          "widzę, że",
          "widzę że",
          "rozumiem, że",
          "rozumiem że",
          "doszedłem do wniosku",
          "doszłam do wniosku",
          "wniosek",
          "teraz widzę",
          "teraz rozumiem",
          "chcę spróbować",
          "chce sprobowac",
          "postanawiam",
          "zamierzam",
          "chcę zmienić",
          "chce zmienic",
          "powiedzieć wprost",
          "spróbuję inaczej",
          "dlatego chcę",
          "dlatego chce",
        ]
      : [
          "pattern",
          "i see a pattern",
          "old pattern",
          "my pattern",
          "always",
          "every time",
          "constantly",
          "for years",
          "schema",
          "repeats",
          "keeps happening",
          "i see the pattern",
          "stary wzorzec",
          "to wzorzec",
          "mój wzorzec",
          "ten wzorzec",
          "to stary wzorzec",
          "i run from",
          "i avoid",
          "i take on",
          "i notice that",
          "i see that",
          "i understand that",
          "i realize",
          "i want to try",
          "i decide",
          "i intend",
        ]

  const hasPatternMarker = patternCognitiveMarkers.some((m) => lowerText.includes(m))
  if (hasPatternMarker) {
    return "cognitive"
  }

  const strongEmotionalMarkers =
    language === "pl"
      ? [
          "wyrzuty sumienia",
          "czuję się okropnie",
          "czuję się beznadziejnie",
          "przepełnia mnie",
          "ogarnia mnie",
          "dusi mnie",
          "nie mogę znieść",
          "nie daję rady",
          "jestem przytłoczony",
          "jestem przytłoczona",
          "czuję się bezradny",
          "czuję się bezradna",
          "poczucie winy",
          "głęboki smutek",
          "wielki lęk",
          "czuję wstyd",
          "wstydzę się",
          "boję się że",
        ]
      : [
          "feel terrible",
          "feel hopeless",
          "overwhelmed by",
          "can't stand",
          "can't cope",
          "i'm overwhelmed",
          "sense of guilt",
          "deep sadness",
          "great fear",
          "feel ashamed",
          "i'm ashamed",
          "afraid that",
        ]

  const hasStrongEmotional = strongEmotionalMarkers.some((m) => lowerText.includes(m))
  if (hasStrongEmotional) {
    return "emotional"
  }

  const emotionalMarkers = language === "pl" ? EMOTIONAL_MARKERS_PL : EMOTIONAL_MARKERS_EN
  const somaticMarkers = language === "pl" ? SOMATIC_MARKERS_PL : SOMATIC_MARKERS_EN

  let emotionalScore = 0
  let somaticScore = 0

  for (const m of emotionalMarkers) {
    if (lowerText.includes(m)) {
      // Longer markers get more weight
      emotionalScore += m.length > 8 ? 2 : 1
    }
  }

  for (const m of somaticMarkers) {
    if (lowerText.includes(m)) {
      somaticScore += m.length > 8 ? 2 : 1
    }
  }

  if (somaticScore > emotionalScore * 2 && somaticScore >= 2) {
    return "somatic"
  }

  if (emotionalScore > 0) {
    return "emotional"
  }

  return "cognitive"
}

/**
 * Classify the type of insight (cognitive or emotional)
 */
export function classifyInsightType(text: string, language: "pl" | "en"): InsightType {
  const lowerText = text.toLowerCase()
  const emotionalMarkers = language === "pl" ? EMOTIONAL_MARKERS_PL : EMOTIONAL_MARKERS_EN
  const hasEmotional = emotionalMarkers.some((m) => lowerText.includes(m))
  return hasEmotional ? "emotional" : "cognitive"
}

/**
 * Classify the insight level based on text content
 */
export function classifyInsightLevel(text: string, language: "pl" | "en"): InsightLevel {
  if (!text || typeof text !== "string") {
    return "awareness"
  }
  const lowerText = text.toLowerCase()

  const integrationMarkers =
    language === "pl"
      ? [
          "akceptuję",
          "wybaczam",
          "pozwalam sobie",
          "jestem gotowy",
          "jestem gotowa",
          "mogę żyć z",
          "chcę spróbować inaczej",
          "postanawiam zmienić",
          "od teraz będę",
          "zaczynam robić inaczej",
        ]
      : ["i accept", "i forgive", "i allow myself", "i'm ready", "i can live with", "i'll try differently"]

  const releaseMarkers =
    language === "pl"
      ? ["czuję ulgę", "jest mi lżej", "odetchnąłem", "kamień spadł", "poczułem się wolny"]
      : ["feel relief", "feel lighter", "weight off", "feel free", "let go"]

  const patternMarkers =
    language === "pl"
      ? [
          "zawsze tak robię",
          "to się powtarza",
          "widzę wzorzec",
          "schemat",
          "od lat",
          "stary wzorzec",
          "to wzorzec",
          "mój wzorzec",
          "ten wzorzec",
          "to stary wzorzec",
          "biorę na siebie",
          "za dużo odpowiedzialności",
          "za dużo na siebie",
          "uciekam od",
          "unikam",
          "powtarzam",
          "robię to samo",
          "ciągle to samo",
          "za każdym razem",
          "to się łączy",
          "łączy się z",
        ]
      : ["i always do", "keeps happening", "see the pattern", "pattern", "for years", "i run from", "i avoid"]

  if (integrationMarkers.some((m) => lowerText.includes(m))) return "integration"
  if (releaseMarkers.some((m) => lowerText.includes(m))) return "emotional_release"
  if (patternMarkers.some((m) => lowerText.includes(m))) return "pattern_recognition"
  return "awareness"
}

/**
 * Main insight detection function
 * Improved detection with lower thresholds and better marker matching
 */
export function detectInsight(
  userInput: string,
  aiResponse: string,
  gptSignals: GptSignals | null,
  language: "pl" | "en" = "pl",
): { isInsight: boolean; confidence: number; type: InsightType | null; category: InsightCategory } {
  if (!userInput || typeof userInput !== "string") {
    return { isInsight: false, confidence: 0, type: null, category: "cognitive" }
  }

  const lowerInput = userInput.toLowerCase()

  // Filter out meta-questions about insights
  for (const pattern of META_QUESTION_PATTERNS) {
    if (pattern.test(lowerInput)) {
      console.log(`[v0] insight check: "${userInput.slice(0, 50)}..." filtered as meta-question`)
      return { isInsight: false, confidence: 0, type: null, category: "cognitive" }
    }
  }

  if (isGratitudePhrase(userInput, language)) {
    console.log(`[v0] insight check: "${userInput.slice(0, 50)}..." filtered as gratitude phrase`)
    return { isInsight: false, confidence: 0, type: null, category: "cognitive" }
  }

  const indicators = language === "pl" ? INSIGHT_INDICATORS_PL : INSIGHT_INDICATORS_EN
  const softMarkers = language === "pl" ? SOFT_INSIGHT_MARKERS_PL : SOFT_INSIGHT_MARKERS_EN

  let confidence = 0

  // Check for insight indicators
  for (const indicator of indicators) {
    if (lowerInput.includes(indicator)) {
      confidence += indicator.length > 15 ? 0.45 : 0.35
    }
  }

  // Check for soft markers
  for (const marker of softMarkers) {
    if (lowerInput.includes(marker)) {
      confidence += marker.length > 10 ? 0.25 : 0.2
    }
  }

  // Check for partial word matches (e.g., "zrozumia" matches "zrozumiałam")
  const partialIndicators = [
    "zrozumia",
    "uświadomi",
    "poczuła",
    "poczułe",
    "zauważy",
    "doszła",
    "doszed",
    "wniosek",
    "wynika",
    "dlatego",
    "postanow",
    "zmienić",
    "przestać",
    "zacząć",
  ]
  for (const partial of partialIndicators) {
    if (lowerInput.includes(partial)) {
      confidence += 0.25
    }
  }

  const causalPatterns = [
    /przez to.*(?:zaczą|musz|chcę|powinienem)/i,
    /dlatego.*(?:chcę|muszę|postanow|będę)/i,
    /wynika.*(?:że|z tego)/i,
    /wniosek.*że/i,
    /(?:zbyt|za) (?:wiele|dużo).*(?:odpowiedzial|analiz|myśl)/i,
  ]
  for (const pattern of causalPatterns) {
    if (pattern.test(lowerInput)) {
      confidence += 0.3
    }
  }

  // v790: Pattern-based insight detection with regex rules
  let detectedPatternType: string | null = null
  for (const rule of INSIGHT_PATTERN_RULES) {
    if (rule.regex.test(lowerInput)) {
      confidence += rule.boost
      detectedPatternType = rule.type
      console.log(`[v790_PATTERN] Matched: ${rule.type} (+${rule.boost})`)
    }
  }

  // GPT signals boost
  if (gptSignals) {
    if (gptSignals.readiness_for_change === "high") confidence += 0.15
    if ((gptSignals.intensity_1_10 ?? 0) >= 7) confidence += 0.1
    if (gptSignals.emotional_label === "hopeful" || gptSignals.emotional_label === "relieved") {
      confidence += 0.1
    }
    if (gptSignals.narrative_style === "reflective") {
      confidence += 0.15
    }
    if (gptSignals.emotional_label === "overwhelmed") {
      confidence += 0.1
    }
    if (gptSignals.dominant_pattern === "perfectionism") {
      confidence += 0.15
    }
  }

  // Cap confidence at 1.0
  confidence = Math.min(confidence, 1.0)

  // Determine type and category
  const type = classifyInsightType(userInput, language)
  const category = classifyInsightCategory(userInput, language)

  // v810: Lowered threshold and soft insight concept
  const isInsight = confidence >= 0.20 && type !== null
  const isSoftInsight = confidence >= 0.15 && confidence < 0.20 && type !== null

  console.log(
  `[v0] insight check: "${userInput.slice(0, 50)}..." confidence: ${confidence.toFixed(2)} isInsight: ${isInsight}${isSoftInsight ? " (soft)" : ""}`,
  )

  return { isInsight: isInsight || isSoftInsight, confidence, type: (isInsight || isSoftInsight) ? type : null, category }
}

/**
 * Create an Insight object
 */
export function createInsight(
  userText: string,
  confidence: number,
  insightType: InsightType,
  category: InsightCategory,
  language: "pl" | "en",
): Insight {
  const id = `insight-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const insightLevel = classifyInsightLevel(userText, language)
  const depth = scoreInsightDepth(userText)

  // Generate core insight summary
  const coreInsight = userText.length > 100 ? userText.slice(0, 100) + "..." : userText

  // Generate audio note
  const audioNote = generateInsightNote(insightType, insightLevel, language)

  return {
    id,
    timestamp: Date.now(),
    userText,
    coreInsight,
    summary: coreInsight,
    audioNote,
    confidence,
    insightType,
    insightLevel,
    category,
    depth,
    hasResolution: false,
    quote: "",
  }
}

/**
 * Generate a note for an insight
 */
export function generateInsightNote(type: InsightType, level: InsightLevel, language: "pl" | "en"): string {
  console.log("[AWARENESS_GUARD]", {
    type,
    level,
    language,
    hasValidType: type === "cognitive" || type === "emotional",
    path: "generateInsightNote",
  })

  const notes: Record<InsightType, Record<InsightLevel, Record<"pl" | "en", string>>> = {
    cognitive: {
      awareness: {
        pl: "Widzę, że zaczynasz dostrzegać coś ważnego.",
        en: "I see you're starting to notice something important.",
      },
      pattern_recognition: {
        pl: "Rozpoznajesz wzorzec, który się powtarza.",
        en: "You're recognizing a pattern that repeats.",
      },
      emotional_release: {
        pl: "To zrozumienie przynosi Ci ulgę.",
        en: "This understanding brings you relief.",
      },
      integration: {
        pl: "Integrujesz nową perspektywę ze swoim doświadczeniem.",
        en: "You're integrating a new perspective with your experience.",
      },
    },
    emotional: {
      awareness: {
        pl: "Pozwalasz sobie poczuć to, co się pojawia.",
        en: "You're allowing yourself to feel what's arising.",
      },
      pattern_recognition: {
        pl: "Widzisz, jak te emocje łączą się z Twoją historią.",
        en: "You see how these emotions connect to your history.",
      },
      emotional_release: {
        pl: "Uwalniasz to, co długo trzymałeś w sobie.",
        en: "You're releasing what you've held inside for so long.",
      },
      integration: {
        pl: "Akceptujesz swoje emocje jako część siebie.",
        en: "You're accepting your emotions as part of yourself.",
      },
    },
  }

  const safeType: InsightType = type === "cognitive" || type === "emotional" ? type : "cognitive"
  const safeLevel: InsightLevel = notes[safeType][level] ? level : "awareness"

  return notes[safeType][safeLevel][language]
}

/**
 * Get maturity label for insight level
 */
export function getMaturityLabel(level: InsightLevel, language: "pl" | "en"): string {
  const labels: Record<InsightLevel, Record<"pl" | "en", string>> = {
    awareness: { pl: "Uświadomienie", en: "Awareness" },
    pattern_recognition: { pl: "Rozpoznanie wzorca", en: "Pattern Recognition" },
    emotional_release: { pl: "Uwolnienie emocji", en: "Emotional Release" },
    integration: { pl: "Integracja", en: "Integration" },
  }
  return labels[level][language]
}

/**
 * Generate therapeutic summary from insights using TherapeuticKnowledgeBase
 * Now uses SessionContextMemory for context-aware synthesis
 */
export function generateTherapeuticSummary(insights: Insight[], language: "pl" | "en"): string {
  const { text } = generateTherapeuticSummaryWithMeta(insights, language)
  return text
}

/**
 * Aggregate insights into a summary structure
 * Now integrates with SessionContextMemory and ReflectionTimingPolicy
 */
export function aggregateInsights(insights: Insight[]): AggregatedInsights | null {
  if (insights.length === 0) return null

  // Sort by timestamp
  const sorted = [...insights].sort((a, b) => a.timestamp - b.timestamp)

  // Find most mature insight level
  let maturityLevel: InsightLevel = "awareness"
  for (const insight of sorted) {
    if (INSIGHT_LEVEL_PRIORITY[insight.insightLevel] > INSIGHT_LEVEL_PRIORITY[maturityLevel]) {
      maturityLevel = insight.insightLevel
    }
  }

  // Calculate category distribution
  const categoryDistribution: Record<InsightCategory, number> = {
    cognitive: 0,
    emotional: 0,
    somatic: 0,
  }

  for (const insight of sorted) {
    categoryDistribution[insight.category]++
  }

  // Find dominant category
  let dominantCategory: InsightCategory = "cognitive"
  let maxCount = 0
  for (const [cat, count] of Object.entries(categoryDistribution)) {
    if (count > maxCount) {
      maxCount = count
      dominantCategory = cat as InsightCategory
    }
  }

  const totalDepth = sorted.reduce((sum, i) => sum + i.depth, 0)
  const averageDepth = sorted.length > 0 ? totalDepth / sorted.length : 1

  // Detect causal links and narrative threads
  const causalLinks = detectCausalLinks(sorted)
  const hasCausalChain = causalLinks.length >= 2
  const narrativeThreads = sorted.length >= 3 ? buildNarrativeThreads(sorted) : []
  const hasNarrativeThread = narrativeThreads.some((t) => t.insights.length >= 2)

  // Generate combined summary
  const coreTexts = sorted.slice(0, 3).map((i) => i.coreInsight)
  const combinedSummary = coreTexts.join(" | ")

  // Detect language from first insight
  const languageDetected: "pl" | "en" = sorted[0].userText.match(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/) ? "pl" : "en"

  const reflectionType = ReflectionTimingPolicy.getReflectionType(sorted)

  let therapeuticSummary = ""
  let reflectionTelemetry: ReflectionTelemetry | undefined

  if (ReflectionTimingPolicy.shouldGenerate(sorted, { hasCausalChain, hasNarrativeThread })) {
    const summaryMeta = generateTherapeuticSummaryWithMeta(sorted, languageDetected)
    therapeuticSummary = summaryMeta.text
    reflectionTelemetry = {
      source: summaryMeta.source,
      quoteUsed: summaryMeta.quoteUsed,
      textPreview: summaryMeta.text.slice(0, 140),
      timestamp: Date.now(),
    }
    ReflectionTimingPolicy.markGenerated()
  } else {
    // Use encouragement or hint based on reflection type
    therapeuticSummary = getEncouragementOrHint(reflectionType, languageDetected)
  }

  const result: AggregatedInsights = {
    rootInsight: sorted[0],
    allInsights: sorted,
    totalInsights: sorted.length,
    maturityLevel,
    combinedSummary,
    therapeuticSummary,
    dominantCategory,
    categoryDistribution,
    reflectionType,
    averageDepth,
    causalLinks,
    hasCausalChain,
    narrativeThreads,
    hasNarrativeThread,
    reflectionTelemetry,
  }

  SessionContextMemory.add(result)

  return result
}

function getEncouragementOrHint(
  type: "encouragement" | "hint" | "reflection" | "integration",
  language: "pl" | "en",
): string {
  const messages = {
    encouragement: {
      pl: "Kontynuuj – wsłuchujesz się w siebie.",
      en: "Continue – you're listening to yourself.",
    },
    hint: {
      pl: "Zaczyna się kształtować wzorzec – może warto go pogłębić.",
      en: "A pattern is starting to form – it might be worth exploring deeper.",
    },
    reflection: {
      pl: "", // Will use full summary
      en: "", // Will use full summary
    },
    integration: {
      pl: "", // Will use full summary
      en: "", // Will use full summary
    },
  }
  return messages[type][language]
}

export function getDefaultSummary(language: "pl" | "en"): string {
  const reflections = language === "pl" ? DEFAULT_REFLECTIONS_PL : DEFAULT_REFLECTIONS_EN
  const idx = Math.floor(Math.random() * reflections.length)
  return reflections[idx]
}

export function generateTherapeuticSummaryWithMeta(
  insights: Insight[],
  language: "pl" | "en",
): { text: string; source: "knowledge" | "fallback"; quoteUsed: boolean } {
  if (insights.length === 0) {
    return { text: "", source: "fallback", quoteUsed: false }
  }

  const qualifiedInsights = insights.filter((i) => i.confidence >= 0.5).slice(-5)

  if (qualifiedInsights.length === 0) {
    return { text: getDefaultSummary(language), source: "fallback", quoteUsed: false }
  }

  const matureInsights = qualifiedInsights.filter((i) => scoreInsightMaturity(i.userText) >= 2)

  if (matureInsights.length === 0) {
    return { text: getDefaultSummary(language), source: "fallback", quoteUsed: false }
  }

  // Use knowledge base for analysis
  const { reflection } = analyzeAndGenerateReflection(qualifiedInsights, language)

  if (!reflection) {
    return { text: getDefaultSummary(language), source: "fallback", quoteUsed: false }
  }

  // Check if quote was used (contains quotation marks with user text)
  const quoteUsed =
    reflection.includes("„") ||
    reflection.includes('"') ||
    reflection.includes("mówisz:") ||
    reflection.includes("you say:")

  return { text: reflection, source: "knowledge", quoteUsed }
}

export { SessionContextMemory, ReflectionTimingPolicy } from "./session-memory"

export type ResolutionType = "acceptance" | "action" | "reframe" | "integration"

export interface ResolutionPlan {
  insightRef: string
  type: ResolutionType
  suggestedAction: string
  supportingStatement: string
  followUpQuestion: string
  tone: "calm" | "encouraging" | "grounding"
}

/**
 * Generate a resolution plan based on detected insight
 * Maps insight category and depth to actionable next steps
 * 
 * v957: Now provides soft guidance for depth:1 instead of returning null
 */
export function generateResolution(
  insight: Insight,
  context: { flowMode: "explore" | "deepen" | "integrate"; conflict?: number },
): ResolutionPlan | null {
  // v957: Handle null insight case
  if (!insight) {
    console.log(`[v957] generateResolution: No insight provided — returning null`)
    return null
  }
  
  // v957: For depth < 2, provide soft guidance instead of blocking
  if (insight.depth < 2) {
    console.log(`[v957] generateResolution: Low depth (${insight.depth}) — providing soft guidance plan`)
    return {
      insightRef: insight.id || "soft-guidance",
      type: "reflection",
      suggestedAction: "Zostań z tym, co się pojawia. Nie musi to być od razu jasne.",
      supportingStatement: "To naturalne, że niektóre rzeczy trudno uchwycić słowami.",
      followUpQuestion: "Od czego chciałbyś zacząć? Możemy iść powoli.",
      tone: "calm",
    }
  }

  const resolution: ResolutionPlan = {
    insightRef: insight.id,
    type: "reflection",
    suggestedAction: "",
    supportingStatement: "",
    followUpQuestion: "",
    tone: "calm",
  }

  // Determine resolution type based on insight category and depth
  if (insight.category === "somatic") {
    resolution.type = "action"
    resolution.tone = "grounding"
  } else if (insight.category === "emotional" && insight.depth >= 4) {
    resolution.type = "integration"
    resolution.tone = "encouraging"
  } else if (insight.category === "cognitive" && insight.depth >= 3) {
    resolution.type = "reframe"
    resolution.tone = "calm"
  } else if (context.flowMode === "integrate") {
    resolution.type = "integration"
    resolution.tone = "encouraging"
  } else {
    resolution.type = "acceptance"
    resolution.tone = "calm"
  }

  // Generate content based on insight text and type
  const textLower = insight.userText.toLowerCase()

  // Pattern-specific resolutions
  if (textLower.includes("ważna część mnie") || textLower.includes("important part of me")) {
    resolution.suggestedAction =
      "Wzmocnij to, co daje Ci poczucie znaczenia. Możesz dziś zrobić jedną małą rzecz, która kontynuuje ten wątek."
    resolution.supportingStatement = "To, co zauważyłeś/aś, jest wartościowe."
    resolution.followUpQuestion = "Co byłoby najmniejszym krokiem w tym kierunku?"
  } else if (textLower.includes("wzorzec") || textLower.includes("pattern") || textLower.includes("powtarza")) {
    resolution.suggestedAction =
      "Zauważenie wzorca to pierwszy krok do zmiany. Następnym może być obserwacja, kiedy się pojawia."
    resolution.supportingStatement = "To duża rzecz - zobaczyć coś, co dotąd działało poza świadomością."
    resolution.followUpQuestion = "Kiedy ostatnio zauważyłeś/aś ten wzorzec w działaniu?"
  } else if (insight.category === "emotional") {
    resolution.suggestedAction =
      "Zastanów się, jaka emocja się pojawia, kiedy to zauważasz – i co możesz z nią zrobić w bezpieczny sposób."
    resolution.supportingStatement = "Emocje niosą ważne informacje o Twoich potrzebach."
    resolution.followUpQuestion = "Co ta emocja próbuje Ci powiedzieć?"
  } else if (insight.category === "somatic") {
    resolution.suggestedAction = "Skieruj uwagę na ciało. Co by pomogło mu się teraz odprężyć?"
    resolution.supportingStatement = "Ciało często wie więcej niż umysł."
    resolution.followUpQuestion = "Gdzie w ciele to teraz czujesz?"
  } else if (insight.category === "cognitive") {
    resolution.suggestedAction = "Spróbuj zobaczyć tę myśl z dystansu – jak obserwator, nie jako uczestnik."
    resolution.supportingStatement = "Myśli to nie fakty – to interpretacje, które można zbadać."
    resolution.followUpQuestion = "Gdybyś miał/a spojrzeć na to z boku – co byś zobaczył/a?"
  } else {
    resolution.suggestedAction = "Zrób jedną małą rzecz, która wspiera Twój rozwój w tym kierunku."
    resolution.supportingStatement = "Każdy krok naprzód ma znaczenie."
    resolution.followUpQuestion = "Co byłoby dla Ciebie najbardziej wspierające teraz?"
  }

  // High conflict override
  if (context.conflict && context.conflict > 0.7) {
    resolution.tone = "grounding"
    resolution.supportingStatement = "To dużo naraz. Możemy iść powoli."
  }

  return resolution
}

// --- v631-pre: Adaptive Insight Depth Control ---
export interface InsightAnalysisContext {
  mode?: ConversationMode
  insightDepthTarget?: number
  insightFocus?: InsightFocus
}

export function adjustInsightDepthByMode(context: InsightAnalysisContext): void {
  const mode = context?.mode

  if (mode === "THERAPEUTIC") {
    context.insightDepthTarget ??= 5
    context.insightFocus ??= "emotional_causal"
    return
  }
  if (mode === "ACTION_PLANNING") {
    context.insightDepthTarget ??= 3
    context.insightFocus ??= "behavioral_sequence"
    return
  }
  if (mode === "GENERAL") {
    context.insightDepthTarget ??= 2
    context.insightFocus ??= "informational"
    return
  }
  if (mode === "SYSTEM") {
    context.insightDepthTarget ??= 1
    context.insightFocus ??= "technical"
    return
  }

  // fallback
  context.insightDepthTarget ??= 3
  context.insightFocus ??= "balanced"
}
