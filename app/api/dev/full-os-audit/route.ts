/**
 * API Route for Full OS Layers Audit
 * This runs on the server where all imports work correctly.
 */

import { NextResponse } from "next/server"
import { runFullOsLayersAudit, getManualTestPrompts } from "@/lib/diagnostics/full-os-audit"
import { getKnowledgeStats, KNOWLEDGE_VERSION, invalidateKnowledgeCache } from "@/lib/knowledge/knowledge-ingestor"

interface AuditApiResponse {
  ok: boolean
  meta: {
    knowledgeVersion: string
    domainsCount: number
    totalFilesCount: number
    totalChunksCount: number
    activeDomains: string[]
  }
  inventory: {
    domains: Array<{ name: string; chunkCount: number; fileCount: number }>
    files: string[]
    chunkCountsPerDomain: Record<string, number>
  }
  report?: any
  manualTests?: Record<string, any[]>
  decisionPathway?: any
  testTraces?: any[]
  warnings?: any[]
  timestamp: string
  autoRefreshed: boolean
  error?: string
  stack?: string
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const forceRefresh = searchParams.get("refresh") === "true"

  const emptyMeta = {
    knowledgeVersion: KNOWLEDGE_VERSION || "unknown",
    domainsCount: 0,
    totalFilesCount: 0,
    totalChunksCount: 0,
    activeDomains: [] as string[],
  }

  const emptyInventory = {
    domains: [] as Array<{ name: string; chunkCount: number; fileCount: number }>,
    files: [] as string[],
    chunkCountsPerDomain: {} as Record<string, number>,
  }

  try {
    if (forceRefresh) {
      invalidateKnowledgeCache()
      console.log("[AUDIT_API] Cache invalidated for realtime refresh")
    }

    const report = await runFullOsLayersAudit()
    const manualTests = getManualTestPrompts()
    const stats = getKnowledgeStats() ?? {
      domainsCount: 0,
      totalFiles: 0,
      totalChunks: 0,
      activeDomains: [],
      byDomain: {},
    }

    const inventoryDomains = Object.entries(report?.section1_knowledgeInventory?.domains ?? {}).map(
      ([name, data]: [string, any]) => ({
        name,
        chunkCount: data?.totalChunks ?? 0,
        fileCount: (data?.files ?? []).length,
      }),
    )

    const allFiles: string[] = []
    for (const [, data] of Object.entries(report?.section1_knowledgeInventory?.domains ?? {})) {
      const files = (data as any)?.files ?? []
      allFiles.push(...files)
    }

    const response: AuditApiResponse = {
      ok: true,
      meta: {
        knowledgeVersion: KNOWLEDGE_VERSION || "unknown",
        domainsCount: stats?.domainsCount ?? 0,
        totalFilesCount: stats?.totalFiles ?? 0,
        totalChunksCount: stats?.totalChunks ?? 0,
        activeDomains: stats?.activeDomains ?? [],
      },
      inventory: {
        domains: inventoryDomains,
        files: allFiles,
        chunkCountsPerDomain: report?.section1_knowledgeInventory?.chunkCountsPerDomain ?? {},
      },
      report,
      manualTests,
      decisionPathway: report?.section2_decisionPathway,
      testTraces: report?.section3_testTraces ?? [],
      warnings: report?.section4_warnings ?? [],
      timestamp: new Date().toISOString(),
      autoRefreshed: forceRefresh,
    }

    return NextResponse.json(response)
  } catch (error) {
    const errorResponse: AuditApiResponse = {
      ok: false,
      meta: emptyMeta,
      inventory: emptyInventory,
      timestamp: new Date().toISOString(),
      autoRefreshed: forceRefresh,
      error: (error as Error)?.message ?? "Unknown error",
      stack: (error as Error)?.stack,
    }
    return NextResponse.json(errorResponse, { status: 500 })
  }
}
