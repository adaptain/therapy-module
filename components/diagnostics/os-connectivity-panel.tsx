"use client"

import { useState, useCallback } from "react"
import {
  X,
  ChevronDown,
  ChevronRight,
  Copy,
  Loader2,
  Network,
  Layers,
  Route,
  TestTube,
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"

// ============================================================================
// TYPES
// ============================================================================

interface LayerRegistryEntry {
  name: string
  path: string
  type: string
  status: "ACTIVE" | "PARTIAL" | "DISABLED"
  disabledReason?: string
  sourceOfTruth?: string
}

interface GraphEdge {
  from: string
  to: string
  kind: string
  note?: string
}

interface RetrievalSelection {
  domain: string
  file: string
  chunkId: string
  score: number
  excerptPreview: string
}

interface TestTrace {
  input: string
  detected: {
    insightTypes?: string[]
    insightCategory?: string
    depth?: number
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
}

interface Recommendation {
  step: number
  title: string
  why: string
  howVerify: string
}

interface OsConnectivityAuditReport {
  knowledge: {
    version: string
    domains: string[]
    filesCount: number
    chunksCount: number
    filesByDomain: Record<string, Array<{ file: string; chunks: number }>>
  }
  runtimeFlags: {
    knowledgeOnlyMode: boolean
    osCoreMode: string
    osEnforced: boolean
    hdrl: boolean
    diagnosticsOn: boolean
  }
  layerRegistry: LayerRegistryEntry[]
  connectivityGraph: {
    nodes: Array<{ id: string; label: string; type: string }>
    edges: GraphEdge[]
  }
  routingMatrix: Array<{ trigger: string; expectedNext: string[]; notes: string }>
  testTraces: TestTrace[]
  recommendations: {
    nextStepsOrdered: Recommendation[]
    mustNotDoNow: string[]
  }
}

interface AuditApiResponse {
  ok: boolean
  report?: OsConnectivityAuditReport
  meta?: {
    generatedAtISO: string
    diagnosticsOnEffective: boolean
    appVersionOrCommitIfAvailable: string
  }
  textSummary?: string
  error?: string
}

// ============================================================================
// HELPERS
// ============================================================================

const safeArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : [])

// ============================================================================
// COMPONENT
// ============================================================================

interface OsConnectivityPanelProps {
  onClose: () => void
}

export function OsConnectivityPanel({ onClose }: OsConnectivityPanelProps) {
  const [report, setReport] = useState<OsConnectivityAuditReport | null>(null)
  const [textSummary, setTextSummary] = useState<string | null>(null)
  const [meta, setMeta] = useState<AuditApiResponse["meta"] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(["flags", "layers"]))
  const [showJson, setShowJson] = useState(false)
  const [copied, setCopied] = useState(false)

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

  const runAudit = useCallback(async (withDiagnostics: boolean) => {
    setIsLoading(true)
    setError(null)

    try {
      const res = await fetch(`/api/diagnostics/os-connectivity-audit?diagnostics=${withDiagnostics ? "1" : "0"}`)
      const data: AuditApiResponse = await res.json()

      if (!data.ok) {
        setError(data.error || "Unknown error")
        return
      }

      setReport(data.report || null)
      setTextSummary(data.textSummary || null)
      setMeta(data.meta || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fetch error")
    } finally {
      setIsLoading(false)
    }
  }, [])

  const copyJson = useCallback(() => {
    if (report) {
      navigator.clipboard.writeText(JSON.stringify(report, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [report])

  const getStatusIcon = (status: string) => {
    if (status === "ACTIVE") return <CheckCircle className="w-4 h-4 text-green-500" />
    if (status === "PARTIAL") return <AlertTriangle className="w-4 h-4 text-yellow-500" />
    return <XCircle className="w-4 h-4 text-red-500" />
  }

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
      <div className="bg-zinc-900 rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-700">
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-semibold text-white">OS Connectivity Audit</h2>
            {meta && (
              <span className="text-xs text-zinc-500">
                v{meta.appVersionOrCommitIfAvailable} | {new Date(meta.generatedAtISO).toLocaleTimeString()}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => runAudit(false)}
              disabled={isLoading}
              className="text-xs"
            >
              {isLoading ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
              Run (Shallow)
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => runAudit(true)}
              disabled={isLoading}
              className="text-xs bg-blue-600 hover:bg-blue-700"
            >
              {isLoading ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
              Run (Full Diagnostics)
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="bg-red-500/20 border border-red-500 rounded p-3 text-red-200 text-sm">Error: {error}</div>
          )}

          {!report && !isLoading && (
            <div className="text-center text-zinc-500 py-8">
              Click "Run" to generate the OS Connectivity Audit report
            </div>
          )}

          {report && (
            <>
              {/* Toggle JSON / Summary */}
              <div className="flex items-center gap-2 mb-4">
                <Button
                  variant={showJson ? "outline" : "default"}
                  size="sm"
                  onClick={() => setShowJson(false)}
                  className="text-xs"
                >
                  Summary
                </Button>
                <Button
                  variant={showJson ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowJson(true)}
                  className="text-xs"
                >
                  JSON
                </Button>
                <Button variant="outline" size="sm" onClick={copyJson} className="text-xs ml-auto bg-transparent">
                  <Copy className="w-3 h-3 mr-1" />
                  {copied ? "Copied!" : "Copy JSON"}
                </Button>
              </div>

              {showJson ? (
                <pre className="bg-zinc-800 rounded p-4 text-xs text-zinc-300 overflow-auto max-h-[60vh]">
                  {JSON.stringify(report, null, 2)}
                </pre>
              ) : (
                <>
                  {/* Flags Section */}
                  <div className="bg-zinc-800 rounded overflow-hidden">
                    <button
                      className="w-full flex items-center gap-2 p-3 text-left hover:bg-zinc-700"
                      onClick={() => toggleSection("flags")}
                    >
                      {expandedSections.has("flags") ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <Layers className="w-4 h-4 text-purple-400" />
                      <span className="font-medium">Runtime Flags</span>
                    </button>
                    {expandedSections.has("flags") && (
                      <div className="px-4 pb-3 grid grid-cols-2 gap-2 text-sm">
                        <div>
                          OS Core Mode: <span className="text-blue-400">{report.runtimeFlags.osCoreMode}</span>
                        </div>
                        <div>
                          OS Enforced:{" "}
                          <span className={report.runtimeFlags.osEnforced ? "text-green-400" : "text-yellow-400"}>
                            {String(report.runtimeFlags.osEnforced)}
                          </span>
                        </div>
                        <div>
                          HDRL:{" "}
                          <span className={report.runtimeFlags.hdrl ? "text-green-400" : "text-zinc-500"}>
                            {String(report.runtimeFlags.hdrl)}
                          </span>
                        </div>
                        <div>
                          Diagnostics:{" "}
                          <span className={report.runtimeFlags.diagnosticsOn ? "text-green-400" : "text-zinc-500"}>
                            {String(report.runtimeFlags.diagnosticsOn)}
                          </span>
                        </div>
                        <div>
                          Knowledge Only:{" "}
                          <span className="text-zinc-400">{String(report.runtimeFlags.knowledgeOnlyMode)}</span>
                        </div>
                        <div>
                          Knowledge v{report.knowledge.version}:{" "}
                          <span className="text-zinc-400">
                            {report.knowledge.filesCount} files, {report.knowledge.chunksCount} chunks
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Layer Registry Section */}
                  <div className="bg-zinc-800 rounded overflow-hidden">
                    <button
                      className="w-full flex items-center gap-2 p-3 text-left hover:bg-zinc-700"
                      onClick={() => toggleSection("layers")}
                    >
                      {expandedSections.has("layers") ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <Layers className="w-4 h-4 text-green-400" />
                      <span className="font-medium">Layer Registry ({report.layerRegistry.length})</span>
                    </button>
                    {expandedSections.has("layers") && (
                      <div className="px-4 pb-3 space-y-1">
                        {safeArray<LayerRegistryEntry>(report.layerRegistry).map((layer) => (
                          <div
                            key={layer.name}
                            className="flex items-center gap-2 text-sm py-1 border-b border-zinc-700 last:border-0"
                          >
                            {getStatusIcon(layer.status)}
                            <span className="font-mono text-xs text-zinc-300">{layer.name}</span>
                            <span className="text-xs text-zinc-500">({layer.type})</span>
                            <span className="text-xs text-zinc-600 ml-auto">{layer.sourceOfTruth}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Connectivity Graph Section */}
                  <div className="bg-zinc-800 rounded overflow-hidden">
                    <button
                      className="w-full flex items-center gap-2 p-3 text-left hover:bg-zinc-700"
                      onClick={() => toggleSection("graph")}
                    >
                      {expandedSections.has("graph") ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <Route className="w-4 h-4 text-blue-400" />
                      <span className="font-medium">
                        Connectivity Graph ({report.connectivityGraph.edges.length} edges)
                      </span>
                    </button>
                    {expandedSections.has("graph") && (
                      <div className="px-4 pb-3 space-y-1 max-h-60 overflow-y-auto">
                        {safeArray<GraphEdge>(report.connectivityGraph.edges).map((edge, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 text-xs py-1 border-b border-zinc-700 last:border-0"
                          >
                            <span className="text-zinc-300">{edge.from}</span>
                            <span className="text-zinc-500">→</span>
                            <span className="text-zinc-300">{edge.to}</span>
                            <span
                              className={`px-1 rounded text-[10px] ${
                                edge.kind === "calls"
                                  ? "bg-blue-500/20 text-blue-300"
                                  : edge.kind === "gates"
                                    ? "bg-yellow-500/20 text-yellow-300"
                                    : edge.kind === "routes"
                                      ? "bg-green-500/20 text-green-300"
                                      : edge.kind === "retrieves"
                                        ? "bg-purple-500/20 text-purple-300"
                                        : "bg-zinc-500/20 text-zinc-300"
                              }`}
                            >
                              {edge.kind}
                            </span>
                            {edge.note && <span className="text-zinc-600 ml-auto">{edge.note}</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Test Traces Section */}
                  <div className="bg-zinc-800 rounded overflow-hidden">
                    <button
                      className="w-full flex items-center gap-2 p-3 text-left hover:bg-zinc-700"
                      onClick={() => toggleSection("traces")}
                    >
                      {expandedSections.has("traces") ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <TestTube className="w-4 h-4 text-orange-400" />
                      <span className="font-medium">Test Traces ({report.testTraces.length})</span>
                    </button>
                    {expandedSections.has("traces") && (
                      <div className="px-4 pb-3 space-y-3">
                        {safeArray<TestTrace>(report.testTraces).map((trace, idx) => (
                          <div key={idx} className="bg-zinc-900 rounded p-3 text-xs">
                            <div className="text-zinc-300 mb-2 font-medium">"{trace.input.slice(0, 60)}..."</div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-zinc-400">
                              <div>
                                Category:{" "}
                                <span className="text-blue-300">{trace.detected.insightCategory || "unknown"}</span>
                              </div>
                              <div>
                                Mode: <span className="text-green-300">{trace.outputs.mode}</span>
                              </div>
                              <div>Types: {safeArray<string>(trace.detected.insightTypes).join(", ") || "none"}</div>
                              <div>
                                Retrieval:{" "}
                                {trace.retrieval.called ? `${trace.retrieval.selections.length} chunks` : "skipped"}
                              </div>
                            </div>
                            {trace.retrieval.selections.length > 0 && (
                              <div className="mt-2 pl-2 border-l-2 border-purple-500">
                                {trace.retrieval.selections.slice(0, 2).map((sel, sidx) => (
                                  <div key={sidx} className="text-zinc-500">
                                    {sel.domain}/{sel.file}{" "}
                                    <span className="text-purple-400">(score: {sel.score.toFixed(2)})</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {trace.warnings.length > 0 && (
                              <div className="mt-2 text-yellow-400">
                                <AlertTriangle className="w-3 h-3 inline mr-1" />
                                {trace.warnings.join(", ")}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recommendations Section */}
                  <div className="bg-zinc-800 rounded overflow-hidden">
                    <button
                      className="w-full flex items-center gap-2 p-3 text-left hover:bg-zinc-700"
                      onClick={() => toggleSection("recommendations")}
                    >
                      {expandedSections.has("recommendations") ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <Lightbulb className="w-4 h-4 text-yellow-400" />
                      <span className="font-medium">Recommendations (Phase 2)</span>
                    </button>
                    {expandedSections.has("recommendations") && (
                      <div className="px-4 pb-3 space-y-2">
                        {safeArray<Recommendation>(report.recommendations.nextStepsOrdered).map((rec) => (
                          <div key={rec.step} className="bg-zinc-900 rounded p-2 text-xs">
                            <div className="text-zinc-200 font-medium">
                              {rec.step}. {rec.title}
                            </div>
                            <div className="text-zinc-500 mt-1">{rec.why}</div>
                            <div className="text-zinc-600 mt-1 italic">Verify: {rec.howVerify}</div>
                          </div>
                        ))}
                        <div className="mt-3 text-xs text-red-400">
                          <div className="font-medium mb-1">MUST NOT DO NOW:</div>
                          {safeArray<string>(report.recommendations.mustNotDoNow).map((item, idx) => (
                            <div key={idx} className="text-red-400/80">
                              - {item}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
