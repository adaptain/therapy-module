/**
 * Dev Command Kernel v1.0 — ADAPTAIN OS v634
 * Hardcoded diagnostic commands in chat (OS_KERNEL), no LLM, no "nie mogę zwrócić"
 * Condition: OS_CORE_MODE=full, DIAGNOSTICS_ON=true
 */

import { OS_CORE_MODE, OS_ENFORCED, OS_CORE_STATE, type ConversationMode } from "./os-core"
import { ingestAllKnowledge, getKnowledgeStats, KNOWLEDGE_VERSION } from "@/lib/knowledge/knowledge-ingestor"
import type { KnowledgeDomain } from "@/lib/knowledge/types"

// ============================================================================
// TYPES
// ============================================================================

export interface DevCommand {
  cmd: string
  args: string[]
}

export interface RuntimeSnapshot {
  timestamp: string
  conversationMode: ConversationMode | null
  selectedMove: string | null
  selectedDomains: KnowledgeDomain[]
  domainsBeforeLinker?: KnowledgeDomain[]
  domainsAfterLinker?: KnowledgeDomain[]
  linkerAddedDomains?: KnowledgeDomain[]
  knowledgeChunksCount: number
  knowledgeFallback?: boolean
  kernelTerminal: boolean
  llmCalled: boolean
  reasoning?: string
}

export interface DevDiagnosticPayload {
  timestamp: string
  modeFlags: {
    OS_CORE_MODE: string
    OS_ENFORCED: boolean
    NODE_ENV: string
    DIAGNOSTICS_ON: string
  }
  conversationMode: ConversationMode | null
  selectedMove: string | null
  selectedDomains: KnowledgeDomain[]
  domainsBeforeLinker?: KnowledgeDomain[]
  domainsAfterLinker?: KnowledgeDomain[]
  linkerAddedDomains?: KnowledgeDomain[]
  knowledgeChunksCount: number
  knowledgeFallback?: boolean
  kernelTerminal: boolean
  llmCalled: boolean
  reasoning?: string
  knowledgeVersion: string
  domainsCount?: number
  totalFilesCount?: number
  totalChunks?: number
}

export interface KnowledgeInventoryPayload {
  timestamp: string
  knowledgeVersion: string
  domainsCount: number
  totalFilesCount: number
  totalChunks: number
  chunkCountsPerDomain: Record<string, number>
  filesByDomain: Record<string, string[]>
}

export interface DevCommandResult {
  ok: boolean
  command: string
  payload: DevDiagnosticPayload | KnowledgeInventoryPayload | RuntimeSnapshot | object
  kernelTerminal: boolean
  llmCalled: boolean
}

// ============================================================================
// COMMAND MATCHING
// ============================================================================

const DEV_COMMANDS: { pattern: RegExp; cmd: string }[] = [
  { pattern: /^\/sys(tem)?$/i, cmd: "/system" },
  { pattern: /^\/diag(nostic)?$/i, cmd: "/diagnostic" },
  { pattern: /^\/diag(nostic)?\s+full(-audit)?$/i, cmd: "/diagnostic full-audit" },
  { pattern: /^\/diag(nostic)?\s+trace$/i, cmd: "/diagnostic trace" },
  { pattern: /^\/diag(nostic)?\s+knowledge$/i, cmd: "/diagnostic knowledge" },
  { pattern: /^\/debug$/i, cmd: "/debug" },
]

export function matchDevCommand(input: string): DevCommand | null {
  const trimmed = input.trim()

  for (const { pattern, cmd } of DEV_COMMANDS) {
    if (pattern.test(trimmed)) {
      const args = trimmed.replace(pattern, "").trim().split(/\s+/).filter(Boolean)
      return { cmd, args }
    }
  }

  return null
}

// ============================================================================
// DEV ALLOWED CHECK
// ============================================================================

export function isDevAllowed(): boolean {
  const isDev = process.env.NODE_ENV === "development"
  const diagnosticsOn = process.env.DIAGNOSTICS_ON === "true"
  const envAllows = isDev || diagnosticsOn
  const osAllows = OS_CORE_MODE === "full"

  console.log("[DEV_CMD_KERNEL] isDevAllowed check:", {
    isDev,
    diagnosticsOn,
    OS_CORE_MODE,
    envAllows,
    osAllows,
    result: envAllows && osAllows,
  })

  return envAllows && osAllows
}

// ============================================================================
// BUILD DIAGNOSTIC PAYLOAD (SAFE - NO SECRETS)
// ============================================================================

export function buildDevDiagnosticPayload(runtime: RuntimeSnapshot): DevDiagnosticPayload {
  return {
    timestamp: runtime.timestamp || new Date().toISOString(),
    modeFlags: {
      OS_CORE_MODE: OS_CORE_MODE,
      OS_ENFORCED: OS_ENFORCED,
      NODE_ENV: process.env.NODE_ENV || "unknown",
      DIAGNOSTICS_ON: process.env.DIAGNOSTICS_ON || "false",
    },
    conversationMode: runtime.conversationMode,
    selectedMove: runtime.selectedMove,
    selectedDomains: runtime.selectedDomains || [],
    domainsBeforeLinker: runtime.domainsBeforeLinker,
    domainsAfterLinker: runtime.domainsAfterLinker,
    linkerAddedDomains: runtime.linkerAddedDomains,
    knowledgeChunksCount: runtime.knowledgeChunksCount || 0,
    knowledgeFallback: runtime.knowledgeFallback,
    kernelTerminal: true,
    llmCalled: false,
    reasoning: runtime.reasoning || "Dev command executed via kernel",
    knowledgeVersion: KNOWLEDGE_VERSION,
  }
}

// ============================================================================
// BUILD KNOWLEDGE INVENTORY
// ============================================================================

export async function buildKnowledgeInventory(): Promise<KnowledgeInventoryPayload> {
  await ingestAllKnowledge()
  const stats = getKnowledgeStats()

  return {
    timestamp: new Date().toISOString(),
    knowledgeVersion: stats.version,
    domainsCount: stats.activeDomains?.length || 0,
    totalFilesCount: stats.totalFiles || 0,
    totalChunks: stats.totalChunks || 0,
    chunkCountsPerDomain: stats.chunkCountsPerDomain || {},
    filesByDomain: stats.filesByDomain || {},
  }
}

// ============================================================================
// RUN DEV COMMAND
// ============================================================================

export async function runDevCommand(devCmd: DevCommand, runtime: RuntimeSnapshot): Promise<DevCommandResult> {
  const { cmd } = devCmd

  console.log("[DEV_CMD_KERNEL] Running command:", cmd, "with runtime:", {
    conversationMode: runtime.conversationMode,
    selectedMove: runtime.selectedMove,
    selectedDomains: runtime.selectedDomains,
  })

  switch (cmd) {
    case "/system":
    case "/debug": {
      const payload = buildDevDiagnosticPayload(runtime)
      const knowledgeStats = getKnowledgeStats()
      payload.domainsCount = knowledgeStats.activeDomains?.length || 0
      payload.totalFilesCount = knowledgeStats.totalFiles || 0
      payload.totalChunks = knowledgeStats.totalChunks || 0

      return {
        ok: true,
        command: cmd,
        payload,
        kernelTerminal: true,
        llmCalled: false,
      }
    }

    case "/diagnostic":
    case "/diagnostic trace": {
      return {
        ok: true,
        command: cmd,
        payload: {
          timestamp: new Date().toISOString(),
          trace: runtime,
          osState: OS_CORE_STATE,
        },
        kernelTerminal: true,
        llmCalled: false,
      }
    }

    case "/diagnostic knowledge": {
      const inventory = await buildKnowledgeInventory()
      return {
        ok: true,
        command: cmd,
        payload: inventory,
        kernelTerminal: true,
        llmCalled: false,
      }
    }

    case "/diagnostic full-audit": {
      const inventory = await buildKnowledgeInventory()
      const diagnosticPayload = buildDevDiagnosticPayload(runtime)

      return {
        ok: true,
        command: cmd,
        payload: {
          timestamp: new Date().toISOString(),
          runtime: diagnosticPayload,
          knowledge: inventory,
          osState: OS_CORE_STATE,
        },
        kernelTerminal: true,
        llmCalled: false,
      }
    }

    default:
      return {
        ok: false,
        command: cmd,
        payload: { error: `Unknown command: ${cmd}` },
        kernelTerminal: true,
        llmCalled: false,
      }
  }
}

// ============================================================================
// FORMAT RESPONSE FOR CHAT
// ============================================================================

export function formatDevCommandResponse(result: DevCommandResult): string {
  return JSON.stringify(result.payload, null, 2)
}

// ============================================================================
// HELPER: Create minimal runtime snapshot for dev commands
// ============================================================================

export function createMinimalRuntimeSnapshot(): RuntimeSnapshot {
  return {
    timestamp: new Date().toISOString(),
    conversationMode: "SYSTEM",
    selectedMove: "direct_answer",
    selectedDomains: [],
    knowledgeChunksCount: 0,
    kernelTerminal: true,
    llmCalled: false,
    reasoning: "Dev command - minimal snapshot",
  }
}
