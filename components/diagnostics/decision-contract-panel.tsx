"use client"

import { useState, useCallback } from "react"
import {
  X,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Copy,
  Cpu,
  MessageSquare,
  Lightbulb,
  Route,
} from "lucide-react"
import { Button } from "@/components/ui/button"

interface DecisionContractPanelProps {
  onClose: () => void
}

interface MatrixResult {
  trigger: string
  expected: {
    expectedSource: string
    expectedDomain: string
    expectedSkipLlm: boolean
  }
  actual: {
    source: string
    domain: string
    shouldSkipLlm: boolean
    reason: string
  }
  passed: boolean
}

interface DecisionTrace {
  input: string
  domain: string
  result: {
    source: string
    domain: string
    reason: string
    shouldSkipLlm: boolean
    timestamp: number
  }
  flags: {
    OS_CORE_MODE: string
    OS_ENFORCED: boolean
    isFullExecution: boolean
  }
}

interface AuditReport {
  ok: boolean
  timestamp: string
  summary: {
    osCoreMode: string
    osEnforced: boolean
    isFullExecution: boolean
    osVersion: string
    matrixPassRate: string
    allTestsPassed: boolean
    traceHistoryCount: number
  }
  flags: {
    OS_CORE_MODE: string
    OS_ENFORCED: boolean
    isFullExecution: boolean
    NODE_ENV: string
  }
  matrixResults: MatrixResult[]
  traceHistory: DecisionTrace[]
  recommendations: string[]
  error?: string
}

const sourceIcons: Record<string, typeof Cpu> = {
  OS_CORE: Cpu,
  LLM_DRIVER: MessageSquare,
  INSIGHT_ENGINE: Lightbulb,
  KERNEL_TERMINAL: Route,
}

const sourceColors: Record<string, string> = {
  OS_CORE: "text-blue-400",
  LLM_DRIVER: "text-green-400",
  INSIGHT_ENGINE: "text-purple-400",
  KERNEL_TERMINAL: "text-orange-400",
}

export function DecisionContractPanel({ onClose }: DecisionContractPanelProps) {
  const [report, setReport] = useState<AuditReport | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(["summary", "matrix"]))
  const [copiedItem, setCopiedItem] = useState<string | null>(null)

  const runAudit = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const res = await fetch("/api/diagnostics/decision-contract")
      const data = await res.json()

      if (!data.ok) {
        throw new Error(data.error || "Audit failed")
      }

      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error")
    } finally {
      setIsLoading(false)
    }
  }, [])

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev)
      if (next.has(section)) {
        next.delete(section)
      } else {
        next.add(section)
      }
      return next
    })
  }

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedItem(id)
    setTimeout(() => setCopiedItem(null), 2000)
  }

  const SourceBadge = ({ source }: { source: string }) => {
    const Icon = sourceIcons[source] || Cpu
    const color = sourceColors[source] || "text-gray-400"
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono ${color} bg-white/5`}>
        <Icon className="w-3 h-3" />
        {source}
      </span>
    )
  }

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-700">
          <div className="flex items-center gap-3">
            <Route className="w-5 h-5 text-orange-400" />
            <h2 className="text-lg font-semibold text-white">Decision Contract Audit</h2>
            {report && (
              <span
                className={`px-2 py-0.5 rounded text-xs ${
                  report.summary.isFullExecution ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"
                }`}
              >
                {report.summary.isFullExecution ? "FULL EXECUTION" : "HINT MODE"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={runAudit}
              disabled={isLoading}
              className="text-xs bg-transparent"
            >
              {isLoading ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <RefreshCw className="w-3 h-3 mr-1" />}
              Run Audit
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded p-3 text-red-400 text-sm">{error}</div>
          )}

          {!report && !isLoading && !error && (
            <div className="text-center py-12 text-zinc-500">
              <Route className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Click "Run Audit" to generate Decision Contract report</p>
            </div>
          )}

          {report && (
            <>
              {/* Summary Section */}
              <div className="border border-zinc-700 rounded">
                <button
                  onClick={() => toggleSection("summary")}
                  className="w-full flex items-center justify-between p-3 hover:bg-zinc-800"
                >
                  <div className="flex items-center gap-2">
                    {expandedSections.has("summary") ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    <span className="font-medium text-white">Summary</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-xs ${
                      report.summary.allTestsPassed
                        ? "bg-green-500/20 text-green-400"
                        : "bg-yellow-500/20 text-yellow-400"
                    }`}
                  >
                    {report.summary.matrixPassRate}
                  </span>
                </button>
                {expandedSections.has("summary") && (
                  <div className="p-3 border-t border-zinc-700 space-y-2">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-zinc-500">OS Core Mode:</span>
                        <span className="ml-2 text-white font-mono">{report.summary.osCoreMode}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">OS Enforced:</span>
                        <span
                          className={`ml-2 font-mono ${report.summary.osEnforced ? "text-green-400" : "text-yellow-400"}`}
                        >
                          {report.summary.osEnforced ? "true" : "false"}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Full Execution:</span>
                        <span
                          className={`ml-2 font-mono ${report.summary.isFullExecution ? "text-green-400" : "text-yellow-400"}`}
                        >
                          {report.summary.isFullExecution ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500">OS Version:</span>
                        <span className="ml-2 text-white font-mono">{report.summary.osVersion}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Matrix Results Section */}
              <div className="border border-zinc-700 rounded">
                <button
                  onClick={() => toggleSection("matrix")}
                  className="w-full flex items-center justify-between p-3 hover:bg-zinc-800"
                >
                  <div className="flex items-center gap-2">
                    {expandedSections.has("matrix") ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    <span className="font-medium text-white">Decision Matrix Tests</span>
                  </div>
                  <span className="text-xs text-zinc-500">{report.matrixResults.length} tests</span>
                </button>
                {expandedSections.has("matrix") && (
                  <div className="border-t border-zinc-700">
                    <table className="w-full text-sm">
                      <thead className="bg-zinc-800">
                        <tr>
                          <th className="text-left p-2 text-zinc-400">Trigger</th>
                          <th className="text-left p-2 text-zinc-400">Expected</th>
                          <th className="text-left p-2 text-zinc-400">Actual</th>
                          <th className="text-center p-2 text-zinc-400">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.matrixResults.map((result, i) => (
                          <tr key={i} className="border-t border-zinc-700/50 hover:bg-zinc-800/50">
                            <td className="p-2">
                              <code className="text-xs bg-zinc-800 px-1 py-0.5 rounded text-zinc-300">
                                {result.trigger}
                              </code>
                            </td>
                            <td className="p-2">
                              <SourceBadge source={result.expected.expectedSource} />
                            </td>
                            <td className="p-2">
                              <SourceBadge source={result.actual.source} />
                            </td>
                            <td className="p-2 text-center">
                              {result.passed ? (
                                <CheckCircle className="w-4 h-4 text-green-400 inline" />
                              ) : (
                                <XCircle className="w-4 h-4 text-red-400 inline" />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Trace History Section */}
              <div className="border border-zinc-700 rounded">
                <button
                  onClick={() => toggleSection("traces")}
                  className="w-full flex items-center justify-between p-3 hover:bg-zinc-800"
                >
                  <div className="flex items-center gap-2">
                    {expandedSections.has("traces") ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    <span className="font-medium text-white">Decision Trace History</span>
                  </div>
                  <span className="text-xs text-zinc-500">{report.traceHistory.length} traces</span>
                </button>
                {expandedSections.has("traces") && (
                  <div className="p-3 border-t border-zinc-700 space-y-2 max-h-64 overflow-y-auto">
                    {report.traceHistory.length === 0 ? (
                      <p className="text-zinc-500 text-sm text-center py-4">No traces recorded yet</p>
                    ) : (
                      report.traceHistory.map((trace, i) => (
                        <div key={i} className="bg-zinc-800 rounded p-2 text-xs">
                          <div className="flex items-center justify-between mb-1">
                            <code className="text-zinc-300">{trace.input.slice(0, 40)}...</code>
                            <SourceBadge source={trace.result.source} />
                          </div>
                          <div className="text-zinc-500">{trace.result.reason}</div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Recommendations Section */}
              {report.recommendations.length > 0 && (
                <div className="border border-yellow-500/30 rounded bg-yellow-500/5">
                  <button
                    onClick={() => toggleSection("recommendations")}
                    className="w-full flex items-center justify-between p-3 hover:bg-yellow-500/10"
                  >
                    <div className="flex items-center gap-2">
                      {expandedSections.has("recommendations") ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <AlertTriangle className="w-4 h-4 text-yellow-400" />
                      <span className="font-medium text-yellow-400">Recommendations</span>
                    </div>
                    <span className="text-xs text-yellow-400/70">{report.recommendations.length} items</span>
                  </button>
                  {expandedSections.has("recommendations") && (
                    <div className="p-3 border-t border-yellow-500/30 space-y-2">
                      {report.recommendations.map((rec, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm text-yellow-200">
                          <span className="text-yellow-400">•</span>
                          {rec}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Test Commands */}
              <div className="border border-zinc-700 rounded">
                <button
                  onClick={() => toggleSection("testCommands")}
                  className="w-full flex items-center justify-between p-3 hover:bg-zinc-800"
                >
                  <div className="flex items-center gap-2">
                    {expandedSections.has("testCommands") ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    <span className="font-medium text-white">Test Commands</span>
                  </div>
                </button>
                {expandedSections.has("testCommands") && (
                  <div className="p-3 border-t border-zinc-700 space-y-2">
                    <p className="text-xs text-zinc-500 mb-2">
                      Copy and paste these into the chat to test decision routing:
                    </p>
                    {[
                      { cmd: "hej", expected: "OS_CORE → KERNEL_TERMINAL (no LLM)" },
                      { cmd: "chciałbym zrozumieć swoje wzorce stresowe", expected: "LLM_DRIVER (therapy)" },
                      { cmd: "czy możesz podsumować mój proces?", expected: "INSIGHT_ENGINE (reflection)" },
                    ].map((test, i) => (
                      <div key={i} className="flex items-center justify-between bg-zinc-800 rounded p-2">
                        <div>
                          <code className="text-sm text-white">{test.cmd}</code>
                          <p className="text-xs text-zinc-500">{test.expected}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(test.cmd, `test-${i}`)}
                          className="text-xs"
                        >
                          {copiedItem === `test-${i}` ? (
                            <CheckCircle className="w-3 h-3 text-green-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
