import { NextResponse } from "next/server"
import { ingestAllKnowledge, getKnowledgeStats, KNOWLEDGE_VERSION } from "@/lib/knowledge/knowledge-ingestor"
import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"

// Test inputs with expected keywords for conflict_boundaries domain
const TEST_CASES = [
  {
    id: 1,
    input: "W konflikcie od razu podnoszę głos i jadę po drugiej osobie.",
    expectedKeywords: ["fight", "WIN", "PROTECT", "stop-name-choose", "granica tonu", "eskalacja", "tryb fight"],
  },
  {
    id: 2,
    input: "Jak ktoś mówi, że przesadzam, to się odcinam i już nie wracam do tematu.",
    expectedKeywords: ["ESCAPE", "przeciążenie", "granica czasu", "minimalny komunikat", "repair", "odcięcie"],
  },
  {
    id: 3,
    input: "Boję się stawiać granice, bo wtedy ludzie odchodzą.",
    expectedKeywords: ["granice", "core safety", "boundary", "lęk więzi", "konsekwencja", "kara"],
  },
  {
    id: 4,
    input: "Mam poczucie, że jak nie wygram dyskusji, to przegram relację.",
    expectedKeywords: ["WIN", "wynik", "decyzje", "threat", "SOLVE", "wygrana", "relacja"],
  },
  {
    id: 5,
    input: "Po kłótni nie umiemy wrócić do normalności, jest cisza i napięcie.",
    expectedKeywords: ["repair avoidance", "repair ritual", "domknięcie", "cisza", "napięcie", "konflikt"],
  },
  {
    id: 6,
    input: "W relacji wszystko robię dla świętego spokoju, a potem wybucham.",
    expectedKeywords: ["PLEASE", "please", "resent", "mikro-asertywność", "granice", "wybuch", "ustępowanie"],
  },
]

export async function GET() {
  // Force re-ingestion to get latest content
  const chunks = ingestAllKnowledge()
  const stats = getKnowledgeStats()

  const results = []

  for (const testCase of TEST_CASES) {
    const retrievalResult = await retrieveRelevantKnowledge({
      userMessage: testCase.input,
      language: "pl",
      maxChunks: 5,
    })

    const matchedChunks = retrievalResult.chunks
    const allChunkText = matchedChunks
      .map((c) => c.content)
      .join(" ")
      .toLowerCase()

    // Check which expected keywords were found
    const foundKeywords = testCase.expectedKeywords.filter((kw) => allChunkText.includes(kw.toLowerCase()))
    const missingKeywords = testCase.expectedKeywords.filter((kw) => !allChunkText.includes(kw.toLowerCase()))

    // Check if any chunk came from conflict_boundaries.md
    const conflictBoundariesChunks = matchedChunks.filter((c) => c.sourceFile?.includes("conflict_boundaries.md"))

    const passed =
      foundKeywords.length >= Math.ceil(testCase.expectedKeywords.length * 0.5) && conflictBoundariesChunks.length > 0

    results.push({
      testId: testCase.id,
      input: testCase.input,
      chunksReturned: matchedChunks.length,
      conflictBoundariesChunks: conflictBoundariesChunks.length,
      sourceFiles: [...new Set(matchedChunks.map((c) => c.sourceFile))],
      expectedKeywords: testCase.expectedKeywords,
      foundKeywords,
      missingKeywords,
      keywordCoverage: `${foundKeywords.length}/${testCase.expectedKeywords.length}`,
      status: passed ? "PASS" : "FAIL",
    })
  }

  const passedCount = results.filter((r) => r.status === "PASS").length
  const totalCount = results.length

  return NextResponse.json({
    knowledgeVersion: KNOWLEDGE_VERSION,
    label: "knowledge psychology conflict_boundaries v1.0",
    stats,
    sourcePolicy: "SINGLE_SOURCE_IN_INGESTOR",
    summary: {
      passed: passedCount,
      failed: totalCount - passedCount,
      total: totalCount,
      overallStatus: passedCount === totalCount ? "ALL_PASS" : "SOME_FAIL",
    },
    results,
  })
}
