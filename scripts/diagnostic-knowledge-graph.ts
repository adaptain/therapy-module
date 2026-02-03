/**
 * Diagnostic_Adaptain_KnowledgeGraph_v527
 *
 * Tests TherapeuticKnowledgeGraph functionality:
 * 1. Graph loading and node matching
 * 2. resolveInsightUsingKnowledge() and resolveInsightFromKnowledgeGraph()
 * 3. insight.depth and awareness handling
 * 4. Different emotional scenarios (relational, somatic, shame, existential)
 */

import { TherapeuticKnowledgeGraph, findMatchingNodes } from "@/lib/therapy/TherapeuticKnowledgeGraph"

import { resolveInsightUsingKnowledge } from "@/lib/adaptain/therapeutic-knowledge-base"

import { generateResolutionVoice } from "@/lib/internal/observer-context"

import type { Insight } from "@/lib/adaptain/insight"

// ─────────────────────────────────────────────────────────────────────────────
// TEST DATA
// ─────────────────────────────────────────────────────────────────────────────

const TEST_CASES = [
  {
    id: "relational",
    text: "lęk przed odrzuceniem",
    expectedNodeIds: ["fear_of_rejection"],
  },
  {
    id: "somatic",
    text: "ból w klatce piersiowej przy stresie",
    expectedNodeIds: ["somatic_emotion_binding"],
  },
  {
    id: "self-image",
    text: "czuję się gorszy od innych",
    expectedNodeIds: ["shame_core_schema"],
  },
  {
    id: "existential",
    text: "wszystko wydaje się bez sensu",
    expectedNodeIds: ["existential_uncertainty"],
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// DIAGNOSTIC FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

interface DiagnosticResult {
  graph_load: boolean
  graph_node_count: number
  matching_nodes: {
    testId: string
    text: string
    matchedNodes: string[]
    expectedNodes: string[]
    match_success: boolean
  }[]
  depth_override_worked: boolean
  awareness_error: boolean
  awareness_error_message?: string
  resolution_sources: Record<string, "KnowledgeGraph" | "PatternMatch" | "GPT fallback" | "none">
  resolution_texts: Record<string, string>
}

function runDiagnostic(): DiagnosticResult {
  console.log("[v0] ========== DIAGNOSTIC: KnowledgeGraph v527 ==========")

  // 1. Check graph loading
  const graphLoaded = Array.isArray(TherapeuticKnowledgeGraph) && TherapeuticKnowledgeGraph.length > 0
  console.log(`[v0] Graph loaded: ${graphLoaded}, nodes: ${TherapeuticKnowledgeGraph.length}`)

  // 2. Test findMatchingNodes for each test case
  const matchingNodesResults = TEST_CASES.map((tc) => {
    const nodes = findMatchingNodes(tc.text)
    const matchedIds = nodes.map((n) => n.id)
    const expectedMatch = tc.expectedNodeIds.every((id) => matchedIds.includes(id))

    console.log(`[v0] Test "${tc.id}": "${tc.text}"`)
    console.log(`[v0]   → Matched: [${matchedIds.join(", ")}]`)
    console.log(`[v0]   → Expected: [${tc.expectedNodeIds.join(", ")}]`)
    console.log(`[v0]   → Success: ${expectedMatch}`)

    return {
      testId: tc.id,
      text: tc.text,
      matchedNodes: matchedIds,
      expectedNodes: tc.expectedNodeIds,
      match_success: expectedMatch,
    }
  })

  // 3. Test resolveInsightUsingKnowledge with depth=3
  let depthOverrideWorked = true
  let awarenessError = false
  let awarenessErrorMessage: string | undefined

  const resolutionSources: Record<string, "KnowledgeGraph" | "PatternMatch" | "GPT fallback" | "none"> = {}
  const resolutionTexts: Record<string, string> = {}

  for (const tc of TEST_CASES) {
    // Create mock insight with depth=3
    const mockInsight: Insight = {
      id: `test-insight-${tc.id}`,
      coreInsight: tc.text,
      userText: tc.text,
      category: tc.id === "somatic" ? "somatic" : tc.id === "existential" ? "cognitive" : "emotional",
      depth: 3, // Forced depth
      confidence: 0.9,
      timestamp: Date.now(),
      insightLevel: "awareness",
      // Deliberately NOT setting 'awareness' to test error handling
    }

    console.log(`[v0] Testing resolveInsightUsingKnowledge for "${tc.id}" with depth=3`)

    try {
      const resolution = resolveInsightUsingKnowledge(mockInsight)

      if (resolution) {
        // Check source
        if (resolution.source.includes("TherapeuticKnowledgeGraph")) {
          resolutionSources[tc.id] = "KnowledgeGraph"
        } else if (resolution.source.includes("TherapeuticKnowledgeBase")) {
          resolutionSources[tc.id] = "PatternMatch"
        } else {
          resolutionSources[tc.id] = "GPT fallback"
        }

        resolutionTexts[tc.id] = resolution.text.slice(0, 100) + "..."
        console.log(`[v0]   → Source: ${resolutionSources[tc.id]}`)
        console.log(`[v0]   → PatternId: ${resolution.patternId}`)
      } else {
        resolutionSources[tc.id] = "none"
        resolutionTexts[tc.id] = "(no resolution)"
        depthOverrideWorked = false
        console.log(`[v0]   → No resolution returned`)
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err)
      console.log(`[v0]   → ERROR: ${errorMsg}`)

      if (errorMsg.includes("awareness")) {
        awarenessError = true
        awarenessErrorMessage = errorMsg
      }

      resolutionSources[tc.id] = "none"
      resolutionTexts[tc.id] = `ERROR: ${errorMsg}`
      depthOverrideWorked = false
    }
  }

  // 4. Test generateResolutionVoice
  console.log("[v0] Testing generateResolutionVoice...")
  try {
    const testInsights: Insight[] = TEST_CASES.map((tc) => ({
      id: `voice-test-${tc.id}`,
      coreInsight: tc.text,
      userText: tc.text,
      category: "emotional" as const,
      depth: 3,
      confidence: 0.9,
      timestamp: Date.now(),
      insightLevel: "awareness" as const,
    }))

    const voiceResult = generateResolutionVoice(testInsights, [])
    if (voiceResult) {
      console.log(`[v0] generateResolutionVoice returned: "${voiceResult.text.slice(0, 80)}..."`)
    } else {
      console.log(`[v0] generateResolutionVoice returned null`)
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err)
    console.log(`[v0] generateResolutionVoice ERROR: ${errorMsg}`)
    if (errorMsg.includes("awareness")) {
      awarenessError = true
      awarenessErrorMessage = errorMsg
    }
  }

  // Build result
  const result: DiagnosticResult = {
    graph_load: graphLoaded,
    graph_node_count: TherapeuticKnowledgeGraph.length,
    matching_nodes: matchingNodesResults,
    depth_override_worked: depthOverrideWorked,
    awareness_error: awarenessError,
    awareness_error_message: awarenessErrorMessage,
    resolution_sources: resolutionSources,
    resolution_texts: resolutionTexts,
  }

  console.log("[v0] ========== DIAGNOSTIC RESULT ==========")
  console.log(JSON.stringify(result, null, 2))

  return result
}

// ─────────────────────────────────────────────────────────────────────────────
// RUN DIAGNOSTIC
// ─────────────────────────────────────────────────────────────────────────────

const diagnosticResult = runDiagnostic()

// Export for inspection
console.log("\n[v0] FINAL REPORT:")
console.log(`graph_load: ${diagnosticResult.graph_load}`)
console.log(`graph_node_count: ${diagnosticResult.graph_node_count}`)
console.log(`depth_override_worked: ${diagnosticResult.depth_override_worked}`)
console.log(`awareness_error: ${diagnosticResult.awareness_error}`)
if (diagnosticResult.awareness_error) {
  console.log(`BLOCKER_AWARENESS: ${diagnosticResult.awareness_error_message}`)
}
console.log(`resolution_sources: ${JSON.stringify(diagnosticResult.resolution_sources)}`)
