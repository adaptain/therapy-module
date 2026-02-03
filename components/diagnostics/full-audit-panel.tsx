"use client"

import { useState, useCallback, useEffect } from "react"
import type { FullOsAuditReport, ManualTestPrompt } from "@/lib/diagnostics/full-os-audit"
import type { FullAuditPayload, LayerRegistryEntry } from "@/lib/adaptain/full-audit"
import {
  X,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  AlertCircle,
  CheckCircle,
  Copy,
  Loader2,
  FileText,
  Layers,
  Route,
  TestTube,
  Zap,
  RefreshCw,
  Database,
  GitCompare,
  Network,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { OsConnectivityPanel } from "./os-connectivity-panel" // Imported OsConnectivityPanel
import { DecisionContractPanel } from "./decision-contract-panel" // Imported DecisionContractPanel

const safeArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : [])
const safeObj = <T extends object>(v: unknown): T => (v && typeof v === "object" ? (v as T) : ({} as T))
const safeStr = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback)
const safeNum = (v: unknown, fallback = 0): number => (typeof v === "number" ? v : fallback)

interface FullAuditPanelProps {
  onClose: () => void
}

interface AuditSnapshot {
  knowledgeVersion: string
  files: string[]
  domains: Array<{ name: string; chunkCount: number; fileCount: number }>
}

interface AuditDiff {
  added: string[]
  removed: string[]
  changed: Array<{ name: string; prevChunks: number; currChunks: number }>
  versionChanged: boolean
  prevVersion: string | null
  currVersion: string
}

interface AuditApiResponse {
  ok: boolean
  meta?: {
    knowledgeVersion?: string
    domainsCount?: number
    totalFilesCount?: number
    totalChunksCount?: number
    activeDomains?: string[]
  }
  inventory?: {
    domains?: Array<{ name: string; chunkCount: number; fileCount: number }>
    files?: string[]
    chunkCountsPerDomain?: Record<string, number>
  }
  report?: FullOsAuditReport
  manualTests?: Record<string, ManualTestPrompt[]>
  timestamp?: string
  autoRefreshed?: boolean
  error?: string
}

const STORAGE_KEY = "full_os_audit_prev"

export function FullAuditPanel({ onClose }: FullAuditPanelProps) {
  const [report, setReport] = useState<FullOsAuditReport | null>(null)
  const [manualTests, setManualTests] = useState<Record<string, ManualTestPrompt[]> | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<{ message: string; where: string } | null>(null)
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(["summary", "v635layers"]))
  const [showJson, setShowJson] = useState(false)
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null)
  const [lastPing, setLastPing] = useState<number | null>(null)

  const [auditDiff, setAuditDiff] = useState<AuditDiff | null>(null)

  const [headerInfo, setHeaderInfo] = useState<{
    knowledgeVersion: string
    domainsLoaded: number
    filesLoaded: number
    chunksLoaded: number
    activeDomains: string[]
  } | null>(null)

  const [showConnectivityPanel, setShowConnectivityPanel] = useState(false)
  const [showDecisionContractPanel, setShowDecisionContractPanel] = useState(false) // Added state for DecisionContract panel
  
  // v635: Layer Registry state for automatic audit
  const [v635Audit, setV635Audit] = useState<FullAuditPayload | null>(null)
  const [v635Loading, setV635Loading] = useState(false)
  const [v635Error, setV635Error] = useState<string | null>(null)

  const handlePing = useCallback(() => {
    console.log("[v0] FullAuditPanel Ping clicked")
    setLastPing(Date.now())
  }, [])
  
  // v635: Fetch layer registry automatically on mount
  const fetchV635Audit = useCallback(async () => {
    setV635Loading(true)
    setV635Error(null)
    try {
      const res = await fetch("/api/diagnostics/full-audit")
      const data = await res.json()
      if (data.error) {
        setV635Error(data.error)
      } else {
        setV635Audit(data)
      }
    } catch (err) {
      setV635Error((err as Error).message)
    } finally {
      setV635Loading(false)
    }
  }, [])
  
  // Auto-fetch on mount
  useEffect(() => {
    fetchV635Audit()
  }, [fetchV635Audit])

  const calculateDiff = useCallback((data: unknown): AuditDiff => {
    // Get previous snapshot from localStorage with try-catch
    let prev: AuditSnapshot | null = null
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        // Use more specific type assertion if possible, or keep it general if structure can vary slightly
        const parsed = JSON.parse(stored)
        prev = {
          knowledgeVersion: safeStr(parsed?.knowledgeVersion, "unknown"),
          files: safeArray<string>(parsed?.files),
          domains: safeArray<{ name: string; chunkCount: number; fileCount: number }>(parsed?.domains),
        }
      }
    } catch (e) {
      console.warn("[v0] Failed to parse previous audit snapshot:", e)
      prev = null
    }

    // Build current snapshot defensively
    const raw = safeObj<AuditApiResponse>(data)
    const meta = safeObj<NonNullable<AuditApiResponse["meta"]>>(raw.meta)
    const inventory = safeObj<NonNullable<AuditApiResponse["inventory"]>>(raw.inventory)

    const curr: AuditSnapshot = {
      knowledgeVersion: safeStr(meta.knowledgeVersion, "unknown"),
      files: safeArray<string>(inventory.files),
      domains: safeArray<{ name: string; chunkCount: number; fileCount: number }>(inventory.domains).map((d) => ({
        name: safeStr(d?.name, "unknown"),
        chunkCount: safeNum(d?.chunkCount, 0),
        fileCount: safeNum(d?.fileCount, 0),
      })),
    }

    // Calculate diff defensively
    const prevFiles = safeArray<string>(prev?.files)
    const currFiles = safeArray<string>(curr.files)
    const prevDomains = safeArray<{ name: string; chunkCount: number; fileCount: number }>(prev?.domains)

    const added = currFiles.filter((f) => typeof f === "string" && !prevFiles.includes(f))
    const removed = prevFiles.filter((f) => typeof f === "string" && !currFiles.includes(f))

    const changed = curr.domains
      .filter((d) => {
        const p = prevDomains.find((x) => x?.name === d.name)
        return p && (p.chunkCount !== d.chunkCount || p.fileCount !== d.fileCount)
      })
      .map((d) => {
        const p = prevDomains.find((x) => x?.name === d.name)
        return {
          name: d.name,
          prevChunks: safeNum(p?.chunkCount, 0),
          currChunks: d.chunkCount,
        }
      })

    const versionChanged = prev?.knowledgeVersion !== curr.knowledgeVersion

    // Save current snapshot to localStorage
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(curr))
    } catch (e) {
      console.warn("[v0] Failed to save audit snapshot:", e)
    }

    return {
      added,
      removed,
      changed,
      versionChanged,
      prevVersion: prev?.knowledgeVersion ?? null,
      currVersion: curr.knowledgeVersion,
    }
  }, [])

  const handleRunAudit = useCallback(
    async (forceRefresh = false) => {
      console.log(`[v0] FullAuditPanel Run Audit clicked (forceRefresh: ${forceRefresh})`)
      setIsLoading(true)
      setError(null)
      try {
        const url = forceRefresh ? "/api/dev/full-os-audit?refresh=true" : "/api/dev/full-os-audit"
        const response = await fetch(url)
        const json = await response.json()

        const data = safeObj<AuditApiResponse>(json)

        if (!data.ok && data.error) {
          throw new Error(safeStr(data.error, "Unknown error from API"))
        }

        setReport(data.report ?? null)
        setManualTests(data.manualTests ?? null)

        const diff = calculateDiff(data)
        setAuditDiff(diff)
        console.log("[v0] Audit diff calculated:", diff)

        const meta = safeObj<NonNullable<AuditApiResponse["meta"]>>(data.meta)
        setHeaderInfo({
          knowledgeVersion: safeStr(meta.knowledgeVersion, "unknown"),
          domainsLoaded: safeNum(meta.domainsCount, 0),
          filesLoaded: safeNum(meta.totalFilesCount, 0),
          chunksLoaded: safeNum(meta.totalChunksCount, 0),
          activeDomains: safeArray<string>(meta.activeDomains),
        })

        // Set expanded sections only if there's a report and it's not showing JSON
        if (data.report && !showJson) {
          setExpandedSections(new Set(["summary", "section1", "section2", "section3", "section4", "diff"]))
        } else if (data.report && showJson) {
          // If showing JSON, ensure summary is expanded if it's the only section visible
          if (expandedSections.size === 0) {
            setExpandedSections(new Set(["summary"]))
          }
        } else {
          // If no report, reset to default expanded state
          setExpandedSections(new Set(["summary"]))
        }

        if (data.autoRefreshed) {
          console.log("[AUDIT] Audit auto-refreshed after knowledge update")
        }
        console.log("[v0] Audit completed successfully")
      } catch (err) {
        const errorMessage = safeStr((err as Error)?.message, "Unknown error")
        console.error("[v0] Audit failed:", errorMessage)
        setError({ message: errorMessage, where: "client" })
      } finally {
        setIsLoading(false)
      }
    },
    [calculateDiff, showJson], // Added showJson to dependencies
  )

  const toggleSection = useCallback((section: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev)
      if (next.has(section)) {
        next.delete(section)
      } else {
        next.add(section)
      }
      return next
    })
  }, [])

  const handleCopyPrompt = useCallback((prompt: string) => {
    navigator.clipboard.writeText(prompt)
    setCopiedPrompt(prompt)
    setTimeout(() => setCopiedPrompt(null), 2000)
  }, [])

  const handleCopyReport = useCallback(() => {
    if (report) {
      navigator.clipboard.writeText(JSON.stringify(report ?? {}, null, 2))
    }
  }, [report])

  const safeAuditDiff = auditDiff ?? {
    added: [],
    removed: [],
    changed: [],
    versionChanged: false,
    prevVersion: null,
    currVersion: "unknown",
  }
  const safeHeaderActiveDomains = safeArray<string>(headerInfo?.activeDomains)

  return (
    <div className="fixed inset-0 z-[9998] bg-black/80 flex flex-col">
      {showDecisionContractPanel && <DecisionContractPanel onClose={() => setShowDecisionContractPanel(false)} />}

      {showConnectivityPanel && <OsConnectivityPanel onClose={() => setShowConnectivityPanel(false)} />}

      <div className="relative w-full max-w-4xl h-full overflow-y-auto bg-neutral-900 border-l border-emerald-500/30 shadow-2xl">
        {/* Header with knowledge info */}
        <div className="sticky top-0 z-10 flex flex-col bg-neutral-900/95 backdrop-blur border-b border-emerald-500/20">
          {headerInfo && (
            <div className="flex items-center justify-between px-4 py-2 bg-emerald-500/10 border-b border-emerald-500/20 text-xs">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Knowledge version:</span>
                  <span className="font-mono text-emerald-100">{headerInfo.knowledgeVersion}</span>
                </div>
                <div className="text-neutral-400">
                  Domains: <span className="text-emerald-300">{headerInfo.domainsLoaded}</span>
                </div>
                <div className="text-neutral-400">
                  Files: <span className="text-emerald-300">{headerInfo.filesLoaded}</span>
                </div>
                <div className="text-neutral-400">
                  Chunks: <span className="text-emerald-300">{headerInfo.chunksLoaded}</span>
                </div>
              </div>
              <div className="text-neutral-500">Active: {safeHeaderActiveDomains.join(", ") || "none"}</div>
            </div>
          )}

          {/* Main header */}
          <div className="flex items-center justify-between p-4 border-b border-zinc-700 bg-zinc-900">
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-semibold text-white">Full OS Layers Audit</h2>
            </div>
            <div className="flex items-center gap-2">
              {!isLoading && (
                <Button
                  onClick={() => handleRunAudit(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  size="sm"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Run Audit (Realtime)
                </Button>
              )}
              {report && (
                <>
                  <Button
                    onClick={() => setShowJson(!showJson)}
                    variant="outline"
                    size="sm"
                    className="border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 bg-transparent"
                  >
                    {showJson ? "Summary" : "JSON"}
                  </Button>
                  <Button
                    onClick={handleCopyReport}
                    variant="outline"
                    size="sm"
                    className="border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 bg-transparent"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </>
              )}
              {!isLoading && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowConnectivityPanel(true)}
                  className="text-xs bg-orange-500/10 border-orange-500/30 text-orange-400 hover:bg-orange-500/20"
                >
                  <Route className="w-3 h-3 mr-1" />
                  Contract
                </Button>
              )}
              {!isLoading && (
                <Button variant="outline" size="sm" onClick={() => setShowConnectivityPanel(true)} className="text-xs">
                  <Network className="w-3 h-3 mr-1" />
                  Connectivity
                </Button>
              )}
              <button
                onClick={onClose}
                className="p-2 hover:bg-neutral-800 rounded-lg transition-colors text-neutral-400 hover:text-neutral-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Smoke Test */}
          <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-medium text-emerald-300">Audit UI: OK</span>
              </div>
              <div className="flex items-center gap-3">
                {lastPing && (
                  <span className="text-xs text-emerald-400">Last Ping: {new Date(lastPing).toLocaleTimeString()}</span>
                )}
                <Button
                  onClick={handlePing}
                  variant="outline"
                  size="sm"
                  className="border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 bg-transparent"
                >
                  Ping
                </Button>
              </div>
            </div>
          </div>

          {/* v635: Layer Registry Section (Auto-loaded) */}
          <section>
            <button onClick={() => toggleSection("v635layers")} className="flex items-center gap-2 w-full text-left">
              {expandedSections.has("v635layers") ? (
                <ChevronDown className="w-4 h-4 text-purple-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-purple-400" />
              )}
              <Layers className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-semibold text-purple-300">Layer Registry (v635)</span>
              {v635Audit && (
                <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-400 ml-2">
                  {v635Audit.summary.activeCount} active / {v635Audit.layerRegistry.length} total
                </span>
              )}
            </button>
            {expandedSections.has("v635layers") && (
              <div className="mt-3 p-4 rounded-lg bg-neutral-800/50 border border-neutral-700">
                {v635Loading && (
                  <div className="flex items-center gap-2 text-neutral-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Loading layer registry...</span>
                  </div>
                )}
                {v635Error && (
                  <div className="p-3 rounded bg-red-500/10 border border-red-500/30">
                    <div className="text-xs text-red-400">Error: {v635Error}</div>
                  </div>
                )}
                {v635Audit && (
                  <div className="space-y-4">
                    {/* Runtime Flags */}
                    <div className="p-3 rounded bg-neutral-900/50 border border-neutral-600">
                      <div className="text-xs text-neutral-400 mb-2">Runtime Flags</div>
                      <div className="flex flex-wrap gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded ${v635Audit.runtimeFlags.osCoreMode === "full" ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"}`}>
                          OS_CORE_MODE={v635Audit.runtimeFlags.osCoreMode}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded ${v635Audit.runtimeFlags.osEnforced ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"}`}>
                          OS_ENFORCED={String(v635Audit.runtimeFlags.osEnforced)}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded ${v635Audit.runtimeFlags.diagnosticsOn ? "bg-emerald-500/20 text-emerald-400" : "bg-neutral-500/20 text-neutral-400"}`}>
                          DIAGNOSTICS={String(v635Audit.runtimeFlags.diagnosticsOn)}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-neutral-500/20 text-neutral-400">
                          NODE_ENV={v635Audit.runtimeFlags.nodeEnv}
                        </span>
                      </div>
                    </div>
                    
                    {/* Last Chat Trace */}
                    <div className="p-3 rounded bg-neutral-900/50 border border-neutral-600">
                      <div className="text-xs text-neutral-400 mb-2">Last Chat Trace</div>
                      {v635Audit.lastChatTrace ? (
                        <div className="space-y-1">
                          <div className="text-xs text-neutral-500">
                            at: {new Date(v635Audit.lastChatTrace.at).toLocaleTimeString()}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {v635Audit.lastChatTrace.called.map((layer, i) => (
                              <span key={i} className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono">
                                {layer}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-neutral-500">No chat trace yet. Send a message first.</div>
                      )}
                    </div>
                    
                    {/* Session Snapshot (vA-session-snapshot) */}
                    <div className="p-3 rounded bg-neutral-900/50 border border-cyan-600/30">
                      <div className="flex items-center justify-between mb-2">
                        <div className="text-xs text-cyan-400 font-medium">Session Snapshot</div>
                        {v635Audit.lastSessionSnapshot && (
                          <Button
                            onClick={() => {
                              navigator.clipboard.writeText(v635Audit.lastSessionSnapshot?.compressedText || "")
                            }}
                            variant="outline"
                            size="sm"
                            className="h-6 px-2 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 bg-transparent"
                          >
                            <Copy className="w-3 h-3 mr-1" />
                            Copy Snapshot
                          </Button>
                        )}
                      </div>
                      {v635Audit.lastSessionSnapshot ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400">
                              Phase: {v635Audit.lastSessionSnapshot.phase}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400">
                              Intent: {v635Audit.lastSessionSnapshot.intent}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400">
                              Turn: {v635Audit.lastSessionSnapshot.turnIndex}
                            </span>
                          </div>
{/* A v2: GoalLatch badge */}
  <div className="flex items-center gap-2 mt-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
  <span className={`text-xs px-2 py-0.5 rounded font-medium ${v635Audit.lastSessionSnapshot.goalLatch?.locked ? "bg-emerald-500/30 text-emerald-300" : "bg-amber-500/30 text-amber-300"}`}>
  {v635Audit.lastSessionSnapshot.goalLatch?.locked ? "LOCKED" : "UNLOCKED"}
  </span>
  <span className="text-xs text-neutral-300">
  Goal: {v635Audit.lastSessionSnapshot.goalLatch?.value || v635Audit.lastSessionSnapshot.goal || "(not set)"}
  </span>
  {v635Audit.lastSessionSnapshot.goalLatch?.lastUpdatedTurn > 0 && (
  <span className="text-xs text-neutral-500">
  (turn {v635Audit.lastSessionSnapshot.goalLatch.lastUpdatedTurn})
  </span>
  )}
  </div>
  
  {/* A v2: RecentTurns preview */}
  {v635Audit.lastSessionSnapshot.recentTurnsSummary && v635Audit.lastSessionSnapshot.recentTurnsSummary.count > 0 && (
  <div className="mt-2 p-2 rounded bg-purple-500/10 border border-purple-500/20">
  <div className="text-xs text-purple-400 font-medium mb-1">
  Recent Turns ({v635Audit.lastSessionSnapshot.recentTurnsSummary.count})
  </div>
  {v635Audit.lastSessionSnapshot.recentTurnsSummary.last4.map((turn, i) => (
  <div key={i} className="text-xs text-neutral-400 pl-2">
  <span className={`font-medium ${turn.role === "user" ? "text-cyan-400" : "text-emerald-400"}`}>
  {turn.role === "user" ? "U" : "A"}:
  </span>{" "}
  "{turn.textPreview}"
  </div>
  ))}
  </div>
  )}
                          <div className="text-xs text-neutral-400">
                            <span className="text-neutral-500">Opening:</span> "{v635Audit.lastSessionSnapshot.openingUserStatement.slice(0, 80)}..."
                          </div>
                          <div className="text-xs text-neutral-400">
                            <span className="text-neutral-500">Current:</span> "{v635Audit.lastSessionSnapshot.currentUserStatement.slice(0, 80)}..."
                          </div>
                          {v635Audit.lastSessionSnapshot.openQuestions.length > 0 && (
                            <div className="mt-2">
                              <div className="text-xs text-neutral-500 mb-1">Open Questions:</div>
                              {v635Audit.lastSessionSnapshot.openQuestions.map((q, i) => (
                                <div key={i} className="text-xs text-neutral-400 pl-2">- {q}</div>
                              ))}
                            </div>
                          )}
                          {/* COGNITIVE CONTRACT STATUS */}
                          {v635Audit.lastSessionSnapshot.cognitiveContractActive && (
                            <div className="mt-2 p-2 rounded bg-rose-500/20 border border-rose-500/40">
                              <div className="flex items-center gap-2">
                                <span className="text-xs px-2 py-0.5 rounded bg-rose-500/40 text-rose-200 font-bold animate-pulse">
                                  COGNITIVE CONTRACT ACTIVE
                                </span>
                                <span className="text-xs text-rose-300">
                                  Literal-only response mode - NO therapy, NO interpretation
                                </span>
                              </div>
                            </div>
                          )}
                          
                          {/* vB1: FLOW CONTROL STATUS */}
                          {v635Audit.lastSessionSnapshot.flowControl && (
                            <div className="mt-2 p-2 rounded bg-indigo-500/20 border border-indigo-500/40">
                              <div className="text-xs text-indigo-300 mb-1 font-semibold">Flow Control (vB1)</div>
                              <div className="flex flex-wrap gap-1">
                                <span className={`text-xs px-2 py-0.5 rounded ${
                                  v635Audit.lastSessionSnapshot.flowControl.conversationPhase === "FACT_RECALL" ? "bg-rose-500/30 text-rose-300" :
                                  v635Audit.lastSessionSnapshot.flowControl.conversationPhase === "EXPLANATION_REQUESTED" ? "bg-blue-500/30 text-blue-300" :
                                  v635Audit.lastSessionSnapshot.flowControl.conversationPhase === "ACTION_REQUESTED" ? "bg-emerald-500/30 text-emerald-300" :
                                  v635Audit.lastSessionSnapshot.flowControl.conversationPhase === "INSIGHT_MODE" ? "bg-purple-500/30 text-purple-300" :
                                  "bg-neutral-500/30 text-neutral-300"
                                }`}>
                                  {v635Audit.lastSessionSnapshot.flowControl.conversationPhase}
                                </span>
                                {v635Audit.lastSessionSnapshot.flowControl.lastAssistantMoveSignature && (
                                  <span className="text-xs px-2 py-0.5 rounded bg-neutral-500/30 text-neutral-300">
                                    move: {v635Audit.lastSessionSnapshot.flowControl.lastAssistantMoveSignature}
                                  </span>
                                )}
                                {v635Audit.lastSessionSnapshot.flowControl.repetitionGuardTriggered && (
                                  <span className="text-xs px-2 py-0.5 rounded bg-amber-500/40 text-amber-200 font-bold animate-pulse">
                                    REPETITION GUARD TRIGGERED
                                  </span>
                                )}
                                {v635Audit.lastSessionSnapshot.flowControl.enforcedResponseStrategy && (
                                  <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/30 text-cyan-300">
                                    enforced: {v635Audit.lastSessionSnapshot.flowControl.enforcedResponseStrategy}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1 mt-2">
                            <span className={`text-xs px-2 py-0.5 rounded ${v635Audit.lastSessionSnapshot.constraints.allowAdvice ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"}`}>
                              allowAdvice={String(v635Audit.lastSessionSnapshot.constraints.allowAdvice)}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded ${v635Audit.lastSessionSnapshot.constraints.forbidGeneralization ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"}`}>
                              forbidGen={String(v635Audit.lastSessionSnapshot.constraints.forbidGeneralization)}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded ${v635Audit.lastSessionSnapshot.constraints.mustAskClarifyingQuestion ? "bg-amber-500/20 text-amber-400" : "bg-neutral-500/20 text-neutral-400"}`}>
                              mustAsk={String(v635Audit.lastSessionSnapshot.constraints.mustAskClarifyingQuestion)}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-neutral-500">No session snapshot yet. Send a message first.</div>
                      )}
                    </div>
                    
                    {/* Active Sessions */}
                    {v635Audit.activeSessions && v635Audit.activeSessions.length > 0 && (
                      <div className="p-3 rounded bg-neutral-900/50 border border-neutral-600">
                        <div className="text-xs text-neutral-400 mb-2">Active Sessions ({v635Audit.activeSessions.length})</div>
                        <div className="space-y-1">
                          {v635Audit.activeSessions.map((sess, i) => (
                            <div key={i} className="flex items-center gap-2 text-xs text-neutral-300">
                              <span className="font-mono text-neutral-500">{sess.key}</span>
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400">turn {sess.turnIndex}</span>
                              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400">{sess.phase}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* Layer Registry */}
                    <div className="space-y-1">
                      <div className="text-xs text-neutral-400 mb-2">Layers ({v635Audit.layerRegistry.length})</div>
                      {v635Audit.layerRegistry.map((layer, i) => (
                        <div key={i} className="flex items-center gap-2 p-2 rounded bg-neutral-900/30 border border-neutral-700/50">
                          <div className={`w-2 h-2 rounded-full ${
                            layer.status === "ACTIVE" ? "bg-emerald-500" :
                            layer.status === "PRESENT_NOT_WIRED" ? "bg-amber-500" :
                            "bg-red-500"
                          }`} />
                          <span className="text-xs font-mono text-neutral-300 flex-1">{layer.name}</span>
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            layer.status === "ACTIVE" ? "bg-emerald-500/20 text-emerald-400" :
                            layer.status === "PRESENT_NOT_WIRED" ? "bg-amber-500/20 text-amber-400" :
                            "bg-red-500/20 text-red-400"
                          }`}>
                            {layer.status}
                          </span>
                          <span className="text-xs text-neutral-500">{layer.type}</span>
                        </div>
                      ))}
                    </div>
                    
                    {/* Actions */}
                    <div className="flex gap-2">
                      <Button
                        onClick={fetchV635Audit}
                        variant="outline"
                        size="sm"
                        className="border-purple-500/30 text-purple-300 hover:bg-purple-500/10 bg-transparent"
                      >
                        <RefreshCw className="w-3 h-3 mr-1" />
                        Refresh
                      </Button>
                      <Button
                        onClick={() => {
                          navigator.clipboard.writeText(JSON.stringify(v635Audit, null, 2))
                        }}
                        variant="outline"
                        size="sm"
                        className="border-purple-500/30 text-purple-300 hover:bg-purple-500/10 bg-transparent"
                      >
                        <Copy className="w-3 h-3 mr-1" />
                        Copy JSON
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Audit Diff Section */}
          <section>
            <button onClick={() => toggleSection("diff")} className="flex items-center gap-2 w-full text-left">
              {expandedSections.has("diff") ? (
                <ChevronDown className="w-4 h-4 text-cyan-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-cyan-400" />
              )}
              <GitCompare className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-semibold text-cyan-300">Audit Diff</span>
              {(safeArray(safeAuditDiff.added).length > 0 ||
                safeArray(safeAuditDiff.removed).length > 0 ||
                safeArray(safeAuditDiff.changed).length > 0) && (
                <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 ml-2">
                  {safeArray(safeAuditDiff.added).length +
                    safeArray(safeAuditDiff.removed).length +
                    safeArray(safeAuditDiff.changed).length}{" "}
                  changes
                </span>
              )}
            </button>
            {expandedSections.has("diff") && (
              <div className="mt-3 p-4 rounded-lg bg-neutral-800/50 border border-neutral-700">
                {!auditDiff ? (
                  <p className="text-neutral-500 text-sm">Run audit to see diff with previous snapshot.</p>
                ) : (
                  <div className="space-y-4">
                    {/* Version change */}
                    {safeAuditDiff.versionChanged && (
                      <div className="p-3 rounded bg-cyan-500/10 border border-cyan-500/30">
                        <div className="text-xs text-cyan-300">
                          Version changed: <span className="font-mono">{safeAuditDiff.prevVersion ?? "none"}</span> →{" "}
                          <span className="font-mono">{safeAuditDiff.currVersion}</span>
                        </div>
                      </div>
                    )}

                    {/* Added files */}
                    {safeArray(safeAuditDiff.added).length > 0 && (
                      <div>
                        <div className="text-xs text-green-400 mb-2">
                          Added files ({safeArray(safeAuditDiff.added).length}):
                        </div>
                        {safeArray(safeAuditDiff.added).map((file, i) => (
                          <div key={i} className="text-xs text-green-300 font-mono ml-2">
                            + {file}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Removed files */}
                    {safeArray(safeAuditDiff.removed).length > 0 && (
                      <div>
                        <div className="text-xs text-red-400 mb-2">
                          Removed files ({safeArray(safeAuditDiff.removed).length}):
                        </div>
                        {safeArray(safeAuditDiff.removed).map((file, i) => (
                          <div key={i} className="text-xs text-red-300 font-mono ml-2">
                            - {file}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Changed domains */}
                    {safeArray(safeAuditDiff.changed).length > 0 && (
                      <div>
                        <div className="text-xs text-amber-400 mb-2">
                          Changed domains ({safeArray(safeAuditDiff.changed).length}):
                        </div>
                        {safeArray(safeAuditDiff.changed).map((c, i) => (
                          <div key={i} className="text-xs text-amber-300 font-mono ml-2">
                            ~ {c.name}: {c.prevChunks} → {c.currChunks} chunks
                          </div>
                        ))}
                      </div>
                    )}

                    {/* No changes */}
                    {safeArray(safeAuditDiff.added).length === 0 &&
                      safeArray(safeAuditDiff.removed).length === 0 &&
                      safeArray(safeAuditDiff.changed).length === 0 &&
                      !safeAuditDiff.versionChanged && (
                        <p className="text-neutral-500 text-sm">No changes since last audit.</p>
                      )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Loading State */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mb-4" />
              <p className="text-neutral-400">Running full audit...</p>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30">
              <div className="flex items-center gap-2 text-red-400">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium">Audit Failed ({error.where})</span>
              </div>
              <p className="text-red-300 mt-2 text-sm font-mono">{error.message}</p>
              <pre className="mt-2 text-xs text-red-300/70 overflow-x-auto">
                {JSON.stringify(
                  { ok: false, error: error.message, where: error.where, timestamp: new Date().toISOString() },
                  null,
                  2,
                )}
              </pre>
            </div>
          )}

          {/* Initial State */}
          {!isLoading && !report && !error && (
            <div className="text-center py-12">
              <Layers className="w-12 h-12 text-emerald-400/50 mx-auto mb-4" />
              <p className="text-neutral-400 mb-4">
                Click "Run Audit (Realtime)" to generate a comprehensive report of all OS layers.
              </p>
              <Button onClick={() => handleRunAudit(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                <RefreshCw className="w-4 h-4 mr-2" />
                Run Audit (Realtime)
              </Button>
            </div>
          )}

          {/* JSON View */}
          {report && showJson && (
            <div className="p-4 rounded-lg bg-neutral-800/50 border border-neutral-700">
              <pre className="text-xs text-neutral-300 whitespace-pre-wrap font-mono overflow-x-auto">
                {JSON.stringify(report ?? {}, null, 2)}
              </pre>
            </div>
          )}

          {/* Report Display - use safe accessors */}
          {report && !showJson && (
            <div className="space-y-4">
              {/* Summary Section */}
              <section>
                <button onClick={() => toggleSection("summary")} className="flex items-center gap-2 w-full text-left">
                  {expandedSections.has("summary") ? (
                    <ChevronDown className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-emerald-400" />
                  )}
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm font-semibold text-emerald-300">Summary</span>
                </button>
                {expandedSections.has("summary") && (
                  <div className="mt-3 p-4 rounded-lg bg-neutral-800/50 border border-neutral-700">
                    <pre className="text-xs text-neutral-300 whitespace-pre-wrap font-mono overflow-x-auto">
                      {report?.humanReadableSummary ?? "No summary available"}
                    </pre>
                  </div>
                )}
              </section>

              {/* Section 1: Knowledge Inventory */}
              <section>
                <button onClick={() => toggleSection("section1")} className="flex items-center gap-2 w-full text-left">
                  {expandedSections.has("section1") ? (
                    <ChevronDown className="w-4 h-4 text-blue-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-blue-400" />
                  )}
                  <Layers className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-semibold text-blue-300">
                    1. Knowledge Inventory ({safeNum(report?.section1_knowledgeInventory?.totalChunks, 0)} chunks)
                  </span>
                </button>
                {expandedSections.has("section1") && (
                  <div className="mt-3 space-y-3">
                    <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
                      <div className="text-xs text-blue-300">
                        Loaded from version:{" "}
                        <span className="font-mono text-blue-100">
                          {safeStr(report?.section1_knowledgeInventory?.loadedFromKnowledgeVersion, "unknown")}
                        </span>
                      </div>
                      <div className="text-xs text-blue-300 mt-1">
                        Domains: {safeNum(report?.section1_knowledgeInventory?.domainsCount, 0)} | Files:{" "}
                        {safeNum(report?.section1_knowledgeInventory?.totalFilesCount, 0)} | Active:{" "}
                        {safeArray(report?.section1_knowledgeInventory?.activeDomains).join(", ") || "none"}
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Section 2: Decision Pathway */}
              <section>
                <button onClick={() => toggleSection("section2")} className="flex items-center gap-2 w-full text-left">
                  {expandedSections.has("section2") ? (
                    <ChevronDown className="w-4 h-4 text-purple-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-purple-400" />
                  )}
                  <Route className="w-4 h-4 text-purple-400" />
                  <span className="text-sm font-semibold text-purple-300">2. Decision Pathway</span>
                </button>
                {expandedSections.has("section2") && report?.section2_decisionPathway && (
                  <div className="mt-3 p-4 rounded-lg bg-neutral-800/50 border border-neutral-700">
                    <pre className="text-xs text-neutral-300 whitespace-pre-wrap font-mono">
                      {JSON.stringify(report.section2_decisionPathway, null, 2)}
                    </pre>
                  </div>
                )}
              </section>

              {/* Section 3: Test Traces */}
              <section>
                <button onClick={() => toggleSection("section3")} className="flex items-center gap-2 w-full text-left">
                  {expandedSections.has("section3") ? (
                    <ChevronDown className="w-4 h-4 text-amber-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-amber-400" />
                  )}
                  <TestTube className="w-4 h-4 text-amber-400" />
                  <span className="text-sm font-semibold text-amber-300">
                    3. Test Traces ({safeArray(report?.section3_testTraces).length} inputs)
                  </span>
                </button>
                {expandedSections.has("section3") && (
                  <div className="mt-3 space-y-2">
                    {safeArray(report?.section3_testTraces).map((trace, i) => (
                      <div key={i} className="p-3 rounded-lg bg-neutral-800/50 border border-neutral-700">
                        <div className="text-xs text-neutral-400 mb-1 truncate">"{trace?.input}"</div>
                        <div className="text-xs text-amber-300">
                          Mode: {safeStr(trace?.conversationMode, "?")} | Move: {safeStr(trace?.selectedMove, "?")} |
                          Kernel: {trace?.kernelTerminal ? "TERMINAL" : "pass"} | LLM:{" "}
                          {trace?.llmCalled ? "called" : "skipped"}
                        </div>
                        {trace?.error && <div className="text-xs text-red-400 mt-1">Error: {trace.error}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 4: Warnings */}
              <section>
                <button onClick={() => toggleSection("section4")} className="flex items-center gap-2 w-full text-left">
                  {expandedSections.has("section4") ? (
                    <ChevronDown className="w-4 h-4 text-red-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-red-400" />
                  )}
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  <span className="text-sm font-semibold text-red-300">
                    4. Warnings ({safeArray(report?.section4_warnings).length})
                  </span>
                </button>
                {expandedSections.has("section4") && (
                  <div className="mt-3 space-y-2">
                    {safeArray(report?.section4_warnings).length === 0 ? (
                      <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/30 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-400" />
                        <span className="text-sm text-green-300">No warnings</span>
                      </div>
                    ) : (
                      safeArray(report?.section4_warnings).map((warning, i) => (
                        <div
                          key={i}
                          className={`p-3 rounded-lg border ${
                            warning?.level === "CRITICAL"
                              ? "bg-red-500/10 border-red-500/30"
                              : warning?.level === "WARNING"
                                ? "bg-amber-500/10 border-amber-500/30"
                                : "bg-blue-500/10 border-blue-500/30"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-mono px-1.5 py-0.5 rounded ${
                                warning?.level === "CRITICAL"
                                  ? "bg-red-500/20 text-red-400"
                                  : warning?.level === "WARNING"
                                    ? "bg-amber-500/20 text-amber-400"
                                    : "bg-blue-500/20 text-blue-400"
                              }`}
                            >
                              {safeStr(warning?.level, "INFO")}
                            </span>
                            <span className="text-xs font-mono text-neutral-400">{safeStr(warning?.code, "?")}</span>
                          </div>
                          <div className="text-xs text-neutral-300 mt-1">{safeStr(warning?.message, "No message")}</div>
                          {warning?.details && <div className="text-xs text-neutral-500 mt-1">{warning.details}</div>}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </section>

              {/* Manual Test Prompts */}
              {manualTests && (
                <section>
                  <button onClick={() => toggleSection("manual")} className="flex items-center gap-2 w-full text-left">
                    {expandedSections.has("manual") ? (
                      <ChevronDown className="w-4 h-4 text-teal-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-teal-400" />
                    )}
                    <Copy className="w-4 h-4 text-teal-400" />
                    <span className="text-sm font-semibold text-teal-300">Manual Test Prompts</span>
                  </button>
                  {expandedSections.has("manual") && (
                    <div className="mt-3 space-y-4">
                      {Object.entries(manualTests).map(([layer, prompts]) => (
                        <div key={layer}>
                          <div className="text-xs font-mono text-teal-400 mb-2">{layer}</div>
                          <div className="space-y-2">
                            {safeArray(prompts).map((p, i) => (
                              <div key={i} className="p-3 rounded-lg bg-neutral-800/50 border border-neutral-700 group">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="text-xs text-neutral-300">"{safeStr(p?.prompt, "?")}"</div>
                                  <button
                                    onClick={() => handleCopyPrompt(p?.prompt ?? "")}
                                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-neutral-700 rounded transition-all"
                                    title="Copy to clipboard"
                                  >
                                    {copiedPrompt === p?.prompt ? (
                                      <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5 text-neutral-400" />
                                    )}
                                  </button>
                                </div>
                                <div className="text-xs text-neutral-500 mt-1">
                                  Target: {safeArray(p?.targetLayers).join(", ")} | Move:{" "}
                                  {safeStr(p?.expectedMove, "?")}
                                </div>
                                <div className="text-xs text-neutral-600 mt-0.5">
                                  Pass: {safeStr(p?.successCriteria, "?")}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
