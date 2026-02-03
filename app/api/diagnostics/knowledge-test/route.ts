import { NextResponse } from "next/server"
import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"
import { getKnowledgeStats, KNOWLEDGE_VERSION } from "@/lib/knowledge/knowledge-ingestor"

const TEST_INPUTS = [
  {
    id: "test_1",
    message: "Nie mogę zasnąć, ciało jest w napięciu.",
    expectedKeywords: ["chronic stress loop", "Recovery Layer", "mikro-regulacja", "bezsenność", "napięcie", "HPA"],
    expectedDomain: "neuroscience",
  },
  {
    id: "test_2",
    message: "Czuję lęk i od razu chcę coś zrobić, żeby to zniknęło.",
    expectedKeywords: ["flight", "control", "przymus działania", "sensing", "kompulsywne"],
    expectedDomain: "neuroscience",
  },
  {
    id: "test_3",
    message: "Dlaczego jak mam stres, to nie umiem logicznie myśleć?",
    expectedKeywords: ["threat", "safety", "priorytetyzuje", "refleksji", "zmiana trybu"],
    expectedDomain: "neuroscience",
  },
]

export async function GET() {
  try {
    const stats = getKnowledgeStats()

    const results = TEST_INPUTS.map((test) => {
      const chunks = retrieveRelevantKnowledge({
        userMessage: test.message,
        insightCategory: "somatic",
        lang: "pl",
      })

      const matchedKeywords = test.expectedKeywords.filter((keyword) =>
        chunks.some((chunk) => chunk.content.toLowerCase().includes(keyword.toLowerCase())),
      )

      const hasDomainMatch = chunks.some((chunk) => chunk.domain === test.expectedDomain)

      const sourceFiles = [...new Set(chunks.map((c) => c.sourceFile))]

      return {
        testId: test.id,
        input: test.message,
        chunksFound: chunks.length,
        chunkIds: chunks.map((c) => c.id),
        sourceFiles, // Should show lib/knowledge/neuroscience/stress_threat_regulation.md
        expectedKeywords: test.expectedKeywords,
        matchedKeywords,
        keywordMatchRate: `${matchedKeywords.length}/${test.expectedKeywords.length}`,
        hasDomainMatch,
        firstChunkPreview: chunks[0]?.content.substring(0, 400) || null,
        status: chunks.length > 0 && hasDomainMatch && matchedKeywords.length >= 2 ? "PASS" : "FAIL",
      }
    })

    const allPassed = results.every((r) => r.status === "PASS")

    return NextResponse.json({
      summary: {
        totalTests: TEST_INPUTS.length,
        passed: results.filter((r) => r.status === "PASS").length,
        failed: results.filter((r) => r.status === "FAIL").length,
        overallStatus: allPassed ? "ALL_TESTS_PASSED" : "SOME_TESTS_FAILED",
      },
      knowledgeStats: {
        ...stats,
        sourcePolicy: "EMBEDDED_IN_TS",
        cachePolicy: "VERSION_BASED",
        knowledgeVersion: KNOWLEDGE_VERSION,
      },
      testResults: results,
    })
  } catch (error) {
    return NextResponse.json(
      {
        error: "Knowledge test failed",
        message: (error as Error).message,
      },
      { status: 500 },
    )
  }
}
