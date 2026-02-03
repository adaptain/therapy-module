/**
 * SessionContextMemory + TherapeuticMergeEngine + ReflectionTimingPolicy + FlowState
 * Stores recent insights for context-aware synthesis and controls reflection timing
 */

import type { AggregatedInsights, InsightCategory, Insight } from "./insight"
import { TherapeuticKnowledgeBase } from "./therapeutic-knowledge-base"
import { buildNarrativeThreads } from "./narrative-engine"

// ============================================================================
// ============================================================================

export type FlowMode = "explore" | "deepen" | "integrate"
export type FocusDimension = "emotion" | "body" | "belief"

export interface PendingTopicSuggestion {
  newTopic: string
  bridgeText: string
  choiceQuestion: string
}

export interface FlowState {
  mode: FlowMode
  topic?: string
  lastFocus?: FocusDimension
  turnsOnTopic: number
  lastReflectionGenerated: boolean
  pendingTopicSuggestion?: PendingTopicSuggestion | null
  lastElicitationType?: "open" | "deepening" | "reinforcer" | null
}

export const AdaptiveFlowState = {
  state: {
    mode: "explore" as FlowMode,
    topic: undefined as string | undefined,
    lastFocus: undefined as FocusDimension | undefined,
    turnsOnTopic: 0,
    lastReflectionGenerated: false,
    pendingTopicSuggestion: null as PendingTopicSuggestion | null,
    lastElicitationType: null as "open" | "deepening" | "reinforcer" | null,
  } as FlowState,

  /**
   * Get current flow state
   */
  getState(): FlowState {
    return { ...this.state }
  },

  /**
   * Update flow state after processing a message
   */
  update(params: {
    detectedTopic?: string
    insightDepth?: number
    isInsight?: boolean
    hasCausalChain?: boolean
    reflectionGenerated?: boolean
    categoryDistribution?: Record<InsightCategory, number>
  }) {
    const {
      detectedTopic,
      insightDepth = 0,
      isInsight = false,
      hasCausalChain = false,
      reflectionGenerated = false,
      categoryDistribution,
    } = params

    if (detectedTopic && this.state.topic && detectedTopic !== this.state.topic && this.state.turnsOnTopic >= 2) {
      // Set pending topic suggestion for bridge turn
      const lang = "pl" // default, can be parameterized
      const bridge = buildTopicBridge(this.state.topic, detectedTopic, lang)
      this.state.pendingTopicSuggestion = {
        newTopic: detectedTopic,
        bridgeText: bridge.bridgeText,
        choiceQuestion: bridge.choiceQuestion,
      }
      // Don't update topic yet - wait for user choice
    } else if (detectedTopic) {
      // Normal topic update
      if (this.state.topic === detectedTopic) {
        this.state.turnsOnTopic++
      } else {
        this.state.topic = detectedTopic
        this.state.turnsOnTopic = 1
      }
      // Clear pending suggestion if topic matches
      if (this.state.pendingTopicSuggestion && this.state.pendingTopicSuggestion.newTopic === detectedTopic) {
        this.state.pendingTopicSuggestion = null
      }
    }

    // Track if reflection was generated
    if (reflectionGenerated) {
      this.state.lastReflectionGenerated = true
    }

    this.updateMode(isInsight, insightDepth, hasCausalChain, categoryDistribution, reflectionGenerated)
  },

  /**
   * Update mode based on conditions from spec
   */
  updateMode(
    isInsight: boolean,
    insightDepth: number,
    hasCausalChain: boolean,
    categoryDistribution?: Record<InsightCategory, number>,
    reflectionGenerated?: boolean,
  ) {
    const contextInsights = SessionContextMemory.getContextualInsights()
    const allInsights = SessionContextMemory.getAllInsights()
    const narrativeThreads = allInsights.length >= 2 ? buildNarrativeThreads(allInsights) : []

    // Check for similar topic in memory (2+ elements)
    const hasSimilarTopicCluster = contextInsights.length >= 2
    // Check for narrative thread with 2+ elements
    const hasNarrativeThread = narrativeThreads.some((t) => t.insights.length >= 2)

    // explore -> deepen transition
    if (this.state.mode === "explore") {
      if (hasSimilarTopicCluster || hasNarrativeThread) {
        this.state.mode = "deepen"
      }
    }

    // deepen -> integrate transition
    if (this.state.mode === "deepen") {
      const causalLinks = SessionContextMemory.getCausalChains()
      const deepInsights = allInsights.filter((i) => i.depth >= 3)

      // Check for priority rule match (emotion+body or belief+emotion)
      const hasEmotionBody = categoryDistribution?.emotional && categoryDistribution?.somatic
      const hasBeliefEmotion = categoryDistribution?.cognitive && categoryDistribution?.emotional

      if (causalLinks.length >= 2 || deepInsights.length >= 2 || hasEmotionBody || hasBeliefEmotion) {
        this.state.mode = "integrate"
      }
    }

    // integrate -> deepen transition (after reflection generated)
    if (this.state.mode === "integrate" && reflectionGenerated) {
      this.state.mode = "deepen"
      this.state.lastReflectionGenerated = false
    }
  },

  /**
   * Rotate focus dimension for elicitation questions
   */
  rotateFocus(): FocusDimension {
    const dimensions: FocusDimension[] = ["emotion", "body", "belief"]
    const currentIndex = this.state.lastFocus ? dimensions.indexOf(this.state.lastFocus) : -1
    const nextIndex = (currentIndex + 1) % dimensions.length
    this.state.lastFocus = dimensions[nextIndex]
    return this.state.lastFocus
  },

  /**
   * Accept topic switch (user chose to switch)
   */
  acceptTopicSwitch() {
    if (this.state.pendingTopicSuggestion) {
      this.state.topic = this.state.pendingTopicSuggestion.newTopic
      this.state.turnsOnTopic = 1
      this.state.pendingTopicSuggestion = null
    }
  },

  /**
   * Reject topic switch (user chose to stay)
   */
  rejectTopicSwitch() {
    this.state.pendingTopicSuggestion = null
    this.state.turnsOnTopic++
  },

  /**
   * Set last elicitation type
   */
  setElicitationType(type: "open" | "deepening" | "reinforcer" | null) {
    this.state.lastElicitationType = type
  },

  /**
   * Reset flow state (new session or /reset command)
   */
  reset() {
    this.state = {
      mode: "explore",
      topic: undefined,
      lastFocus: undefined,
      turnsOnTopic: 0,
      lastReflectionGenerated: false,
      pendingTopicSuggestion: null,
      lastElicitationType: null,
    }
  },
}

// ============================================================================
// TOPIC LOCK STATE
// ============================================================================

export interface TopicLockState {
  dominantTheme: string | null
  turnsOnTheme: number
  lastGeneratedNextQuestion: string | null
  topicLockActive: boolean
}

export const TopicLock = {
  state: {
    dominantTheme: null as string | null,
    turnsOnTheme: 0,
    lastGeneratedNextQuestion: null as string | null,
    topicLockActive: false,
  } as TopicLockState,

  /**
   * Get current topic lock state
   */
  getState(): TopicLockState {
    return { ...this.state }
  },

  /**
   * Update topic lock after processing a message
   */
  update(params: { detectedTheme?: string | null; newQuestion?: string | null }) {
    const { detectedTheme, newQuestion } = params

    if (detectedTheme) {
      if (this.state.dominantTheme === detectedTheme) {
        this.state.turnsOnTheme++
      } else {
        // New theme detected
        this.state.dominantTheme = detectedTheme
        this.state.turnsOnTheme = 1
      }
      // Topic lock is active if we've been on the same theme for 1+ turns but < 4
      this.state.topicLockActive = this.state.turnsOnTheme >= 1 && this.state.turnsOnTheme < 4
    }

    if (newQuestion) {
      this.state.lastGeneratedNextQuestion = newQuestion
    }
  },

  /**
   * Check if we should offer topic switch (user introduced new theme)
   */
  shouldOfferTopicSwitch(userText: string, currentTheme: string | null): boolean {
    if (!currentTheme || this.state.turnsOnTheme < 2) return false

    // Simple heuristic: check if user text introduces keywords not related to current theme
    const lowerText = userText.toLowerCase()
    const themeKeywords: Record<string, string[]> = {
      self_worth: ["wartość", "worth", "zasługuję", "deserve"],
      avoidance: ["unikam", "avoid", "uciekam", "escape"],
      perfectionism: ["perfekcja", "perfect", "idealny", "ideal"],
      responsibility: ["odpowiedzialność", "responsibility", "wina", "guilt"],
      control: ["kontrola", "control", "władza", "power"],
      boundaries: ["granice", "boundaries", "odmowa", "refuse"],
      abandonment: ["porzucenie", "abandon", "samotność", "alone"],
    }

    const currentKeywords = themeKeywords[currentTheme] || []
    const hasCurrentTheme = currentKeywords.some((k) => lowerText.includes(k))

    // Check if user introduced a different theme
    for (const [theme, keywords] of Object.entries(themeKeywords)) {
      if (theme !== currentTheme) {
        const hasNewTheme = keywords.some((k) => lowerText.includes(k))
        if (hasNewTheme && !hasCurrentTheme) {
          return true
        }
      }
    }

    return false
  },

  /**
   * Reset topic lock (new session)
   */
  reset() {
    this.state = {
      dominantTheme: null,
      turnsOnTheme: 0,
      lastGeneratedNextQuestion: null,
      topicLockActive: false,
    }
  },
}

// ============================================================================
// ============================================================================

export interface ElicitationQuestion {
  dimension: FocusDimension
  text_pl: string
  text_en: string
}

const ELICITATION_QUESTIONS: Record<FocusDimension, ElicitationQuestion[]> = {
  emotion: [
    {
      dimension: "emotion",
      text_pl: "Jaką emocję czujesz teraz najbardziej?",
      text_en: "What emotion do you feel most right now?",
    },
    {
      dimension: "emotion",
      text_pl: "Gdybyś miał/a nadać tej emocji nazwę – jaką?",
      text_en: "If you were to name this emotion – what would it be?",
    },
  ],
  body: [
    {
      dimension: "body",
      text_pl: "Gdzie w ciele to teraz czujesz?",
      text_en: "Where do you feel this in your body right now?",
    },
    {
      dimension: "body",
      text_pl: "Jak to odczuwasz fizycznie – napięcie, ścisk, ciepło?",
      text_en: "How does it feel physically – tension, tightness, warmth?",
    },
  ],
  belief: [
    {
      dimension: "belief",
      text_pl: "Jaka myśl o sobie pojawia się w tej chwili?",
      text_en: "What thought about yourself comes up right now?",
    },
    {
      dimension: "belief",
      text_pl: "Co mówisz do siebie w takiej chwili?",
      text_en: "What do you tell yourself in moments like this?",
    },
  ],
}

/**
 * Get elicitation question to append to response
 * Only called when insight depth < 3 or isInsight = false
 */
export function getElicitationQuestion(language: "pl" | "en"): string {
  const focusDimension = AdaptiveFlowState.rotateFocus()
  const questions = ELICITATION_QUESTIONS[focusDimension]
  const randomQuestion = questions[Math.floor(Math.random() * questions.length)]
  return language === "pl" ? randomQuestion.text_pl : randomQuestion.text_en
}

// ============================================================================
// ============================================================================

export interface ReinforcerQuestion {
  type: "belief" | "emotion" | "body"
  text_pl: string
  text_en: string
}

const REINFORCER_QUESTIONS: ReinforcerQuestion[] = [
  {
    type: "belief",
    text_pl: "Jaki najmniejszy krok dziś potwierdzi tę nową perspektywę?",
    text_en: "What smallest step today would confirm this new perspective?",
  },
  {
    type: "emotion",
    text_pl: "Co byłoby dla Ciebie najbardziej wspierające w tej emocji teraz?",
    text_en: "What would be most supportive for you in this emotion right now?",
  },
  {
    type: "body",
    text_pl: "Co pomaga Twojemu ciału zejść z napięcia w ciągu 2 minut?",
    text_en: "What helps your body release tension in 2 minutes?",
  },
]

/**
 * Get reinforcer question based on dominant category of reflection
 */
export function getReinforcerQuestion(dominantCategory: InsightCategory, language: "pl" | "en"): string {
  let type: "belief" | "emotion" | "body" = "emotion"
  if (dominantCategory === "cognitive") type = "belief"
  else if (dominantCategory === "somatic") type = "body"
  else type = "emotion"

  const question = REINFORCER_QUESTIONS.find((q) => q.type === type)!
  return language === "pl" ? question.text_pl : question.text_en
}

// ============================================================================
// BRIDGE TEMPLATES FOR TOPIC SWITCHING
// ============================================================================

export const BRIDGE_TEMPLATES = {
  pl: [
    "Widzę, że pojawia się coś nowego. Zanim do tego przejdziemy – czy chcesz jeszcze coś powiedzieć o {current}?",
    "To może łączyć się z wcześniejszym tematem. Możemy przy tym zostać lub wrócić do {current} – co wolisz?",
    "Zostańmy przy tym jeszcze przez chwilę. Chcesz to teraz zgłębić, czy najpierw dokończymy {current}?",
  ],
  en: [
    "I see something new emerging. Before we move on – is there anything else you want to say about {current}?",
    "This might connect to what we discussed earlier. We can stay with this or return to {current} – what do you prefer?",
    "Let's stay with this a moment. Would you like to explore it now, or finish {current} first?",
  ],
}

/**
 * Generate a bridge question when user introduces a new topic
 */
export function getBridgeQuestion(currentTheme: string, language: "pl" | "en"): string {
  const templates = BRIDGE_TEMPLATES[language]
  const template = templates[Math.floor(Math.random() * templates.length)]

  // Get human-readable theme name
  const themeNames: Record<string, { pl: string; en: string }> = {
    self_worth: { pl: "poczuciu własnej wartości", en: "your sense of self-worth" },
    avoidance: { pl: "unikaniu", en: "avoidance" },
    perfectionism: { pl: "perfekcjonizmie", en: "perfectionism" },
    responsibility: { pl: "odpowiedzialności", en: "responsibility" },
    control: { pl: "kontroli", en: "control" },
    boundaries: { pl: "granicach", en: "boundaries" },
    abandonment: { pl: "lęku przed porzuceniem", en: "fear of abandonment" },
    general: { pl: "tym, co przed chwilą", en: "what we were just discussing" },
  }

  const themeName = themeNames[currentTheme]?.[language] || themeNames.general[language]
  return template.replace("{current}", themeName)
}

// ============================================================================
// TOPIC INFERENCE
// ============================================================================

const TOPIC_KEYWORDS: Record<string, string[]> = {
  work: ["praca", "work", "firma", "szef", "boss", "zespół", "team", "projekt", "deadline", "kariera", "career"],
  relationships: [
    "relacja",
    "relationship",
    "partner",
    "mąż",
    "żona",
    "husband",
    "wife",
    "rodzina",
    "family",
    "przyjaciel",
    "friend",
  ],
  health: [
    "zdrowie",
    "health",
    "ciało",
    "body",
    "ból",
    "pain",
    "zmęczenie",
    "fatigue",
    "sen",
    "sleep",
    "napięcie",
    "tension",
  ],
  emotions: [
    "emocja",
    "emotion",
    "czuję",
    "feel",
    "lęk",
    "anxiety",
    "smutek",
    "sadness",
    "złość",
    "anger",
    "stres",
    "stress",
  ],
  self_worth: [
    "wartość",
    "worth",
    "zasługuję",
    "deserve",
    "jestem wystarczający",
    "good enough",
    "samoocena",
    "self-esteem",
  ],
  boundaries: ["granice", "boundaries", "odmowa", "refuse", "nie mogę powiedzieć nie", "can't say no"],
  control: ["kontrola", "control", "muszę", "must", "powinienem", "should", "perfekcja", "perfection"],
}

const TOPIC_MAP_PL = [
  { topic: "praca", match: ["praca", "zawód", "biuro", "kariera", "projekt", "klient", "zarobki"] },
  { topic: "biznes", match: ["firma", "sprzedaż", "biznes", "startup", "inwestor", "produkt", "zespół"] },
  { topic: "relacje", match: ["partner", "partnerka", "związek", "relacja", "rozstanie", "bliskość", "miłość"] },
  { topic: "rodzina", match: ["matka", "ojciec", "rodzice", "brat", "dziecko", "dom"] },
  { topic: "ciało", match: ["napięcie", "ból", "ramiona", "klatka", "żołądek", "kręgosłup"] },
  { topic: "zdrowie", match: ["lekarz", "choroba", "krew", "wyniki", "zdrowie", "badania"] },
  { topic: "sport", match: ["trening", "bieganie", "siłownia", "rower", "aktywny", "ćwiczyć"] },
  { topic: "odżywianie", match: ["dieta", "jedzenie", "kawa", "cukier", "słodycze", "posiłek"] },
  { topic: "sen", match: ["sen", "spałem", "bezsenność", "wieczór", "noc"] },
  { topic: "emocje", match: ["smutek", "złość", "lęk", "niepokój", "żal", "emocje"] },
  { topic: "samopoczucie", match: ["samopoczucie", "czuję się", "nastrój", "motywacja"] },
  { topic: "tożsamość", match: ["kim jestem", "nie wiem czego chcę", "brakuje mi sensu", "nie rozumiem siebie"] },
  { topic: "duchowość", match: ["modlitwa", "wszechświat", "energia", "dusza", "transcendencja"] },
  { topic: "przyszłość", match: ["plany", "przyszłość", "cele", "marzenia", "wizja"] },
  { topic: "przeszłość", match: ["dzieciństwo", "kiedyś", "tamte czasy", "wtedy", "w przeszłości"] },
  { topic: "przeprowadzka", match: ["przeprowadzka", "zmiana miasta", "nowe miejsce", "emigracja"] },
  { topic: "pieniądze", match: ["pieniądze", "finanse", "rachunki", "zarobki", "oszczędności"] },
  { topic: "technologia", match: ["aplikacja", "AI", "telefon", "komputer", "system", "urządzenie"] },
  { topic: "misja", match: ["misja", "powołanie", "po co żyję", "chcę coś zmienić", "chcę pomóc światu"] },
]

/**
 * Infer topic from user text using keyword matching
 * Now uses TOPIC_MAP_PL for Polish and TOPIC_KEYWORDS for English/fallback
 */
export function inferTopicFromText(text: string, lang: "pl" | "en"): string {
  const lowerText = safeToLower(text)
  if (!lowerText) return "general"

  if (lang === "pl") {
    let bestTopic = "general"
    let maxScore = 0

    for (const { topic, match } of TOPIC_MAP_PL) {
      let score = 0
      for (const keyword of match) {
        if (lowerText.includes(keyword.toLowerCase())) {
          score++
        }
      }
      if (score > maxScore) {
        maxScore = score
        bestTopic = topic
      }
    }

    return maxScore > 0 ? bestTopic : "general"
  }

  // English/fallback: use TOPIC_KEYWORDS
  const scores: Record<string, number> = {}

  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    scores[topic] = 0
    for (const keyword of keywords) {
      if (lowerText.includes(keyword.toLowerCase())) {
        scores[topic]++
      }
    }
  }

  // Find topic with highest score
  let maxScore = 0
  let bestTopic = "general"

  for (const [topic, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score
      bestTopic = topic
    }
  }

  return maxScore > 0 ? bestTopic : "general"
}

// ============================================================================
// TOPIC BRIDGE BUILDER
// ============================================================================

export function buildTopicBridge(
  currentTopic: string,
  newTopic: string,
  lang: "pl" | "en",
): { bridgeText: string; choiceQuestion: string } {
  const topicNames: Record<string, { pl: string; en: string }> = {
    work: { pl: "pracy", en: "work" },
    praca: { pl: "pracy", en: "work" },
    biznes: { pl: "biznesie", en: "business" },
    relationships: { pl: "relacjach", en: "relationships" },
    relacje: { pl: "relacjach", en: "relationships" },
    rodzina: { pl: "rodzinie", en: "family" },
    health: { pl: "zdrowiu", en: "health" },
    zdrowie: { pl: "zdrowiu", en: "health" },
    ciało: { pl: "ciele", en: "body" },
    emotions: { pl: "emocjach", en: "emotions" },
    emocje: { pl: "emocjach", en: "emotions" },
    samopoczucie: { pl: "samopoczuciu", en: "wellbeing" },
    self_worth: { pl: "poczuciu własnej wartości", en: "self-worth" },
    tożsamość: { pl: "tożsamości", en: "identity" },
    boundaries: { pl: "granicach", en: "boundaries" },
    control: { pl: "kontroli", en: "control" },
    sen: { pl: "śnie", en: "sleep" },
    odżywianie: { pl: "odżywianiu", en: "nutrition" },
    sport: { pl: "sporcie", en: "sport" },
    duchowość: { pl: "duchowości", en: "spirituality" },
    przyszłość: { pl: "przyszłości", en: "future" },
    przeszłość: { pl: "przeszłości", en: "past" },
    przeprowadzka: { pl: "przeprowadzce", en: "relocation" },
    pieniądze: { pl: "pieniądzach", en: "money" },
    technologia: { pl: "technologii", en: "technology" },
    misja: { pl: "misji życiowej", en: "life mission" },
    general: { pl: "tym, o czym rozmawialiśmy", en: "what we were discussing" },
  }

  const currentName = topicNames[currentTopic]?.[lang] || topicNames.general[lang]
  const newName = topicNames[newTopic]?.[lang] || topicNames.general[lang]

  if (lang === "pl") {
    return {
      bridgeText: `Widzę, że pojawia się coś nowego – dotykasz tematu ${newName}. To może być ważne.`,
      choiceQuestion: `Chcesz teraz zostać przy ${currentName}, czy przejść do ${newName}?`,
    }
  } else {
    return {
      bridgeText: `I see something new emerging – you're touching on ${newName}. This might be important.`,
      choiceQuestion: `Would you like to stay with ${currentName}, or move to ${newName}?`,
    }
  }
}

// ============================================================================
// REFLECTION TIMING POLICY
// ============================================================================

export interface ReadinessDecision {
  allowed: boolean
  reason: string
  conditions: {
    cooldownOk: boolean
    hasIntegration: boolean
    hasDeepInsights: boolean
    hasCausalChainWithMediumDepth: boolean
    hasNarrativeThreadWithMediumDepth: boolean
  }
}

export const ReflectionTimingPolicy = {
  lastReflectionTimestamp: 0,
  cooldownMs: 120000, // 2 minutes
  lastReadinessDecision: null as ReadinessDecision | null,

  /**
   * Determine if a new reflection should be generated
   * Now accepts causal chain and narrative thread info, allows depth >= 2 with chains/threads
   */
  shouldGenerate(insights: Insight[], options?: { hasCausalChain?: boolean; hasNarrativeThread?: boolean }): boolean {
    const now = Date.now()
    const { hasCausalChain = false, hasNarrativeThread = false } = options || {}

    // Check cooldown
    const cooldownOk = now - this.lastReflectionTimestamp >= this.cooldownMs

    // Get recent insights (last 5)
    const recent = insights.slice(-5)

    // Check for integration markers (always generate)
    const hasIntegration = recent.some((i) => i.depth === 5)

    // Check for 2+ deep insights (depth >= 3)
    const deepRecent = recent.filter((i) => i.depth >= 3)
    const hasDeepInsights = deepRecent.length >= 2

    const mediumRecent = recent.filter((i) => i.depth >= 2)
    const hasCausalChainWithMediumDepth = hasCausalChain && mediumRecent.length >= 2
    const hasNarrativeThreadWithMediumDepth = hasNarrativeThread && mediumRecent.length >= 2

    // Build readiness decision for debugging
    this.lastReadinessDecision = {
      allowed: false,
      reason: "",
      conditions: {
        cooldownOk,
        hasIntegration,
        hasDeepInsights,
        hasCausalChainWithMediumDepth,
        hasNarrativeThreadWithMediumDepth,
      },
    }

    // Check cooldown first
    if (!cooldownOk) {
      this.lastReadinessDecision.reason = "cooldown_blocking"
      return false
    }

    // Integration always passes
    if (hasIntegration) {
      this.lastReadinessDecision.allowed = true
      this.lastReadinessDecision.reason = "has_integration_depth_5"
      return true
    }

    // 2+ deep insights (depth >= 3) passes
    if (hasDeepInsights) {
      this.lastReadinessDecision.allowed = true
      this.lastReadinessDecision.reason = "has_2+_deep_insights_depth_3+"
      return true
    }

    if (hasCausalChainWithMediumDepth) {
      this.lastReadinessDecision.allowed = true
      this.lastReadinessDecision.reason = "has_causal_chain_with_2+_medium_insights"
      return true
    }

    if (hasNarrativeThreadWithMediumDepth) {
      this.lastReadinessDecision.allowed = true
      this.lastReadinessDecision.reason = "has_narrative_thread_with_2+_medium_insights"
      return true
    }

    // First insight in session - don't generate full reflection
    if (insights.length === 1) {
      this.lastReadinessDecision.reason = "first_insight_in_session"
      return false
    }

    this.lastReadinessDecision.reason = "insufficient_conditions"
    return false
  },

  getLastReadinessDecision(): ReadinessDecision | null {
    return this.lastReadinessDecision
  },

  /**
   * Mark that a reflection was generated
   */
  markGenerated() {
    this.lastReflectionTimestamp = Date.now()
    AdaptiveFlowState.update({ reflectionGenerated: true })
  },

  /**
   * Get remaining cooldown time
   */
  getCooldownRemaining(): number {
    const elapsed = Date.now() - this.lastReflectionTimestamp
    return Math.max(0, this.cooldownMs - elapsed)
  },

  /**
   * Determine the type of reflection to generate
   */
  getReflectionType(insights: Insight[]): "encouragement" | "hint" | "reflection" | "integration" {
    if (insights.length === 0) return "encouragement"
    if (insights.length === 1) return "encouragement"

    const hasIntegration = insights.some((i) => i.depth === 5)
    if (hasIntegration) return "integration"

    const deepInsights = insights.filter((i) => i.depth >= 3)
    if (deepInsights.length >= 2) return "reflection"

    // Check for pattern formation (2-3 insights in same category)
    const categories = new Set(insights.map((i) => i.category))
    if (insights.length >= 2 && insights.length <= 3 && categories.size === 1) {
      return "hint"
    }

    return "encouragement"
  },

  /**
   * Reset the policy (e.g., for new session)
   */
  reset() {
    this.lastReflectionTimestamp = 0
    this.lastReadinessDecision = null
  },

  isCooldownBlocking(): boolean {
    return Date.now() - this.lastReflectionTimestamp < this.cooldownMs
  },
}

// ============================================================================
// CAUSAL LINK DETECTION
// ============================================================================

export interface CausalLink {
  from: Insight
  to: Insight
  linkType: "causes" | "leads_to" | "triggers" | "resolves"
  confidence: number
}

const CAUSAL_MARKERS_PL = [
  { marker: "dlatego", type: "causes" as const },
  { marker: "więc", type: "leads_to" as const },
  { marker: "bo", type: "causes" as const },
  { marker: "przez to", type: "leads_to" as const },
  { marker: "w efekcie", type: "leads_to" as const },
  { marker: "to powoduje", type: "triggers" as const },
  { marker: "to wywołuje", type: "triggers" as const },
  { marker: "dzięki temu", type: "resolves" as const },
  { marker: "teraz mogę", type: "resolves" as const },
  { marker: "doprowadziła", type: "causes" as const },
  { marker: "doprowadziło", type: "causes" as const },
  { marker: "z powodu", type: "causes" as const },
  { marker: "przez", type: "causes" as const },
  { marker: "skutkiem", type: "leads_to" as const },
  { marker: "co spowodowało", type: "triggers" as const },
  { marker: "to sprawiło", type: "triggers" as const },
]

const CAUSAL_MARKERS_EN = [
  { marker: "therefore", type: "causes" as const },
  { marker: "so", type: "leads_to" as const },
  { marker: "because", type: "causes" as const },
  { marker: "as a result", type: "leads_to" as const },
  { marker: "this causes", type: "triggers" as const },
  { marker: "now i can", type: "resolves" as const },
]

function safeToLower(text: string | undefined | null): string {
  if (!text || typeof text !== "string") return ""
  return text.toLowerCase()
}

export function detectCausalLinks(insights: Insight[]): CausalLink[] {
  const links: CausalLink[] = []

  for (let i = 0; i < insights.length - 1; i++) {
    const current = insights[i]
    const next = insights[i + 1]

    const lowerText = safeToLower(next.userText)
    if (!lowerText) continue

    const language = lowerText.match(/[ąćęłńóśźż]/) ? "pl" : "en"
    const markers = language === "pl" ? CAUSAL_MARKERS_PL : CAUSAL_MARKERS_EN

    for (const { marker, type } of markers) {
      if (lowerText.includes(marker)) {
        links.push({
          from: current,
          to: next,
          linkType: type,
          confidence: 0.7,
        })
        break
      }
    }

    // Check for temporal + semantic proximity
    const timeDiff = next.timestamp - current.timestamp
    if (timeDiff < 60000) {
      // Within 1 minute
      // Same category progression
      if (current.category === next.category && next.depth > current.depth) {
        links.push({
          from: current,
          to: next,
          linkType: "leads_to",
          confidence: 0.5,
        })
      }
      // Cross-category connection (e.g., cognitive -> emotional)
      if (current.category === "cognitive" && next.category === "emotional") {
        links.push({
          from: current,
          to: next,
          linkType: "triggers",
          confidence: 0.6,
        })
      }
      // Emotional -> somatic
      if (current.category === "emotional" && next.category === "somatic") {
        links.push({
          from: current,
          to: next,
          linkType: "triggers",
          confidence: 0.6,
        })
      }
    }
  }

  return links
}

export function hasCausalChain(insights: Insight[]): boolean {
  const links = detectCausalLinks(insights)
  return links.length >= 2
}

// ============================================================================
// SESSION CONTEXT MEMORY
// ============================================================================

export const SessionContextMemory = {
  memory: [] as AggregatedInsights[],
  maxLength: 10,

  add(insight: AggregatedInsights) {
    // Prevent duplicates by checking rootInsight.id
    const exists = this.memory.some((m) => m.rootInsight.id === insight.rootInsight.id)
    if (exists) return

    this.memory.push(insight)
    if (this.memory.length > this.maxLength) {
      this.memory.shift()
    }

    const topics = TherapeuticKnowledgeBase.matchInsight(insight.allInsights.map((i) => i.userText).join(" ")).themes
    if (topics.length > 0) {
      AdaptiveFlowState.update({ detectedTopic: topics[0] })
    }
  },

  getContextualInsights(): AggregatedInsights[] {
    return [...this.memory]
  },

  getAllInsights(): Insight[] {
    return this.memory.flatMap((m) => m.allInsights)
  },

  getCausalChains(): CausalLink[] {
    const allInsights = this.getAllInsights()
    return detectCausalLinks(allInsights)
  },

  getLastN(n: number): AggregatedInsights[] {
    return this.memory.slice(-n)
  },

  reset() {
    this.memory = []
    ReflectionTimingPolicy.reset()
    AdaptiveFlowState.reset()
    TopicLock.reset() // Add TopicLock reset
  },
}

// ============================================================================
// THERAPEUTIC MERGE ENGINE
// ============================================================================

interface MatchResult {
  themes: string[]
  bodyLinks: string[]
  emotions: string[]
}

/**
 * Generate a merged therapeutic reflection from multiple insights
 * Only produces output when there are 2+ different categories or themes
 */
export function generateMergedTherapeuticReflection(
  insights: AggregatedInsights[],
  language: "pl" | "en" = "pl",
): string | null {
  if (!insights || insights.length < 2) return null

  const matchedThemes: string[] = []
  const somaticMarkers: string[] = []
  const emotions: string[] = []
  const categories = new Set<InsightCategory>()

  // Analyze all insights
  insights.forEach((insight) => {
    categories.add(insight.dominantCategory)

    // Match each insight against knowledge base
    const allText = insight.allInsights.map((i) => i.coreInsight || i.userText).join(" ")
    const markers = TherapeuticKnowledgeBase.matchInsight(allText)

    matchedThemes.push(...markers.themes)
    somaticMarkers.push(...markers.bodyLinks)
    emotions.push(...markers.emotions)
  })

  // Only merge if we have enough diversity
  const uniqueThemes = [...new Set(matchedThemes)]
  if (categories.size < 2 && uniqueThemes.length < 2) return null

  const allInsights = insights.flatMap((i) => i.allInsights)
  const causalLinks = detectCausalLinks(allInsights)

  // Find dominant theme
  const dominantTheme = TherapeuticKnowledgeBase.findDominantTheme(matchedThemes)

  const categoryDistribution: Record<InsightCategory, number> = {
    cognitive: 0,
    emotional: 0,
    somatic: 0,
  }
  categories.forEach((c) => categoryDistribution[c]++)
  AdaptiveFlowState.update({
    hasCausalChain: causalLinks.length >= 2,
    categoryDistribution,
  })

  // Synthesize reflection with causal awareness
  return TherapeuticKnowledgeBase.synthesizeReflection(
    {
      theme: dominantTheme,
      categories: Array.from(categories),
      body: [...new Set(somaticMarkers)],
      emotions: [...new Set(emotions)],
      hasCausalChain: causalLinks.length >= 2,
    },
    language,
  )
}

/**
 * Generate context-aware therapeutic summary using session memory
 */
export function generateContextAwareTherapeuticSummary(
  currentInsight: AggregatedInsights,
  language: "pl" | "en" = "pl",
): string {
  // Add current insight to memory
  SessionContextMemory.add(currentInsight)

  // Get all insights from memory
  const contextInsights = SessionContextMemory.getContextualInsights()

  // Try to generate merged reflection from context
  const merged = generateMergedTherapeuticReflection(contextInsights, language)

  if (merged) return merged

  // Fallback to knowledge-based summary for single insight
  return TherapeuticKnowledgeBase.defaultSummary(currentInsight, language)
}

// ============================================================================
// GET DOMINANT THEME FROM SESSION
// ============================================================================

/**
 * Get dominant theme from session insights using narrative threads, causal links, or pattern matching
 */
export function getDominantThemeFromSession(insights: Insight[]): string | null {
  if (!insights || insights.length === 0) return null

  // 1. Try narrative threads first
  if (insights.length >= 2) {
    const threads = buildNarrativeThreads(insights)
    if (threads.length > 0 && threads[0].theme !== "general") {
      return threads[0].theme
    }
  }

  // 2. Try causal links
  const causalLinks = detectCausalLinks(insights)
  if (causalLinks.length >= 2) {
    // Use the theme from the most recent insight in the chain
    const lastLink = causalLinks[causalLinks.length - 1]
    const matched = TherapeuticKnowledgeBase.matchInsight(lastLink.to.userText)
    if (matched.themes.length > 0) {
      return matched.themes[0]
    }
  }

  // 3. Fallback to pattern matching on recent insights
  const recentInsights = insights.slice(-3)
  const allThemes: string[] = []
  for (const insight of recentInsights) {
    const matched = TherapeuticKnowledgeBase.matchInsight(insight.userText)
    allThemes.push(...matched.themes)
  }

  if (allThemes.length > 0) {
    return TherapeuticKnowledgeBase.findDominantTheme(allThemes)
  }

  return null
}

// ============================================================================
// ============================================================================

export interface ReflectionTelemetryReport {
  totalReflections: number
  fallbackCount: number
  knowledgeCount: number
  percentWithUserPhrases: number
  lastReflection: {
    source: "knowledge" | "fallback" | null
    quoteUsed: boolean
    textPreview: string
  } | null
}

export interface DebugSessionReport {
  flowState: FlowState
  lastFiveInsights: AggregatedInsights[]
  hasNarrativeThread: boolean
  narrativeThreadCount: number
  causalChainDetected: boolean
  causalLinkCount: number
  reflectionBlocked: boolean
  reflectionBlockReason: string | null
  cooldownRemaining: number
  readinessDecision: ReadinessDecision | null
  reflectionTelemetry: ReflectionTelemetryReport
  reflectionComputed: boolean
  reflectionComputedReason: string
  topicLockState: TopicLockState
  dominantTheme: string | null
  topicSwitchEvents: Array<{
    turn: number
    from: string
    to: string
    bridgeOffered: boolean
  }>
}

export function generateDebugSessionReport(): DebugSessionReport {
  const allInsights = SessionContextMemory.getAllInsights()
  const narrativeThreads = allInsights.length >= 2 ? buildNarrativeThreads(allInsights) : []
  const causalLinks = SessionContextMemory.getCausalChains()
  const isCooldownBlocking = ReflectionTimingPolicy.isCooldownBlocking()

  let reflectionBlockReason: string | null = null
  if (isCooldownBlocking) {
    reflectionBlockReason = "cooldown"
  } else if (allInsights.filter((i) => i.depth >= 3).length < 2) {
    reflectionBlockReason = "insufficient_depth"
  }

  const aggregatedInsights = SessionContextMemory.getContextualInsights()
  let totalReflections = 0
  let fallbackCount = 0
  let knowledgeCount = 0
  let quotesUsed = 0
  let lastReflection: ReflectionTelemetryReport["lastReflection"] = null

  for (const agg of aggregatedInsights) {
    if (agg.therapeuticSummary && agg.therapeuticSummary.length > 0) {
      totalReflections++

      // Check telemetry if available
      if (agg.reflectionTelemetry) {
        if (agg.reflectionTelemetry.source === "fallback") {
          fallbackCount++
        } else {
          knowledgeCount++
        }
        if (agg.reflectionTelemetry.quoteUsed) {
          quotesUsed++
        }
        // Update last reflection
        lastReflection = {
          source: agg.reflectionTelemetry.source,
          quoteUsed: agg.reflectionTelemetry.quoteUsed,
          textPreview: agg.reflectionTelemetry.textPreview,
        }
      } else {
        // Legacy: infer from text content
        const hasQuote =
          agg.therapeuticSummary.includes("„") ||
          agg.therapeuticSummary.includes('"') ||
          agg.therapeuticSummary.includes("mówisz:") ||
          agg.therapeuticSummary.includes("you say:")

        // Heuristic: if it has a quote or specific patterns, it's likely knowledge-based
        const isKnowledgeBased =
          hasQuote ||
          agg.therapeuticSummary.includes("rozpoznajesz wzorzec") ||
          agg.therapeuticSummary.includes("widzisz połączenie")

        if (isKnowledgeBased) {
          knowledgeCount++
        } else {
          fallbackCount++
        }
        if (hasQuote) {
          quotesUsed++
        }
        lastReflection = {
          source: isKnowledgeBased ? "knowledge" : "fallback",
          quoteUsed: hasQuote,
          textPreview: agg.therapeuticSummary.slice(0, 140),
        }
      }
    }
  }

  const percentWithUserPhrases = totalReflections > 0 ? Math.round((quotesUsed / totalReflections) * 100) : 0

  let reflectionComputed = false
  let reflectionComputedReason = ""

  const readinessDecision = ReflectionTimingPolicy.getLastReadinessDecision()

  if (readinessDecision) {
    if (readinessDecision.allowed) {
      reflectionComputed = totalReflections > 0
      if (reflectionComputed) {
        reflectionComputedReason = `allowed: ${readinessDecision.reason}`
      } else {
        reflectionComputedReason = "allowed but generateTherapeuticSummary not called or returned empty"
      }
    } else {
      reflectionComputed = false
      reflectionComputedReason = `blocked: ${readinessDecision.reason}`
    }
  } else {
    reflectionComputed = totalReflections > 0
    reflectionComputedReason = reflectionComputed ? "no_readiness_check_but_reflections_exist" : "no_readiness_check"
  }

  return {
    flowState: AdaptiveFlowState.getState(),
    lastFiveInsights: SessionContextMemory.getLastN(5),
    hasNarrativeThread: narrativeThreads.some((t) => t.insights.length >= 2),
    narrativeThreadCount: narrativeThreads.length,
    causalChainDetected: causalLinks.length >= 2,
    causalLinkCount: causalLinks.length,
    reflectionBlocked: !!reflectionBlockReason,
    reflectionBlockReason,
    cooldownRemaining: ReflectionTimingPolicy.getCooldownRemaining(),
    readinessDecision,
    reflectionTelemetry: {
      totalReflections,
      fallbackCount,
      knowledgeCount,
      percentWithUserPhrases,
      lastReflection,
    },
    reflectionComputed,
    reflectionComputedReason,
    topicLockState: TopicLock.getState(),
    dominantTheme: getDominantThemeFromSession(allInsights),
    topicSwitchEvents: [],
  }
}

// ============================================================================
// QUESTION HISTORY TRACKER
// ============================================================================

export const QuestionHistoryTracker = {
  history: [] as string[],
  MAX_HISTORY: 20,

  addQuestion(question: string) {
    if (!question || question.trim().length === 0) return
    this.history.push(question.trim().toLowerCase())
    if (this.history.length > this.MAX_HISTORY) {
      this.history.shift()
    }
  },

  wasAlreadyAsked(question: string, threshold = 0.55): boolean {
    if (!question) return false
    const normalized = question.trim().toLowerCase()
    return this.history.some((q) => {
      // Simple similarity: check if one contains the other or high overlap
      if (q === normalized) return true
      if (q.includes(normalized) || normalized.includes(q)) return true
      // Word overlap check
      const qWords = new Set(q.split(/\s+/))
      const nWords = normalized.split(/\s+/)
      const overlap = nWords.filter((w) => qWords.has(w)).length
      const similarity = overlap / Math.max(qWords.size, nWords.length)
      return similarity >= threshold
    })
  },

  reset() {
    this.history = []
  },

  getHistory(): string[] {
    return [...this.history]
  },
}

// ============================================================================
// PERSISTENT CONTINUITY STATE STORAGE
// ============================================================================

const sessionContinuity: Map<string, boolean> = new Map()

/**
 * Update continuity state for a session
 * When true, OS Core maintains relational flow and prevents premature closing
 */
export function updateContinuityState(sessionId: string, state: boolean): void {
  sessionContinuity.set(sessionId, state)
  console.log(`[CONTINUITY] session=${sessionId} updated=${state}`)
}

/**
 * Get continuity state for a session
 * Returns false by default (normal therapeutic mode)
 */
export function getContinuityState(sessionId: string): boolean {
  return sessionContinuity.get(sessionId) ?? false
}

/**
 * Clear continuity state for a session (on reset)
 */
export function clearContinuityState(sessionId: string): void {
  sessionContinuity.delete(sessionId)
}
