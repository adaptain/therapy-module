/**
 * Decision Contract Audit Endpoint
 * GET /api/diagnostics/decision-contract
 */

import { NextResponse } from "next/server"
import { OS_CORE_MODE, OS_ENFORCED, isFullExecution, OS_CORE_STATE } from "@/lib/adaptain/os-core"
import { runDecisionMatrixTest, getDecisionTraceHistory, DECISION_MATRIX } from "@/lib/adaptain/decision-contract"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    // Run decision matrix test
    const matrixResults = runDecisionMatrixTest()
    const passedCount = matrixResults.filter((r) => r.passed).length
    const totalCount = matrixResults.length

    // Get trace history
    const traceHistory = getDecisionTraceHistory()

    // Build summary
    const summary = {
      osCoreMode: OS_CORE_MODE,
      osEnforced: OS_ENFORCED,
      isFullExecution,
      osVersion: OS_CORE_STATE.version,
      matrixPassRate: `${passedCount}/${totalCount}`,
      allTestsPassed: passedCount === totalCount,
      traceHistoryCount: traceHistory.length,
    }

    // Build recommendations
    const recommendations: string[] = []

    if (!isFullExecution) {
      recommendations.push(
        "OS is not in full execution mode. Set OS_CORE_MODE=full and OS_ENFORCED=true for terminal decisions.",
      )
    }

    if (passedCount < totalCount) {
      const failed = matrixResults.filter((r) => !r.passed)
      recommendations.push(
        `${failed.length} matrix tests failed. Review decision routing for: ${failed.map((f) => f.trigger).join(", ")}`,
      )
    }

    if (traceHistory.length === 0) {
      recommendations.push("No decision traces recorded. Send test messages to populate trace history.")
    }

    // Build audit report
    const auditReport = {
      timestamp: new Date().toISOString(),
      summary,
      flags: {
        OS_CORE_MODE,
        OS_ENFORCED,
        isFullExecution,
        NODE_ENV: process.env.NODE_ENV ?? "unknown",
      },
      matrixResults,
      traceHistory: traceHistory.slice(-20), // Last 20 traces
      recommendations,
      decisionMatrix: DECISION_MATRIX,
    }

    console.log("[DecisionContract] Audit report generated", {
      passRate: summary.matrixPassRate,
      isFullExecution,
      recommendationsCount: recommendations.length,
    })

    return NextResponse.json({
      ok: true,
      ...auditReport,
    })
  } catch (error) {
    console.error("[DecisionContract] Audit error:", error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    )
  }
}
