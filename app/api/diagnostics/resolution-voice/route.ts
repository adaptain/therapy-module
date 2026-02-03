import { NextResponse } from "next/server"
import { generateResolutionVoice } from "@/lib/internal/observer-context"
import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"
import type { Insight } from "@/lib/adaptain/insight"
import type { CausalLink } from "@/lib/adaptain/session-memory"

interface TestParams {
  userUtterance: string
  insightCategory: "emotional" | "cognitive" | "somatic" | "behavioral" | "relational"
  retrievedKnowledgeOnly: boolean
  contextQuote: string
  causalChain: string[]
  language: string
}

export async function POST(request: Request) {
  try {
    const params: TestParams = await request.json()

    console.log("[RESOLUTION_VOICE_TEST] Input params:", JSON.stringify(params, null, 2))

    // Step 1: Retrieve knowledge chunks based on input
    const knowledgeChunks = retrieveRelevantKnowledge({
      quote: params.contextQuote,
      insightCategory: params.insightCategory,
      causalChain: params.causalChain,
      limit: 5,
    })

    console.log(`[RESOLUTION_VOICE_TEST] Retrieved ${knowledgeChunks.length} knowledge chunks`)

    // Step 2: Create a synthetic Insight from the params
    const syntheticInsight: Insight = {
      id: `test-insight-${Date.now()}`,
      timestamp: Date.now(),
      userText: params.userUtterance,
      aiResponse: "",
      coreInsight: params.contextQuote,
      insightLevel: "pattern", // Assume pattern for behavioral
      category: params.insightCategory,
      depth: 3, // Force depth 3 to trigger resolution
      confidence: 0.85,
      hasResolution: false,
    }

    // Step 3: Parse causalChain into CausalLink[] format
    const causalLinks: CausalLink[] = []
    if (params.causalChain && params.causalChain.length > 0) {
      // Create chain from sequential elements
      for (let i = 0; i < params.causalChain.length - 1; i++) {
        const fromInsight: Insight = {
          id: `chain-${i}`,
          timestamp: Date.now() - (params.causalChain.length - i) * 1000,
          userText: params.causalChain[i],
          aiResponse: "",
          coreInsight: params.causalChain[i],
          insightLevel: "awareness",
          category: params.insightCategory,
          depth: 2,
          confidence: 0.7,
        }
        const toInsight: Insight = {
          id: `chain-${i + 1}`,
          timestamp: Date.now() - (params.causalChain.length - i - 1) * 1000,
          userText: params.causalChain[i + 1],
          aiResponse: "",
          coreInsight: params.causalChain[i + 1],
          insightLevel: "awareness",
          category: params.insightCategory,
          depth: 2,
          confidence: 0.7,
        }
        causalLinks.push({
          from: fromInsight,
          to: toInsight,
          type: "temporal",
          strength: 0.6,
        })
      }
    }

    // Step 4: Call generateResolutionVoice
    const resolutionResult = generateResolutionVoice([syntheticInsight], causalLinks, "fennek")

    // Step 5: Build diagnostic report
    const report = {
      input: params,
      knowledgeRetrieval: {
        chunksFound: knowledgeChunks.length,
        chunks: knowledgeChunks.map((c) => ({
          id: c.id,
          domain: c.domain,
          preview: c.content.slice(0, 100) + "...",
        })),
      },
      syntheticInsight: {
        id: syntheticInsight.id,
        category: syntheticInsight.category,
        depth: syntheticInsight.depth,
        coreInsight: syntheticInsight.coreInsight,
      },
      causalLinksGenerated: causalLinks.length,
      resolutionResult: resolutionResult
        ? {
            text: resolutionResult.text,
            type: resolutionResult.type,
            shouldMarkResolution: resolutionResult.shouldMarkResolution,
          }
        : null,
      success: resolutionResult !== null,
      timestamp: new Date().toISOString(),
    }

    console.log("[RESOLUTION_VOICE_TEST] Report:", JSON.stringify(report, null, 2))

    return NextResponse.json(report)
  } catch (error) {
    console.error("[RESOLUTION_VOICE_TEST] Error:", error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 },
    )
  }
}

export async function GET() {
  // Run default test case from user's specification
  const defaultParams: TestParams = {
    userUtterance: "Czuję, że nie potrafię się odciąć od dawnych schematów, mimo że wiem, że mi szkodzą.",
    insightCategory: "behavioral",
    retrievedKnowledgeOnly: true,
    contextQuote: "Nie potrafię się odciąć od dawnych schematów, mimo że wiem, że mi szkodzą.",
    causalChain: ["schemat", "powtarzalność", "poczucie braku zmiany"],
    language: "pl",
  }

  // Create synthetic request
  const mockRequest = new Request("http://localhost/api/diagnostics/resolution-voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(defaultParams),
  })

  return POST(mockRequest)
}
