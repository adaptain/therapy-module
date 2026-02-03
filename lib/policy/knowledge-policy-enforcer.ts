import type { KnowledgeChunk, KnowledgeValidationResult } from "@/lib/knowledge/types"

// Patterns that indicate LLM used external knowledge
const EXTERNAL_KNOWLEDGE_PATTERNS = [
  /researchers\s+(have\s+)?found/i,
  /scientists\s+(have\s+)?discovered/i,
  /studies\s+(have\s+)?shown/i,
  /general\s+knowledge/i,
  /it\s+is\s+(widely\s+)?known/i,
  /according\s+to\s+(recent\s+)?research/i,
  /experts\s+(generally\s+)?agree/i,
  /scientific\s+consensus/i,
  /the\s+literature\s+suggests/i,
]

export function enforceKnowledgeOnlyPolicy(
  modelOutput: {
    answer?: string
    usedChunkIds?: string[]
    citations?: Array<{ chunkId: string; snippet: string }>
  } | null,
  providedChunks: KnowledgeChunk[],
): KnowledgeValidationResult {
  const reasons: string[] = []

  // Null/empty output check
  if (!modelOutput) {
    reasons.push("EMPTY_OUTPUT")
    return { isValid: false, reasons }
  }

  if (!modelOutput.answer) {
    reasons.push("NO_ANSWER")
  }

  // Chunk reference validation
  if (!modelOutput.usedChunkIds?.length) {
    reasons.push("NO_CHUNK_REFERENCES")
  }

  // Citation validation
  if (!modelOutput.citations?.length) {
    reasons.push("NO_CITATIONS")
  }

  // Verify all referenced chunks were provided
  const providedIds = new Set(providedChunks.map((c) => c.id))
  for (const id of modelOutput.usedChunkIds || []) {
    if (!providedIds.has(id)) {
      reasons.push(`UNAUTHORIZED_CHUNK:${id}`)
    }
  }

  // Check for external knowledge usage patterns
  const fullText = JSON.stringify(modelOutput).toLowerCase()
  for (const pattern of EXTERNAL_KNOWLEDGE_PATTERNS) {
    if (pattern.test(fullText)) {
      reasons.push("LLM_USED_EXTERNAL_KNOWLEDGE")
      break
    }
  }

  return {
    isValid: reasons.length === 0,
    reasons,
  }
}

export function validateChunkCoverage(
  answer: string,
  chunks: KnowledgeChunk[],
): { coverage: number; matchedChunks: string[] } {
  const answerLower = answer.toLowerCase()
  const matchedChunks: string[] = []

  for (const chunk of chunks) {
    // Check if key phrases from chunk appear in answer
    const chunkWords = chunk.content
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 5)
    const uniqueWords = [...new Set(chunkWords)]

    let matches = 0
    for (const word of uniqueWords.slice(0, 20)) {
      if (answerLower.includes(word)) matches++
    }

    if (matches >= 3) {
      matchedChunks.push(chunk.id)
    }
  }

  return {
    coverage: chunks.length > 0 ? matchedChunks.length / chunks.length : 0,
    matchedChunks,
  }
}
