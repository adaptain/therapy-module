import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export interface CodeConflict {
  file: string
  message: string
  snippet?: string
  severity: "high" | "medium" | "low"
  category: "logic" | "ui" | "state" | "performance"
}

export interface AnalysisResult {
  conflicts: CodeConflict[]
  scannedFiles: number
  timestamp: string
}

// Pattern definitions for conflict detection
const CONFLICT_PATTERNS = [
  {
    patterns: ["detectBreakthrough", "phase"],
    message: "Duplicate phase detection logic with breakthrough.ts",
    severity: "high" as const,
    category: "logic" as const,
  },
  {
    patterns: ["orbColor", "setColor"],
    message: "Conflicting orb color logic in phase UI",
    severity: "medium" as const,
    category: "ui" as const,
  },
  {
    patterns: ["setImmersivePhase", "setSessionPhase"],
    message: "Multiple phase state setters - potential race condition",
    severity: "high" as const,
    category: "state" as const,
  },
  {
    patterns: ["showBreakthroughPopup", "setShowBreakthroughPopup"],
    message: "Popup state may conflict with phase transitions",
    severity: "medium" as const,
    category: "ui" as const,
  },
  {
    patterns: ["speakWithFennek", "isFennekSpeaking"],
    message: "Voice playback state not properly synchronized",
    severity: "medium" as const,
    category: "state" as const,
  },
  {
    patterns: ["abortControllerRef", "abort()"],
    message: "AbortController may not be properly cleaned up",
    severity: "low" as const,
    category: "performance" as const,
  },
  {
    patterns: ["phaseTransitioning", "setPhaseTransitioning"],
    message: "Phase transition lock may cause deadlock",
    severity: "high" as const,
    category: "logic" as const,
  },
]

function scanDirectory(dirPath: string, baseDir: string): string[] {
  const files: string[] = []

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name)

      if (entry.isDirectory()) {
        // Skip node_modules and hidden directories
        if (entry.name !== "node_modules" && !entry.name.startsWith(".")) {
          files.push(...scanDirectory(fullPath, baseDir))
        }
      } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))) {
        files.push(fullPath)
      }
    }
  } catch {
    // Directory doesn't exist or can't be read
  }

  return files
}

function extractSnippet(content: string, pattern: string, lines = 5): string {
  const contentLines = content.split("\n")
  const index = contentLines.findIndex((line) => line.includes(pattern))

  if (index === -1) return ""

  const start = Math.max(0, index - 2)
  const end = Math.min(contentLines.length, index + lines)

  return contentLines.slice(start, end).join("\n")
}

export async function POST() {
  try {
    const projectRoot = process.cwd()
    const foldersToScan = ["app", "components", "lib"]
    const conflicts: CodeConflict[] = []
    let scannedFiles = 0

    for (const folder of foldersToScan) {
      const folderPath = path.join(projectRoot, folder)
      const files = scanDirectory(folderPath, projectRoot)

      for (const filePath of files) {
        try {
          const content = fs.readFileSync(filePath, "utf-8")
          scannedFiles++

          const relativePath = path.relative(projectRoot, filePath)

          for (const conflictDef of CONFLICT_PATTERNS) {
            const allPatternsMatch = conflictDef.patterns.every((p) => content.includes(p))

            if (allPatternsMatch) {
              conflicts.push({
                file: relativePath,
                message: conflictDef.message,
                snippet: extractSnippet(content, conflictDef.patterns[0]),
                severity: conflictDef.severity,
                category: conflictDef.category,
              })
            }
          }
        } catch {
          // File can't be read
        }
      }
    }

    // Deduplicate conflicts by file+message
    const uniqueConflicts = conflicts.filter(
      (conflict, index, self) =>
        index === self.findIndex((c) => c.file === conflict.file && c.message === conflict.message),
    )

    const result: AnalysisResult = {
      conflicts: uniqueConflicts,
      scannedFiles,
      timestamp: new Date().toISOString(),
    }

    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      { error: "Analysis failed", message: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    )
  }
}
