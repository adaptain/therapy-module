/**
 * Reasoning Bridge v1.0 (ADAPTAIN OS v633)
 *
 * Generates four-segment responses for multi-domain insights:
 * 1. User quote - key fragment from user message
 * 2. Causal mechanism - how domains connect
 * 3. Coherent insight - integrating emotion, cognition, decision
 * 4. Micro-step - actionable suggestion or deepening question
 */

import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"
import type { KnowledgeChunk } from "@/lib/knowledge/types"

export interface BridgePayload {
  quote: string
  mechanism: string
  insight: string
  actionHint: string
  domainsPrimary: string
  domainsSecondary: string
  chunksUsed: number
}

export interface ReasoningBridgeContext {
  domainsAfterLinker?: string[]
  selectedMove?: string
  bridgePayload?: BridgePayload
  reasoningBridge?: BridgePayload
}

// Extract the most emotionally relevant sentence from user input
function summarizeUserInput(input: string, maxLength = 60): string {
  // Split by sentence endings
  const sentences = input.split(/[.!?]+/).filter((s) => s.trim().length > 0)

  if (sentences.length === 0) return input.slice(0, maxLength)

  // Prefer sentences with emotional markers
  const emotionalMarkers = [
    "czuję",
    "boję",
    "nie mogę",
    "wstyd",
    "złość",
    "smutek",
    "lęk",
    "nie wiem",
    "chcę",
    "muszę",
    "zawsze",
    "nigdy",
    "ciągle",
  ]

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase()
    if (emotionalMarkers.some((m) => lower.includes(m))) {
      const trimmed = sentence.trim()
      return trimmed.length > maxLength ? trimmed.slice(0, maxLength) + "..." : trimmed
    }
  }

  // Fallback to first sentence
  const first = sentences[0].trim()
  return first.length > maxLength ? first.slice(0, maxLength) + "..." : first
}

// Generate mechanism description based on domains
function generateMechanism(primary: string, secondary: string, chunks: KnowledgeChunk[]): string {
  const domainDescriptions: Record<string, string> = {
    neuroscience: "układ nerwowy i regulacja stresu",
    psychology: "wzorce emocjonalne i relacyjne",
    somatic: "ciało i odczucia fizyczne",
    self: "poczucie własnej wartości i tożsamość",
    behavioral: "nawyki i automatyczne zachowania",
    decision: "podejmowanie decyzji i wartości",
  }

  const primaryDesc = domainDescriptions[primary] || primary
  const secondaryDesc = domainDescriptions[secondary] || secondary

  // Extract key concepts from chunks if available
  const keyTerms = chunks
    .slice(0, 2)
    .map((c) => {
      const firstLine = c.content.split("\n")[0] || ""
      const match = firstLine.match(/##\s*(.+)/)
      return match ? match[1].toLowerCase() : null
    })
    .filter(Boolean)

  if (keyTerms.length > 0) {
    return `To, co opisujesz, łączy obszary ${primaryDesc} i ${secondaryDesc}. ${keyTerms[0] ? `Kluczowy mechanizm to ${keyTerms[0]}.` : ""}`
  }

  return `To, co opisujesz, łączy obszary ${primaryDesc} i ${secondaryDesc}. Jeden proces wpływa na drugi, tworząc wzorzec, który można zrozumieć.`
}

// Generate coherent insight based on domains
function generateInsight(primary: string, secondary: string): string {
  const insightTemplates: Record<string, Record<string, string>> = {
    neuroscience: {
      psychology: "Gdy ciało reaguje stresem, umysł szuka wyjaśnień w znanych wzorcach – często tych, które nie służą.",
      somatic: "Napięcie w ciele i reakcja nerwowa tworzą pętlę, która może się wzajemnie napędzać.",
      self: "Reakcja stresowa wpływa na to, jak się postrzegasz – w stanie zagrożenia trudniej o życzliwość dla siebie.",
      behavioral: "Stres aktywuje automatyczne zachowania, które kiedyś pomagały, ale teraz mogą przeszkadzać.",
    },
    psychology: {
      neuroscience: "Wzorce emocjonalne uczą ciało reagować w określony sposób, nawet gdy sytuacja tego nie wymaga.",
      somatic: "Emocje i ciało są połączone – to, co czujesz wewnętrznie, często ma odbicie w ciele.",
      self: "Wzorce relacyjne kształtują obraz siebie – trudno się cenić, gdy wewnętrzny krytyk jest głośny.",
      behavioral: "Emocje napędzają zachowania, a zachowania wzmacniają emocje – to zamknięty krąg.",
    },
    self: {
      psychology: "To, jak się postrzegasz, wpływa na relacje i odwrotnie – jedno karmi drugie.",
      behavioral: "Obraz siebie kieruje codziennymi wyborami, często nieświadomie.",
      neuroscience: "Wstyd i samoocena mają głębokie korzenie w reakcjach ciała i systemu nerwowego.",
    },
    somatic: {
      psychology: 'Ciało przechowuje doświadczenia, które umysł już "zapomniał" – reaguje na wzorce z przeszłości.',
      neuroscience: "Odczucia w ciele są sygnałami układu nerwowego – ważnymi informacjami, nie problemami.",
    },
    behavioral: {
      psychology: "Nawyki to zamrożone strategie radzenia sobie – kiedyś miały sens, teraz można je zrewidować.",
      self: "Powtarzające się zachowania często chronią obraz siebie, nawet kosztem dobrostanu.",
    },
  }

  return (
    insightTemplates[primary]?.[secondary] ||
    insightTemplates[secondary]?.[primary] ||
    `W tym stanie obszary ${primary} i ${secondary} wzajemnie na siebie wpływają, tworząc wzorzec, który można zrozumieć i zmienić.`
  )
}

// Generate action hint based on move type
function generateActionHint(move: string, primary: string): string {
  const actionHints: Record<string, string[]> = {
    bridge: [
      "Jaka jedna rzecz w codzienności mogłaby przerwać ten wzorzec?",
      "Co byłoby najmniejszym krokiem, który mógłbyś dziś zrobić?",
      "Gdybyś miał być dla siebie łagodny – co byś teraz zaproponował?",
    ],
    resolve: [
      "Jaki konkretny krok możesz podjąć w ciągu najbliższych 24 godzin?",
      "Co byłoby prostą, wykonalną akcją na jutro?",
      "Jakiego wsparcia potrzebujesz, żeby to zrealizować?",
    ],
    narrow: [
      "Co z tego, co opisujesz, jest teraz najbardziej na wierzchu?",
      "Który element chciałbyś najpierw zbadać?",
    ],
    deepen: ["Co jeszcze kryje się pod tym, co opisujesz?", "Jak to się łączy z innymi obszarami Twojego życia?"],
  }

  const hints = actionHints[move] || actionHints.bridge
  return hints[Math.floor(Math.random() * hints.length)]
}

/**
 * Generates a reasoning bridge for multi-domain insights
 * Returns null if conditions are not met (< 2 domains or move not bridge/resolve)
 */
export async function generateReasoningBridge(
  context: ReasoningBridgeContext,
  input: string,
): Promise<BridgePayload | null> {
  // Check conditions
  if (!context.domainsAfterLinker || context.domainsAfterLinker.length < 2) {
    console.log("[REASONING_BRIDGE] Skipped: < 2 domains")
    return null
  }

  if (!["bridge", "resolve"].includes(context.selectedMove || "")) {
    console.log("[REASONING_BRIDGE] Skipped: move is not bridge/resolve, got:", context.selectedMove)
    return null
  }

  const [primary, secondary] = context.domainsAfterLinker

  // Retrieve chunks from both domains
  const chunksA = retrieveRelevantKnowledge({
    quote: input,
    domains: [primary as any],
    limit: 2,
  })

  const chunksB = retrieveRelevantKnowledge({
    quote: input,
    domains: [secondary as any],
    limit: 2,
  })

  const allChunks = [...chunksA, ...chunksB]

  // Build bridge payload
  const quote = summarizeUserInput(input)
  const mechanism = generateMechanism(primary, secondary, allChunks)
  const insight = generateInsight(primary, secondary)
  const actionHint = generateActionHint(context.selectedMove || "bridge", primary)

  const payload: BridgePayload = {
    quote,
    mechanism,
    insight,
    actionHint,
    domainsPrimary: primary,
    domainsSecondary: secondary,
    chunksUsed: allChunks.length,
  }

  console.log(`[REASONING_BRIDGE] Generated: domains=[${primary},${secondary}] chunksUsed=${allChunks.length}`)

  return payload
}

/**
 * Formats reasoning bridge as system prompt instruction
 */
export function formatReasoningBridgePrompt(bridge: BridgePayload, domains: string[]): string {
  return `
Utwórz czteroczęściową odpowiedź terapeutyczną:

1. CYTAT UŻYTKOWNIKA: Rozpocznij od nawiązania do tego, co użytkownik powiedział: "${bridge.quote}"

2. MECHANIZM ŁĄCZĄCY DOMENY (${domains.join(", ")}): 
   ${bridge.mechanism}

3. SPÓJNY WNIOSEK:
   ${bridge.insight}

4. MIKRO-KROK / PYTANIE POGŁĘBIAJĄCE:
   ${bridge.actionHint}

Ton: refleksyjny, zrozumiały, precyzyjny. Unikaj banałów i fraz typu "rozumiem, że to trudne".
Pisz krótkimi zdaniami. Zachowaj łączność między częściami.`
}
