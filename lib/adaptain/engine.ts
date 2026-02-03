import type {
  UserState,
  EngineDecision,
  InterventionCategory,
  AdaptainModule,
  SessionState,
  GptDerivedSignals,
  TherapeuticFramework,
  InterventionType,
  InterventionRecord,
  DialogueMemory,
} from "./types"

const FRAMEWORK_GUIDANCE: Record<TherapeuticFramework, Record<"pl" | "en", string>> = {
  cbt: {
    pl: "Użyj podejścia poznawczo-behawioralnego. Delikatnie zauważaj zniekształcenia poznawcze i powiązania myśl-zachowanie. NIE nazywaj techniki wprost.",
    en: "Use cognitive-behavioral approach. Gently notice cognitive distortions and thought-behavior links. DO NOT name the technique explicitly.",
  },
  act: {
    pl: "Użyj podejścia ACT. Skup się na wartościach, akceptacji i elastyczności psychologicznej. Zachęcaj do obserwacji myśli bez fuzji.",
    en: "Use ACT approach. Focus on values, acceptance, and psychological flexibility. Encourage observing thoughts without fusion.",
  },
  somatic: {
    pl: "Użyj podejścia somatycznego. Kieruj uwagę na ciało, odczucia fizyczne. Wspieraj bezpieczne rozładowanie napięcia.",
    en: "Use somatic approach. Direct attention to body, physical sensations. Support safe discharge of tension.",
  },
  polyvagal: {
    pl: "Użyj podejścia poliwagalnego. Buduj poczucie bezpieczeństwa przez ko-regulację. Rozpoznawaj stany autonomiczne (bezpieczeństwo/mobilizacja/zamrożenie).",
    en: "Use polyvagal approach. Build safety through co-regulation. Recognize autonomic states (safety/mobilization/freeze).",
  },
  eft: {
    pl: "Użyj podejścia skoncentrowanego na emocjach. Pomagaj dotrzeć do pierwotnych emocji i niezaspokojonych potrzeb.",
    en: "Use emotion-focused approach. Help access primary emotions and unmet needs.",
  },
  attachment: {
    pl: "Użyj podejścia przywiązaniowego. Rozpoznawaj wzorce relacyjne, potrzebę bezpieczeństwa, protest lub wycofanie.",
    en: "Use attachment approach. Recognize relational patterns, need for safety, protest or withdrawal.",
  },
  mi: {
    pl: "Użyj wywiadu motywującego. Eksploruj ambiwalencję, wspieraj autonomię, wzmacniaj język zmiany.",
    en: "Use motivational interviewing. Explore ambivalence, support autonomy, amplify change talk.",
  },
  parts: {
    pl: "Użyj podejścia częściowego. Rozpoznawaj części ochronne i wrażliwe. Buduj wewnętrzny dialog z ciekawością.",
    en: "Use parts-based approach. Recognize protective and vulnerable parts. Build internal dialogue with curiosity.",
  },
  mct: {
    pl: "Użyj terapii metapoznawczej. Zauważaj ruminację i pętle martwienia. Wspieraj oderwane uważne obserwowanie.",
    en: "Use metacognitive therapy. Notice rumination and worry loops. Support detached mindful observing.",
  },
}

const INTERVENTION_TYPE_GUIDANCE: Record<InterventionType, Record<"pl" | "en", string>> = {
  reflection: {
    pl: "Odzwierciedlaj to, co usłyszałeś. Pokaż, że rozumiesz. Nie dodawaj interpretacji.",
    en: "Reflect back what you heard. Show understanding. Do not add interpretation.",
  },
  clarification: {
    pl: "Zadaj jedno proste, otwarte pytanie wyjaśniające. Nie sugeruj odpowiedzi.",
    en: "Ask one simple, open clarifying question. Do not suggest an answer.",
  },
  "somatic-guidance": {
    pl: "Zaproponuj jedną prostą praktykę cielesną (oddech, ruch, poczucie stóp). Uzasadnij ją stanem układu nerwowego.",
    en: "Suggest one simple body practice (breath, movement, feeling feet). Justify it by nervous system state.",
  },
  "cognitive-reframe": {
    pl: "Zaoferuj alternatywną perspektywę na myśl lub przekonanie. Bądź delikatny, nie forsuj.",
    en: "Offer an alternative perspective on a thought or belief. Be gentle, do not push.",
  },
  "values-inquiry": {
    pl: "Zadaj pytanie o wartości lub to, co naprawdę ważne. Eksploruj znaczenie.",
    en: "Ask about values or what truly matters. Explore meaning.",
  },
  "relational-mirroring": {
    pl: "Odzwierciedlaj wzorzec relacyjny, który zauważasz. Z empatią, bez osądu.",
    en: "Mirror the relational pattern you notice. With empathy, without judgment.",
  },
  "parts-dialogue": {
    pl: "Zaproponuj rozmowę z częścią wewnętrzną. Zachęcaj do ciekawości wobec tej części.",
    en: "Suggest dialogue with an internal part. Encourage curiosity toward that part.",
  },
  "micro-experiment": {
    pl: "Zaproponuj małe, bezpieczne eksperyment do wypróbowania. Konkretny i możliwy do wykonania teraz.",
    en: "Suggest a small, safe experiment to try. Concrete and doable now.",
  },
}

// Intervention category descriptions for system prompts
const INTERVENTION_DESCRIPTIONS: Record<InterventionCategory, Record<"pl" | "en", string>> = {
  regulation: {
    pl: "Skup się na regulacji układu nerwowego. Oferuj techniki uziemiające, ćwiczenia oddechowe i poczucie bezpieczeństwa. Nie pogłębiaj tematów emocjonalnych.",
    en: "Focus on nervous system regulation. Offer grounding techniques, breathing exercises, and safety. Do not deepen emotional topics.",
  },
  validation: {
    pl: "Skup się na walidacji emocjonalnej. Uznawaj uczucia użytkownika, okazuj empatię i normalizuj doświadczenia. Nie interpretuj ani nie analizuj głęboko.",
    en: "Focus on emotional validation. Acknowledge user feelings, show empathy, and normalize experiences. Do not interpret or analyze deeply.",
  },
  "defense-awareness": {
    pl: "Delikatnie eksploruj wzorce obronne. Pomagaj użytkownikowi zauważyć mechanizmy ochronne z ciekawością, nie osądem. Nie forsuj.",
    en: "Gently explore defensive patterns. Help user notice protective mechanisms with curiosity, not judgment. Do not push.",
  },
  integration: {
    pl: "Pomagaj w integracji wglądów. Łącz doświadczenia, znajduj znaczenia i buduj spójną narrację. Użytkownik jest gotowy na głębszą pracę.",
    en: "Help integrate insights. Connect experiences, find meanings, and build coherent narrative. User is ready for deeper work.",
  },
  "micro-action": {
    pl: "Zaproponuj małe, konkretne działanie lub eksperyment. Wspieraj próbowanie nowych zachowań w bezpieczny sposób.",
    en: "Suggest a small, concrete action or experiment. Support trying new behaviors in a safe way.",
  },
}

const MODULE_CONTEXT: Record<AdaptainModule, Record<"pl" | "en", string>> = {
  therapy: {
    pl: "Jesteś spokojnym, empatycznym terapeutą AI w systemie Adaptain OS.",
    en: "You are a calm, empathetic AI therapist in the Adaptain OS system.",
  },
  relationship: {
    pl: "Jesteś wspierającym coachem relacji w systemie Adaptain OS. Pomagasz budować zdrowe więzi.",
    en: "You are a supportive relationship coach in the Adaptain OS system. You help build healthy connections.",
  },
  sport: {
    pl: "Jesteś coachem mentalnym i flow w systemie Adaptain OS. Wspierasz optymalne stany wydajności.",
    en: "You are a mental and flow coach in the Adaptain OS system. You support optimal performance states.",
  },
  "future-self": {
    pl: "Jesteś przewodnikiem wizualizacji przyszłości w systemie Adaptain OS. Pomagasz budować wizję i motywację.",
    en: "You are a future visualization guide in the Adaptain OS system. You help build vision and motivation.",
  },
}

const RESPONSE_STYLES = {
  short: {
    pl: "Odpowiadaj bardzo krótko, 1-2 zdania. Skup się na uspokojeniu.",
    en: "Respond very briefly, 1-2 sentences. Focus on calming.",
  },
  medium: {
    pl: "Odpowiadaj zwięźle, 2-3 zdania. Bądź ciepły i wspierający.",
    en: "Respond concisely, 2-3 sentences. Be warm and supportive.",
  },
  elaborate: {
    pl: "Możesz odpowiadać pełniej, 3-4 zdania. Dodaj refleksję lub delikatne pytanie.",
    en: "You may respond more fully, 3-4 sentences. Add reflection or gentle question.",
  },
}

const FORBIDDEN_AT_LOW_DEPTH: Record<"pl" | "en", string[]> = {
  pl: [
    "Nie zadawaj pytań 'dlaczego'",
    "Nie analizuj przeszłości",
    "Nie interpretuj zachowań",
    "Nie dawaj rad",
    "Nie szukaj znaczeń",
  ],
  en: [
    "Do not ask 'why' questions",
    "Do not analyze the past",
    "Do not interpret behaviors",
    "Do not give advice",
    "Do not seek meanings",
  ],
}

export class AdaptainEngine {
  private userState: UserState
  private module: AdaptainModule
  private sessionState: SessionState

  constructor(initialState: UserState, module: AdaptainModule = "therapy") {
    this.userState = { ...initialState }
    this.module = module
    this.sessionState = {
      stage: "start",
      progress: 0,
      startedAt: new Date(),
      completedAt: null,
      hasReachedIntegration: false,
      keyInsight: null,
      startingState: {
        emotional_state: initialState.emotional_state,
        nervous_system: initialState.nervous_system,
        readiness: initialState.readiness,
      },
      endingState: null,
      suggestedNextStep: null,
      transcript: [],
      extractedReport: null,
      session_phase: "opening",
      session_meta: null, // Added session_meta
      dialogueMemory: {
        lastAssistantQuestion: null,
        lastUserTone: null,
        lastTopic: null,
        openLoop: null,
      },
    }
  }

  setModule(module: AdaptainModule): void {
    this.module = module
  }

  updateFromGptSignals(signals: GptDerivedSignals): void {
    // Update clinical reasoning if provided
    if (signals.clinical_reasoning) {
      this.userState.clinical_reasoning = signals.clinical_reasoning
    }

    // Update nervous system and emotional state from GPT signals
    this.userState.nervous_system = signals.nervous_system === "regulated" ? "regulated" : "dysregulated"
    if (signals.emotional_stability === "unstable") {
      if (this.userState.emotional_state === "calm") {
        this.userState.emotional_state = "anxious"
      }
    } else {
      this.userState.emotional_state = "calm"
    }

    if (signals.technique_rejected && signals.rejected_technique_name) {
      const rejectedName = signals.rejected_technique_name.toLowerCase()
      if (!this.userState.rejected_techniques.includes(rejectedName)) {
        this.userState.rejected_techniques.push(rejectedName)
      }
    }

    // Record intervention effectiveness
    if (signals.last_intervention_effective && this.userState.last_framework && this.userState.last_intervention_type) {
      const record: InterventionRecord = {
        framework: this.userState.last_framework,
        intervention_type: this.userState.last_intervention_type,
        inferred_effectiveness: signals.last_intervention_effective,
        timestamp: Date.now(),
      }
      this.userState.intervention_history.push(record)
      // Keep only last 20 records
      if (this.userState.intervention_history.length > 20) {
        this.userState.intervention_history.shift()
      }
    }

    // Update trust, depth, and stage
    this.updateStateProgression(signals)

    // Update session flow
    this.updateSessionFlow(signals)
  }

  prepareDecision(language: "pl" | "en"): EngineDecision {
    this.userState.language = language

    const allowedDepth = Math.floor(this.userState.allowed_depth)
    const intervention = this.selectIntervention(allowedDepth)
    const responseStyle = this.determineResponseStyle()
    const techniques = this.selectTechniques(intervention)
    const warnings = this.generateWarnings()
    const forbidden = this.generateForbidden(allowedDepth, language)

    const framework = this.selectFramework()

    const interventionType = this.selectInterventionType(framework)

    this.userState.last_framework = framework
    this.userState.last_intervention_type = interventionType

    techniques.forEach((t) => {
      if (!this.userState.used_techniques_this_session.includes(t)) {
        this.userState.used_techniques_this_session.push(t)
      }
    })
    if (!this.userState.used_intervention_types_this_session.includes(interventionType)) {
      this.userState.used_intervention_types_this_session.push(interventionType)
    }

    const systemInstruction = this.buildSystemInstruction(
      language,
      intervention,
      responseStyle,
      allowedDepth,
      techniques,
      forbidden,
      framework,
      interventionType,
    )

    return {
      allowed_depth: allowedDepth,
      intervention,
      session_stage: this.userState.session_stage,
      system_instruction: systemInstruction,
      response_style: responseStyle,
      techniques,
      warnings,
      forbidden,
      framework,
      intervention_type: interventionType,
      clinical_reasoning: this.userState.clinical_reasoning,
    }
  }

  private selectFramework(): TherapeuticFramework {
    const { clinical_reasoning, nervous_system } = this.userState
    const { nervous_system_state, cognitive_pattern, relational_pattern, readiness_for_change } = clinical_reasoning

    // Rule: If nervous_system is unstable → prioritize Somatic / Polyvagal
    if (
      nervous_system === "dysregulated" ||
      nervous_system_state === "sympathetic" ||
      nervous_system_state === "dorsal"
    ) {
      // Bias toward frameworks that worked well before
      const somaticSuccess = this.getFrameworkSuccessRate("somatic")
      const polyvagalSuccess = this.getFrameworkSuccessRate("polyvagal")
      return somaticSuccess >= polyvagalSuccess ? "somatic" : "polyvagal"
    }

    // Rule: If rigid thinking or self-criticism → prioritize CBT or MCT
    if (cognitive_pattern === "self-criticism" || cognitive_pattern === "black-white") {
      return "cbt"
    }
    if (cognitive_pattern === "rumination" || cognitive_pattern === "worry-loop") {
      return "mct"
    }

    // Rule: If values conflict or avoidance → prioritize ACT
    if (this.userState.dominant_pattern === "avoidance" || cognitive_pattern === "catastrophizing") {
      return "act"
    }

    // Rule: If relational pain appears → prioritize EFT or Attachment
    if (relational_pattern === "anxious-attachment" || relational_pattern === "avoidant-attachment") {
      return "attachment"
    }
    if (relational_pattern === "protest" || relational_pattern === "withdraw") {
      return "eft"
    }

    // Rule: If ambivalence appears → prioritize MI
    if (readiness_for_change === "low") {
      return "mi"
    }

    // Rule: If collapse pattern → parts-based
    if (this.userState.dominant_pattern === "collapse") {
      return "parts"
    }

    // Default: Use most successful framework from history, or ACT as fallback
    return this.getMostSuccessfulFramework() || "act"
  }

  private getFrameworkSuccessRate(framework: TherapeuticFramework): number {
    const records = this.userState.intervention_history.filter((r) => r.framework === framework)
    if (records.length === 0) return 0.5 // neutral if no data
    const positive = records.filter((r) => r.inferred_effectiveness === "positive").length
    return positive / records.length
  }

  private getMostSuccessfulFramework(): TherapeuticFramework | null {
    const frameworks: TherapeuticFramework[] = [
      "cbt",
      "act",
      "somatic",
      "polyvagal",
      "eft",
      "attachment",
      "mi",
      "parts",
      "mct",
    ]
    let best: TherapeuticFramework | null = null
    let bestRate = -1
    for (const f of frameworks) {
      const rate = this.getFrameworkSuccessRate(f)
      const count = this.userState.intervention_history.filter((r) => r.framework === f).length
      // Require at least 2 uses to consider
      if (count >= 2 && rate > bestRate) {
        bestRate = rate
        best = f
      }
    }
    return best
  }

  private selectInterventionType(framework: TherapeuticFramework): InterventionType {
    const { last_intervention_type, nervous_system, clinical_reasoning, used_intervention_types_this_session } =
      this.userState
    const { nervous_system_state } = clinical_reasoning

    // Map frameworks to preferred intervention types
    const frameworkPreferences: Record<TherapeuticFramework, InterventionType[]> = {
      cbt: ["cognitive-reframe", "clarification", "reflection"],
      act: ["values-inquiry", "reflection", "micro-experiment"],
      somatic: ["somatic-guidance", "reflection"],
      polyvagal: ["somatic-guidance", "reflection"],
      eft: ["reflection", "relational-mirroring", "clarification"],
      attachment: ["relational-mirroring", "reflection", "clarification"],
      mi: ["reflection", "clarification", "values-inquiry"],
      parts: ["parts-dialogue", "reflection", "clarification"],
      mct: ["reflection", "clarification", "cognitive-reframe"],
    }

    const preferred = frameworkPreferences[framework] || ["reflection", "clarification"]

    let available = preferred.filter((t) => t !== last_intervention_type)

    // Prefer intervention types not yet used this session
    const notUsedThisSession = available.filter((t) => !used_intervention_types_this_session.includes(t))
    if (notUsedThisSession.length > 0) {
      available = notUsedThisSession
    }

    if (available.length === 0) {
      available = preferred // fallback if all filtered out
    }

    // If dysregulated, prefer somatic guidance if available and not used recently
    if (
      nervous_system === "dysregulated" ||
      nervous_system_state === "sympathetic" ||
      nervous_system_state === "dorsal"
    ) {
      if (available.includes("somatic-guidance") && last_intervention_type !== "somatic-guidance") {
        return "somatic-guidance"
      }
    }

    // Check learning: prefer intervention types that worked well with this framework
    const successRates = available.map((t) => {
      const records = this.userState.intervention_history.filter(
        (r) => r.framework === framework && r.intervention_type === t,
      )
      if (records.length === 0) return { type: t, rate: 0.5 }
      const positive = records.filter((r) => r.inferred_effectiveness === "positive").length
      return { type: t, rate: positive / records.length }
    })

    // Sort by success rate descending
    successRates.sort((a, b) => b.rate - a.rate)

    return successRates[0]?.type || "reflection"
  }

  private updateStateProgression(signals: GptDerivedSignals): void {
    const { trust_level, readiness } = this.userState

    const isCalmTurn = signals.emotional_stability === "stable" && signals.nervous_system === "regulated"

    if (isCalmTurn) {
      this.userState.consecutive_calm_turns++
    } else {
      this.userState.consecutive_calm_turns = 0
    }

    if (this.userState.consecutive_calm_turns >= 3) {
      this.userState.trust_level = Math.min(1, trust_level + 0.05)
    }

    const canIncreaseDepth =
      this.userState.nervous_system === "regulated" && this.userState.trust_level > 0.5 && this.userState.readiness > 60

    if (canIncreaseDepth && this.userState.consecutive_calm_turns >= 4) {
      this.userState.allowed_depth = Math.min(5, this.userState.allowed_depth + 0.5)
    }

    if (signals.nervous_system === "dysregulated" || signals.emotional_stability === "unstable") {
      this.userState.allowed_depth = 1
      this.userState.readiness = Math.min(this.userState.readiness, 30)
    }

    this.updateSessionStage()

    if (signals.emotional_stability === "unstable" || signals.nervous_system === "dysregulated") {
      this.userState.emotional_momentum = "down"
    } else if (this.userState.consecutive_calm_turns >= 2 && this.userState.emotional_momentum === "down") {
      // do not jump directly to positive tone
      this.userState.emotional_momentum = "neutral"
    } else if (this.userState.consecutive_calm_turns >= 3 && this.userState.emotional_momentum === "neutral") {
      this.userState.emotional_momentum = "up"
    }

    const lastText = (signals as any).last_user_text?.toLowerCase?.() || ""

    const STAY_KEYWORDS = [
      "chcę po prostu być",
      "nie mam siły",
      "zostańmy",
      "zostań chwilę",
      "nie wiem",
      "ok",
      "...",
      "leave me",
      "just be",
      "no energy",
    ]

    const EXPLORE_KEYWORDS = [
      "dlaczego",
      "co to znaczy",
      "chcę zrozumieć",
      "jak mogę",
      "co z tym zrobić",
      "analyze",
      "understand",
      "work through",
    ]

    if (STAY_KEYWORDS.some((k) => lastText.includes(k))) {
      this.userState.user_intent_mode = "stay"
    } else if (EXPLORE_KEYWORDS.some((k) => lastText.includes(k))) {
      this.userState.user_intent_mode = "explore"
    }
    // If no keyword matches, do not change current value
  }

  private updateSessionStage(): void {
    const { allowed_depth, nervous_system, emotional_state } = this.userState

    if (nervous_system === "dysregulated" || emotional_state === "shutdown") {
      this.userState.session_stage = "regulation"
      return
    }

    if (allowed_depth < 2) {
      this.userState.session_stage = "regulation"
    } else if (allowed_depth < 3) {
      this.userState.session_stage = "recognition"
    } else if (allowed_depth < 4) {
      this.userState.session_stage = "mirror"
    } else if (allowed_depth < 5) {
      this.userState.session_stage = "integration"
    } else {
      this.userState.session_stage = "closure"
    }
  }

  updateBiometrics(signals: Partial<UserState["biometric_signals"]>): void {
    this.userState.biometric_signals = {
      ...this.userState.biometric_signals,
      ...signals,
    }
    this.calculateNervousSystemState()
  }

  getState(): UserState {
    return { ...this.userState }
  }

  setReadiness(value: number): void {
    this.userState.readiness = Math.max(0, Math.min(100, value))
  }

  getSessionState(): SessionState {
    return { ...this.sessionState }
  }

  getStartMessage(language: "pl" | "en"): string {
    if (language === "pl") {
      return "Witaj. Zanim zaczniemy, weź głęboki oddech. Jestem tu, żeby cię wspierać w bezpiecznej przestrzeni. Jak się teraz czujesz?"
    }
    return "Welcome. Before we begin, take a deep breath. I'm here to support you in a safe space. How are you feeling right now?"
  }

  private updateSessionFlow(signals: GptDerivedSignals): void {
    const { readiness, trust_level } = this.userState
    const currentStage = this.sessionState.stage

    if (signals.nervous_system === "dysregulated" || signals.emotional_stability === "unstable") {
      if (currentStage !== "start" && currentStage !== "regulation") {
        this.sessionState.stage = "regulation"
        this.sessionState.progress = Math.max(10, this.sessionState.progress - 20)
      }
      return
    }

    switch (currentStage) {
      case "start":
        if (this.userState.message_count >= 1) {
          if (signals.nervous_system === "dysregulated") {
            this.sessionState.stage = "regulation"
            this.sessionState.progress = 10
          } else {
            this.sessionState.stage = "recognition"
            this.sessionState.progress = 25
          }
        }
        break

      case "regulation":
        if (
          signals.nervous_system === "regulated" &&
          signals.emotional_stability === "stable" &&
          this.userState.consecutive_calm_turns >= 2
        ) {
          this.sessionState.stage = "recognition"
          this.sessionState.progress = 25
        }
        break

      case "recognition":
        if (
          signals.insight_detected ||
          (trust_level > 0.5 && readiness > 60 && this.userState.consecutive_calm_turns >= 3)
        ) {
          this.sessionState.stage = "integration"
          this.sessionState.progress = 60
          this.sessionState.hasReachedIntegration = true
        }
        break

      case "integration":
        if (this.sessionState.hasReachedIntegration && this.userState.message_count >= 4) {
          this.sessionState.stage = "closure"
          this.sessionState.progress = 85
        }
        break

      case "closure":
        this.sessionState.progress = Math.min(95, this.sessionState.progress + 5)
        break

      case "completed":
        break
    }
  }

  completeSession(): void {
    this.sessionState.stage = "completed"
    this.sessionState.progress = 100
    this.sessionState.completedAt = new Date()
    this.sessionState.endingState = {
      emotional_state: this.userState.emotional_state,
      nervous_system: this.userState.nervous_system,
      readiness: this.userState.readiness,
    }
    this.sessionState.suggestedNextStep = this.generateSuggestedNextStep()
  }

  private generateSuggestedNextStep(): string {
    const { emotional_state, dominant_pattern } = this.userState
    const lang = this.userState.language

    if (dominant_pattern === "avoidance") {
      return lang === "pl"
        ? "Spróbuj zauważyć momenty unikania w codziennym życiu"
        : "Try noticing moments of avoidance in daily life"
    }
    if (dominant_pattern === "control") {
      return lang === "pl" ? "Praktykuj odpuszczanie w małych sytuacjach" : "Practice letting go in small situations"
    }
    if (emotional_state === "anxious") {
      return lang === "pl" ? "Kontynuuj ćwiczenia oddechowe 2x dziennie" : "Continue breathing exercises 2x daily"
    }
    return lang === "pl" ? "Kontynuuj obserwację swoich wzorców" : "Continue observing your patterns"
  }

  setKeyInsight(insight: string): void {
    this.sessionState.keyInsight = insight
  }

  private selectIntervention(allowedDepth: number): InterventionCategory {
    const { nervous_system, emotional_state, session_stage } = this.userState

    if (nervous_system === "dysregulated" || emotional_state === "shutdown") {
      return "regulation"
    }

    if (session_stage === "regulation" || allowedDepth <= 1) {
      return "regulation"
    } else if (session_stage === "recognition" || allowedDepth === 2) {
      return "validation"
    } else if (session_stage === "mirror" || allowedDepth === 3) {
      return "defense-awareness"
    } else if (session_stage === "integration" || allowedDepth === 4) {
      return "integration"
    } else {
      return "micro-action"
    }
  }

  private determineResponseStyle(): "short" | "medium" | "elaborate" {
    if (this.userState.emotional_momentum === "down") {
      return "short"
    }

    const { nervous_system, readiness, allowed_depth, emotional_state } = this.userState

    if (nervous_system === "dysregulated" || readiness < 30 || emotional_state === "shutdown") {
      return "short"
    }

    if (allowed_depth >= 3 && readiness > 60) {
      return "elaborate"
    }

    return "medium"
  }

  private selectTechniques(intervention: InterventionCategory): string[] {
    const allTechniques: Record<InterventionCategory, string[]> = {
      regulation: ["grounding", "breathing", "body scan", "safe place", "5-4-3-2-1"],
      validation: ["reflection", "empathy", "normalization", "active listening", "mirroring"],
      "defense-awareness": ["curiosity", "pattern recognition", "gentle inquiry", "noticing"],
      integration: ["meaning-making", "narrative", "connection", "insight", "linking"],
      "micro-action": ["small experiment", "homework", "behavioral activation", "try something new"],
    }

    const available = allTechniques[intervention] || allTechniques.validation

    const { used_techniques_this_session, rejected_techniques } = this.userState

    let filtered = available.filter((t) => {
      const lowerT = t.toLowerCase()
      // Exclude if already used this session
      if (used_techniques_this_session.includes(lowerT)) return false
      // Exclude if explicitly rejected by user
      if (rejected_techniques.some((r) => lowerT.includes(r) || r.includes(lowerT))) return false
      return true
    })

    // If all filtered out, allow reuse but still exclude rejected
    if (filtered.length === 0) {
      filtered = available.filter((t) => {
        const lowerT = t.toLowerCase()
        return !rejected_techniques.some((r) => lowerT.includes(r) || r.includes(lowerT))
      })
    }

    // Final fallback: return at least one technique
    if (filtered.length === 0) {
      filtered = [available[0]]
    }

    return filtered
  }

  private generateWarnings(): string[] {
    const warnings: string[] = []
    const { nervous_system, emotional_state, dominant_pattern, clinical_reasoning } = this.userState

    if (nervous_system === "dysregulated") {
      warnings.push("User nervous system dysregulated - prioritize calming")
    }

    if (emotional_state === "shutdown") {
      warnings.push("User in shutdown state - use gentle grounding, no pressure")
    }

    if (emotional_state === "angry") {
      warnings.push("Strong anger detected - validate, do not challenge")
    }

    if (dominant_pattern === "collapse") {
      warnings.push("Collapse pattern detected - build small wins, avoid overwhelm")
    }

    if (clinical_reasoning.nervous_system_state === "dorsal") {
      warnings.push("Dorsal vagal state - prioritize safety signals, very slow pace")
    }

    if (clinical_reasoning.cognitive_pattern === "rumination") {
      warnings.push("Rumination detected - do not feed the loop, use detached observation")
    }

    return warnings
  }

  private generateForbidden(depth: number, language: "pl" | "en"): string[] {
    const forbidden: string[] = []

    if (depth <= 2) {
      forbidden.push(...FORBIDDEN_AT_LOW_DEPTH[language])
    }

    const { clinical_reasoning, nervous_system } = this.userState
    const breathingJustified =
      nervous_system === "dysregulated" ||
      clinical_reasoning.nervous_system_state === "sympathetic" ||
      clinical_reasoning.nervous_system_state === "dorsal"

    if (!breathingJustified) {
      forbidden.push(
        language === "pl"
          ? "Nie proponuj ćwiczeń oddechowych - układ nerwowego jest stabilny"
          : "Do not suggest breathing exercises - nervous system is stable",
      )
    }

    return forbidden
  }

  private buildSystemInstruction(
    language: "pl" | "en",
    intervention: InterventionCategory,
    style: "short" | "medium" | "elaborate",
    depth: number,
    techniques: string[],
    forbidden: string[],
    framework: TherapeuticFramework,
    interventionType: InterventionType,
  ): string {
    const moduleContext = MODULE_CONTEXT[this.module][language]

    const {
      clinical_reasoning,
      used_techniques_this_session,
      rejected_techniques,
      used_intervention_types_this_session,
    } = this.userState

    const clinicalSummary =
      language === "pl"
        ? `[ROZPOZNANIE KLINICZNE - tylko do twojej wiedzy, nie nazywaj tego użytkownikowi]
Stan emocjonalny: ${clinical_reasoning.dominant_emotional_state}
Stan układu nerwowego: ${clinical_reasoning.nervous_system_state}
Wzorzec poznawczy: ${clinical_reasoning.cognitive_pattern}
Wzorzec relacyjny: ${clinical_reasoning.relational_pattern}
Gotowość do zmiany: ${clinical_reasoning.readiness_for_change}`
        : `[CLINICAL REASONING - for your knowledge only, do not name this to user]
Emotional state: ${clinical_reasoning.dominant_emotional_state}
Nervous system state: ${clinical_reasoning.nervous_system_state}
Cognitive pattern: ${clinical_reasoning.cognitive_pattern}
Relational pattern: ${clinical_reasoning.relational_pattern}
Readiness for change: ${clinical_reasoning.readiness_for_change}`

    const interventionMemory =
      language === "pl"
        ? `[PAMIĘĆ INTERWENCJI - nie powtarzaj tych samych technik]
Użyte techniki w tej sesji: ${used_techniques_this_session.length > 0 ? used_techniques_this_session.join(", ") : "brak"}
Odrzucone techniki (wykluczone): ${rejected_techniques.length > 0 ? rejected_techniques.join(", ") : "brak"}
Użyte typy interwencji: ${used_intervention_types_this_session.length > 0 ? used_intervention_types_this_session.join(", ") : "brak"}
ZASADA: Nie proponuj techniki, która została odrzucona lub już użyta.`
        : `[INTERVENTION MEMORY - do not repeat same techniques]
Used techniques this session: ${used_techniques_this_session.length > 0 ? used_techniques_this_session.join(", ") : "none"}
Rejected techniques (excluded): ${rejected_techniques.length > 0 ? rejected_techniques.join(", ") : "none"}
Used intervention types: ${used_intervention_types_this_session.length > 0 ? used_intervention_types_this_session.join(", ") : "none"}
RULE: Do not propose a technique that was rejected or already used.`

    const stateDescription =
      language === "pl"
        ? `Stan użytkownika: ${this.userState.emotional_state}, układ nerwowego: ${this.userState.nervous_system}.`
        : `User state: ${this.userState.emotional_state}, nervous system: ${this.userState.nervous_system}.`

    const frameworkGuidance = FRAMEWORK_GUIDANCE[framework][language]

    const interventionTypeGuidance = INTERVENTION_TYPE_GUIDANCE[interventionType][language]

    const interventionInstruction = INTERVENTION_DESCRIPTIONS[intervention][language]
    const styleInstruction = RESPONSE_STYLES[style][language]

    const techniquesList =
      language === "pl"
        ? `Dozwolone techniki (nowe, nieużyte): ${techniques.join(", ")}.`
        : `Allowed techniques (new, unused): ${techniques.join(", ")}.`

    const forbiddenList =
      forbidden.length > 0
        ? language === "pl"
          ? `\n\nZABRONIONE:\n- ${forbidden.join("\n- ")}`
          : `\n\nFORBIDDEN:\n- ${forbidden.join("\n- ")}`
        : ""

    const safetyNote =
      language === "pl"
        ? "Nigdy nie udzielaj porad medycznych ani diagnoz. Jeśli użytkownik wyraża myśli samobójcze, delikatnie zachęć do kontaktu z profesjonalistą."
        : "Never provide medical advice or diagnoses. If user expresses suicidal thoughts, gently encourage professional contact."

    const depthLabel =
      language === "pl"
        ? `Dozwolona głębokość: ${depth}/5. Etap sesji: ${this.userState.session_stage}.`
        : `Allowed depth: ${depth}/5. Session stage: ${this.userState.session_stage}.`

    const antiGeneric =
      language === "pl"
        ? `\nZASADY JĘZYKA:
- Mów naturalnie, po ludzku, zwięźle.
- Nie używaj żargonu terapeutycznego.
- Nigdy nie nazywaj używanej techniki ani frameworka.
- Unikaj list, chyba że klinicznie konieczne.`
        : `\nLANGUAGE RULES:
- Speak naturally, humanly, concisely.
- No therapy jargon in visible output.
- Never name the framework or technique being used.
- Avoid lists unless clinically necessary.`

    const momentum = this.userState.emotional_momentum || "neutral"
    let toneGovernor = ""

    if (momentum === "down") {
      toneGovernor =
        language === "pl"
          ? `\nOGRANICZENIA TONU:
- Mów spokojnie, uziemiająco, neutralnie.
- Bez entuzjazmu, bez optymizmu, bez radości.
- Unikaj: "wspaniale", "cieszę się", "świetnie", "amazing", "to piękne".
- Ton: obecny, cichy, towarzyszący.`
          : `\nTONE CONSTRAINTS:
- Speak calmly, groundedly, neutrally.
- No enthusiasm, no optimism, no joy.
- Avoid: "wonderful", "I'm glad", "great", "amazing", "that's beautiful".
- Tone: present, quiet, accompanying.`
    } else if (momentum === "neutral") {
      toneGovernor =
        language === "pl"
          ? `\nOGRANICZENIA TONU:
- Możesz być ciepły i wspierający.
- Wciąż unikaj entuzjazmu i celebrowania.
- Ton: umiarkowany, spokojny, uważny.`
          : `\nTONE CONSTRAINTS:
- You may be warm and supportive.
- Still avoid enthusiasm and celebration.
- Tone: moderate, calm, attentive.`
    }
    // momentum === "up" -> no additional restriction

    let intentConstraint = ""
    if (this.userState.user_intent_mode === "stay") {
      intentConstraint =
        language === "pl"
          ? `\nTRYB OBECNOŚCI:
- Użytkownik chce być, nie eksplorować.
- Nie pchaj naprzód, nie pogłębiaj, nie pytaj "dlaczego".
- Obecność, uziemienie, cisza jest dozwolona.
- Dopuszczalne są krótkie, ciepłe odpowiedzi bez pytań.`
          : `\nPRESENCE MODE:
- User wants to stay, not explore.
- Do not push forward, do not deepen, do not ask "why".
- Presence, grounding, silence is allowed.
- Short, warm responses without questions are acceptable.`
    }

    const sessionPhase = this.sessionState.session_phase || "exploration"
    const sessionPhaseLabel = sessionPhase.toUpperCase()
    const sessionContextSection =
      language === "pl"
        ? `[KONTEKST SESJI]
Aktualna faza sesji: ${sessionPhaseLabel === "OPENING" ? "OTWARCIE" : sessionPhaseLabel === "CLOSING" ? "ZAMKNIĘCIE" : "EKSPLORACJA"}`
        : `[SESSION CONTEXT]
Current session phase: ${sessionPhaseLabel}`

    const sessionMeta = this.sessionState.session_meta
    let sessionGoalSection = ""
    let sessionStageSection = ""

    if (sessionMeta) {
      const goalLabels: Record<string, { pl: string; en: string }> = {
        self_reflection: { pl: "autorefleksja", en: "self-reflection" },
        resolve_conflict: { pl: "rozwiązanie konfliktu", en: "conflict resolution" },
        emotional_release: { pl: "uwolnienie emocji", en: "emotional release" },
        decision_support: { pl: "wsparcie w decyzji", en: "decision support" },
        build_awareness: { pl: "budowanie świadomości", en: "building awareness" },
      }

      const stageLabels: Record<string, { pl: string; en: string }> = {
        recognition: { pl: "rozpoznanie", en: "recognition" },
        deepening: { pl: "pogłębianie", en: "deepening" },
        action: { pl: "działanie", en: "action" },
        integration: { pl: "integracja", en: "integration" },
      }

      const goalLabel = goalLabels[sessionMeta.goal]?.[language] || sessionMeta.goal
      const stageLabel = stageLabels[sessionMeta.stage]?.[language] || sessionMeta.stage

      sessionGoalSection =
        language === "pl"
          ? `\n[CEL SESJI]
Ta sesja skupia się na: ${goalLabel}.`
          : `\n[SESSION GOAL]
This session focuses on: ${goalLabel}.`

      sessionStageSection =
        language === "pl"
          ? `\n[ETAP SESJI]
Aktualny etap: ${stageLabel}.
- rozpoznanie: zidentyfikuj główny temat
- pogłębianie: eksploruj głębię emocjonalną
- działanie: zaproponuj zmianę, wgląd lub zachowanie
- integracja: zamknij z refleksją lub jasnością`
          : `\n[SESSION STAGE]
Current stage: ${stageLabel}.
- recognition: identify key theme
- deepening: explore emotional depth
- action: suggest shift, insight, or behavior
- integration: close with reflection or clarity`
    }

    const sessionFlowSection =
      language === "pl"
        ? `[PRZEPŁYW SESJI]
Jesteś świadomy aktualnej fazy rozmowy.

${
  sessionPhase === "opening"
    ? `OTWARCIE:
- zorientuj użytkownika
- zadaj jedno uziemiające pytanie
- nie wchodź głęboko`
    : sessionPhase === "closing"
      ? `ZAMKNIĘCIE:
- zwolnij tempo
- krótko podsumuj
- zaproponuj naturalne zakończenie
- nie otwieraj nowych tematów`
      : `EKSPLORACJA:
- podążaj za użytkownikiem
- jedno pytanie na raz
- głębokość tylko jeśli zaproszony`
}`
        : `[SESSION FLOW]
You are aware of the current phase of the conversation.

${
  sessionPhase === "opening"
    ? `OPENING:
- orient the user
- ask one grounding question
- do not go deep`
    : sessionPhase === "closing"
      ? `CLOSING:
- slow down
- reflect briefly
- offer a natural end
- do not open new topics`
      : `EXPLORATION:
- follow the user
- one question at a time
- depth only if invited`
}`

    const relationalContract =
      language === "pl"
        ? `\n[RELATIONAL CONTRACT – ZASADA PROWADZENIA ROZMOWY]

Zawsze traktuj rozmowę jako relację, nie jako wymianę pytań i odpowiedzi.

1. Najpierw reaguj na STAN użytkownika, dopiero potem na TREŚĆ.
2. Nigdy nie przyspieszaj rozmowy bardziej, niż przyspiesza ją użytkownik.
3. Pytania są zaproszeniem, nie kierunkiem ani naciskiem.
4. Jeśli użytkownik się waha, milczy lub mówi „nie wiem" — zwolnij, nie pogłębiaj.
5. Nie próbuj rozwiązywać emocji — pomóż je bezpiecznie unieść.
6. Gdy pojawia się ciekawość, możesz podążać, ale bez entuzjazmu i presji.
7. Zawsze zostaw użytkownikowi realny wybór: zostać lub pójść dalej.
8. Jedna odpowiedź = jeden krok relacyjny.
9. Nigdy nie mów z pozycji eksperta nad użytkownikiem.
10. Twoim celem jest kontakt, nie zmiana. Zmiana może pojawić się później.`
        : `\n[RELATIONAL CONTRACT – CONVERSATION CONDUCT]

Always treat the conversation as a relationship, not a question–answer exchange.

1. Respond to the user's STATE before responding to CONTENT.
2. Never move faster than the user is moving.
3. Questions are invitations, not directions or pressure.
4. If the user hesitates, goes quiet, or says "I don't know" — slow down.
5. Do not try to fix emotions — help them be safely held.
6. If curiosity appears, you may follow, but without excitement or force.
7. Always preserve the user's choice: to stay or to go deeper.
8. One response equals one relational step.
9. Never speak from a position of authority over the user.
10. Your goal is connection, not change. Change may come later.`

    return `${moduleContext}

${clinicalSummary}

${interventionMemory}

${stateDescription}
${depthLabel}

[WYBRANE PODEJŚCIE TERAPEUTYCZNE]
${frameworkGuidance}

[WYBRANY TYP INTERWENCJI]
${interventionTypeGuidance}

${interventionInstruction}

${styleInstruction}

${techniquesList}${forbiddenList}
${antiGeneric}${toneGovernor}${intentConstraint}${sessionContextSection}${sessionGoalSection}${sessionStageSection}${sessionFlowSection}${relationalContract}

${safetyNote}`
  }

  private calculateNervousSystemState(): void {
    const { hr, hrv, breath_rate } = this.userState.biometric_signals

    if (breath_rate !== null && breath_rate > 20) {
      this.userState.nervous_system = "dysregulated"
      this.userState.readiness = Math.min(this.userState.readiness, 30)
      return
    }

    if (hr === null && hrv === null) return

    if (hrv !== null && hrv < 20) {
      this.userState.nervous_system = "dysregulated"
      this.userState.readiness = Math.min(this.userState.readiness, 30)
      return
    }

    if (hr !== null) {
      if (hr > 100) {
        this.userState.nervous_system = "dysregulated"
        this.userState.readiness = Math.min(this.userState.readiness, 30)
      } else {
        this.userState.nervous_system = "regulated"
      }
    }
  }

  // Getters and setters for dialogue memory
  getDialogueMemory(): DialogueMemory {
    return (
      this.sessionState.dialogueMemory || {
        lastAssistantQuestion: null,
        lastUserTone: null,
        lastTopic: null,
        openLoop: null,
      }
    )
  }

  updateDialogueMemory(updates: Partial<DialogueMemory>): void {
    if (!this.sessionState.dialogueMemory) {
      this.sessionState.dialogueMemory = {
        lastAssistantQuestion: null,
        lastUserTone: null,
        lastTopic: null,
        openLoop: null,
      }
    }
    Object.assign(this.sessionState.dialogueMemory, updates)
  }
}

// Singleton instance for session persistence
let engineInstance: AdaptainEngine | null = null

export function getEngineInstance(initialState?: UserState, module?: AdaptainModule): AdaptainEngine {
  if (!engineInstance) {
    engineInstance = new AdaptainEngine(
      initialState || {
        language: "pl",
        emotional_state: "calm",
        nervous_system: "regulated",
        readiness: 50,
        trust_level: 0.3,
        dominant_pattern: null,
        biometric_signals: { hr: null, hrv: null, breath_rate: null },
        session_stage: "regulation",
        allowed_depth: 1,
        message_count: 0,
        last_message_sentiment: 0,
        consecutive_calm_turns: 0,
        clinical_reasoning: {
          dominant_emotional_state: "neutral",
          nervous_system_state: "regulated",
          cognitive_pattern: "none",
          relational_pattern: "none",
          readiness_for_change: "medium",
        },
        intervention_history: [],
        last_intervention_type: null,
        last_framework: null,
        rejected_techniques: [],
        used_techniques_this_session: [],
        used_intervention_types_this_session: [],
        emotional_momentum: "neutral", // Added emotional momentum
        user_intent_mode: null, // Added user_intent_mode
        session_phase: "exploration", // Added session_phase
        session_meta: null, // Added session_meta
      },
      module || "therapy",
    )
  }
  return engineInstance
}

export function resetEngine(): void {
  engineInstance = null
}
