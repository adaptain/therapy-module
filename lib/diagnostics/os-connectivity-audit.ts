/**
 * OS Connectivity Audit v1.0
 * DEV-ONLY diagnostic tool for visualizing connections between OS layers
 *
 * Shows:
 * - Layer registry with status (ACTIVE/PARTIAL/DISABLED)
 * - Connectivity graph (nodes + edges)
 * - Runtime traces for test inputs
 * - Recommendations for Phase 2
 */

import { OS_CORE_MODE, OS_ENFORCED } from "@/lib/adaptain/os-core"
import { ingestAllKnowledge, getKnowledgeStats, KNOWLEDGE_VERSION } from "@/lib/knowledge/knowledge-ingestor"
import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"
import type { KnowledgeChunk, KnowledgeDomain } from "@/lib/knowledge/types"

// ============================================================================
// TYPES
// ============================================================================

export type LayerType = "engine" | "policy" | "kernel" | "retriever" | "ingestor" | "ui"
export type LayerStatus = "ACTIVE" | "PARTIAL" | "DISABLED"
export type EdgeKind = "calls" | "gates" | "routes" | "retrieves" | "summarizes"

export interface LayerRegistryEntry {
  name: string
  path: string
  type: LayerType
  status: LayerStatus
  disabledReason?: string
  sourceOfTruth?: string
}

export interface GraphNode {
  id: string
  label: string
  type: LayerType
}

export interface GraphEdge {
  from: string
  to: string
  kind: EdgeKind
  note?: string
}

export interface ConnectivityGraph {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export interface RetrievalSelection {
  domain: KnowledgeDomain
  file: string
  chunkId: string
  score: number
  excerptPreview: string
}

export interface TestTrace {
  input: string
  detected: {
    insightTypes?: string[]
    insightCategory?: string
    depth?: number
    phase?: string
  }
  path: string[]
  retrieval: {
    called: boolean
    selections: RetrievalSelection[]
  }
  outputs: {
    mode: string
    responseStyle: string
    usedBridges?: string[]
  }
  warnings: string[]
  domainsBeforeLinker?: string[]
  domainsAfterLinker?: string[]
  linkerAddedDomains?: string[]
  moveReason?: string
  moveWasOverridden?: boolean
  knowledgeFallback?: "knowledge_grounded" | "reasoning_only"
  knowledgeChunksCount?: number
}

export interface RuntimeFlags {
  knowledgeOnlyMode: boolean
  osCoreMode: string
  osEnforced: boolean
  hdrl: boolean
  diagnosticsOn: boolean
  sourceOfTruth: string
  rawEnvProbe: RawEnvProbe
}

export interface RawEnvProbe {
  OS_CORE_MODE: string | null
  OS_ENFORCED: string | null
  NODE_ENV: string | null
  DIAGNOSTICS_ON: string | null
}

export interface RoutingMatrixEntry {
  trigger: string
  expectedNext: string[]
  notes: string
}

export interface Recommendation {
  step: number
  title: string
  why: string
  whereIntegrate?: string
  ruleShape?: string
  howVerify: string
}

export interface OsConnectivityAuditReport {
  knowledge: {
    version: string
    domains: string[]
    filesCount: number
    chunksCount: number
    filesByDomain: Record<string, Array<{ file: string; chunks: number }>>
  }
  runtimeFlags: RuntimeFlags
  layerRegistry: LayerRegistryEntry[]
  connectivityGraph: ConnectivityGraph
  routingMatrix: RoutingMatrixEntry[]
  testTraces: TestTrace[]
  recommendations: {
    nextStepsOrdered: Recommendation[]
    mustNotDoNow: string[]
  }
}

// ============================================================================
// TEST INPUTS (REQUIRED 8+)
// ============================================================================

export const TEST_INPUTS: string[] = [
  "Mieliłem w głowie godzinę i potem musiałem coś zjeść, żeby to uciszyć.",
  "Czuję wstyd po tym jak się odezwałem w kłótni i potem unikam rozmowy.",
  "Odkładam tę rozmowę z szefem od miesiąca, bo boję się konfliktu.",
  "Chcę zacząć regularnie, ale po 2 dniach tracę ciągłość i odpuszczam.",
  "Po kawie mam energię, a potem nagle zjazd i muszę coś podjeść.",
  "Nie mogę przestać analizować — kręcę ten sam temat w głowie.",
  "Muszę to zrobić perfekcyjnie, inaczej nie zaczynam.",
  "Jestem niewyspany i wszystko mnie przeciąża, scrolluję i uciekam w bodźce.",
]

// ============================================================================
// LAYER REGISTRY BUILDER
// ============================================================================

export function buildLayerRegistry(): LayerRegistryEntry[] {
  const knowledgeOnlyMode = process.env.KNOWLEDGE_ONLY_MODE === "true"
  const osCoreMode = OS_CORE_MODE
  const hdrlMode = process.env.HDRL_MODE !== "false"

  const layers: LayerRegistryEntry[] = [
    // Engines
    {
      name: "os-core",
      path: "lib/adaptain/os-core.ts",
      type: "engine",
      status: osCoreMode === "full" ? "ACTIVE" : osCoreMode === "hint" ? "PARTIAL" : "DISABLED",
      disabledReason: osCoreMode === "off" ? "OS_CORE_MODE=off" : undefined,
      sourceOfTruth: `OS_CORE_MODE=${osCoreMode}`,
    },
    {
      name: "pipeline-governor",
      path: "lib/adaptain/pipeline-governor.ts",
      type: "engine",
      status: "ACTIVE",
      sourceOfTruth: "Always active when chat endpoint called",
    },
    {
      name: "insight-engine",
      path: "lib/adaptain/insight.ts",
      type: "engine",
      status: "ACTIVE",
      sourceOfTruth: "Insight detection runs on every message",
    },
    {
      name: "narrative-engine",
      path: "lib/adaptain/narrative-engine.ts",
      type: "engine",
      status: hdrlMode ? "ACTIVE" : "DISABLED",
      disabledReason: !hdrlMode ? "HDRL_MODE=false" : undefined,
      sourceOfTruth: `HDRL_MODE=${hdrlMode}`,
    },
    {
      name: "resolution-engine",
      path: "lib/adaptain/breakthrough.ts",
      type: "engine",
      status: "ACTIVE",
      sourceOfTruth: "Resolution generation on deep insights",
    },
    {
      name: "therapeutic-summary",
      path: "lib/adaptain/therapeutic-knowledge-base.ts",
      type: "engine",
      status: "ACTIVE",
      sourceOfTruth: "Summaries generated on insight detection",
    },

    // Policies
    {
      name: "response-policy",
      path: "lib/adaptain/response-policy.ts",
      type: "policy",
      status: "ACTIVE",
      sourceOfTruth: "Applied to all assistant outputs",
    },
    {
      name: "reflection-policy",
      path: "lib/adaptain/pipeline-governor.ts",
      type: "policy",
      status: "ACTIVE",
      sourceOfTruth: "Governs reflection generation cooldown",
    },
    {
      name: "draft-validator",
      path: "lib/adaptain/draft-validator.ts",
      type: "policy",
      status: "ACTIVE",
      sourceOfTruth: "Validates LLM drafts before output",
    },
    {
      name: "response-plan",
      path: "lib/adaptain/response-plan.ts",
      type: "policy",
      status: "ACTIVE",
      sourceOfTruth: "Builds response constraints",
    },

    // Kernel
    {
      name: "os-kernel",
      path: "lib/os/os-kernel.ts",
      type: "kernel",
      status: osCoreMode !== "off" ? "ACTIVE" : "DISABLED",
      disabledReason: osCoreMode === "off" ? "OS_CORE_MODE=off" : undefined,
      sourceOfTruth: `OS_CORE_MODE=${osCoreMode}`,
    },

    // Retriever/Ingestor
    {
      name: "knowledge-retriever",
      path: "lib/knowledge/knowledge-retriever.ts",
      type: "retriever",
      status: knowledgeOnlyMode ? "ACTIVE" : "ACTIVE",
      sourceOfTruth: "Always available for knowledge lookup",
    },
    {
      name: "knowledge-ingestor",
      path: "lib/knowledge/knowledge-ingestor.ts",
      type: "ingestor",
      status: "ACTIVE",
      sourceOfTruth: `KNOWLEDGE_VERSION=${KNOWLEDGE_VERSION}`,
    },
    {
      name: "knowledge-gate",
      path: "lib/knowledge/knowledge-gate.ts",
      type: "policy",
      status: "ACTIVE",
      sourceOfTruth: "Gates knowledge retrieval decisions",
    },
    {
      name: "knowledge-domain-bridge",
      path: "lib/adaptain/knowledge-domain-bridge.ts",
      type: "policy",
      status: "ACTIVE",
      sourceOfTruth: "Maps packs to knowledge domains",
    },
  ]

  return layers
}

// ============================================================================
// CONNECTIVITY GRAPH BUILDER
// ============================================================================

export function buildConnectivityGraph(): ConnectivityGraph {
  const nodes: GraphNode[] = [
    { id: "user-input", label: "User Input", type: "ui" },
    { id: "os-core", label: "OS Core", type: "engine" },
    { id: "pipeline-governor", label: "Pipeline Governor", type: "engine" },
    { id: "insight-engine", label: "Insight Engine", type: "engine" },
    { id: "narrative-engine", label: "Narrative Engine", type: "engine" },
    { id: "resolution-engine", label: "Resolution Engine", type: "engine" },
    { id: "therapeutic-summary", label: "Therapeutic Summary", type: "engine" },
    { id: "response-policy", label: "Response Policy", type: "policy" },
    { id: "reflection-policy", label: "Reflection Policy", type: "policy" },
    { id: "draft-validator", label: "Draft Validator", type: "policy" },
    { id: "response-plan", label: "Response Plan", type: "policy" },
    { id: "os-kernel", label: "OS Kernel", type: "kernel" },
    { id: "knowledge-gate", label: "Knowledge Gate", type: "policy" },
    { id: "knowledge-domain-bridge", label: "Domain Bridge", type: "policy" },
    { id: "knowledge-retriever", label: "Knowledge Retriever", type: "retriever" },
    { id: "knowledge-ingestor", label: "Knowledge Ingestor", type: "ingestor" },
    { id: "knowledge-chunks", label: "Knowledge Chunks", type: "ingestor" },
    { id: "llm-driver", label: "LLM Driver", type: "engine" },
    { id: "tts-engine", label: "TTS Engine", type: "engine" },
    { id: "assistant-output", label: "Assistant Output", type: "ui" },
  ]

  const edges: GraphEdge[] = [
    // Input flow
    { from: "user-input", to: "os-core", kind: "calls", note: "route.ts Step 1" },
    { from: "os-core", to: "pipeline-governor", kind: "calls", note: "Routing decision" },
    { from: "os-core", to: "os-kernel", kind: "calls", note: "Terminal check" },

    // Pipeline governor flow
    { from: "pipeline-governor", to: "insight-engine", kind: "calls", note: "Insight detection" },
    { from: "pipeline-governor", to: "reflection-policy", kind: "gates", note: "Cooldown check" },
    { from: "pipeline-governor", to: "narrative-engine", kind: "calls", note: "HDRL narrative" },

    // Insight processing
    { from: "insight-engine", to: "resolution-engine", kind: "calls", note: "Deep insight → resolution" },
    { from: "insight-engine", to: "therapeutic-summary", kind: "summarizes", note: "Generate summary" },

    // Knowledge flow
    { from: "os-kernel", to: "knowledge-gate", kind: "gates", note: "Check knowledge need" },
    { from: "knowledge-gate", to: "knowledge-domain-bridge", kind: "routes", note: "Map pack → domains" },
    { from: "knowledge-domain-bridge", to: "knowledge-retriever", kind: "routes", note: "Domain selection" },
    { from: "knowledge-retriever", to: "knowledge-ingestor", kind: "calls", note: "Get chunks" },
    { from: "knowledge-ingestor", to: "knowledge-chunks", kind: "retrieves", note: "Load from KNOWLEDGE_CONTENT" },

    // Response composition
    { from: "pipeline-governor", to: "response-plan", kind: "calls", note: "Build constraints" },
    { from: "response-plan", to: "llm-driver", kind: "routes", note: "LLM instruction" },
    { from: "llm-driver", to: "draft-validator", kind: "gates", note: "Validate draft" },
    { from: "draft-validator", to: "response-policy", kind: "calls", note: "Apply policy" },
    { from: "response-policy", to: "assistant-output", kind: "routes", note: "Final text" },

    // TTS
    { from: "therapeutic-summary", to: "tts-engine", kind: "summarizes", note: "Voice synthesis" },
    { from: "assistant-output", to: "tts-engine", kind: "calls", note: "If voiceMode=auto" },
  ]

  return { nodes, edges }
}

// ============================================================================
// ROUTING MATRIX
// ============================================================================

export function buildRoutingMatrix(): RoutingMatrixEntry[] {
  return [
    {
      trigger: "KERNEL_REPLY",
      expectedNext: ["assistant-output"],
      notes: "Terminal return from OS Kernel, no LLM call",
    },
    {
      trigger: "NEEDS_KNOWLEDGE",
      expectedNext: ["knowledge-gate", "knowledge-retriever", "response-policy"],
      notes: "Knowledge required but not found, kernel template used",
    },
    {
      trigger: "ALLOW_LLM_WITH_KNOWLEDGE",
      expectedNext: ["knowledge-retriever", "llm-driver", "draft-validator", "response-policy"],
      notes: "Full LLM pipeline with knowledge context",
    },
    {
      trigger: "SOFT_ENTRY",
      expectedNext: ["assistant-output"],
      notes: "Conversational opening detected, soft entry response",
    },
    {
      trigger: "INSIGHT_DETECTED",
      expectedNext: ["insight-engine", "resolution-engine", "therapeutic-summary"],
      notes: "User insight detected, deep processing triggered",
    },
    {
      trigger: "HDRL_ACTIVE",
      expectedNext: ["narrative-engine", "response-plan", "llm-driver"],
      notes: "HDRL mode active, narrative rewrite applied",
    },
  ]
}

// ============================================================================
// TEST TRACE RUNNER
// ============================================================================

interface ScoredChunkWithMeta extends KnowledgeChunk {
  score: number
  matchReasons: string[]
}

export function runTraceForTestInput(input: string, diagnosticsOn: boolean): TestTrace {
  const trace: TestTrace = {
    input,
    detected: {},
    path: ["user-input"],
    retrieval: { called: false, selections: [] },
    outputs: { mode: "THERAPEUTIC", responseStyle: "short" },
    warnings: [],
  }

  // Step 1: Detect patterns in input (simplified detection)
  const detectedPatterns: string[] = []

  if (/miel|analiz|kręc|głow/i.test(input)) {
    detectedPatterns.push("rumination")
    trace.detected.insightCategory = "cognitive"
  }
  if (/wstyd|unik|boj/i.test(input)) {
    detectedPatterns.push("avoidance", "shame")
    trace.detected.insightCategory = "emotional"
  }
  if (/odkładam|boję.*konflikt/i.test(input)) {
    detectedPatterns.push("avoidance", "conflict")
    trace.detected.insightCategory = "relational"
  }
  if (/regular|ciągłość|odpuszcz/i.test(input)) {
    detectedPatterns.push("habit", "behavioral")
    trace.detected.insightCategory = "behavioral"
  }
  if (/kaw|zjazd|podje/i.test(input)) {
    detectedPatterns.push("craving", "nutrition")
    trace.detected.insightCategory = "somatic"
  }
  if (/perfekcyj|muszę.*idealn/i.test(input)) {
    detectedPatterns.push("perfectionism")
    trace.detected.insightCategory = "cognitive"
  }
  if (/niewyspan|przeciąża|scroll/i.test(input)) {
    detectedPatterns.push("sleep", "overstimulation")
    trace.detected.insightCategory = "somatic"
  }
  if (/zjeść|uciszyć/i.test(input)) {
    detectedPatterns.push("craving", "emotional-eating")
    trace.detected.insightCategory = "somatic"
  }

  trace.detected.insightTypes = detectedPatterns
  trace.detected.depth = detectedPatterns.length >= 2 ? 2 : 1

  // Step 2: Simulate path through system
  trace.path.push("os-core")

  if (OS_CORE_MODE !== "off") {
    trace.path.push("os-kernel")
  }

  trace.path.push("pipeline-governor")
  trace.path.push("insight-engine")

  // Step 3: Run actual retrieval if diagnostics enabled
  if (diagnosticsOn) {
    trace.retrieval.called = true
    trace.path.push("knowledge-gate")
    trace.path.push("knowledge-domain-bridge")
    trace.path.push("knowledge-retriever")

    try {
      const chunks = retrieveRelevantKnowledge({
        quote: input,
        insightCategory: trace.detected.insightCategory,
        limit: 5,
      }) as ScoredChunkWithMeta[]

      trace.retrieval.selections = chunks.map((chunk, idx) => ({
        domain: chunk.domain,
        file: chunk.sourceFile,
        chunkId: `${chunk.domain}-${idx}`,
        score: chunk.score || 0,
        excerptPreview: chunk.content.slice(0, 100) + "...",
      }))

      if (chunks.length > 0) {
        trace.outputs.usedBridges = [...new Set(chunks.map((c) => `${c.domain}/${c.sourceFile}`))]
      }
    } catch (err) {
      trace.warnings.push(`Retrieval error: ${err instanceof Error ? err.message : "unknown"}`)
    }
  } else {
    trace.warnings.push("DIAGNOSTICS_ON=false, retrieval selections skipped")
  }

  // Step 4: Determine output mode
  if (trace.retrieval.selections.length === 0 && trace.retrieval.called) {
    trace.outputs.mode = "NEEDS_KNOWLEDGE"
  } else if (trace.retrieval.selections.length > 0) {
    trace.outputs.mode = "ALLOW_LLM_WITH_KNOWLEDGE"
  } else {
    trace.outputs.mode = "KERNEL_REPLY"
  }

  trace.path.push("response-plan")
  trace.path.push("llm-driver")
  trace.path.push("draft-validator")
  trace.path.push("response-policy")
  trace.path.push("assistant-output")

  return trace
}

// ============================================================================
// RECOMMENDATIONS
// ============================================================================

export function buildRecommendations(): OsConnectivityAuditReport["recommendations"] {
  return {
    nextStepsOrdered: [
      {
        step: 1,
        title: "Wlaczenie egzekucji OS w trybie testowym",
        why: "OS_CORE_MODE=full pozwala kernelowi podejmowac decyzje terminalne bez LLM",
        howVerify: "Wyslij 'hej, dzis spokojny dzien' — kernel powinien zwrocic SOFT_ENTRY bez LLM call",
      },
      {
        step: 2,
        title: "DecisionContract",
        why: "Formalizuje kontrakt miedzy OS Core a LLM Driver — kto decyduje o czym",
        whereIntegrate: "lib/adaptain/decision-contract.ts (nowy plik)",
        howVerify: "Audyt pokazuje DecisionContract w layerRegistry + edges do/from niego",
      },
      {
        step: 3,
        title: "FlowGovernor",
        why: "Centralizuje routing miedzy fazami (insight → resolution → narrative)",
        whereIntegrate: "lib/adaptain/flow-governor.ts (nowy plik)",
        howVerify: "FlowGovernor pojawia sie w connectivityGraph jako hub miedzy engines",
      },
      {
        step: 4,
        title: "CrossDomainLinker",
        why: "Laczy chunki z roznych domen na podstawie bridgeRules w .md",
        whereIntegrate: "lib/knowledge/cross-domain-linker.ts",
        ruleShape: "IF domain=psychology AND chunk contains 'bridge→neuroscience' THEN include neuroscience chunks",
        howVerify: "testTraces pokazuja usedBridges z wielu domen dla multi-domain inputow",
      },
    ],
    mustNotDoNow: [
      "Nie dodawac nowych .md w tej fazie",
      "Nie mieszac warstw w odpowiedzi bez DecisionContract",
      "Nie modyfikowac zachowania czatu — tylko DEV diagnostics",
      "Nie implementowac Phase 2 bez przejscia acceptance tests dla Phase 1",
    ],
  }
}

// ============================================================================
// MAIN AUDIT FUNCTION
// ============================================================================

export function runFullOsConnectivityAudit(diagnosticsOn: boolean): OsConnectivityAuditReport {
  // Get knowledge stats
  const stats = getKnowledgeStats()
  const chunks = ingestAllKnowledge()

  // Build filesByDomain
  const filesByDomain: Record<string, Array<{ file: string; chunks: number }>> = {}
  const fileChunkCounts: Record<string, Record<string, number>> = {}

  for (const chunk of chunks) {
    if (!fileChunkCounts[chunk.domain]) {
      fileChunkCounts[chunk.domain] = {}
    }
    if (!fileChunkCounts[chunk.domain][chunk.sourceFile]) {
      fileChunkCounts[chunk.domain][chunk.sourceFile] = 0
    }
    fileChunkCounts[chunk.domain][chunk.sourceFile]++
  }

  for (const domain of Object.keys(fileChunkCounts)) {
    filesByDomain[domain] = Object.entries(fileChunkCounts[domain]).map(([file, count]) => ({
      file,
      chunks: count,
    }))
  }

  // Build runtime flags
  const runtimeFlags: RuntimeFlags = {
    knowledgeOnlyMode: process.env.KNOWLEDGE_ONLY_MODE === "true",
    osCoreMode: OS_CORE_MODE,
    osEnforced: OS_ENFORCED,
    hdrl: process.env.HDRL_MODE !== "false",
    diagnosticsOn,
    sourceOfTruth: "process.env + OS_CORE_MODE/OS_ENFORCED exports",
    rawEnvProbe: {
      OS_CORE_MODE: process.env.OS_CORE_MODE ?? null,
      OS_ENFORCED: process.env.OS_ENFORCED ?? null,
      NODE_ENV: process.env.NODE_ENV ?? null,
      DIAGNOSTICS_ON: process.env.DIAGNOSTICS_ON ?? null,
    },
  }

  // Run test traces
  const testTraces = TEST_INPUTS.map((input) => runTraceForTestInput(input, diagnosticsOn))

  return {
    knowledge: {
      version: KNOWLEDGE_VERSION,
      domains: stats.activeDomains || [],
      filesCount: stats.totalFiles || 0,
      chunksCount: stats.totalChunks || 0,
      filesByDomain,
    },
    runtimeFlags,
    layerRegistry: buildLayerRegistry(),
    connectivityGraph: buildConnectivityGraph(),
    routingMatrix: buildRoutingMatrix(),
    testTraces,
    recommendations: buildRecommendations(),
  }
}

// ============================================================================
// HUMAN-READABLE SUMMARY GENERATOR
// ============================================================================

export function generateHumanReadableSummary(report: OsConnectivityAuditReport): string {
  const lines: string[] = []

  lines.push("=".repeat(60))
  lines.push("OS CONNECTIVITY AUDIT REPORT")
  lines.push("=".repeat(60))
  lines.push("")

  // Flags section
  lines.push("--- RUNTIME FLAGS ---")
  lines.push(`Knowledge Only Mode: ${report.runtimeFlags.knowledgeOnlyMode}`)
  lines.push(`OS Core Mode: ${report.runtimeFlags.osCoreMode}`)
  lines.push(`OS Enforced: ${report.runtimeFlags.osEnforced}`)
  lines.push(`HDRL: ${report.runtimeFlags.hdrl}`)
  lines.push(`Diagnostics On: ${report.runtimeFlags.diagnosticsOn}`)
  lines.push("")
  lines.push("--- RAW ENV PROBE ---")
  lines.push(`OS_CORE_MODE env: ${report.runtimeFlags.rawEnvProbe.OS_CORE_MODE ?? "(not set)"}`)
  lines.push(`OS_ENFORCED env: ${report.runtimeFlags.rawEnvProbe.OS_ENFORCED ?? "(not set)"}`)
  lines.push(`NODE_ENV: ${report.runtimeFlags.rawEnvProbe.NODE_ENV ?? "(not set)"}`)
  lines.push(`DIAGNOSTICS_ON env: ${report.runtimeFlags.rawEnvProbe.DIAGNOSTICS_ON ?? "(not set)"}`)
  lines.push("")

  // Knowledge section
  lines.push("--- KNOWLEDGE ---")
  lines.push(`Version: ${report.knowledge.version}`)
  lines.push(`Domains: ${report.knowledge.domains.join(", ")}`)
  lines.push(`Files: ${report.knowledge.filesCount}`)
  lines.push(`Chunks: ${report.knowledge.chunksCount}`)
  lines.push("")

  // Layer registry section
  lines.push("--- LAYER REGISTRY ---")
  for (const layer of report.layerRegistry) {
    const status = layer.status === "ACTIVE" ? "[OK]" : layer.status === "PARTIAL" ? "[~]" : "[X]"
    lines.push(`${status} ${layer.name} (${layer.type}) - ${layer.sourceOfTruth || ""}`)
    if (layer.disabledReason) {
      lines.push(`    Reason: ${layer.disabledReason}`)
    }
  }
  lines.push("")

  // Connectivity section
  lines.push("--- CONNECTIVITY GRAPH ---")
  lines.push(`Nodes: ${report.connectivityGraph.nodes.length}`)
  lines.push(`Edges: ${report.connectivityGraph.edges.length}`)
  lines.push("Key paths:")
  lines.push("  user-input → os-core → pipeline-governor → insight-engine")
  lines.push("  os-kernel → knowledge-gate → knowledge-retriever → knowledge-chunks")
  lines.push("  pipeline-governor → response-plan → llm-driver → response-policy → output")
  lines.push("")

  // Test traces section
  lines.push("--- TEST TRACES ---")
  for (const trace of report.testTraces) {
    lines.push(`Input: "${trace.input.slice(0, 50)}..."`)
    lines.push(`  Detected: ${trace.detected.insightTypes?.join(", ") || "none"}`)
    lines.push(`  Category: ${trace.detected.insightCategory || "unknown"}`)
    lines.push(`  Retrieval: ${trace.retrieval.called ? `${trace.retrieval.selections.length} chunks` : "skipped"}`)
    lines.push(`  Output mode: ${trace.outputs.mode}`)
    if (trace.retrieval.selections.length > 0) {
      lines.push(`  Top chunks:`)
      for (const sel of trace.retrieval.selections.slice(0, 2)) {
        lines.push(`    - ${sel.domain}/${sel.file} (score: ${sel.score.toFixed(2)})`)
      }
    }
    if (trace.warnings.length > 0) {
      lines.push(`  Warnings: ${trace.warnings.join(", ")}`)
    }
    lines.push("")
  }

  // Recommendations section
  lines.push("--- RECOMMENDATIONS (Phase 2) ---")
  for (const rec of report.recommendations.nextStepsOrdered) {
    lines.push(`${rec.step}. ${rec.title}`)
    lines.push(`   Why: ${rec.why}`)
    lines.push(`   Verify: ${rec.howVerify}`)
  }
  lines.push("")
  lines.push("MUST NOT DO NOW:")
  for (const item of report.recommendations.mustNotDoNow) {
    lines.push(`  - ${item}`)
  }

  lines.push("")
  lines.push("=".repeat(60))

  return lines.join("\n")
}
