// Guided Session Orchestrator for adaptive 3-10 question therapy sessions
import type { GptSignals, AnchorQuestion, ChoiceFork, ConsentGate, NarrativeMirror, OrchestratorOutput } from "./types"
import {
  selectIntervention,
  buildInterventionInstruction,
  recordInterventionUsed,
  markInterventionRejected,
  detectRejectionKeywords,
  createInterventionMemory,
  type InterventionMemory,
  type Intervention,
} from "./interventions"
import type { UserProfile } from "./types"

// Question template structure
export interface QuestionTemplate {
  id: string
  stage: OrchestratorStage
  text: string
  tags: QuestionTag[]
}

export type QuestionTag = "emotion" | "body" | "context" | "meaning" | "action" | "need" | "value" | "reflection"

export type OrchestratorStage = "opening" | "mapping" | "context" | "need" | "intervention" | "integration" | "closure"

export interface OrchestratorState {
  currentStage: OrchestratorStage
  questionsAsked: number
  maxQuestions: number
  usedQuestionIds: string[]
  lastQuestionTag: QuestionTag | null
  usedTags: QuestionTag[]
  stopRequested: boolean
  dysregulatedCount: number
  interventionMemory: InterventionMemory
  lastSelectedIntervention: Intervention | null
  previousIntensity: number | null
  clarityConfirmed: boolean
  deepProbeUsedThisStage: boolean
  turnsSinceMirror: number
  userPhrases: string[] // Store user phrases for mirroring
  anchorQuestionsAsked: string[] // Track which anchors have been asked
  pendingConsentGate: ConsentGate | null
  consentGranted: boolean
  lastChoiceFork: ChoiceFork | null
  stallTimerActive: boolean
  skippedCurrentStep: boolean
}

const ANCHOR_QUESTIONS: AnchorQuestion[] = [
  // Opening anchors (always ask)
  {
    id: "anchor_intensity",
    type: "opening",
    text_pl: "W skali 1–10: jak intensywny jest teraz ten stan?",
    text_en: "On a scale of 1–10: how intense is this state right now?",
    required: true,
  },
  {
    id: "anchor_need",
    type: "opening",
    text_pl: "Jednym zdaniem: czego najbardziej potrzebujesz w tej chwili?",
    text_en: "In one sentence: what do you need most right now?",
    required: true,
  },
  // Mapping anchor
  {
    id: "anchor_body",
    type: "mapping",
    text_pl: "Gdzie w ciele czujesz to najmocniej (klatka/brzuch/gardło/głowa/inne)?",
    text_en: "Where in your body do you feel this most strongly (chest/stomach/throat/head/other)?",
    required: true,
  },
  // Closure anchors (always ask)
  {
    id: "anchor_closure_intensity",
    type: "closure",
    text_pl: "W skali 1–10: jak jest teraz?",
    text_en: "On a scale of 1–10: how is it now?",
    required: true,
  },
  {
    id: "anchor_closure_step",
    type: "closure",
    text_pl: "Jeden najmniejszy krok na dziś (10–20 min): co wybierasz?",
    text_en: "One smallest step for today (10–20 min): what do you choose?",
    required: true,
  },
]

const CHOICE_FORK: ChoiceFork = {
  active: true,
  options: [
    {
      id: "body",
      text_pl: "Idziemy w ciało (60s)",
      text_en: "Let's go into the body (60s)",
    },
    {
      id: "concrete",
      text_pl: "Idziemy w konkret (wydarzenie / decyzja)",
      text_en: "Let's go into specifics (event / decision)",
    },
  ],
}

const CONSENT_GATE_TEMPLATE: ConsentGate = {
  pending: true,
  topic: null,
  question_pl: "Czy mogę zadać pytanie bardziej osobiste, które może poruszyć emocje? (tak/nie)",
  question_en: "May I ask a more personal question that might stir emotions? (yes/no)",
}

// Deep/personal topics that require consent
const DEEP_TOPICS = ["trauma", "grief", "shame", "sexuality", "family", "abuse", "loss", "relationship", "death"]

// "I don't know" responses that trigger choice fork
const STUCK_RESPONSES_PL = [
  "nie wiem",
  "trudno",
  "nie umiem",
  "nie mam pojęcia",
  "ciężko powiedzieć",
  "nie jestem pewien",
]
const STUCK_RESPONSES_EN = ["i don't know", "hard to say", "not sure", "no idea", "difficult", "can't say"]

// Skip/rejection keywords
const SKIP_KEYWORDS = ["skip", "pomiń", "nie to", "nie chcę", "bez oddechu", "już to było", "następne", "next"]

// ... existing code for QUESTION_TEMPLATES, MICRO_INSTRUCTIONS ...

// 25 Question templates in Polish, split across stages
const QUESTION_TEMPLATES: QuestionTemplate[] = [
  // OPENING (1-2 questions)
  {
    id: "open_1",
    stage: "opening",
    text: "Jak się teraz czujesz? Co najbardziej zajmuje Twoje myśli?",
    tags: ["emotion", "reflection"],
  },
  {
    id: "open_2",
    stage: "opening",
    text: "Czy jest coś konkretnego, o czym chciałbyś dzisiaj porozmawiać?",
    tags: ["context", "need"],
  },
  {
    id: "open_3",
    stage: "opening",
    text: "Co Cię tu dziś sprowadziło? Jak mogę Ci pomóc?",
    tags: ["need", "context"],
  },

  // MAPPING (emotion + intensity + body cue)
  {
    id: "map_1",
    stage: "mapping",
    text: "Gdzie w ciele najbardziej czujesz to, o czym mówisz?",
    tags: ["body"],
  },
  {
    id: "map_2",
    stage: "mapping",
    text: "Jak intensywne jest to uczucie w skali od 1 do 10?",
    tags: ["emotion"],
  },
  {
    id: "map_3",
    stage: "mapping",
    text: "Gdybyś miał nadać temu uczuciu kolor lub kształt, jaki by to był?",
    tags: ["emotion", "body"],
  },
  {
    id: "map_4",
    stage: "mapping",
    text: "Co dzieje się z Twoim oddechem, gdy o tym myślisz?",
    tags: ["body"],
  },
  {
    id: "map_5",
    stage: "mapping",
    text: "Czy to uczucie jest bardziej w klatce piersiowej, brzuchu, czy może gdzie indziej?",
    tags: ["body"],
  },

  // CONTEXT (what triggered + what maintains)
  {
    id: "ctx_1",
    stage: "context",
    text: "Co wydarzyło się tuż przed tym, jak to poczułeś?",
    tags: ["context"],
  },
  {
    id: "ctx_2",
    stage: "context",
    text: "Czy są sytuacje, w których to uczucie się nasila?",
    tags: ["context"],
  },
  {
    id: "ctx_3",
    stage: "context",
    text: "Co zwykle robisz, gdy to czujesz?",
    tags: ["action", "context"],
  },
  {
    id: "ctx_4",
    stage: "context",
    text: "Czy to uczucie jest Ci znajome z innych momentów życia?",
    tags: ["context", "meaning"],
  },
  {
    id: "ctx_5",
    stage: "context",
    text: "Kto lub co ma wpływ na to, jak się czujesz w tej sytuacji?",
    tags: ["context"],
  },

  // NEED (what is the need/value underneath)
  {
    id: "need_1",
    stage: "need",
    text: "Czego najbardziej potrzebujesz teraz?",
    tags: ["need"],
  },
  {
    id: "need_2",
    stage: "need",
    text: "Co by się zmieniło, gdybyś dostał to, czego potrzebujesz?",
    tags: ["need", "value"],
  },
  {
    id: "need_3",
    stage: "need",
    text: "Co jest dla Ciebie najważniejsze w tej sytuacji?",
    tags: ["value"],
  },
  {
    id: "need_4",
    stage: "need",
    text: "Jaka część Ciebie najbardziej potrzebuje teraz uwagi?",
    tags: ["need", "meaning"],
  },
  {
    id: "need_5",
    stage: "need",
    text: "Gdyby to uczucie mogło mówić, co by powiedziało?",
    tags: ["meaning", "need"],
  },

  // INTERVENTION (choose 1 micro intervention)
  {
    id: "int_1",
    stage: "intervention",
    text: "Czy chciałbyś spróbować krótkiego ćwiczenia, które może pomóc?",
    tags: ["action"],
  },
  {
    id: "int_2",
    stage: "intervention",
    text: "Co mogłoby teraz dać Ci choć trochę ulgi?",
    tags: ["action", "need"],
  },
  {
    id: "int_3",
    stage: "intervention",
    text: "Czy jest coś małego, co mógłbyś zrobić dla siebie w tej chwili?",
    tags: ["action"],
  },

  // INTEGRATION (reflect insight + decide next step)
  {
    id: "intg_1",
    stage: "integration",
    text: "Co z tej rozmowy najbardziej zostanie z Tobą?",
    tags: ["reflection", "meaning"],
  },
  {
    id: "intg_2",
    stage: "integration",
    text: "Jak się teraz czujesz w porównaniu do początku naszej rozmowy?",
    tags: ["reflection", "emotion"],
  },
  {
    id: "intg_3",
    stage: "integration",
    text: "Co chciałbyś zapamiętać z tego, czego się dziś dowiedziałeś?",
    tags: ["meaning", "reflection"],
  },

  // CLOSURE (end state rating + summary)
  {
    id: "close_1",
    stage: "closure",
    text: "Jak oceniasz swój stan teraz, w skali 1-10?",
    tags: ["emotion", "reflection"],
  },
  {
    id: "close_2",
    stage: "closure",
    text: "Czy jest coś, czego potrzebujesz, zanim zakończymy?",
    tags: ["need"],
  },
]

// Micro-instructions for dysregulated states (10-20 seconds)
const MICRO_INSTRUCTIONS: string[] = [
  "Weź jeden głęboki oddech - wdech przez nos, wydech przez usta.",
  "Poczuj stopy na podłodze. Gdzie je czujesz?",
  "Połóż dłoń na klatce piersiowej i poczuj jej ruch.",
  "Rozejrzyj się i znajdź trzy rzeczy w kolorze niebieskim.",
  "Powoli rozluźnij ramiona - pozwól im opaść.",
  "Zatrzymaj się na chwilę. Nie musisz nic robić.",
]

function extractUserPhrases(message: string): string[] {
  // Split into sentences and filter meaningful ones
  const sentences = message.split(/[.!?]+/).filter((s) => s.trim().length > 10)
  // Also extract quoted or emphasized phrases
  const quotes = message.match(/"[^"]+"|'[^']+'/g) || []
  // Get emotional expressions
  const emotionalPhrases =
    message.match(
      /czuję\s+\w+|jestem\s+\w+|mam\s+\w+|boli\s+mnie|martwię\s+się|boję\s+się|I feel\s+\w+|I am\s+\w+/gi,
    ) || []

  return [...sentences.slice(0, 2), ...quotes, ...emotionalPhrases].filter(Boolean).slice(0, 3)
}

function buildNarrativeMirror(userPhrases: string[], signals: GptSignals, lang: "pl" | "en"): NarrativeMirror | null {
  if (userPhrases.length === 0) return null

  const userPhrase = userPhrases[userPhrases.length - 1] || ""

  const underlayerMap: Record<string, { pl: string; en: string }> = {
    anxious: { pl: "potrzeba bezpieczeństwa", en: "a need for safety" },
    sad: { pl: "tęsknota lub strata", en: "longing or loss" },
    angry: { pl: "zraniona granica", en: "a boundary that was crossed" },
    overwhelmed: { pl: "potrzeba przestrzeni", en: "a need for space" },
    numb: { pl: "ochrona przed bólem", en: "protection from pain" },
    hopeful: { pl: "pragnienie zmiany", en: "a desire for change" },
    calm: { pl: "wewnętrzny spokój", en: "inner peace" },
    mixed: { pl: "sprzeczne potrzeby", en: "conflicting needs" },
  }

  const underlayer = underlayerMap[signals.emotional_label] || underlayerMap.mixed

  if (lang === "pl") {
    return {
      mirror_sentence: `Słyszę: "${userPhrase.trim()}".`,
      underlayer_hypothesis: `Pod spodem może być ${underlayer.pl}. Czy to trafne?`,
      user_phrase_quoted: userPhrase.trim(),
    }
  } else {
    return {
      mirror_sentence: `I hear: "${userPhrase.trim()}".`,
      underlayer_hypothesis: `Underneath there might be ${underlayer.en}. Does that resonate?`,
      user_phrase_quoted: userPhrase.trim(),
    }
  }
}

function isUserStuck(message: string): boolean {
  const lower = message.toLowerCase().trim()
  return [...STUCK_RESPONSES_PL, ...STUCK_RESPONSES_EN].some((r) => lower.includes(r))
}

function wantsToSkip(message: string): boolean {
  const lower = message.toLowerCase().trim()
  return SKIP_KEYWORDS.some((k) => lower.includes(k))
}

function requiresConsent(message: string, nextQuestion: string | null): boolean {
  const combined = `${message} ${nextQuestion || ""}`.toLowerCase()
  return DEEP_TOPICS.some((topic) => combined.includes(topic))
}

function checkConsentResponse(message: string): "yes" | "no" | "unclear" {
  const lower = message.toLowerCase().trim()
  if (lower.includes("tak") || lower.includes("yes") || lower.includes("ok") || lower.includes("dobrze")) {
    return "yes"
  }
  if (lower.includes("nie") || lower.includes("no") || lower.includes("wolę nie") || lower.includes("skip")) {
    return "no"
  }
  return "unclear"
}

function getNextAnchor(state: OrchestratorState, stage: OrchestratorStage, lang: "pl" | "en"): AnchorQuestion | null {
  const stageToAnchorType: Record<OrchestratorStage, AnchorQuestion["type"] | null> = {
    opening: "opening",
    mapping: "mapping",
    context: null,
    need: null,
    intervention: null,
    integration: null,
    closure: "closure",
  }

  const anchorType = stageToAnchorType[stage]
  if (!anchorType) return null

  const anchors = ANCHOR_QUESTIONS.filter((a) => a.type === anchorType && !state.anchorQuestionsAsked.includes(a.id))

  return anchors[0] || null
}

export function createOrchestratorState(signals: GptSignals): OrchestratorState {
  let maxQuestions = 7

  const intensity = signals.intensity_1_10
  const isDisregulated = signals.nervous_system === "dysregulated"
  const isStable = signals.stability === "stable"
  const readiness = signals.readiness_for_change

  if (intensity >= 8 || isDisregulated) {
    maxQuestions = 5
  } else if (isStable && readiness === "high") {
    maxQuestions = 7
  } else if (readiness === "low" || signals.dominant_pattern === "avoidance") {
    maxQuestions = 6
  } else {
    maxQuestions = 8
  }

  return {
    currentStage: "opening",
    questionsAsked: 0,
    maxQuestions,
    usedQuestionIds: [],
    lastQuestionTag: null,
    usedTags: [],
    stopRequested: false,
    dysregulatedCount: 0,
    interventionMemory: createInterventionMemory(),
    lastSelectedIntervention: null,
    previousIntensity: signals.intensity_1_10,
    clarityConfirmed: false,
    deepProbeUsedThisStage: false,
    turnsSinceMirror: 0,
    userPhrases: [],
    anchorQuestionsAsked: [],
    pendingConsentGate: null,
    consentGranted: false,
    lastChoiceFork: null,
    stallTimerActive: false,
    skippedCurrentStep: false,
  }
}

export function checkStopRequest(userMessage: string): boolean {
  const stopWords = ["stop", "koniec", "zakończ", "wystarczy", "dość", "end", "enough"]
  const lowerMessage = userMessage.toLowerCase().trim()
  return stopWords.some((word) => lowerMessage === word || lowerMessage.startsWith(word + " "))
}

function getAvailableQuestions(state: OrchestratorState, targetStage: OrchestratorStage): QuestionTemplate[] {
  return QUESTION_TEMPLATES.filter((q) => {
    if (q.stage !== targetStage) return false
    if (state.usedQuestionIds.includes(q.id)) return false
    return true
  })
}

function selectQuestion(state: OrchestratorState, targetStage: OrchestratorStage): QuestionTemplate | null {
  const available = getAvailableQuestions(state, targetStage)
  if (available.length === 0) return null

  const prioritized = available.sort((a, b) => {
    const aHasLastTag = state.lastQuestionTag && a.tags.includes(state.lastQuestionTag) ? 1 : 0
    const bHasLastTag = state.lastQuestionTag && b.tags.includes(state.lastQuestionTag) ? 1 : 0
    return aHasLastTag - bHasLastTag
  })

  return prioritized[0]
}

function getNextStage(
  currentStage: OrchestratorStage,
  questionsAsked: number,
  maxQuestions: number,
  signals: GptSignals,
  hasInsight: boolean,
  state: OrchestratorState,
): OrchestratorStage {
  if (signals.nervous_system === "dysregulated" && currentStage !== "closure") {
    if (currentStage === "opening") return "mapping"
    return "mapping"
  }

  const intensityDrop = state.previousIntensity !== null ? state.previousIntensity - signals.intensity_1_10 : 0
  const isSolved =
    intensityDrop >= 2 &&
    signals.stability === "stable" &&
    currentStage !== "opening" &&
    currentStage !== "mapping" &&
    questionsAsked >= 3

  if (isSolved) {
    if (currentStage !== "integration" && currentStage !== "closure") {
      return "integration"
    }
  }

  const stageOrder: OrchestratorStage[] = [
    "opening",
    "mapping",
    "context",
    "need",
    "intervention",
    "integration",
    "closure",
  ]

  const currentIndex = stageOrder.indexOf(currentStage)
  const remainingQuestions = maxQuestions - questionsAsked

  if (remainingQuestions <= 2 && currentStage !== "closure" && currentStage !== "integration") {
    return "integration"
  }
  if (remainingQuestions <= 1) {
    return "closure"
  }

  if (hasInsight && currentIndex < stageOrder.indexOf("integration")) {
    return "integration"
  }

  if (currentIndex < stageOrder.length - 1) {
    return stageOrder[currentIndex + 1]
  }

  return currentStage
}

function buildClosureInstruction(
  state: OrchestratorState,
  signals: GptSignals,
  forced: boolean,
  lang: "pl" | "en",
): string {
  if (lang === "pl") {
    return forced
      ? `[ZAMKNIĘCIE SESJI - WYMUSZONE]
Użytkownik poprosił o zakończenie. Zamknij sesję ciepło i krótko:
1. Doceń udział w sesji
2. Zapytaj o końcowy poziom intensywności (1-10)
3. Zaproponuj jeden mały krok na dziś (10-20 min)
Nie analizuj, nie doradzaj. Maksymalnie 3 zdania.`
      : `[ZAMKNIĘCIE SESJI - NATURALNE]
Sesja dobiega końca. Zamknij ją z troską:
1. Krótko podsumuj kluczowy wątek
2. Zapytaj o obecny poziom intensywności (1-10)
3. Zaproponuj jeden konkretny, mały krok na dziś
Maksymalnie 4 zdania. Bądź konkretny, nie ogólnikowy.`
  } else {
    return forced
      ? `[SESSION CLOSURE - FORCED]
User requested to end. Close warmly and briefly:
1. Appreciate their participation
2. Ask for final intensity level (1-10)
3. Suggest one small step for today (10-20 min)
Don't analyze or advise. Maximum 3 sentences.`
      : `[SESSION CLOSURE - NATURAL]
Session is ending. Close with care:
1. Briefly summarize the key thread
2. Ask about current intensity level (1-10)
3. Suggest one specific, small step for today
Maximum 4 sentences. Be specific, not generic.`
  }
}

function buildAssistantInstruction(
  stage: OrchestratorStage,
  selectedQuestion: QuestionTemplate | null,
  microInstruction: string | null,
  signals: GptSignals,
  shouldEnd: boolean,
  questionNumber: number,
  maxQuestions: number,
  interventionInstruction: string | null,
  lang: "pl" | "en",
  style: "short" | "deep",
  canUseDeepProbe: boolean,
  anchor: AnchorQuestion | null,
  mirror: NarrativeMirror | null,
  fork: ChoiceFork | null,
  consent: ConsentGate | null,
): string {
  const parts: string[] = []

  if (lang === "pl") {
    parts.push(`[ETAP: ${stage.toUpperCase()}] Pytanie ${questionNumber}/${maxQuestions}`)

    if (mirror) {
      parts.push(`
[LUSTRO NARRACYJNE - WYMAGANE]
Rozpocznij odpowiedź od odzwierciedlenia słów użytkownika.
Do NOT quote the user's exact words unless they contain emotionally intense content.
Use natural, warm language like:
- "Rozumiem, to może być trudne."
- "I understand, this can be difficult."
Then continue with insight: "${mirror.underlayer_hypothesis}"`)
    }

    if (consent?.pending) {
      parts.push(`
[BRAMA ZGODY - WYMAGANE]
Przed głębszym pytaniem MUSISZ zapytać:
"${consent.question_pl}"
Czekaj na odpowiedź. Jeśli "nie", przejdź do bezpieczniejszego tematu.`)
    }

    if (fork?.active) {
      parts.push(`
[ROZWIDLENIE WYBORU]
Użytkownik utknął. Zaproponuj dokładnie 2 opcje:
A: "${fork.options[0].text_pl}"
B: "${fork.options[1].text_pl}"
Bez dodatkowych wyjaśnień. Czekaj na wybór.`)
    }

    if (anchor) {
      parts.push(`
[PYTANIE KOTWICZĄCE - WYMAGANE]
Zadaj to pytanie: "${anchor.text_pl}"
To pytanie jest obowiązkowe i liczy się do limitu.`)
    } else if (selectedQuestion) {
      parts.push(`
[SUGEROWANE PYTANIE]
"${selectedQuestion.text}"
Możesz je zmodyfikować, ale zachowaj intencję.`)
    }

    if (microInstruction) {
      parts.push(`
[MIKRO-INSTRUKCJA REGULACJI]
Najpierw powiedz: "${microInstruction}"
Potem zadaj pytanie.`)
    }

    if (style === "short") {
      parts.push("\n[STYL] Krótki - max 2-3 zdania + 1 pytanie.")
    }

    parts.push(`
[ZASADY]
- Dokładnie JEDNO pytanie na turę
- NIGDY nie używaj generycznych fraz jak "to normalne"
- Odwołuj się do konkretnych słów użytkownika
- Bądź bezpośredni i ciepły`)
  } else {
    parts.push(`[STAGE: ${stage.toUpperCase()}] Question ${questionNumber}/${maxQuestions}`)

    if (mirror) {
      parts.push(`
[EMPATHIC RESPONSE - REQUIRED]
Start with an empathic acknowledgment of what the user is experiencing.
Do NOT quote the user's exact words unless they contain emotionally intense content.
Use natural, warm language like:
- "Rozumiem, to może być trudne." (PL)
- "I understand, this can be difficult." (EN)
Then continue with insight: "${mirror.underlayer_hypothesis}"`)
    }

    if (consent?.pending) {
      parts.push(`
[CONSENT GATE - REQUIRED]
Before deeper probing you MUST ask:
"${consent.question_en}"
Wait for response. If "no", pivot to safer topic.`)
    }

    if (fork?.active) {
      parts.push(`
[CHOICE FORK]
User is stuck. Offer exactly 2 options:
A: "${fork.options[0].text_en}"
B: "${fork.options[1].text_en}"
No extra explanations. Wait for choice.`)
    }

    if (anchor) {
      parts.push(`
[ANCHOR QUESTION - REQUIRED]
Ask this question: "${anchor.text_en}"
This is mandatory and counts toward the limit.`)
    } else if (selectedQuestion) {
      parts.push(`
[SUGGESTED QUESTION]
"${selectedQuestion.text}"
You may adapt it but keep the intent.`)
    }

    if (microInstruction) {
      parts.push(`
[MICRO-REGULATION]
First say: "${microInstruction}"
Then ask the question.`)
    }

    if (style === "short") {
      parts.push("\n[STYLE] Short - max 2-3 sentences + 1 question.")
    }

    parts.push(`
[RULES]
- Exactly ONE question per turn
- NEVER use generic phrases like "that's normal"
- Reference user's specific words
- Be direct and warm`)
  }

  if (interventionInstruction) {
    parts.push(`\n${interventionInstruction}`)
  }

  return parts.join("\n")
}

export function processOrchestratorTurn(
  state: OrchestratorState,
  userMessage: string,
  signals: GptSignals,
  insightDetected: boolean,
  userProfile?: UserProfile,
  lang: "pl" | "en" = "pl",
): { newState: OrchestratorState; output: OrchestratorOutput } {
  // Check for stop request
  if (checkStopRequest(userMessage)) {
    return {
      newState: { ...state, stopRequested: true, currentStage: "closure" },
      output: {
        nextStage: "closure",
        shouldEnd: true,
        nextAssistantInstruction: buildClosureInstruction(state, signals, true, lang),
        selectedQuestion: null,
        microInstruction: null,
        selectedIntervention: null,
        interventionInstruction: null,
        anchorQuestion: null,
        choiceFork: null,
        consentGate: null,
        narrativeMirror: null,
        next_question: lang === "pl" ? "W skali 1–10: jak jest teraz?" : "On a scale of 1–10: how is it now?",
        mirror_used: false,
        consent_required: false,
        fork_offered: false,
      },
    }
  }

  if (state.pendingConsentGate) {
    const consentResponse = checkConsentResponse(userMessage)
    if (consentResponse === "yes") {
      // Consent granted, continue with deeper probing
      state = { ...state, pendingConsentGate: null, consentGranted: true }
    } else if (consentResponse === "no") {
      // Consent denied, pivot to safer topic
      state = { ...state, pendingConsentGate: null, consentGranted: false, currentStage: "context" }
    }
    // If unclear, ask again or move on
  }

  const newPhrases = extractUserPhrases(userMessage)
  const updatedUserPhrases = [...state.userPhrases, ...newPhrases].slice(-5)

  const userStuck = isUserStuck(userMessage)
  const userSkip = wantsToSkip(userMessage)

  // Track clarity confirmation
  const clarityKeywords = [
    "rozumiem",
    "jasne",
    "widzę",
    "teraz wiem",
    "to ma sens",
    "understand",
    "clear",
    "makes sense",
    "i see",
  ]
  const clarityConfirmed = clarityKeywords.some((kw) => userMessage.toLowerCase().includes(kw))

  // Check for rejection of last intervention
  let updatedMemory = state.interventionMemory
  const rejection = detectRejectionKeywords(userMessage)
  if (rejection.rejected && state.lastSelectedIntervention) {
    updatedMemory = markInterventionRejected(updatedMemory, state.lastSelectedIntervention.id)
  }

  // Track dysregulation
  const newDysregulatedCount = signals.nervous_system === "dysregulated" ? state.dysregulatedCount + 1 : 0

  // Determine next stage
  const nextStage = getNextStage(
    state.currentStage,
    state.questionsAsked,
    state.maxQuestions,
    signals,
    insightDetected,
    state,
  )

  let activeFork: ChoiceFork | null = null
  if (userSkip || userStuck) {
    activeFork = { ...CHOICE_FORK, active: true }
  }

  const deepProbeUsedThisStage = nextStage !== state.currentStage ? false : state.deepProbeUsedThisStage

  // Check if session should end
  const shouldEnd =
    state.questionsAsked >= state.maxQuestions ||
    nextStage === "closure" ||
    (state.currentStage === "closure" && state.questionsAsked > 0) ||
    (clarityConfirmed && state.currentStage === "integration")

  const anchor = getNextAnchor(state, nextStage, lang)

  // Select next question (if not ending and not intervention stage and no anchor)
  const selectedQuestion = shouldEnd || nextStage === "intervention" || anchor ? null : selectQuestion(state, nextStage)

  // Generate micro-instruction if dysregulated
  const microInstruction =
    signals.nervous_system === "dysregulated" && newDysregulatedCount <= 2
      ? MICRO_INSTRUCTIONS[Math.floor(Math.random() * MICRO_INSTRUCTIONS.length)]
      : null

  const turnsSinceMirror = state.turnsSinceMirror + 1
  let narrativeMirror: NarrativeMirror | null = null
  let mirrorUsed = false
  if (turnsSinceMirror >= 2 && updatedUserPhrases.length > 0 && !shouldEnd && !activeFork) {
    narrativeMirror = buildNarrativeMirror(updatedUserPhrases, signals, lang)
    mirrorUsed = true
  }

  let consentGate: ConsentGate | null = null
  const nextQuestionText = anchor?.text_pl || anchor?.text_en || selectedQuestion?.text || ""
  if (requiresConsent(userMessage, nextQuestionText) && !state.consentGranted) {
    consentGate = { ...CONSENT_GATE_TEMPLATE, pending: true, topic: "deep" }
  }

  // Select intervention if in intervention stage
  let selectedIntervention: Intervention | null = null
  let interventionInstruction: string | null = null

  if (nextStage === "intervention" && !shouldEnd) {
    const profile = userProfile || {
      userId: "default",
      preferredLang: "pl" as const,
      style: "short" as const,
      avoidTechniques: [],
      effectiveInterventions: [],
      recurringThemes: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    const result = selectIntervention(signals, updatedMemory, profile)
    if (result.intervention) {
      selectedIntervention = result.intervention
      interventionInstruction = buildInterventionInstruction(result.intervention)
      updatedMemory = recordInterventionUsed(updatedMemory, result.intervention.id)
    }
  }

  const userStyle = userProfile?.style || "short"

  const nextAssistantInstruction = shouldEnd
    ? buildClosureInstruction(state, signals, false, lang)
    : buildAssistantInstruction(
        nextStage,
        selectedQuestion,
        microInstruction,
        signals,
        shouldEnd,
        state.questionsAsked + 1,
        state.maxQuestions,
        interventionInstruction,
        lang,
        userStyle,
        !deepProbeUsedThisStage,
        anchor,
        narrativeMirror,
        activeFork,
        consentGate,
      )

  const nextQuestion = anchor ? (lang === "pl" ? anchor.text_pl : anchor.text_en) : selectedQuestion?.text || null

  // Update state
  const newState: OrchestratorState = {
    ...state,
    currentStage: nextStage,
    questionsAsked: selectedQuestion || anchor ? state.questionsAsked + 1 : state.questionsAsked,
    usedQuestionIds: selectedQuestion ? [...state.usedQuestionIds, selectedQuestion.id] : state.usedQuestionIds,
    lastQuestionTag: selectedQuestion?.tags[0] || state.lastQuestionTag,
    usedTags: selectedQuestion ? [...new Set([...state.usedTags, ...selectedQuestion.tags])] : state.usedTags,
    dysregulatedCount: newDysregulatedCount,
    interventionMemory: updatedMemory,
    lastSelectedIntervention: selectedIntervention,
    previousIntensity: signals.intensity_1_10,
    clarityConfirmed: clarityConfirmed || state.clarityConfirmed,
    deepProbeUsedThisStage: userStyle === "deep" && !shouldEnd ? true : deepProbeUsedThisStage,
    turnsSinceMirror: mirrorUsed ? 0 : turnsSinceMirror,
    userPhrases: updatedUserPhrases,
    anchorQuestionsAsked: anchor ? [...state.anchorQuestionsAsked, anchor.id] : state.anchorQuestionsAsked,
    pendingConsentGate: consentGate,
    consentGranted: state.consentGranted,
    lastChoiceFork: activeFork,
    stallTimerActive: false,
    skippedCurrentStep: userSkip,
  }

  return {
    newState,
    output: {
      nextStage,
      shouldEnd,
      nextAssistantInstruction,
      selectedQuestion: selectedQuestion
        ? { id: selectedQuestion.id, text: selectedQuestion.text, tags: selectedQuestion.tags }
        : null,
      microInstruction,
      selectedIntervention: selectedIntervention
        ? { id: selectedIntervention.id, name: selectedIntervention.name, category: selectedIntervention.category }
        : null,
      interventionInstruction,
      anchorQuestion: anchor,
      choiceFork: activeFork,
      consentGate,
      narrativeMirror,
      next_question: nextQuestion,
      mirror_used: mirrorUsed,
      consent_required: consentGate?.pending || false,
      fork_offered: activeFork?.active || false,
    },
  }
}

export function buildStallNudge(lang: "pl" | "en"): { text: string; fork: ChoiceFork } {
  return {
    text:
      lang === "pl"
        ? "Chcesz iść w ciało (60s) czy w konkretną sytuację?"
        : "Do you want to go into the body (60s) or a specific situation?",
    fork: CHOICE_FORK,
  }
}

export function toPersistentStage(stage: OrchestratorStage): import("./types").PersistentSessionStage {
  const stageMap: Record<OrchestratorStage, import("./types").PersistentSessionStage> = {
    opening: "opening",
    mapping: "mapping",
    context: "context",
    need: "need",
    intervention: "intervention",
    integration: "integration",
    closure: "closure",
  }
  return stageMap[stage] || "opening"
}
