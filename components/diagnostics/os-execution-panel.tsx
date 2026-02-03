"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { ChevronDown, ChevronRight, CheckCircle, XCircle, AlertCircle, Copy, Play, RefreshCw } from "lucide-react"

interface OsExecutionPanelProps {
  onClose: () => void
}

export function OsExecutionPanel({ onClose }: OsExecutionPanelProps) {
  const [loading, setLoading] = useState(false)
  const [report, setReport] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    beforeState: true,
    afterState: true,
    validation: true,
    trace: false,
    recommendations: true,
  })

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }))
  }

  const runAudit = async (withTrace = false) => {
    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`/api/diagnostics/os-execution-audit?runTrace=${withTrace ? "1" : "0"}`)
      const data = await res.json()

      if (data.ok) {
        setReport(data)
      } else {
        setError(data.error || "Unknown error")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error")
    } finally {
      setLoading(false)
    }
  }

  const copyJson = () => {
    if (report) {
      navigator.clipboard.writeText(JSON.stringify(report, null, 2))
    }
  }

  const getValidationIcon = (result: string) => {
    switch (result) {
      case "success":
        return <CheckCircle className="h-5 w-5 text-green-500" />
      case "partial":
        return <AlertCircle className="h-5 w-5 text-yellow-500" />
      case "failure":
        return <XCircle className="h-5 w-5 text-red-500" />
      default:
        return null
    }
  }

  const getValidationBadge = (result: string) => {
    switch (result) {
      case "success":
        return <Badge className="bg-green-500">SUCCESS</Badge>
      case "partial":
        return <Badge className="bg-yellow-500">PARTIAL</Badge>
      case "failure":
        return <Badge variant="destructive">FAILURE</Badge>
      default:
        return <Badge variant="secondary">UNKNOWN</Badge>
    }
  }

  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <CardHeader className="flex-shrink-0 flex flex-row items-center justify-between border-b">
          <CardTitle className="text-lg font-semibold">OS Execution Audit</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => runAudit(false)} disabled={loading}>
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              <span className="ml-1">Run Audit</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => runAudit(true)} disabled={loading}>
              <Play className="h-4 w-4" />
              <span className="ml-1">Run with Trace</span>
            </Button>
            {report && (
              <Button variant="outline" size="sm" onClick={copyJson}>
                <Copy className="h-4 w-4" />
                <span className="ml-1">Copy JSON</span>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="bg-destructive/10 border border-destructive rounded-md p-3 text-destructive text-sm">
              {error}
            </div>
          )}

          {!report && !loading && !error && (
            <div className="text-center text-muted-foreground py-8">
              Click "Run Audit" to generate the OS Execution Audit report.
            </div>
          )}

          {report && (
            <>
              <div className="flex items-center gap-3 p-3 bg-muted rounded-md">
                {getValidationIcon(report.report?.validationResult)}
                <div>
                  <div className="font-medium">Validation Result</div>
                  <div className="text-sm text-muted-foreground">
                    {report.report?.validationResult === "success"
                      ? "OS is in full execution mode"
                      : report.report?.validationResult === "partial"
                        ? "OS is partially configured"
                        : "OS is not in full execution mode"}
                  </div>
                </div>
                {getValidationBadge(report.report?.validationResult)}
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="p-3 bg-muted rounded-md">
                  <div className="font-medium mb-2">Runtime State</div>
                  <div className="space-y-1 font-mono text-xs">
                    <div>OS_CORE_MODE: {report.runtimeState?.OS_CORE_MODE}</div>
                    <div>OS_ENFORCED: {String(report.runtimeState?.OS_ENFORCED)}</div>
                    <div>shouldKernelDecide: {String(report.runtimeState?.shouldKernelDecide)}</div>
                  </div>
                </div>
                <div className="p-3 bg-muted rounded-md">
                  <div className="font-medium mb-2">OS Core State</div>
                  <div className="space-y-1 font-mono text-xs">
                    <div>mode: {report.runtimeState?.OS_CORE_STATE?.mode}</div>
                    <div>enforced: {String(report.runtimeState?.OS_CORE_STATE?.enforced)}</div>
                    <div>version: {report.runtimeState?.OS_CORE_STATE?.version}</div>
                  </div>
                </div>
              </div>

              <Collapsible open={expandedSections.validation}>
                <CollapsibleTrigger
                  className="flex items-center gap-2 w-full p-2 hover:bg-muted rounded-md"
                  onClick={() => toggleSection("validation")}
                >
                  {expandedSections.validation ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                  <span className="font-medium">Validation Details</span>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-6 space-y-1">
                  {report.report?.validationDetails?.map((detail: string, i: number) => (
                    <div
                      key={i}
                      className={`text-xs font-mono p-1 rounded ${
                        detail.startsWith("[PASS]")
                          ? "text-green-600 bg-green-500/10"
                          : detail.startsWith("[FAIL]")
                            ? "text-red-600 bg-red-500/10"
                            : detail.startsWith("[PARTIAL]") || detail.startsWith("[WARN]")
                              ? "text-yellow-600 bg-yellow-500/10"
                              : "text-muted-foreground"
                      }`}
                    >
                      {detail}
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>

              {report.report?.traceSample && (
                <Collapsible open={expandedSections.trace}>
                  <CollapsibleTrigger
                    className="flex items-center gap-2 w-full p-2 hover:bg-muted rounded-md"
                    onClick={() => toggleSection("trace")}
                  >
                    {expandedSections.trace ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    <span className="font-medium">Trace Sample</span>
                    {report.report.traceSample.passed ? (
                      <Badge className="bg-green-500 ml-2">PASSED</Badge>
                    ) : (
                      <Badge variant="destructive" className="ml-2">
                        FAILED
                      </Badge>
                    )}
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-6 space-y-2 text-sm">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-muted-foreground">Input:</span>
                        <div className="font-mono text-xs bg-muted p-1 rounded">{report.report.traceSample.input}</div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Expected Trigger:</span>
                        <div className="font-mono text-xs bg-muted p-1 rounded">
                          {report.report.traceSample.expectedTrigger}
                        </div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Actual Trigger:</span>
                        <div className="font-mono text-xs bg-muted p-1 rounded">
                          {report.report.traceSample.actualTrigger}
                        </div>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Actual Output:</span>
                        <div className="font-mono text-xs bg-muted p-1 rounded">
                          {report.report.traceSample.actualOutput}
                        </div>
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )}

              <Collapsible open={expandedSections.recommendations}>
                <CollapsibleTrigger
                  className="flex items-center gap-2 w-full p-2 hover:bg-muted rounded-md"
                  onClick={() => toggleSection("recommendations")}
                >
                  {expandedSections.recommendations ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                  <span className="font-medium">Recommendations</span>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-6 space-y-1">
                  {report.report?.recommendations?.map((rec: string, i: number) => (
                    <div key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-primary">•</span>
                      {rec}
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>

              <div className="p-3 bg-primary/10 rounded-md">
                <div className="font-medium text-primary">Next Step</div>
                <div className="text-sm">{report.report?.nextStepHint}</div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
