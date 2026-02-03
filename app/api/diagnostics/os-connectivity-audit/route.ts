/**
 * OS Connectivity Audit Endpoint
 * DEV-ONLY diagnostic for visualizing OS layer connections
 *
 * GET /api/diagnostics/os-connectivity-audit
 * Query params:
 *   - format: "json" | "text" (default: "json")
 *   - diagnostics: "0" | "1" (override DIAGNOSTICS_ON for this request)
 */

import { NextResponse } from "next/server"
import {
  runFullOsConnectivityAudit,
  generateHumanReadableSummary,
  type OsConnectivityAuditReport,
} from "@/lib/diagnostics/os-connectivity-audit"

export const dynamic = "force-dynamic"

interface AuditApiResponse {
  ok: boolean
  report?: OsConnectivityAuditReport
  meta: {
    generatedAtISO: string
    diagnosticsOnEffective: boolean
    appVersionOrCommitIfAvailable: string
  }
  textSummary?: string
  error?: string
}

export async function GET(request: Request): Promise<Response> {
  const startTime = Date.now()

  try {
    const url = new URL(request.url)
    const format = url.searchParams.get("format") || "json"
    const diagnosticsParam = url.searchParams.get("diagnostics")

    // Determine effective diagnostics mode
    const envDiagnostics = process.env.DIAGNOSTICS_ON === "true"
    const diagnosticsOnEffective = diagnosticsParam !== null ? diagnosticsParam === "1" : envDiagnostics

    console.log("[OS_CONNECTIVITY_AUDIT] Starting audit", {
      format,
      diagnosticsOnEffective,
      envDiagnostics,
      overridden: diagnosticsParam !== null,
    })

    // Run the audit
    const report = runFullOsConnectivityAudit(diagnosticsOnEffective)
    const textSummary = generateHumanReadableSummary(report)

    const response: AuditApiResponse = {
      ok: true,
      report,
      meta: {
        generatedAtISO: new Date().toISOString(),
        diagnosticsOnEffective,
        appVersionOrCommitIfAvailable: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "local-dev",
      },
      textSummary,
    }

    const durationMs = Date.now() - startTime
    console.log(`[OS_CONNECTIVITY_AUDIT] Audit complete in ${durationMs}ms`, {
      layersCount: report.layerRegistry.length,
      edgesCount: report.connectivityGraph.edges.length,
      testTracesCount: report.testTraces.length,
      chunksRetrieved: report.testTraces.reduce((sum, t) => sum + t.retrieval.selections.length, 0),
    })

    if (format === "text") {
      return new Response(textSummary, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    }

    return NextResponse.json(response, { status: 200 })
  } catch (error) {
    console.error("[OS_CONNECTIVITY_AUDIT] Error:", error)

    const errorResponse: AuditApiResponse = {
      ok: false,
      meta: {
        generatedAtISO: new Date().toISOString(),
        diagnosticsOnEffective: false,
        appVersionOrCommitIfAvailable: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "local-dev",
      },
      error: error instanceof Error ? error.message : "Unknown error",
    }

    return NextResponse.json(errorResponse, { status: 500 })
  }
}
