"use client"

import { useMemo, useState, useCallback, useRef } from "react"
import { Sparkles, ChevronDown, Play, Square, Brain, Heart, Hand, Volume2 } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import type { Insight, InsightCategory } from "@/lib/adaptain/insight"
import { aggregateInsights, getMaturityLabel, generateTherapeuticSummary } from "@/lib/adaptain/insight"
import { INSIGHT_LEVEL_META } from "@/lib/adaptain/types"

interface SessionInsightStatusProps {
  insights?: Insight[]
  breakthroughs?: Insight[] // Legacy support
  language: "pl" | "en"
  onPlayingStateChange?: (isPlaying: boolean) => void
}

// Category icons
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

  const aggregatedInsight = useMemo(() => aggregateInsights(insightData), [insightData])

  const therapeuticSummary = useMemo(() => {
    if (!aggregatedInsight) return ""
    return generateTherapeuticSummary(aggregatedInsight.allInsights, language)
  }, [aggregatedInsight, language])

  const playReflection = useCallback(async () => {
    if (!therapeuticSummary) return

    // Toggle off if already playing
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
  }, [therapeuticSummary, language, isPlaying, onPlayingStateChange])

  if (!aggregatedInsight) return null

  const maturityLabel = getMaturityLabel(aggregatedInsight.maturityLevel, language)
  const DominantIcon = CATEGORY_ICONS[aggregatedInsight.dominantCategory]

  const getPolishPlural = (count: number) => {
    if (count === 1) return "wgląd"
    if (count >= 2 && count <= 4) return "wglądy"
    return "wglądów"
  }

  const countLabel =
    language === "pl"
      ? `${aggregatedInsight.totalInsights} ${getPolishPlural(aggregatedInsight.totalInsights)}`
      : `${aggregatedInsight.totalInsights} insight${aggregatedInsight.totalInsights > 1 ? "s" : ""}`

  const handleToggle = () => {
    if (aggregatedInsight.totalInsights > 1) {
      setIsExpanded(!isExpanded)
    }
  }

  const playLabel = language === "pl" ? "Odtwórz refleksję" : "Play reflection"
  const stopLabel = language === "pl" ? "Zatrzymaj" : "Stop"

  return (
    <div className="w-full flex flex-col items-center px-4 pb-3 animate-in fade-in slide-in-from-top-2 duration-500 z-30">
      <div
        className={`
          max-w-sm w-full
          rounded-2xl px-4 py-3
          bg-gradient-to-br from-amber-500/20 to-yellow-600/15
          backdrop-blur-md
          border border-amber-400/30
          shadow-[0_4px_20px_rgba(230,183,74,0.15),inset_0_0.5px_0_rgba(255,211,105,0.1)]
          transition-all duration-300
          ${isPlaying ? "ring-2 ring-amber-400/50 shadow-[0_4px_30px_rgba(230,183,74,0.35)] animate-pulse" : ""}
        `}
        style={{
          background: isPlaying
            ? "linear-gradient(135deg, rgba(230,183,74,0.25) 0%, rgba(204,163,55,0.18) 100%)"
            : "linear-gradient(135deg, rgba(230,183,74,0.18) 0%, rgba(204,163,55,0.12) 100%)",
        }}
      >
        {/* Header row */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className={`w-3.5 h-3.5 text-amber-400/80 ${isPlaying ? "animate-spin" : ""}`} />
            <span className="text-[10px] uppercase tracking-wider text-amber-300/70 font-medium">{maturityLabel}</span>
            {/* Category indicator */}
            <div className="flex items-center gap-0.5 ml-1 px-1.5 py-0.5 rounded-full bg-amber-500/10">
              <DominantIcon className="w-3 h-3 text-amber-400/60" />
              <span className="text-[8px] text-amber-300/50">
                {CATEGORY_LABELS[aggregatedInsight.dominantCategory][language]}
              </span>
            </div>
          </div>
          <button
            onClick={handleToggle}
            disabled={aggregatedInsight.totalInsights <= 1}
            className={`
              flex items-center gap-1 text-[9px] text-amber-300/60 bg-amber-500/20 px-2 py-0.5 rounded-full
              transition-all duration-200
              ${aggregatedInsight.totalInsights > 1 ? "hover:bg-amber-500/30 cursor-pointer" : "cursor-default"}
            `}
          >
            {countLabel}
            {aggregatedInsight.totalInsights > 1 && (
              <ChevronDown className={`w-3 h-3 transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`} />
            )}
          </button>
        </div>

        <div className="relative">
          {isPlaying && (
            <div className="absolute -left-1 top-1/2 -translate-y-1/2">
              <Volume2 className="w-3 h-3 text-amber-400 animate-pulse" />
            </div>
          )}
          <p className={`text-sm leading-relaxed text-white/90 text-center mb-3 ${isPlaying ? "pl-4" : ""}`}>
            {therapeuticSummary}
          </p>
        </div>

        {/* Play button */}
        <div className="flex justify-center">
          <button
            onClick={playReflection}
            className={`
              flex items-center gap-2 px-4 py-1.5 rounded-full
              text-xs font-medium transition-all duration-200
              ${
                isPlaying
                  ? "bg-amber-500/40 text-amber-100 hover:bg-amber-500/50"
                  : "bg-amber-500/20 text-amber-200/80 hover:bg-amber-500/30 hover:text-amber-100"
              }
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

      {/* Expanded insight list */}
      <AnimatePresence>
        {isExpanded && aggregatedInsight.totalInsights > 1 && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -8 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -8 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="w-full max-w-sm mt-2"
          >
            <div
              className="
                rounded-xl px-3 py-2
                bg-neutral-900/80 backdrop-blur-sm
                border border-amber-500/15
                max-h-[40vh] overflow-y-auto
              "
            >
              <p className="text-[9px] uppercase tracking-wider text-amber-400/50 mb-2 font-medium">
                {language === "pl" ? "Wszystkie wglądy" : "All insights"}
              </p>
              <div className="space-y-2">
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

                  return (
                    <div key={insight.id} className="flex items-start gap-2 text-xs text-white/70">
                      <span className="text-amber-400/60 font-mono text-[10px] mt-0.5">{idx + 1}.</span>
                      <CategoryIcon className="w-3 h-3 text-amber-400/50 mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="text-[9px] text-amber-400/50 uppercase tracking-wide">{levelLabel}</span>
                        <p className="text-white/75 leading-snug">{insight.coreInsight || insight.summary}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
