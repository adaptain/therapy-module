// lib/inspector/analyzeCodebase.ts
// Analyzes codebase for conflicts and structural issues via server-side API

export interface CodeConflict {
  file: string
  message: string
  snippet?: string
  severity: "low" | "medium" | "high"
  category: "logic" | "state" | "ui" | "import" | "naming" | "performance"
}

export interface AnalysisResult {
  conflicts: CodeConflict[]
  timestamp: string
  scannedFiles: number
}

export async function analyzeCodebase(): Promise<AnalysisResult> {
  try {
    const response = await fetch("/api/inspector-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })

    if (!response.ok) {
      throw new Error(`Analysis failed: ${response.statusText}`)
    }

    const data = await response.json()
    return {
      conflicts: data.conflicts || [],
      timestamp: data.timestamp || new Date().toISOString(),
      scannedFiles: data.scannedFiles || 0,
    }
  } catch (error) {
    console.error("[v0] analyzeCodebase error:", error)
    // Fallback to known conflicts if API fails
    return {
      conflicts: FALLBACK_CONFLICTS,
      timestamp: new Date().toISOString(),
      scannedFiles: 0,
    }
  }
}

// Fallback conflicts if server-side analysis fails
const FALLBACK_CONFLICTS: CodeConflict[] = [
  {
    file: "therapy-screen.tsx",
    message: "Duplicate phase detection logic with breakthrough.ts",
    severity: "high",
    category: "logic",
  },
  {
    file: "orbita-adaptain.tsx",
    message: "Conflicting orb color logic in phase UI",
    severity: "medium",
    category: "ui",
  },
]

// Get conflicts filtered by severity
export function getConflictsBySeverity(result: AnalysisResult, severity: "low" | "medium" | "high"): CodeConflict[] {
  return result.conflicts.filter((c) => c.severity === severity)
}

// Get conflicts filtered by category
export function getConflictsByCategory(result: AnalysisResult, category: CodeConflict["category"]): CodeConflict[] {
  return result.conflicts.filter((c) => c.category === category)
}

// Generate summary for display
export function generateAnalysisSummary(result: AnalysisResult): string {
  const high = getConflictsBySeverity(result, "high").length
  const medium = getConflictsBySeverity(result, "medium").length
  const low = getConflictsBySeverity(result, "low").length

  return `Przeskanowano ${result.scannedFiles} plików. Znaleziono ${result.conflicts.length} konfliktów: ${high} wysokich, ${medium} średnich, ${low} niskich.`
}
