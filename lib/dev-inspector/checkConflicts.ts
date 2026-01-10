// =============================
// Code Conflict Detection
// =============================

export interface CodeAlert {
  type: "conflict" | "duplicate" | "suggestion" | "warning"
  severity: "high" | "medium" | "low"
  file: string
  line?: number
  message: string
  messagePL: string
  recommendation?: string
  recommendationPL?: string
}

export interface ConflictPattern {
  id: string
  name: string
  namePL: string
  pattern: RegExp
  conflictsWith?: RegExp
  type: CodeAlert["type"]
  severity: CodeAlert["severity"]
  message: string
  messagePL: string
  recommendation: string
  recommendationPL: string
}

// Known conflict patterns in Adaptain codebase
const CONFLICT_PATTERNS: ConflictPattern[] = [
  {
    id: "phase-override",
    name: "Phase Override Conflict",
    namePL: "Konflikt nadpisania fazy",
    pattern: /phase\s*===?\s*["']closing["']/,
    conflictsWith: /setCurrentPhase$$["']breakthrough["']$$|setImmersivePhase$$["']breakthrough["']$$/,
    type: "conflict",
    severity: "high",
    message: "Potential phase override conflict (closing vs breakthrough)",
    messagePL: "Potencjalny konflikt nadpisania fazy (closing vs breakthrough)",
    recommendation: "Use shared phase guard to prevent overlap.",
    recommendationPL: "Użyj współdzielonego strażnika fazy, aby zapobiec nakładaniu się.",
  },
  {
    id: "duplicate-popup",
    name: "Duplicate Popup Instances",
    namePL: "Zduplikowane instancje popup",
    pattern: /<BreakthroughPopup/g,
    type: "duplicate",
    severity: "medium",
    message: "Multiple BreakthroughPopup instances may cause render collisions.",
    messagePL: "Wiele instancji BreakthroughPopup może powodować kolizje renderowania.",
    recommendation: "Refactor popup logic into a singleton control.",
    recommendationPL: "Przenieś logikę popup do kontrolera singleton.",
  },
  {
    id: "voice-overlap",
    name: "Voice Playback Overlap",
    namePL: "Nakładanie się odtwarzania głosu",
    pattern: /speakWithFennek|playAudio|speak\(/,
    type: "warning",
    severity: "medium",
    message: "Multiple voice playback calls may overlap without proper guards.",
    messagePL: "Wiele wywołań odtwarzania głosu może się nakładać bez odpowiednich zabezpieczeń.",
    recommendation: "Add isSpeaking check before initiating voice playback.",
    recommendationPL: "Dodaj sprawdzenie isSpeaking przed rozpoczęciem odtwarzania głosu.",
  },
  {
    id: "missing-abort",
    name: "Missing Abort Controller",
    namePL: "Brak Abort Controller",
    pattern: /fetch$$[^)]+$$(?!.*AbortController)/,
    type: "suggestion",
    severity: "low",
    message: "Fetch call without AbortController may cause memory leaks.",
    messagePL: "Wywołanie fetch bez AbortController może powodować wycieki pamięci.",
    recommendation: "Add AbortController for cancellable requests.",
    recommendationPL: "Dodaj AbortController dla żądań, które można anulować.",
  },
  {
    id: "hardcoded-strings",
    name: "Hardcoded UI Strings",
    namePL: "Zakodowane na stałe teksty UI",
    pattern: /["'](Zakończ sesję|Kontynuuj|Wróć)["']/,
    type: "suggestion",
    severity: "low",
    message: "Hardcoded UI strings should be moved to constants for i18n.",
    messagePL: "Zakodowane na stałe teksty UI powinny być przeniesione do stałych dla i18n.",
    recommendation: "Create a UI_STRINGS constant object.",
    recommendationPL: "Utwórz obiekt stałej UI_STRINGS.",
  },
]

export function checkForConflicts(codeMap: Record<string, string>): CodeAlert[] {
  const alerts: CodeAlert[] = []

  Object.entries(codeMap).forEach(([file, content]) => {
    for (const pattern of CONFLICT_PATTERNS) {
      const matches = content.match(pattern.pattern)
      if (matches) {
        // Check for conflict pattern if defined
        if (pattern.conflictsWith) {
          const conflictMatch = content.match(pattern.conflictsWith)
          if (conflictMatch) {
            alerts.push({
              type: pattern.type,
              severity: pattern.severity,
              file,
              message: pattern.message,
              messagePL: pattern.messagePL,
              recommendation: pattern.recommendation,
              recommendationPL: pattern.recommendationPL,
            })
          }
        } else if (pattern.id === "duplicate-popup") {
          // Check for multiple instances
          const instanceCount = (content.match(/<BreakthroughPopup/g) || []).length
          if (instanceCount > 1) {
            alerts.push({
              type: pattern.type,
              severity: pattern.severity,
              file,
              message: pattern.message,
              messagePL: pattern.messagePL,
              recommendation: pattern.recommendation,
              recommendationPL: pattern.recommendationPL,
            })
          }
        } else {
          // Single pattern match
          alerts.push({
            type: pattern.type,
            severity: pattern.severity,
            file,
            message: pattern.message,
            messagePL: pattern.messagePL,
            recommendation: pattern.recommendation,
            recommendationPL: pattern.recommendationPL,
          })
        }
      }
    }
  })

  return alerts
}

export function getKnownPatterns(): ConflictPattern[] {
  return CONFLICT_PATTERNS
}

export function addCustomPattern(pattern: ConflictPattern): void {
  CONFLICT_PATTERNS.push(pattern)
}
