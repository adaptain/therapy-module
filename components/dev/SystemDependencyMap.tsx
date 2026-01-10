"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, CheckCircle2, X } from "lucide-react"
import { analyzeCodebase } from "@/lib/inspector/analyzeCodebase"

interface SystemDependencyMapProps {
  isOpen: boolean
  onClose: () => void
}

export default function SystemDependencyMap({ isOpen, onClose }: SystemDependencyMapProps) {
  const [conflicts, setConflicts] = useState<any[]>([])
  const [status, setStatus] = useState("Loading...")

  useEffect(() => {
    if (!isOpen) return
    const fetchData = async () => {
      const result = await analyzeCodebase()
      setConflicts(result.conflicts || [])
      setStatus(result.conflicts.length > 0 ? "Conflicts detected" : "All clear")
    }
    fetchData()
  }, [isOpen])

  const getColor = (level: string) => {
    switch (level) {
      case "high":
        return "bg-red-600"
      case "medium":
        return "bg-yellow-500"
      case "low":
        return "bg-green-500"
      default:
        return "bg-gray-700"
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <Card className="bg-black/90 border border-white/10 backdrop-blur shadow-xl w-full max-w-4xl mx-4 max-h-[85vh] overflow-hidden">
        <CardContent className="p-6 overflow-y-auto max-h-[85vh]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">System Dependency Map</h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-sm mb-4 text-white/70">
            {status === "Loading..." && "Analyzing..."}
            {status === "All clear" && <span className="text-green-400">No system-level conflicts</span>}
            {status === "Conflicts detected" && (
              <span className="text-yellow-400">{conflicts.length} system risks found</span>
            )}
          </p>

          <div className="space-y-4">
            {conflicts.map((c, i) => (
              <div key={i} className="border border-white/10 rounded p-4 bg-white/5 text-sm text-white">
                <div className="flex items-center gap-2 mb-1">
                  {c.severity === "high" ? (
                    <AlertTriangle className="text-red-500 w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="text-yellow-400 w-4 h-4" />
                  )}
                  <strong>{c.file}</strong>
                  <Badge className={getColor(c.severity)}>{c.severity}</Badge>
                </div>
                <div className="text-white/80">{c.message}</div>
                {c.affects?.length > 0 && (
                  <div className="mt-2 text-white/60">
                    Affects:
                    <ul className="list-disc ml-4">
                      {c.affects.map((a: string, j: number) => (
                        <li key={j}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
