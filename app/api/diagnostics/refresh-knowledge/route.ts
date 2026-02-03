import { NextResponse } from "next/server"
import {
  ingestAllKnowledge,
  getKnowledgeStats,
  invalidateKnowledgeCache,
  KNOWLEDGE_VERSION,
} from "@/lib/knowledge/knowledge-ingestor"

export async function GET() {
  // Only allow in development
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not available in production" }, { status: 404 })
  }

  try {
    // Invalidate cache
    invalidateKnowledgeCache()

    // Force re-ingestion
    const chunks = ingestAllKnowledge()

    // Get stats
    const stats = getKnowledgeStats()

    return NextResponse.json({
      status: "OK",
      message: "Knowledge cache refreshed",
      knowledgeVersion: KNOWLEDGE_VERSION,
      totalChunks: chunks.length,
      ...stats,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("[REFRESH_KNOWLEDGE] Error:", error)
    return NextResponse.json(
      {
        status: "ERROR",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
