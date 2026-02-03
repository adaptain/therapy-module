export type KnowledgeDomain = "neuroscience" | "psychology" | "somatic" | "behavioral" | "decision" | "self"

export interface KnowledgeChunk {
  id: string
  domain: KnowledgeDomain
  sourceFile: string
  content: string
  tokensApprox?: number
}

export interface KnowledgeRetrievalParams {
  insightCategory?: string
  insightType?: string
  quote?: string
  causalChain?: string[]
  domains?: KnowledgeDomain[]
  limit?: number
}

export interface KnowledgeValidationResult {
  isValid: boolean
  reasons: string[]
}

export interface KnowledgeGatedResponse {
  answer: string | null
  status: "SUCCESS" | "BLOCKED_BY_KNOWLEDGE_GATE" | "BLOCKED_BY_POLICY"
  usedChunkIds?: string[]
  citations?: Array<{ chunkId: string; snippet: string }>
  reasons?: string[]
}
