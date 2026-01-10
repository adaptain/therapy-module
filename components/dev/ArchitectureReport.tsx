"use client"

import { useState } from "react"
import { X, AlertTriangle, CheckCircle, Clock, Filter, ChevronDown, ChevronRight } from "lucide-react"
import {
  ARCHITECTURE_ISSUES,
  COMPONENT_IMPACT_MAP,
  REFACTORING_PRIORITIES,
  QUICK_WINS,
} from "@/lib/internal/architecture-analysis"

interface ArchitectureReportProps {
  onClose: () => void
}

export default function ArchitectureReport({ onClose }: ArchitectureReportProps) {
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [expandedIssues, setExpandedIssues] = useState<Set<string>>(new Set())

  const filteredIssues = ARCHITECTURE_ISSUES.filter((issue) => {
    if (selectedSeverity !== "all" && issue.severity !== selectedSeverity) return false
    if (selectedCategory !== "all" && issue.category !== selectedCategory) return false
    return true
  })

  const toggleIssue = (id: string) => {
    setExpandedIssues((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "text-red-500 bg-red-500/10 border-red-500/20"
      case "high":
        return "text-orange-500 bg-orange-500/10 border-orange-500/20"
      case "medium":
        return "text-yellow-500 bg-yellow-500/10 border-yellow-500/20"
      default:
        return "text-blue-500 bg-blue-500/10 border-blue-500/20"
    }
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "duplication":
        return "🔄"
      case "cross_dependency":
        return "🔗"
      case "collision":
        return "⚠️"
      case "growth_risk":
        return "📈"
      default:
        return "🔍"
    }
  }

  const criticalCount = ARCHITECTURE_ISSUES.filter((i) => i.severity === "critical").length
  const highCount = ARCHITECTURE_ISSUES.filter((i) => i.severity === "high").length
  const mediumCount = ARCHITECTURE_ISSUES.filter((i) => i.severity === "medium").length

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[120] flex items-center justify-center p-4">
      <div className="bg-background border border-border rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border bg-gradient-to-r from-purple-500/5 to-blue-500/5">
          <div>
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
              🏗️ Adaptain Architecture Report
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Analiza konfliktów, duplikacji i ryzyk w strukturze systemu
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-lg transition-colors" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-4 gap-4 p-6 border-b border-border bg-muted/30">
          <div className="text-center">
            <div className="text-3xl font-bold text-red-500">{criticalCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wide">Critical</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-orange-500">{highCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wide">High</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-yellow-500">{mediumCount}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wide">Medium</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-green-500">{QUICK_WINS.length}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-wide">Quick Wins</div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4 p-4 border-b border-border bg-background">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={selectedSeverity}
            onChange={(e) => setSelectedSeverity(e.target.value)}
            className="px-3 py-1.5 text-sm bg-muted border border-border rounded-lg"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 text-sm bg-muted border border-border rounded-lg"
          >
            <option value="all">All Categories</option>
            <option value="duplication">Duplication</option>
            <option value="cross_dependency">Cross Dependency</option>
            <option value="collision">Collision</option>
            <option value="growth_risk">Growth Risk</option>
          </select>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Issues List */}
            <section>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                Architecture Issues ({filteredIssues.length})
              </h3>
              <div className="space-y-3">
                {filteredIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className={`border rounded-lg overflow-hidden ${getSeverityColor(issue.severity)}`}
                  >
                    <button
                      onClick={() => toggleIssue(issue.id)}
                      className="w-full p-4 flex items-start gap-3 hover:bg-muted/30 transition-colors text-left"
                    >
                      {expandedIssues.has(issue.id) ? (
                        <ChevronDown className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-mono">{issue.id}</span>
                          <span className="text-lg">{getCategoryIcon(issue.category)}</span>
                          <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-current/10">
                            {issue.severity}
                          </span>
                        </div>
                        <div className="font-semibold text-foreground">{issue.component}</div>
                        <p className="text-sm text-foreground/80 mt-1">{issue.description}</p>
                      </div>
                    </button>

                    {expandedIssues.has(issue.id) && (
                      <div className="px-4 pb-4 space-y-3 bg-background/50">
                        <div>
                          <div className="text-xs font-semibold text-foreground/60 uppercase mb-1">Affects:</div>
                          <div className="flex flex-wrap gap-1">
                            {issue.affects.map((affected, i) => (
                              <span key={i} className="text-xs px-2 py-0.5 bg-muted border border-border rounded">
                                {affected}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                          <div>
                            <span className="text-foreground/60">Recommendation: </span>
                            <span className="font-semibold">
                              {issue.recommendation.replace(/_/g, " ").toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <span className="text-foreground/60">Effort: </span>
                            <span className="font-semibold uppercase">{issue.effort}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Quick Wins */}
            <section>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                Quick Wins (małe wysiłki, duży zysk)
              </h3>
              <div className="space-y-2">
                {QUICK_WINS.map((win, i) => (
                  <div key={i} className="p-4 bg-green-500/5 border border-green-500/20 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono text-green-600 dark:text-green-400">{win.issue}</span>
                      <span className="text-xs px-2 py-0.5 bg-green-500/10 text-green-600 dark:text-green-400 rounded">
                        {win.effort}
                      </span>
                    </div>
                    <div className="text-sm font-medium mb-1">{win.action}</div>
                    <div className="text-xs text-muted-foreground">Impact: {win.impact}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Impact Map */}
            <section>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">🗺️ Component Impact Map</h3>
              <div className="space-y-2">
                {COMPONENT_IMPACT_MAP.map((comp, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-lg border ${
                      comp.riskLevel === "very_high"
                        ? "bg-red-500/5 border-red-500/20"
                        : comp.riskLevel === "high"
                          ? "bg-orange-500/5 border-orange-500/20"
                          : "bg-blue-500/5 border-blue-500/20"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-sm">{comp.component}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2 py-0.5 bg-current/10 rounded uppercase">
                          {comp.riskLevel.replace("_", " ")}
                        </span>
                        <span className="text-xs text-muted-foreground">Radius: {comp.changeImpactRadius}</span>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Dependencies: {comp.directDependencies.length} direct, {comp.reverseDependencies.length} reverse
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Refactoring Priorities */}
            <section>
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-purple-500" />
                Refactoring Priorities
              </h3>
              <div className="space-y-3">
                {REFACTORING_PRIORITIES.map((priority, i) => (
                  <div key={i} className="p-4 bg-purple-500/5 border border-purple-500/20 rounded-lg">
                    <div className="flex items-start gap-3 mb-2">
                      <div className="w-8 h-8 bg-purple-500 text-white rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0">
                        {priority.priority}
                      </div>
                      <div className="flex-1">
                        <div className="font-semibold mb-1">{priority.title}</div>
                        <div className="text-sm text-foreground/80 mb-2">{priority.description}</div>
                        <div className="text-xs text-muted-foreground mb-2">
                          Issues: {priority.issueIds.join(", ")} • Effort: {priority.estimatedEffort}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <div className="font-semibold text-green-600 dark:text-green-400 mb-1">Benefits:</div>
                            <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                              {priority.benefits.slice(0, 2).map((benefit, j) => (
                                <li key={j}>{benefit}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <div className="font-semibold text-red-600 dark:text-red-400 mb-1">Risks:</div>
                            <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                              {priority.risks.map((risk, j) => (
                                <li key={j}>{risk}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
