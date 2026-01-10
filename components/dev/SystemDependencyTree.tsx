"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, CheckCircle, Loader2, GitBranch, X, ChevronDown, ChevronRight } from "lucide-react"
import { analyzeCodebase, type CodeConflict } from "@/lib/inspector/analyzeCodebase"

const getColor = (severity: string) => {
  switch (severity) {
    case "high":
      return "bg-red-500/90"
    case "medium":
      return "bg-amber-500/90"
    case "low":
      return "bg-green-500/90"
    default:
      return "bg-neutral-500/90"
  }
}

const getBorderColor = (severity: string) => {
  switch (severity) {
    case "high":
      return "border-red-500/50"
    case "medium":
      return "border-amber-500/50"
    case "low":
      return "border-green-500/50"
    default:
      return "border-neutral-500/50"
  }
}

// Group conflicts by category
const groupByCategory = (conflicts: CodeConflict[]) => {
  const groups: Record<string, CodeConflict[]> = {}
  conflicts.forEach((c) => {
    const cat = c.category || "other"
    if (!groups[cat]) groups[cat] = []
    groups[cat].push(c)
  })
  return groups
}

const CATEGORY_LABELS: Record<string, string> = {
  phase: "Fazy sesji",
  popup: "Popupy / UI",
  voice: "Głos / TTS",
  state: "Stan / Logika",
  other: "Inne",
}

interface Props {
  isOpen: boolean
  onClose: () => void
}

export default function SystemDependencyTree({ isOpen, onClose }: Props) {
  const [conflicts, setConflicts] = useState<CodeConflict[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(["phase", "popup", "voice", "state"]),
  )
  const [scannedFiles, setScannedFiles] = useState(0)

  useEffect(() => {
    if (!isOpen) return
    const load = async () => {
      setLoading(true)
      const result = await analyzeCodebase()
      setConflicts(result.conflicts || [])
      setScannedFiles(result.scannedFiles || 0)
      setLoading(false)
    }
    load()
  }, [isOpen])

  const toggleCategory = (cat: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev)
      if (next.has(cat)) next.delete(cat)
      else next.add(cat)
      return next
    })
  }

  if (!isOpen) return null

  const grouped = groupByCategory(conflicts)
  const highCount = conflicts.filter((c) => c.severity === "high").length
  const mediumCount = conflicts.filter((c) => c.severity === "medium").length
  const lowCount = conflicts.filter((c) => c.severity === "low").length

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <Card className="w-full max-w-4xl max-h-[85vh] overflow-hidden bg-neutral-900 border-neutral-700 text-white">
        <CardHeader className="flex flex-row items-center justify-between border-b border-neutral-700 pb-4">
          <div className="flex items-center gap-3">
            <GitBranch className="w-5 h-5 text-purple-400" />
            <CardTitle className="text-lg">Mapa zaleznosci systemu Adaptain</CardTitle>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-neutral-700 rounded transition-colors">
            <X className="w-5 h-5" />
          </button>
        </CardHeader>

        <CardContent className="p-4 overflow-y-auto max-h-[calc(85vh-80px)]">
          {loading ? (
            <div className="flex items-center justify-center gap-2 text-neutral-400 py-12">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Analizowanie struktury kodu...</span>
            </div>
          ) : (
            <>
              {/* Summary bar */}
              <div className="flex items-center gap-4 mb-6 p-3 bg-neutral-800 rounded-lg">
                <span className="text-sm text-neutral-400">Przeskanowano: {scannedFiles} plikow</span>
                <div className="flex items-center gap-4 ml-auto">
                  <span className="flex items-center gap-1.5 text-sm">
                    <span className="w-3 h-3 rounded-full bg-red-500" />
                    {highCount} wysokie
                  </span>
                  <span className="flex items-center gap-1.5 text-sm">
                    <span className="w-3 h-3 rounded-full bg-amber-500" />
                    {mediumCount} srednie
                  </span>
                  <span className="flex items-center gap-1.5 text-sm">
                    <span className="w-3 h-3 rounded-full bg-green-500" />
                    {lowCount} niskie
                  </span>
                </div>
              </div>

              {/* Grouped conflicts */}
              <div className="space-y-4">
                {Object.entries(grouped).map(([category, items]) => (
                  <div key={category} className="border border-neutral-700 rounded-lg overflow-hidden">
                    <button
                      onClick={() => toggleCategory(category)}
                      className="w-full flex items-center justify-between p-3 bg-neutral-800 hover:bg-neutral-750 transition-colors"
                    >
                      <span className="font-medium">{CATEGORY_LABELS[category] || category}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-neutral-400">{items.length} problemow</span>
                        {expandedCategories.has(category) ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </div>
                    </button>

                    {expandedCategories.has(category) && (
                      <ul className="divide-y divide-neutral-700">
                        {items.map((node, i) => (
                          <li
                            key={i}
                            className={`p-3 flex justify-between items-start gap-4 border-l-4 ${getBorderColor(node.severity || "medium")} bg-neutral-850`}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span
                                  className={`px-2 py-0.5 rounded text-xs font-medium ${getColor(node.severity || "medium")} text-white`}
                                >
                                  {node.severity?.toUpperCase() || "MEDIUM"}
                                </span>
                                <code className="text-sm text-purple-300 truncate">{node.file}</code>
                              </div>
                              <p className="text-sm text-neutral-300">{node.message}</p>
                            </div>
                            <div className="flex-shrink-0">
                              {node.severity === "high" ? (
                                <AlertTriangle className="w-5 h-5 text-red-400" />
                              ) : (
                                <CheckCircle className="w-5 h-5 text-green-400" />
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              {conflicts.length === 0 && (
                <div className="text-center py-12 text-neutral-400">
                  <CheckCircle className="w-12 h-12 mx-auto mb-3 text-green-500" />
                  <p>Brak wykrytych konfliktow w kodzie</p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
