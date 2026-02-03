/**
 * Full Audit Endpoint — ADAPTAIN OS v635
 * /api/diagnostics/full-audit
 * 
 * Returns layer registry with ACTIVE/PRESENT_NOT_WIRED/MISSING status.
 * Does NOT call LLM. Does NOT run conversation.
 * Only reads manifest + last chat trace.
 */

import { NextResponse } from "next/server"
import { buildFullAudit } from "@/lib/adaptain/full-audit"

export async function GET() {
  try {
    const audit = await buildFullAudit()
    return NextResponse.json(audit, { status: 200 })
  } catch (error) {
    return NextResponse.json(
      {
        error: "Audit failed",
        message: (error as Error).message,
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    )
  }
}
