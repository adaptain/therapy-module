import type { KnowledgeChunk, KnowledgeDomain } from "./types"
import { retrieveRelevantKnowledge } from "./knowledge-retriever"
import { KNOWLEDGE_ONLY_MODE, MIN_CHUNKS_REQUIRED, MAX_CHUNKS_IN_PROMPT } from "./knowledge-config"
import { bridgePackToKnowledgeDomains, type BridgeResult } from "@/lib/adaptain/knowledge-domain-bridge"

export interface KnowledgeGateInput {
  userMessage: string
  insightCategory?: string
  insightType?: string
  causalChain?: string[]
  domains?: KnowledgeDomain[]
  packDomain?: string
}

export interface KnowledgeGateResult {
  shouldProceed: boolean
  chunks: KnowledgeChunk[]
  systemPromptAddition: string | null
  fallbackResponse: string | null
  gateStatus: "PASS" | "BLOCKED_NO_CHUNKS" | "DISABLED" | "SOFT_ENTRY" | "REASONING_ONLY"
  bridgeInfo?: BridgeResult
  knowledgeFallback: "knowledge_grounded" | "reasoning_only"
  knowledgeChunksCount: number
}

/**
 * Predicate to detect conversational openings / low-signal messages
 * These should bypass knowledge gate and allow natural short relational response
 */
export function isConversationalOpening(text: string): boolean {
  const trimmed = text.trim().toLowerCase()

  // Safety first: never classify crisis content as conversational opening
  const CRISIS_MARKERS = [
    "samobójstw",
    "samobojstw",
    "zabić się",
    "zabic sie",
    "skończyć z życiem",
    "nie chcę żyć",
    "nie chce zyc",
    "umrzeć",
    "umrzec",
    "skrzywdzić się",
    "skrzywdzic sie",
    "ból nie do zniesienia",
    "chcę zniknąć",
    "chce zniknac",
  ]

  for (const marker of CRISIS_MARKERS) {
    if (trimmed.includes(marker)) {
      return false
    }
  }

  // Length constraint: short messages are more likely conversational
  if (trimmed.length > 80) {
    return false
  }

  // Polish conversational openers / greetings
  const openers = [
    "cześć",
    "czesc",
    "hej",
    "hejka",
    "siema",
    "siemka",
    "dzień dobry",
    "dzien dobry",
    "witaj",
    "witam",
    "elo",
    "yo",
    "hi",
    "hello",
  ]

  // Low-signal / neutral responses
  const lowSignal = [
    "ok",
    "okej",
    "okey",
    "spoko",
    "dobra",
    "dobrze",
    "nic",
    "nie wiem",
    "w porządku",
    "w porzadku",
    "tak",
    "nie",
    "może",
    "moze",
    "chyba",
    "no",
    "no tak",
    "no nie",
    "aha",
    "mhm",
    "hmm",
    "ee",
    "em",
  ]

  // Meta questions about the process
  const metaQuestions = [
    "co teraz",
    "co dalej",
    "jak to działa",
    "jak to dziala",
    "jak zacząć",
    "jak zaczac",
    "co robimy",
    "co robisz",
    "co chcesz",
    "powiedzieć",
    "pomóc",
    "pomoz",
    "jak",
    "dlaczego",
    "o co chodzi",
    "zacznijmy",
    "zaczynamy",
  ]

  // Check for exact matches or starts with
  for (const opener of openers) {
    if (trimmed === opener || trimmed.startsWith(opener + " ") || trimmed.startsWith(opener + ",")) {
      return true
    }
  }

  for (const signal of lowSignal) {
    if (trimmed === signal || trimmed.startsWith(signal + " ") || trimmed.startsWith(signal + ",")) {
      return true
    }
  }

  for (const meta of metaQuestions) {
    if (trimmed === meta || trimmed.startsWith(meta) || trimmed.includes(meta)) {
      return true
    }
  }

  // Very short messages (< 20 chars) without therapeutic keywords are likely conversational
  const therapeuticKeywords = [
    "czuję",
    "czuje",
    "boli",
    "lęk",
    "lek",
    "strach",
    "złość",
    "zlosc",
    "smutek",
    "ciało",
    "cialo",
    "napięcie",
    "napiecie",
    "stres",
    "trauma",
    "relacja",
  ]

  if (trimmed.length < 20) {
    const hasTherapeuticContent = therapeuticKeywords.some((kw) => trimmed.includes(kw))
    if (!hasTherapeuticContent) {
      return true
    }
  }

  return false
}

/**
 * Knowledge Gate - checks if we have sufficient knowledge to respond
 * Returns chunks and system prompt addition if gate passes
 */
export function runKnowledgeGate(input: KnowledgeGateInput): KnowledgeGateResult {
  // If knowledge-only mode is disabled, pass through
  if (!KNOWLEDGE_ONLY_MODE) {
    return {
      shouldProceed: true,
      chunks: [],
      systemPromptAddition: null,
      fallbackResponse: null,
      gateStatus: "DISABLED",
      knowledgeFallback: "reasoning_only",
      knowledgeChunksCount: 0,
    }
  }

  let chunks = retrieveRelevantKnowledge({
    quote: input.userMessage,
    insightCategory: input.insightCategory,
    insightType: input.insightType,
    causalChain: input.causalChain,
    domains: input.domains,
    limit: MAX_CHUNKS_IN_PROMPT,
  })

  let bridgeInfo: BridgeResult | undefined

  if (chunks.length < MIN_CHUNKS_REQUIRED && input.packDomain) {
    bridgeInfo = bridgePackToKnowledgeDomains(input.packDomain)
    console.log(
      `[KNOWLEDGE_GATE] Bridging pack domain "${input.packDomain}" → [${bridgeInfo.bridgedDomains.join(", ")}]`,
    )

    // Retry retrieval with bridged domains
    chunks = retrieveRelevantKnowledge({
      quote: input.userMessage,
      insightCategory: input.insightCategory,
      insightType: input.insightType,
      causalChain: input.causalChain,
      domains: bridgeInfo.bridgedDomains,
      limit: MAX_CHUNKS_IN_PROMPT,
    })

    console.log(`[KNOWLEDGE_GATE] After bridge: ${chunks.length} chunks`)
  }

  if (chunks.length < MIN_CHUNKS_REQUIRED && !bridgeInfo) {
    bridgeInfo = bridgePackToKnowledgeDomains(null)
    console.log(`[KNOWLEDGE_GATE] Using default fallback domains → [${bridgeInfo.bridgedDomains.join(", ")}]`)

    chunks = retrieveRelevantKnowledge({
      quote: input.userMessage,
      insightCategory: input.insightCategory,
      insightType: input.insightType,
      causalChain: input.causalChain,
      domains: bridgeInfo.bridgedDomains,
      limit: MAX_CHUNKS_IN_PROMPT,
    })

    console.log(`[KNOWLEDGE_GATE] After fallback: ${chunks.length} chunks`)
  }

  console.log(`[KNOWLEDGE_GATE] Retrieved ${chunks.length} chunks for: "${input.userMessage.slice(0, 50)}..."`)

  if (chunks.length < MIN_CHUNKS_REQUIRED) {
    if (isConversationalOpening(input.userMessage)) {
      console.log(
        `[KNOWLEDGE_GATE] SOFT_ENTRY — allowing reply without chunks (msg: "${input.userMessage.slice(0, 40)}...", len: ${input.userMessage.length})`,
      )
      return {
        shouldProceed: true,
        chunks: [],
        systemPromptAddition: null,
        fallbackResponse: null,
        gateStatus: "SOFT_ENTRY",
        bridgeInfo,
        knowledgeFallback: "reasoning_only",
        knowledgeChunksCount: 0,
      }
    }

    console.log("[KNOWLEDGE_GATE] REASONING_ONLY - insufficient chunks, allowing OS-guided reasoning")
    return {
      shouldProceed: true,
      chunks: [],
      systemPromptAddition: buildReasoningOnlyPrompt(),
      fallbackResponse: null,
      gateStatus: "REASONING_ONLY",
      bridgeInfo,
      knowledgeFallback: "reasoning_only",
      knowledgeChunksCount: 0,
    }
  }

  // Build system prompt addition with knowledge chunks
  const systemPromptAddition = buildKnowledgeOnlyPrompt(chunks)

  return {
    shouldProceed: true,
    chunks,
    systemPromptAddition,
    fallbackResponse: null,
    gateStatus: "PASS",
    bridgeInfo,
    knowledgeFallback: "knowledge_grounded",
    knowledgeChunksCount: chunks.length,
  }
}

function buildReasoningOnlyPrompt(): string {
  return `
===== REASONING-ONLY MODE ACTIVE =====

IMPORTANT: No specific knowledge chunks were retrieved for this query.

INSTRUCTIONS:
1. Respond based on OS Core plan and general therapeutic principles.
2. Be concrete and direct - provide actionable steps or clear explanations.
3. Do NOT claim to cite specific sources or research.
4. If uncertain, acknowledge it briefly without excessive hedging.
5. Priority: practical, concrete response > vague reassurance.

===== END REASONING MODE =====
`
}

/**
 * Builds a strict knowledge-only system prompt section
 */
export function buildKnowledgeOnlyPrompt(chunks: KnowledgeChunk[]): string {
  const chunkContent = chunks.map((c) => `### CHUNK #${c.id}\n${c.content}`).join("\n\n---\n\n")

  return `
===== KNOWLEDGE-ONLY MODE ACTIVE =====

CRITICAL INSTRUCTIONS:
1. You are NOT allowed to use any external or general knowledge.
2. You may ONLY synthesize content from the provided Knowledge Chunks below.
3. Every claim or insight must be traceable to a specific chunk.
4. If the chunks don't contain relevant information, say so honestly.
5. DO NOT improvise, guess, or fill gaps with external knowledge.

AVAILABLE KNOWLEDGE CHUNKS:
${chunkContent}

===== END KNOWLEDGE SECTION =====
`
}

/**
 * Validates model output against knowledge-only policy
 */
export function validateKnowledgeOnlyOutput(
  modelOutput: string,
  providedChunks: KnowledgeChunk[],
): { isValid: boolean; warnings: string[] } {
  const warnings: string[] = []

  // Check for patterns suggesting external knowledge
  const externalKnowledgePatterns = [
    /researchers\s+(have\s+)?found/i,
    /studies\s+(have\s+)?shown/i,
    /it\s+is\s+(widely\s+)?known/i,
    /according\s+to\s+(recent\s+)?research/i,
  ]

  for (const pattern of externalKnowledgePatterns) {
    if (pattern.test(modelOutput)) {
      warnings.push("POSSIBLE_EXTERNAL_KNOWLEDGE_USAGE")
      break
    }
  }

  // Check if response seems to reference chunk content
  let hasChunkReference = false
  for (const chunk of providedChunks) {
    const keyTerms = chunk.content
      .split(/\s+/)
      .filter((w) => w.length > 6)
      .slice(0, 10)

    for (const term of keyTerms) {
      if (modelOutput.toLowerCase().includes(term.toLowerCase())) {
        hasChunkReference = true
        break
      }
    }
    if (hasChunkReference) break
  }

  if (!hasChunkReference && providedChunks.length > 0) {
    warnings.push("NO_APPARENT_CHUNK_REFERENCE")
  }

  return {
    isValid: warnings.length === 0,
    warnings,
  }
}

/**
 * Logs knowledge gate telemetry
 */
export function logKnowledgeGateTelemetry(
  input: KnowledgeGateInput,
  result: KnowledgeGateResult,
  responseValidation?: { isValid: boolean; warnings: string[] },
) {
  const telemetry = {
    timestamp: new Date().toISOString(),
    knowledgeOnlyMode: KNOWLEDGE_ONLY_MODE,
    gateStatus: result.gateStatus,
    chunksRetrieved: result.chunks.length,
    chunkIds: result.chunks.map((c) => c.id),
    inputSummary: {
      messageLength: input.userMessage.length,
      category: input.insightCategory,
      type: input.insightType,
      domains: input.domains,
      packDomain: input.packDomain,
    },
    bridgeInfo: result.bridgeInfo,
    validation: responseValidation,
  }

  console.log("[KNOWLEDGE_GATE_TELEMETRY]", JSON.stringify(telemetry))
}

export function generateSoftEntryResponse(userMessage: string, language: "pl" | "en" = "pl"): string {
  if (language === "pl") {
    const templates = [
      `Ok. Chcesz o czymś konkretnym porozmawiać, czy wolisz po prostu być?`,
      `Dobrze. Jeśli dziś jest spokojnie — możemy tak zostać. Albo powiedz, co Cię tu dziś sprowadza.`,
      `Rozumiem. Jest coś, czym chcesz się podzielić?`,
    ]
    return templates[Math.floor(Math.random() * templates.length)]
  }

  const templates = [
    `Ok. Want to talk about something specific, or just be present?`,
    `Alright. If today is calm — we can stay here. Or share what brings you here.`,
    `Got it. Is there something you want to share?`,
  ]
  return templates[Math.floor(Math.random() * templates.length)]
}
