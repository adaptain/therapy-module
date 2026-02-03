/**
 * ADAPTAIN OS v631-pre Diagnostic Endpoint
 * Tests MODE -> style/depth/tone + insightDepthTarget/Focus routing
 */

import { NextResponse } from "next/server"
import { runOsCore, type ConversationMode } from "@/lib/adaptain/os-core"
import { adjustInsightDepthByMode, type InsightAnalysisContext } from "@/lib/adaptain/insight"
import { routeIntent } from "@/lib/adaptain/intent-router"

interface TestCase {
  input: string
  expectedMode: ConversationMode
  description: string
}

const TEST_CASES: TestCase[] = [
  {
    input: "Ułóż mi plan na 30 minut: 10 min rozruch, 15 min praca, 5 min podsumowanie.",
    expectedMode: "ACTION_PLANNING",
    description: "ACTION_PLANNING: Plan z timeboxem",
  },
  {
    input: "Ile kcal mają 4 jajka i 2 kromki chleba? Podaj zakres i założenia.",
    expectedMode: "GENERAL",
    description: "GENERAL: Pytanie informacyjne/faktograficzne",
  },
  {
    input: "/diagnostic runtime-flags",
    expectedMode: "SYSTEM",
    description: "SYSTEM: Komenda diagnostyczna",
  },
  {
    input: "Kiedy partner milczy, automatycznie myślę, że zrobiłem coś źle i spinam się w środku.",
    expectedMode: "THERAPEUTIC",
    description: "THERAPEUTIC: Wzorzec emocjonalny/relacyjny",
  },
]

interface TestResult {
  input: string
  expectedMode: ConversationMode
  actualMode: ConversationMode
  modeMatch: boolean
  context: {
    style: string | undefined
    depth: string | undefined
    tone: string | undefined
    insightDepthTarget: number | undefined
    insightFocus: string | undefined
  }
  intentRouterResult: ReturnType<typeof routeIntent> | null
  osCorePresent: boolean
}

export async function GET() {
  const results: TestResult[] = []

  for (const testCase of TEST_CASES) {
    // Run intent router first
    const intentResult = routeIntent(testCase.input, "pl")

    // Run OS Core
    const osContext = runOsCore(testCase.input, "pl", "explore", null)

    // Also test insight depth adjustment
    const insightContext: InsightAnalysisContext = {
      mode: osContext?.conversationMode,
    }
    adjustInsightDepthByMode(insightContext)

    const result: TestResult = {
      input: testCase.input.slice(0, 60) + (testCase.input.length > 60 ? "..." : ""),
      expectedMode: testCase.expectedMode,
      actualMode: osContext?.conversationMode || "THERAPEUTIC",
      modeMatch: osContext?.conversationMode === testCase.expectedMode,
      context: {
        style: osContext?.style,
        depth: osContext?.depth,
        tone: osContext?.tone,
        insightDepthTarget: osContext?.insightDepthTarget ?? insightContext.insightDepthTarget,
        insightFocus: osContext?.insightFocus ?? insightContext.insightFocus,
      },
      intentRouterResult: intentResult,
      osCorePresent: osContext !== null,
    }

    results.push(result)
  }

  const allPassed = results.every((r) => r.modeMatch)

  return NextResponse.json({
    version: "v631-pre",
    timestamp: new Date().toISOString(),
    summary: {
      totalTests: results.length,
      passed: results.filter((r) => r.modeMatch).length,
      failed: results.filter((r) => !r.modeMatch).length,
      allPassed,
    },
    expectedContextByMode: {
      ACTION_PLANNING: {
        style: "directive",
        depth: "structured",
        tone: "goal_oriented",
        insightDepthTarget: 3,
        insightFocus: "behavioral_sequence",
      },
      GENERAL: {
        style: "factual",
        depth: "concise",
        tone: "informative",
        insightDepthTarget: 2,
        insightFocus: "informational",
      },
      SYSTEM: {
        style: "technical",
        depth: "diagnostic",
        tone: "neutral",
        insightDepthTarget: 1,
        insightFocus: "technical",
      },
      THERAPEUTIC: {
        style: "reflective",
        depth: "deep",
        tone: "empathic",
        insightDepthTarget: 5,
        insightFocus: "emotional_causal",
      },
    },
    results,
    manualTestPrompts: TEST_CASES.map((t) => ({
      mode: t.expectedMode,
      description: t.description,
      prompt: t.input,
    })),
  })
}
