import type { FullSession } from "@/lib/adaptain/types"

/**
 * Export a session as a downloadable JSON file
 */
export function handleExportSession(session: FullSession): void {
  if (typeof window === "undefined") return

  const exportData = {
    id: session.id,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    durationSec: session.durationSec,
    module: session.module,
    folder: session.folder,
    tags: session.tags,
    keyInsight: session.keyInsight,
    startSignals: session.startSignals,
    endSignals: session.endSignals,
    turns: session.turns,
    interventions: session.interventions,
    report: session.report,
    exportedAt: Date.now(),
  }

  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: "application/json",
  })

  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `session-${session.id.slice(0, 8)}-${new Date(session.startedAt).toISOString().split("T")[0]}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
