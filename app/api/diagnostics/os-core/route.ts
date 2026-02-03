/**
 * OS Core Diagnostics Endpoint
 * GET /api/diagnostics/os-core?m=<message>&lang=<pl|en>
 */

import { NextResponse } from "next/server"
import { runOsCore, OS_CORE_MODE, type OsCoreContext } from "@/lib/adaptain/os-core"
import { runOsKernel, type OsKernelAction, type OsKernelParams } from "@/lib/os/os-kernel"
import { shouldRequireKnowledge, explainKnowledgePolicy } from "@/lib/knowledge/knowledge-gate-policy"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const message = searchParams.get("m") || "Z jednej strony chcę X, ale boję się Y"
  const lang = (searchParams.get("lang") as "pl" | "en") || "pl"

  let osCoreContext: OsCoreContext | null = null
  let osCoreError: string | null = null

  try {
    osCoreContext = runOsCore(message, lang, "conversational", "problem")
  } catch (err) {
    osCoreError = (err as Error).message
  }

  let kernelAction: OsKernelAction | null = null
  if (osCoreContext) {
    const kernelParams: OsKernelParams = {
      ctx: osCoreContext,
      userMessage: message,
      language: lang,
      knowledgeChunksFound: 0, // Simulate worst case
      requestedMode: "chat",
    }
    kernelAction = runOsKernel(kernelParams)
  }

  // Check knowledge policy
  const requireKnowledge = osCoreContext
    ? shouldRequireKnowledge({
        conversationMode: osCoreContext.conversationMode,
        routingMove: osCoreContext.routing.move,
        userMessage: message,
      })
    : null

  const policyExplanation = osCoreContext
    ? explainKnowledgePolicy({
        conversationMode: osCoreContext.conversationMode,
        routingMove: osCoreContext.routing.move,
        userMessage: message,
      })
    : null

  const result = {
    osCoreMode: OS_CORE_MODE,
    input: {
      message: message.slice(0, 100) + (message.length > 100 ? "..." : ""),
      language: lang,
    },
    detected: osCoreContext
      ? {
          conversationMode: osCoreContext.conversationMode,
          routingMove: osCoreContext.routing.move,
          routingReason: osCoreContext.routing.reason,
          spineStage: osCoreContext.spineStage,
          regulatoryFunction: osCoreContext.routing.regulatoryFunction,
        }
      : null,
    latentState: osCoreContext
      ? {
          certainty: osCoreContext.latentState.certainty.toFixed(2),
          agency: osCoreContext.latentState.agency.toFixed(2),
          control: osCoreContext.latentState.control.toFixed(2),
          avoidance: osCoreContext.latentState.avoidance.toFixed(2),
          conflict: osCoreContext.latentState.conflict.toFixed(2),
          readiness: osCoreContext.latentState.readiness.toFixed(2),
          confidence: osCoreContext.latentState.confidence.toFixed(2),
        }
      : null,
    requireKnowledge,
    policyExplanation,
    kernelAction: kernelAction
      ? {
          kind: kernelAction.kind,
          reason: kernelAction.reason,
          text: "text" in kernelAction ? kernelAction.text.slice(0, 150) + "..." : null,
        }
      : null,
    error: osCoreError,
    timestamp: new Date().toISOString(),
  }

  console.log("[OS_CORE_DIAGNOSTIC]", JSON.stringify(result, null, 2))

  return NextResponse.json(result)
}
