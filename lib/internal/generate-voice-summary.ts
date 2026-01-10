import { STATUS_TRANSLATIONS, RECOMMENDATION_TRANSLATIONS } from "./status-descriptions"

export interface SessionSummaryData {
  sessionPhase: string
  emotionalLabel?: string
  primaryNeed?: string
  intensity?: number
  turnCount: number
  sessionDuration?: number
}

export interface DevReportData {
  status: Array<{ area: string; description?: string }>
  duplications: Array<{ rule1: string; rule2: string }>
  risks: Array<{ type: string; severity: "high" | "medium" | "low" }>
  nextAction?: string
}

export interface RoadmapItemData {
  title: string
  status: "wdrożone" | "w trakcie" | "planowane"
}

// Generate voice summary for DEV OBSERVER panel
export function generateDevVoiceSummary(
  report: DevReportData,
  roadmap: RoadmapItemData[],
  customIdea?: string,
): string {
  const parts: string[] = []

  parts.push("Rozpoczynam odczyt postępu w systemie Adaptain.")

  // 1. STATUS
  if (report.status.length > 0) {
    parts.push("Sekcja statusów:")
    report.status.forEach((item) => {
      const translated = STATUS_TRANSLATIONS[item.area] || item.area
      parts.push(`${translated}.`)
    })
  }

  // 2. DUPLICATIONS
  if (report.duplications.length > 0) {
    parts.push(`Wykryto ${report.duplications.length} potencjalnych duplikacji w systemie.`)
  }

  // 3. RISKS
  if (report.risks.length > 0) {
    const highRisks = report.risks.filter((r) => r.severity === "high").length
    const medRisks = report.risks.filter((r) => r.severity === "medium").length
    if (highRisks > 0) parts.push(`Uwaga: ${highRisks} ryzyk o wysokim priorytecie.`)
    if (medRisks > 0) parts.push(`${medRisks} ryzyk o średnim priorytecie.`)
  }

  // 4. NEXT STEP
  if (report.nextAction) {
    parts.push("Zalecany następny krok:")
    const translated = RECOMMENDATION_TRANSLATIONS[report.nextAction] || report.nextAction
    parts.push(translated)
  }

  // 5. ROADMAP
  if (roadmap.length > 0) {
    const implemented = roadmap.filter((r) => r.status === "wdrożone").length
    const inProgress = roadmap.filter((r) => r.status === "w trakcie").length
    const planned = roadmap.filter((r) => r.status === "planowane").length
    parts.push(`Roadmapa: ${implemented} wdrożonych, ${inProgress} w trakcie, ${planned} planowanych.`)
  }

  // 6. Custom idea
  if (customIdea && customIdea.trim().length > 0) {
    parts.push(`Aktualny pomysł do analizy: ${customIdea}`)
  }

  parts.push("Koniec odczytu.")

  return parts.join(" ")
}

// Generate voice summary for SESSION END
export function generateSessionEndSummary(data: SessionSummaryData): string {
  const parts: string[] = []

  parts.push("Sesja dobiegła końca.")

  // Session duration
  if (data.sessionDuration) {
    const minutes = Math.round(data.sessionDuration / 60000)
    if (minutes > 0) {
      parts.push(`Czas trwania: około ${minutes} minut.`)
    }
  }

  // Turn count
  if (data.turnCount > 0) {
    parts.push(`Wymieniliśmy ${data.turnCount} wiadomości.`)
  }

  // Emotional state
  if (data.emotionalLabel) {
    const emotionLabels: Record<string, string> = {
      sad: "smutek",
      calm: "spokój",
      angry: "złość",
      anxious: "niepokój",
      numb: "odrętwienie",
      overwhelmed: "przytłoczenie",
      hopeful: "nadzieja",
      mixed: "mieszane emocje",
    }
    const emotionPL = emotionLabels[data.emotionalLabel] || data.emotionalLabel
    parts.push(`Dominująca emocja w sesji: ${emotionPL}.`)
  }

  // Primary need
  if (data.primaryNeed) {
    const needLabels: Record<string, string> = {
      rest: "potrzeba odpoczynku",
      safety: "potrzeba bezpieczeństwa",
      clarity: "potrzeba jasności",
      support: "potrzeba wsparcia",
      belonging: "potrzeba przynależności",
      control: "potrzeba kontroli",
      meaning: "potrzeba sensu",
    }
    const needPL = needLabels[data.primaryNeed] || data.primaryNeed
    parts.push(`Główna potrzeba: ${needPL}.`)
  }

  // Intensity
  if (data.intensity !== undefined) {
    if (data.intensity <= 3) {
      parts.push("Intensywność emocjonalna była niska.")
    } else if (data.intensity <= 6) {
      parts.push("Intensywność emocjonalna była umiarkowana.")
    } else {
      parts.push("Intensywność emocjonalna była wysoka.")
    }
  }

  parts.push("Dziękuję za tę rozmowę. Możesz wrócić, kiedy będziesz gotowy.")

  return parts.join(" ")
}

// Speak text using Web Speech API
export function speakText(
  text: string,
  options?: {
    lang?: string
    rate?: number
    onEnd?: () => void
    onError?: () => void
  },
): SpeechSynthesisUtterance | null {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    return null
  }

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = options?.lang || "pl-PL"
  utterance.rate = options?.rate || 0.95

  if (options?.onEnd) {
    utterance.onend = options.onEnd
  }
  if (options?.onError) {
    utterance.onerror = options.onError
  }

  speechSynthesis.speak(utterance)
  return utterance
}

// Cancel speech
export function cancelSpeech(): void {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    speechSynthesis.cancel()
  }
}
