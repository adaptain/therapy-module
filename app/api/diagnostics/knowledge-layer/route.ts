import { NextResponse } from "next/server"
import { getKnowledgeStats, KNOWLEDGE_VERSION, ingestAllKnowledge } from "@/lib/knowledge/knowledge-ingestor"
import { retrieveRelevantKnowledge, retrieveByDomain } from "@/lib/knowledge/knowledge-retriever"
import { KNOWLEDGE_ONLY_MODE } from "@/lib/knowledge/knowledge-config"

if (process.env.NODE_ENV === "development") {
  ;(async () => {
    console.log("\n" + "=".repeat(60))
    console.log("[AUTO DIAGNOSTIC] KNOWLEDGE LAYER AUDIT v619 (module load)")
    console.log("=".repeat(60))

    try {
      // Force ingestion
      const chunks = await ingestAllKnowledge()
      console.log(`[AUTO DIAGNOSTIC] Ingested ${chunks.length} chunks`)

      const stats = getKnowledgeStats()
      console.log("[AUTO DIAGNOSTIC REPORT]", JSON.stringify(stats, null, 2))

      // Test rumination
      const testQueries = [
        { quote: "Nie mogę zasnąć, ciągle analizuję co może pójść nie tak jutro", label: "trace_1" },
        { quote: "Nie mogę przestać mielić w głowie tej rozmowy", label: "trace_2" },
      ]

      let psychologyActive = false
      for (const { quote, label } of testQueries) {
        const results = retrieveRelevantKnowledge({ quote, limit: 5 })
        const domains = [...new Set(results.map((c) => c.domain))]
        if (domains.includes("psychology")) psychologyActive = true
        console.log(`[TEST ${label}] domains=[${domains.join(",")}] chunks=${results.length}`)
      }

      console.log(psychologyActive ? "✅ PSYCHOLOGY ACTIVE" : "❌ PSYCHOLOGY EMPTY")
      console.log("KNOWLEDGE LAYER AUDIT COMPLETE v619")
      console.log("=".repeat(60) + "\n")
    } catch (err) {
      console.error("[AUTO DIAGNOSTIC ERROR]", err)
    }
  })()
}

export async function GET() {
  try {
    const stats = getKnowledgeStats()

    // Test retrieval with sample queries including rumination tests
    const testQueries = [
      { quote: "emotional regulation anxiety", label: "anxiety" },
      { quote: "attachment fear abandonment", label: "attachment" },
      { quote: "body tension somatic", label: "somatic" },
      { quote: "avoidance behavior change", label: "behavioral" },
      { quote: "values decision conflict", label: "decision" },
      { quote: "rumination thought traps pętla myślowa", label: "rumination" },
      { quote: "Nie mogę zasnąć, ciągle analizuję co może pójść nie tak jutro", label: "trace_1_insomnia_analysis" },
      {
        quote: "Nie mogę przestać mielić w głowie tej rozmowy, wraca jak bumerang",
        label: "trace_2_conversation_loop",
      },
    ]

    const testResults = testQueries.map(({ quote, label }) => {
      const results = retrieveRelevantKnowledge({ quote, limit: 5 })
      return {
        query: label,
        inputText: quote.slice(0, 60) + (quote.length > 60 ? "..." : ""),
        chunksFound: results.length,
        selectedDomains: [...new Set(results.map((c) => c.domain))],
        topChunks: results.slice(0, 3).map((c) => ({
          id: c.id,
          domain: c.domain,
          file: c.sourceFile.split("/").pop(),
          score: (c as any).score || 0,
        })),
      }
    })

    // Test domain retrieval
    const domainSamples: Record<string, string[]> = {}
    for (const domain of ["neuroscience", "psychology", "somatic", "behavioral", "decision", "self"] as const) {
      const samples = retrieveByDomain(domain, 2)
      domainSamples[domain] = samples.map((c) => c.sourceFile.split("/").pop() || c.id)
    }

    const warnings: string[] = [...(stats.warnings || [])]

    // Check if rumination is being retrieved correctly
    const ruminationTest = testResults.find((t) => t.query === "trace_1_insomnia_analysis")
    if (ruminationTest && !ruminationTest.selectedDomains.includes("psychology")) {
      warnings.push("WARN: Rumination test trace did not hit psychology domain")
    }

    const fullReport = {
      status: warnings.length > 0 ? "OK_WITH_WARNINGS" : "OK",
      knowledgeVersion: KNOWLEDGE_VERSION,
      knowledgeOnlyMode: KNOWLEDGE_ONLY_MODE,
      activeDomains: stats.activeDomains,
      chunkCountsPerDomain: stats.chunkCountsPerDomain,
      filesByDomain: stats.filesByDomain,
      totalFilesCount: stats.totalFiles,
      totalChunks: stats.totalChunks,
      testResults,
      domainSamples,
      warnings,
      timestamp: new Date().toISOString(),
    }

    console.log("\n[KNOWLEDGE LAYER DIAGNOSTIC REPORT v619]")
    console.log(JSON.stringify(fullReport, null, 2))
    console.log("KNOWLEDGE LAYER AUDIT COMPLETE v619\n")

    return NextResponse.json(fullReport)
  } catch (error) {
    console.error("[KNOWLEDGE_LAYER_DIAGNOSTIC] Error:", error)
    return NextResponse.json(
      {
        status: "ERROR",
        error: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 },
    )
  }
}
