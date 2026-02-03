/**
 * TherapeuticKnowledgeGraph.ts — v526
 *
 * Real scientific and psychological knowledge graph used by Adaptain OS
 * for human understanding, insight analysis, and behavioral explanation
 * across all domains (emotional, cognitive, relational, somatic, behavioral).
 *
 * GPT must use this data deterministically — not by inference — when
 * generating responses, reflections, or resolutions.
 */

export interface KnowledgeNode {
  id: string
  title: string
  type: "emotional" | "cognitive" | "relational" | "somatic" | "behavioral"
  description: string
  mechanisms: string[]
  causes: string[]
  symptoms: string[]
  impacts: string[]
  strategies: string[]
  scientificSources: string[]
}

export const TherapeuticKnowledgeGraph: KnowledgeNode[] = [
  {
    id: "fear_of_rejection",
    title: "Lęk przed odrzuceniem",
    type: "emotional",
    description:
      "Intensywny lęk przed odrzuceniem interpersonalnym, który prowadzi do unikania bliskości i nadmiernej uległości.",
    mechanisms: [
      "Wzmacnianie się negatywnego szlaku emocja → unikanie",
      "Hiperdostrażenie systemu nerwowego wobec sygnałów odrzucenia",
    ],
    causes: ["Niekonsystentna opieka w dzieciństwie", "Doświadczenia odrzucenia w relacjach wczesnodziecięcych"],
    symptoms: ["poczucie nieadekwatności", "unikanie konfliktów", "nadmierne dopasowywanie się"],
    impacts: [
      "utrudnienia w tworzeniu bliskich relacji",
      "redukcja autentyczności w kontaktach",
      "nasila wewnętrzny konflikt",
    ],
    strategies: [
      "Zastosowanie bezpiecznych relacji eksperymentalnych",
      "Mindful exposure do sytuacji trudnych",
      "Praca nad separacją wartości własnych od oceny innych",
    ],
    scientificSources: [
      "John Bowlby, Attachment and Loss",
      "Phillip R. Shaver & Mario Mikulincer, Attachment in Adulthood",
    ],
  },
  {
    id: "internal_critic",
    title: "Wewnętrzny Krytyk",
    type: "cognitive",
    description: "Automatyczny proces myślowy, który przejmuje negatywne komunikaty i krytykuje siebie.",
    mechanisms: [
      "Utrwalone negatywne wzorce myślenia",
      "Automatyczne błędne wnioskowanie",
      "Wewnętrzna narracja generująca dyskomfort",
    ],
    causes: ["Wewnętrzne internalizowanie krytyki z otoczenia", "Wzorce wychowawcze bazujące na ocenianiu"],
    symptoms: ["samokrytyka", "trudność w akceptacji własnych błędów"],
    impacts: ["spadek poczucia własnej wartości", "zahamowanie inicjatywy", "nasilona lękliwość"],
    strategies: [
      "Techniki CBT: identyfikacja myśli → kwestionowanie ich racji",
      "Ekspozycja na niekomfortowe myśli z uważnością",
      "Praktyka self-compassion (Neff)",
    ],
    scientificSources: [
      "Aaron T. Beck, Cognitive Therapy and the Emotional Disorders",
      "Kristin Neff, Self-Compassion",
    ],
  },
  {
    id: "attachment_avoidant",
    title: "Styl przywiązania unikowy",
    type: "relational",
    description: "Wzorzec relacyjny polegający na unikaniu intymności i emocjonalnej ekspresji w relacjach.",
    mechanisms: ["Tłumienie potrzeb emocjonalnych", "Regulacja emocji przez wycofanie"],
    causes: [
      "Brak reakcji opiekuna na potrzeby emocjonalne w dzieciństwie",
      "Nadmierna samodzielność jako strategia przetrwania",
    ],
    symptoms: ["trudność z intymnością", "emocjonalne dystansowanie"],
    impacts: ["ból w relacjach bliskich", "poczucie izolacji"],
    strategies: ["Małe kroki ekspresji emocji", "Bezpieczne wyrażanie potrzeb wobec zaufanych osób"],
    scientificSources: [
      "Mary Ainsworth, Patterns of Attachment",
      "Philip R. Shaver & Mario Mikulincer, Adult Attachment",
    ],
  },
  {
    id: "somatic_emotion_binding",
    title: "Somatyczne wiązanie emocji",
    type: "somatic",
    description:
      "Emocje manifestujące się w ciele (napięcie, ból, dyskomfort), związane z utrwalonymi wzorcami reakcji.",
    mechanisms: ["Długotrwałe napięcie mięśniowe", "Zaburzenia osi HPA w odpowiedzi na stres"],
    causes: [
      "Trauma cielesna lub chroniczne napięcie",
      "Brak integracji sygnałów cielesnych z doświadczeniem emocjonalnym",
    ],
    symptoms: ["ból w klatce piersiowej w odpowiedzi na stres", "napięcie karku / ramion"],
    impacts: ["upośledzona regulacja emocji", "przewlekły stres"],
    strategies: ["Techniki somatyczne (Porges / Levine)", "Świadome oddechowe rozluźnianie"],
    scientificSources: ["Stephen Porges, The Polyvagal Theory", "Peter Levine, Waking the Tiger"],
  },
  {
    id: "emotional_regulation_dysfunction",
    title: "Dysfunkcja regulacji emocji",
    type: "emotional",
    description: "Trudność w utrzymaniu odpowiedniego poziomu arousal i odpowiedzi emocjonalnej.",
    mechanisms: ["Niewystarczająca integracja sygnałów afektywnych", "Nadmierne reagowanie na stres"],
    causes: ["Wczesnodziecięce zaniedbanie", "Przewlekły stres w dzieciństwie"],
    symptoms: ["gwałtowne zmiany nastroju", "trudność z uspokojeniem się po stresie"],
    impacts: ["problemy w funkcjonowaniu społecznym", "emocjonalne przeciążenie"],
    strategies: ["Techniki regulacji (DBT, uważność)", "Przerwy sensoryczne"],
    scientificSources: ["Marsha Linehan, DBT", "Jon Kabat-Zinn, Full Catastrophe Living"],
  },
  {
    id: "cognitive_distortion_patterns",
    title: "Wzorce zniekształceń poznawczych",
    type: "cognitive",
    description: "Systematyczne błędy w myśleniu prowadzące do dysfunkcyjnych emocji i zachowań.",
    mechanisms: ["Filtr negatywny", "Przewartościowywanie informacji"],
    causes: ["Utrwalone automatyczne myśli", "Nawyki interpretacyjne"],
    symptoms: ["wszystko albo nic", "nadmierne uogólnienia"],
    impacts: ["obniżone samopoczucie", "nasilona rezygnacja"],
    strategies: ["CBT techniki restrukturyzacji myśli", "Zapisywanie alternatywnych hipotez"],
    scientificSources: ["Aaron T. Beck, Cognitive Therapy", "David M. Clark, Science and Practice of CBT"],
  },
  {
    id: "control_need_overcompensation",
    title: "Nadmierna potrzeba kontroli",
    type: "behavioral",
    description: "Zachowania mające na celu przewidywalność i bezpieczeństwo poprzez kontrolę otoczenia.",
    mechanisms: ["Nadmierna kontrola sytuacyjna", "Unikanie niepewności"],
    causes: ["Trauma utraty bezpieczeństwa", "Niedostateczna tolerancja niepewności"],
    symptoms: ["mikrozarządzanie", "trudność z delegowaniem"],
    impacts: ["przepracowanie", "spadek satysfakcji w relacjach"],
    strategies: ["Ekspozycje na niepewność", "Praktyki tolerowania niewygody"],
    scientificSources: ["Albert Ellis, REBT", "Tolerance of Uncertainty research"],
  },
  {
    id: "shame_core_schema",
    title: "Rdzeń wstydu",
    type: "emotional",
    description: "Głębokie poczucie wstydu, które przekłada się na poczucie bycia 'złym' lub 'niechcianym'.",
    mechanisms: ["Internalizacja społecznego odrzucenia", "Globalne negatywne oceny Ja"],
    causes: ["Wczesne doświadczenia odrzucenia", "Krytyka rodzinna"],
    symptoms: ["ciągłe poczucie winy", "porównywanie się z innymi"],
    impacts: ["niska samoocena", "unikanie nowych sytuacji"],
    strategies: ["Odwrażliwianie się na ocenę", "Praktyki self-compassion"],
    scientificSources: ["Donald L. Nathanson, Shame and Pride", "Brené Brown, The Power of Vulnerability"],
  },
  {
    id: "existential_uncertainty",
    title: "Niepewność egzystencjalna",
    type: "cognitive",
    description: "Uczucie braku sensu i kierunku w życiu prowadzące do marazmu i lęku.",
    mechanisms: ["Utrata orientacji w wartościach", "Brak jasnego sensu działania"],
    causes: ["Społeczne zmiany wartości", "Brak rytmu życia"],
    symptoms: ["poczucie pustki", "rezygnacja"],
    impacts: ["wycofanie", "apatia"],
    strategies: ["Poszukiwanie sensu", "Aktywizowanie wartości osobistych"],
    scientificSources: ["Victor Frankl, Man's Search for Meaning", "Existential psychology research"],
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// KNOWLEDGE GRAPH QUERY FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find matching knowledge nodes based on insight text
 */
export function findMatchingNodes(insightText: string): KnowledgeNode[] {
  const text = insightText.toLowerCase()

  const keywordToNodeId: Record<string, string[]> = {
    // fear_of_rejection
    odrzucenie: ["fear_of_rejection"],
    odrzucony: ["fear_of_rejection"],
    odrzucona: ["fear_of_rejection"],
    nieakceptowany: ["fear_of_rejection"],
    nieakceptacja: ["fear_of_rejection"],
    "unikam bliskości": ["fear_of_rejection", "attachment_avoidant"],
    "boję się odrzucenia": ["fear_of_rejection"],

    // internal_critic
    krytyk: ["internal_critic"],
    samokrytyka: ["internal_critic"],
    "krytykuję się": ["internal_critic"],
    "wewnętrzny głos": ["internal_critic"],
    "mówię sobie że": ["internal_critic"],
    "jestem zły": ["internal_critic", "shame_core_schema"],
    "jestem niewystarczający": ["internal_critic", "shame_core_schema"],

    // attachment_avoidant
    dystans: ["attachment_avoidant"],
    "dystansuję się": ["attachment_avoidant"],
    "trudno mi otworzyć": ["attachment_avoidant"],
    "nie potrzebuję nikogo": ["attachment_avoidant"],
    "sam sobie radzę": ["attachment_avoidant"],

    // somatic_emotion_binding
    napięcie: ["somatic_emotion_binding"],
    ból: ["somatic_emotion_binding"],
    ciało: ["somatic_emotion_binding"],
    "klatka piersiowa": ["somatic_emotion_binding"],
    żołądek: ["somatic_emotion_binding"],
    gardło: ["somatic_emotion_binding"],
    ramiona: ["somatic_emotion_binding"],
    kark: ["somatic_emotion_binding"],

    // emotional_regulation_dysfunction
    "nie potrafię się uspokoić": ["emotional_regulation_dysfunction"],
    "zalewa mnie": ["emotional_regulation_dysfunction"],
    "tracę kontrolę": ["emotional_regulation_dysfunction", "control_need_overcompensation"],
    "emocje mnie przytłaczają": ["emotional_regulation_dysfunction"],
    "wahania nastroju": ["emotional_regulation_dysfunction"],

    // cognitive_distortion_patterns
    zawsze: ["cognitive_distortion_patterns"],
    nigdy: ["cognitive_distortion_patterns"],
    wszyscy: ["cognitive_distortion_patterns"],
    nikt: ["cognitive_distortion_patterns"],
    katastrofa: ["cognitive_distortion_patterns"],
    "musi być": ["cognitive_distortion_patterns"],

    // control_need_overcompensation
    kontrola: ["control_need_overcompensation"],
    kontroluję: ["control_need_overcompensation"],
    "muszę wszystko": ["control_need_overcompensation"],
    "nie mogę odpuścić": ["control_need_overcompensation"],
    niepewność: ["control_need_overcompensation", "existential_uncertainty"],

    // shame_core_schema
    wstyd: ["shame_core_schema"],
    "wstydzę się": ["shame_core_schema"],
    wina: ["shame_core_schema"],
    "czuję się zły": ["shame_core_schema"],
    "jestem gorszy": ["shame_core_schema"],
    "nie zasługuję": ["shame_core_schema"],

    // existential_uncertainty
    sens: ["existential_uncertainty"],
    "po co": ["existential_uncertainty"],
    "nie wiem kim jestem": ["existential_uncertainty"],
    pustka: ["existential_uncertainty"],
    zagubiony: ["existential_uncertainty"],
    "bez kierunku": ["existential_uncertainty"],
  }

  const matchedIds = new Set<string>()

  for (const [keyword, nodeIds] of Object.entries(keywordToNodeId)) {
    if (text.includes(keyword)) {
      nodeIds.forEach((id) => matchedIds.add(id))
    }
  }

  // Also check symptoms directly
  for (const node of TherapeuticKnowledgeGraph) {
    for (const symptom of node.symptoms) {
      if (text.includes(symptom.toLowerCase())) {
        matchedIds.add(node.id)
      }
    }
  }

  return TherapeuticKnowledgeGraph.filter((node) => matchedIds.has(node.id))
}

/**
 * Get node by ID
 */
export function getNodeById(id: string): KnowledgeNode | undefined {
  return TherapeuticKnowledgeGraph.find((node) => node.id === id)
}

/**
 * Get nodes by type
 */
export function getNodesByType(type: KnowledgeNode["type"]): KnowledgeNode[] {
  return TherapeuticKnowledgeGraph.filter((node) => node.type === type)
}

// ─────────────────────────────────────────────────────────────────────────────
// RESOLUTION FROM KNOWLEDGE GRAPH
// ─────────────────────────────────────────────────────────────────────────────

export interface KnowledgeGraphResolution {
  nodeId: string
  nodeTitle: string
  nodeType: KnowledgeNode["type"]
  mechanismExplanation: string
  suggestedStrategy: string
  supportingStatement: string
  scientificBacking: string
}

/**
 * Generate a resolution using the knowledge graph
 * This is the main function to resolve insights using scientific knowledge
 */
export function resolveInsightFromKnowledgeGraph(
  insightText: string,
  insightCategory?: "emotional" | "cognitive" | "somatic" | "relational" | "behavioral",
): KnowledgeGraphResolution | null {
  // Find matching nodes
  let matchingNodes = findMatchingNodes(insightText)

  // If category provided, prioritize nodes of that type
  if (insightCategory && matchingNodes.length > 1) {
    const categoryMatches = matchingNodes.filter((n) => n.type === insightCategory)
    if (categoryMatches.length > 0) {
      matchingNodes = categoryMatches
    }
  }

  if (matchingNodes.length === 0) {
    return null
  }

  // Use the first (best) match
  const node = matchingNodes[0]

  // Select a mechanism to explain
  const mechanism = node.mechanisms[Math.floor(Math.random() * node.mechanisms.length)]

  // Select a strategy
  const strategy = node.strategies[Math.floor(Math.random() * node.strategies.length)]

  // Build supporting statement based on causes
  const cause = node.causes[0] || "wcześniejsze doświadczenia"
  const supportingStatement = `To, co opisujesz, często ma swoje korzenie w ${cause.toLowerCase()}. Twoja świadomość tego wzorca to pierwszy krok w kierunku zmiany.`

  // Scientific backing
  const source = node.scientificSources[0] || "badania psychologiczne"
  const scientificBacking = `Badania (${source}) potwierdzają, że ten wzorzec można świadomie przepracować.`

  return {
    nodeId: node.id,
    nodeTitle: node.title,
    nodeType: node.type,
    mechanismExplanation: `${node.description} ${mechanism}.`,
    suggestedStrategy: strategy,
    supportingStatement,
    scientificBacking,
  }
}

/**
 * Generate full resolution voice text from knowledge graph
 */
export function generateResolutionVoiceFromGraph(
  insightText: string,
  insightCategory?: "emotional" | "cognitive" | "somatic" | "relational" | "behavioral",
): string | null {
  const resolution = resolveInsightFromKnowledgeGraph(insightText, insightCategory)

  if (!resolution) {
    return null
  }

  const parts: string[] = []

  // Opening acknowledgment
  parts.push(`Widzę głęboki wgląd w to, co opisujesz.`)

  // Mechanism explanation (scientific grounding)
  parts.push(resolution.mechanismExplanation)

  // Supporting statement
  parts.push(resolution.supportingStatement)

  // Strategy suggestion
  parts.push(`Jeden z kroków, który może pomóc: ${resolution.suggestedStrategy.toLowerCase()}.`)

  return parts.join(" ")
}
