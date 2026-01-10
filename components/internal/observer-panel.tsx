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
  Copy,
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
  speakText,
  cancelSpeech,
  type DevReportData,
  type RoadmapItemData,
} from "@/lib/internal/generate-voice-summary"
import { speakWithFennek, stopFennekSpeech } from "@/lib/tts/elevenlabs"
import IdeaInspector from "@/components/dev/IdeaInspector"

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
  const [activeSuggestion, setActiveSuggestion] = useState<{ id: string; text: string } | null>(null)
  const [customIdea, setCustomIdea] = useState("")
  const [ideaFeedback, setIdeaFeedback] = useState<string | null>(null)
  const [generatedPrompt, setGeneratedPrompt] = useState<string | null>(null)
  const [isMinimized, setIsMinimized] = useState(false)
  const [isSpeakingVoice, setIsSpeakingVoice] = useState(false)
  const [screenshotFeedback, setScreenshotFeedback] = useState<string | null>(null)
  const [isAnalyzingScreenshot, setIsAnalyzingScreenshot] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [undoStatus, setUndoStatus] = useState<string | null>(null)
  const [isDraggingMinimized, setIsDraggingMinimized] = useState(false)
  const [minimizedFeedback, setMinimizedFeedback] = useState<string | null>(null)
  const [speakingItemId, setSpeakingItemId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleCopy = () => {
    const text = formatReportAsText(report)
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const toggleRoadmapItem = (index: number) => {
    const newSet = new Set(expandedItems)
    if (newSet.has(index)) {
      newSet.delete(index)
    } else {
      newSet.add(index)
    }
    setExpandedItems(newSet)
  }

  const getStatusBadge = (status: RoadmapItem["status"]) => {
    switch (status) {
      case "wdrożone":
        return "bg-green-500/20 text-green-400"
      case "w trakcie":
        return "bg-yellow-500/20 text-yellow-400"
      case "planowane":
        return "bg-neutral-500/20 text-neutral-400"
    }
  }

  const handleShowSuggestion = (featureId: string) => {
    const suggestion = generateImprovementSuggestion(featureId)
    setActiveSuggestion({ id: featureId, text: suggestion })
  }

  const handleUndo = async () => {
    const result = undoLastChange()

    if (result.success && result.content) {
      try {
        await navigator.clipboard.writeText(result.content)
        setUndoStatus(result.message)
      } catch {
        setUndoStatus("Cofnięto zmianę, ale nie udało się skopiować do schowka.")
      }
    } else {
      setUndoStatus(result.message)
    }

    setTimeout(() => setUndoStatus(null), 5000)
  }

  const handleVoicePlayback = () => {
    if (isSpeakingVoice) {
      cancelSpeech()
      setIsSpeakingVoice(false)
      return
    }

    const reportData: DevReportData = {
      status: report.status,
      duplications: report.duplications,
      risks: report.risks,
      nextAction: report.nextAction,
    }
    const roadmapData: RoadmapItemData[] = ROADMAP.map((r) => ({
      title: r.nazwa,
      status: r.status,
    }))

    const summary = generateDevVoiceSummary(reportData, roadmapData, customIdea)
    speakText(summary, {
      lang: "pl-PL",
      rate: 0.95,
      onEnd: () => setIsSpeakingVoice(false),
      onError: () => setIsSpeakingVoice(false),
    })
    setIsSpeakingVoice(true)
  }

  const handleSpeakEntry = async (id: string, text: string) => {
    if (speakingItemId === id) {
      stopFennekSpeech()
      setSpeakingItemId(null)
      return
    }

    setSpeakingItemId(id)
    try {
      await speakWithFennek(text, "pl")
    } catch (error) {
      console.error("Failed to speak:", error)
    } finally {
      setSpeakingItemId(null)
    }
  }

  const processScreenshotFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setScreenshotFeedback("Proszę przesłać plik obrazu.")
      return
    }

    setIsAnalyzingScreenshot(true)
    setScreenshotFeedback(null)

    try {
      const reader = new FileReader()
      reader.onload = async (event) => {
        const base64 = event.target?.result as string
        const feedback = await analyzeScreenshotForErrors(base64)
        setScreenshotFeedback(feedback)
        setIsAnalyzingScreenshot(false)
      }
      reader.onerror = () => {
        setScreenshotFeedback("Nie udało się odczytać pliku. Spróbuj ponownie.")
        setIsAnalyzingScreenshot(false)
      }
      reader.readAsDataURL(file)
    } catch (error) {
      setScreenshotFeedback("Wystąpił błąd podczas analizy zrzutu ekranu.")
      setIsAnalyzingScreenshot(false)
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    await processScreenshotFile(file)
    e.target.value = ""
  }

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const file = e.dataTransfer?.files?.[0]
    if (!file) return

    await processScreenshotFile(file)
    if (isMinimized) {
      setIsMinimized(false)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  if (isMinimized) {
    return (
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`
          fixed bottom-6 right-6 z-[150] flex items-center gap-2 px-4 py-3 
          bg-neutral-900 border rounded-full shadow-lg transition-all cursor-pointer
          ${
            isDraggingMinimized
              ? "border-amber-400 bg-amber-500/20 scale-110"
              : "border-amber-500/40 hover:bg-neutral-800 hover:border-amber-500/60"
          }
        `}
        title={isDraggingMinimized ? "Upuść zrzut ekranu" : "Przywróć DEV OBSERVER lub upuść zrzut ekranu"}
      >
        <button onClick={() => setIsMinimized(false)} className="flex items-center gap-2 group">
          <Layers className={`w-5 h-5 ${isDraggingMinimized ? "text-amber-300" : "text-amber-400"}`} />
          <span className={`text-sm font-medium ${isDraggingMinimized ? "text-amber-200" : "text-amber-100"}`}>
            {isDraggingMinimized ? "Upuść" : "DEV"}
          </span>
          <Maximize2 className="w-4 h-4 text-amber-400/60 group-hover:text-amber-400 transition-colors" />
        </button>
        {/* Screenshot feedback when minimized */}
        {screenshotFeedback && (
          <div className="absolute bottom-full right-0 mb-2 w-64 p-3 bg-neutral-800 border border-amber-500/30 rounded-lg shadow-lg">
            <p className="text-xs text-amber-100">{screenshotFeedback}</p>
            <button
              onClick={() => setScreenshotFeedback(null)}
              className="absolute top-1 right-1 text-neutral-500 hover:text-neutral-300"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-neutral-900 border border-amber-500/30 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 bg-neutral-900/95 backdrop-blur border-b border-amber-500/20">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-amber-100">DEV OBSERVER</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleVoicePlayback}
              className={`p-2 rounded-lg transition-colors ${
                isSpeakingVoice
                  ? "bg-amber-500/30 text-amber-300"
                  : "hover:bg-neutral-800 text-neutral-400 hover:text-amber-400"
              }`}
              title={isSpeakingVoice ? "Zatrzymaj odtwarzanie" : "Odtwórz podsumowanie"}
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(report, null, 2))
              }}
              className="p-2 hover:bg-neutral-800 rounded-lg transition-colors text-neutral-400 hover:text-amber-400"
              title="Kopiuj raport"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsMinimized(true)}
              className="p-2 hover:bg-neutral-800 rounded-lg transition-colors text-neutral-400 hover:text-amber-400"
              title="Zminimalizuj panel"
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
        <div className="p-6 space-y-6">
          {/* STATUS - Use centralized translations */}
          {report.status.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                1. STATUS
              </h3>
              <div className="space-y-2">
                {report.status.map((item, i) => (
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
                      onClick={() =>
                        handleSpeakEntry(
                          `status-${i}`,
                          `${item.area}. ${STATUS_TRANSLATIONS[item.area] || item.description_PL || item.description}`,
                        )
                      }
                      className="flex-shrink-0 p-1.5 rounded-md hover:bg-neutral-800 transition-colors text-neutral-500 hover:text-amber-400"
                      title="Odtwórz głosowo"
                    >
                      {speakingItemId === `status-${i}` ? (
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

          {/* DUPLICATIONS - Use centralized translations */}
          {report.duplications.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                2. DUPLIKACJE
              </h3>
              <div className="space-y-3">
                {report.duplications.map((item, i) => (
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
                      {item.locations.map((loc, j) => (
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
          {report.risks.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-amber-300 mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                3. RYZYKA
              </h3>
              <div className="space-y-2">
                {report.risks.map((item, i) => (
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
                      onClick={() =>
                        handleSpeakEntry(
                          `risk-${i}`,
                          `Ryzyko ${SEVERITY_TRANSLATIONS[item.severity] || item.severity}. ${RISK_TYPE_TRANSLATIONS[item.type] || item.type}. ${item.description}`,
                        )
                      }
                      className="flex-shrink-0 p-1.5 rounded-md hover:bg-neutral-800 transition-colors text-neutral-500 hover:text-amber-400"
                      title="Odtwórz głosowo"
                    >
                      {speakingItemId === `risk-${i}` ? (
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
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={isAnalyzingScreenshot}
                  />
                </label>
              </div>
            </div>

            {screenshotFeedback && (
              <div className="mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <pre className="text-sm text-amber-200 whitespace-pre-wrap font-sans">{screenshotFeedback}</pre>
                <button
                  onClick={() => setScreenshotFeedback(null)}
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
                {ROADMAP.map((item, index) => (
                  <div key={index} className="rounded-lg bg-neutral-900/50 border border-neutral-800 overflow-hidden">
                    <button
                      onClick={() => toggleRoadmapItem(index)}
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
                            handleSpeakEntry(
                              `roadmap-${index}`,
                              `${item.nazwa}. Status: ${item.status}. ${item.opis}. Cel: ${item.cel}`,
                            )
                          }}
                          className="p-1 rounded hover:bg-neutral-700 transition-colors text-neutral-500 hover:text-amber-400"
                          title="Odtwórz głosowo"
                        >
                          {speakingItemId === `roadmap-${index}` ? (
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
                            {item.zaleznosci.map((dep, j) => (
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
                            onClick={() => handleShowSuggestion(item.id)}
                            className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-400/80 hover:text-amber-300 transition-colors"
                          >
                            <Sparkles className="w-3 h-3" />
                            Zaproponuj rozwinięcie
                          </button>
                        )}
                        {item.summary && <p className="text-xs text-neutral-400 italic mt-2">{item.summary}</p>}
                        {activeSuggestion?.id === item.id && (
                          <div className="mt-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                            <p className="text-xs text-amber-200">{activeSuggestion.text}</p>
                            <button
                              onClick={() => setActiveSuggestion(null)}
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

          {/* Custom Idea Input Section */}
          <section className="pt-4 border-t border-neutral-800">
            <IdeaInspector
              customIdea={customIdea}
              setCustomIdea={setCustomIdea}
              ideaFeedback={ideaFeedback}
              setIdeaFeedback={setIdeaFeedback}
              generatedPrompt={generatedPrompt}
              setGeneratedPrompt={setGeneratedPrompt}
              embedded={true}
            />
          </section>

          {/* Undo Last Change section */}
          <section className="pt-4 border-t border-neutral-800">
            <h3 className="text-sm font-semibold text-red-400 mb-3 flex items-center gap-2">
              <Undo2 className="w-4 h-4" />
              COFNIJ ZMIANĘ
            </h3>
            <button
              onClick={handleUndo}
              className="flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg border border-red-500/20 transition-colors"
            >
              <Undo2 className="w-4 h-4" />
              Cofnij ostatni prompt
            </button>
            {undoStatus && (
              <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <p className="text-sm text-red-200">{undoStatus}</p>
              </div>
            )}
          </section>
        </div>

        {/* Footer - Polish text */}
        <div className="px-6 py-3 border-t border-amber-500/20 bg-neutral-900">
          <p className="text-[10px] text-neutral-600 text-center">
            TYLKO DLA DEVELOPERÓW — Niewidoczne dla użytkowników — Nie modyfikuje zachowania terapii
          </p>
        </div>
      </div>
    </div>
  )
}

function formatReportAsText(report: DevReport): string {
  let text = `RAPORT DEV\n`
  text += `Komenda: /dev ${report.command}\n`
  text += `Wygenerowano: ${new Date(report.timestamp).toISOString()}\n\n`

  if (report.status.length > 0) {
    text += `1. STATUS\n`
    report.status.forEach((item) => {
      text += `   [${item.status.toUpperCase()}] ${item.area}\n`
      text += `   ${item.description}\n\n`
    })
  }

  if (report.duplications.length > 0) {
    text += `2. DUPLIKACJE\n`
    report.duplications.forEach((item) => {
      text += `   ${item.rule} [${item.recommendation}]\n`
      item.locations.forEach((loc) => {
        text += `   → ${loc}\n`
      })
      text += `   ${item.details}\n\n`
    })
  }

  if (report.risks.length > 0) {
    text += `3. RYZYKA\n`
    report.risks.forEach((item) => {
      text += `   [${item.severity.toUpperCase()}] ${item.type}: ${item.description}\n`
    })
    text += `\n`
  }

  if (report.nextAction) {
    text += `4. NASTĘPNY KROK\n`
    text += `   ${report.nextAction}\n`
  }

  return text
}
