export type KnowledgeDomain = "work" | "relationships" | "health" | "sport" | "money" | "self_regulation" | "general"

export type KnowledgePack = {
  id: string
  domain: KnowledgeDomain
  title_pl: string
  when_to_use_pl: string[]
  do_now_micro_step_pl: string
  suggested_questions_pl: string[]
  guardrails_pl: string[]
  playbook_steps_pl: string[]
  signals: {
    topic_keywords_pl: string[]
    decision_keywords_pl?: string[]
    avoidance_keywords_pl?: string[]
  }
}

export const KNOWLEDGE_PACKS: KnowledgePack[] = [
  {
    id: "work_overload_priorities",
    domain: "work",
    title_pl: "Przeciążenie i priorytety",
    when_to_use_pl: [
      "Masz za dużo zadań naraz",
      "Nie wiesz, od czego zacząć",
      "Czujesz presję czasu i chaos",
      "Odwlekasz start, bo lista przytłacza",
    ],
    do_now_micro_step_pl: "Wypisz 10 zadań i wybierz 3, które dają największy efekt dziś.",
    suggested_questions_pl: [
      "Które trzy rzeczy dadzą dziś największy efekt, jeśli je zrobisz?",
      "Co się realnie stanie, jeśli odpuścisz resztę na 24 godziny?",
      "Jaki jest pierwszy najmniejszy krok, który uruchomi działanie?",
    ],
    guardrails_pl: [
      "Nie próbuj planować całego tygodnia naraz.",
      "Nie wybieraj 3 priorytetów pod cudze emocje, tylko pod rezultat.",
      "Unikaj perfekcjonizmu na starcie, liczy się momentum.",
    ],
    playbook_steps_pl: [
      "Zrób szybki zrzut zadań na papier, bez porządkowania.",
      "Wybierz 3 priorytety: wpływ, termin, konsekwencje.",
      "Zetnij każde do wersji minimum, którą da się domknąć dziś.",
      "Ustaw timer 15 minut i zacznij od najłatwiejszego startu.",
    ],
    signals: {
      topic_keywords_pl: [
        "praca",
        "zadania",
        "termin",
        "deadline",
        "priorytety",
        "projekt",
        "obowiązki",
        "przeciążenie",
      ],
      avoidance_keywords_pl: ["odkładam", "prokrastynacja", "nie mogę zacząć", "nie umiem ruszyć"],
    },
  },
  {
    id: "work_conflict_boundary",
    domain: "work",
    title_pl: "Konflikt i granice w pracy",
    when_to_use_pl: [
      "Ktoś przekracza Twoje granice",
      "Masz napięcie w zespole",
      "Bierzesz na siebie za dużo",
      "Trudno Ci odmówić",
    ],
    do_now_micro_step_pl: "Napisz jedno zdanie odmowy i jedną alternatywę, którą możesz dać.",
    suggested_questions_pl: [
      "Co dokładnie chcesz zatrzymać, a co możesz dać w zamian?",
      "Jak brzmiałaby spokojna odmowa bez tłumaczeń?",
      "Jaka granica jest teraz najważniejsza do ochrony?",
    ],
    guardrails_pl: [
      "Nie eskaluj tonu, trzymaj się faktów i prośby.",
      "Nie składaj obietnic, których nie dowieziesz.",
      "Nie wchodź w długie uzasadnienia, jedno zdanie wystarczy.",
    ],
    playbook_steps_pl: [
      "Nazwij fakt: co się dzieje, bez oceniania.",
      "Powiedz granicę: czego nie bierzesz na siebie.",
      "Daj alternatywę: co możesz zrobić realnie.",
      "Zamknij prośbą: potwierdzenie lub wybór opcji.",
    ],
    signals: {
      topic_keywords_pl: ["szef", "zespół", "konflikt", "granice", "nadgodziny", "nacisk", "presja", "odmowa"],
      decision_keywords_pl: ["odmówić", "powiedzieć", "napisać", "ustalić"],
    },
  },
  {
    id: "relationships_conflict_repair",
    domain: "relationships",
    title_pl: "Kłótnia i naprawa rozmowy",
    when_to_use_pl: [
      "Pokłóciliście się i chcesz wrócić do rozmowy",
      "Chcesz przeprosić bez obrony",
      "Chcesz ustalić zasady dalszej rozmowy",
      "Jest napięcie, a Ty chcesz konkretu",
    ],
    do_now_micro_step_pl: "Powiedz jedno zdanie: przepraszam za ton i chcę usłyszeć, co było trudne.",
    suggested_questions_pl: [
      "Co w moich słowach było dla Ciebie najbardziej raniące?",
      "Czego teraz najbardziej potrzebujesz ode mnie w tej rozmowie?",
      "Czy możemy wrócić do tematu w spokojniejszym tonie za 10 minut?",
    ],
    guardrails_pl: [
      "Nie tłumacz się w pierwszym zdaniu, najpierw uznanie emocji.",
      "Nie oceniaj drugiej osoby, mów o swoim wpływie.",
      "Nie rób kilku tematów naraz, jeden wątek na raz.",
    ],
    playbook_steps_pl: [
      "Uznaj wpływ: przepraszam za ton lub formę.",
      "Zapytaj o odczucie: co było najtrudniejsze.",
      "Powiedz intencję: zależy mi na naprawie.",
      "Ustal krok: jedna rzecz, którą zmieniasz w rozmowie.",
    ],
    signals: {
      topic_keywords_pl: ["partner", "kłótnia", "relacja", "rozmowa", "rani", "przepraszam", "związek"],
      avoidance_keywords_pl: ["nie rozumie", "zawsze", "nigdy", "ucieka", "atak"],
    },
  },
  {
    id: "relationships_boundaries_security",
    domain: "relationships",
    title_pl: "Granice i poczucie bezpieczeństwa",
    when_to_use_pl: [
      "Czujesz niepewność w relacji",
      "Wchodzisz w kontrolę albo zazdrość",
      "Potrzebujesz jasnych ustaleń",
      "Trudno Ci powiedzieć o potrzebach",
    ],
    do_now_micro_step_pl: "Nazwij jedną potrzebę i poproś o jedną konkretną rzecz na dziś.",
    suggested_questions_pl: [
      "Co sprawiłoby, że poczułbyś się dziś bezpieczniej w relacji?",
      "Jaka jedna rzecz jest dla Ciebie teraz granicą?",
      "Co jest Twoją potrzebą, zanim przejdziesz do pretensji?",
    ],
    guardrails_pl: [
      "Nie myl potrzeby z żądaniem, proś o rzecz możliwą.",
      "Nie czytaj w myślach, dopytaj o intencję.",
      "Nie rób testów i gier, mów wprost.",
    ],
    playbook_steps_pl: [
      "Zatrzymaj impuls kontroli i nazwij emocję.",
      "Oddziel fakt od interpretacji.",
      "Powiedz potrzebę w jednym zdaniu.",
      "Poproś o konkretną rzecz na dziś, bez negocjowania całego świata.",
    ],
    signals: {
      topic_keywords_pl: ["zazdrość", "niepewność", "granice", "bezpieczeństwo", "zaufanie", "kontrola", "lęk"],
      decision_keywords_pl: ["powiedzieć", "poprosić", "ustalić", "granica"],
    },
  },
  {
    id: "health_sleep_protocol",
    domain: "health",
    title_pl: "Sen i wieczorny protokół",
    when_to_use_pl: [
      "Wieczorem rośnie pobudzenie",
      "Masz trudność z zaśnięciem",
      "Sen się rozjeżdża przez telefon lub stres",
      "Chcesz prostą rutynę na dziś",
    ],
    do_now_micro_step_pl: "Ustaw 30 minut bez ekranu i przygotuj jedną spokojną czynność.",
    suggested_questions_pl: [
      "Co najbardziej wybija Cię ze snu: ekran, myśli czy napięcie w ciele?",
      "Jaki jest jeden nawyk, który możesz uprościć dziś wieczorem?",
      "Na ile realne jest 30 minut bez ekranu dziś, w skali 1–10?",
    ],
    guardrails_pl: [
      "Nie próbuj naprawiać całego snu w jeden wieczór.",
      "Nie wprowadzaj 5 nowych nawyków naraz, tylko jeden.",
      "Unikaj oceniania siebie, wróć do prostoty.",
    ],
    playbook_steps_pl: [
      "Zamknij bodźce: światło, ekran, powiadomienia.",
      "Zrób przejście: prysznic, herbata, porządek 5 minut.",
      "Rozładuj głowę: 3 zdania w notatniku.",
      "Zrób sygnał snu: oddech lub rozluźnianie szczęki.",
    ],
    signals: {
      topic_keywords_pl: ["sen", "zasypianie", "wieczór", "bezsenność", "pobudzenie", "telefon", "ekran"],
      avoidance_keywords_pl: ["scroll", "przewijam", "nie mogę zasnąć"],
    },
  },
  {
    id: "sport_consistency_plan",
    domain: "sport",
    title_pl: "Regularność treningu i plan minimum",
    when_to_use_pl: [
      "Nie trzymasz ciągłości",
      "Zaczynasz zbyt ambitnie i odpadasz",
      "Brakuje Ci prostego planu",
      "Masz problem z motywacją",
    ],
    do_now_micro_step_pl: "Ustal plan minimum: 12 minut ruchu dziś, bez negocjacji.",
    suggested_questions_pl: [
      "Jaki jest minimalny trening, który zrobisz nawet w gorszy dzień?",
      "Co najczęściej Cię wybija: czas, zmęczenie czy brak planu?",
      "Jaką jedną przeszkodę możesz usunąć dziś przed treningiem?",
    ],
    guardrails_pl: [
      "Nie podnoś intensywności, dopóki nie masz ciągłości.",
      "Nie mierz sukcesu tylko ciężarem, mierz obecnością.",
      "Nie rób planu idealnego, rób plan wykonalny.",
    ],
    playbook_steps_pl: [
      "Wybierz plan minimum na 7 dni.",
      "Ustal jedną stałą porę lub stały wyzwalacz.",
      "Zredukuj tarcie: strój, miejsce, sprzęt gotowe.",
      "Zamknij trening jednym zdaniem: zrobiłem minimum, to się liczy.",
    ],
    signals: {
      topic_keywords_pl: ["trening", "sport", "siłownia", "kondycja", "motywacja", "plan", "regularność"],
      decision_keywords_pl: ["zacząć", "wrócić", "ustalić", "plan minimum"],
    },
  },
  {
    id: "money_spending_control",
    domain: "money",
    title_pl: "Kontrola wydatków i decyzje zakupowe",
    when_to_use_pl: [
      "Wydajesz impulsywnie",
      "Masz napięcie przy decyzjach finansowych",
      "Chcesz budżet bez przesady",
      "Nie wiesz, gdzie uciekają pieniądze",
    ],
    do_now_micro_step_pl: "Spisz 5 ostatnich wydatków i oznacz 1 do wycięcia na tydzień.",
    suggested_questions_pl: [
      "Który wydatek daje najmniej wartości względem kosztu?",
      "Czy to kupujesz, żeby coś poczuć, czy żeby coś mieć?",
      "Jaki limit tygodniowy jest realny, nie idealny?",
    ],
    guardrails_pl: [
      "Nie karz się za wydatki, tylko wprowadzaj ograniczenie jednym ruchem.",
      "Nie tnij wszystkiego naraz, zmień jedną kategorię.",
      "Unikaj decyzji finansowych w silnych emocjach.",
    ],
    playbook_steps_pl: [
      "Złap dane: 5 ostatnich wydatków.",
      "Wybierz 1 kategorię do ograniczenia na tydzień.",
      "Ustal limit i prostą regułę zakupową.",
      "Zamień impuls: 10 minut przerwy przed decyzją.",
    ],
    signals: {
      topic_keywords_pl: ["pieniądze", "budżet", "wydatki", "zakupy", "oszczędzanie", "dług", "finanse"],
      decision_keywords_pl: ["kupić", "wydać", "oszczędzić", "limit"],
      avoidance_keywords_pl: ["nie kontroluję", "znowu wydałem", "impuls"],
    },
  },
  {
    id: "self_regulation_anxiety_body_loop",
    domain: "self_regulation",
    title_pl: "Lęk i pętla ciało-myśli",
    when_to_use_pl: [
      "Masz ścisk w klatce lub napięcie",
      "Czujesz narastający lęk",
      "Chcesz regulacji bez teorii",
      "Trudno Ci się zatrzymać",
    ],
    do_now_micro_step_pl: "Zrób 6 spokojnych wydechów, dłuższych niż wdechy, i rozluźnij szczękę.",
    suggested_questions_pl: [
      "Gdzie w ciele czujesz to najmocniej, w jednym miejscu?",
      "Na ile intensywne jest napięcie teraz, w skali 1–10?",
      "Co jest jedną rzeczą, którą możesz odłożyć na 20 minut?",
    ],
    guardrails_pl: [
      "Jeśli pojawia się ból w klatce lub duszność, traktuj to poważnie i szukaj pomocy medycznej.",
      "Nie walcz z odczuciem siłą, wróć do oddechu i kontaktu z ciałem.",
      "Unikaj podejmowania dużych decyzji w piku napięcia.",
    ],
    playbook_steps_pl: [
      "Zrób wydech dłuższy niż wdech, 6 powtórzeń.",
      "Opuść barki i rozluźnij szczękę na 10 sekund.",
      "Nazwij 3 rzeczy, które widzisz, żeby wrócić do tu i teraz.",
      "Wybierz jeden najmniejszy krok, który obniży napięcie o 5 procent.",
    ],
    signals: {
      topic_keywords_pl: ["lęk", "panika", "napięcie", "ścisk", "klatka", "szczęka", "oddech", "niepokój"],
      avoidance_keywords_pl: ["nie dam rady", "zaraz", "muszę", "boję się"],
    },
  },
  {
    id: "general_decision_tradeoff",
    domain: "general",
    title_pl: "Punkt decyzyjny i trade-off",
    when_to_use_pl: [
      "Masz wybór między dwiema opcjami",
      "Czujesz napięcie decyzyjne",
      "Boisz się konsekwencji",
      "Utknąłeś w analizie",
    ],
    do_now_micro_step_pl: "Wypisz 2 opcje i po 2 konsekwencje: dziś i za miesiąc.",
    suggested_questions_pl: [
      "Jaki jest koszt niepodjęcia decyzji przez kolejne 7 dni?",
      "Co wybierasz, jeśli priorytetem jest spokój, a nie perfekcja?",
      "Która opcja jest odwracalna, a która nie?",
    ],
    guardrails_pl: [
      "Nie szukaj decyzji idealnej, szukaj decyzji wystarczająco dobrej.",
      "Nie mieszaj wartości i strachu w jednym zdaniu, rozdziel je.",
      "Unikaj decyzji pod presją natychmiastowej ulgi.",
    ],
    playbook_steps_pl: [
      "Zapisz dwie opcje w prostych słowach.",
      "Dopisz konsekwencję dziś i za miesiąc dla każdej.",
      "Wybierz kryterium: spokój, wynik, relacja, zdrowie.",
      "Zrób mikro-test: mały ruch w stronę opcji, bez zobowiązań.",
    ],
    signals: {
      topic_keywords_pl: ["decyzja", "wybór", "opcje", "wątpliwości", "analiza", "ryzyko"],
      decision_keywords_pl: ["wybrać", "zdecydować", "co robić", "czy"],
    },
  },
  {
    id: "general_clarify_narrow",
    domain: "general",
    title_pl: "Doprecyzuj i zawęź temat",
    when_to_use_pl: [
      "Temat jest szeroki i rozlany",
      "Skaczesz między wątkami",
      "Nie wiesz, od czego zacząć rozmowę",
      "Chcesz szybko dojść do sedna",
    ],
    do_now_micro_step_pl: "Wybierz jeden wątek i nazwij go w 4 słowach.",
    suggested_questions_pl: [
      "Jeśli wybierzesz jeden wątek, który jest najpilniejszy, to który?",
      "Co jest teraz najtrudniejsze: myśli, emocje czy działanie?",
      "Jaki był jeden moment, który uruchomił ten stan?",
    ],
    guardrails_pl: [
      "Nie rozwiązuj pięciu tematów naraz, wybierz jeden.",
      "Nie idź w szczegóły od razu, najpierw nazwa problemu.",
      "Unikaj ocen, trzymaj się opisu.",
    ],
    playbook_steps_pl: [
      "Zawęź do jednego wątku na teraz.",
      "Nazwij go krótko i konkretnie.",
      "Określ cel: ulga, jasność czy działanie.",
      "Zrób pierwszy krok zgodny z celem.",
    ],
    signals: {
      topic_keywords_pl: ["nie wiem", "wszystko", "chaos", "rozlany", "za dużo", "wiele rzeczy"],
      avoidance_keywords_pl: ["nie potrafię", "nie mam siły", "nie ogarniam"],
    },
  },
  // v812: General reflection fallback pack
  {
    id: "general_reflection_fallback",
    domain: "general",
    title_pl: "Refleksja i pogłębienie",
    when_to_use_pl: [
      "Użytkownik mówi o swoich uczuciach lub doświadczeniach",
      "Nie ma jasnego dopasowania do konkretnego tematu",
      "Potrzebna jest ogólna refleksja terapeutyczna",
      "Chcesz pogłębić rozmowę",
    ],
    do_now_micro_step_pl: "Odzwierciedl to, co słyszysz i zadaj jedno otwarte pytanie.",
    suggested_questions_pl: [
      "Co w tym jest dla Ciebie najtrudniejsze?",
      "Jak to wpływa na Twoje codzienne życie?",
      "Co chciałbyś, żeby się zmieniło?",
      "Kiedy ostatnio czułeś się inaczej w tej kwestii?",
    ],
    guardrails_pl: [
      "Nie dawaj rad zanim nie zrozumiesz sytuacji.",
      "Unikaj schematycznych fraz jak 'to normalne' lub 'rozumiem'.",
      "Bądź konkretny — nawiązuj do słów użytkownika.",
      "Jedno pytanie na turę, nie więcej.",
    ],
    playbook_steps_pl: [
      "Odzwierciedl emocje lub treść wypowiedzi.",
      "Zadaj jedno pogłębiające pytanie.",
      "Poczekaj na odpowiedź przed kontynuacją.",
      "Szukaj wzorców lub powtarzających się tematów.",
    ],
    signals: {
      topic_keywords_pl: [],
      avoidance_keywords_pl: [],
    },
  },
]

function normalize(text: string): string {
  return (text || "").toLowerCase()
}

function matchesAny(text: string, keywords: string[]): boolean {
  const t = normalize(text)
  for (const k of keywords) {
    if (t.includes(k)) return true
  }
  return false
}

export function selectKnowledgePack(args: {
  language: "pl" | "en"
  flowTopic?: unknown
  dominantTheme?: unknown
  osCoreContext?: any
  gptSignals?: unknown
  userText: string
}): KnowledgePack | null {
  const { osCoreContext, userText } = args

  try {
    const nextBestMove = osCoreContext?.next_best_move
    const decisionPoint = Boolean(osCoreContext?.decision_point_detected)

    if (nextBestMove === "stabilize") {
      return KNOWLEDGE_PACKS.find((p) => p.id === "self_regulation_anxiety_body_loop") || null
    }

    const topicText = [
      typeof args.flowTopic === "string" ? args.flowTopic : "",
      typeof args.dominantTheme === "string" ? args.dominantTheme : "",
      userText,
    ].join(" ")

    const workKeys = KNOWLEDGE_PACKS.find((p) => p.id === "work_overload_priorities")?.signals.topic_keywords_pl || []
    const relKeys =
      KNOWLEDGE_PACKS.find((p) => p.id === "relationships_conflict_repair")?.signals.topic_keywords_pl || []
    const sportKeys = KNOWLEDGE_PACKS.find((p) => p.id === "sport_consistency_plan")?.signals.topic_keywords_pl || []
    const moneyKeys = KNOWLEDGE_PACKS.find((p) => p.id === "money_spending_control")?.signals.topic_keywords_pl || []
    const sleepKeys = KNOWLEDGE_PACKS.find((p) => p.id === "health_sleep_protocol")?.signals.topic_keywords_pl || []
    const selfRegKeys =
      KNOWLEDGE_PACKS.find((p) => p.id === "self_regulation_anxiety_body_loop")?.signals.topic_keywords_pl || []

    if (matchesAny(topicText, selfRegKeys)) {
      return KNOWLEDGE_PACKS.find((p) => p.id === "self_regulation_anxiety_body_loop") || null
    }
    if (matchesAny(topicText, workKeys)) {
      return KNOWLEDGE_PACKS.find((p) => p.id === "work_overload_priorities") || null
    }
    if (matchesAny(topicText, relKeys)) {
      return KNOWLEDGE_PACKS.find((p) => p.id === "relationships_conflict_repair") || null
    }
    if (matchesAny(topicText, sportKeys)) {
      return KNOWLEDGE_PACKS.find((p) => p.id === "sport_consistency_plan") || null
    }
    if (matchesAny(topicText, moneyKeys)) {
      return KNOWLEDGE_PACKS.find((p) => p.id === "money_spending_control") || null
    }
    if (matchesAny(topicText, sleepKeys)) {
      return KNOWLEDGE_PACKS.find((p) => p.id === "health_sleep_protocol") || null
    }

    if (decisionPoint) {
      return KNOWLEDGE_PACKS.find((p) => p.id === "general_decision_tradeoff") || null
    }

    if (nextBestMove === "clarify" || nextBestMove === "narrow") {
      return KNOWLEDGE_PACKS.find((p) => p.id === "general_clarify_narrow") || null
    }

    // v812: Fallback to general reflection pack when no specific match
    // This ensures v781 knowledge pack injection is never completely inactive
    return KNOWLEDGE_PACKS.find((p) => p.id === "general_reflection_fallback") || null
  } catch {
    return null
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v934: EXPANDED THERAPEUTIC CONTEXT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const THERAPEUTIC_KNOWLEDGE_CONTEXT = {
  insightStructure: {
    levels: ["cognitive", "emotional", "somatic"] as const,
    instruction_pl: "Wykryj poziomy wglądu w wypowiedzi użytkownika: poznawczy (myśli, przekonania), emocjonalny (uczucia), somatyczny (ciało). Zaznacz każdy wykryty poziom.",
    instruction_en: "Detect insight levels in user's statement: cognitive (thoughts, beliefs), emotional (feelings), somatic (body). Tag each detected level.",
    examples: {
      cognitive: ["rozumiem, że...", "zdaję sobie sprawę", "myślę, że to dlatego"],
      emotional: ["czuję się...", "boję się", "jestem smutny/a"],
      somatic: ["czuję napięcie w...", "ściska mnie w klatce", "mam ciężar na barkach"]
    }
  },
  therapeuticPhases: {
    stages: ["RECOGNIZE", "DEEPEN", "REVEAL", "REFLECT", "INTEGRATE", "CLOSE"] as const,
    instruction_pl: "Identyfikuj aktualną fazę rozmowy i prowadź do następnej. RECOGNIZE: rozpoznanie tematu. DEEPEN: pogłębienie. REVEAL: dotarcie do sedna. REFLECT: refleksja. INTEGRATE: integracja. CLOSE: zamknięcie.",
    instruction_en: "Identify current conversation phase and guide toward next. RECOGNIZE: topic identification. DEEPEN: exploration. REVEAL: core issue emerges. REFLECT: meaning-making. INTEGRATE: connecting insights. CLOSE: session ending.",
    transitions: {
      "RECOGNIZE": "Ask clarifying questions to understand the issue",
      "DEEPEN": "Explore emotional and relational aspects",
      "REVEAL": "Gently name the core pattern or belief",
      "REFLECT": "Invite meaning-making and new perspectives",
      "INTEGRATE": "Connect insights to daily life",
      "CLOSE": "Summarize and acknowledge progress"
    }
  },
  sessionGoals: {
    types: ["venting", "understanding", "solving", "support", "integration"] as const,
    instruction_pl: "Rozpoznaj cel sesji użytkownika i dostosuj styl. VENTING: słuchaj bez rozwiązywania. UNDERSTANDING: pomagaj zrozumieć. SOLVING: wspieraj w szukaniu rozwiązań. SUPPORT: dawaj emocjonalne wsparcie. INTEGRATION: łącz wglądy w całość.",
    instruction_en: "Recognize user's session goal and adapt style. VENTING: listen without solving. UNDERSTANDING: help understand. SOLVING: support solution-finding. SUPPORT: provide emotional support. INTEGRATION: connect insights.",
    styleMapping: {
      "venting": "validating, minimal questions, reflect emotions",
      "understanding": "curious, ask 'why', explore patterns",
      "solving": "collaborative, brainstorm options, action-oriented",
      "support": "warm, affirming, emphasize strengths",
      "integration": "synthesizing, connect dots, celebrate progress"
    }
  }
}

export function buildExpandedTherapeuticContext(lang: "pl" | "en"): string {
  const ctx = THERAPEUTIC_KNOWLEDGE_CONTEXT
  const lines: string[] = []
  
  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push("THERAPEUTIC KNOWLEDGE FRAMEWORK (v934)")
  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push("")
  
  // Insight Structure
  lines.push("◆ INSIGHT STRUCTURE")
  lines.push(lang === "pl" ? ctx.insightStructure.instruction_pl : ctx.insightStructure.instruction_en)
  lines.push(`  Levels: ${ctx.insightStructure.levels.join(" | ")}`)
  lines.push("")
  
  // Therapeutic Phases
  lines.push("◆ THERAPEUTIC PHASES")
  lines.push(lang === "pl" ? ctx.therapeuticPhases.instruction_pl : ctx.therapeuticPhases.instruction_en)
  for (const [phase, action] of Object.entries(ctx.therapeuticPhases.transitions)) {
    lines.push(`  ${phase}: ${action}`)
  }
  lines.push("")
  
  // Session Goals
  lines.push("◆ SESSION GOALS")
  lines.push(lang === "pl" ? ctx.sessionGoals.instruction_pl : ctx.sessionGoals.instruction_en)
  for (const [goal, style] of Object.entries(ctx.sessionGoals.styleMapping)) {
    lines.push(`  ${goal.toUpperCase()}: ${style}`)
  }
  lines.push("")
  lines.push("═══════════════════════════════════════════════════════════════")
  
  return lines.join("\n")
}

export function formatKnowledgePackForPrompt(pack: KnowledgePack): string {
  const when = pack.when_to_use_pl
    .slice(0, 4)
    .map((x) => `- ${x}`)
    .join("\n")
  const steps = pack.playbook_steps_pl
    .slice(0, 6) // v934: increased from 5 to 6
    .map((x) => `- ${x}`)
    .join("\n")
  const qs = pack.suggested_questions_pl
    .slice(0, 4) // v934: increased from 3 to 4
    .map((x) => `- ${x}`)
    .join("\n")
  const guards = pack.guardrails_pl
    .slice(0, 4) // v934: increased from 3 to 4
    .map((x) => `- ${x}`)
    .join("\n")

  return `DOMAIN: ${pack.domain}
TITLE: ${pack.title_pl}

WHEN:
${when}

PLAYBOOK STEPS:
${steps}

MICRO STEP:
- ${pack.do_now_micro_step_pl}

QUESTION CANDIDATES:
${qs}

GUARDRAILS:
${guards}`
}
