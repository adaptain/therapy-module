import type { KnowledgeChunk, KnowledgeDomain, KnowledgeRetrievalParams } from "./types"
import { ingestAllKnowledge } from "./knowledge-ingestor"

interface ScoredChunk extends KnowledgeChunk {
  score: number
  matchReasons: string[]
}

// Keywords that indicate therapeutic relevance
const RELEVANCE_KEYWORDS = [
  "mechanism",
  "pattern",
  "somatic",
  "regulation",
  "intervention",
  "attachment",
  "trauma",
  "emotion",
  "fear",
  "anxiety",
  "shame",
  "grief",
  "anger",
  "body",
  "breath",
  "autonomic",
  "vagal",
  "avoidance",
  "control",
  "resistance",
  "change",
  "values",
]

function computeKeywordScore(content: string, query: string): { score: number; matches: string[] } {
  const contentLower = content.toLowerCase()
  const queryLower = query.toLowerCase()
  const queryWords = queryLower.split(/\s+/).filter((w) => w.length > 3)

  let score = 0
  const matches: string[] = []

  // Direct query word matches
  for (const word of queryWords) {
    if (contentLower.includes(word)) {
      score += 1
      matches.push(`query:${word}`)
    }
  }

  // Relevance keyword matches
  for (const keyword of RELEVANCE_KEYWORDS) {
    if (contentLower.includes(keyword) && queryLower.includes(keyword)) {
      score += 0.5
      matches.push(`keyword:${keyword}`)
    }
  }

  return { score, matches }
}

export function retrieveRelevantKnowledge(params: KnowledgeRetrievalParams): KnowledgeChunk[] {
  // Auto-refresh: ingestAllKnowledge handles version/domain validation internally
  const chunks = ingestAllKnowledge()

  // Build query from all available context
  const queryParts = [params.quote, params.insightCategory, params.insightType, ...(params.causalChain || [])].filter(
    Boolean,
  )

  const query = queryParts.join(" ").toLowerCase()

  if (!query) {
    console.log("[KNOWLEDGE_RETRIEVER] No query provided, returning empty")
    return []
  }

  const scored: ScoredChunk[] = chunks.map((chunk) => {
    let score = 0
    const matchReasons: string[] = []

    // Domain match bonus
    if (params.domains?.includes(chunk.domain)) {
      score += 2
      matchReasons.push(`domain:${chunk.domain}`)
    }

    // Keyword scoring
    const keywordResult = computeKeywordScore(chunk.content, query)
    score += keywordResult.score
    matchReasons.push(...keywordResult.matches)

    // Category-specific boosts
    if (params.insightCategory) {
      const categoryLower = params.insightCategory.toLowerCase()
      if (chunk.content.toLowerCase().includes(categoryLower)) {
        score += 1.5
        matchReasons.push(`category:${categoryLower}`)
      }
    }

    // Type-specific boosts
    if (params.insightType) {
      const typeLower = params.insightType.toLowerCase()
      if (chunk.content.toLowerCase().includes(typeLower)) {
        score += 1
        matchReasons.push(`type:${typeLower}`)
      }
    }

    return { ...chunk, score, matchReasons }
  })

  const filtered = scored
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, params.limit || 5)

  console.log(`[KNOWLEDGE_RETRIEVER] Query: "${query.slice(0, 50)}..." → ${filtered.length} chunks`)

  return filtered
}

export function retrieveByDomain(domain: KnowledgeDomain, limit = 3): KnowledgeChunk[] {
  // Auto-refresh: ingestAllKnowledge handles version/domain validation internally
  const chunks = ingestAllKnowledge()
  return chunks.filter((c) => c.domain === domain).slice(0, limit)
}

export function retrieveAll(): KnowledgeChunk[] {
  // Auto-refresh: ingestAllKnowledge handles version/domain validation internally
  return ingestAllKnowledge()
}
