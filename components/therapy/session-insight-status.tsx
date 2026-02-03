"use client"

import { useMemo, useState, useCallback, useRef, useEffect } from "react"
import { Sparkles, ChevronDown, Play, Square, Brain, Heart, Hand, Volume2, X, Maximize2 } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import type { Insight, InsightCategory } from "@/lib/adaptain/insight"
import { aggregateInsights, getMaturityLabel, generateTherapeuticSummary } from "@/lib/adaptain/insight"
import { INSIGHT_LEVEL_META } from "@/lib/adaptain/types"
import { InsightVisualization } from "./insight-visualization"

interface SessionInsightStatusProps {
  insights?: Insight[]
  breakthroughs?: Insight[]
  language: "pl" | "en"
  onPlayingStateChange?: (isPlaying: boolean) => void
}

const CATEGORY_ICONS: Record<InsightCategory, typeof Brain> = {
  cognitive: Brain,
  emotional: Heart,
  somatic: Hand,
}

const CATEGORY_LABELS: Record<InsightCategory, Record<"pl" | "en", string>> = {
  cognitive: { pl: "Poznawczy", en: "Cognitive" },
  emotional: { pl: "Emocjonalny", en: "Emotional" },
  somatic: { pl: "Somatyczny", en: "Somatic" },
}

const CATEGORY_VISUALS: Record<InsightCategory, { gradient: string; glow: string; accent: string }> = {
  cognitive: {
    gradient: "from-violet-500/25 via-indigo-500/18 to-blue-600/12",
    glow: "shadow-[0_0_30px_oklch(0.55_0.18_280/0.25)]",
    accent: "text-violet-300",
  },
  emotional: {
    gradient: "from-rose-500/25 via-pink-500/18 to-fuchsia-600/12",
    glow: "shadow-[0_0_30px_oklch(0.6_0.2_350/0.25)]",
    accent: "text-rose-300",
  },
  somatic: {
    gradient: "from-amber-500/25 via-orange-500/18 to-yellow-600/12",
    glow: "shadow-[0_0_30px_oklch(0.7_0.18_85/0.25)]",
    accent: "text-amber-300",
  },
}

export function SessionInsightStatus({
  insights,
  breakthroughs,
  language,
  onPlayingStateChange,
}: SessionInsightStatusProps) {
  const insightData = insights ?? breakthroughs ?? []

  const [isExpanded, setIsExpanded] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const [sigilOpen, setSigilOpen] = useState(false)
  const [sigilPlayKey, setSigilPlayKey] = useState(0)

  const hasInsights = (insightData?.length ?? 0) > 0

  const aggregatedInsight = useMemo(() => aggregateInsights(insightData), [insightData])

  const therapeuticSummary = useMemo(() => {
    if (!aggregatedInsight) return ""
    return generateTherapeuticSummary(aggregatedInsight.allInsights, language)
  }, [aggregatedInsight, language])

  const dominantCategory: InsightCategory =
    aggregatedInsight?.dominantCategory ?? insightData?.[0]?.category ?? "cognitive"

  const safeMaturityLevel = aggregatedInsight?.maturityLevel ?? null
  const safeTotalInsights = aggregatedInsight?.totalInsights ?? insightData.length
  const safeTherapeuticSummary = therapeuticSummary || aggregatedInsight?.therapeuticSummary || ""

  const maturityLabel =
    safeMaturityLevel !== null ? getMaturityLabel(safeMaturityLevel, language) : language === "pl" ? "Wgląd" : "Insight"
  const DominantIcon = CATEGORY_ICONS[dominantCategory]
  const categoryVisual = CATEGORY_VISUALS[dominantCategory]

  const getPolishPlural = (count: number) => {
    if (count === 1) return "wgląd"
    if (count >= 2 && count <= 4) return "wglądy"
    return "wglądów"
  }

  const countLabel =
    language === "pl"
      ? `${safeTotalInsights} ${getPolishPlural(safeTotalInsights)}`
      : `${safeTotalInsights} insight${safeTotalInsights > 1 ? "s" : ""}`

  const playLabel = language === "pl" ? "Odtwórz refleksję" : "Play reflection"
  const stopLabel = language === "pl" ? "Zatrzymaj" : "Stop"

  const handleSigilClick = () => {
    if (!hasInsights) return
    setSigilOpen(true)
  }

  const handleToggle = () => {
    if (safeTotalInsights > 1) {
      setIsExpanded(!isExpanded)
    }
  }

  const playReflection = useCallback(async () => {
    if (!hasInsights) return

    if (!therapeuticSummary) return

    if (isPlaying && audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      setIsPlaying(false)
      onPlayingStateChange?.(false)
      return
    }

    setIsPlaying(true)
    onPlayingStateChange?.(true)

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: therapeuticSummary,
          language,
        }),
      })

      if (!response.ok) {
        throw new Error("TTS request failed")
      }

      const audioBlob = await response.blob()
      const audioUrl = URL.createObjectURL(audioBlob)

      const audio = new Audio(audioUrl)
      audioRef.current = audio

      audio.onended = () => {
        setIsPlaying(false)
        onPlayingStateChange?.(false)
        URL.revokeObjectURL(audioUrl)
      }

      audio.onerror = () => {
        setIsPlaying(false)
        onPlayingStateChange?.(false)
        URL.revokeObjectURL(audioUrl)
      }

      await audio.play()
    } catch (error) {
      console.error("[v0] TTS playback failed:", error)
      setIsPlaying(false)
      onPlayingStateChange?.(false)
    }
  }, [insightData, therapeuticSummary, language, isPlaying, onPlayingStateChange])

  useEffect(() => {
    if (sigilOpen) {
      setSigilPlayKey((k) => k + 1)
    }
  }, [sigilOpen])

  useEffect(() => {
    if (sigilOpen && !hasInsights) {
      setSigilOpen(false)
    }
  }, [sigilOpen, hasInsights])

  useEffect(() => {
    if (!sigilOpen) return

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSigilOpen(false)
      }
    }

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    window.addEventListener("keydown", handleEsc)
    return () => {
      window.removeEventListener("keydown", handleEsc)
      document.body.style.overflow = originalOverflow
    }
  }, [sigilOpen])

  if (!hasInsights) {
    return null
  }

  const SigilButton = (
    <button
      onClick={handleSigilClick}
      disabled={!hasInsights}
      className={`
        relative group shrink-0
        w-[48px] h-[48px] sm:w-[56px] sm:h-[56px] md:w-[72px] md:h-[72px]
        transition-all duration-300
        ${hasInsights ? "cursor-pointer" : "cursor-default"}
      `}
      title={hasInsights ? (language === "pl" ? "Kliknij, aby powiększyć" : "Click to expand") : undefined}
    >
      {hasInsights && (
        <div className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-white/[0.05] ring-1 ring-white/[0.15] pointer-events-none" />
      )}
      {hasInsights && (
        <div className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-80 transition-opacity duration-300 z-10">
          <Maximize2 className="w-3 h-3 text-white/60" />
        </div>
      )}
      <div className="w-full h-full">
        <InsightVisualization
          category={dominantCategory}
          summaryText={safeTherapeuticSummary}
          language={language}
          compact
          insights={insightData}
        />
      </div>
    </button>
  )

  return (
    <div className="w-full flex flex-col items-center px-4 pb-3 animate-in fade-in slide-in-from-top-2 duration-500 z-30">
      <div
        className={`
          relative
          max-w-sm w-full
          rounded-2xl px-4 py-3 md:px-5 md:py-4
          bg-gradient-to-br ${categoryVisual.gradient}
          backdrop-blur-xl
          border border-white/[0.1]
          ${categoryVisual.glow}
          transition-all duration-500 ease-out
          hover-lift
          ${isPlaying ? "ring-2 ring-white/20 scale-[1.02]" : ""}
        `}
      >
        {hasInsights && (
          <button
            type="button"
            onClick={handleSigilClick}
            disabled={!hasInsights}
            aria-label={language === "pl" ? "Otwórz ślad zrozumienia" : "Open insight trace"}
            className="
              absolute -top-10 left-1/2 -translate-x-1/2
              z-10
              rounded-[22px]
              opacity-90 hover:opacity-100
              transition-all duration-300
              focus:outline-none focus:ring-2 focus:ring-white/20
              group
            "
          >
            <div
              className="
                relative
                w-[68px] h-[68px] md:w-[78px] md:h-[78px]
                rounded-[22px]
                bg-white/[0.06] border border-white/[0.1]
                backdrop-blur-md
                shadow-[0_10px_30px_rgba(0,0,0,0.35)]
                overflow-hidden
                transition-all duration-300
                group-hover:border-white/[0.2]
                group-hover:shadow-[0_10px_40px_rgba(0,0,0,0.5)]
              "
            >
              <div className="absolute inset-0 scale-[0.92] opacity-70">
                <InsightVisualization
                  category={dominantCategory}
                  summaryText={safeTherapeuticSummary}
                  language={language}
                  compact
                  insights={insightData}
                />
              </div>
              <div className="absolute inset-0 p-2 flex items-start justify-between pointer-events-none">
                <span className="text-[9px] tracking-[0.18em] uppercase text-white/35">
                  {language === "pl" ? "Ślad" : "Trace"}
                </span>
                <Maximize2 className="h-3.5 w-3.5 text-white/35 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </div>
              <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/10 to-transparent" />
            </div>
          </button>
        )}

        <div className="flex items-center justify-between gap-2 mb-3 pt-6 md:pt-8">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="p-1 md:p-1.5 rounded-lg bg-white/[0.08] shrink-0">
              <Sparkles
                className={`w-3 h-3 md:w-3.5 md:h-3.5 ${categoryVisual.accent} ${isPlaying ? "animate-spin" : ""}`}
                style={{ animationDuration: "3s" }}
              />
            </div>
            <span className="text-[11px] md:text-xs tracking-[0.22em] uppercase text-white/70 whitespace-nowrap">
              {language === "pl" ? "Uświadomienie" : "Insight"}
            </span>
            <span
              className={`ml-1 shrink-0 rounded-full px-2 md:px-3 py-0.5 md:py-1 text-[9px] md:text-xs text-white/70 bg-white/[0.06]`}
            >
              {maturityLabel}
            </span>
          </div>

          <button
            onClick={handleToggle}
            disabled={safeTotalInsights <= 1}
            className={`
              flex items-center gap-1 text-[9px] text-white/50 bg-white/[0.06] px-2 py-1 rounded-full shrink-0
              transition-all duration-200
              ${safeTotalInsights > 1 ? "hover:bg-white/[0.1] cursor-pointer" : "cursor-default"}
            `}
          >
            {countLabel}
            {safeTotalInsights > 1 && (
              <ChevronDown className={`w-3 h-3 transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`} />
            )}
          </button>
        </div>

        <div className="relative">
          {isPlaying && (
            <div className="absolute -left-1 top-1/2 -translate-y-1/2">
              <Volume2 className={`w-3.5 h-3.5 ${categoryVisual.accent} animate-pulse`} />
            </div>
          )}
          <p
            className={`text-xs md:text-sm leading-relaxed text-foreground/85 text-center mb-3 ${isPlaying ? "pl-5" : ""}`}
          >
            {safeTherapeuticSummary || (language === "pl" ? "Trwa analiza sesji…" : "Analyzing session…")}
          </p>
        </div>

        <div className="flex justify-center">
          <button
            onClick={playReflection}
            disabled={!therapeuticSummary}
            className={`
              flex items-center gap-2 px-4 md:px-5 py-1.5 md:py-2 rounded-full
              text-[10px] md:text-xs font-medium transition-all duration-300
              ${
                isPlaying
                  ? `bg-white/[0.15] ${categoryVisual.accent} hover:bg-white/[0.2] shadow-[0_0_20px_oklch(1_0_0/0.1)]`
                  : `bg-white/[0.08] text-white/70 hover:bg-white/[0.12] hover:text-white/90`
              }
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
          >
            {isPlaying ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                {stopLabel}
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                {playLabel}
              </>
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && safeTotalInsights > 1 && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -8 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -8 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="w-full max-w-sm mt-3"
          >
            <div className="glass-card-elevated rounded-xl px-4 py-3 max-h-[40vh] overflow-y-auto">
              <p className="text-[9px] uppercase tracking-wider text-primary/50 mb-3 font-medium">
                {language === "pl" ? "Wszystkie wglądy" : "All insights"}
              </p>
              <div className="space-y-3">
                {insightData.map((insight, idx) => {
                  const levelMeta = INSIGHT_LEVEL_META[insight.insightLevel || "awareness"]
                  const levelLabel = levelMeta
                    ? language === "pl"
                      ? levelMeta.card_header_pl
                      : levelMeta.card_header_en
                    : language === "pl"
                      ? "Wgląd"
                      : "Insight"

                  const CategoryIcon = CATEGORY_ICONS[insight.category || "cognitive"]
                  const insightVisual = CATEGORY_VISUALS[insight.category || "cognitive"]

                  return (
                    <div
                      key={insight.id}
                      className="flex items-start gap-2.5 text-xs p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.04] transition-all duration-200 hover:bg-white/[0.05]"
                    >
                      <span className="text-primary/50 font-mono text-[10px] mt-0.5 w-4">{idx + 1}.</span>
                      <div className={`p-1 rounded bg-white/[0.06]`}>
                        <CategoryIcon className={`w-3 h-3 ${insightVisual.accent}/60`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className={`text-[9px] ${insightVisual.accent}/60 uppercase tracking-wide`}>
                          {levelLabel}
                        </span>
                        <p className="text-foreground/70 leading-snug mt-0.5">
                          {insight.coreInsight || insight.summary}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {sigilOpen && hasInsights && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-label={language === "pl" ? "Ślad zrozumienia - powiększony" : "Insight Trace - expanded"}
          >
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setSigilOpen(false)} />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="relative z-10 w-full max-w-[720px] mx-4"
            >
              <div
                className={`
                  rounded-3xl p-6 sm:p-8
                  bg-gradient-to-br ${categoryVisual.gradient}
                  backdrop-blur-2xl
                  border border-white/[0.12]
                  ${categoryVisual.glow}
                `}
              >
                <button
                  onClick={() => setSigilOpen(false)}
                  className="absolute top-4 right-4 p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] transition-colors"
                  aria-label={language === "pl" ? "Zamknij" : "Close"}
                >
                  <X className="w-5 h-5 text-white/70" />
                </button>

                <div className="text-center mb-6">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Sparkles className={`w-5 h-5 ${categoryVisual.accent}`} />
                    <h2 className={`text-lg font-medium ${categoryVisual.accent}`}>
                      {language === "pl" ? "Ślad zrozumienia" : "Insight Trace"}
                    </h2>
                  </div>
                  <p className="text-sm text-white/50">
                    {language === "pl"
                      ? "Wizualny zapis rezonansu tej sesji terapeutycznej"
                      : "Visual imprint of this therapeutic session's resonance"}
                  </p>
                </div>

                <div className="flex justify-center">
                  <div className="w-full max-w-md">
                    <InsightVisualization
                      key={sigilPlayKey}
                      category={dominantCategory}
                      summaryText={safeTherapeuticSummary}
                      language={language}
                      compact={false}
                      insights={insightData}
                      animateBuild
                      buildDurationMs={2400}
                    />
                  </div>
                </div>

                <div className="mt-6 text-center">
                  <p className="text-xs text-white/40">
                    {language === "pl"
                      ? `Składa się z ${insightData.length} ${getPolishPlural(insightData.length)}`
                      : `Composed from ${insightData.length} insight${insightData.length !== 1 ? "s" : ""}`}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
