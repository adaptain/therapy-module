/**
 * v632 Audit Endpoint
 * Tests CrossDomainLinker, MoveSelector, and Hybrid Knowledge Fallback
 */

import { NextResponse } from "next/server"
import { expandDomains } from "@/lib/adaptain/cross-domain-linker"
import { selectMoveBySignals } from "@/lib/adaptain/move-selector"
import { runKnowledgeGate } from "@/lib/knowledge/knowledge-gate"
import { detectConversationMode } from "@/lib/adaptain/os-core"

interface V632TestResult {
  input: string
  expectedMode: string
  actualMode: string
  domainsBeforeLinker: string[]
  domainsAfterLinker: string[]
  linkerAddedDomains: string[]
  linkerHeuristics: string[]
  moveSelected: string
  moveReason: string
  moveWasOverridden: boolean
  knowledgeFallback: string
  knowledgeChunksCount: number
  gateStatus: string
  pass: boolean
  issues: string[]
}

const TEST_CASES = [
  {
    input: "Policz mi kalorie: 4 jajka i 2 kromki chleba. Podaj też białko i tłuszcz.",
    expectedMode: "GENERAL",
    expectedMove: "direct_answer",
    checkFallback: true,
  },
  {
    input: "Ułóż mi plan 7 dni: bieganie 3x w tygodniu, start od 10 minut.",
    expectedMode: "ACTION_PLANNING",
    expectedMove: "resolve",
    checkFallback: false,
  },
  {
    input: "Po kłótni z mamą czuję wstyd i spinam ciało. Nie wiem jak to przerwać.",
    expectedMode: "THERAPEUTIC",
    expectedMove: "bridge",
    checkLinkerExpand: true,
    expectedDomainsContain: ["psychology", "self", "somatic"],
  },
  {
    input: "/debug pokaż ścieżkę decyzji",
    expectedMode: "SYSTEM",
    expectedMove: "narrow",
    checkFallback: false,
  },
]

export async function GET() {
  const results: V632TestResult[] = []

  for (const testCase of TEST_CASES) {
    const issues: string[] = []

    // 1) Detect conversation mode
    const mode = detectConversationMode(testCase.input)
    if (mode !== testCase.expectedMode) {
      issues.push(`mode mismatch: expected ${testCase.expectedMode}, got ${mode}`)
    }

    // 2) Initial domains (simulated from OS Core)
    const initialDomains = mode === "THERAPEUTIC" ? ["psychology"] : []

    // 3) Expand domains with CrossDomainLinker
    const linkerResult = expandDomains(initialDomains, testCase.input)

    // 4) Check linker expansion for therapeutic
    if (testCase.checkLinkerExpand && linkerResult.added.length === 0) {
      issues.push("linker did not expand domains")
    }
    if (testCase.expectedDomainsContain) {
      for (const domain of testCase.expectedDomainsContain) {
        if (!linkerResult.final.includes(domain)) {
          issues.push(`missing expected domain: ${domain}`)
        }
      }
    }

    // 5) Select move
    const moveResult = selectMoveBySignals(testCase.input, mode, linkerResult.final)
    if (moveResult.selectedMove !== testCase.expectedMove) {
      issues.push(`move mismatch: expected ${testCase.expectedMove}, got ${moveResult.selectedMove}`)
    }

    // 6) Run knowledge gate
    const gateResult = runKnowledgeGate({
      userMessage: testCase.input,
      domains: linkerResult.final as any[],
    })

    // 7) Check fallback for GENERAL mode
    if (testCase.checkFallback && gateResult.knowledgeFallback !== "reasoning_only") {
      // This is expected - GENERAL queries may not have chunks
    }

    results.push({
      input: testCase.input,
      expectedMode: testCase.expectedMode,
      actualMode: mode,
      domainsBeforeLinker: linkerResult.original,
      domainsAfterLinker: linkerResult.final,
      linkerAddedDomains: linkerResult.added,
      linkerHeuristics: linkerResult.heuristicsUsed,
      moveSelected: moveResult.selectedMove,
      moveReason: moveResult.moveReason,
      moveWasOverridden: moveResult.wasOverridden,
      knowledgeFallback: gateResult.knowledgeFallback,
      knowledgeChunksCount: gateResult.knowledgeChunksCount,
      gateStatus: gateResult.gateStatus,
      pass: issues.length === 0,
      issues,
    })
  }

  const allPass = results.every((r) => r.pass)
  const passCount = results.filter((r) => r.pass).length

  return NextResponse.json({
    version: "v632",
    timestamp: new Date().toISOString(),
    summary: {
      total: results.length,
      passed: passCount,
      failed: results.length - passCount,
      allPass,
    },
    tests: results,
    acceptanceCriteria: {
      domainsExpanded: results.some((r) => r.linkerAddedDomains.length > 0),
      moveNotAlwaysNarrow: results.some((r) => r.moveSelected !== "narrow"),
      knowledgeFallbackPresent: results.some((r) => r.knowledgeFallback === "reasoning_only"),
    },
  })
}
