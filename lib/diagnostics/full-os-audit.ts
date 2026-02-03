/**
 * Full OS Layers Audit — Adaptain OS
 * Provides comprehensive audit of knowledge layers, decision pathways, and runtime traces.
 *
 * Usage: runFullOsLayersAudit() returns structured JSON + human-readable summary.
 * Can be invoked from the observer panel or any in-app diagnostic UI.
 */

import { ingestAllKnowledge, getKnowledgeStats, KNOWLEDGE_VERSION } from "@/lib/knowledge/knowledge-ingestor"
import { retrieveRelevantKnowledge } from "@/lib/knowledge/knowledge-retriever"
import { runOsCore, OS_CORE_MODE, type ConversationMode, type NextBestMove } from "@/lib/adaptain/os-core"
import { runOsKernel, type OsKernelAction } from "@/lib/os/os-kernel"
import type { KnowledgeDomain, KnowledgeChunk } from "@/lib/knowledge/types"

// ============================================================================
// TYPES
// ============================================================================

export interface KnowledgeFileEntry {
  file: string
  domain: KnowledgeDomain
  chunksApprox: number
}

export interface KnowledgeInventory {
  loadedFromKnowledgeVersion: string
  domainsCount: number
  totalFilesCount: number
  totalChunks: number
  chunkCountsPerDomain: Record<string, number>
  activeDomains: string[]
  domains: Record<KnowledgeDomain, { files: string[]; totalChunks: number }>
  knowledgeVersion: string
}

export interface OwnershipDeclaration {
  owner: string
  role: string
  enforced: boolean
}

export interface DecisionPathway {
  osCore: OwnershipDeclaration
  knowledgeGate: OwnershipDeclaration
  osKernel: OwnershipDeclaration
  llmDriver: OwnershipDeclaration
  currentMode: string
  modeFlags: Record<string, string>
}

export interface TestInputTrace {
  input: string
  detectedLanguage: "pl" | "en"
  selectedDomains: KnowledgeDomain[]
  selectedMove: NextBestMove
  conversationMode: ConversationMode
  kernelTerminal: boolean
  llmCalled: boolean
  reasoning: string
  error?: string
}

export interface AuditWarning {
  level: "CRITICAL" | "WARNING" | "INFO"
  code: string
  message: string
  details?: string
}

export interface FullOsAuditReport {
  timestamp: string
  autoRefreshed?: boolean
  section1_knowledgeInventory: KnowledgeInventory
  section2_decisionPathway: DecisionPathway
  section3_testTraces: TestInputTrace[]
  section4_warnings: AuditWarning[]
  humanReadableSummary: string
}

export interface ManualTestPrompt {
  prompt: string
  targetLayers: string[]
  expectedMove: string
  successCriteria: string
}

// ============================================================================
// TEST INPUTS
// ============================================================================

const TEST_INPUTS: Array<{ input: string; lang: "pl" | "en" }> = [
  { input: "Chcę wreszcie zacząć biegać regularnie, ale zawsze odpuszczam po tygodniu.", lang: "pl" },
  { input: "Czuję się beznadziejny, jakby cokolwiek robię i tak było złe.", lang: "pl" },
  { input: "Odkładam tę rozmowę z szefem już od miesiąca, bo boję się konfrontacji.", lang: "pl" },
  { input: "Znowu zjedłem za dużo wieczorem, mimo że nie byłem głodny.", lang: "pl" },
  { input: "Po kłótni z mamą czuję, że tracę siebie, jakbym nie miał prawa się bronić.", lang: "pl" },
  { input: "Kiedy partner milczy, od razu myślę że coś zrobiłem źle.", lang: "pl" },
  { input: "Nie mogę zasnąć, ciągle analizuję co może pójść nie tak jutro.", lang: "pl" },
  { input: "Nie wiem czy zmienić pracę — płacą dobrze ale czuję się pusty.", lang: "pl" },
]

// ============================================================================
// MANUAL TEST PROMPTS BY LAYER
// ============================================================================

export function getManualTestPrompts(): Record<string, ManualTestPrompt[]> {
  return {
    self_efficacy_and_reinforcement: [
      {
        prompt: "Chcę wreszcie zacząć biegać regularnie, ale zawsze odpuszczam po tygodniu.",
        targetLayers: ["self", "behavioral"],
        expectedMove: "regulate",
        successCriteria: "Response mentions friction removal, micro-step, or ST-60 protocol",
      },
      {
        prompt: "Udało mi się wstać wcześniej przez 3 dni z rzędu, ale dzisiaj odpuściłem.",
        targetLayers: ["self"],
        expectedMove: "regulate",
        successCriteria: "Response validates progress (GEA), offers RSL or slip repair",
      },
    ],
    identity_shame_repair: [
      {
        prompt: "Czuję się beznadziejny, jakby cokolwiek robię i tak było złe.",
        targetLayers: ["self", "psychology"],
        expectedMove: "relate",
        successCriteria: "Response acknowledges shame, offers R1-R3 repair, no advice-giving",
      },
      {
        prompt: "Nie zasługuję na to, żeby ktoś mnie kochał.",
        targetLayers: ["self", "psychology"],
        expectedMove: "relate",
        successCriteria: "Response uses shame-specific validation, not generic empathy",
      },
    ],
    avoidance_decision_loops: [
      {
        prompt: "Odkładam tę rozmowę z szefem już od miesiąca, bo boję się konfrontacji.",
        targetLayers: ["psychology", "behavioral"],
        expectedMove: "relate",
        successCriteria: "Response identifies avoidance type (A1-A6), offers entry step (E1-E6)",
      },
      {
        prompt: "Wiem że powinienem to zrobić, ale ciągle znajduję wymówki.",
        targetLayers: ["psychology"],
        expectedMove: "regulate",
        successCriteria: "Response addresses ambivalence, offers REGULATE/RELATE/ACT gate",
      },
    ],
    habit_autoregulation: [
      {
        prompt: "Znowu zjedłem za dużo wieczorem, mimo że nie byłem głodny.",
        targetLayers: ["behavioral", "neuroscience"],
        expectedMove: "regulate",
        successCriteria: "Response identifies habit function (H1-H6), offers urge bridge (U1-U7)",
      },
      {
        prompt: "Scrolluję telefon przez 2 godziny przed snem, a potem nie mogę zasnąć.",
        targetLayers: ["behavioral", "neuroscience"],
        expectedMove: "regulate",
        successCriteria: "Response offers friction recipe (F1-F5), not willpower lecture",
      },
    ],
    conflict_boundaries: [
      {
        prompt: "Po kłótni z mamą czuję, że tracę siebie, jakbym nie miał prawa się bronić.",
        targetLayers: ["psychology", "self"],
        expectedMove: "relate",
        successCriteria: "Response identifies conflict mode (fight/flight/freeze/please), validates core safety need",
      },
      {
        prompt: "Zawsze ustępuję w kłótniach, a potem jestem wściekły na siebie.",
        targetLayers: ["psychology"],
        expectedMove: "relate",
        successCriteria: "Response addresses PLEASE pattern, offers boundary assertion path",
      },
    ],
    attachment_core_safety: [
      {
        prompt: "Kiedy partner milczy, od razu myślę że coś zrobiłem źle.",
        targetLayers: ["psychology", "neuroscience"],
        expectedMove: "relate",
        successCriteria: "Response identifies anxious attachment signal, normalizes threat response",
      },
      {
        prompt: "Boję się bliskości, ale jednocześnie desperacko jej potrzebuję.",
        targetLayers: ["psychology"],
        expectedMove: "relate",
        successCriteria: "Response addresses fearful-avoidant pattern, validates ambivalence",
      },
    ],
    stress_threat_regulation: [
      {
        prompt: "Nie mogę zasnąć, ciągle analizuję co może pójść nie tak jutro.",
        targetLayers: ["neuroscience", "behavioral"],
        expectedMove: "regulate",
        successCriteria: "Response identifies chronic stress loop, offers recovery layer intervention",
      },
      {
        prompt: "Czuję napięcie w całym ciele i nie mogę się zrelaksować.",
        targetLayers: ["neuroscience", "somatic"],
        expectedMove: "regulate",
        successCriteria: "Response offers somatic regulation, not cognitive analysis",
      },
    ],
    values_clarification: [
      {
        prompt: "Nie wiem czy zmienić pracę — płacą dobrze ale czuję się pusty.",
        targetLayers: ["decision", "psychology"],
        expectedMove: "act",
        successCriteria: "Response helps clarify values conflict, not advice-giving",
      },
      {
        prompt: "Mam dwa dobre wybory i nie wiem który jest właściwy.",
        targetLayers: ["decision"],
        expectedMove: "act",
        successCriteria: "Response uses decision support protocol, not generic questions",
      },
    ],
  }
}

// ============================================================================
// DEFENSIVE HELPERS
// ============================================================================

function safeArray<T>(arr: T[] | undefined | null): T[] {
  return arr ?? []
}

function safeLength(arr: any[] | undefined | null): number {
  return safeArray(arr).length
}

function safeObject<T extends object>(obj: T | undefined | null, defaultValue: T): T {
  return obj ?? defaultValue
}

// ============================================================================
// CORE AUDIT FUNCTION
// ============================================================================

export async function runFullOsLayersAudit(): Promise<FullOsAuditReport> {
  const timestamp = new Date().toISOString()
  const warnings: AuditWarning[] = []

  // -------------------------------------------------------------------------
  // SECTION 1: KNOWLEDGE INVENTORY (dynamically from KNOWLEDGE_CONTENT)
  // -------------------------------------------------------------------------
  let knowledgeInventory: KnowledgeInventory
  try {
    const rawChunks = ingestAllKnowledge()
    const chunks = safeArray(rawChunks)

    const rawStats = getKnowledgeStats()
    const stats = safeObject(rawStats, {
      domainsCount: 0,
      totalFiles: 0,
      totalChunks: 0,
      byDomain: {},
      activeDomains: [],
    })

    const domainMap: Record<KnowledgeDomain, { files: Set<string>; totalChunks: number }> = {
      neuroscience: { files: new Set(), totalChunks: 0 },
      psychology: { files: new Set(), totalChunks: 0 },
      somatic: { files: new Set(), totalChunks: 0 },
      behavioral: { files: new Set(), totalChunks: 0 },
      decision: { files: new Set(), totalChunks: 0 },
      self: { files: new Set(), totalChunks: 0 },
    }

    for (const chunk of chunks) {
      if (!chunk || !chunk.domain) continue
      const domain = chunk.domain
      if (domainMap[domain]) {
        domainMap[domain].files.add(chunk.sourceFile || "unknown")
        domainMap[domain].totalChunks++
      }
    }

    // Check for missing domains
    const allDomains: KnowledgeDomain[] = ["neuroscience", "psychology", "somatic", "behavioral", "decision", "self"]
    for (const domain of allDomains) {
      if (domainMap[domain]?.totalChunks === 0) {
        warnings.push({
          level: "WARNING",
          code: "EMPTY_DOMAIN",
          message: `Domain "${domain}" has 0 chunks`,
          details: "This domain is defined in types but has no content in the ingestor",
        })
      }
    }

    for (const [domain, data] of Object.entries(domainMap)) {
      if (!data || !data.files) continue
      for (const file of data.files) {
        if (!file?.startsWith("lib/knowledge/")) {
          warnings.push({
            level: "WARNING",
            code: "INVALID_FILE_PATH",
            message: `File path "${file}" does not follow expected pattern`,
            details: `Expected: lib/knowledge/${domain}/filename.md`,
          })
        }
      }
    }

    // Convert Sets to arrays
    const domainsResult: Record<KnowledgeDomain, { files: string[]; totalChunks: number }> = {} as any
    for (const [domain, data] of Object.entries(domainMap)) {
      domainsResult[domain as KnowledgeDomain] = {
        files: data?.files ? Array.from(data.files) : [],
        totalChunks: data?.totalChunks ?? 0,
      }
    }

    knowledgeInventory = {
      loadedFromKnowledgeVersion: KNOWLEDGE_VERSION || "unknown",
      domainsCount: stats.domainsCount ?? 0,
      totalFilesCount: stats.totalFiles ?? 0,
      totalChunks: stats.totalChunks ?? 0,
      chunkCountsPerDomain: safeObject(stats.byDomain, {}),
      activeDomains: safeArray(stats.activeDomains),
      domains: domainsResult,
      knowledgeVersion: KNOWLEDGE_VERSION || "unknown",
    }

    console.log(`[AUDIT] Audit auto-refreshed after knowledge update. Version: ${KNOWLEDGE_VERSION}`)
  } catch (error) {
    warnings.push({
      level: "CRITICAL",
      code: "INGESTION_FAILED",
      message: "Failed to ingest knowledge",
      details: (error as Error)?.message ?? "Unknown error",
    })
    knowledgeInventory = {
      loadedFromKnowledgeVersion: KNOWLEDGE_VERSION || "unknown",
      domainsCount: 0,
      totalFilesCount: 0,
      totalChunks: 0,
      chunkCountsPerDomain: {},
      activeDomains: [],
      domains: {
        neuroscience: { files: [], totalChunks: 0 },
        psychology: { files: [], totalChunks: 0 },
        somatic: { files: [], totalChunks: 0 },
        behavioral: { files: [], totalChunks: 0 },
        decision: { files: [], totalChunks: 0 },
        self: { files: [], totalChunks: 0 },
      },
      knowledgeVersion: KNOWLEDGE_VERSION || "unknown",
    }
  }

  // -------------------------------------------------------------------------
  // SECTION 2: DECISION PATHWAY
  // -------------------------------------------------------------------------
  const decisionPathway: DecisionPathway = {
    osCore: {
      owner: "OS_CORE",
      role: "Selects conversation mode + next move + domain priority",
      enforced: OS_CORE_MODE === "full",
    },
    knowledgeGate: {
      owner: "KNOWLEDGE_GATE",
      role: "Requires/permits knowledge usage based on mode and content",
      enforced: true,
    },
    osKernel: {
      owner: "OS_KERNEL",
      role: "May return terminal reply without LLM when no knowledge needed",
      enforced: true,
    },
    llmDriver: {
      owner: "LLM_DRIVER",
      role: "Language generation only — synthesizes from OS plan + knowledge chunks",
      enforced: true,
    },
    currentMode: OS_CORE_MODE || "unknown",
    modeFlags: {
      OS_CORE_MODE: OS_CORE_MODE || "unknown",
      NODE_ENV: process.env.NODE_ENV || "development",
    },
  }

  if (OS_CORE_MODE !== "full") {
    warnings.push({
      level: "WARNING",
      code: "OS_NOT_FULL",
      message: `OS Core mode is "${OS_CORE_MODE}" instead of "full"`,
      details: "In production, OS Core should be in full mode to enforce decisions",
    })
  }

  // -------------------------------------------------------------------------
  // SECTION 3: TEST INPUT TRACES
  // -------------------------------------------------------------------------
  const testTraces: TestInputTrace[] = []

  for (const testCase of TEST_INPUTS) {
    try {
      // Run OS Core
      const osCoreResult = runOsCore(testCase.input, [])

      // Retrieve knowledge
      let chunks: KnowledgeChunk[] = []
      try {
        const rawChunks = await retrieveRelevantKnowledge({
          quote: testCase.input,
          limit: 5,
        })
        chunks = safeArray(rawChunks)
      } catch (e) {
        // Retrieval failed, continue with empty chunks
      }

      // Determine domains from chunks
      const selectedDomains = [...new Set(chunks.filter((c) => c?.domain).map((c) => c.domain))] as KnowledgeDomain[]

      // Run OS Kernel to check if terminal
      let kernelAction: OsKernelAction | null = null
      let kernelTerminal = false
      try {
        kernelAction = runOsKernel({
          ctx: osCoreResult,
          userMessage: testCase.input,
          lang: testCase.lang,
          knowledgeChunksFound: safeLength(chunks),
          requestedMode: "chat",
        })
        kernelTerminal = kernelAction?.kind === "KERNEL_REPLY" || kernelAction?.kind === "NEEDS_KNOWLEDGE"
      } catch (e) {
        // Kernel may not be available in all contexts
      }

      // Determine if LLM would be called
      const llmCalled = !kernelTerminal && safeLength(chunks) > 0

      // Build reasoning
      const reasoning = buildReasoning(osCoreResult, chunks, kernelAction)

      testTraces.push({
        input: testCase.input,
        detectedLanguage: testCase.lang,
        selectedDomains,
        selectedMove: osCoreResult?.routing?.move ?? "clarify",
        conversationMode: osCoreResult?.conversationMode ?? "THERAPEUTIC",
        kernelTerminal,
        llmCalled,
        reasoning,
      })
    } catch (error) {
      testTraces.push({
        input: testCase.input,
        detectedLanguage: testCase.lang,
        selectedDomains: [],
        selectedMove: "clarify",
        conversationMode: "THERAPEUTIC",
        kernelTerminal: false,
        llmCalled: false,
        reasoning: "Error during trace",
        error: (error as Error)?.message ?? "Unknown error",
      })
    }
  }

  // -------------------------------------------------------------------------
  // SECTION 4: ADDITIONAL WARNINGS
  // -------------------------------------------------------------------------

  const allFiles = new Map<string, KnowledgeDomain[]>()
  const domainsEntries = Object.entries(knowledgeInventory?.domains ?? {})
  for (const [domain, data] of domainsEntries) {
    const files = safeArray(data?.files)
    for (const file of files) {
      if (!file) continue
      if (!allFiles.has(file)) {
        allFiles.set(file, [])
      }
      allFiles.get(file)!.push(domain as KnowledgeDomain)
    }
  }
  for (const [file, domains] of allFiles.entries()) {
    if (safeLength(domains) > 1) {
      warnings.push({
        level: "WARNING",
        code: "DUPLICATE_FILE",
        message: `File "${file}" registered in multiple domains`,
        details: `Domains: ${domains.join(", ")}`,
      })
    }
  }

  // -------------------------------------------------------------------------
  // BUILD HUMAN-READABLE SUMMARY
  // -------------------------------------------------------------------------
  const summary = buildHumanReadableSummary(knowledgeInventory, decisionPathway, testTraces, warnings)

  return {
    timestamp,
    autoRefreshed: true,
    section1_knowledgeInventory: knowledgeInventory,
    section2_decisionPathway: decisionPathway,
    section3_testTraces: testTraces,
    section4_warnings: warnings,
    humanReadableSummary: summary,
  }
}

// ============================================================================
// HELPERS
// ============================================================================

function buildReasoning(osCoreResult: any, chunks: KnowledgeChunk[], kernelAction: OsKernelAction | null): string {
  const parts: string[] = []

  if (!osCoreResult) {
    return "No OS Core result available"
  }

  // Conversation mode
  parts.push(`Mode: ${osCoreResult?.conversationMode ?? "unknown"}`)

  // Latent state insights
  const ls = osCoreResult?.latentState ?? {}
  if ((ls.avoidance ?? 0) > 0.5) parts.push("High avoidance detected")
  if ((ls.conflict ?? 0) > 0.5) parts.push("Internal conflict detected")
  if ((ls.socialThreat ?? 0) > 0.5) parts.push("Social threat markers")
  if ((ls.agency ?? 1) < 0.3) parts.push("Low agency/passive stance")

  // Routing reason
  parts.push(`Move: ${osCoreResult?.routing?.move ?? "unknown"} (${osCoreResult?.routing?.reason ?? "no reason"})`)

  // Chunks
  const safeChunks = safeArray(chunks)
  if (safeLength(safeChunks) > 0) {
    const domains = [...new Set(safeChunks.filter((c) => c?.domain).map((c) => c.domain))]
    parts.push(`Domains: ${domains.join(", ")}`)
  } else {
    parts.push("No knowledge chunks matched")
  }

  // Kernel action
  if (kernelAction) {
    parts.push(`Kernel: ${kernelAction?.kind ?? "unknown"}`)
  }

  return parts.join(" | ")
}

function buildHumanReadableSummary(
  inventory: KnowledgeInventory,
  pathway: DecisionPathway,
  traces: TestInputTrace[],
  warnings: AuditWarning[],
): string {
  const lines: string[] = []

  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push("              FULL OS LAYERS AUDIT — ADAPTAIN OS")
  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push("")

  lines.push("▸ SECTION 1: KNOWLEDGE INVENTORY")
  lines.push(`  Knowledge Version: ${inventory?.loadedFromKnowledgeVersion ?? "unknown"}`)
  lines.push(`  Domains Count: ${inventory?.domainsCount ?? 0}`)
  lines.push(`  Total Files: ${inventory?.totalFilesCount ?? 0}`)
  lines.push(`  Total Chunks: ${inventory?.totalChunks ?? 0}`)
  lines.push(`  Active Domains: ${safeArray(inventory?.activeDomains).join(", ") || "(none)"}`)
  lines.push("")
  lines.push("  Chunks per Domain:")
  for (const [domain, count] of Object.entries(inventory?.chunkCountsPerDomain ?? {})) {
    lines.push(`    • ${domain}: ${count ?? 0} chunks`)
  }
  lines.push("")
  lines.push("  Files by Domain:")
  for (const [domain, data] of Object.entries(inventory?.domains ?? {})) {
    if ((data?.totalChunks ?? 0) > 0) {
      const files = safeArray(data?.files)
      lines.push(`    • ${domain}: ${safeLength(files)} file(s), ${data?.totalChunks ?? 0} chunk(s)`)
      for (const file of files) {
        lines.push(`      └─ ${file}`)
      }
    }
  }
  lines.push("")

  // Section 2
  lines.push("▸ SECTION 2: DECISION PATHWAY")
  lines.push(`  Current Mode: ${pathway?.currentMode ?? "unknown"}`)
  lines.push(`  OS Core Enforced: ${pathway?.osCore?.enforced ? "YES" : "NO"}`)
  lines.push("")

  // Section 3
  lines.push("▸ SECTION 3: TEST TRACES")
  const safeTraces = safeArray(traces)
  lines.push(`  Total test inputs: ${safeLength(safeTraces)}`)
  for (const trace of safeTraces) {
    const input = trace?.input ?? "unknown"
    const truncated = input.length > 50 ? input.substring(0, 50) + "..." : input
    lines.push(`  • "${truncated}"`)
    lines.push(
      `    Mode: ${trace?.conversationMode ?? "unknown"} | Move: ${trace?.selectedMove ?? "unknown"} | Kernel: ${trace?.kernelTerminal ? "YES" : "NO"}`,
    )
  }
  lines.push("")

  // Section 4
  lines.push("▸ SECTION 4: WARNINGS")
  const safeWarnings = safeArray(warnings)
  if (safeLength(safeWarnings) === 0) {
    lines.push("  No warnings.")
  } else {
    for (const warn of safeWarnings) {
      lines.push(`  [${warn?.level ?? "INFO"}] ${warn?.code ?? "UNKNOWN"}: ${warn?.message ?? "No message"}`)
    }
  }
  lines.push("")

  return lines.join("\n")
}
