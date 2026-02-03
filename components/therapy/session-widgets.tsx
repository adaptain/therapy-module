"use client"

import type React from "react"

import { useState, useEffect, useRef, useMemo } from "react"
import {
  Lightbulb,
  FileText,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Sparkles,
  Loader2,
  Clock,
  Share2,
  AlertTriangle,
  Target,
  Brain,
  ThumbsUp,
  ThumbsDown,
  ListChecks,
  TrendingDown,
  Minus,
  Zap,
  ChevronDown,
  ChevronUp,
  Play,
  Square,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox as CheckboxUI } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type {
  SessionState,
  FullReportData,
  PersistentSessionState,
  PredictivePatternsData,
  JournalEntry,
} from "@/lib/adaptain/types"
import type { Insight } from "@/lib/adaptain/insight"
import { loadHistory, getSessionCount, appendJournalEntry, getUserProfile } from "@/lib/adaptain/storage"
import { normalizeStateLabel, normalizeNervousSystem, stateToSpokenPhrase } from "@/lib/adaptain/label-normalizer"
import { toast } from "react-hot-toast"
import { KeyInsightMotif } from "./key-insight-motif"

interface InsightCardProps {
  insight: string
  onSave: () => void
  onDismiss: () => void
}

export function InsightCard({ insight, onSave, onDismiss }: InsightCardProps) {
  return (
    <Card className="w-80 border-amber-500/30 bg-card/95 shadow-xl backdrop-blur-sm animate-in fade-in zoom-in-95 duration-300">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base text-amber-400">
          <Lightbulb className="h-5 w-5" />
          Wgląd / Insight
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-foreground/90 leading-relaxed">{insight}</p>
        <div className="flex gap-2">
          <Button size="sm" onClick={onSave} className="flex-1">
            Zapisz
          </Button>
          <Button size="sm" variant="outline" onClick={onDismiss} className="flex-1 bg-transparent">
            Pomiń
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

interface SummaryCardProps {
  sessionState: SessionState
  onClose: () => void
  onEndSession: () => void
}

export function SummaryCard({ sessionState, onClose, onEndSession }: SummaryCardProps) {
  return (
    <Card className="w-80 border-emerald-500/30 bg-card/95 shadow-xl backdrop-blur-sm animate-in fade-in zoom-in-95 duration-300">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base text-emerald-400">
          <FileText className="h-5 w-5" />
          Podsumowanie Sesji
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Dobra robota. Dotarliśmy do końca dzisiejszej sesji.</p>
        {sessionState.keyInsight && (
          <div className="rounded-md bg-muted/50 p-2">
            <p className="text-xs text-muted-foreground mb-1">Kluczowy wgląd:</p>
            <div className="flex items-start gap-2">
              <KeyInsightMotif text={sessionState.keyInsight} size={20} className="mt-0.5 shrink-0" />
              <p className="text-sm text-foreground/90">{sessionState.keyInsight}</p>
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onClose} className="flex-1 bg-transparent">
            Kontynuuj
          </Button>
          <Button size="sm" onClick={onEndSession} className="flex-1">
            Zakończ
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

interface SessionReportProps {
  sessionState: SessionState
  persistentSession?: PersistentSessionState | null
  language?: "pl" | "en"
  onClose: () => void
  onNewSession?: () => void
  onReportGenerated?: (report: FullReportData) => void
  messages?: any[]
  insights?: Insight[]
  breakthroughs?: Insight[] // Legacy support
}

export function SessionReport({
  sessionState,
  persistentSession,
  language = "pl",
  onClose,
  onNewSession,
  onReportGenerated,
  messages,
  insights,
  breakthroughs,
}: SessionReportProps) {
  const insightData = insights ?? breakthroughs ?? []

  const { startedAt, completedAt, transcript } = sessionState

  const [reportData, setReportData] = useState<FullReportData | null>(persistentSession?.report || null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [includeTranscript, setIncludeTranscript] = useState(false)

  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  const [isPlayingSummary, setIsPlayingSummary] = useState(false)
  const summaryAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (reportData || !transcript || transcript.length === 0) return

    const analyzeTranscript = async () => {
      setIsAnalyzing(true)
      setAnalysisError(null)

      try {
        const turns = transcript.map((msg, i) => ({
          id: `t-${i}`,
          role: msg.role,
          text: msg.content,
          ts: Date.now(),
          lang: language,
          source: "text" as const,
        }))

        const response = await fetch("/api/analyze-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            turns,
            startSignals: persistentSession?.startSignals,
            endSignals: persistentSession?.endSignals,
            interventions: persistentSession?.interventions,
            lang: language,
            breakthroughs: insightData.map((i) => ({
              id: i.id,
              insightLevel: i.insightLevel,
              coreInsight: i.coreInsight,
              keywords: (i as any).keywords,
              timestamp: i.timestamp,
              breakthroughType: (i as any).breakthroughType || i.insightType,
              confidence: i.confidence,
            })),
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to analyze session")
        }

        const data = await response.json()
        setReportData(data)

        if (onReportGenerated) {
          onReportGenerated(data)
        }
      } catch (error) {
        console.error("[v0] Analysis error:", error)
        setAnalysisError(language === "pl" ? "Nie udało się przeanalizować sesji" : "Failed to analyze session")
      } finally {
        setIsAnalyzing(false)
      }
    }

    analyzeTranscript()
  }, [transcript, reportData, persistentSession, language, onReportGenerated, insightData])

  const getDuration = () => {
    if (persistentSession?.durationSeconds) {
      return persistentSession.durationSeconds
    }
    if (!completedAt || !startedAt) return 0
    const start = startedAt instanceof Date ? startedAt.getTime() : new Date(startedAt).getTime()
    const end = completedAt instanceof Date ? completedAt.getTime() : new Date(completedAt).getTime()
    return Math.round((end - start) / 1000)
  }
  const durationSeconds = getDuration()
  const minutes = Math.floor(durationSeconds / 60)
  const seconds = durationSeconds % 60

  const handleShareWithTherapist = () => {
    if (!reportData) return

    const exportData: Record<string, unknown> = {
      reportDate: new Date().toISOString(),
      durationMinutes: Math.round(durationSeconds / 60),
      startSignals: persistentSession?.startSignals,
      endSignals: persistentSession?.endSignals,
      interventions: persistentSession?.interventions,
      report: reportData,
    }

    if (includeTranscript && transcript) {
      exportData.transcript = transcript
    }

    const json = JSON.stringify(exportData, null, 2)
    const blob = new Blob([json], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `adaptain-raport-${new Date().toISOString().split("T")[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const generateSpokenSummaryText = (report: FullReportData, lang: "pl" | "en"): string => {
    const parts: string[] = []

    // Main emotional change (start → end) with normalized labels
    if (report.start_state && report.end_state) {
      if (lang === "pl") {
        const startPhrase = stateToSpokenPhrase(report.start_state.emotion, report.start_state.intensity, "pl")
        const endPhrase = stateToSpokenPhrase(report.end_state.emotion, report.end_state.intensity, "pl")
        parts.push(`Na początku sesji odczuwałeś stan ${startPhrase}. Pod koniec przeszliśmy do stanu ${endPhrase}.`)
      } else {
        parts.push(
          `At the start of the session, you felt ${report.start_state.emotion.toLowerCase()} with intensity ${report.start_state.intensity} out of 10. By the end, we moved to ${report.end_state.emotion.toLowerCase()}, with intensity ${report.end_state.intensity}.`,
        )
      }
    }

    // Most important insight (if present)
    if (report.key_insight) {
      if (lang === "pl") {
        parts.push(`Najważniejsze spostrzeżenie z tej sesji: ${report.key_insight}`)
      } else {
        parts.push(`The most important insight from this session: ${report.key_insight}`)
      }
    }

    // General direction or takeaway
    if (report.next_step_one) {
      if (lang === "pl") {
        parts.push(`Na zakończenie... ${report.next_step_one}`)
      } else {
        parts.push(`To close... ${report.next_step_one}`)
      }
    } else if (report.next_24h_plan && report.next_24h_plan.length > 0) {
      if (lang === "pl") {
        parts.push(`Jeden mały krok na dziś: ${report.next_24h_plan[0]}`)
      } else {
        parts.push(`One small step for today: ${report.next_24h_plan[0]}`)
      }
    }

    return parts.join(" ... ")
  }

  const handlePlaySpokenSummary = async () => {
    if (!reportData) return

    // If already playing, stop
    if (isPlayingSummary && summaryAudioRef.current) {
      summaryAudioRef.current.pause()
      summaryAudioRef.current.currentTime = 0
      setIsPlayingSummary(false)
      return
    }

    setIsGeneratingSummary(true)

    try {
      const summaryText = generateSpokenSummaryText(reportData, language)

      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: summaryText, language }),
      })

      if (!response.ok) {
        throw new Error("TTS request failed")
      }

      const audioBlob = await response.blob()
      const audioUrl = URL.createObjectURL(audioBlob)

      if (summaryAudioRef.current) {
        summaryAudioRef.current.pause()
        URL.revokeObjectURL(summaryAudioRef.current.src)
      }

      const audio = new Audio(audioUrl)
      summaryAudioRef.current = audio

      audio.onended = () => {
        setIsPlayingSummary(false)
        URL.revokeObjectURL(audioUrl)
      }

      audio.onerror = () => {
        setIsPlayingSummary(false)
        URL.revokeObjectURL(audioUrl)
      }

      await audio.play()
      setIsPlayingSummary(true)
    } catch (error) {
      console.error("Failed to play spoken summary:", error)
    } finally {
      setIsGeneratingSummary(false)
    }
  }

  useEffect(() => {
    return () => {
      if (summaryAudioRef.current) {
        summaryAudioRef.current.pause()
        if (summaryAudioRef.current.src) {
          URL.revokeObjectURL(summaryAudioRef.current.src)
        }
      }
    }
  }, [])

  const reportTheme = useMemo(() => detectReportTheme(reportData), [reportData])

  const handleSaveToJournal = () => {
    if (!reportData) {
      toast.error(language === "pl" ? "Raport nie jest jeszcze gotowy" : "Report not ready yet")
      return
    }

    const profile = getUserProfile()

    // Build journal content from report
    const contentParts: string[] = []

    if (reportData.summary_3_sentences) {
      contentParts.push(`Podsumowanie:\n${reportData.summary_3_sentences}`)
    }

    if (reportData.key_insight) {
      contentParts.push(`\nKluczowy wgląd:\n${reportData.key_insight}`)
    }

    if (reportData.next_24h_plan && reportData.next_24h_plan.length > 0) {
      contentParts.push(`\nPlan na 24h:\n${reportData.next_24h_plan.map((p) => `• ${p}`).join("\n")}`)
    }

    const entry: JournalEntry = {
      id: crypto.randomUUID(),
      userId: profile.userId,
      createdAt: Date.now(),
      title: reportData.key_insight
        ? `Wgląd: ${reportData.key_insight.slice(0, 40)}...`
        : `Wniosek z sesji — ${new Date().toLocaleDateString("pl-PL")}`,
      content: contentParts.join("\n"),
      source: "session_report",
      sessionId: persistentSession?.sessionId,
    }

    appendJournalEntry(entry)
    toast.success(language === "pl" ? "Zapisano w dzienniku" : "Saved to journal")
  }

  return (
    <div className="h-full flex flex-col bg-background/95 backdrop-blur-sm relative overflow-hidden">
      <ReportThemeVisual theme={reportTheme} />

      {/* Header */}
      <div className="flex-shrink-0 px-4 py-3 border-b border-border/50 relative z-10">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
            {language === "pl" ? "Raport z Sesji" : "Session Report"}
          </CardTitle>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>
              {language === "pl" ? "Czas trwania:" : "Duration:"} {minutes}:{seconds.toString().padStart(2, "0")}
            </span>
          </div>
        </CardHeader>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 relative z-10">
        {isAnalyzing ? (
          <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm">{language === "pl" ? "Analizowanie sesji..." : "Analyzing session..."}</span>
          </div>
        ) : analysisError ? (
          <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3">
            <p className="text-sm text-destructive">{analysisError}</p>
          </div>
        ) : reportData ? (
          <>
            <button
              onClick={handlePlaySpokenSummary}
              disabled={isGeneratingSummary}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/20 text-sm text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingSummary ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{language === "pl" ? "Generowanie..." : "Generating..."}</span>
                </>
              ) : isPlayingSummary ? (
                <>
                  <Square className="h-4 w-4" />
                  <span>{language === "pl" ? "Zatrzymaj" : "Stop"}</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>{language === "pl" ? "Odsłuchaj podsumowanie" : "Listen to summary"}</span>
                </>
              )}
            </button>

            {/* Summary */}
            <div className="space-y-1">
              <h4 className="text-sm font-medium text-muted-foreground">
                {language === "pl" ? "Podsumowanie" : "Summary"}
              </h4>
              <p className="text-sm text-foreground/90 leading-relaxed">{reportData.summary_3_sentences}</p>
            </div>

            {/* State Change */}
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5" />
                {language === "pl" ? "Zmiana stanu" : "State Change"}
              </h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-md bg-rose-500/10 border border-rose-500/20 p-2">
                  <p className="text-xs text-muted-foreground mb-1">{language === "pl" ? "Start" : "Start"}</p>
                  <p className="font-medium">{normalizeStateLabel(reportData.start_state.emotion, language)}</p>
                  <p className="text-xs text-muted-foreground">
                    {language === "pl" ? "Intensywność" : "Intensity"}: {reportData.start_state.intensity}/10
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {normalizeNervousSystem(reportData.start_state.nervous_system, language)}
                  </p>
                </div>
                <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 p-2">
                  <p className="text-xs text-muted-foreground mb-1">{language === "pl" ? "Koniec" : "End"}</p>
                  <p className="font-medium">{normalizeStateLabel(reportData.end_state.emotion, language)}</p>
                  <p className="text-xs text-muted-foreground">
                    {language === "pl" ? "Intensywność" : "Intensity"}: {reportData.end_state.intensity}/10
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {normalizeNervousSystem(reportData.end_state.nervous_system, language)}
                  </p>
                </div>
              </div>
            </div>

            {/* Top Factors */}
            {reportData.top_factors && reportData.top_factors.length > 0 && (
              <div className="space-y-1">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
                  <Brain className="h-3.5 w-3.5" />
                  {language === "pl" ? "Główne czynniki" : "Top Factors"}
                </h4>
                <ul className="text-sm text-foreground/90 space-y-1">
                  {reportData.top_factors.map((factor, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-muted-foreground">•</span>
                      <span>{factor}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Key Insight */}
            {reportData.key_insight && (
              <div className="space-y-1">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  {language === "pl" ? "Kluczowy wgląd" : "Key Insight"}
                </h4>
                <div className="rounded-md bg-amber-500/10 border border-amber-500/20 p-2">
                  <div className="flex items-start gap-2">
                    <KeyInsightMotif text={reportData.key_insight} size={22} className="mt-0.5 shrink-0" />
                    <p className="text-sm text-foreground/90">{reportData.key_insight}</p>
                  </div>
                </div>
              </div>
            )}

            {/* What Helped / Worsened */}
            <div className="grid grid-cols-2 gap-2">
              {reportData.what_helped && reportData.what_helped.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-xs font-medium text-emerald-400 flex items-center gap-1">
                    <ThumbsUp className="h-3 w-3" />
                    {language === "pl" ? "Co pomogło" : "What helped"}
                  </h4>
                  <ul className="text-xs text-foreground/80 space-y-0.5">
                    {reportData.what_helped.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {reportData.what_worsened && reportData.what_worsened.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-xs font-medium text-red-400 flex items-center gap-1">
                    <ThumbsDown className="h-3 w-3" />
                    {language === "pl" ? "Co pogorszyło" : "What worsened"}
                  </h4>
                  <ul className="text-xs text-foreground/80 space-y-0.5">
                    {reportData.what_worsened.map((item, i) => (
                      <li key={i}>• {item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* 24h Plan */}
            {reportData.next_24h_plan && reportData.next_24h_plan.length > 0 && (
              <div className="space-y-1">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
                  <ListChecks className="h-3.5 w-3.5" />
                  {language === "pl" ? "Plan na 24h" : "24h Plan"}
                </h4>
                <ul className="text-sm text-foreground/80 space-y-1">
                  {reportData.next_24h_plan.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-primary font-medium">{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Risk Flags */}
            {reportData.risk_flags && reportData.risk_flags.length > 0 && (
              <div className="rounded-md bg-amber-500/5 border border-amber-500/20 p-2">
                <h4 className="text-xs font-medium text-amber-400 flex items-center gap-1 mb-1">
                  <AlertTriangle className="h-3 w-3" />
                  {language === "pl" ? "Na co zwrócić uwagę" : "Watch for"}
                </h4>
                <ul className="text-xs text-foreground/70 space-y-0.5">
                  {reportData.risk_flags.map((flag, i) => (
                    <li key={i}>• {flag}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Trends Section */}
            <TrendsSection language={language} />

            {/* Share with therapist */}
            <div className="pt-2 border-t border-border">
              <div className="flex items-center space-x-2 mb-3">
                <CheckboxUI
                  id="include-transcript"
                  checked={includeTranscript}
                  onCheckedChange={(checked) => setIncludeTranscript(checked === true)}
                />
                <Label htmlFor="include-transcript" className="text-xs text-muted-foreground cursor-pointer">
                  {language === "pl" ? "Dołącz transkrypt rozmowy" : "Include conversation transcript"}
                </Label>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleShareWithTherapist}
                className="w-full gap-2 bg-transparent"
              >
                <Share2 className="h-4 w-4" />
                {language === "pl" ? "Udostępnij terapeucie" : "Share with therapist"}
              </Button>
            </div>
          </>
        ) : (
          <div className="py-8 text-center text-muted-foreground">
            <p className="text-sm">{language === "pl" ? "Brak danych do analizy" : "No data to analyze"}</p>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col gap-2 pt-2">
          {/* Save to journal button */}
          {reportData && (
            <Button
              variant="outline"
              onClick={handleSaveToJournal}
              className="w-full bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/20"
            >
              {language === "pl" ? "Zapisz do dziennika" : "Save to Journal"}
            </Button>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1 bg-transparent">
              {language === "pl" ? "Zamknij" : "Close"}
            </Button>
            {onNewSession && (
              <Button onClick={onNewSession} className="flex-1">
                {language === "pl" ? "Nowa sesja" : "New Session"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function TrendsSection({ language }: { language: "pl" | "en" }) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [trendsData, setTrendsData] = useState<PredictivePatternsData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sessionCount, setSessionCount] = useState(0)

  useEffect(() => {
    const count = getSessionCount()
    setSessionCount(count)
  }, [])

  const loadTrends = async () => {
    if (trendsData) {
      setIsExpanded(!isExpanded)
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const history = loadHistory()
      const response = await fetch("/api/predict-patterns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userProfile: history.user,
          sessions: history.sessions.slice(-10),
          lang: language,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to load trends")
      }

      const data = await response.json()
      if (data.error) {
        throw new Error(data.error)
      }

      setTrendsData(data)
      setIsExpanded(true)
    } catch (err) {
      setError(language === "pl" ? "Nie udało się załadować trendów" : "Failed to load trends")
    } finally {
      setIsLoading(false)
    }
  }

  if (sessionCount < 3) {
    return null
  }

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case "improving":
        return <TrendingUp className="h-4 w-4 text-emerald-400" />
      case "worsening":
        return <TrendingDown className="h-4 w-4 text-red-400" />
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />
    }
  }

  const getTrendLabel = (trend: string) => {
    if (language === "pl") {
      switch (trend) {
        case "improving":
          return "Poprawia się"
        case "worsening":
          return "Pogarsza się"
        default:
          return "Stabilna"
      }
    }
    return trend.charAt(0).toUpperCase() + trend.slice(1)
  }

  return (
    <div className="border-t border-border pt-3 mt-3">
      <button
        onClick={loadTrends}
        disabled={isLoading}
        className="flex items-center justify-between w-full text-left hover:bg-muted/30 rounded-md p-2 -m-2 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Brain className="h-4 w-4 text-violet-400" />
          <span className="text-sm font-medium">
            {language === "pl" ? `Trendy (${sessionCount} sesji)` : `Trends (${sessionCount} sessions)`}
          </span>
        </div>
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : isExpanded ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {error && <p className="text-xs text-destructive mt-2">{error}</p>}

      {isExpanded && trendsData && (
        <div className="mt-3 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{language === "pl" ? "Gotowość:" : "Readiness:"}</span>
            {getTrendIcon(trendsData.readiness_trend)}
            <span>{getTrendLabel(trendsData.readiness_trend)}</span>
          </div>

          {trendsData.top_triggers.length > 0 && (
            <div className="space-y-1">
              <h5 className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Zap className="h-3 w-3 text-amber-400" />
                {language === "pl" ? "Główne wyzwalacze" : "Top Triggers"}
              </h5>
              <div className="flex flex-wrap gap-1">
                {trendsData.top_triggers.slice(0, 3).map((t, i) => (
                  <span
                    key={i}
                    className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-foreground/80"
                  >
                    {t.trigger}
                  </span>
                ))}
              </div>
            </div>
          )}

          {trendsData.next_session_focus && (
            <div className="rounded-md bg-sky-500/10 border border-sky-500/20 p-2 space-y-1">
              <h5 className="text-xs font-medium text-sky-400 flex items-center gap-1">
                <Target className="h-3 w-3" />
                {language === "pl" ? "Następny fokus" : "Next Focus"}
              </h5>
              <p className="text-xs text-foreground/90">{trendsData.next_session_focus.goal}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

type ReportTheme =
  | "warmth" // food, coffee, comfort
  | "connection" // family, relationships, closeness
  | "tension" // stress, pressure, anxiety
  | "calm" // relief, peace, relaxation
  | "movement" // sport, activity, energy
  | "direction" // planning, decisions, path
  | null

function detectReportTheme(reportData: FullReportData | null): ReportTheme {
  if (!reportData) return null

  // Combine all text content for analysis
  const textContent = [
    reportData.summary_3_sentences,
    reportData.key_insight,
    ...(reportData.top_factors || []),
    ...(reportData.what_helped || []),
    ...(reportData.what_worsened || []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()

  // Theme detection patterns (Polish & English)
  const patterns: Record<ReportTheme & string, RegExp[]> = {
    warmth: [
      /kaw[aęy]/i,
      /śniadani/i,
      /jedzeni/i,
      /posiłe?k/i,
      /coffee/i,
      /breakfast/i,
      /food/i,
      /meal/i,
      /ciepł/i,
      /warm/i,
    ],
    connection: [
      /rodzin/i,
      /blisk/i,
      /relacj/i,
      /partner/i,
      /family/i,
      /close/i,
      /relationship/i,
      /together/i,
      /wspóln/i,
    ],
    tension: [
      /stres/i,
      /presj/i,
      /napięci/i,
      /lęk/i,
      /stress/i,
      /pressure/i,
      /tension/i,
      /anxiety/i,
      /overwhelm/i,
      /przeciążen/i,
    ],
    calm: [/spokój/i, /ulg/i, /relaks/i, /odprężen/i, /calm/i, /relief/i, /relax/i, /peace/i, /łatwiej/i, /easier/i],
    movement: [/sport/i, /ruch/i, /ćwiczen/i, /trening/i, /aktywn/i, /exercise/i, /movement/i, /training/i, /active/i],
    direction: [
      /plan/i,
      /decyz/i,
      /krok/i,
      /przyszł/i,
      /cel/i,
      /decision/i,
      /step/i,
      /future/i,
      /goal/i,
      /path/i,
      /direction/i,
    ],
  }

  // Count matches for each theme
  const scores: Record<string, number> = {}
  for (const [theme, regexes] of Object.entries(patterns)) {
    scores[theme] = regexes.filter((rx) => rx.test(textContent)).length
  }

  // Find theme with highest score (minimum 2 matches required)
  const maxScore = Math.max(...Object.values(scores))
  if (maxScore < 2) return null

  const topTheme = Object.entries(scores).find(([, score]) => score === maxScore)?.[0] as ReportTheme
  return topTheme || null
}

function ReportThemeVisual({ theme }: { theme: ReportTheme }) {
  if (!theme) return null

  const visuals: Record<ReportTheme & string, { gradient: string; icon: React.ReactNode }> = {
    warmth: {
      gradient: "from-amber-500/5 via-orange-500/3 to-transparent",
      icon: (
        <svg className="w-24 h-24 text-amber-500/10" viewBox="0 0 100 100" fill="currentColor">
          <ellipse cx="50" cy="70" rx="30" ry="12" />
          <path d="M30 65 Q30 40 50 35 Q70 40 70 65" fill="none" stroke="currentColor" strokeWidth="3" />
          <path d="M40 30 Q42 20 40 15" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.5" />
          <path d="M50 28 Q52 16 50 10" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.5" />
          <path d="M60 30 Q58 20 60 15" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.5" />
        </svg>
      ),
    },
    connection: {
      gradient: "from-rose-500/5 via-pink-500/3 to-transparent",
      icon: (
        <svg className="w-24 h-24 text-rose-500/10" viewBox="0 0 100 100" fill="currentColor">
          <circle cx="35" cy="50" r="25" opacity="0.6" />
          <circle cx="65" cy="50" r="25" opacity="0.6" />
        </svg>
      ),
    },
    tension: {
      gradient: "from-slate-500/8 via-slate-600/4 to-transparent",
      icon: (
        <svg
          className="w-24 h-24 text-slate-500/10"
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M20 50 Q35 30 50 50 Q65 70 80 50" />
          <path d="M20 60 Q35 40 50 60 Q65 80 80 60" opacity="0.5" />
          <path d="M20 40 Q35 20 50 40 Q65 60 80 40" opacity="0.5" />
        </svg>
      ),
    },
    calm: {
      gradient: "from-cyan-500/5 via-sky-500/3 to-transparent",
      icon: (
        <svg
          className="w-24 h-24 text-cyan-500/10"
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M10 50 Q30 45 50 50 Q70 55 90 50" />
          <path d="M10 55 Q30 50 50 55 Q70 60 90 55" opacity="0.6" />
          <path d="M10 60 Q30 55 50 60 Q70 65 90 60" opacity="0.3" />
        </svg>
      ),
    },
    movement: {
      gradient: "from-emerald-500/5 via-green-500/3 to-transparent",
      icon: (
        <svg
          className="w-24 h-24 text-emerald-500/10"
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M15 70 Q40 30 60 50 Q80 70 85 40" strokeLinecap="round" />
          <circle cx="85" cy="40" r="4" fill="currentColor" />
        </svg>
      ),
    },
    direction: {
      gradient: "from-violet-500/5 via-purple-500/3 to-transparent",
      icon: (
        <svg
          className="w-24 h-24 text-violet-500/10"
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M20 70 L80 70" strokeLinecap="round" />
          <circle cx="35" cy="70" r="3" fill="currentColor" opacity="0.3" />
          <circle cx="55" cy="70" r="3" fill="currentColor" opacity="0.5" />
          <circle cx="80" cy="70" r="4" fill="currentColor" />
          <path d="M75 65 L80 70 L75 75" fill="none" />
        </svg>
      ),
    },
  }

  const visual = visuals[theme]
  if (!visual) return null

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none`}>
      <div className={`absolute inset-0 bg-gradient-to-b ${visual.gradient}`} />
      <div className="absolute top-4 right-4 opacity-60 blur-[1px]">{visual.icon}</div>
    </div>
  )
}
