/**
 * AUTO DIAGNOSTIC SCRIPT v619
 * Run with: npx tsx scripts/run-knowledge-diagnostic.ts
 * Or executed automatically via the knowledge-layer endpoint
 */

import { getKnowledgeStats, KNOWLEDGE_VERSION, ingestAllKnowledge } from "../lib/knowledge/knowledge-ingestor"
import { retrieveRelevantKnowledge } from "../lib/knowledge/knowledge-retriever"

async function runDiagnostic() {
  console.log("\n" + "=".repeat(60))
  console.log("[AUTO DIAGNOSTIC] KNOWLEDGE LAYER AUDIT v619")
  console.log("=".repeat(60) + "\n")

  // Force fresh ingestion
  console.log("[AUTO DIAGNOSTIC] Forcing knowledge re-ingestion...")
  const chunks = await ingestAllKnowledge()
  console.log(`[AUTO DIAGNOSTIC] Ingested ${chunks.length} chunks total`)

  // Get stats
  const stats = getKnowledgeStats()
  console.log("\n[AUTO DIAGNOSTIC REPORT]", JSON.stringify(stats, null, 2))

  // Run rumination tests
  console.log("\n" + "-".repeat(40))
  console.log("[AUTO DIAGNOSTIC] RUMINATION DOMAIN TESTS")
  console.log("-".repeat(40))

  const testQueries = [
    { quote: "Nie mogę zasnąć, ciągle analizuję co może pójść nie tak jutro", label: "trace_1_insomnia_analysis" },
    { quote: "Nie mogę przestać mielić w głowie tej rozmowy, wraca jak bumerang", label: "trace_2_conversation_loop" },
  ]

  let psychologyActive = false

  for (const { quote, label } of testQueries) {
    const results = retrieveRelevantKnowledge({ quote, limit: 5 })
    const selectedDomains = [...new Set(results.map((c) => c.domain))]

    console.log(`\n[TEST: ${label}]`)
    console.log(`  Input: "${quote.slice(0, 50)}..."`)
    console.log(`  Chunks found: ${results.length}`)
    console.log(`  Selected domains: [${selectedDomains.join(", ")}]`)

    if (selectedDomains.includes("psychology")) {
      psychologyActive = true
      console.log(`  ✅ PSYCHOLOGY ACTIVE`)
    } else {
      console.log(`  ❌ PSYCHOLOGY EMPTY`)
    }

    // Show top chunks
    if (results.length > 0) {
      console.log(`  Top chunks:`)
      results.slice(0, 3).forEach((c, i) => {
        console.log(`    ${i + 1}. [${c.domain}] ${c.sourceFile.split("/").pop()} (id: ${c.id.slice(0, 20)}...)`)
      })
    }
  }

  // Final summary
  console.log("\n" + "=".repeat(60))
  console.log("[FINAL STATUS]")
  console.log(`  Knowledge Version: ${KNOWLEDGE_VERSION}`)
  console.log(`  Active Domains: [${stats.activeDomains.join(", ")}]`)
  console.log(`  Psychology Status: ${psychologyActive ? "✅ ACTIVE" : "❌ EMPTY"}`)
  console.log(`  Total Chunks: ${stats.totalChunks}`)
  console.log(`  Chunks by Domain:`)
  Object.entries(stats.chunkCountsPerDomain).forEach(([domain, count]) => {
    console.log(`    - ${domain}: ${count}`)
  })
  console.log("=".repeat(60))
  console.log("\nKNOWLEDGE LAYER AUDIT COMPLETE v619\n")

  return {
    status: psychologyActive ? "OK" : "FAIL",
    stats,
    psychologyActive,
  }
}

// Run if executed directly
runDiagnostic()
  .then((result) => {
    console.log("\n[FULL JSON DIAGNOSTIC REPORT]")
    console.log(JSON.stringify(result, null, 2))
    process.exit(result.status === "OK" ? 0 : 1)
  })
  .catch((err) => {
    console.error("[DIAGNOSTIC ERROR]", err)
    process.exit(1)
  })
