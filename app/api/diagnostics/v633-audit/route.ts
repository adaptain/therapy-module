/**
 * ADAPTAIN OS v633 Audit Endpoint
 * Tests reasoning bridge generation for multi-domain inputs
 */

import { NextResponse } from "next/server"
import { generateReasoningBridge, type ReasoningBridgeContext } from "@/lib/adaptain/reasoning-bridge"
import { expandDomains } from "@/lib/adaptain/cross-domain-linker"
import { selectMove } from "@/lib/adaptain/move-selector"

interface TestCase {
  input: string
  expectedBridgeUsed: boolean
  expectedMinDomains: number
  description: string
}

const TEST_CASES: TestCase[] = [
  {
    input: "Po kłótni z mamą czuję wstyd i spinam ciało. Nie wiem, jak to przerwać.",
    expectedBridgeUsed: true,
    expectedMinDomains: 2,
    description: "Multi-domain: psychology + self + somatic",
  },
  {
    input: "Zawsze odkładam rozmowę z szefem, a potem nie mogę spać. Co zrobić jutro?",
    expectedBridgeUsed: true,
    expectedMinDomains: 2,
    description: "Resolve plan: behavioral + neuroscience",
  },
  {
    input: "Policz mi 17% z 4890.",
    expectedBridgeUsed: false,
    expectedMinDomains: 0,
    description: "General fallback: no therapeutic domains",
  },
  {
    input: "Czuję, że wszystko robię źle.",
    expectedBridgeUsed: false,
    expectedMinDomains: 1,
    description: "Therapeutic narrow: single domain (self)",
  },
]

export async function GET() {
  const results = []

  for (const testCase of TEST_CASES) {
    // 1. Expand domains
    const linkerResult = expandDomains(["psychology"], testCase.input, 2)

    // 2. Select move
    const moveResult = selectMove(
      {
        mode: "THERAPEUTIC" as any,
        conversationMove: "narrow",
      },
      testCase.input,
      linkerResult.final,
    )

    // 3. Build context
    const bridgeContext: ReasoningBridgeContext = {
      domainsAfterLinker: linkerResult.final,
      selectedMove: moveResult.selectedMove,
    }

    // 4. Generate reasoning bridge
    const bridge = await generateReasoningBridge(bridgeContext, testCase.input)

    // 5. Evaluate
    const bridgeUsed = bridge !== null
    const domainsCount = linkerResult.final.length
    const passed = bridgeUsed === testCase.expectedBridgeUsed && domainsCount >= testCase.expectedMinDomains

    results.push({
      input: testCase.input.slice(0, 50) + (testCase.input.length > 50 ? "..." : ""),
      description: testCase.description,
      domainsBeforeLinker: ["psychology"],
      domainsAfterLinker: linkerResult.final,
      linkerAddedDomains: linkerResult.added,
      selectedMove: moveResult.selectedMove,
      moveReason: moveResult.reason,
      bridgeUsed,
      bridgeQuote: bridge?.quote || null,
      bridgeMechanism: bridge?.mechanism?.slice(0, 100) || null,
      bridgeChunksUsed: bridge?.chunksUsed || 0,
      expectedBridgeUsed: testCase.expectedBridgeUsed,
      expectedMinDomains: testCase.expectedMinDomains,
      passed,
    })
  }

  const summary = {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    bridgeUsedCount: results.filter((r) => r.bridgeUsed).length,
    bridgeUsedPercent: Math.round((results.filter((r) => r.bridgeUsed).length / results.length) * 100),
    acceptanceCriteriaMet: results.filter((r) => r.bridgeUsed).length >= results.length * 0.5,
  }

  return NextResponse.json({
    version: "v633",
    timestamp: new Date().toISOString(),
    summary,
    testResults: results,
    acceptanceCriteria: {
      bridgeUsedForMultiDomain: "≥50%",
      fourPartStructure: "verified in LLM output",
      noWarningsInSection4: "check response-policy logs",
      moveNotDominantNarrow: `narrow count: ${results.filter((r) => r.selectedMove === "narrow").length}/${results.length}`,
    },
  })
}
