// Clinical-Adaptive Therapeutic Matrix for Adaptain Therapy Module
// NON-DIAGNOSTIC: Uses "sygnał", "wzorzec", "hipoteza", "reakcja", "potrzeba"
import type { GptSignals, UserProfile } from "./types"

// ============================================
// THERAPEUTIC MATRIX CATEGORIES (7 categories)
// ============================================

export type TherapeuticMatrixCategory =
  | "regulation" // ONLY if nervous_system = dysregulated
  | "emotional-clarification" // emotion naming, intensity, contrast
  | "pattern-awareness" // trigger, maintaining behavior, loop
  | "cognitive-flexibility" // perspective shift, defusion (NOT CBT default)
  | "need-value-alignment" // unmet need, value link, micro-choice
  | "relational-mirror" // exact wording reflection, conflict mirror
  | "micro-action" // concrete ≤10min action, optional

export interface InterventionWhen {
  nervous_system?: "regulated" | "dysregulated"
  stability?: "stable" | "unstable"
  dominant_pattern?: string[]
  intensity_min?: number
  intensity_max?: number
  readiness?: "low" | "medium" | "high"
  emotional_label?: string[]
  // Conditions that BLOCK this intervention
  NOT_if_stable?: boolean // never use if stability = stable
  NOT_if_calm?: boolean // never use if user reports calm/presence
}

export interface InterventionScript {
  intro: string
  steps: string[]
  time_seconds: number
}

export interface Intervention {
  id: string
  name_pl: string
  category: TherapeuticMatrixCategory
  when: InterventionWhen
  script_pl: InterventionScript
  outcome_pl: string
  why_now_template: string // 1-sentence justification template
  opt_out_pl: string // optional opt-out phrase
  contraindications_pl?: string
  tags: string[]
}

// ============================================
// INTERVENTION CATALOG (Clinical-Adaptive Matrix)
// ============================================

export const INTERVENTION_CATALOG: Intervention[] = [
  // ============================================
  // 1) REGULATION (ONLY if nervous_system = dysregulated)
  // NEVER use if stability = stable
  // ============================================
  {
    id: "reg_somatic_micro_release",
    name_pl: "Somatyczne mikro-rozluźnienie",
    category: "regulation",
    when: {
      nervous_system: "dysregulated",
      NOT_if_stable: true,
      intensity_min: 5,
    },
    script_pl: {
      intro: "Zauważam sygnał napięcia w Twoim ciele.",
      steps: [
        "Unieś ramiona do uszu, napnij mocno przez 5 sekund.",
        "Teraz puść - pozwól im opaść swobodnie.",
        "Poczuj różnicę między napięciem a rozluźnieniem.",
      ],
      time_seconds: 30,
    },
    outcome_pl: "Rozluźnienie napięcia górnej części ciała.",
    why_now_template: "Widzę sygnał napięcia - krótkie rozluźnienie może pomóc w regulacji.",
    opt_out_pl: "Jeśli wolisz, możemy po prostu porozmawiać.",
    tags: ["body", "quick", "tension-release"],
  },
  {
    id: "reg_orientation_space",
    name_pl: "Orientacja w przestrzeni",
    category: "regulation",
    when: {
      nervous_system: "dysregulated",
      NOT_if_stable: true,
      intensity_min: 6,
    },
    script_pl: {
      intro: "Połączmy się z tym, co jest wokół.",
      steps: [
        "Rozejrzyj się powoli po pomieszczeniu.",
        "Wybierz jeden przedmiot - opisz go w myślach: kolor, kształt, tekstura.",
        "Poczuj, że jesteś tutaj, w tym miejscu.",
      ],
      time_seconds: 40,
    },
    outcome_pl: "Uziemienie w teraźniejszości.",
    why_now_template: "Wyczuwam reakcję pobudzenia - orientacja w przestrzeni może pomóc w uspokojeniu.",
    opt_out_pl: "Możemy też po prostu porozmawiać o tym, co czujesz.",
    tags: ["grounding", "present", "sensory"],
  },
  {
    id: "reg_posture_temperature",
    name_pl: "Regulacja przez postawę",
    category: "regulation",
    when: {
      nervous_system: "dysregulated",
      NOT_if_stable: true,
    },
    script_pl: {
      intro: "Sprawdźmy, jak siedzi Twoje ciało.",
      steps: [
        "Poczuj kontakt pleców z oparciem krzesła.",
        "Postaw obie stopy płasko na podłodze.",
        "Pozwól ramionom opaść - nie musisz ich trzymać.",
      ],
      time_seconds: 35,
    },
    outcome_pl: "Stabilność przez świadomość postawy.",
    why_now_template: "Postawa ciała wpływa na układ nerwowy - sprawdźmy, czy możemy znaleźć więcej stabilności.",
    opt_out_pl: "Jeśli wolisz, możemy to pominąć.",
    tags: ["body", "posture", "grounding"],
  },

  // ============================================
  // 2) EMOTIONAL CLARIFICATION
  // ============================================
  {
    id: "emo_naming_refinement",
    name_pl: "Doprecyzowanie emocji",
    category: "emotional-clarification",
    when: {
      emotional_label: ["mixed", "overwhelmed"],
    },
    script_pl: {
      intro: "Spróbujmy nazwać to, co czujesz.",
      steps: [
        "Jakie słowo najlepiej opisuje to uczucie?",
        "Może jest ich więcej niż jedno?",
        "Która z tych emocji jest teraz najgłośniejsza?",
      ],
      time_seconds: 45,
    },
    outcome_pl: "Większa jasność emocjonalna.",
    why_now_template: "Słyszę mieszankę uczuć - nazwanie ich może przynieść ulgę.",
    opt_out_pl: "Możemy też zostać przy tym, co już powiedziałeś/aś.",
    tags: ["emotions", "naming", "clarity"],
  },
  {
    id: "emo_intensity_calibration",
    name_pl: "Kalibracja intensywności",
    category: "emotional-clarification",
    when: {
      intensity_min: 4,
    },
    script_pl: {
      intro: "Sprawdźmy siłę tego uczucia.",
      steps: ["Na skali 1-10, gdzie teraz jesteś?", "Czy ta liczba zmieniła się od początku rozmowy?"],
      time_seconds: 30,
    },
    outcome_pl: "Świadomość poziomu intensywności.",
    why_now_template: "Zrozumienie siły uczucia pomaga w dalszej pracy.",
    opt_out_pl: "Możemy to pominąć, jeśli wolisz.",
    tags: ["emotions", "intensity", "awareness"],
  },
  {
    id: "emo_contrast_before_after",
    name_pl: "Kontrast emocjonalny",
    category: "emotional-clarification",
    when: {
      dominant_pattern: ["rumination", "worry-loop"],
    },
    script_pl: {
      intro: "Przyjrzyjmy się temu, co było przed i po.",
      steps: ["Co czułeś/aś tuż przed tym wydarzeniem?", "A co zaraz po?", "Co ta zmiana Ci mówi?"],
      time_seconds: 50,
    },
    outcome_pl: "Zrozumienie dynamiki emocji.",
    why_now_template: "Kontrast między 'przed' i 'po' może pokazać ważny wzorzec.",
    opt_out_pl: "Możemy też skupić się na teraźniejszości.",
    tags: ["emotions", "contrast", "timeline"],
  },

  // ============================================
  // 3) PATTERN AWARENESS
  // ============================================
  {
    id: "pat_repeating_trigger",
    name_pl: "Rozpoznanie powtarzającego się wyzwalacza",
    category: "pattern-awareness",
    when: {
      dominant_pattern: ["rumination", "avoidance", "perfectionism"],
    },
    script_pl: {
      intro: "Zauważam pewien wzorzec w tym, co opisujesz.",
      steps: ["Czy ta sytuacja przypomina Ci coś, co zdarzyło się wcześniej?", "Co jest wspólne w tych sytuacjach?"],
      time_seconds: 45,
    },
    outcome_pl: "Rozpoznanie powtarzającego się wyzwalacza.",
    why_now_template: "Widzę sygnał powtarzającego się wzorca - może warto mu się przyjrzeć.",
    opt_out_pl: "Możemy też zostać przy tej konkretnej sytuacji.",
    tags: ["patterns", "triggers", "awareness"],
  },
  {
    id: "pat_maintaining_behavior",
    name_pl: "Zachowanie podtrzymujące",
    category: "pattern-awareness",
    when: {
      dominant_pattern: ["avoidance", "withdrawal", "self_criticism"],
    },
    script_pl: {
      intro: "Zastanówmy się nad Twoją reakcją.",
      steps: ["Kiedy to czujesz, co zazwyczaj robisz?", "Czy ta reakcja pomaga, czy może coś podtrzymuje?"],
      time_seconds: 40,
    },
    outcome_pl: "Świadomość zachowań podtrzymujących.",
    why_now_template: "Twoja reakcja może być kluczem do zrozumienia tego wzorca.",
    opt_out_pl: "Możemy to zostawić na inny moment.",
    tags: ["patterns", "behavior", "maintenance"],
  },
  {
    id: "pat_dominant_loop",
    name_pl: "Nazwanie dominującej pętli",
    category: "pattern-awareness",
    when: {
      dominant_pattern: ["rumination", "worry-loop"],
    },
    script_pl: {
      intro: "Wygląda na to, że jest tu pewna pętla.",
      steps: [
        "Gdybyś miał/a nazwać ten powtarzający się schemat jednym zdaniem?",
        "Na przykład: 'Kiedy X, to Y, a potem znowu X.'",
      ],
      time_seconds: 35,
    },
    outcome_pl: "Nazwanie pętli bez etykietowania.",
    why_now_template: "Nazwanie pętli to pierwszy krok do jej zmiany.",
    opt_out_pl: "Nie musimy tego robić teraz.",
    tags: ["patterns", "loop", "naming"],
  },

  // ============================================
  // 4) COGNITIVE FLEXIBILITY (NOT CBT by default)
  // ============================================
  {
    id: "cog_perspective_shift",
    name_pl: "Zmiana perspektywy",
    category: "cognitive-flexibility",
    when: {
      stability: "stable",
      readiness: "medium",
    },
    script_pl: {
      intro: "Spróbujmy spojrzeć na to inaczej.",
      steps: [
        "Gdyby ktoś, kogo cenisz, był w tej sytuacji - co byś mu powiedział/a?",
        "Czy możesz powiedzieć to samo sobie?",
      ],
      time_seconds: 45,
    },
    outcome_pl: "Nowy punkt widzenia.",
    why_now_template: "Inna perspektywa może przynieść nowe rozumienie.",
    opt_out_pl: "Możemy też zostać przy Twojej perspektywie.",
    tags: ["perspective", "flexibility", "reframe"],
  },
  {
    id: "cog_defusion_short",
    name_pl: "Dystans od myśli",
    category: "cognitive-flexibility",
    when: {
      dominant_pattern: ["rumination", "self_criticism"],
      stability: "stable",
    },
    script_pl: {
      intro: "Ta myśl brzmi bardzo przekonująco.",
      steps: [
        "A gdybyś powiedział/a: 'Mam myśl, że...' przed tym zdaniem?",
        "Czy coś się zmienia, gdy patrzysz na to jako na myśl, a nie fakt?",
      ],
      time_seconds: 40,
    },
    outcome_pl: "Dystans od automatycznych myśli.",
    why_now_template: "Myśli to nie fakty - może warto zobaczyć je z dystansu.",
    opt_out_pl: "Możemy to zostawić.",
    tags: ["thoughts", "defusion", "distance"],
  },
  {
    id: "cog_hypothesis_testing",
    name_pl: "Testowanie hipotezy",
    category: "cognitive-flexibility",
    when: {
      readiness: "high",
      stability: "stable",
    },
    script_pl: {
      intro: "Sprawdźmy tę myśl.",
      steps: ["Co jeśli to, co myślisz, nie jest faktem, tylko hipotezą?", "Jakie byłyby inne możliwe wyjaśnienia?"],
      time_seconds: 45,
    },
    outcome_pl: "Otwartość na alternatywy.",
    why_now_template: "Warto sprawdzić, czy ta myśl to fakt, czy hipoteza.",
    opt_out_pl: "Możemy to pominąć.",
    tags: ["thoughts", "testing", "alternatives"],
  },

  // ============================================
  // 5) NEED / VALUE ALIGNMENT
  // ============================================
  {
    id: "need_identify_unmet",
    name_pl: "Rozpoznanie niezaspokojonej potrzeby",
    category: "need-value-alignment",
    when: {
      emotional_label: ["sad", "anxious", "angry"],
    },
    script_pl: {
      intro: "Za każdą emocją kryje się potrzeba.",
      steps: ["Czego najbardziej potrzebujesz w tej chwili?", "Odpoczynku? Bezpieczeństwa? Jasności? Wsparcia?"],
      time_seconds: 35,
    },
    outcome_pl: "Jasność co do niezaspokojonej potrzeby.",
    why_now_template: "To uczucie może wskazywać na ważną potrzebę.",
    opt_out_pl: "Możemy też po prostu porozmawiać.",
    tags: ["needs", "emotions", "clarity"],
  },
  {
    id: "need_value_link",
    name_pl: "Połączenie z wartością",
    category: "need-value-alignment",
    when: {
      readiness: "medium",
    },
    script_pl: {
      intro: "Zastanówmy się, co jest dla Ciebie ważne.",
      steps: [
        "Jaka wartość jest tutaj zagrożona lub nieobecna?",
        "Na przykład: szacunek, wolność, bliskość, uczciwość?",
      ],
      time_seconds: 40,
    },
    outcome_pl: "Połączenie emocji z wartością.",
    why_now_template: "Połączenie z wartością może dać kierunek.",
    opt_out_pl: "Nie musimy tego teraz robić.",
    tags: ["values", "meaning", "connection"],
  },
  {
    id: "need_micro_choice",
    name_pl: "Mikro-wybór zgodny z wartością",
    category: "need-value-alignment",
    when: {
      readiness: "high",
    },
    script_pl: {
      intro: "Jaki mały krok byłby zgodny z tym, co ważne?",
      steps: ["Nie musi być duży - wystarczy jeden mały wybór.", "Co możesz zrobić w najbliższych 24h?"],
      time_seconds: 45,
    },
    outcome_pl: "Konkretny mikro-krok.",
    why_now_template: "Mały krok może wzmocnić poczucie sprawczości.",
    opt_out_pl: "To tylko sugestia - możesz ją zostawić.",
    tags: ["values", "action", "micro-step"],
  },

  // ============================================
  // 6) RELATIONAL MIRROR
  // ============================================
  {
    id: "rel_exact_wording",
    name_pl: "Odbicie dokładnych słów",
    category: "relational-mirror",
    when: {},
    script_pl: {
      intro: "Słyszę, że mówisz: '[USER_PHRASE]'.",
      steps: ["Czy dobrze Cię rozumiem?", "Co jest najważniejsze w tym, co powiedziałeś/aś?"],
      time_seconds: 30,
    },
    outcome_pl: "Poczucie bycia usłyszanym.",
    why_now_template: "Chcę się upewnić, że dobrze Cię rozumiem.",
    opt_out_pl: "",
    tags: ["mirroring", "listening", "reflection"],
  },
  {
    id: "rel_conflict_mirror",
    name_pl: "Odbicie konfliktu potrzeb",
    category: "relational-mirror",
    when: {
      emotional_label: ["mixed", "overwhelmed"],
    },
    script_pl: {
      intro: "Słyszę w tym dwie rzeczy naraz.",
      steps: ["Z jednej strony... z drugiej strony...", "Czy obie te części są prawdziwe?"],
      time_seconds: 40,
    },
    outcome_pl: "Uznanie wewnętrznego konfliktu.",
    why_now_template: "Wygląda na to, że są tu dwie ważne strony - chcę obie usłyszeć.",
    opt_out_pl: "Możemy też skupić się na jednej.",
    tags: ["conflict", "parts", "ambivalence"],
  },

  // ============================================
  // 7) MICRO-ACTION (≤10 min, optional, user-chosen)
  // ============================================
  {
    id: "action_concrete_10min",
    name_pl: "Konkretne działanie (max 10 min)",
    category: "micro-action",
    when: {
      readiness: "high",
      stability: "stable",
    },
    script_pl: {
      intro: "Czy jest jedno małe działanie, które chciałbyś/aś zrobić?",
      steps: ["Coś, co zajmie maksymalnie 10 minut.", "Ty decydujesz - to tylko sugestia."],
      time_seconds: 45,
    },
    outcome_pl: "Jeden konkretny, wykonalny krok.",
    why_now_template: "Mały, konkretny krok może wzmocnić to, co dziś odkryliśmy.",
    opt_out_pl: "To całkowicie opcjonalne - możesz po prostu zauważyć to, co już się zmieniło.",
    tags: ["action", "concrete", "optional"],
  },
  {
    id: "action_optional_experiment",
    name_pl: "Opcjonalny eksperyment",
    category: "micro-action",
    when: {
      readiness: "medium",
      nervous_system: "regulated",
    },
    script_pl: {
      intro: "Mam pewien pomysł - ale to tylko propozycja.",
      steps: ["Co gdybyś do następnego razu spróbował/a jednej małej rzeczy?", "Jak ona wyglądałaby?"],
      time_seconds: 40,
    },
    outcome_pl: "Opcjonalny eksperyment behawioralny.",
    why_now_template: "Eksperyment może pokazać coś nowego - ale tylko jeśli chcesz.",
    opt_out_pl: "Nie musisz tego robić - to tylko idea.",
    tags: ["experiment", "optional", "behavior"],
  },
]

// ============================================
// SELECTION RULES (Clinical-Adaptive Matrix)
// ============================================

export interface InterventionMemory {
  lastInterventions: string[] // last 3 intervention IDs
  avoidUntil: Record<string, number> // id -> timestamp when can be used again
  usedCategoriesThisSession: TherapeuticMatrixCategory[]
  categoryEffectiveness: Record<TherapeuticMatrixCategory, { helped: number; total: number }>
  avoidCategoryUntilTurn: Record<TherapeuticMatrixCategory, number> // category -> turn number
}

export function createInterventionMemory(): InterventionMemory {
  return {
    lastInterventions: [],
    avoidUntil: {},
    usedCategoriesThisSession: [],
    categoryEffectiveness: {
      regulation: { helped: 0, total: 0 },
      "emotional-clarification": { helped: 0, total: 0 },
      "pattern-awareness": { helped: 0, total: 0 },
      "cognitive-flexibility": { helped: 0, total: 0 },
      "need-value-alignment": { helped: 0, total: 0 },
      "relational-mirror": { helped: 0, total: 0 },
      "micro-action": { helped: 0, total: 0 },
    },
    avoidCategoryUntilTurn: {},
  }
}

function checkSelectionRules(
  intervention: Intervention,
  signals: GptSignals,
  memory: InterventionMemory,
  currentTurn: number,
): { allowed: boolean; reason?: string } {
  const cat = intervention.category
  const when = intervention.when

  // RULE: Never suggest regulation if user already reports calm/presence
  if (cat === "regulation") {
    if (signals.nervous_system === "regulated") {
      return { allowed: false, reason: "user_already_regulated" }
    }
    if (signals.stability === "stable" && when.NOT_if_stable) {
      return { allowed: false, reason: "stability_is_stable" }
    }
    if (signals.emotional_label === "calm" && when.NOT_if_calm) {
      return { allowed: false, reason: "user_reports_calm" }
    }
  }

  // RULE: Never repeat same category within same session
  if (memory.usedCategoriesThisSession.includes(cat)) {
    return { allowed: false, reason: "category_used_this_session" }
  }

  // RULE: If user rejects an intervention → avoid category for next 3 turns
  if (memory.avoidCategoryUntilTurn[cat] && memory.avoidCategoryUntilTurn[cat] > currentTurn) {
    return { allowed: false, reason: "category_temporarily_avoided" }
  }

  // RULE: If readiness_for_change = low → stay in awareness, NOT action
  if (signals.readiness_for_change === "low" && cat === "micro-action") {
    return { allowed: false, reason: "readiness_too_low_for_action" }
  }

  // RULE: Cognitive flexibility requires stability
  if (cat === "cognitive-flexibility" && signals.stability === "unstable") {
    return { allowed: false, reason: "unstable_for_cognitive_work" }
  }

  return { allowed: true }
}

// Check if intervention should be avoided based on user profile
function shouldAvoidFromProfile(
  intervention: Intervention,
  memory: InterventionMemory,
  userProfile: UserProfile,
): { avoid: boolean; reason?: string } {
  const now = Date.now()

  // Check if in last 3 used
  if (memory.lastInterventions.includes(intervention.id)) {
    return { avoid: true, reason: "used_recently" }
  }

  // Check avoid until timestamp (rejected interventions)
  if (memory.avoidUntil[intervention.id] && memory.avoidUntil[intervention.id] > now) {
    return { avoid: true, reason: "temporarily_blocked" }
  }

  // Check user profile avoidTechniques
  const avoidKeywords = userProfile.avoidTechniques.map((t) => t.toLowerCase())
  const matchesAvoid = avoidKeywords.some(
    (keyword) =>
      intervention.name_pl.toLowerCase().includes(keyword) ||
      intervention.tags.some((tag) => tag.toLowerCase().includes(keyword)) ||
      intervention.category.toLowerCase().includes(keyword),
  )
  if (matchesAvoid) {
    return { avoid: true, reason: "user_preference" }
  }

  return { avoid: false }
}

// Check if intervention matches current signals
function matchesSignals(intervention: Intervention, signals: GptSignals): number {
  let score = 0
  const when = intervention.when

  // Nervous system match (strong signal)
  if (when.nervous_system) {
    if (when.nervous_system === signals.nervous_system) {
      score += 5
    } else {
      return -1 // Hard mismatch, don't use
    }
  }

  // Stability match
  if (when.stability && when.stability === signals.stability) {
    score += 3
  }

  // Intensity match
  if (when.intensity_min !== undefined && signals.intensity_1_10 >= when.intensity_min) {
    score += 2
  }
  if (when.intensity_max !== undefined && signals.intensity_1_10 <= when.intensity_max) {
    score += 1
  }

  // Dominant pattern match
  if (when.dominant_pattern && when.dominant_pattern.includes(signals.dominant_pattern)) {
    score += 4
  }

  // Readiness match
  if (when.readiness && when.readiness === signals.readiness_for_change) {
    score += 3
  }

  // Emotional label match
  if (when.emotional_label && when.emotional_label.includes(signals.emotional_label)) {
    score += 3
  }

  return score
}

function getEffectivenessBonus(category: TherapeuticMatrixCategory, memory: InterventionMemory): number {
  const stats = memory.categoryEffectiveness[category]
  if (stats.total === 0) return 0
  const ratio = stats.helped / stats.total
  // Bonus from -2 to +2 based on effectiveness
  return Math.round((ratio - 0.5) * 4)
}

// Main selection function with Clinical-Adaptive Matrix rules
export function selectIntervention(
  signals: GptSignals,
  memory: InterventionMemory,
  userProfile: UserProfile,
  currentTurn = 0,
): { intervention: Intervention | null; reason: string; whyNow: string } {
  const candidates: Array<{ intervention: Intervention; score: number }> = []

  for (const intervention of INTERVENTION_CATALOG) {
    // Check user preferences first
    const profileCheck = shouldAvoidFromProfile(intervention, memory, userProfile)
    if (profileCheck.avoid) continue

    // Check clinical selection rules
    const rulesCheck = checkSelectionRules(intervention, signals, memory, currentTurn)
    if (!rulesCheck.allowed) continue

    // Score based on signal match
    const score = matchesSignals(intervention, signals)
    if (score < 0) continue // Hard mismatch

    // Add effectiveness bonus
    const effectivenessBonus = getEffectivenessBonus(intervention.category, memory)
    const finalScore = score + effectivenessBonus

    if (finalScore > 0) {
      candidates.push({ intervention, score: finalScore })
    }
  }

  // If no technique fits, return null (ask clarifying question instead)
  if (candidates.length === 0) {
    return {
      intervention: null,
      reason: "no_matching_intervention",
      whyNow: "Brak dopasowanej interwencji - zadam pytanie wyjaśniające.",
    }
  }

  // Sort by score descending
  candidates.sort((a, b) => b.score - a.score)

  // Pick best match (or random from top 2 for variety)
  const topCandidates = candidates.slice(0, 2)
  const selected = topCandidates[Math.floor(Math.random() * topCandidates.length)]

  return {
    intervention: selected.intervention,
    reason: `matched_score_${selected.score}`,
    whyNow: selected.intervention.why_now_template,
  }
}

// Update memory after using an intervention
export function recordInterventionUsed(memory: InterventionMemory, intervention: Intervention): InterventionMemory {
  const newLast = [intervention.id, ...memory.lastInterventions].slice(0, 3)
  const newUsedCategories = [...memory.usedCategoriesThisSession, intervention.category]

  return {
    ...memory,
    lastInterventions: newLast,
    usedCategoriesThisSession: newUsedCategories,
  }
}

export function markInterventionRejected(
  memory: InterventionMemory,
  intervention: Intervention,
  currentTurn: number,
): InterventionMemory {
  const sevenDays = 7 * 24 * 60 * 60 * 1000

  return {
    ...memory,
    avoidUntil: {
      ...memory.avoidUntil,
      [intervention.id]: Date.now() + sevenDays,
    },
    avoidCategoryUntilTurn: {
      ...memory.avoidCategoryUntilTurn,
      [intervention.category]: currentTurn + 3,
    },
  }
}

export function recordInterventionEffectiveness(
  memory: InterventionMemory,
  category: TherapeuticMatrixCategory,
  helped: boolean,
): InterventionMemory {
  const stats = memory.categoryEffectiveness[category]
  return {
    ...memory,
    categoryEffectiveness: {
      ...memory.categoryEffectiveness,
      [category]: {
        helped: stats.helped + (helped ? 1 : 0),
        total: stats.total + 1,
      },
    },
  }
}

// Reset session-specific memory (call at session start)
export function resetSessionMemory(memory: InterventionMemory): InterventionMemory {
  return {
    ...memory,
    usedCategoriesThisSession: [],
    avoidCategoryUntilTurn: {},
  }
}

// Detect rejection in user message
export function detectRejectionKeywords(message: string): { rejected: boolean; category?: TherapeuticMatrixCategory } {
  const lowerMessage = message.toLowerCase()

  const rejectionPhrases: Array<{ patterns: string[]; category?: TherapeuticMatrixCategory }> = [
    { patterns: ["nie chcę oddech", "nie chcę oddychać", "bez oddechowych", "no breathing"], category: "regulation" },
    { patterns: ["nie chcę ćwicze", "bez ćwiczeń", "no exercises", "bez ciała"], category: "regulation" },
    { patterns: ["nie chcę myśleć", "za dużo myślenia"], category: "cognitive-flexibility" },
    { patterns: ["nie chcę działać", "nie chcę robić"], category: "micro-action" },
    { patterns: ["nie chcę", "nie teraz", "wolałbym nie", "skip", "pomiń", "pomińmy"] },
  ]

  for (const { patterns, category } of rejectionPhrases) {
    if (patterns.some((p) => lowerMessage.includes(p))) {
      return { rejected: true, category }
    }
  }

  return { rejected: false }
}

// Build intervention instruction for GPT with required output format
export function buildInterventionInstruction(intervention: Intervention, signals: GptSignals): string {
  const script = intervention.script_pl
  const stepsText = script.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")

  return `[INTERWENCJA: ${intervention.name_pl}]
Kategoria: ${intervention.category}
Dlaczego teraz: ${intervention.why_now_template}
Czas: ~${script.time_seconds} sekund

Wprowadzenie: ${script.intro}

Kroki:
${stepsText}

Oczekiwany efekt: ${intervention.outcome_pl}
${intervention.contraindications_pl ? `\nUwaga: ${intervention.contraindications_pl}` : ""}

Opt-out: ${intervention.opt_out_pl || "Możesz to pominąć, jeśli wolisz."}

[INSTRUKCJA]: 
- Przeprowadź tę interwencję naturalnie, używając swojego głosu.
- Zacznij od "Dlaczego teraz" - wyjaśnij w 1 zdaniu.
- Nie czytaj dosłownie kroków - zaadaptuj do kontekstu.
- Daj możliwość opt-out przed rozpoczęciem.
- Zakończ krótkim pytaniem o doświadczenie.`
}
