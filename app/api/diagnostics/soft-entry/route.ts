import { NextResponse } from "next/server"
import { runKnowledgeGate, isConversationalOpening, generateSoftEntryResponse } from "@/lib/knowledge/knowledge-gate"
import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"

export async function GET() {
  const testCases = [
    // Should trigger SOFT_ENTRY (conversational openings)
    { input: "cześć", expectSoftEntry: true },
    { input: "hej, co tam", expectSoftEntry: true },
    { input: "ok", expectSoftEntry: true },
    { input: "nie wiem", expectSoftEntry: true },
    { input: "co teraz", expectSoftEntry: true },
    { input: "czesc czuje sie swietnie i nic raczej", expectSoftEntry: true },

    // Should NOT trigger SOFT_ENTRY (therapeutic content)
    { input: "Czuję, że ściska mnie w klatce przy stresie", expectSoftEntry: false },
    { input: "Mam problemy z lękiem od dawna", expectSoftEntry: false },
    { input: "Boję się odrzucenia w relacjach", expectSoftEntry: false },
  ]

  const results = testCases.map((tc) => {
    const isConversational = isConversationalOpening(tc.input)
    const chunks = retrieveRelevantKnowledge({ quote: tc.input, limit: 5 })
    const gateResult = runKnowledgeGate({ userMessage: tc.input })

    const softEntryTriggered = gateResult.gateStatus === "SOFT_ENTRY"
    const passed = softEntryTriggered === tc.expectSoftEntry

    return {
      input: tc.input,
      expectSoftEntry: tc.expectSoftEntry,
      isConversational,
      chunksFound: chunks.length,
      gateStatus: gateResult.gateStatus,
      softEntryTriggered,
      passed,
      softResponse: softEntryTriggered ? generateSoftEntryResponse(tc.input, "pl") : null,
    }
  })

  const allPassed = results.every((r) => r.passed)

  return NextResponse.json({
    diagnostic: "SOFT_ENTRY_MODE",
    timestamp: new Date().toISOString(),
    allPassed,
    summary: {
      total: results.length,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
    },
    results,
  })
}
