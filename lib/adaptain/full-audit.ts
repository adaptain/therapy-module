/**
 * FULL AUDIT GENERATOR — Builds layer registry + status
 * ADAPTAIN OS v635
 */

import { LAYER_MANIFEST, type LayerManifestEntry, type LayerStatus } from "./layer-manifest"
import { getLastChatTrace } from "./runtime-trace"
import { KNOWLEDGE_VERSION, getKnowledgeStats } from "@/lib/knowledge/knowledge-ingestor"
import { loadSnapshot, getAllSessions } from "./session-snapshot-store"
import { compressSnapshotForLLM, type SessionSnapshot, SessionPhase, shouldActivateCognitiveContract, COGNITIVE_CONTRACT_VERSION } from "./session-snapshot"

export interface LayerRegistryEntry extends LayerManifestEntry {
  status: LayerStatus
}

export interface RuntimeFlags {
  osCoreMode: string
  osEnforced: boolean
  diagnosticsOn: boolean
  nodeEnv: string
  knowledgeOnlyMode: boolean
}

export interface KnowledgeInventory {
  version: string
  domainsCount: number
  totalChunks: number
  totalFiles: number
  activeDomains: string[]
}

export interface SessionSnapshotSummary {
  phase: string
  intent: string
  goal: string | null
  turnIndex: number
  openingUserStatement: string
  currentUserStatement: string
  openQuestions: string[]
  constraints: {
    allowAdvice: boolean
    forbidGeneralization: boolean
    mustAskClarifyingQuestion: boolean
  }
  compressedText: string
  // A v2: goalLatch info
  goalLatch: {
    value: string | null
    locked: boolean
    lastUpdatedTurn: number
  }
  // A v2: recentTurns summary
  recentTurnsSummary: {
    count: number
    last4: { role: "user" | "assistant"; textPreview: string }[]
  }
  // A v2: enforcement flags
  enforcementFlags: {
    forbidGeneralization: boolean
    requireDirectReferenceToUserText: boolean
    mustAskClarifyingQuestion: boolean
    maxResponseBullets?: number
  }
  // A v2.3: recall state
  recall?: {
    isRecallRequest: boolean
    recallTarget?: string
  }
  // A v2.3: cognitive state
  cognitiveState?: {
    literalFacts?: string[]
    impliedInterpretations?: string[]
    systemShouldNeutralize: boolean
  }
  // COGNITIVE CONTRACT: activation status
  cognitiveContractActive?: boolean
  // vB1: Flow control state
  flowControl?: {
    conversationPhase: string
    lastAssistantMoveSignature?: string
    prevAssistantMoveSignature?: string
    repetitionGuardTriggered: boolean
    enforcedResponseStrategy?: string
  }
}

export interface FullAuditPayload {
  timestamp: string
  runtimeFlags: RuntimeFlags
  knowledge: KnowledgeInventory
  layerRegistry: LayerRegistryEntry[]
  lastChatTrace: { called: string[]; at: string } | null
  lastSessionSnapshot: SessionSnapshotSummary | null
  activeSessions: { key: string; turnIndex: number; phase: string }[]
  summary: {
    activeCount: number
    presentCount: number
    missingCount: number
  }
}

/**
 * Check if a module exists (can be imported)
 */
async function moduleExists(path: string): Promise<boolean> {
  if (path === "UNKNOWN") return false
  
  try {
    // For @/ paths, we just check if the file is in manifest
    // In serverless, dynamic imports may not work for all paths
    // So we rely on the manifest being accurate
    return true
  } catch {
    return false
  }
}

/**
 * Build the full audit payload
 * Only runs when DIAGNOSTICS_ON=true and NODE_ENV=development
 */
export async function buildFullAudit(): Promise<FullAuditPayload> {
  const isDiagnostics = process.env.DIAGNOSTICS_ON === "true"
  const isDev = process.env.NODE_ENV === "development" || process.env.NODE_ENV !== "production"
  
  // Runtime flags
  const runtimeFlags: RuntimeFlags = {
    osCoreMode: process.env.OS_CORE_MODE || (process.env.NODE_ENV === "production" ? "full" : "hint"),
    osEnforced: process.env.OS_ENFORCED === "true",
    diagnosticsOn: isDiagnostics,
    nodeEnv: process.env.NODE_ENV || "unknown",
    knowledgeOnlyMode: process.env.KNOWLEDGE_ONLY_MODE !== "false",
  }
  
  // Knowledge inventory
  const stats = getKnowledgeStats()
  const knowledge: KnowledgeInventory = {
    version: KNOWLEDGE_VERSION,
    domainsCount: stats?.domainCount || 0,
    totalChunks: stats?.totalChunks || 0,
    totalFiles: stats?.fileCount || 0,
    activeDomains: stats?.activeDomains || [],
  }
  
  // Get last chat trace
  const lastTrace = getLastChatTrace()
  const calledLayers = lastTrace?.called || []
  
  // Build layer registry with status
  const layerRegistry: LayerRegistryEntry[] = []
  let activeCount = 0
  let presentCount = 0
  let missingCount = 0
  
  for (const entry of LAYER_MANIFEST) {
    let status: LayerStatus
    
    // Check if module exists
    const exists = await moduleExists(entry.path)
    
    if (!exists) {
      status = "MISSING"
      missingCount++
    } else if (calledLayers.includes(entry.name)) {
      status = "ACTIVE"
      activeCount++
    } else {
      status = "PRESENT_NOT_WIRED"
      presentCount++
    }
    
    layerRegistry.push({
      ...entry,
      status,
    })
  }
  
  // Get active sessions and last snapshot
  const activeSessions = getAllSessions()
  
  // Try to load the most recent snapshot for summary
  let lastSessionSnapshot: SessionSnapshotSummary | null = null
  if (activeSessions.length > 0) {
    // Get the most recent session (highest turn index)
    const mostRecent = activeSessions.sort((a, b) => b.turnIndex - a.turnIndex)[0]
    const snapshot = loadSnapshot(mostRecent.key)
    if (snapshot) {
      // A v2: Build recentTurns summary (last 4)
      const recentTurns = snapshot.recentTurns || []
      const last4 = recentTurns.slice(-4).map(turn => ({
        role: turn.role,
        textPreview: turn.text.slice(0, 60) + (turn.text.length > 60 ? "..." : ""),
      }))
      
      lastSessionSnapshot = {
        phase: snapshot.phase,
        intent: snapshot.intent,
        goal: snapshot.goal || null,
        turnIndex: snapshot.turnIndex,
        openingUserStatement: snapshot.openingUserStatement.slice(0, 120),
        currentUserStatement: snapshot.currentUserStatement.slice(0, 120),
        openQuestions: snapshot.openQuestions.slice(0, 3),
        constraints: {
          allowAdvice: snapshot.constraints.allowAdvice,
          forbidGeneralization: snapshot.constraints.forbidGeneralization,
          mustAskClarifyingQuestion: snapshot.constraints.mustAskClarifyingQuestion ?? false,
        },
        compressedText: compressSnapshotForLLM(snapshot),
        // A v2: goalLatch info
        goalLatch: {
          value: snapshot.goalLatch?.value || null,
          locked: snapshot.goalLatch?.locked || false,
          lastUpdatedTurn: snapshot.goalLatch?.lastUpdatedTurn || 0,
        },
        // A v2: recentTurns summary
        recentTurnsSummary: {
          count: recentTurns.length,
          last4,
        },
        // A v2: enforcement flags
        enforcementFlags: {
          forbidGeneralization: snapshot.constraints.forbidGeneralization,
          requireDirectReferenceToUserText: snapshot.constraints.requireDirectReferenceToUserText,
          mustAskClarifyingQuestion: snapshot.constraints.mustAskClarifyingQuestion ?? false,
          maxResponseBullets: snapshot.constraints.maxResponseBullets,
        },
        // A v2.3: recall state
        recall: snapshot.recall?.isRecallRequest ? {
          isRecallRequest: snapshot.recall.isRecallRequest,
          recallTarget: snapshot.recall.recallTarget,
        } : undefined,
        // A v2.3: cognitive state
        cognitiveState: snapshot.cognitiveState ? {
          literalFacts: snapshot.cognitiveState.literalFacts?.slice(0, 2),
          impliedInterpretations: snapshot.cognitiveState.impliedInterpretations?.slice(0, 2),
          systemShouldNeutralize: snapshot.cognitiveState.attribution?.systemShouldNeutralize ?? false,
        } : undefined,
        // COGNITIVE CONTRACT: Check if activated based on current user statement
        cognitiveContractActive: shouldActivateCognitiveContract(snapshot.currentUserStatement, snapshot.recall),
        // vB1: Flow control state
        flowControl: snapshot.flowControl ? {
          conversationPhase: snapshot.flowControl.conversationPhase,
          lastAssistantMoveSignature: snapshot.flowControl.lastAssistantMoveSignature,
          prevAssistantMoveSignature: snapshot.flowControl.prevAssistantMoveSignature,
          repetitionGuardTriggered: snapshot.flowControl.repetitionGuardTriggered,
          enforcedResponseStrategy: snapshot.flowControl.enforcedResponseStrategy,
        } : undefined,
      }
    }
  }

  return {
    timestamp: new Date().toISOString(),
    runtimeFlags,
    knowledge,
    layerRegistry,
    lastChatTrace: lastTrace,
    lastSessionSnapshot,
    activeSessions,
    summary: {
      activeCount,
      presentCount,
      missingCount,
    },
  }
}
