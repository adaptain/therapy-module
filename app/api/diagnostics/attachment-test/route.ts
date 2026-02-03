import { NextResponse } from "next/server"
import { ingestAllKnowledge, KNOWLEDGE_VERSION } from "@/lib/knowledge/knowledge-ingestor"
import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"

interface TestCase {
  input: string
  expectedKeywords: string[]
  description: string
}

const TEST_CASES: TestCase[] = [
  {
    input: "Nie ufam ludziom, wolę wszystko robić sam.",
    expectedKeywords: ["deaktywacja", "autonomia", "IWM", "core safety", "samotność", "ochrona"],
    description: "Deactivation / avoidant pattern",
  },
  {
    input: "Gdy ktoś się oddala, mam panikę i zaczynam pisać / naciskać.",
    expectedKeywords: ["hiperaktywacja", "protest", "pursuer", "distancer", "nacisk", "alarm"],
    description: "Hyperactivation / anxious pattern",
  },
  {
    input: "W konflikcie odcinam się i nie czuję nic.",
    expectedKeywords: ["deaktywacja", "freeze", "odcięcie", "konflikt", "repair", "granice"],
    description: "Deactivation / freeze in conflict",
  },
  {
    input: "Czuję, że muszę zasłużyć, żeby ktoś mnie traktował poważnie.",
    expectedKeywords: ["wstyd", "shame", "zasłużyć", "uznanie", "wartość", "reatrybucja"],
    description: "Shame-control loop / conditional worth",
  },
]

export async function GET() {
  const startTime = Date.now()
  const results: Array<{
    input: string
    description: string
    expectedKeywords: string[]
    matchedKeywords: string[]
    chunks: Array<{ id: string; domain: string; sourceFile: string; score: number; preview: string }>
    pass: boolean
  }> = []

  // Force fresh ingestion for this test
  const chunks = ingestAllKnowledge()
  const psychologyChunks = chunks.filter((c) => c.domain === "psychology")

  for (const testCase of TEST_CASES) {
    const retrieved = retrieveRelevantKnowledge({
      userMessage: testCase.input,
      insightCategory: "psychology",
      limit: 5,
    })

    // Check which expected keywords are found in retrieved content
    const allRetrievedContent = retrieved.map((c) => c.content.toLowerCase()).join(" ")
    const matchedKeywords = testCase.expectedKeywords.filter((kw) => allRetrievedContent.includes(kw.toLowerCase()))

    // Pass if at least 50% of expected keywords found
    const pass = matchedKeywords.length >= Math.ceil(testCase.expectedKeywords.length / 2)

    results.push({
      input: testCase.input,
      description: testCase.description,
      expectedKeywords: testCase.expectedKeywords,
      matchedKeywords,
      chunks: retrieved.map((c) => ({
        id: c.id,
        domain: c.domain,
        sourceFile: c.sourceFile,
        score: (c as any).score || 0,
        preview: c.content.slice(0, 150) + "...",
      })),
      pass,
    })
  }

  const allPassed = results.every((r) => r.pass)

  return NextResponse.json({
    timestamp: new Date().toISOString(),
    knowledgeVersion: KNOWLEDGE_VERSION,
    durationMs: Date.now() - startTime,
    sourcePolicy: "EMBEDDED_ONLY",
    totalPsychologyChunks: psychologyChunks.length,
    summary: {
      total: results.length,
      passed: results.filter((r) => r.pass).length,
      failed: results.filter((r) => !r.pass).length,
      allPassed,
    },
    tests: results,
  })
}
