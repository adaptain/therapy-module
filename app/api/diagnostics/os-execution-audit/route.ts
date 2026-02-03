/**
 * OS Execution Audit Endpoint
 * GET /api/diagnostics/os-execution-audit
 * Query params:
 *   - format: "json" | "text" (default: "json")
 *   - runTrace: "0" | "1" (default: "0") — run functional test trace
 */

import { NextResponse } from "next/server"
import {
  captureBeforeState,
  generateOsExecutionAudit,
  generateHumanReadableAudit,
  type OsExecutionTraceSample,
} from "@/lib/diagnostics/os-execution-audit"
import { OS_CORE_MODE, OS_ENFORCED, shouldKernelDecide, OS_CORE_STATE } from "@/lib/adaptain/os-core"
import { runOsKernel, type OsKernelParams } from "@/lib/os/os-kernel"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const format = url.searchParams.get("format") || "json"
  const runTrace = url.searchParams.get("runTrace") === "1"

  console.log("[OS_EXECUTION_AUDIT] Starting audit", { format, runTrace })

  // Capture before state (simulated — in real scenario this would be from before deployment)
  const beforeState = captureBeforeState()

  // Optionally run a functional trace
  let traceSample: OsExecutionTraceSample | null = null

  if (runTrace && shouldKernelDecide()) {
    const testInput = "hej, dzis spokojny dzien"
    const expectedTrigger = "SOFT_ENTRY"
    const expectedOutput = "Rozumiem. Spokojny dzień"

    // Run the kernel with test input
    const params: OsKernelParams = {
      ctx: null,
      userMessage: testInput,
      language: "pl",
      knowledgeChunksFound: 0,
      requestedMode: "chat",
    }

    const result = runOsKernel(params)

    traceSample = {
      input: testInput,
      expectedTrigger,
      expectedOutput,
      actualTrigger: result.kind,
      actualOutput: "text" in result ? result.text : "(no text)",
      passed:
        result.kind === "SOFT_ENTRY" &&
        ("text" in result ? result.text.includes("Spokojny") || result.text.includes("spokojny") : false),
    }

    console.log("[OS_EXECUTION_AUDIT] Trace result:", traceSample)
  }

  // Generate the audit report
  const report = generateOsExecutionAudit(beforeState, traceSample ?? undefined)

  if (format === "text") {
    const textReport = generateHumanReadableAudit(report)
    return new NextResponse(textReport, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  }

  return NextResponse.json({
    ok: true,
    report,
    runtimeState: {
      OS_CORE_MODE,
      OS_ENFORCED,
      shouldKernelDecide: shouldKernelDecide(),
      OS_CORE_STATE,
    },
  })
}
