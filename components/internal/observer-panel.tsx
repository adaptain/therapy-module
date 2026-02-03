"use client"

import type React from "react"
import { useState, useRef } from "react"
import {
  X,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  ArrowRight,
  Layers,
  ChevronDown,
  ChevronRight,
  Map,
  Sparkles,
  Undo2,
  Volume2,
  ImageIcon,
  Minimize2,
  Maximize2,
  VolumeX,
  Play,
} from "lucide-react"
import type { DevReport } from "@/lib/internal/dev-observer"
import { generateImprovementSuggestion, analyzeScreenshotForErrors } from "@/lib/internal/observer-context"
import {
  STATUS_TRANSLATIONS,
  RECOMMENDATION_TRANSLATIONS,
  SEVERITY_TRANSLATIONS,
  RISK_TYPE_TRANSLATIONS,
} from "@/lib/internal/status-descriptions"
import { undoLastChange } from "@/lib/internal/undo-log"
import {
  generateDevVoiceSummary,
  type DevReportData,
  type RoadmapItemData,
} from "@/lib/internal/generate-voice-summary"
import { speakWithFennek, stopFennekSpeech } from "@/lib/tts/elevenlabs"
import { FullAuditPanel } from "@/components/diagnostics/full-audit-panel"
import { ErrorBoundary } from "@/components/internal/ErrorBoundary"

const safeArray = <T,>(x: T[] | undefined | null): T[] => (Array.isArray(x) ? x : [])
const safeLen = (x: unknown[] | undefined | null): number => (Array.isArray(x) ? x.length : 0)

interface RoadmapItem {
  id: string
  nazwa: string
  status: "wdrożone" | "planowane" | "w trakcie"
  opis: string
  cel: string
  zaleznosci: string[]
  summary: string
}

const ROADMAP: RoadmapItem[] = [
  {
    id: "session-phase-awareness",
    nazwa: "Świadomość etapu sesji",
    status: "wdrożone",
    opis: "AI zna początek, środek i koniec rozmowy — mówi o tym użytkownikowi.",
    cel: "Ułatwia użytkownikowi orientację w procesie.",
    zaleznosci: ["session_phase", "session_flow"],
    summary: "Funkcja pozwala AI rozpoznać etap sesji: wprowadzenie, pogłębienie lub zamknięcie.",
  },
  {
    id: "session-goal",
    nazwa: "Cel sesji (Session Goal)",
    status: "wdrożone",
    opis: "Każda sesja ma swój typ: autorefleksja, decyzja, emocje itp.",
    cel: "Dostosowuje ton, głębokość i pytania AI.",
    zaleznosci: ["session_meta"],
    summary: "Każda sesja ma typ: refleksja, emocje, decyzja – wpływa to na styl i głębokość prowadzenia.",
  },
  {
    id: "observer-insights-ui",
    nazwa: "Observer Suggestion Inspector",
    status: "w trakcie",
    opis: "Pozwala kliknąć sugestię i zobaczyć, z jakiej reguły / promptu się wywodzi.",
    cel: "Zwiększa przejrzystość logiki Adaptain – developer widzi źródło reguł.",
    zaleznosci: ["dev-observer.ts", "observer_context"],
    summary: "System sugeruje, co można uprościć lub rozwinąć – np. nadmiar promptów, brakujące przejścia.",
  },
  {
    id: "adaptain-purpose",
    nazwa: "Świadomość misji Adaptain",
    status: "planowane",
    opis: "System ma rozumieć misję Adaptain i oceniać, czy każda sekcja wspiera ten cel.",
    cel: "Wyrównuje system z jego przeznaczeniem i głębią terapeutyczną.",
    zaleznosci: ["session_goal", "observer_context"],
    summary: "System analizuje, czy nowe funkcje wspierają misję Adaptain – transformację, łagodność, głębię.",
  },
  {
    id: "auto-voice-submit",
    nazwa: "Auto Voice Submission",
    status: "planowane",
    opis: "Po wykryciu ciszy po wypowiedzi głosowej, wiadomość jest automatycznie wysyłana.",
    cel: "Ułatwia płynność sesji głosowej bez konieczności ręcznego klikania mikrofonu.",
    zaleznosci: ["voice-input", "emotion-detection", "tone_governor"],
    summary: "Automatyczne wysyłanie wiadomości po wykryciu ciszy – zwiększa naturalność interakcji głosowych.",
  },
]

interface ObserverPanelProps {
  report: DevReport
  onClose: () => void
}

export function ObserverPanel({ report, onClose }: ObserverPanelProps) {
  const [copied, setCopied] = useState(false)
  const [roadmapOpen, setRoadmapOpen] = useState(false)
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set())
  const [selectedFeatureIndex, setSelectedFeatureIndex] = useState<number | null>(null)
  const [improvementSuggestion, setImprovementSuggestion] = useState<string | null>(null)
  const [isMinimized, setIsMinimized] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isSpeakingRoadmapItem, setIsSpeakingRoadmapItem] = useState<number | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [screenshotAnalysis, setScreenshotAnalysis] = useState<string | null>(null)
  const [isAnalyzingScreenshot, setIsAnalyzingScreenshot] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showFullAudit, setShowFullAudit] = useState(false)
  const [isDragging, setIsDragging] = useState(false) // Declare the isDragging variable

  const copyToClipboard = () => {
    const text = JSON.stringify(report, null, 2)
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const toggleItem = (index: number) => {
    const newSet = new Set(expandedItems)
    if (newSet.has(index)) {
      newSet.delete(index)
    } else {
      newSet.add(index)
    }
    setExpandedItems(newSet)
  }

  const handleFeatureClick = (index: number) => {
    if (selectedFeatureIndex === index) {
      setSelectedFeatureIndex(null)
      setImprovementSuggestion(null)
    } else {
      setSelectedFeatureIndex(index)
      const suggestion = generateImprovementSuggestion(ROADMAP[index].id)
      setImprovementSuggestion(suggestion)
    }
  }

  const handleUndo = async () => {
    const result = undoLastChange()
    if (result.success) {
      alert(`Cofnięto: ${result.description}`)
    } else {
      alert("Brak zmian do cofnięcia")
    }
  }

  const handleSpeakSummary = async () => {
    if (isSpeaking) {
      stopFennekSpeech()
      setIsSpeaking(false)
      return
    }

    setIsSpeaking(true)
    try {
      const reportData: DevReportData = {
        status: report?.status ?? "ok",
        summary: report?.summary ?? "",
        recommendations: safeArray(report?.recommendations),
        risks: safeArray(report?.risks).map((r) => ({
          type: r.type,
          severity: r.severity,
          description: r.description,
        })),
      }
      const summary = generateDevVoiceSummary(reportData)
      await speakWithFennek(summary, "pl")
    } finally {
      setIsSpeaking(false)
    }
  }

  const handleSpeakRoadmapItem = async (item: RoadmapItemData, index: number) => {
    if (isSpeakingRoadmapItem === index) {
      stopFennekSpeech()
      setIsSpeakingRoadmapItem(null)
      return
    }

    setIsSpeakingRoadmapItem(index)
    try {
      const summary = generateDevVoiceSummary(undefined, item)
      await speakWithFennek(summary, "pl")
    } finally {
      setIsSpeakingRoadmapItem(null)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(true)
    setIsDragging(true) // Update isDragging state
  }

  const handleDragLeave = () => {
    setDragActive(false)
    setIsDragging(false) // Update isDragging state
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    setIsDragging(false) // Update isDragging state
    const files = e.dataTransfer.files
    if (files.length > 0 && files[0].type.startsWith("image/")) {
      await analyzeImage(files[0])
    }
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      await analyzeImage(files[0])
    }
  }

  const analyzeImage = async (file: File) => {
    setIsAnalyzingScreenshot(true)
    setScreenshotAnalysis(null)
    try {
      const reader = new FileReader()
      reader.onload = async () => {
        const base64 = reader.result as string
        const analysis = await analyzeScreenshotForErrors(base64)
        setScreenshotAnalysis(analysis)
      }
      reader.readAsDataURL(file)
    } finally {
      setIsAnalyzingScreenshot(false)
    }
  }

  const getStatusIcon = () => {
    const statusValue = typeof report?.status === "string" ? report.status : "ok"
    switch (statusValue) {
      case "ok":
        return <CheckCircle className="w-5 h-5 text-emerald-400" />
      case "warning":
        return <AlertTriangle className="w-5 h-5 text-amber-400" />
      case "critical":
        return <AlertCircle className="w-5 h-5 text-red-400" />
      default:
        return <CheckCircle className="w-5 h-5 text-emerald-400" />
    }
  }

  const getStatusColor = () => {
    const statusValue = typeof report?.status === "string" ? report.status : "ok"
    switch (statusValue) {
      case "ok":
        return "border-emerald-500/30 bg-emerald-500/10"
      case "warning":
        return "border-amber-500/30 bg-amber-500/10"
      case "critical":
        return "border-red-500/30 bg-red-500/10"
      default:
        return "border-emerald-500/30 bg-emerald-500/10"
    }
  }

  if (showFullAudit) {
    return (
      <ErrorBoundary label="FullAuditPanel">
        <FullAuditPanel onClose={() => setShowFullAudit(false)} />
      </ErrorBoundary>
    )
  }

  if (isMinimized) {
    return (
      <div
        className="fixed bottom-4 right-4 z-[100] flex items-center gap-2 p-3 rounded-xl border border-emerald-500/30 bg-neutral-900/95 backdrop-blur-xl shadow-2xl cursor-pointer hover:bg-neutral-800/95 transition-colors"
        onClick={() => setIsMinimized(false)}
      >
        <Layers className="w-4 h-4 text-emerald-400" />
        <span className="text-sm text-emerald-300">DEV OBSERVER</span>
        <Maximize2 className="w-4 h-4 text-neutral-400" />
      </div>
    )
  }

  return (
    <div
      className={`fixed inset-y-4 right-4 z-[100] w-[420px] rounded-2xl border ${getStatusColor()} bg-neutral-900/95 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col ${dragActive ? "ring-2 ring-emerald-400" : ""}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-neutral-700/50">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/20">
            <Layers className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-emerald-100">DEV OBSERVER</h2>
            <p className="text-xs text-neutral-400">Internal diagnostic panel</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFullAudit(true)}
            className="p-2 hover:bg-emerald-500/20 rounded-lg transition-colors text-emerald-400 hover:text-emerald-300"
            title="Full OS Layers Audit"
          >
            <Play className="w-4 h-4" />
          </button>
          <button
            onClick={handleSpeakSummary}
            className={`p-2 hover:bg-neutral-800 rounded-lg transition-colors ${isSpeaking ? "text-emerald-400" : "text-neutral-400 hover:text-neutral-200"}`}
            title={isSpeaking ? "Zatrzymaj" : "Przeczytaj podsumowanie"}
          >
            {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 hover:bg-neutral-800 rounded-lg transition-colors text-neutral-400 hover:text-neutral-200"
            title="Prześlij screenshot"
          >
            <ImageIcon className="w-4 h-4" />
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
          <button
            onClick={handleUndo}
            className="p-2 hover:bg-neutral-800 rounded-lg transition-colors text-neutral-400 hover:text-neutral-200"
            title="Cofnij ostatnią zmianę"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsMinimized(true)}
            className="p-2 hover:bg-neutral-800 rounded-lg transition-colors text-neutral-400 hover:text-neutral-200"
            title="Minimalizuj"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-2 hover:bg-neutral-800 rounded-lg transition-colors text-neutral-400 hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 space-y-6 overflow-y-auto flex-1">
        {/* STATUS - Use centralized translations */}
        {safeLen(report?.status) > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              1. STATUS
            </h3>
            <div className="space-y-2">
              {safeArray(report?.status).map((item, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-lg bg-neutral-900/50 border border-neutral-800"
                >
                  <div
                    className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${
                      item.status === "solid"
                        ? "bg-green-500"
                        : item.status === "partial"
                          ? "bg-yellow-500"
                          : "bg-red-500"
                    }`}
                  />
                  <div className="flex-1">
                    <div className="text-sm font-medium text-neutral-200">{item.area}</div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {STATUS_TRANSLATIONS[item.area] || item.description_PL || item.description}
                    </div>
                  </div>
                  <button
                    onClick={() => handleSpeakRoadmapItem({ title: item.area, status: item.status }, i)}
                    className="flex-shrink-0 p-1.5 rounded-md hover:bg-neutral-800 transition-colors text-neutral-500 hover:text-amber-400"
                    title="Odtwórz głosowo"
                  >
                    {isSpeakingRoadmapItem === i ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {safeLen(report?.status) === 0 && (
          <section>
            <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              1. STATUS
            </h3>
            <div className="text-xs text-neutral-500 italic p-3 rounded-lg bg-neutral-900/50 border border-neutral-800">
              No status data loaded yet.
            </div>
          </section>
        )}

        {/* DUPLICATIONS - Use centralized translations */}
        {safeLen(report?.duplications) > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              2. DUPLIKACJE
            </h3>
            <div className="space-y-3">
              {safeArray(report?.duplications).map((item, i) => (
                <div key={i} className="p-3 rounded-lg bg-neutral-900/50 border border-neutral-800">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-sm font-medium text-neutral-200">{item.rule}</div>
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        item.recommendation === "KEEP"
                          ? "bg-green-500/20 text-green-400"
                          : item.recommendation === "MERGE"
                            ? "bg-yellow-500/20 text-yellow-400"
                            : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {RECOMMENDATION_TRANSLATIONS[item.recommendation] || item.recommendation}
                    </span>
                  </div>
                  <div className="text-xs text-neutral-500 mb-2">
                    {safeArray(item.locations).map((loc, j) => (
                      <div key={j} className="flex items-center gap-1">
                        <ArrowRight className="w-3 h-3 text-neutral-600" />
                        <code className="text-amber-400/70">{loc}</code>
                      </div>
                    ))}
                  </div>
                  <div className="text-xs text-neutral-400 italic">{item.details}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* RISKS - Use centralized translations */}
        {safeLen(report?.risks) > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              3. RYZYKA
            </h3>
            <div className="space-y-2">
              {safeArray(report?.risks).map((item, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-lg bg-neutral-900/50 border border-neutral-800"
                >
                  <div
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${
                      item.severity === "high"
                        ? "bg-red-500/20 text-red-400"
                        : item.severity === "medium"
                          ? "bg-yellow-500/20 text-yellow-400"
                          : "bg-neutral-500/20 text-neutral-400"
                    }`}
                  >
                    {SEVERITY_TRANSLATIONS[item.severity] || item.severity.toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-neutral-500 mb-0.5">
                      {RISK_TYPE_TRANSLATIONS[item.type] || item.type.replace(/_/g, " ")}
                    </div>
                    <div className="text-sm text-neutral-300">{item.description}</div>
                  </div>
                  <button
                    onClick={() => handleSpeakRoadmapItem({ title: item.type, status: item.severity }, i)}
                    className="flex-shrink-0 p-1.5 rounded-md hover:bg-neutral-800 transition-colors text-neutral-500 hover:text-amber-400"
                    title="Odtwórz głosowo"
                  >
                    {isSpeakingRoadmapItem === i ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* NEXT ACTION - Polish labels */}
        {report.nextAction && (
          <section className="pt-4 border-t border-neutral-800">
            <h3 className="text-sm font-semibold text-amber-300 mb-2">4. NASTĘPNY KROK</h3>
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <p className="text-sm text-amber-200">{report.nextAction}</p>
            </div>
          </section>
        )}

        {/* Screenshot Analysis Section */}
        <section className="pt-4 border-t border-neutral-800">
          <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
            <ImageIcon className="w-4 h-4" />
            ANALIZA ZRZUTU EKRANU
          </h3>
          <p className="text-xs text-neutral-500 mb-3">
            Prześlij zrzut ekranu z błędem wizualnym, aby uzyskać sugestie naprawy.
          </p>
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`
              border-2 border-dashed rounded-lg p-4 transition-all duration-200
              ${isDragging ? "border-amber-400 bg-amber-500/10" : "border-neutral-700 hover:border-amber-500/40"}
            `}
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <ImageIcon className={`w-8 h-8 ${isDragging ? "text-amber-400" : "text-neutral-500"}`} />
              <p className="text-sm text-neutral-400">
                {isDragging ? "Upuść zrzut ekranu tutaj..." : "Przeciągnij i upuść zrzut ekranu tutaj"}
              </p>
              <span className="text-xs text-neutral-600">lub</span>
              <label className="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 hover:border-amber-500/50 cursor-pointer transition-colors">
                <span className="text-sm text-neutral-300">
                  {isAnalyzingScreenshot ? "Analizuję..." : "Wybierz plik"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={isAnalyzingScreenshot}
                />
              </label>
            </div>
          </div>

          {screenshotAnalysis && (
            <div className="mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <pre className="text-sm text-amber-200 whitespace-pre-wrap font-sans">{screenshotAnalysis}</pre>
              <button
                onClick={() => setScreenshotAnalysis(null)}
                className="mt-2 text-[10px] text-amber-400/60 hover:text-amber-400"
              >
                Zamknij
              </button>
            </div>
          )}
        </section>

        {/* ROADMAP - Polish labels */}
        <section className="pt-4 border-t border-neutral-800">
          <button
            onClick={() => setRoadmapOpen(!roadmapOpen)}
            className="w-full flex items-center justify-between text-sm font-semibold text-amber-300 mb-3 hover:text-amber-200 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Map className="w-4 h-4" />
              ROADMAPA ROZWOJU
            </span>
            {roadmapOpen ? (
              <ChevronDown className="w-4 h-4 text-neutral-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-neutral-500" />
            )}
          </button>

          {roadmapOpen && (
            <div className="space-y-2">
              {safeArray(ROADMAP).map((item, index) => (
                <div key={index} className="rounded-lg bg-neutral-900/50 border border-neutral-800 overflow-hidden">
                  <button
                    onClick={() => toggleItem(index)}
                    className="w-full flex items-center justify-between p-3 hover:bg-neutral-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {expandedItems.has(index) ? (
                        <ChevronDown className="w-4 h-4 text-neutral-500" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-neutral-500" />
                      )}
                      <span className="text-sm font-medium text-neutral-200">{item.nazwa}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSpeakRoadmapItem({ title: item.nazwa, status: item.status }, index)
                        }}
                        className="p-1 rounded hover:bg-neutral-700 transition-colors text-neutral-500 hover:text-amber-400"
                        title="Odtwórz głosowo"
                      >
                        {isSpeakingRoadmapItem === index ? (
                          <VolumeX className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                      <span className={`text-xs px-2 py-0.5 rounded ${getStatusBadge(item.status)}`}>
                        {item.status}
                      </span>
                    </div>
                  </button>

                  {expandedItems.has(index) && (
                    <div className="px-3 pb-3 pt-1 ml-7 space-y-2 border-t border-neutral-800/50">
                      <p className="text-xs text-neutral-400">{item.opis}</p>
                      <div className="flex items-start gap-2">
                        <span className="text-[10px] text-amber-400/60 font-medium mt-0.5">CEL:</span>
                        <span className="text-xs text-neutral-300">{item.cel}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="text-[10px] text-amber-400/60 font-medium mt-0.5">ZALEŻNOŚCI:</span>
                        <div className="flex flex-wrap gap-1">
                          {safeArray(item.zaleznosci).map((dep, j) => (
                            <code
                              key={j}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-amber-400/70"
                            >
                              {dep}
                            </code>
                          ))}
                        </div>
                      </div>
                      {(item.status === "planowane" || item.status === "w trakcie") && (
                        <button
                          onClick={() => handleFeatureClick(index)}
                          className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-400/80 hover:text-amber-300 transition-colors"
                        >
                          <Sparkles className="w-3 h-3" />
                          Zaproponuj rozwinięcie
                        </button>
                      )}
                      {item.summary && <p className="text-xs text-neutral-400 italic mt-2">{item.summary}</p>}
                      {selectedFeatureIndex === index && improvementSuggestion && (
                        <div className="mt-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                          <p className="text-xs text-amber-200">{improvementSuggestion}</p>
                          <button
                            onClick={() => setSelectedFeatureIndex(null)}
                            className="mt-1 text-[10px] text-amber-400/60 hover:text-amber-400"
                          >
                            Zamknij
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function getStatusBadge(status: RoadmapItem["status"]) {
  switch (status) {
    case "wdrożone":
      return "bg-green-500/20 text-green-400"
    case "w trakcie":
      return "bg-yellow-500/20 text-yellow-400"
    case "planowane":
      return "bg-neutral-500/20 text-neutral-400"
  }
}
